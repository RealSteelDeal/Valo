package account

import (
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// E-Mail-Adresse selbst ändern (F9, email.go): Code an die neue Adresse, Nachricht an die alte.

type sentMail struct {
	to string
	t  core.EmailTemplate
}

type mailbox struct {
	*env
	ch  chan sentMail
	err error
	at  time.Time
}

func mailSetup(t *testing.T) *mailbox {
	m := &mailbox{env: setup(t), ch: make(chan sentMail, 20), at: now}
	m.s.Now = func() time.Time { return m.at }
	m.s.MailOn = func() bool { return true }
	m.s.Send = func(to string, tpl core.EmailTemplate) error {
		if m.err != nil {
			return m.err
		}
		m.ch <- sentMail{to, tpl}
		return nil
	}
	return m
}

func (m *mailbox) next() sentMail {
	m.t.Helper()
	select {
	case x := <-m.ch:
		return x
	case <-time.After(5 * time.Second):
		m.t.Fatal("keine Mail")
		return sentMail{}
	}
}

func (m *mailbox) request(u *core.Record, email, pw string) resp {
	return m.do("POST", "/api/account/email", fmt.Sprintf(`{"email":%q,"password":%q}`, email, pw), u)
}

func (m *mailbox) confirm(u *core.Record, code string) resp {
	return m.do("POST", "/api/account/email/confirm", fmt.Sprintf(`{"code":%q}`, code), u)
}

var mailCode = regexp.MustCompile(`>(\d{6})</p>`)

// open fordert einen Code an und liest ihn aus der Mail.
func (m *mailbox) open(u *core.Record, email string) string {
	m.t.Helper()
	if r := m.request(u, email, "geheim-12345"); r.code != http.StatusOK {
		m.t.Fatalf("anfordern: %d %s", r.code, r.body)
	}
	x := m.next()
	f := mailCode.FindStringSubmatch(x.t.Body)
	if x.to != email || f == nil || strings.Contains(x.t.Body, "{APP_URL}") {
		m.t.Fatalf("Mail an %q ohne Code oder mit Platzhalter", x.to)
	}
	return f[1]
}

func wrongCode(code string) string {
	if code == "000000" {
		return "000001"
	}
	return "000000"
}

func fresh(t *testing.T, id string) *core.Record {
	t.Helper()
	u, err := testApp.FindRecordById("users", id)
	if err != nil {
		t.Fatal(err)
	}
	return u
}

func TestEmailChangeFlow(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t) // Konto ohne Einwilligung A: Anmeldefelder bleiben änderbar (guard.go)
	old := u.Email()
	oldToken, _ := u.NewAuthToken()
	code := m.open(u, "Neu@Example.com")
	if fresh(t, u.Id).Email() != old {
		t.Fatal("Adresse schon vor dem Code geändert")
	}
	if r := m.do("GET", "/api/account/email", "", u); r.code != http.StatusOK || r.json(t)["email"] != "Neu@Example.com" || r.json(t)["expires"] != "2026-12-05T10:15:00Z" || strings.Contains(r.body, code) {
		t.Fatalf("offener Wechsel: %s", r.body)
	}
	if r := m.confirm(u, wrongCode(code)); r.code != http.StatusBadRequest || errCode(t, r, "code") != "email_code" {
		t.Fatalf("falscher Code: %d %s", r.code, r.body)
	}
	r := m.confirm(u, code[:3]+" "+code[3:])
	if r.code != http.StatusOK {
		t.Fatalf("bestätigen: %d %s", r.code, r.body)
	}
	got := fresh(t, u.Id)
	if got.Email() != "Neu@Example.com" || !got.Verified() || !got.ValidatePassword("geheim-12345") {
		t.Fatal("Konto nicht umgestellt")
	}
	token, _ := r.json(t)["token"].(string)
	if m.withToken("/api/account/consent", token) != http.StatusOK || m.withToken("/api/account/consent", oldToken) != http.StatusUnauthorized {
		t.Fatal("neue Anmeldung gilt nicht oder alte gilt noch")
	}
	// Nachricht an die bisherige Adresse, ohne die neue zu nennen
	if x := m.next(); x.to != old || strings.Contains(strings.ToLower(x.t.Body), "neu@example.com") || strings.Contains(x.t.Body, "{APP_URL}") {
		t.Fatalf("Nachricht an %q: %s", x.to, x.t.Body)
	}
	if r := m.confirm(got, code); errCode(t, r, "code") != "email_code_gone" {
		t.Fatalf("Code zweimal verwendbar: %s", r.body)
	}
	if r := m.do("GET", "/api/account/email", "", got); r.json(t)["email"] != "" {
		t.Fatalf("Wechsel noch offen: %s", r.body)
	}
}

func TestEmailChangeRejects(t *testing.T) {
	m := mailSetup(t)
	u, other := newUser(t), newUser(t)
	for _, p := range []string{"/api/account/email", "/api/account/email/confirm"} {
		if r := m.do("POST", p, `{}`, nil); r.code != http.StatusUnauthorized {
			t.Fatalf("%s ohne Login: %d", p, r.code)
		}
	}
	if r := m.do("GET", "/api/account/email", "", nil); r.code != http.StatusUnauthorized {
		t.Fatalf("GET ohne Login: %d", r.code)
	}
	for _, c := range []struct{ email, pw, field, code string }{
		{"", "geheim-12345", "email", "email_invalid"},
		{"kein-at", "geheim-12345", "email", "email_invalid"},
		{"a@b@c.at", "geheim-12345", "email", "email_invalid"},
		{strings.ToUpper(u.Email()), "geheim-12345", "email", "email_same"},
		{"neu2@example.com", "falsch", "password", "account_password"},
		{strings.ToUpper(other.Email()), "geheim-12345", "email", "email_taken"},
	} {
		if r := m.request(u, c.email, c.pw); r.code != http.StatusBadRequest || errCode(t, r, c.field) != c.code {
			t.Fatalf("%q: %d %s", c.email, r.code, r.body)
		}
	}
	// Ob es die Adresse gibt, erfährt nur, wer das Passwort kennt
	if r := m.request(u, other.Email(), "falsch"); errCode(t, r, "password") != "account_password" {
		t.Fatalf("vergebene Adresse ohne Passwort: %s", r.body)
	}
	if len(m.ch) != 0 {
		t.Fatal("Mail trotz Ablehnung")
	}
	m.s.MailOn = func() bool { return false }
	if r := m.request(u, "neu2@example.com", "geheim-12345"); r.code != http.StatusConflict || errCode(t, r, "mail") != "email_off" {
		t.Fatalf("ohne Mail-Versand: %d %s", r.code, r.body)
	}
	m.s.MailOn = func() bool { return true }
	m.err = errors.New("550 neu2@example.com unbekannt")
	if r := m.request(u, "neu2@example.com", "geheim-12345"); r.code != http.StatusBadGateway || errCode(t, r, "mail") != "email_send" || strings.Contains(r.body, "550") {
		t.Fatalf("Versand scheitert: %d %s", r.code, r.body)
	}
	if m.s.pendingEmail(u, now) != nil {
		t.Fatal("Wechsel offen, obwohl keine Mail hinausging")
	}
}

func TestEmailChangeLimits(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t)
	code := m.open(u, "a1@example.com")
	// ein neuer Code löst den alten ab
	code2 := m.open(u, "a2@example.com")
	if code != code2 {
		if r := m.confirm(u, code); errCode(t, r, "code") != "email_code" {
			t.Fatalf("alter Code: %s", r.body)
		}
	}
	// gleichzeitiges Raten bekommt zusammen nie mehr als die erlaubten Versuche
	var wg sync.WaitGroup
	for i := 0; i < 10; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); m.confirm(u, wrongCode(code2)) }()
	}
	wg.Wait()
	if r := m.confirm(u, code2); errCode(t, r, "code") != "email_code_gone" {
		t.Fatalf("nach zu vielen Versuchen: %s", r.body)
	}
	// abgelaufen
	code3 := m.open(u, "a3@example.com")
	m.at = now.Add(emailTTL)
	if r := m.confirm(u, code3); errCode(t, r, "code") != "email_code_gone" {
		t.Fatalf("abgelaufen: %s", r.body)
	}
	m.open(u, "a4@example.com")
	m.open(u, "a5@example.com")
	if r := m.request(u, "a6@example.com", "geheim-12345"); r.code != http.StatusTooManyRequests {
		t.Fatalf("sechster Code in einer Stunde: %d", r.code)
	}
	// falsche Passwörter: gemeinsame Sperre mit „Konto löschen“
	w := newUser(t)
	for i := 0; i < deleteFailLimit; i++ {
		m.request(w, "b@example.com", "falsch")
	}
	if r := m.request(w, "b@example.com", "geheim-12345"); r.code != http.StatusTooManyRequests {
		t.Fatalf("nach falschen Passwörtern: %d", r.code)
	}
	if r := m.do("POST", "/api/account/delete", `{"password":"geheim-12345"}`, w); r.code != http.StatusTooManyRequests {
		t.Fatalf("Konto löschen nach falschen Passwörtern: %d", r.code)
	}
}

func TestEmailChangeRaces(t *testing.T) {
	m := mailSetup(t)
	u := newUser(t)
	// Adresse zwischen Anfordern und Bestätigen vergeben
	code := m.open(u, "belegt@example.com")
	o := newUser(t)
	o.SetEmail("belegt@example.com")
	if err := testApp.Save(o); err != nil {
		t.Fatal(err)
	}
	if r := m.confirm(u, code); errCode(t, r, "email") != "email_taken" {
		t.Fatalf("inzwischen vergeben: %s", r.body)
	}
	// neues Passwort macht den offenen Wechsel ungültig
	code = m.open(u, "spaeter@example.com")
	p := fresh(t, u.Id)
	p.SetPassword("anderes-passwort")
	if err := testApp.Save(p); err != nil {
		t.Fatal(err)
	}
	if r := m.confirm(p, code); errCode(t, r, "code") != "email_code_gone" {
		t.Fatalf("nach neuem Passwort: %s", r.body)
	}
	// der Code eines Kontos gilt nicht für ein anderes
	a, b := newUser(t), newUser(t)
	code = m.open(a, "c1@example.com")
	if r := m.confirm(b, code); errCode(t, r, "code") != "email_code_gone" {
		t.Fatalf("fremder Code: %s", r.body)
	}
}

// Die Routen von PocketBase umgingen Passwort, Grenzen und die Nachricht an die bisherige Adresse.
func TestBuiltinEmailChangeBlocked(t *testing.T) {
	m := mailSetup(t)
	u, other := newUser(t), newUser(t)
	token, err := u.NewEmailChangeToken("neu-pb@example.com")
	if err != nil {
		t.Fatal(err)
	}
	for _, c := range []string{"users", u.Collection().Id} {
		for _, end := range []string{"", "/"} {
			if r := m.do("POST", "/api/collections/"+c+"/request-email-change"+end, fmt.Sprintf(`{"newEmail":%q}`, other.Email()), u); r.code != http.StatusNotFound {
				t.Fatalf("%s request%s: %d %s", c, end, r.code, r.body)
			}
			if r := m.do("POST", "/api/collections/"+c+"/confirm-email-change"+end, fmt.Sprintf(`{"token":%q,"password":"geheim-12345"}`, token), nil); r.code != http.StatusNotFound {
				t.Fatalf("%s confirm%s: %d %s", c, end, r.code, r.body)
			}
		}
	}
	if r := m.do("POST", "/api/collections/users/request-email%2Dchange", `{"newEmail":"x@example.com"}`, u); r.code != http.StatusNotFound {
		t.Fatalf("kodierter Pfad: %d", r.code)
	}
	if fresh(t, u.Id).Email() != u.Email() {
		t.Fatal("Adresse geändert")
	}
}
