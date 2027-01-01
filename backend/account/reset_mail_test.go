package account

import (
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// Passwort vergessen mit Code per Mail (F9, reset_mail.go).

var resetMailCode = regexp.MustCompile(`>([2-9A-Z]{4}-[2-9A-Z]{4})</p>`)

func (m *mailbox) forgot(email, ip string) resp {
	return m.do("POST", "/api/account/reset/mail", fmt.Sprintf(`{"email":%q}`, email), nil, "X-Forwarded-For", ip)
}

func (m *mailbox) forgotCode(u *core.Record) string {
	m.t.Helper()
	m.s.sendResetMail(u.Email())
	x := m.next()
	f := resetMailCode.FindStringSubmatch(x.t.Body)
	if x.to != u.Email() || f == nil || strings.Contains(x.t.Body, "{APP_URL}") {
		m.t.Fatalf("Mail an %q ohne Code oder mit Platzhalter", x.to)
	}
	return f[1]
}

func addPasskey(t *testing.T, u *core.Record, cred string) {
	t.Helper()
	c, _ := testApp.FindCollectionByNameOrId("passkeys")
	pk := core.NewRecord(c)
	pk.Set("user", u.Id)
	pk.Set("cred_id", cred)
	pk.Set("name", "iPhone")
	pk.Set("data", `{"id":"x"}`)
	if err := testApp.Save(pk); err != nil {
		t.Fatal(err)
	}
}

func TestResetMailFlow(t *testing.T) {
	m := mailSetup(t)
	u, other := newUser(t), newUser(t)
	addPasskey(t, u, "mail-u")
	addPasskey(t, other, "mail-o")
	oldToken, _ := u.NewAuthToken()
	// Groß-/Kleinschreibung egal, die Mail geht an die Adresse im Konto
	r := m.forgot(" "+strings.ToUpper(u.Email())+" ", "203.0.113.1")
	if r.code != http.StatusOK || r.json(t)["minutes"] != float64(30) {
		t.Fatalf("anfordern: %d %s", r.code, r.body)
	}
	x := m.next()
	f := resetMailCode.FindStringSubmatch(x.t.Body)
	if x.to != u.Email() || f == nil {
		t.Fatalf("Mail an %q", x.to)
	}
	code := f[1]
	// gilt nicht für ein anderes Konto, ein falscher Code verbraucht ihn nicht
	if r := m.reset(other.Email(), code, newPassword, ""); errCode(t, r, "code") != "reset_code" {
		t.Fatalf("fremdes Konto: %s", r.body)
	}
	if r := m.reset(u.Email(), "2345-6789", newPassword, ""); errCode(t, r, "code") != "reset_code" {
		t.Fatalf("falscher Code: %s", r.body)
	}
	r = m.reset(u.Email(), strings.ToLower(code), newPassword, "")
	if r.code != http.StatusOK || r.json(t)["token"] == "" {
		t.Fatalf("zurücksetzen: %d %s", r.code, r.body)
	}
	got := fresh(t, u.Id)
	if !got.ValidatePassword(newPassword) || !got.Verified() {
		t.Fatal("Passwort oder bestätigte Adresse fehlt")
	}
	if c := m.withToken("/api/account/consent", oldToken); c != http.StatusUnauthorized {
		t.Fatalf("alte Anmeldung gilt noch: %d", c)
	}
	for id, want := range map[string]int64{u.Id: 0, other.Id: 1} {
		if n, _ := testApp.CountRecords("passkeys", dbx.HashExp{"user": id}); n != want {
			t.Fatalf("Passkeys %d statt %d", n, want)
		}
	}
	if r := m.reset(u.Email(), code, newPassword, ""); errCode(t, r, "code") != "reset_code" {
		t.Fatalf("zweites Mal: %s", r.body)
	}
}

// Die Antwort verrät nicht, ob es das Konto gibt, auch nicht über Grenzen oder einen gescheiterten Versand.
func TestResetMailHidesAccount(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t)
	m.err = errors.New("550 unbekannt")
	for i := 0; i <= resetMailLimit; i++ {
		a := m.forgot(u.Email(), fmt.Sprintf("203.0.113.%d", i+1))
		b := m.forgot("niemand@example.com", fmt.Sprintf("198.51.100.%d", i+1))
		want := http.StatusOK
		if i == resetMailLimit {
			want = http.StatusTooManyRequests
		}
		if a.code != want || b.code != want || a.body != b.body {
			t.Fatalf("%d: %d %s / %d %s", i, a.code, a.body, b.code, b.body)
		}
	}
	m.s.sendResetMail("niemand@example.com")
	if len(m.s.resetMails) > 1 {
		t.Fatal("Code ohne Konto")
	}
	if r := m.forgot("kaputt", "203.0.113.200"); errCode(t, r, "email") != "email_invalid" {
		t.Fatalf("ungültig: %s", r.body)
	}
	m.s.MailOn = func() bool { return false }
	if r := m.forgot(u.Email(), "203.0.113.201"); r.code != http.StatusConflict || errCode(t, r, "mail") != "email_off" {
		t.Fatalf("ohne Versand: %d %s", r.code, r.body)
	}
}

func TestResetMailLimits(t *testing.T) {
	m := mailSetup(t)
	n := 0
	for ip := 1; n < resetMailGlobalLimit; ip++ {
		addr := fmt.Sprintf("203.0.113.%d", ip)
		for j := 0; j < resetMailIPLimit; j++ {
			if r := m.forgot(fmt.Sprintf("x%d@example.com", n), addr); r.code != http.StatusOK {
				t.Fatalf("%d: %d %s", n, r.code, r.body)
			}
			n++
		}
		if ip == 1 {
			if r := m.forgot("y@example.com", addr); r.code != http.StatusTooManyRequests {
				t.Fatalf("je IP: %d", r.code)
			}
		}
	}
	if r := m.forgot("z@example.com", "198.51.100.1"); r.code != http.StatusTooManyRequests {
		t.Fatalf("insgesamt: %d", r.code)
	}
	m.at = m.at.Add(time.Hour)
	if r := m.forgot("z@example.com", "198.51.100.1"); r.code != http.StatusOK {
		t.Fatalf("nach einer Stunde: %d", r.code)
	}
}

func TestResetMailInvalid(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t)
	// abgelaufen
	second := m.forgotCode(u)
	m.at = m.at.Add(resetTTL)
	if r := m.reset(u.Email(), second, newPassword, ""); errCode(t, r, "code") != "reset_expired" {
		t.Fatalf("abgelaufen: %s", r.body)
	}
	// falsche Eingaben und eine weitere Anfrage (auch mit gescheitertem Versand) entwerten den Code nicht
	code := m.forgotCode(u)
	m.err = errors.New("421")
	m.s.sendResetMail(u.Email())
	m.err = nil
	m.forgotCode(u)
	for i := 0; i <= resetFailLimit; i++ {
		m.reset(u.Email(), "2345-6789", newPassword, fmt.Sprintf("203.0.113.%d", i+1))
	}
	if r := m.reset(u.Email(), code, newPassword, "203.0.113.99"); r.code != http.StatusOK {
		t.Fatalf("früherer Code: %s", r.body)
	}
	// ein neues Passwort macht den Code ungültig
	code = m.forgotCode(u)
	p := fresh(t, u.Id)
	p.SetPassword("anderes-passwort")
	if err := testApp.Save(p); err != nil {
		t.Fatal(err)
	}
	if r := m.reset(u.Email(), code, newPassword, "203.0.113.98"); errCode(t, r, "code") != "reset_code" {
		t.Fatalf("nach neuem Passwort: %s", r.body)
	}
}

func TestResetMailOnce(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t)
	code := m.forgotCode(u)
	var ok atomic.Int32
	var wg sync.WaitGroup
	for i := range 6 {
		wg.Go(func() {
			if m.reset(u.Email(), code, newPassword, fmt.Sprintf("203.0.113.%d", i+1)).code == http.StatusOK {
				ok.Add(1)
			}
		})
	}
	wg.Wait()
	if ok.Load() != 1 {
		t.Fatalf("%d-mal eingelöst", ok.Load())
	}
}

// Ein Speicherfehler verbraucht den Code nicht.
func TestResetMailKeepsCodeOnError(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t)
	code := m.forgotCode(u)
	id := testApp.OnRecordUpdate("users").BindFunc(func(e *core.RecordEvent) error { return errors.New("kaputt") })
	r := m.reset(u.Email(), code, newPassword, "")
	testApp.OnRecordUpdate("users").Unbind(id)
	if r.code != http.StatusInternalServerError {
		t.Fatalf("Speicherfehler: %d %s", r.code, r.body)
	}
	if r := m.reset(u.Email(), code, newPassword, ""); r.code != http.StatusOK {
		t.Fatalf("danach: %d %s", r.code, r.body)
	}
}

// Die Link-Routen von PocketBase gibt es nur noch für Superuser (Zugang zum Dashboard).
func TestBuiltinResetBlocked(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t)
	tok, err := u.NewPasswordResetToken()
	if err != nil {
		t.Fatal(err)
	}
	bodies := map[string]string{
		"request-password-reset": fmt.Sprintf(`{"email":%q}`, u.Email()),
		"confirm-password-reset": fmt.Sprintf(`{"token":%q,"password":"neues-passwort-1","passwordConfirm":"neues-passwort-1"}`, tok),
		"request-verification":   fmt.Sprintf(`{"email":%q}`, u.Email()),
		"confirm-verification":   `{"token":"x"}`,
	}
	for action, body := range bodies {
		for _, c := range []string{"users", "USERS", u.Collection().Id} {
			for _, end := range []string{"", "/"} {
				if r := m.do("POST", "/api/collections/"+c+"/"+action+end, body, nil); r.code != http.StatusNotFound {
					t.Fatalf("%s/%s%s: %d %s", c, action, end, r.code, r.body)
				}
			}
		}
	}
	if fresh(t, u.Id).ValidatePassword("neues-passwort-1") {
		t.Fatal("Passwort gesetzt")
	}
	if r := m.do("POST", "/api/collections/_superusers/request-password-reset", `{"email":"niemand@example.com"}`, nil); r.code != http.StatusNoContent {
		t.Fatalf("Superuser: %d %s", r.code, r.body)
	}
}
