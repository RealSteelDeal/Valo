package account

import (
	"archive/zip"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
)

var testApp core.App

// Eine App für alle Tests: echte SQLite-Datenbank mit allen JS-Migrationen des Projekts.
func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pbaccount")
	if err != nil {
		panic(err)
	}
	app := pocketbase.NewWithConfig(pocketbase.Config{DefaultDataDir: dir})
	jsvm.MustRegister(app, jsvm.Config{MigrationsDir: "../pb_migrations"})
	if err := app.Bootstrap(); err != nil {
		panic(err)
	}
	if err := app.RunAllMigrations(); err != nil {
		panic(err)
	}
	RegisterHooks(app)
	testApp = app
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

var now = time.Date(2026, 12, 5, 10, 0, 0, 0, time.UTC)

type env struct {
	t    *testing.T
	s    *Service
	mux  http.Handler
	vars map[string]string
}

func setup(t *testing.T) *env {
	t.Helper()
	for _, q := range []string{
		"DELETE FROM set_logs", "DELETE FROM cardio_logs", "DELETE FROM sessions", "DELETE FROM activities",
		"DELETE FROM hr_imports", "DELETE FROM hr_keys", "DELETE FROM push_subscriptions", "DELETE FROM push_jobs",
		"DELETE FROM templates WHERE [[user]] != ''", "DELETE FROM exercises WHERE [[user]] != ''",
		"DELETE FROM consent_log", "DELETE FROM reports", "DELETE FROM invites", "DELETE FROM inviters", "DELETE FROM users",
	} {
		if _, err := testApp.DB().NewQuery(q).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	if dir, err := PrivateDir(testApp); err == nil {
		os.Remove(filepath.Join(dir, deletedListName))
	}
	vars := map[string]string{}
	s := New(testApp, Config{})
	s.Now = func() time.Time { return now }
	s.Getenv = func(k string) string { return vars[k] }
	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	s.Bind(r)
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	return &env{t, s, mux, vars}
}

type resp struct {
	code int
	body string
}

func (r resp) json(t *testing.T) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal([]byte(r.body), &m); err != nil {
		t.Fatalf("keine JSON-Antwort: %s", r.body)
	}
	return m
}

func (e *env) do(method, path, body string, auth *core.Record, header ...string) resp {
	e.t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	for i := 0; i+1 < len(header); i += 2 {
		req.Header.Set(header[i], header[i+1])
	}
	if auth != nil {
		tok, err := auth.NewAuthToken()
		if err != nil {
			e.t.Fatal(err)
		}
		req.Header.Set("Authorization", tok)
	}
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	return resp{rec.Code, rec.Body.String()}
}

var userN int

func newUser(t *testing.T) *core.Record {
	t.Helper()
	userN++
	c, err := testApp.FindCollectionByNameOrId("users")
	if err != nil {
		t.Fatal(err)
	}
	u := core.NewRecord(c)
	u.SetEmail(fmt.Sprintf("konto%d@example.com", userN))
	u.SetPassword("geheim-12345")
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	return u
}

func superuser(t *testing.T) *core.Record {
	t.Helper()
	c, _ := testApp.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	su, err := testApp.FindAuthRecordByEmail(c, "admin-account@example.com")
	if err == nil {
		return su
	}
	su = core.NewRecord(c)
	su.SetEmail("admin-account@example.com")
	su.SetPassword("geheim-12345")
	if err := testApp.Save(su); err != nil {
		t.Fatal(err)
	}
	return su
}

// ---------- Schema ----------

func TestNewCollectionsWithoutAPIRules(t *testing.T) {
	fields := map[string][]string{
		"invites":     {"kind", "code_hash", "created_by", "target", "expires", "used_at", "used_by", "revoked"},
		"inviters":    {"user", "quota", "can_reset"},
		"consent_log": {"user", "kind", "given", "text", "policy", "source", "at"},
	}
	for name, want := range fields {
		c, err := testApp.FindCollectionByNameOrId(name)
		if err != nil {
			t.Fatalf("%s fehlt: %v", name, err)
		}
		for rule, v := range map[string]*string{"list": c.ListRule, "view": c.ViewRule, "create": c.CreateRule, "update": c.UpdateRule, "delete": c.DeleteRule} {
			if v != nil {
				t.Errorf("%s.%sRule = %q, erwartet null (nur Go-Routen)", name, rule, *v)
			}
		}
		for _, f := range want {
			if c.Fields.GetByName(f) == nil {
				t.Errorf("%s: Feld %s fehlt", name, f)
			}
		}
	}
}

// Über die Records-API erreicht ein Konto die neuen Collections nicht, auch nicht die eigenen Einträge.
func TestRecordsAPIClosed(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	if err := AppendConsent(testApp, u.Id, "b", true, "b1", 1, "onboarding", now); err != nil {
		t.Fatal(err)
	}
	for _, c := range []string{"consent_log", "invites", "inviters"} {
		if r := e.do("GET", "/api/collections/"+c+"/records", "", u); r.code != http.StatusForbidden {
			t.Errorf("%s lesen: %d, erwartet 403", c, r.code)
		}
	}
	body := fmt.Sprintf(`{"user":%q,"kind":"a","given":true,"text":"a1","policy":1,"source":"settings","at":"2020-01-01 00:00:00.000Z"}`, u.Id)
	if r := e.do("POST", "/api/collections/consent_log/records", body, u); r.code != http.StatusForbidden {
		t.Errorf("consent_log anlegen: %d, erwartet 403", r.code)
	}
	if r := e.do("POST", "/api/collections/inviters/records", fmt.Sprintf(`{"user":%q,"quota":20,"can_reset":true}`, u.Id), u); r.code != http.StatusForbidden {
		t.Errorf("inviters anlegen: %d, erwartet 403", r.code)
	}
}

// users_auth_hardening: authAlert aus, Passwort ab 10 Zeichen, kein Löschen über die Records-API.
func TestUsersHardening(t *testing.T) {
	e := setup(t)
	c, _ := testApp.FindCollectionByNameOrId("users")
	if c.AuthAlert.Enabled {
		t.Error("users.authAlert ist an")
	}
	if c.CreateRule != nil || c.DeleteRule != nil {
		t.Errorf("createRule/deleteRule müssen null sein: %v/%v", c.CreateRule, c.DeleteRule)
	}
	if su, _ := testApp.FindCollectionByNameOrId(core.CollectionNameSuperusers); !su.AuthAlert.Enabled {
		t.Error("_superusers.authAlert darf die Migration nicht ändern")
	}

	u := core.NewRecord(c)
	u.SetEmail("kurz@example.com")
	u.SetPassword("neun-zchn")
	if err := testApp.Save(u); err == nil {
		t.Fatal("Passwort mit 9 Zeichen angenommen")
	}
	u.SetPassword("zehn-zeich")
	if err := testApp.Save(u); err != nil {
		t.Fatalf("Passwort mit 10 Zeichen abgewiesen: %v", err)
	}

	if r := e.do("DELETE", "/api/collections/users/records/"+u.Id, "", u); r.code != http.StatusForbidden {
		t.Fatalf("Konto löscht sich über die Records-API: %d, erwartet 403", r.code)
	}
	if _, err := testApp.FindRecordById("users", u.Id); err != nil {
		t.Fatal("Konto nach DELETE verschwunden")
	}
}

func rateRules(t *testing.T) (bool, []core.RateLimitRule) {
	t.Helper()
	rl := testApp.Settings().RateLimits
	return rl.Enabled, rl.Rules
}

func saveSettings(t *testing.T, fn func(s *core.Settings)) {
	t.Helper()
	s, err := testApp.Settings().Clone()
	if err != nil {
		t.Fatal(err)
	}
	fn(s)
	if err := testApp.Save(s); err != nil {
		t.Fatal(err)
	}
}

func hardeningMigration(t *testing.T) *core.Migration {
	t.Helper()
	for _, m := range core.AppMigrations.Items() {
		if strings.HasSuffix(m.File, "_users_auth_hardening.js") {
			return m
		}
	}
	t.Fatal("Migration *_users_auth_hardening.js fehlt")
	return nil
}

func wantOurSettings(t *testing.T, step string) {
	t.Helper()
	on, rules := rateRules(t)
	if !on || len(rules) != 1 || rules[0].Label != "*:auth" || rules[0].MaxRequests != 5 || rules[0].Duration != 60 || rules[0].Audience != "" {
		t.Fatalf("%s: Rate-Limits %v %+v, erwartet nur *:auth 5/60 s", step, on, rules)
	}
	if b := testApp.Settings().Backups; b.Cron != "17 2 * * *" || b.CronMaxKeep != 7 {
		t.Fatalf("%s: Sicherungen %q/%d", step, b.Cron, b.CronMaxKeep)
	}
}

// Die Migration setzt Rate-Limits und Sicherungen nur, wenn noch nichts eingestellt ist, und nimmt beim Zurückrollen
// nur ihre eigenen Werte zurück. Die Proxy-Einstellung fasst sie nie an.
func TestHardeningMigrationSettings(t *testing.T) {
	wantOurSettings(t, "nach allen Migrationen")
	m := hardeningMigration(t)
	proxy := testApp.Settings().TrustedProxy
	before, _ := testApp.Settings().Clone()
	t.Cleanup(func() {
		saveSettings(t, func(s *core.Settings) { s.RateLimits = before.RateLimits; s.Backups = before.Backups })
		if err := m.Up(testApp); err != nil {
			t.Fatal(err)
		}
	})

	if err := m.Down(testApp); err != nil {
		t.Fatal(err)
	}
	if on, rules := rateRules(t); on || len(rules) != 4 {
		t.Fatalf("down: Rate-Limits %v %+v, erwartet PocketBase-Vorgabe (aus)", on, rules)
	}
	c, _ := testApp.FindCollectionByNameOrId("users")
	if !c.AuthAlert.Enabled || c.DeleteRule == nil || *c.DeleteRule != "id = @request.auth.id" || c.CreateRule != nil {
		t.Fatalf("down: users authAlert %v deleteRule %v createRule %v", c.AuthAlert.Enabled, c.DeleteRule, c.CreateRule)
	}
	if b := testApp.Settings().Backups; b.Cron != "" {
		t.Fatalf("down: Sicherungen %q", b.Cron)
	}
	if err := m.Up(testApp); err != nil {
		t.Fatal(err)
	}
	wantOurSettings(t, "up nach down")

	// Im Dashboard gesetzte Werte bleiben in beide Richtungen.
	own := []core.RateLimitRule{{Label: "/api/", MaxRequests: 100, Duration: 10}}
	saveSettings(t, func(s *core.Settings) {
		s.RateLimits.Enabled = true
		s.RateLimits.Rules = own
		s.Backups.Cron = "0 4 * * *"
		s.Backups.CronMaxKeep = 3
	})
	for _, step := range []func(core.App) error{m.Down, m.Up} {
		if err := step(testApp); err != nil {
			t.Fatal(err)
		}
		on, rules := rateRules(t)
		if !on || len(rules) != 1 || rules[0].Label != "/api/" || rules[0].MaxRequests != 100 {
			t.Fatalf("Dashboard-Rate-Limits verändert: %v %+v", on, rules)
		}
		if b := testApp.Settings().Backups; b.Cron != "0 4 * * *" || b.CronMaxKeep != 3 {
			t.Fatalf("Dashboard-Sicherungen verändert: %q/%d", b.Cron, b.CronMaxKeep)
		}
	}
	if got := testApp.Settings().TrustedProxy; len(got.Headers) != len(proxy.Headers) || got.UseLeftmostIP != proxy.UseLeftmostIP {
		t.Fatalf("Proxy-Einstellung verändert: %+v → %+v", proxy, got)
	}
}

// Login-Limit je echter Client-IP: 5 Anmeldeversuche je 60 s, ein anderer Absender hinter demselben Proxy zählt getrennt.
func TestAuthRateLimitPerClientIP(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	login := func(xff string) int {
		body := fmt.Sprintf(`{"identity":%q,"password":"falsch-falsch"}`, u.Email())
		return e.do("POST", "/api/collections/users/auth-with-password", body, nil, "X-Forwarded-For", xff).code
	}
	for i := 0; i < 5; i++ {
		if c := login("203.0.113.21"); c != http.StatusBadRequest {
			t.Fatalf("Versuch %d: %d, erwartet 400", i+1, c)
		}
	}
	if c := login("203.0.113.21"); c != http.StatusTooManyRequests {
		t.Fatalf("sechster Versuch: %d, erwartet 429", c)
	}
	if c := login("198.51.100.1, 203.0.113.21"); c != http.StatusTooManyRequests {
		t.Fatalf("gefälschter linker Eintrag umgeht das Limit: %d", c)
	}
	if c := login("203.0.113.22"); c != http.StatusBadRequest {
		t.Fatalf("anderer Absender: %d, erwartet 400 (getrenntes Limit)", c)
	}
	// Das Erneuern einer Anmeldung fällt nicht unter das Limit (die App ruft es bei jedem Start).
	for i := 0; i < 7; i++ {
		if r := e.do("POST", "/api/collections/users/auth-refresh", "", u, "X-Forwarded-For", "203.0.113.21"); r.code != http.StatusOK {
			t.Fatalf("auth-refresh %d: %d", i+1, r.code)
		}
	}
}

// ---------- /api/about ----------

func TestAbout(t *testing.T) {
	e := setup(t)
	r := e.do("GET", "/api/about", "", nil)
	if r.code != http.StatusOK {
		t.Fatalf("anonym: %d", r.code)
	}
	m := r.json(t)
	if m["operator_ok"] != false || m["host_backup_days"] != nil || m["ip_header"] != true || m["policy"] != float64(PolicyVersion) {
		t.Fatalf("ohne Umgebungswerte: %s", r.body)
	}
	op := m["operator"].(map[string]any)
	if op["name"] != "" || op["contact"] != "" || op["place"] != "" || m["server_location"] != "" {
		t.Fatalf("Betreiber ohne Werte: %s", r.body)
	}
	if b := m["backups"].(map[string]any); b["cron"] != "17 2 * * *" || b["keep"] != float64(7) {
		t.Fatalf("Sicherungen: %v", b)
	}

	e.vars[EnvOperatorName] = "  Beispiel Betreiber "
	e.vars[EnvOperatorContact] = "kontakt@example.com"
	if r := e.do("GET", "/api/about", "", nil).json(t); r["operator_ok"] != false {
		t.Fatal("operator_ok ohne Ort")
	}
	e.vars[EnvOperatorPlace] = "Beispielort"
	e.vars[EnvServerLocation] = "EU"
	e.vars[EnvHostBackupDays] = "14"
	m = e.do("GET", "/api/about", "", nil).json(t)
	op = m["operator"].(map[string]any)
	if m["operator_ok"] != true || op["name"] != "Beispiel Betreiber" || m["server_location"] != "EU" || m["host_backup_days"] != float64(14) {
		t.Fatalf("mit Umgebungswerten: %v", m)
	}
	for _, bad := range []string{"", "x", "-1", "99999"} {
		e.vars[EnvHostBackupDays] = bad
		if v := e.do("GET", "/api/about", "", nil).json(t)["host_backup_days"]; v != nil {
			t.Errorf("TL_HOST_BACKUP_DAYS=%q → %v, erwartet null", bad, v)
		}
	}
	e.vars[EnvHostBackupDays] = "0"
	if v := e.do("GET", "/api/about", "", nil).json(t)["host_backup_days"]; v != float64(0) {
		t.Errorf("0 Tage (keine Hoster-Sicherungen) → %v", v)
	}
	e.vars[EnvOperatorName] = strings.Repeat("ä", 300)
	if n := len([]rune(e.do("GET", "/api/about", "", nil).json(t)["operator"].(map[string]any)["name"].(string))); n != maxEnvText {
		t.Errorf("Name nicht begrenzt: %d Zeichen", n)
	}

	// Ohne Proxy-Header-Einstellung meldet ip_header false (Prüfung nach dem Deploy).
	proxy := testApp.Settings().TrustedProxy
	saveSettings(t, func(s *core.Settings) { s.TrustedProxy.Headers = nil })
	t.Cleanup(func() { saveSettings(t, func(s *core.Settings) { s.TrustedProxy = proxy }) })
	if v := e.do("GET", "/api/about", "", nil).json(t)["ip_header"]; v != false {
		t.Errorf("ip_header ohne Einstellung: %v", v)
	}
}

func TestAboutVersion(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "version.json"), []byte(`{"sha":"abc123"}`+"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if v := New(testApp, Config{PublicDir: dir}).About().Version; v != "abc123" {
		t.Fatalf("Version %q", v)
	}
	if v := New(testApp, Config{PublicDir: t.TempDir()}).About().Version; v != "" {
		t.Fatalf("ohne version.json: %q", v)
	}
}

// ---------- Einwilligung ----------

// pol setzt die aktuelle Fassung (@P), eine zu neue (@N) bzw. die vorige (@O) in einen Anfragekörper ein.
func pol(s string) string {
	return strings.NewReplacer("@P", fmt.Sprint(PolicyVersion), "@N", fmt.Sprint(PolicyVersion+1), "@O", fmt.Sprint(PolicyVersion-1)).Replace(s)
}

func TestConsentRoutes(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	other := newUser(t)

	if r := e.do("GET", "/api/account/consent", "", nil); r.code != http.StatusUnauthorized {
		t.Fatalf("ohne Anmeldung: %d", r.code)
	}
	if r := e.do("POST", "/api/account/consent", pol(`{"kind":"b","given":true,"text":"b1","policy":@P,"source":"settings"}`), nil); r.code != http.StatusUnauthorized {
		t.Fatalf("POST ohne Anmeldung: %d", r.code)
	}
	m := e.do("GET", "/api/account/consent", "", u).json(t)
	if m["a"] != nil || m["b"] != nil || m["policy"] != float64(PolicyVersion) {
		t.Fatalf("leerer Stand: %v", m)
	}

	r := e.do("POST", "/api/account/consent", pol(`{"kind":"b","given":true,"text":"b1","policy":@P,"source":"onboarding"}`), u)
	if r.code != http.StatusOK {
		t.Fatalf("B erteilen: %d %s", r.code, r.body)
	}
	b := r.json(t)["b"].(map[string]any)
	if b["given"] != true || b["text"] != "b1" || b["source"] != "onboarding" || b["at"] != "2026-12-05T10:00:00Z" {
		t.Fatalf("B: %v", b)
	}
	// Gleicher Stand: kein zweiter Eintrag; Widerruf hängt an, der jüngste gilt.
	e.do("POST", "/api/account/consent", pol(`{"kind":"b","given":true,"text":"b1","policy":@P,"source":"settings"}`), u)
	e.s.Now = func() time.Time { return now.Add(time.Minute) }
	m = e.do("POST", "/api/account/consent", pol(`{"kind":"b","given":false,"text":"b1","policy":@P,"source":"settings"}`), u).json(t)
	if b := m["b"].(map[string]any); b["given"] != false || b["at"] != "2026-12-05T10:01:00Z" {
		t.Fatalf("Widerruf B: %v", b)
	}
	if n, _ := testApp.CountRecords("consent_log"); n != 2 {
		t.Fatalf("%d Einträge, erwartet 2 (erteilt, widerrufen)", n)
	}
	m = e.do("POST", "/api/account/consent", pol(`{"kind":"a","given":true,"text":"a1","policy":@P,"source":"policy"}`), u).json(t)
	if a := m["a"].(map[string]any); a["given"] != true || m["b"].(map[string]any)["given"] != false {
		t.Fatalf("A neben B: %v", m)
	}
	if o := e.do("GET", "/api/account/consent", "", other).json(t); o["a"] != nil || o["b"] != nil {
		t.Fatalf("anderes Konto sieht fremde Einwilligung: %v", o)
	}

	for body, code := range map[string]string{
		pol(`{"kind":"b","given":true,"text":"b1","policy":@N,"source":"settings"}`): "consent_policy",
		// Fassung 1 → 2 (P4-6): eine Einwilligung zur vorigen Fassung überdeckt keine neuere
		pol(`{"kind":"b","given":true,"text":"b1","policy":@O,"source":"settings"}`): "consent_policy_outdated",
		`{"kind":"b","given":true,"text":"b1","policy":0,"source":"settings"}`:       "consent_policy",
	} {
		data, _ := e.do("POST", "/api/account/consent", body, other).json(t)["data"].(map[string]any)
		if f, _ := data["policy"].(map[string]any); f["code"] != code {
			t.Errorf("%s: Code %v, erwartet %s", body, f["code"], code)
		}
	}

	for body, field := range map[string]string{
		pol(`{"kind":"c","given":true,"text":"a1","policy":@P,"source":"settings"}`):  "kind",
		pol(`{"kind":"b","text":"b1","policy":@P,"source":"settings"}`):               "given",
		pol(`{"kind":"b","given":true,"text":"a1","policy":@P,"source":"settings"}`):  "text",
		pol(`{"kind":"b","given":true,"text":"b9","policy":@P,"source":"settings"}`):  "text",
		pol(`{"kind":"b","given":true,"text":"b1","policy":@N,"source":"settings"}`):  "policy",
		`{"kind":"b","given":true,"text":"b1","policy":0,"source":"settings"}`:        "policy",
		pol(`{"kind":"b","given":true,"text":"b1","policy":@P,"source":"register"}`):  "source",
		pol(`{"kind":"a","given":false,"text":"a1","policy":@P,"source":"settings"}`): "given",
	} {
		r := e.do("POST", "/api/account/consent", body, other)
		if r.code != http.StatusBadRequest {
			t.Errorf("%s: %d, erwartet 400", body, r.code)
			continue
		}
		data, _ := r.json(t)["data"].(map[string]any)
		if _, ok := data[field]; !ok {
			t.Errorf("%s: Feldfehler %q fehlt in %s", body, field, r.body)
		}
	}
	if n, _ := testApp.CountRecords("consent_log"); n != 3 {
		t.Fatalf("abgewiesene Anfragen haben angehängt: %d Einträge", n)
	}
}

// Nur die aktuelle Fassung zählt: eine ältere (alter Client) überdeckt sonst eine schon erteilte neuere.
func TestConsentPolicyOnlyCurrent(t *testing.T) {
	for _, c := range []struct {
		policy, current int
		code            string
	}{
		{2, 2, ""}, {1, 2, "consent_policy_outdated"}, {3, 2, "consent_policy"}, {0, 2, "consent_policy"},
		{PolicyVersion, PolicyVersion, ""},
	} {
		if got := policyCode(c.policy, c.current); got != c.code {
			t.Errorf("policyCode(%d, %d) = %q, erwartet %q", c.policy, c.current, got, c.code)
		}
	}
	if PolicyVersion > 1 && policyCode(PolicyVersion-1, PolicyVersion) != "consent_policy_outdated" {
		t.Fatal("Fassung − 1 muss als veraltet abgewiesen werden")
	}
}

func TestConsentRateLimit(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	for i := 0; i < consentLimit; i++ {
		if r := e.do("POST", "/api/account/consent", pol(`{"kind":"b","given":true,"text":"b1","policy":@P,"source":"settings"}`), u); r.code != http.StatusOK {
			t.Fatalf("Anfrage %d: %d", i+1, r.code)
		}
	}
	if r := e.do("POST", "/api/account/consent", pol(`{"kind":"b","given":false,"text":"b1","policy":@P,"source":"settings"}`), u); r.code != http.StatusTooManyRequests {
		t.Fatalf("über dem Limit: %d", r.code)
	}
	if r := e.do("POST", "/api/account/consent", pol(`{"kind":"b","given":true,"text":"b1","policy":@P,"source":"settings"}`), newUser(t)); r.code != http.StatusOK {
		t.Fatalf("anderes Konto: %d", r.code)
	}
}

// Nur anhängen: Einträge sind auch für den Superuser nicht änderbar; mit dem Konto verschwinden sie.
func TestConsentAppendOnly(t *testing.T) {
	setup(t)
	u := newUser(t)
	if err := AppendConsent(testApp, u.Id, "a", true, "a1", 1, "register", now); err != nil {
		t.Fatal(err)
	}
	r, err := testApp.FindFirstRecordByFilter("consent_log", "user = {:u}", map[string]any{"u": u.Id})
	if err != nil {
		t.Fatal(err)
	}
	r.Set("given", false)
	if err := testApp.Save(r); err == nil {
		t.Fatal("Eintrag geändert")
	}
	su := superuser(t)
	e := setup(t)
	u = newUser(t)
	if err := AppendConsent(testApp, u.Id, "a", true, "a1", 1, "register", now); err != nil {
		t.Fatal(err)
	}
	r, _ = testApp.FindFirstRecordByFilter("consent_log", "user = {:u}", map[string]any{"u": u.Id})
	if res := e.do("PATCH", "/api/collections/consent_log/records/"+r.Id, `{"given":false}`, su); res.code == http.StatusOK {
		t.Fatal("Superuser hat über die API geändert")
	}
	if err := testApp.Delete(u); err != nil {
		t.Fatal(err)
	}
	if n, _ := testApp.CountRecords("consent_log"); n != 0 {
		t.Fatalf("%d Einträge nach dem Löschen des Kontos", n)
	}
}

// ---------- Sicherungen ----------

// pb_data/tl_private landet nie in einer PocketBase-Sicherung und bleibt beim Zurückspielen stehen.
func TestBackupExcludesPrivate(t *testing.T) {
	dir, err := PrivateDir(testApp)
	if err != nil {
		t.Fatal(err)
	}
	if fi, err := os.Stat(dir); err != nil || fi.Mode().Perm() != 0o700 {
		t.Fatalf("tl_private: %v %v", fi, err)
	}
	if err := os.WriteFile(filepath.Join(dir, "probe"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	name := "probe_tl_private.zip"
	if err := testApp.CreateBackup(context.Background(), name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.Remove(filepath.Join(testApp.DataDir(), core.LocalBackupsDirName, name)) })
	zr, err := zip.OpenReader(filepath.Join(testApp.DataDir(), core.LocalBackupsDirName, name))
	if err != nil {
		t.Fatal(err)
	}
	defer zr.Close()
	seenDB := false
	for _, f := range zr.File {
		if strings.HasPrefix(f.Name, PrivateDirName) {
			t.Fatalf("%s steht in der Sicherung", f.Name)
		}
		seenDB = seenDB || f.Name == "data.db"
	}
	if !seenDB {
		t.Fatal("Sicherung ohne data.db – Test prüft nichts")
	}

	ev := &core.BackupEvent{App: testApp, Name: name, Exclude: []string{core.LocalBackupsDirName}}
	var got []string
	err = testApp.OnBackupRestore().Trigger(ev, func(e *core.BackupEvent) error {
		got = e.Exclude
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(strings.Join(got, ","), PrivateDirName) {
		t.Fatalf("Restore schließt tl_private nicht aus: %v", got)
	}
}

// Sicherung außerhalb des VPS: /api/about nennt nur den Rechnernamen des S3-Ziels, nie Bucket oder Zugangsdaten.
func TestOffsiteHost(t *testing.T) {
	s3 := func(on bool, bucket, endpoint string) core.BackupsConfig {
		return core.BackupsConfig{S3: core.S3Config{Enabled: on, Bucket: bucket, Endpoint: endpoint, AccessKey: "KEY", Secret: "GEHEIM"}}
	}
	for _, c := range []struct {
		cfg  core.BackupsConfig
		want string
	}{
		{s3(false, "b", "https://s3.example.eu"), ""},
		{s3(true, "", "https://s3.example.eu"), ""},
		{s3(true, "b", "https://S3.Example.eu/pfad"), "s3.example.eu"},
		{s3(true, "b", "s3.example.eu:443"), "s3.example.eu"},
	} {
		if got := offsiteHost(c.cfg); got != c.want {
			t.Fatalf("%+v: %q, erwartet %q", c.cfg.S3.Endpoint, got, c.want)
		}
	}
}

func TestSupersededLocalBackups(t *testing.T) {
	at := func(s string) time.Time {
		v, err := time.Parse("20060102150405", s)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	remote := []backupFile{
		{Name: "@auto_pb_backup_valo_20261212021700.zip"},
		{Name: "@auto_pb_backup_valo_20261213021700.zip"},
		{Name: "notiz.txt"},
	}
	newest := newestBackup(remote)
	if !newest.Equal(at("20261213021700")) {
		t.Fatalf("jüngste: %v", newest)
	}
	local := []backupFile{
		{Name: "@auto_pb_backup_valo_20261210021700.zip"},
		{Name: "pb_backup_valo_20261213120000.zip"}, // jünger als alles im S3-Speicher: bleibt
		{Name: "eigener_name.zip"},                  // Stand unbekannt: bleibt
	}
	got := superseded(local, newest)
	if len(got) != 1 || got[0] != local[0].Name {
		t.Fatalf("überholt: %v", got)
	}
	if got := superseded(local, time.Time{}); len(got) != 0 {
		t.Fatalf("ohne Sicherung im S3-Speicher darf nichts wegfallen: %v", got)
	}
}

// Ohne S3 verwaltet PocketBase die lokalen Sicherungen selbst: nichts gilt als verwaist, nichts wird entfernt,
// und /api/about meldet nach einer Sicherung ihren Stand.
func TestBackupStateLocal(t *testing.T) {
	e := setup(t)
	if got, err := orphanBackups(testApp); err != nil || len(got) != 0 {
		t.Fatalf("ohne S3 verwaist: %v %v", got, err)
	}
	name := "pb_backup_valo_20261213021700.zip"
	if err := testApp.CreateBackup(context.Background(), name); err != nil {
		t.Fatal(err)
	}
	p := filepath.Join(testApp.DataDir(), core.LocalBackupsDirName, name)
	t.Cleanup(func() { os.Remove(p) })
	e.s.refreshBackups()
	if _, err := os.Stat(p); err != nil {
		t.Fatalf("lokale Sicherung entfernt: %v", err)
	}
	b := e.do("GET", "/api/about", "", nil).json(t)["backups"].(map[string]any)
	last, err := time.Parse(time.RFC3339, fmt.Sprint(b["last"]))
	if b["offsite"] != "" || err != nil || last.Before(time.Date(2026, 12, 13, 2, 17, 0, 0, time.UTC)) || b["verified"] != b["last"] {
		t.Fatalf("about: %v", b)
	}
}

// Die Prüfung liest das Archiv ganz, öffnet die Datenbank darin und zählt die Konten; Kaputtes fällt auf.
func TestCheckBackupZip(t *testing.T) {
	newUser(t)
	name := "pb_backup_valo_20261213031700.zip"
	if err := testApp.CreateBackup(context.Background(), name); err != nil {
		t.Fatal(err)
	}
	p := filepath.Join(testApp.DataDir(), core.LocalBackupsDirName, name)
	t.Cleanup(func() { os.Remove(p) })
	live, _ := testApp.CountRecords("users")
	if n, err := checkBackupZip(p, t.TempDir()); err != nil || int64(n) != live || n == 0 {
		t.Fatalf("gute Sicherung: %d Konten (live %d), %v", n, live, err)
	}

	raw, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	cut := filepath.Join(t.TempDir(), "abgeschnitten.zip")
	if err := os.WriteFile(cut, raw[:len(raw)/2], 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := checkBackupZip(cut, t.TempDir()); err == nil {
		t.Fatal("abgeschnittenes Archiv gilt als lesbar")
	}

	empty := filepath.Join(t.TempDir(), "leer.zip")
	f, _ := os.Create(empty)
	zw := zip.NewWriter(f)
	w, _ := zw.Create("notiz.txt")
	w.Write([]byte("x"))
	zw.Close()
	f.Close()
	if _, err := checkBackupZip(empty, t.TempDir()); err != errNoDB {
		t.Fatalf("Archiv ohne Datenbank: %v", err)
	}

	bad := filepath.Join(t.TempDir(), "kaputt.zip")
	f, _ = os.Create(bad)
	zw = zip.NewWriter(f)
	w, _ = zw.Create("data.db")
	w.Write([]byte("keine Datenbank"))
	zw.Close()
	f.Close()
	if _, err := checkBackupZip(bad, t.TempDir()); err == nil {
		t.Fatal("kaputte Datenbank gilt als lesbar")
	}
}
