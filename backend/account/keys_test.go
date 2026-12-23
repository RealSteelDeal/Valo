package account

import (
	"fmt"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// Prüfung Server 23. 12. 2026, M4: Schlüssel eigener Übungen und Routinen gehören zum Konto und bleiben fest.
func TestOwnKeyGuard(t *testing.T) {
	e := setup(t)
	u, other := legacyUser(t), legacyUser(t)
	exercise := func(key string) string {
		k := ""
		if key != "-" {
			k = fmt.Sprintf(`"key":%q,`, key)
		}
		return fmt.Sprintf(`{%s"user":%q,"name":"Eigene Übung","kind":"kraft"}`, k, u.Id)
	}
	routine := func(key string) string {
		return fmt.Sprintf(`{"user":%q,"key":%q,"name":"R","kind":"kraft","format":2,"blocks":[{"id":"kraft","type":"sets","items":[]}]}`, u.Id, key)
	}
	for _, key := range []string{"zukunft_global", "gk.u." + other.Id, "x1.u." + u.Id + "x", ".u." + u.Id, "x1.u."} {
		for col, body := range map[string]string{"exercises": exercise(key), "templates": routine(key)} {
			r := e.do("POST", "/api/collections/"+col+"/records", body, u)
			if r.code != http.StatusBadRequest || errCode(t, r, "key") != "key_owner" {
				t.Fatalf("%s mit %q: %d %s", col, key, r.code, r.body)
			}
		}
	}
	own := e.do("POST", "/api/collections/exercises/records", exercise("x1.u."+u.Id), u)
	if own.code != http.StatusOK {
		t.Fatalf("eigener Schlüssel: %d %s", own.code, own.body)
	}
	if r := e.do("POST", "/api/collections/templates/records", routine("gk.u."+u.Id), u); r.code != http.StatusOK {
		t.Fatalf("eigene Routine: %d %s", r.code, r.body)
	}
	if r := e.do("POST", "/api/collections/exercises/records", exercise("-"), u); r.code != http.StatusOK {
		t.Fatalf("ohne Schlüssel: %d %s", r.code, r.body)
	}
	id := own.json(t)["id"].(string)
	path := "/api/collections/exercises/records/" + id
	for _, key := range []string{"zukunft_global", "x2.u." + u.Id, ""} {
		r := e.do("PATCH", path, fmt.Sprintf(`{"key":%q}`, key), u)
		if r.code != http.StatusBadRequest || errCode(t, r, "key") != "key_fixed" {
			t.Fatalf("Schlüssel ändern auf %q: %d %s", key, r.code, r.body)
		}
	}
	if r := e.do("PATCH", path, fmt.Sprintf(`{"key":%q,"name":"Neu"}`, "x1.u."+u.Id), u); r.code != http.StatusOK {
		t.Fatalf("gleicher Schlüssel, neuer Name: %d %s", r.code, r.body)
	}
	if r := e.do("PATCH", path, `{"name":"Noch einmal"}`, u); r.code != http.StatusOK {
		t.Fatalf("ohne Schlüssel im Körper: %d %s", r.code, r.body)
	}
	// Batch geht durch denselben Hook
	batch := fmt.Sprintf(`{"requests":[{"method":"POST","url":"/api/collections/exercises/records","body":%s}]}`, exercise("zukunft_batch"))
	if r := e.do("POST", "/api/batch", batch, u); r.code != http.StatusBadRequest || !strings.Contains(r.body, "key_owner") {
		t.Fatalf("Batch: %d %s", r.code, r.body)
	}
	// Superuser (Dashboard) vergibt globale Schlüssel weiter
	if r := e.do("POST", "/api/collections/exercises/records", `{"key":"zukunft_global","name":"Global","kind":"kraft"}`, superuser(t)); r.code != http.StatusOK {
		t.Fatalf("Superuser: %d %s", r.code, r.body)
	}
	if _, err := testApp.DB().NewQuery("DELETE FROM exercises WHERE [[key]] = 'zukunft_global'").Execute(); err != nil {
		t.Fatal(err)
	}
}

// M5: Die Migration begrenzt den Körper von /api/batch.
func TestBatchBodyLimit(t *testing.T) {
	e := setup(t)
	if got := testApp.Settings().Batch.MaxBodySize; got != 5<<20 {
		t.Fatalf("batch.maxBodySize = %d", got)
	}
	big := `{"requests":[],"pad":"` + strings.Repeat("x", 6<<20) + `"}`
	if r := e.do("POST", "/api/batch", big, nil); r.code != http.StatusRequestEntityTooLarge {
		t.Fatalf("6 MB ohne Anmeldung: %d", r.code)
	}
}

// N8: Einladungen und Reset-Codes haben je einen eigenen Deckel.
func TestCodeCapsAreSeparate(t *testing.T) {
	e := setup(t)
	e.openInvites()
	op := legacyUser(t)
	code := e.invite(op.Id)
	n := 0
	for ip := 1; n < codeGlobalLimit; ip++ {
		for j := 0; j < codeFailLimit && n < codeGlobalLimit; j++ {
			if r := e.reset("niemand@example.com", "2345-6789", newPassword, fmt.Sprintf("192.0.2.%d", ip)); r.code != http.StatusBadRequest {
				t.Fatalf("Deckel zu früh bei %d: %d", n, r.code)
			}
			n++
		}
	}
	if r := e.reset("niemand@example.com", "2345-6789", newPassword, "198.51.100.200"); r.code != http.StatusTooManyRequests {
		t.Fatalf("Reset über dem Deckel: %d", r.code)
	}
	if r := e.check(code, "198.51.100.201"); r.code != http.StatusOK {
		t.Fatalf("Einladung prüfen trotz vollem Reset-Deckel: %d %s", r.code, r.body)
	}
	if r := e.redeem(redeemBody(code, "neu-deckel@example.com", "geheim-12345", ""), "198.51.100.202"); r.code != http.StatusOK {
		t.Fatalf("Einlösen trotz vollem Reset-Deckel: %d %s", r.code, r.body)
	}
}

// N4: Ein gültiger Code beantwortet „E-Mail schon vergeben“ nur wenige Male je Stunde.
func TestRedeemEmailTakenLimited(t *testing.T) {
	e := setup(t)
	e.openInvites()
	op := legacyUser(t)
	code := e.invite(op.Id)
	for i := 0; i < takenLimit; i++ {
		r := e.redeem(redeemBody(code, op.Email(), "geheim-12345", ""), fmt.Sprintf("203.0.113.%d", 90+i))
		if r.code != http.StatusBadRequest || errCode(t, r, "email") != "email_taken" {
			t.Fatalf("Versuch %d: %d %s", i+1, r.code, r.body)
		}
	}
	if r := e.redeem(redeemBody(code, op.Email(), "geheim-12345", ""), "203.0.113.99"); r.code != http.StatusTooManyRequests {
		t.Fatalf("über dem Limit: %d %s", r.code, r.body)
	}
	if r := e.redeem(redeemBody(code, "frei-limit@example.com", "geheim-12345", ""), "203.0.113.99"); r.code != http.StatusTooManyRequests {
		t.Fatalf("gesperrter Code antwortet anders für freie E-Mail: %d", r.code)
	}
	// ein anderer Code ist nicht betroffen
	if r := e.redeem(redeemBody(e.invite(op.Id), "frei-anderer@example.com", "geheim-12345", ""), "203.0.113.99"); r.code != http.StatusOK {
		t.Fatalf("anderer Code: %d %s", r.code, r.body)
	}
	e.s.Now = func() time.Time { return now.Add(time.Hour) }
	if r := e.redeem(redeemBody(code, "frei-limit@example.com", "geheim-12345", ""), "203.0.113.99"); r.code != http.StatusOK {
		t.Fatalf("nach einer Stunde: %d %s", r.code, r.body)
	}
}

// Gleichzeitige Anfragen kommen nicht an der Sperre vorbei (der Platz ist vor der Prüfung belegt).
func TestRedeemEmailTakenConcurrent(t *testing.T) {
	e := setup(t)
	e.openInvites()
	op := legacyUser(t)
	code := e.invite(op.Id)
	var wg sync.WaitGroup
	var taken atomic.Int32
	for i := 0; i < 30; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			r := e.redeem(redeemBody(code, op.Email(), "geheim-12345", ""), fmt.Sprintf("198.51.100.%d", i))
			if r.code == http.StatusBadRequest {
				taken.Add(1)
			}
		}(i)
	}
	wg.Wait()
	if n := taken.Load(); n < 1 || n > takenLimit {
		t.Fatalf("%d Antworten „vergeben“, Limit %d", n, takenLimit)
	}
}

// N9: Mit und ohne Konto zur E-Mail dieselbe Antwort (und derselbe Weg bis dorthin).
func TestResetUnknownEmailSameAnswer(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	a := e.reset("niemand@example.com", "2345-6789", newPassword, "203.0.113.60")
	b := e.reset(op.Email(), "2345-6789", newPassword, "203.0.113.61")
	if a.code != http.StatusBadRequest || a.code != b.code || a.body != b.body {
		t.Fatalf("unterschiedlich: %d %s / %d %s", a.code, a.body, b.code, b.body)
	}
}
