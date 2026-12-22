package vault

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
	"github.com/pocketbase/pocketbase/tools/types"
)

var (
	testApp core.App
	mux     http.Handler
	vec     vectors
)

// Testvektoren von vault.js (F-E1, nur mit node:crypto erzeugt): echte Schlüsseldaten und Blobs, damit der Server
// genau den Aufbau annimmt, den der Client schreibt.
type vectors struct {
	Kid    string         `json:"kid"`
	Crypt  map[string]any `json:"crypt"`
	Fields []struct {
		Field string         `json:"field"`
		Blob  map[string]any `json:"blob"`
	} `json:"fields"`
}

// Eine App für alle Tests: echte SQLite-Datenbank mit allen JS-Migrationen und dem Hook.
func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pbvault")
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
	Register(app)
	r, err := apis.NewRouter(app)
	if err != nil {
		panic(err)
	}
	if mux, err = r.BuildMux(); err != nil {
		panic(err)
	}
	raw, err := os.ReadFile("../../web/tests/fixtures/vault-vectors.json")
	if err != nil {
		panic(err)
	}
	if err := json.Unmarshal(raw, &vec); err != nil {
		panic(err)
	}
	testApp = app
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

var userN int

// newUser legt ein Konto an: Bestandskonto (vor dem Stichtag) oder neues Konto (Freund, ab dem Stichtag).
func newUser(t *testing.T, legacy bool, data map[string]any) *core.Record {
	t.Helper()
	userN++
	c, _ := testApp.FindCollectionByNameOrId("users")
	u := core.NewRecord(c)
	u.SetEmail(fmt.Sprintf("v%d@example.com", userN))
	u.SetPassword("geheim-12345")
	for k, v := range data {
		u.Set(k, v)
	}
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	at := "2026-12-05 08:00:00.000Z"
	if legacy {
		at = "2026-11-01 08:00:00.000Z"
	}
	dt, _ := types.ParseDateTime(at)
	u.SetRaw("created", dt) // Autodate: nur beim Update über SetRaw
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	return u
}

func token(t *testing.T, r *core.Record) string {
	t.Helper()
	tok, err := r.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	return tok
}

func call(t *testing.T, method, path, tok string, body any) (int, map[string]any) {
	t.Helper()
	b, _ := json.Marshal(body)
	req := httptest.NewRequest(method, path, strings.NewReader(string(b)))
	req.Header.Set("Content-Type", "application/json")
	if tok != "" {
		req.Header.Set("Authorization", tok)
	}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	out := map[string]any{}
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, out
}

// patch ändert das eigene Konto über die Records-API; Ergebnis: Status und Fehlerkennung je Feld.
func patch(t *testing.T, u *core.Record, body map[string]any) (int, map[string]string) {
	t.Helper()
	code, out := call(t, http.MethodPatch, "/api/collections/users/records/"+u.Id, token(t, u), body)
	errs := map[string]string{}
	if data, ok := out["data"].(map[string]any); ok && code >= 400 {
		for f, v := range data {
			if m, ok := v.(map[string]any); ok {
				errs[f], _ = m["code"].(string)
			}
		}
	}
	return code, errs
}

func expect(t *testing.T, what string, code int, errs map[string]string, wantCode int, field, errCode string) {
	t.Helper()
	if code != wantCode {
		t.Fatalf("%s: Status %d, erwartet %d (%v)", what, code, wantCode, errs)
	}
	if field != "" && errs[field] != errCode {
		t.Fatalf("%s: Fehler %v, erwartet %s bei %s", what, errs, errCode, field)
	}
}

func clone(m map[string]any) map[string]any {
	b, _ := json.Marshal(m)
	out := map[string]any{}
	_ = json.Unmarshal(b, &out)
	return out
}

func blobOf(field string) map[string]any {
	for _, f := range vec.Fields {
		if f.Field == field {
			return clone(f.Blob)
		}
	}
	panic("kein Testvektor für " + field) // seit F-E3 hat jedes geheime Feld einen eigenen Vektor
}

// enableBody: Einschalten in einem Update (Konzept 7.2 Schritt 4): Schlüsseldaten, alle enc_*, Klartext null.
func enableBody() map[string]any {
	b := map[string]any{"crypt": clone(vec.Crypt), "e2e_on": true}
	for _, f := range PlainFields {
		b[f] = nil
		b[EncField(f)] = blobOf(f)
	}
	return b
}

func reload(t *testing.T, u *core.Record) *core.Record {
	t.Helper()
	r, err := testApp.FindRecordById("users", u.Id)
	if err != nil {
		t.Fatal(err)
	}
	return r
}

var plain = map[string]any{
	"coach":       map[string]any{"v": 1, "restrictions": []any{}},
	"profile":     map[string]any{"sex": "m", "birth_year": 1990, "weight_kg": 80},
	"body_log":    []any{map[string]any{"date": "2026-12-05", "kg": 80}},
	"body_more":   map[string]any{"v": 1, "defs": []any{}, "hide": []any{}, "log": []any{}, "goal": map[string]any{"kg": 76, "start": 80, "from": "2026-12-05", "seen": []any{}}},
	"ex_notes":    map[string]any{"bp": "Sitz 4"},
	"tips":        map[string]any{"v": 1, "on": true, "cats": map[string]any{}, "seen": map[string]any{}},
	"break_notes": map[string]any{"2026-12-18": "krank"},
}

func TestFixtureMatchesServerForm(t *testing.T) {
	raw, _ := json.Marshal(vec.Crypt)
	kid, ok := validCrypt(raw)
	if !ok || kid != vec.Kid {
		t.Fatalf("crypt der Testvektoren abgewiesen (kid %q)", kid)
	}
	if len(vec.Fields) != len(PlainFields) {
		t.Fatalf("%d Felder in den Testvektoren, erwartet %d", len(vec.Fields), len(PlainFields))
	}
	for _, f := range vec.Fields {
		b, _ := json.Marshal(f.Blob)
		if !validBlob(b, kid) {
			t.Errorf("%s: Blob der Testvektoren abgewiesen", f.Field)
		}
		found := false
		for _, p := range PlainFields {
			found = found || p == f.Field
		}
		if !found {
			t.Errorf("%s fehlt in PlainFields", f.Field)
		}
	}
}

func TestMigrationFields(t *testing.T) {
	c, _ := testApp.FindCollectionByNameOrId("users")
	want := map[string]int64{"crypt": 4000, "enc_coach": 30000, "enc_profile": 4000, "enc_body_log": 1500000,
		"enc_body_more": 1500000, "enc_ex_notes": 30000, "enc_tips": 30000, "enc_break_notes": 8000}
	for name, size := range want {
		f, ok := c.Fields.GetByName(name).(*core.JSONField)
		if !ok {
			t.Fatalf("%s fehlt oder ist kein JSON-Feld", name)
		}
		if f.MaxSize != size {
			t.Errorf("%s.maxSize = %d, erwartet %d", name, f.MaxSize, size)
		}
	}
	if _, ok := c.Fields.GetByName("e2e_on").(*core.BoolField); !ok {
		t.Fatal("e2e_on fehlt oder ist kein Bool")
	}
	// Klartextfelder bleiben im Schema (alte Clients)
	for _, f := range PlainFields {
		if c.Fields.GetByName(f) == nil {
			t.Errorf("Klartextfeld %s fehlt", f)
		}
	}
}

// Bestandskonto ohne E2E: alles wie bisher (Konzept 9), nichts geht verloren.
func TestLegacyUnchanged(t *testing.T) {
	u := newUser(t, true, map[string]any{"coach": plain["coach"], "body_log": plain["body_log"]})
	for f, v := range plain {
		if onlyEncrypted(f) {
			continue
		}
		code, errs := patch(t, u, map[string]any{f: v})
		expect(t, "Bestandskonto "+f, code, errs, 200, "", "")
	}
	code, errs := patch(t, u, map[string]any{"notify": map[string]any{"tz": "Europe/Vienna"}})
	expect(t, "Bestandskonto notify", code, errs, 200, "", "")
	r := reload(t, u)
	for f := range plain {
		if !onlyEncrypted(f) && empty(rawOf(r, f)) {
			t.Errorf("Bestandskonto: %s verloren", f)
		}
	}
	if r.GetBool("e2e_on") {
		t.Fatal("e2e_on ohne Zutun gesetzt")
	}
}

// withoutNewAccountGuard stellt für einen Test den Stand vor F-E4 nach (Sperre für neue Konten aus).
func withoutNewAccountGuard(t *testing.T) {
	t.Helper()
	guardNewAccounts = false
	t.Cleanup(func() { guardNewAccounts = true })
}

// Seit F-E4 ist die Sperre für neue Konten an (Client verschlüsselt, Seite /einstellungen/sicherheit); ohne sie
// (Stand vor F-E4) speicherte ein neues Konto ohne e2e_on Klartext. Mit e2e_on gilt sie unabhängig davon.
func TestNewAccountGuardOn(t *testing.T) {
	if !guardNewAccounts {
		t.Fatal("Sperre für neue Konten ist aus; seit F-E4 muss sie an sein")
	}
	c, _ := testApp.FindCollectionByNameOrId("users")
	n := core.NewRecord(c)
	n.Set("coach", plain["coach"])
	if f, code, _ := Check(n); f != "coach" || code != "vault_plain" {
		t.Fatalf("Anlegen mit Klartext: %q %q", f, code)
	}
	// Bestandskonto ohne e2e_on bleibt unberührt (TestLegacyUnchanged), neues Konto nur noch verschlüsselt.
	u := newUser(t, false, nil)
	code, errs := patch(t, u, map[string]any{"profile": plain["profile"]})
	expect(t, "neues Konto profile", code, errs, 400, "profile", "vault_plain")

	// Gegenprobe Stand vor F-E4: ohne Sperre nimmt der Hook Klartext eines neuen Kontos an.
	withoutNewAccountGuard(t)
	v := newUser(t, false, nil)
	for f, val := range plain {
		if onlyEncrypted(f) {
			continue
		}
		code, errs := patch(t, v, map[string]any{f: val})
		expect(t, "ohne Sperre "+f, code, errs, 200, "", "")
	}
	r := reload(t, v)
	for f := range plain {
		if !onlyEncrypted(f) && empty(rawOf(r, f)) {
			t.Errorf("ohne Sperre: %s nicht gespeichert", f)
		}
	}
}

// Seit F-E4 (guardNewAccounts): neues Konto nie im Klartext; andere Felder und leere Werte gehen.
func TestNewAccountRejectsPlaintext(t *testing.T) {
	u := newUser(t, false, nil)
	for f, v := range plain {
		code, errs := patch(t, u, map[string]any{f: v})
		expect(t, "neues Konto "+f, code, errs, 400, f, "vault_plain")
	}
	for _, v := range []any{nil, map[string]any{}, []any{}} {
		code, errs := patch(t, u, map[string]any{"coach": v, "body_log": v})
		expect(t, fmt.Sprintf("neues Konto leer %v", v), code, errs, 200, "", "")
	}
	code, errs := patch(t, u, map[string]any{"notify": map[string]any{"tz": "Europe/Vienna"}, "plates": map[string]any{"avail": []any{20}}})
	expect(t, "neues Konto notify/plates", code, errs, 200, "", "")
	for f := range plain {
		if !empty(rawOf(reload(t, u), f)) {
			t.Errorf("neues Konto: %s am Server", f)
		}
	}
	// Batch-API läuft durch denselben Hook
	code, _ = call(t, http.MethodPost, "/api/batch", token(t, u), map[string]any{"requests": []any{
		map[string]any{"method": "PATCH", "url": "/api/collections/users/records/" + u.Id, "body": map[string]any{"profile": plain["profile"]}},
	}})
	if code != 400 || !empty(rawOf(reload(t, u), "profile")) {
		t.Fatalf("Batch mit Klartext: Status %d, erwartet 400 ohne Klartext am Server", code)
	}
	// Ein älterer Klartext (vor dem Hook gespeichert) blockiert andere Änderungen nicht (G), neuer Klartext schon.
	old := newUser(t, false, map[string]any{"coach": plain["coach"]})
	code, errs = patch(t, old, map[string]any{"notify": map[string]any{"tz": "Europe/Vienna"}})
	expect(t, "Altwert und Wochenplan", code, errs, 200, "", "")
	code, errs = patch(t, old, map[string]any{"coach": map[string]any{"v": 1, "minutes": 60}})
	expect(t, "Altwert ändern", code, errs, 400, "coach", "vault_plain")
}

// Einschalten in einem Update (enc + null + e2e_on) geht; danach kein Klartext, kein Ausschalten.
func TestEnableAndAfter(t *testing.T) {
	u := newUser(t, true, map[string]any{"coach": plain["coach"], "profile": plain["profile"], "tips": plain["tips"]})

	// Klartext bleibt stehen → beim Einschalten abgewiesen, auch wenn diese Anfrage ihn nicht ändert
	b := enableBody()
	delete(b, "profile")
	code, errs := patch(t, u, b)
	expect(t, "Einschalten mit Klartext", code, errs, 400, "profile", "vault_plain")
	if reload(t, u).GetBool("e2e_on") {
		t.Fatal("abgewiesenes Einschalten hat e2e_on gesetzt")
	}

	code, errs = patch(t, u, enableBody())
	expect(t, "Einschalten", code, errs, 200, "", "")
	r := reload(t, u)
	if !r.GetBool("e2e_on") || empty(rawOf(r, "crypt")) {
		t.Fatal("e2e_on bzw. crypt fehlen")
	}
	for _, f := range PlainFields {
		if !empty(rawOf(r, f)) || empty(rawOf(r, EncField(f))) {
			t.Errorf("%s: Klartext am Server oder enc fehlt", f)
		}
	}

	for f, v := range plain {
		code, errs := patch(t, u, map[string]any{f: v})
		expect(t, "E2E-Konto Klartext "+f, code, errs, 400, f, "vault_plain")
	}
	// ein Abgleich schreibt ein Feld neu (neuer IV)
	nb := blobOf("coach")
	nb["iv"] = "AAAAAAAAAAAAAAAA"
	code, errs = patch(t, u, map[string]any{"enc_coach": nb})
	expect(t, "enc_coach neu", code, errs, 200, "", "")
	code, errs = patch(t, u, map[string]any{"notify": map[string]any{"tz": "Europe/Vienna"}})
	expect(t, "E2E-Konto notify", code, errs, 200, "", "")

	// Ausschalten gibt es nicht
	code, errs = patch(t, u, map[string]any{"e2e_on": false})
	expect(t, "Ausschalten", code, errs, 400, "e2e_on", "vault_off")
	b = map[string]any{"e2e_on": false, "crypt": nil}
	code, errs = patch(t, u, b)
	expect(t, "Ausschalten ohne crypt, enc bleibt", code, errs, 400, "e2e_on", "vault_off")
}

// Formprüfung: nur der Aufbau aus vault.js, mit der Kennung aus crypt.
func TestFormErrors(t *testing.T) {
	u := newUser(t, false, nil)
	code, errs := patch(t, u, enableBody())
	expect(t, "Einschalten neues Konto", code, errs, 200, "", "")

	bad := func(mut func(m map[string]any)) map[string]any {
		b := blobOf("coach")
		mut(b)
		return b
	}
	for name, blob := range map[string]any{
		"fremde Kennung":   bad(func(m map[string]any) { m["kid"] = "fedcba9876543210" }),
		"IV zu kurz":       bad(func(m map[string]any) { m["iv"] = "AAAA" }),
		"IV kein Base64":   bad(func(m map[string]any) { m["iv"] = "AAAAAAAA+AAAAAAA" }),
		"ct fehlt":         bad(func(m map[string]any) { delete(m, "ct") }),
		"ct zu kurz":       bad(func(m map[string]any) { m["ct"] = "abc" }),
		"Version":          bad(func(m map[string]any) { m["v"] = 2 }),
		"Version als Text": bad(func(m map[string]any) { m["v"] = "1" }),
		"Klartext im enc":  map[string]any{"v": 1, "restrictions": []any{}},
		"Liste":            []any{1, 2},
		"Kennung groß":     bad(func(m map[string]any) { m["KID"] = m["kid"]; delete(m, "kid") }),
		"alles groß":       upper(blobOf("coach")),
		"iv als Zahl":      bad(func(m map[string]any) { m["iv"] = 1234567890123456 }),
	} {
		code, errs := patch(t, u, map[string]any{"enc_coach": blob})
		expect(t, name, code, errs, 400, "enc_coach", "vault_form")
	}

	badCrypt := func(mut func(m map[string]any)) map[string]any {
		c := clone(vec.Crypt)
		mut(c)
		return c
	}
	for name, c := range map[string]map[string]any{
		"Runden zu wenig": badCrypt(func(m map[string]any) { m["kdf"].(map[string]any)["iter"] = 1000 }),
		"Runden zu viel":  badCrypt(func(m map[string]any) { m["kdf"].(map[string]any)["iter"] = 20_000_000 }),
		"Runden krumm":    badCrypt(func(m map[string]any) { m["kdf"].(map[string]any)["iter"] = 600000.5 }),
		"Hash":            badCrypt(func(m map[string]any) { m["kdf"].(map[string]any)["hash"] = "SHA-1" }),
		"Algorithmus":     badCrypt(func(m map[string]any) { m["alg"] = "A128GCM" }),
		"Salt kurz":       badCrypt(func(m map[string]any) { m["kdf"].(map[string]any)["salt"] = "AAAA" }),
		"wr fehlt":        badCrypt(func(m map[string]any) { delete(m, "wr") }),
		"wp kurz":         badCrypt(func(m map[string]any) { m["wp"].(map[string]any)["ct"] = "AAAA" }),
		"Kennung":         badCrypt(func(m map[string]any) { m["kid"] = "XYZ" }),
		"kdf groß":        badCrypt(func(m map[string]any) { m["Kdf"] = m["kdf"]; delete(m, "kdf") }),
		"wp groß":         badCrypt(func(m map[string]any) { m["WP"] = m["wp"]; delete(m, "wp") }),
		"Runden groß":     badCrypt(func(m map[string]any) { k := m["kdf"].(map[string]any); k["ITER"] = k["iter"]; delete(k, "iter") }),
	} {
		code, errs := patch(t, u, map[string]any{"crypt": c})
		expect(t, "crypt "+name, code, errs, 400, "crypt", "vault_form")
	}

	// Neuer Schlüssel (7.7 b): neue Kennung nur zusammen mit allen enc_* neu
	nc := clone(vec.Crypt)
	nc["kid"] = "fedcba9876543210"
	code, errs = patch(t, u, map[string]any{"crypt": nc})
	if code != 400 || !strings.HasPrefix(firstKey(errs), "enc_") {
		t.Fatalf("neue Kennung ohne neue enc_*: %d %v", code, errs)
	}
	b := map[string]any{"crypt": nc}
	for _, f := range PlainFields {
		x := blobOf(f)
		x["kid"] = "fedcba9876543210"
		b[EncField(f)] = x
	}
	code, errs = patch(t, u, b)
	expect(t, "Schlüssel neu erzeugt", code, errs, 200, "", "")
}

// upper: alle Schlüssel großgeschrieben (Go ordnete sie einem Struct trotzdem zu, vault.js nicht).
func upper(m map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range m {
		out[strings.ToUpper(k)] = v
	}
	return out
}

func firstKey(m map[string]string) string {
	for k := range m {
		return k
	}
	return ""
}

// Schlüsseldaten und enc_* nur mit e2e_on; Einschalten nur mit gültigem crypt.
func TestStateErrors(t *testing.T) {
	u := newUser(t, true, nil)
	code, errs := patch(t, u, map[string]any{"enc_coach": blobOf("coach")})
	expect(t, "enc ohne e2e_on", code, errs, 400, "enc_coach", "vault_state")
	code, errs = patch(t, u, map[string]any{"crypt": clone(vec.Crypt)})
	expect(t, "crypt ohne e2e_on", code, errs, 400, "e2e_on", "vault_state")
	code, errs = patch(t, u, map[string]any{"e2e_on": true})
	expect(t, "e2e_on ohne crypt", code, errs, 400, "crypt", "vault_state")
	code, errs = patch(t, u, map[string]any{"e2e_on": true, "crypt": clone(vec.Crypt)})
	expect(t, "e2e_on mit crypt, ohne enc", code, errs, 200, "", "")
}

// Zurücksetzen (7.7 c): crypt und alle enc_* zugleich leer; e2e_on darf dabei aus oder an bleiben.
func TestReset(t *testing.T) {
	resetBody := func(on bool) map[string]any {
		b := map[string]any{"crypt": nil, "e2e_on": on}
		for _, f := range PlainFields {
			b[EncField(f)] = nil
		}
		return b
	}
	// Bestandskonto: zurück auf aus, danach wie vorher (Klartext erlaubt)
	u := newUser(t, true, nil)
	code, errs := patch(t, u, enableBody())
	expect(t, "Einschalten", code, errs, 200, "", "")
	code, errs = patch(t, u, resetBody(false))
	expect(t, "Zurücksetzen aus", code, errs, 200, "", "")
	r := reload(t, u)
	if r.GetBool("e2e_on") || !allEmpty(r) {
		t.Fatal("nach dem Zurücksetzen nicht leer")
	}
	code, errs = patch(t, u, map[string]any{"coach": plain["coach"]})
	expect(t, "Bestandskonto nach Zurücksetzen", code, errs, 200, "", "")

	// Neues Konto: e2e_on bleibt an, Klartext weiter verboten, enc ohne crypt abgewiesen
	n := newUser(t, false, nil)
	code, errs = patch(t, n, enableBody())
	expect(t, "Einschalten neu", code, errs, 200, "", "")
	code, errs = patch(t, n, resetBody(true))
	expect(t, "Zurücksetzen an", code, errs, 200, "", "")
	code, errs = patch(t, n, map[string]any{"coach": plain["coach"]})
	expect(t, "Klartext nach Zurücksetzen", code, errs, 400, "coach", "vault_plain")
	code, errs = patch(t, n, map[string]any{"enc_coach": blobOf("coach")})
	expect(t, "enc ohne crypt", code, errs, 400, "enc_coach", "vault_state")
	code, errs = patch(t, n, enableBody())
	expect(t, "neu einrichten", code, errs, 200, "", "")
}

// Superuser im Dashboard sind ausgenommen (Pflege).
func TestSuperuserExempt(t *testing.T) {
	c, _ := testApp.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	su := core.NewRecord(c)
	su.SetEmail("admin-vault@example.com")
	su.SetPassword("geheim-12345")
	if err := testApp.Save(su); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { testApp.Delete(su) })
	n := newUser(t, false, nil)
	code, out := call(t, http.MethodPatch, "/api/collections/users/records/"+n.Id, token(t, su), map[string]any{"coach": plain["coach"], "e2e_on": false})
	if code != 200 {
		t.Fatalf("Superuser ändert: %d %v", code, out)
	}
	code, out = call(t, http.MethodPost, "/api/collections/users/records", token(t, su), map[string]any{
		"email": "su-neu@example.com", "password": "geheim-12345", "passwordConfirm": "geheim-12345", "coach": plain["coach"]})
	if code != 200 {
		t.Fatalf("Superuser legt an: %d %v", code, out)
	}
}

// Check direkt (seit F-E4): ein neues Konto beim Anlegen gilt immer als neu (created fehlt noch).
func TestCheckCreate(t *testing.T) {
	c, _ := testApp.FindCollectionByNameOrId("users")
	r := core.NewRecord(c)
	r.Set("coach", plain["coach"])
	if f, code, _ := Check(r); f != "coach" || code != "vault_plain" {
		t.Fatalf("Anlegen mit Klartext: %q %q", f, code)
	}
	r = core.NewRecord(c)
	r.Set("notify", map[string]any{"tz": "Europe/Vienna"})
	if f, _, _ := Check(r); f != "" {
		t.Fatalf("Anlegen ohne Gesundheitsangaben: %q", f)
	}
}

// Schlüssel wie JSON.parse in vault.js: exakt, bei doppelten gilt der letzte, unbekannte bleiben unbeachtet.
func TestExactKeys(t *testing.T) {
	b := blobOf("coach")
	tail := fmt.Sprintf(`"v":1,"iv":%q,"ct":%q}`, b["iv"], b["ct"])
	for name, c := range map[string]struct {
		raw  string
		want bool
	}{
		"doppelt, letzter passt": {fmt.Sprintf(`{"kid":"fedcba9876543210","kid":%q,`, vec.Kid) + tail, true},
		"doppelt, letzter fremd": {fmt.Sprintf(`{"kid":%q,"kid":"fedcba9876543210",`, vec.Kid) + tail, false},
		"groß neben klein":       {fmt.Sprintf(`{"kid":%q,"KID":"fedcba9876543210",`, vec.Kid) + tail, true},
		"unbekannter Schlüssel":  {fmt.Sprintf(`{"kid":%q,"x":1,`, vec.Kid) + tail, true},
		"Version null":           {fmt.Sprintf(`{"kid":%q,"iv":%q,"ct":%q,"v":null}`, vec.Kid, b["iv"], b["ct"]), false},
		"Version als Exponent":   {fmt.Sprintf(`{"kid":%q,"iv":%q,"ct":%q,"v":1e0}`, vec.Kid, b["iv"], b["ct"]), true},
	} {
		if got := validBlob([]byte(c.raw), vec.Kid); got != c.want {
			t.Errorf("%s: %v, erwartet %v", name, got, c.want)
		}
	}
}

// Eigene Messwerte (P4-3, koerper-p4.md 3.2): body_more mit Definitionen und Werten folgt denselben Regeln wie
// die übrigen geheimen Felder; Einschalten mit body_more: null geht.
func TestBodyMore(t *testing.T) {
	more := map[string]any{"v": 1,
		"defs": []any{map[string]any{"key": "uwade01", "label": "Wade", "unit": "cm", "min": 20, "max": 60}},
		"hide": []any{"chest"},
		"log":  []any{map[string]any{"date": "2026-12-05", "v": map[string]any{"uwade01": 38.5}}}}

	u := newUser(t, false, nil)
	code, errs := patch(t, u, map[string]any{"body_more": more})
	expect(t, "neues Konto body_more im Klartext", code, errs, 400, "body_more", "vault_plain")

	b := enableBody()
	if v, ok := b["body_more"]; !ok || v != nil {
		t.Fatal("enableBody setzt body_more nicht auf null")
	}
	code, errs = patch(t, u, b)
	expect(t, "Einschalten mit body_more: null", code, errs, 200, "", "")
	r := reload(t, u)
	if !empty(rawOf(r, "body_more")) || empty(rawOf(r, "enc_body_more")) {
		t.Fatal("nach dem Einschalten: body_more im Klartext bzw. enc_body_more fehlt")
	}

	code, errs = patch(t, u, map[string]any{"body_more": more})
	expect(t, "E2E-Konto body_more im Klartext", code, errs, 400, "body_more", "vault_plain")
	for name, blob := range map[string]any{
		"Klartext im enc": more,
		"fremde Kennung":  func() map[string]any { m := blobOf("body_more"); m["kid"] = "fedcba9876543210"; return m }(),
		"IV zu kurz":      func() map[string]any { m := blobOf("body_more"); m["iv"] = "AAAA"; return m }(),
	} {
		code, errs := patch(t, u, map[string]any{"enc_body_more": blob})
		expect(t, "enc_body_more "+name, code, errs, 400, "enc_body_more", "vault_form")
	}
	nb := blobOf("body_more")
	nb["iv"] = "BBBBBBBBBBBBBBBB"
	code, errs = patch(t, u, map[string]any{"enc_body_more": nb, "body_log": nil})
	expect(t, "enc_body_more neu (Messwert eingetragen)", code, errs, 200, "", "")

	// Bestandskonto ohne Verschlüsselung: Klartext mit eigenen Messwerten wie bisher
	old := newUser(t, true, nil)
	code, errs = patch(t, old, map[string]any{"body_more": more})
	expect(t, "Bestandskonto body_more", code, errs, 200, "", "")
	if empty(rawOf(reload(t, old), "body_more")) {
		t.Fatal("Bestandskonto: body_more nicht gespeichert")
	}
}

// MustEncrypt ist die eine Regel „nur verschlüsselt“ (freunde-e2e.md 6.2), die auch der Foto-Hook nutzt
// (backend/photos, koerper-p4.md 3.4.2): e2e_on oder kein Bestandskonto, unabhängig von guardNewAccounts.
func TestMustEncryptAndKey(t *testing.T) {
	legacy := newUser(t, true, nil)
	fresh := newUser(t, false, nil)
	on := newUser(t, true, map[string]any{"crypt": vec.Crypt, "e2e_on": true})
	c, _ := testApp.FindCollectionByNameOrId("users")
	for what, c := range map[string]struct {
		r    *core.Record
		want bool
	}{"Bestandskonto": {legacy, false}, "neues Konto": {fresh, true}, "Bestandskonto mit e2e_on": {on, true},
		"beim Anlegen": {core.NewRecord(c), true}} {
		if got := MustEncrypt(c.r); got != c.want {
			t.Errorf("%s: MustEncrypt %v, erwartet %v", what, got, c.want)
		}
	}
	if kid, ok := Key(on); !ok || kid != vec.Kid {
		t.Errorf("Key mit e2e_on: %q %v", kid, ok)
	}
	for what, r := range map[string]*core.Record{"ohne e2e_on": legacy, "neues Konto ohne Schlüssel": fresh} {
		if _, ok := Key(r); ok {
			t.Errorf("Key %s: ok", what)
		}
	}
}

func onlyEncrypted(f string) bool {
	for _, e := range encryptedOnly {
		if e == f {
			return true
		}
	}
	return false
}

// Pausengrund (break_notes, 22. 12. 2026): nie Klartext, auch beim Bestandskonto ohne e2e_on und ohne Sperre für neue
// Konten; leer geht, ein älterer Wert blockiert keine andere Änderung. Verschlüsselt nur mit e2e_on wie die übrigen.
func TestBreakNotesEncryptedOnly(t *testing.T) {
	if len(encryptedOnly) != 1 || encryptedOnly[0] != "break_notes" {
		t.Fatalf("encryptedOnly = %v", encryptedOnly)
	}
	legacy := newUser(t, true, nil)
	code, errs := patch(t, legacy, map[string]any{"break_notes": plain["break_notes"]})
	expect(t, "Bestandskonto break_notes", code, errs, 400, "break_notes", "vault_plain")
	code, errs = patch(t, legacy, map[string]any{"break_notes": map[string]any{}})
	expect(t, "Bestandskonto break_notes leer", code, errs, 200, "", "")
	withoutNewAccountGuard(t)
	fresh := newUser(t, false, nil)
	code, errs = patch(t, fresh, map[string]any{"break_notes": plain["break_notes"]})
	expect(t, "ohne Sperre break_notes", code, errs, 400, "break_notes", "vault_plain")
}

// Ältere Clients kennen enc_break_notes nicht: Zurücksetzen und neuer Schlüssel verwerfen den alten Umschlag (G).
func TestBreakNotesOldClients(t *testing.T) {
	oldReset := func(on bool) map[string]any {
		b := map[string]any{"crypt": nil, "e2e_on": on}
		for _, f := range PlainFields {
			if !onlyEncrypted(f) {
				b[EncField(f)] = nil
			}
		}
		return b
	}
	for _, legacy := range []bool{true, false} {
		u := newUser(t, legacy, nil)
		code, errs := patch(t, u, enableBody())
		expect(t, "Einschalten", code, errs, 200, "", "")
		if empty(rawOf(reload(t, u), "enc_break_notes")) {
			t.Fatal("enc_break_notes nicht gespeichert")
		}
		code, errs = patch(t, u, oldReset(!legacy))
		expect(t, fmt.Sprintf("Zurücksetzen ohne enc_break_notes (legacy %v)", legacy), code, errs, 200, "", "")
		if r := reload(t, u); !empty(rawOf(r, "enc_break_notes")) || !allEmpty(r) {
			t.Fatalf("enc_break_notes blieb nach dem Zurücksetzen (legacy %v)", legacy)
		}
	}
	// Gleicher Schlüssel, nur ein anderes Feld: der Umschlag bleibt
	u := newUser(t, true, nil)
	code, errs := patch(t, u, enableBody())
	expect(t, "Einschalten", code, errs, 200, "", "")
	code, errs = patch(t, u, map[string]any{"enc_coach": blobOf("coach")})
	expect(t, "anderes Feld", code, errs, 200, "", "")
	if empty(rawOf(reload(t, u), "enc_break_notes")) {
		t.Fatal("enc_break_notes ohne Schlüsselwechsel verworfen")
	}
}
