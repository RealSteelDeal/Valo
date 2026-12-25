package admin

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

func newApp(t *testing.T) core.App {
	t.Helper()
	dir := t.TempDir()
	app := pocketbase.NewWithConfig(pocketbase.Config{DefaultDataDir: dir})
	if err := app.Bootstrap(); err != nil {
		t.Fatal(err)
	}
	if err := app.RunAllMigrations(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = app.ResetBootstrapState(); os.RemoveAll(dir) })
	return app
}

func superusers(t *testing.T, app core.App) *core.Collection {
	c, err := app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func setSMTP(t *testing.T, app core.App, on bool) {
	s := app.Settings()
	s.SMTP.Enabled = on
	s.SMTP.Host = "smtp.example.at"
	s.SMTP.Port = 465
	if err := app.Save(s); err != nil {
		t.Fatal(err)
	}
}

// Ohne SMTP bleibt MFA aus (sonst sperrte sich der Betreiber aus), mit SMTP geht es an, samt Login-Alarm und
// deutschen Mails mit den Platzhaltern von PocketBase.
func TestEnsureOnlyWithSMTP(t *testing.T) {
	app := newApp(t)
	if err := Ensure(app); err != nil {
		t.Fatal(err)
	}
	if MFA(app) {
		t.Fatal("MFA ohne SMTP eingeschaltet")
	}
	setSMTP(t, app, true)
	if err := Ensure(app); err != nil {
		t.Fatal(err)
	}
	c := superusers(t, app)
	if !MFA(app) || !c.AuthAlert.Enabled {
		t.Fatalf("MFA %v, Alarm %v", c.MFA.Enabled, c.AuthAlert.Enabled)
	}
	if !strings.Contains(c.OTP.EmailTemplate.Body, "{OTP}") || !strings.Contains(c.AuthAlert.EmailTemplate.Body, "{ALERT_INFO}") {
		t.Fatal("Platzhalter fehlen")
	}
	if strings.Contains(c.OTP.EmailTemplate.Subject, "OTP") {
		t.Fatal("Mail noch englisch")
	}
}

// SMTP ausschalten scheitert, solange MFA an ist; `admin mfa off` schaltet beides aus und der nächste Start nicht wieder ein.
func TestSMTPLockedAndOff(t *testing.T) {
	app := newApp(t)
	setSMTP(t, app, true)
	if err := Ensure(app); err != nil {
		t.Fatal(err)
	}
	Register(app)
	su := core.NewRecord(superusers(t, app))
	su.SetEmail("a@example.at")
	su.SetPassword("1234567890ab")
	if err := app.Save(su); err != nil {
		t.Fatal(err)
	}
	tok, err := su.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	pbRouter, err := apis.NewRouter(app)
	if err != nil {
		t.Fatal(err)
	}
	mux, err := pbRouter.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(http.MethodPatch, "/api/settings", strings.NewReader(`{"smtp":{"enabled":false}}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", tok)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "admin mfa off") {
		t.Fatalf("SMTP aus trotz MFA: %d %s", rec.Code, rec.Body.String())
	}
	if err := Off(app); err != nil {
		t.Fatal(err)
	}
	if MFA(app) || app.Settings().SMTP.Enabled {
		t.Fatal("Off hat nicht beides ausgeschaltet")
	}
	if err := Ensure(app); err != nil || MFA(app) {
		t.Fatal("nach Off wieder eingeschaltet")
	}
}

// Deutsche Vorlagen ersetzen die PocketBase-Vorgabe und frühere Valo-Fassungen, im Dashboard Geändertes bleibt;
// Platzhalter bleiben drin, ein zweiter Lauf ändert nichts.
func TestMails(t *testing.T) {
	app := newApp(t)
	su := superusers(t, app)
	su.OTP.EmailTemplate = oldMails[0]
	su.AuthAlert.EmailTemplate = v1AlertMail
	su.VerificationTemplate = v2VerifyMail
	if err := app.Save(su); err != nil {
		t.Fatal(err)
	}
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		t.Fatal(err)
	}
	own := core.EmailTemplate{Subject: "Eigener Betreff", Body: "<p>eigen {TOKEN}</p>"}
	users.ResetPasswordTemplate = own
	// englische Vorgabe einer älteren Version mit eingesetztem altem Namen (so kam sie am 14. 12. 2026 an)
	users.VerificationTemplate = core.EmailTemplate{Subject: "Verify your Trainingslog email",
		Body: "<p>Hello,</p><p>Thank you for joining us at Trainingslog.</p><p><a href=\"{ACTION_URL}\">Verify</a></p>"}
	if err := app.Save(users); err != nil {
		t.Fatal(err)
	}
	if changed, err := Mails(app); err != nil || !changed {
		t.Fatalf("nichts gesetzt: %v", err)
	}
	su = superusers(t, app)
	users, _ = app.FindCollectionByNameOrId("users")
	for name, tpl := range map[string]core.EmailTemplate{
		"su verify": su.VerificationTemplate, "su reset": su.ResetPasswordTemplate, "su change": su.ConfirmEmailChangeTemplate,
		"su otp": su.OTP.EmailTemplate, "su alert": su.AuthAlert.EmailTemplate,
		"users verify": users.VerificationTemplate, "users otp": users.OTP.EmailTemplate, "users alert": users.AuthAlert.EmailTemplate,
	} {
		if !strings.HasSuffix(strings.Fields(tpl.Subject)[1], "Valo:") || strings.Contains(tpl.Body, "Hello") || !strings.Contains(tpl.Body, "Hallo,") ||
			strings.Contains(tpl.Subject+tpl.Body, "Trainingslog") || strings.Contains(tpl.Subject+tpl.Body, "{APP_NAME}") ||
			strings.Contains(tpl.Body, ">VALO<") || !strings.Contains(tpl.Body, "/mail/kopf.png") {
			t.Fatalf("%s nicht deutsch: %q", name, tpl.Subject)
		}
	}
	if !strings.Contains(su.OTP.EmailTemplate.Body, "{OTP}") || !strings.Contains(su.AuthAlert.EmailTemplate.Body, "{ALERT_INFO}") ||
		!strings.Contains(users.VerificationTemplate.Body, "{TOKEN}") {
		t.Fatal("Platzhalter fehlen")
	}
	if !same(users.ResetPasswordTemplate, own) {
		t.Fatal("eigene Vorlage überschrieben")
	}
	if s := app.Settings().Meta; s.AppName != "Valo" || s.SenderName != "Valo" {
		t.Fatalf("Namen nicht nachgezogen: %q, %q", s.AppName, s.SenderName)
	}
	if changed, err := Mails(app); err != nil || changed {
		t.Fatal("zweiter Lauf hat geändert")
	}
}

// Ein eigener Anwendungsname bleibt; nur Vorgabe und alter Name werden zu „Valo“.
func TestMailsKeepOwnName(t *testing.T) {
	app := newApp(t)
	s := app.Settings()
	s.Meta.AppName = "Mein Studio"
	s.Meta.SenderName = "Trainingslog"
	if err := app.Save(s); err != nil {
		t.Fatal(err)
	}
	if _, err := Mails(app); err != nil {
		t.Fatal(err)
	}
	if m := app.Settings().Meta; m.AppName != "Mein Studio" || m.SenderName != "Valo" {
		t.Fatalf("%q, %q", m.AppName, m.SenderName)
	}
}

// Die fest englische Systemwarnung (Sicherung fehlgeschlagen) geht deutsch im Stil der anderen Mails hinaus,
// die Fehlerdetails bleiben; andere Mails bleiben unberührt.
func TestSystemAlertGerman(t *testing.T) {
	app := newApp(t)
	run := func(m *mailer.Message) {
		t.Helper()
		if err := systemAlert(&core.MailerEvent{App: app, Message: m}); err != nil {
			t.Fatal(err)
		}
	}
	m := &mailer.Message{Subject: "[Trainingslog system alert] Autobackup failure",
		HTML: "<p>Trainingslog system alert occurred:</p><p class=\"alert\"><strong>Failed to create backup. Raw error:\ndisk &amp; full</strong></p>"}
	run(m)
	if m.Subject != "⚠️ Valo: Sicherung fehlgeschlagen" || !strings.Contains(m.HTML, "disk &amp; full") ||
		strings.Contains(m.HTML, "Trainingslog") || !strings.Contains(m.HTML, "Hallo,") {
		t.Fatalf("%q %q", m.Subject, m.HTML)
	}
	other := &mailer.Message{Subject: "✉️ Valo: E-Mail-Adresse bestätigen", HTML: "<p>x</p>"}
	run(other)
	if other.HTML != "<p>x</p>" {
		t.Fatal("andere Mail verändert")
	}
}

// N11: Scheitert die Sicherung außerhalb des Servers, bekommt jeder Superuser eine Mail im Stil der App; der
// Fehlertext steht gekürzt und HTML-sicher darin.
func TestOffsiteAlert(t *testing.T) {
	app := newApp(t)
	for _, addr := range []string{"a@example.at", "b@example.at"} {
		su := core.NewRecord(superusers(t, app))
		su.SetEmail(addr)
		su.SetPassword("geheim-12345")
		if err := app.Save(su); err != nil {
			t.Fatal(err)
		}
	}
	var sent []*mailer.Message
	app.OnMailerSend().BindFunc(func(e *core.MailerEvent) error {
		sent = append(sent, e.Message)
		return nil // nicht wirklich verschicken
	})
	OffsiteAlert(app)(errors.New("upload <b>403</b> " + strings.Repeat("x", 600)))
	if len(sent) != 2 || sent[0].To[0].Address == sent[1].To[0].Address {
		t.Fatalf("%d Mails", len(sent))
	}
	m := sent[0]
	if m.Subject != "⚠️ Valo: Sicherung außerhalb des Servers fehlgeschlagen" || !strings.Contains(m.HTML, "upload &lt;b&gt;403&lt;/b&gt;") ||
		strings.Contains(m.HTML, strings.Repeat("x", 501)) || !strings.Contains(m.HTML, "…") || strings.Contains(m.HTML, "{APP_URL}") ||
		strings.Contains(m.HTML, "!") {
		t.Fatalf("%q %q", m.Subject, m.HTML)
	}
}
