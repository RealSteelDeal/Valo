package admin

import (
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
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
	if err := app.Save(su); err != nil {
		t.Fatal(err)
	}
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		t.Fatal(err)
	}
	own := core.EmailTemplate{Subject: "Eigener Betreff", Body: "<p>eigen {TOKEN}</p>"}
	users.ResetPasswordTemplate = own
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
		if !strings.Contains(tpl.Subject, "{APP_NAME}:") || strings.Contains(tpl.Body, "Hello") || !strings.Contains(tpl.Body, "Hallo,") {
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
	if changed, err := Mails(app); err != nil || changed {
		t.Fatal("zweiter Lauf hat geändert")
	}
}
