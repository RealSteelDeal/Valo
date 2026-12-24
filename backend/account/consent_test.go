package account

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/pocketbase/pocketbase/core"
	"testing"
)

// Sperre ohne Einwilligung A (Freunde F6, freunde.md 3.6, D8): Konto ab dem Stichtag ohne A → 403 beim Anlegen und
// Ändern über die Records-API (auch Batch); mit A frei; Bestandskonto und Superuser immer frei.

func legacyUser(t *testing.T) *core.Record {
	t.Helper()
	u := newUser(t)
	if _, err := testApp.DB().NewQuery("UPDATE users SET created = '2026-11-01 08:00:00.000Z' WHERE id = {:id}").Bind(map[string]any{"id": u.Id}).Execute(); err != nil {
		t.Fatal(err)
	}
	r, err := testApp.FindRecordById("users", u.Id)
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func sessionBody(uid string) string {
	return fmt.Sprintf(`{"user":%q,"kind":"kraft","started":"2026-12-05 09:00:00.000Z"}`, uid)
}

func batchBody(uid string) string {
	return fmt.Sprintf(`{"requests":[{"method":"POST","url":"/api/collections/sessions/records","body":%s}]}`, sessionBody(uid))
}

// progressBody: Schalter „Erfolge zeigen“ (EF-3) und Tag des letzten Öffnens von „Dein Jahr“ (EF-4).
const progressBody = `{"progress":{"v":1,"show":false,"year":"2026-12-06"}}`

func TestConsentGuardDashboardAccount(t *testing.T) {
	e := setup(t)
	u := newUser(t) // angelegt jetzt = nach dem Stichtag, ohne A (wie im Dashboard)

	forbidden := func(step string, r resp) {
		t.Helper()
		if r.code != http.StatusForbidden {
			t.Fatalf("%s ohne A: %d %s, erwartet 403", step, r.code, r.body)
		}
		data, _ := r.json(t)["data"].(map[string]any)
		if f, _ := data["consent"].(map[string]any); f["code"] != "consent_required" {
			t.Fatalf("%s: Fehlercode fehlt: %s", step, r.body)
		}
	}
	forbidden("Einheit", e.do("POST", "/api/collections/sessions/records", sessionBody(u.Id), u))
	forbidden("Routine", e.do("POST", "/api/collections/templates/records", fmt.Sprintf(`{"user":%q,"key":"r1.u","name":"R","kind":"kraft","format":2,"blocks":[{"id":"kraft","type":"sets","items":[]}]}`, u.Id), u))
	forbidden("Aktivität", e.do("POST", "/api/collections/activities/records", fmt.Sprintf(`{"user":%q,"started":"2026-12-05 09:00:00.000Z","duration_min":30,"type":"rad","intensity":"mittel"}`, u.Id), u))
	forbidden("Kontofeld", e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"notify":{"plan":[]}}`, u))
	// Erfolge (EF-1 bis EF-4): progress ist ein JSON-Feld am Konto, die Sperre greift über accountDataChanged ohne eigene Liste
	forbidden("Erfolge", e.do("PATCH", "/api/collections/users/records/"+u.Id, progressBody, u))
	// Batch: PocketBase meldet 400 mit der 403 der Einzelanfrage
	if r := e.do("POST", "/api/batch", batchBody(u.Id), u); r.code != http.StatusBadRequest || !strings.Contains(r.body, `"status":403`) || !strings.Contains(r.body, "consent_required") {
		t.Fatalf("Batch ohne A: %d %s", r.code, r.body)
	}
	if n, _ := testApp.CountRecords("sessions"); n != 0 {
		t.Fatalf("%d Einheiten trotz Sperre", n)
	}
	// Auch Kontofelder, die kein JSON sind (Abgleich Code und Doku, 24. 12. 2026): Name, Vorlauf der Erinnerung, e2e_on
	forbidden("Name", e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"name":"Mara"}`, u))
	forbidden("Vorlauf", e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"remind_lead":30}`, u))
	forbidden("e2e_on", e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"e2e_on":true}`, u))
	if r, _ := testApp.FindRecordById("users", u.Id); r.GetString("name") != "" || r.GetInt("remind_lead") != 0 {
		t.Fatalf("Kontofeld trotz Sperre gespeichert: %q %d", r.GetString("name"), r.GetInt("remind_lead"))
	}
	// Anmeldefelder bleiben möglich (Passwort ändern u. Ä.), ebenso eine Anfrage ohne Änderung und Lesen
	if r := e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"emailVisibility":true}`, u); r.code != http.StatusOK {
		t.Fatalf("Feld ohne Bezug: %d %s", r.code, r.body)
	}
	if r := e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"name":"","remind_lead":0}`, u); r.code != http.StatusOK {
		t.Fatalf("Anfrage ohne Änderung: %d %s", r.code, r.body)
	}
	if r := e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"oldPassword":"geheim-12345","password":"ganz-neues-passwort","passwordConfirm":"ganz-neues-passwort"}`, u); r.code != http.StatusOK {
		t.Fatalf("Passwort ändern ohne A: %d %s", r.code, r.body)
	}
	u, _ = testApp.FindRecordById("users", u.Id) // neuer tokenKey
	if r := e.do("GET", "/api/collections/sessions/records", "", u); r.code != http.StatusOK {
		t.Fatalf("Lesen: %d", r.code)
	}

	// Mit A frei
	if r := e.do("POST", "/api/account/consent", pol(`{"kind":"a","given":true,"text":"a1","policy":@P,"source":"onboarding"}`), u); r.code != http.StatusOK {
		t.Fatalf("A erteilen: %d %s", r.code, r.body)
	}
	for step, r := range map[string]resp{
		"Einheit":   e.do("POST", "/api/collections/sessions/records", sessionBody(u.Id), u),
		"Kontofeld": e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"notify":{"plan":[]}}`, u),
		"Erfolge":   e.do("PATCH", "/api/collections/users/records/"+u.Id, progressBody, u),
		"Name":      e.do("PATCH", "/api/collections/users/records/"+u.Id, `{"name":"Mara","remind_lead":30}`, u),
		"Batch":     e.do("POST", "/api/batch", batchBody(u.Id), u),
	} {
		if r.code != http.StatusOK {
			t.Fatalf("%s mit A: %d %s", step, r.code, r.body)
		}
	}
	// Ein anderes Konto ohne A bleibt gesperrt (je Konto)
	other := newUser(t)
	if r := e.do("POST", "/api/collections/sessions/records", sessionBody(other.Id), other); r.code != http.StatusForbidden {
		t.Fatalf("anderes Konto ohne A: %d", r.code)
	}
}

func TestConsentGuardLegacyAndSuperuser(t *testing.T) {
	e := setup(t)
	old := legacyUser(t)
	if r := e.do("POST", "/api/collections/sessions/records", sessionBody(old.Id), old); r.code != http.StatusOK {
		t.Fatalf("Bestandskonto ohne A: %d %s (D10: keine Sperre)", r.code, r.body)
	}
	if r := e.do("PATCH", "/api/collections/users/records/"+old.Id, `{"notify":{"plan":[]}}`, old); r.code != http.StatusOK {
		t.Fatalf("Bestandskonto Kontofeld: %d %s", r.code, r.body)
	}
	u := newUser(t)
	if r := e.do("POST", "/api/collections/sessions/records", sessionBody(u.Id), superuser(t)); r.code != http.StatusOK {
		t.Fatalf("Superuser: %d %s", r.code, r.body)
	}
	if ok, err := HasConsentA(testApp, u.Id); err != nil || ok {
		t.Fatalf("HasConsentA ohne Eintrag: %v %v", ok, err)
	}
}
