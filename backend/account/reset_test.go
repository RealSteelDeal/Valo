package account

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// Passwort vergessen mit Reset-Code (Freunde F7, freunde.md 3.5, 5.2–5.4, D11).

// resetCode: `by` erzeugt für `target` einen Reset-Code, Ergebnis im Klartext (nur in der Antwort).
func (e *env) resetCode(by, target *core.Record) string {
	e.t.Helper()
	r := e.do("POST", "/api/invite/reset", fmt.Sprintf(`{"user":%q}`, target.Id), by)
	if r.code != http.StatusOK {
		e.t.Fatalf("Reset-Code: %d %s", r.code, r.body)
	}
	return r.json(e.t)["code"].(string)
}

func (e *env) reset(email, code, password string, ip string) resp {
	e.t.Helper()
	body := fmt.Sprintf(`{"email":%q,"code":%q,"password":%q}`, email, code, password)
	if ip == "" {
		ip = "203.0.113.50"
	}
	return e.do("POST", "/api/account/reset", body, nil, "X-Forwarded-For", ip)
}

// withToken: Anfrage mit einem festen Token (z. B. einer Anmeldung von vor dem Zurücksetzen).
func (e *env) withToken(path, token string) int {
	req := httptest.NewRequest("GET", path, nil)
	req.Header.Set("Authorization", token)
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	return rec.Code
}

const newPassword = "ganz-neues-passwort"

func TestAccountResetFlow(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	oldToken, _ := friend.NewAuthToken()
	if c := e.withToken("/api/account/consent", oldToken); c != http.StatusOK {
		t.Fatalf("Anmeldung vorher: %d", c)
	}
	code := e.resetCode(op, friend)
	// Passkeys (Prüfung Server N5): die des Kontos fallen mit dem Zurücksetzen weg, die anderer Konten bleiben
	pkCol, _ := testApp.FindCollectionByNameOrId("passkeys")
	for i, owner := range []string{friend.Id, friend.Id, op.Id} {
		pk := core.NewRecord(pkCol)
		pk.Set("user", owner)
		pk.Set("cred_id", fmt.Sprintf("cred-%d", i))
		pk.Set("name", "iPhone")
		pk.Set("data", `{"id":"x"}`)
		if err := testApp.Save(pk); err != nil {
			t.Fatal(err)
		}
	}

	// zu kurzes Passwort: Feldfehler, Code bleibt offen
	if r := e.reset(friend.Email(), code, "kurz", ""); r.code != http.StatusBadRequest || errCode(t, r, "password") != "reset_password" {
		t.Fatalf("kurzes Passwort: %d %s", r.code, r.body)
	}
	// Code mit Kleinbuchstaben und ohne Bindestrich, E-Mail mit Großbuchstaben
	r := e.reset(strings.ToUpper(friend.Email()), strings.ToLower(strings.ReplaceAll(code, "-", " ")), newPassword, "")
	if r.code != http.StatusOK {
		t.Fatalf("zurücksetzen: %d %s", r.code, r.body)
	}
	m := r.json(t)
	rec, _ := m["record"].(map[string]any)
	if m["token"] == "" || rec["id"] != friend.Id {
		t.Fatalf("Antwort ohne Anmeldung: %v", m)
	}
	if strings.Contains(r.body, "password") || strings.Contains(r.body, "tokenKey") {
		t.Fatal("Zugangsdaten in der Antwort")
	}
	if meta, _ := m["meta"].(map[string]any); meta["passkeys_removed"] != float64(2) {
		t.Fatalf("Antwort nennt die entfernten Passkeys nicht: %v", m["meta"])
	}
	if n, _ := testApp.CountRecords("passkeys", dbx.HashExp{"user": friend.Id}); n != 0 {
		t.Fatalf("%d Passkeys des Kontos nach dem Zurücksetzen", n)
	}
	if n, _ := testApp.CountRecords("passkeys", dbx.HashExp{"user": op.Id}); n != 1 {
		t.Fatalf("Passkey eines anderen Kontos entfernt (%d)", n)
	}
	u, _ := testApp.FindRecordById("users", friend.Id)
	if !u.ValidatePassword(newPassword) {
		t.Fatal("Passwort nicht gesetzt")
	}
	if c := e.withToken("/api/account/consent", oldToken); c != http.StatusUnauthorized {
		t.Fatalf("alte Anmeldung gilt noch: %d", c)
	}
	if c := e.withToken("/api/account/consent", m["token"].(string)); c != http.StatusOK {
		t.Fatalf("neue Anmeldung: %d", c)
	}
	// einmal verwendbar
	if r := e.reset(friend.Email(), code, "noch-ein-passwort", ""); r.code != http.StatusBadRequest || errCode(t, r, "code") != "reset_code" {
		t.Fatalf("zweites Mal: %d %s", r.code, r.body)
	}
	inv, _ := testApp.FindFirstRecordByFilter("invites", "kind = 'reset' && used_by = {:u}", map[string]any{"u": friend.Id})
	if inv == nil || inv.GetDateTime("used_at").IsZero() {
		t.Fatal("Code nicht als verwendet markiert")
	}
	l := listOf(t, e, op)
	if s := l["resets"].([]any)[0].(map[string]any)["state"]; s != "used" {
		t.Fatalf("Liste: %v", s)
	}
}

func TestAccountResetErrors(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	other := invited(t, e, op)
	code := e.resetCode(op, friend)
	wrong := "2345-6789"
	for _, c := range []struct{ email, code, want string }{
		{"niemand@example.com", code, "reset_code"}, // unbekannte E-Mail
		{other.Email(), code, "reset_code"},         // Code eines anderen Kontos
		{friend.Email(), wrong, "reset_code"},       // falscher Code
		{friend.Email(), "OOOO-IIII", "reset_code"}, // kein gültiges Format
	} {
		r := e.reset(c.email, c.code, newPassword, "")
		if r.code != http.StatusBadRequest || errCode(t, r, "code") != c.want {
			t.Fatalf("%s/%s: %d %s", c.email, c.code, r.code, r.body)
		}
		if strings.Contains(r.body, friend.Email()) {
			t.Fatal("E-Mail in der Antwort")
		}
	}
	// abgelaufen nach 30 min: eigener Text
	e.s.Now = func() time.Time { return now.Add(31 * time.Minute) }
	if r := e.reset(friend.Email(), code, newPassword, "198.51.100.7"); r.code != http.StatusBadRequest || errCode(t, r, "code") != "reset_expired" {
		t.Fatalf("abgelaufen: %d %s", r.code, r.body)
	}
	// widerrufen
	e.s.Now = func() time.Time { return now.Add(time.Hour) }
	c2 := e.resetCode(op, other)
	l := listOf(t, e, op)
	var id string
	for _, x := range l["resets"].([]any) {
		if m := x.(map[string]any); m["state"] == "open" {
			id = m["id"].(string)
		}
	}
	if r := e.do("POST", "/api/invite/revoke", fmt.Sprintf(`{"id":%q}`, id), op); r.code != http.StatusOK {
		t.Fatalf("Reset-Code widerrufen: %d", r.code)
	}
	if r := e.reset(other.Email(), c2, newPassword, "198.51.100.7"); r.code != http.StatusBadRequest || errCode(t, r, "code") != "reset_code" {
		t.Fatalf("widerrufener Code: %d %s", r.code, r.body)
	}
	if u, _ := testApp.FindRecordById("users", other.Id); u.ValidatePassword(newPassword) {
		t.Fatal("Passwort trotz Fehler geändert")
	}
}

// Nach 5 falschen Codes für eine gefundene E-Mail verfallen deren offene Reset-Codes (5.2).
func TestAccountResetFailsPerAccount(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	code := e.resetCode(op, friend)
	for i := 0; i < 5; i++ {
		ip := fmt.Sprintf("203.0.113.%d", 60+i) // je Versuch eine andere IP: das Limit je IP greift nicht
		if r := e.reset(friend.Email(), "2345-6789", newPassword, ip); r.code != http.StatusBadRequest {
			t.Fatalf("Versuch %d: %d", i+1, r.code)
		}
	}
	if r := e.reset(friend.Email(), code, newPassword, "203.0.113.99"); r.code != http.StatusBadRequest || errCode(t, r, "code") != "reset_code" {
		t.Fatalf("richtiger Code nach 5 Fehlversuchen: %d %s", r.code, r.body)
	}
	// ein neuer Code des Einladenden gilt wieder
	e.s.Now = func() time.Time { return now.Add(11 * time.Minute) }
	code2 := e.resetCode(op, friend)
	e.s.Now = func() time.Time { return now.Add(31 * time.Minute) }
	if r := e.reset(friend.Email(), code2, newPassword, "203.0.113.98"); r.code != http.StatusOK {
		t.Fatalf("neuer Code: %d %s", r.code, r.body)
	}
}

// Ein neuer Code während der Sperre (noch im Fenster des 5. Fehlversuchs) übersteht einen Tippfehler: Die
// Fehlversuche galten den alten Codes.
func TestAccountResetNewCodeDuringBlock(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	e.resetCode(op, friend)
	for i := 0; i < 5; i++ {
		if r := e.reset(friend.Email(), "2345-6789", newPassword, fmt.Sprintf("203.0.113.%d", 80+i)); r.code != http.StatusBadRequest {
			t.Fatalf("Versuch %d: %d", i+1, r.code)
		}
	}
	e.s.Now = func() time.Time { return now.Add(10 * time.Minute) }
	code2 := e.resetCode(op, friend)
	if r := e.reset(friend.Email(), "2345-6789", newPassword, "203.0.113.90"); r.code != http.StatusBadRequest {
		t.Fatalf("Tippfehler: %d", r.code)
	}
	if r := e.reset(friend.Email(), code2, newPassword, "203.0.113.91"); r.code != http.StatusOK {
		t.Fatalf("richtiger neuer Code nach einem Tippfehler: %d %s", r.code, r.body)
	}
}

// Limit je IP (nur abgewiesene zählen, belegt vor der Prüfung) und globaler Deckel; zwei X-Forwarded-For-Absender
// zählen getrennt.
func TestAccountResetRateLimits(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	code := e.resetCode(op, friend)
	for i := 0; i < 10; i++ {
		if r := e.reset("niemand@example.com", "2345-6789", newPassword, "203.0.113.70"); r.code != http.StatusBadRequest {
			t.Fatalf("Versuch %d: %d", i+1, r.code)
		}
	}
	// gesperrt, bevor geprüft wird: auch der richtige Code verrät nichts
	if r := e.reset(friend.Email(), code, newPassword, "203.0.113.70"); r.code != http.StatusTooManyRequests {
		t.Fatalf("11. Versuch: %d", r.code)
	}
	if r := e.reset(friend.Email(), code, newPassword, "198.51.100.1, 203.0.113.70"); r.code != http.StatusTooManyRequests {
		t.Fatalf("gefälschter linker Eintrag umgeht das Limit: %d", r.code)
	}
	// Erfolg gibt seinen Platz zurück
	if r := e.reset(friend.Email(), code, newPassword, "203.0.113.71"); r.code != http.StatusOK {
		t.Fatalf("anderer Absender: %d %s", r.code, r.body)
	}
	for i := 0; i < 9; i++ {
		if r := e.reset("niemand@example.com", "2345-6789", newPassword, "203.0.113.71"); r.code != http.StatusBadRequest {
			t.Fatalf("nach Erfolg, Versuch %d: %d", i+1, r.code)
		}
	}
	// Globaler Deckel: 100 abgewiesene je Stunde, dann 429 auch für neue Absender (die 10 + 9 + 1 von oben zählen mit)
	n := 19
	for ip := 1; n < 100; ip++ {
		for j := 0; j < 10 && n < 100; j++ {
			if r := e.reset("niemand@example.com", "2345-6789", newPassword, fmt.Sprintf("192.0.2.%d", ip)); r.code != http.StatusBadRequest {
				t.Fatalf("Deckel zu früh bei %d: %d", n, r.code)
			}
			n++
		}
	}
	if r := e.reset("niemand@example.com", "2345-6789", newPassword, "198.51.100.200"); r.code != http.StatusTooManyRequests {
		t.Fatalf("über dem Deckel: %d", r.code)
	}
	e.s.Now = func() time.Time { return now.Add(time.Hour) }
	if r := e.reset("niemand@example.com", "2345-6789", newPassword, "198.51.100.200"); r.code != http.StatusBadRequest {
		t.Fatalf("nach einer Stunde: %d", r.code)
	}
}

// Gleichzeitig eingelöst: genau eine Anfrage setzt das Passwort.
func TestAccountResetConcurrent(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	code := e.resetCode(op, friend)
	var ok atomic.Int32
	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			r := e.reset(friend.Email(), code, fmt.Sprintf("passwort-nummer-%d", i), fmt.Sprintf("203.0.113.%d", 120+i))
			if r.code == http.StatusOK {
				ok.Add(1)
			}
		}(i)
	}
	wg.Wait()
	if n := ok.Load(); n != 1 {
		t.Fatalf("%d gleichzeitige Erfolge", n)
	}
}

// Konto löschen räumt die eigenen Codes ab; ein Reset-Code für ein gelöschtes Konto gilt nicht.
func TestResetAfterDelete(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	code := e.resetCode(op, friend)
	email := friend.Email()
	if _, err := DeleteAccount(testApp, friend.Id); err != nil {
		t.Fatal(err)
	}
	if r := e.reset(email, code, newPassword, ""); r.code != http.StatusBadRequest {
		t.Fatalf("gelöschtes Konto: %d", r.code)
	}
	if _, err := DeleteAccount(testApp, op.Id); err != nil {
		t.Fatal(err)
	}
	if n, _ := testApp.CountRecords("invites"); n != 0 {
		t.Fatalf("%d Codes nach dem Löschen des Einladenden", n)
	}
}

// Ein Speicherfehler, der nicht am Passwort liegt, ist kein Eingabefehler: 500, der Code bleibt offen.
func TestAccountResetSaveError(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	code := e.resetCode(op, friend)
	var fail atomic.Bool
	fail.Store(true)
	id := testApp.OnRecordUpdate("users").BindFunc(func(ev *core.RecordEvent) error {
		if fail.Load() {
			return errors.New("database is locked")
		}
		return ev.Next()
	})
	t.Cleanup(func() { testApp.OnRecordUpdate("users").Unbind(id) })
	if r := e.reset(friend.Email(), code, newPassword, ""); r.code != http.StatusInternalServerError || strings.Contains(r.body, "passt nicht") {
		t.Fatalf("Speicherfehler: %d %s", r.code, r.body)
	}
	fail.Store(false)
	if r := e.reset(friend.Email(), code, newPassword, ""); r.code != http.StatusOK {
		t.Fatalf("danach mit demselben Code: %d %s", r.code, r.body)
	}
}

// Höchstlänge wie PocketBase: 71 Zeichen (Runen) und für bcrypt 72 Bytes (Korrektur A23).
func TestAccountResetMaxLength(t *testing.T) {
	e := setup(t)
	op := legacyUser(t)
	friend := invited(t, e, op)
	code := e.resetCode(op, friend)
	for _, c := range []struct{ pw, want string }{
		{strings.Repeat("a", 72), "Höchstens 71 Zeichen."},
		{strings.Repeat("äöü", 17), msgPasswordBytes}, // 51 Zeichen, 102 Bytes: bcrypt nähme es nicht
	} {
		r := e.reset(friend.Email(), code, c.pw, "")
		if r.code != http.StatusBadRequest || errCode(t, r, "password") != "reset_password" || !strings.Contains(r.body, c.want) {
			t.Fatalf("%d Zeichen: %d %s", utf8.RuneCountInString(c.pw), r.code, r.body)
		}
	}
	umlaut := strings.Repeat("ü", 36) // 36 Zeichen, genau 72 Bytes: geht (vorher als „über 71 Zeichen“ abgewiesen)
	if r := e.reset(friend.Email(), code, umlaut, ""); r.code != http.StatusOK {
		t.Fatalf("36 Umlaute: %d %s", r.code, r.body)
	}
	if u, _ := testApp.FindRecordById("users", friend.Id); !u.ValidatePassword(umlaut) {
		t.Fatal("Passwort nicht gesetzt")
	}
}

// Auch der Link aus der Mail (PocketBase confirm-password-reset) entfernt die Passkeys des Kontos (Gegenprüfung 24. 12. 2026).
func TestMailResetRemovesPasskeys(t *testing.T) {
	e := setup(t)
	u := legacyUser(t)
	other := legacyUser(t)
	pkCol, _ := testApp.FindCollectionByNameOrId("passkeys")
	for i, owner := range []string{u.Id, other.Id} {
		pk := core.NewRecord(pkCol)
		pk.Set("user", owner)
		pk.Set("cred_id", fmt.Sprintf("mail-%d", i))
		pk.Set("name", "iPhone")
		pk.Set("data", `{"id":"x"}`)
		if err := testApp.Save(pk); err != nil {
			t.Fatal(err)
		}
	}
	tok, err := u.NewPasswordResetToken()
	if err != nil {
		t.Fatal(err)
	}
	// falsches Token: nichts passiert
	if r := e.do("POST", "/api/collections/users/confirm-password-reset", `{"token":"x","password":"neues-passwort-1","passwordConfirm":"neues-passwort-1"}`, nil); r.code != http.StatusBadRequest {
		t.Fatalf("falsches Token: %d %s", r.code, r.body)
	}
	if n, _ := testApp.CountRecords("passkeys", dbx.HashExp{"user": u.Id}); n != 1 {
		t.Fatalf("Passkey nach gescheitertem Zurücksetzen weg (%d)", n)
	}
	if r := e.do("POST", "/api/collections/users/confirm-password-reset", fmt.Sprintf(`{"token":%q,"password":"neues-passwort-1","passwordConfirm":"neues-passwort-1"}`, tok), nil); r.code != http.StatusNoContent {
		t.Fatalf("Zurücksetzen per Mail: %d %s", r.code, r.body)
	}
	if n, _ := testApp.CountRecords("passkeys", dbx.HashExp{"user": u.Id}); n != 0 {
		t.Fatalf("%d Passkeys nach dem Zurücksetzen per Mail", n)
	}
	if n, _ := testApp.CountRecords("passkeys", dbx.HashExp{"user": other.Id}); n != 1 {
		t.Fatalf("Passkey eines anderen Kontos entfernt (%d)", n)
	}
}

// Setzt der Betreiber im Dashboard ein neues Passwort, fallen die Passkeys weg (sonst käme ein verlorenes Gerät weiter
// hinein); andere Änderungen dort und „Passwort ändern“ des Kontos selbst lassen sie stehen.
func TestDashboardPasswordRemovesPasskeys(t *testing.T) {
	e := setup(t)
	u := legacyUser(t)
	other := legacyUser(t)
	su := superuser(t)
	pkCol, _ := testApp.FindCollectionByNameOrId("passkeys")
	for i, owner := range []string{u.Id, other.Id} {
		pk := core.NewRecord(pkCol)
		pk.Set("user", owner)
		pk.Set("cred_id", fmt.Sprintf("dash-%d", i))
		pk.Set("name", "iPhone")
		pk.Set("data", `{"id":"x"}`)
		if err := testApp.Save(pk); err != nil {
			t.Fatal(err)
		}
	}
	count := func(id string) int64 {
		n, err := testApp.CountRecords("passkeys", dbx.HashExp{"user": id})
		if err != nil {
			t.Fatal(err)
		}
		return n
	}
	before, own, set := strings.Repeat("alt", 4), strings.Repeat("eigen", 3), strings.Repeat("neu", 4)
	pass := func(p string) string { return fmt.Sprintf(`"password":%q,"passwordConfirm":%q`, p, p) }
	u.SetPassword(before)
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	path := "/api/collections/users/records/" + u.Id
	if r := e.do("PATCH", path, `{"name":"Neu"}`, su); r.code != http.StatusOK || count(u.Id) != 1 {
		t.Fatalf("Name geändert: %d %s, %d Passkeys", r.code, r.body, count(u.Id))
	}
	if r := e.do("PATCH", path, "{"+pass("kurz")+"}", su); r.code != http.StatusBadRequest || count(u.Id) != 1 {
		t.Fatalf("abgelehntes Passwort: %d, %d Passkeys", r.code, count(u.Id))
	}
	if r := e.do("PATCH", path, fmt.Sprintf(`{"oldPassword":%q,%s}`, before, pass(own)), u); r.code != http.StatusOK || count(u.Id) != 1 {
		t.Fatalf("selbst geändert: %d %s, %d Passkeys", r.code, r.body, count(u.Id))
	}
	if r := e.do("PATCH", path, "{"+pass(set)+"}", su); r.code != http.StatusOK {
		t.Fatalf("Passwort im Dashboard: %d %s", r.code, r.body)
	}
	if n := count(u.Id); n != 0 {
		t.Fatalf("%d Passkeys nach dem neuen Passwort", n)
	}
	if n := count(other.Id); n != 1 {
		t.Fatalf("Passkey eines anderen Kontos entfernt (%d)", n)
	}
}
