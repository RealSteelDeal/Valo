package account

import (
	"fmt"
	"net/http"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
)

// Registrierung mit Einladungscode (Freunde F8, freunde.md 3.2, 5.2–5.4).

func (e *env) invite(by string) string {
	e.t.Helper()
	u, err := testApp.FindRecordById("users", by)
	if err != nil {
		e.t.Fatal(err)
	}
	r := e.create(u)
	if r.code != http.StatusOK {
		e.t.Fatalf("Einladung: %d %s", r.code, r.body)
	}
	return r.json(e.t)["code"].(string)
}

func redeemBody(code, email, password, name string) string {
	return fmt.Sprintf(`{"code":%q,"email":%q,"password":%q,"name":%q,"consent":{"a":true,"text":"a1","policy":%d}}`,
		code, email, password, name, PolicyVersion)
}

func (e *env) redeem(body, ip string) resp {
	e.t.Helper()
	if ip == "" {
		ip = "203.0.113.80"
	}
	return e.do("POST", "/api/invite/redeem", body, nil, "X-Forwarded-For", ip)
}

func (e *env) check(code, ip string) resp {
	e.t.Helper()
	if ip == "" {
		ip = "203.0.113.81"
	}
	return e.do("POST", "/api/invite/check", fmt.Sprintf(`{"code":%q}`, code), nil, "X-Forwarded-For", ip)
}

func TestRegistrationOpenSinceF8(t *testing.T) {
	if !RegistrationOpen {
		t.Fatal("RegistrationOpen muss seit F8 an sein")
	}
}

func TestInviteCheckAndRedeem(t *testing.T) {
	e := setup(t)
	e.openInvites()
	op := legacyUser(t)
	op.Set("name", "Lena")
	if err := testApp.Save(op); err != nil {
		t.Fatal(err)
	}
	code := e.invite(op.Id)

	r := e.check(" "+code[:4]+" "+code[5:]+" ", "")
	if r.code != http.StatusOK {
		t.Fatalf("check: %d %s", r.code, r.body)
	}
	if m := r.json(t); m["ok"] != true || m["inviter"] != "Lena" || m["expires"] == "" {
		t.Fatalf("check: %v", m)
	}
	if r := e.check("2345-6789", ""); r.code != http.StatusBadRequest || errCode(t, r, "code") != "invite_code" {
		t.Fatalf("unbekannt: %d %s", r.code, r.body)
	}

	// Ohne Einwilligung A bzw. mit alter Fassung: nichts angelegt
	noA := fmt.Sprintf(`{"code":%q,"email":"neu@example.com","password":"geheim-12345","consent":{"a":false,"text":"a1","policy":%d}}`, code, PolicyVersion)
	if r := e.redeem(noA, ""); r.code != http.StatusBadRequest || errCode(t, r, "consent") != "consent_required" {
		t.Fatalf("ohne A: %d %s", r.code, r.body)
	}
	old := fmt.Sprintf(`{"code":%q,"email":"neu@example.com","password":"geheim-12345","consent":{"a":true,"text":"a1","policy":%d}}`, code, PolicyVersion-1)
	if r := e.redeem(old, ""); r.code != http.StatusBadRequest || errCode(t, r, "consent") != "consent_policy_outdated" {
		t.Fatalf("alte Fassung: %d %s", r.code, r.body)
	}
	if r := e.redeem(redeemBody(code, "neu@example.com", "kurz", ""), ""); r.code != http.StatusBadRequest || errCode(t, r, "password") != "password_short" {
		t.Fatalf("kurzes Passwort: %d %s", r.code, r.body)
	}
	// E-Mail vergeben (ohne Groß-/Kleinschreibung): nichts angelegt, Code bleibt offen
	taken := newUser(t)
	if r := e.redeem(redeemBody(code, " "+upper(taken.Email())+" ", "geheim-12345", ""), ""); r.code != http.StatusBadRequest || errCode(t, r, "email") != "email_taken" {
		t.Fatalf("E-Mail vergeben: %d %s", r.code, r.body)
	}
	users, _ := testApp.CountRecords("users")
	if n, _ := testApp.CountRecords("consent_log"); n != 0 {
		t.Fatalf("Einwilligung trotz Fehler: %d", n)
	}

	r = e.redeem(redeemBody(code, "Neu@Example.com", "geheim-12345", " Sam "), "")
	if r.code != http.StatusOK {
		t.Fatalf("redeem: %d %s", r.code, r.body)
	}
	m := r.json(t)
	rec, _ := m["record"].(map[string]any)
	if m["token"] == "" || rec == nil {
		t.Fatalf("Antwort ohne Anmeldung: %v", m)
	}
	id := rec["id"].(string)
	u, err := testApp.FindRecordById("users", id)
	if err != nil {
		t.Fatal(err)
	}
	if u.GetString("name") != "Sam" || u.Verified() || u.EmailVisibility() || !u.ValidatePassword("geheim-12345") {
		t.Fatalf("Konto: name=%q verified=%v", u.GetString("name"), u.Verified())
	}
	if n, _ := testApp.CountRecords("users"); n != users+1 {
		t.Fatalf("Konten: %d statt %d", n, users+1)
	}
	logs, _ := testApp.FindRecordsByFilter("consent_log", "user = {:u}", "", 0, 0, dbx.Params{"u": id})
	if len(logs) != 1 || logs[0].GetString("kind") != "a" || !logs[0].GetBool("given") || logs[0].GetString("source") != "register" ||
		logs[0].GetString("text") != "a1" || logs[0].GetInt("policy") != PolicyVersion {
		t.Fatalf("Einwilligung: %v", logs)
	}
	inv, _ := testApp.FindFirstRecordByFilter("invites", "used_by = {:u}", dbx.Params{"u": id})
	if inv == nil || inv.GetString("created_by") != op.Id {
		t.Fatal("Code nicht verbraucht")
	}
	// Einladender sieht das Konto als angenommen, der Code zählt weiter gegen das Kontingent
	l := listOf(t, e, op)
	rows := l["invites"].([]any)
	if row := rows[0].(map[string]any); row["state"] != "used" || row["user"].(map[string]any)["id"] != id || l["free"].(float64) != 4 {
		t.Fatalf("Liste: %v", l)
	}
	// Code ist verbraucht
	if r := e.check(code, ""); r.code != http.StatusBadRequest || errCode(t, r, "code") != "invite_code" {
		t.Fatalf("verbrauchter Code: %d %s", r.code, r.body)
	}
	if r := e.redeem(redeemBody(code, "noch@example.com", "geheim-12345", ""), ""); r.code != http.StatusBadRequest || errCode(t, r, "code") != "invite_code" {
		t.Fatalf("zweimal: %d %s", r.code, r.body)
	}
	// das neue Konto ist ein neues Konto (kein Bestandskonto): Kontingent 0
	if rr, _ := e.s.rightsOf(u); rr.Quota != 0 {
		t.Fatalf("neues Konto mit Kontingent %d", rr.Quota)
	}
}

func upper(s string) string {
	b := []byte(s)
	for i, c := range b {
		if c >= 'a' && c <= 'z' {
			b[i] = c - 32
		}
	}
	return string(b)
}

func TestInviteRedeemStates(t *testing.T) {
	e := setup(t)
	e.openInvites()
	op := legacyUser(t)
	expired := e.invite(op.Id)
	revoked := e.invite(op.Id)
	list, _ := testApp.FindRecordsByFilter("invites", "created_by = {:u}", "created", 0, 0, dbx.Params{"u": op.Id})
	list[0].Set("expires", pbTime(now.Add(-time.Minute)))
	list[1].Set("revoked", true)
	for _, r := range list {
		if err := testApp.Save(r); err != nil {
			t.Fatal(err)
		}
	}
	if r := e.check(expired, ""); r.code != http.StatusBadRequest || errCode(t, r, "code") != "invite_expired" {
		t.Fatalf("abgelaufen: %d %s", r.code, r.body)
	}
	if r := e.redeem(redeemBody(expired, "a@example.com", "geheim-12345", ""), ""); errCode(t, r, "code") != "invite_expired" {
		t.Fatalf("abgelaufen einlösen: %d %s", r.code, r.body)
	}
	if r := e.check(revoked, ""); errCode(t, r, "code") != "invite_code" {
		t.Fatalf("widerrufen: %d %s", r.code, r.body)
	}
	// ein Reset-Code ist keine Einladung
	friend := invited(t, e, op)
	reset := e.resetCode(op, friend)
	if r := e.check(reset, ""); errCode(t, r, "code") != "invite_code" {
		t.Fatalf("Reset-Code als Einladung: %d %s", r.code, r.body)
	}
	if n, _ := testApp.CountRecords("consent_log"); n != 0 {
		t.Fatalf("%d Einwilligungen ohne Konto", n)
	}
}

func TestInviteRedeemLocks(t *testing.T) {
	e := setup(t)
	e.openInvites()
	code := e.invite(legacyUser(t).Id)
	e.vars[EnvOperatorName] = ""
	if r := e.check(code, ""); r.code != http.StatusConflict || errCode(t, r, "invite") != "invite_operator" {
		t.Fatalf("ohne Betreiberangaben: %d %s", r.code, r.body)
	}
	if r := e.redeem(redeemBody(code, "a@example.com", "geheim-12345", ""), ""); r.code != http.StatusConflict {
		t.Fatalf("ohne Betreiberangaben einlösen: %d %s", r.code, r.body)
	}
	e.openInvites()
	e.s.Open = false
	if r := e.redeem(redeemBody(code, "a@example.com", "geheim-12345", ""), ""); r.code != http.StatusConflict || errCode(t, r, "invite") != "invite_closed" {
		t.Fatalf("Registrierung zu: %d %s", r.code, r.body)
	}
	e.s.Open = true
	// Einladender inzwischen gelöscht: Code gilt nicht (die Einladung fällt mit dem Konto weg)
	op2 := legacyUser(t)
	code2 := e.invite(op2.Id)
	if err := testApp.Delete(op2); err != nil {
		t.Fatal(err)
	}
	if r := e.redeem(redeemBody(code2, "b@example.com", "geheim-12345", ""), ""); errCode(t, r, "code") != "invite_code" {
		t.Fatalf("Einladender gelöscht: %d %s", r.code, r.body)
	}
}

// Limit je IP (nur abgewiesene zählen), gefälschter linker Eintrag wirkt nicht, gemeinsamer Deckel mit Reset.
func TestInviteRedeemRateLimit(t *testing.T) {
	e := setup(t)
	e.openInvites()
	code := e.invite(legacyUser(t).Id)
	for i := 0; i < 10; i++ {
		if r := e.check("2345-6789", "203.0.113.90"); r.code != http.StatusBadRequest {
			t.Fatalf("Versuch %d: %d", i+1, r.code)
		}
	}
	if r := e.check(code, "203.0.113.90"); r.code != http.StatusTooManyRequests {
		t.Fatalf("gesperrt: %d", r.code)
	}
	if r := e.redeem(redeemBody(code, "x@example.com", "geheim-12345", ""), "198.51.100.1, 203.0.113.90"); r.code != http.StatusTooManyRequests {
		t.Fatalf("gefälschter linker Eintrag: %d", r.code)
	}
	if r := e.check(code, "203.0.113.91"); r.code != http.StatusOK {
		t.Fatalf("anderer Absender: %d %s", r.code, r.body)
	}
	// gültiger Code gibt den Platz zurück: 10 richtige Prüfungen sperren nicht
	for i := 0; i < 12; i++ {
		if r := e.check(code, "203.0.113.92"); r.code != http.StatusOK {
			t.Fatalf("richtiger Code %d: %d", i+1, r.code)
		}
	}
}

// Zwei gleichzeitige Einlösungen desselben Codes: genau ein Konto.
func TestInviteRedeemConcurrent(t *testing.T) {
	e := setup(t)
	e.openInvites()
	code := e.invite(legacyUser(t).Id)
	before, _ := testApp.CountRecords("users")
	var ok atomic.Int32
	var wg sync.WaitGroup
	for i := 0; i < 6; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			r := e.redeem(redeemBody(code, fmt.Sprintf("parallel%d@example.com", i), "geheim-12345", ""), fmt.Sprintf("203.0.113.%d", 140+i))
			if r.code == http.StatusOK {
				ok.Add(1)
			}
		}(i)
	}
	wg.Wait()
	if n := ok.Load(); n != 1 {
		t.Fatalf("%d Einlösungen erfolgreich", n)
	}
	if n, _ := testApp.CountRecords("users"); n != before+1 {
		t.Fatalf("Konten: %d statt %d", n, before+1)
	}
	if n, _ := testApp.CountRecords("consent_log"); n != 1 {
		t.Fatalf("Einwilligungen: %d", n)
	}
}

// Das neue Konto darf sofort speichern (A ist erteilt): die Sperre ohne A (guard.go) greift nicht.
func TestRedeemedAccountHasConsentA(t *testing.T) {
	e := setup(t)
	e.openInvites()
	code := e.invite(legacyUser(t).Id)
	r := e.redeem(redeemBody(code, "frisch@example.com", "geheim-12345", ""), "")
	if r.code != http.StatusOK {
		t.Fatalf("redeem: %d %s", r.code, r.body)
	}
	id := r.json(t)["record"].(map[string]any)["id"].(string)
	ok, err := HasConsentA(testApp, id)
	if err != nil || !ok {
		t.Fatalf("A fehlt: %v %v", ok, err)
	}
}
