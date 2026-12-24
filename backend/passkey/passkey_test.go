package passkey

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/fxamacker/cbor/v2"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
)

var testApp core.App

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pbpasskey")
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
	testApp = app
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

type env struct {
	t   *testing.T
	s   *Service
	mux http.Handler
	now time.Time
}

func setup(t *testing.T) *env {
	t.Helper()
	for _, q := range []string{"DELETE FROM passkeys", "DELETE FROM users"} {
		if _, err := testApp.DB().NewQuery(q).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	e := &env{t: t, now: time.Date(2026, 12, 13, 10, 0, 0, 0, time.UTC)}
	e.s = New(testApp)
	e.s.Now = func() time.Time { return e.now }
	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	e.s.Bind(r)
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	e.mux = mux
	return e
}

// testHost: Rechnername der Tests; Passkeys gelten nur für die Namen in rpHosts (Prüfung C3).
var testHost = "training.schuetters.at"

func (e *env) post(path string, body any, auth *core.Record) (int, map[string]any) {
	e.t.Helper()
	b, _ := json.Marshal(body)
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(string(b)))
	req.Host = testHost
	req.Header.Set("Content-Type", "application/json")
	if auth != nil {
		tok, err := auth.NewAuthToken()
		if err != nil {
			e.t.Fatal(err)
		}
		req.Header.Set("Authorization", tok)
	}
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	var m map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &m)
	return rec.Code, m
}

var userN int

func newUser(t *testing.T) *core.Record {
	t.Helper()
	userN++
	c, _ := testApp.FindCollectionByNameOrId("users")
	u := core.NewRecord(c)
	u.SetEmail(fmt.Sprintf("pk%d@example.com", userN))
	u.SetPassword("geheim-12345")
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	return u
}

// ---- Software-Authentifikator (ES256, Attestierung „none“) ----

type device struct {
	key    *ecdsa.PrivateKey
	id     []byte
	user   []byte
	count  uint32
	origin string
	rpID   string
}

func newDevice(t *testing.T) *device {
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	id := make([]byte, 16)
	_, _ = rand.Read(id)
	return &device{key: k, id: id, origin: "https://" + testHost, rpID: testHost}
}

var b64 = base64.RawURLEncoding

func (d *device) clientData(typ, challenge string) []byte {
	b, _ := json.Marshal(map[string]any{"type": typ, "challenge": challenge, "origin": d.origin, "crossOrigin": false})
	return b
}

func (d *device) authData(attested bool) []byte {
	h := sha256.Sum256([]byte(d.rpID))
	out := append([]byte{}, h[:]...)
	flags := byte(0x01 | 0x04) // UP, UV
	if attested {
		flags |= 0x40
	}
	out = append(out, flags)
	c := make([]byte, 4)
	binary.BigEndian.PutUint32(c, d.count)
	out = append(out, c...)
	if attested {
		out = append(out, make([]byte, 16)...) // AAGUID
		l := make([]byte, 2)
		binary.BigEndian.PutUint16(l, uint16(len(d.id)))
		out = append(out, l...)
		out = append(out, d.id...)
		x := d.key.PublicKey.X.FillBytes(make([]byte, 32))
		y := d.key.PublicKey.Y.FillBytes(make([]byte, 32))
		enc, _ := cbor.CoreDetEncOptions().EncMode()
		cose, _ := enc.Marshal(map[int]any{1: 2, 3: -7, -1: 1, -2: x, -3: y})
		out = append(out, cose...)
	}
	return out
}

func challengeOf(t *testing.T, opts map[string]any) string {
	t.Helper()
	pk, _ := opts["options"].(map[string]any)
	if pk == nil {
		t.Fatalf("keine Optionen: %v", opts)
	}
	ch, _ := pk["challenge"].(string)
	if ch == "" {
		t.Fatalf("keine Herausforderung: %v", pk)
	}
	return ch
}

func (d *device) create(t *testing.T, challenge string) map[string]any {
	enc, _ := cbor.CoreDetEncOptions().EncMode()
	att, _ := enc.Marshal(map[string]any{"fmt": "none", "attStmt": map[string]any{}, "authData": d.authData(true)})
	return map[string]any{
		"id": b64.EncodeToString(d.id), "rawId": b64.EncodeToString(d.id), "type": "public-key",
		"response": map[string]any{
			"clientDataJSON":    b64.EncodeToString(d.clientData("webauthn.create", challenge)),
			"attestationObject": b64.EncodeToString(att),
			"transports":        []string{"internal"},
		},
	}
}

func (d *device) get(t *testing.T, challenge string) map[string]any {
	d.count++
	ad := d.authData(false)
	cd := d.clientData("webauthn.get", challenge)
	h := sha256.Sum256(cd)
	digest := sha256.Sum256(append(append([]byte{}, ad...), h[:]...))
	sig, err := ecdsa.SignASN1(rand.Reader, d.key, digest[:])
	if err != nil {
		t.Fatal(err)
	}
	return map[string]any{
		"id": b64.EncodeToString(d.id), "rawId": b64.EncodeToString(d.id), "type": "public-key",
		"response": map[string]any{
			"clientDataJSON":    b64.EncodeToString(cd),
			"authenticatorData": b64.EncodeToString(ad),
			"signature":         b64.EncodeToString(sig),
			"userHandle":        b64.EncodeToString(d.user),
		},
	}
}

func (e *env) register(u *core.Record, d *device, name string) (int, map[string]any) {
	e.t.Helper()
	code, begin := e.post("/api/passkey/register/begin", map[string]any{}, u)
	if code != 200 {
		e.t.Fatalf("Beginn %d %v", code, begin)
	}
	d.user = []byte(u.Id)
	return e.post("/api/passkey/register/finish", map[string]any{
		"session": begin["session"], "name": name, "credential": d.create(e.t, challengeOf(e.t, begin)),
	}, u)
}

func (e *env) login(d *device) (int, map[string]any) {
	e.t.Helper()
	code, begin := e.post("/api/passkey/login/begin", map[string]any{}, nil)
	if code != 200 {
		e.t.Fatalf("Beginn %d %v", code, begin)
	}
	return e.post("/api/passkey/login/finish", map[string]any{"session": begin["session"], "credential": d.get(e.t, challengeOf(e.t, begin))}, nil)
}

func TestRegisterAndLogin(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	d := newDevice(t)
	code, body := e.register(u, d, "  iPhone   von  Lukas ")
	if code != 200 || body["name"] != "iPhone von Lukas" {
		t.Fatalf("Registrieren %d %v", code, body)
	}
	recs, _ := testApp.FindRecordsByFilter(Collection, "user = {:u}", "", 0, 0, map[string]any{"u": u.Id})
	if len(recs) != 1 || recs[0].GetString("cred_id") != CredID(d.id) {
		t.Fatalf("gespeichert: %v", recs)
	}
	code, body = e.login(d)
	if code != 200 || body["token"] == "" || body["record"].(map[string]any)["id"] != u.Id {
		t.Fatalf("Anmelden %d %v", code, body)
	}
	if _, ok := body["record"].(map[string]any)["password"]; ok {
		t.Fatal("Passwort in der Antwort")
	}
	r, _ := testApp.FindRecordById(Collection, recs[0].Id)
	if r.GetDateTime("last_used").IsZero() {
		t.Fatal("last_used nicht gesetzt")
	}
	// Der Token gilt wie ein Passwort-Login
	rec, err := testApp.FindAuthRecordByToken(body["token"].(string), core.TokenTypeAuth)
	if err != nil || rec.Id != u.Id {
		t.Fatalf("Token %v %v", rec, err)
	}
}

func TestLoginRejects(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	d := newDevice(t)
	if code, _ := e.register(u, d, "A"); code != 200 {
		t.Fatal(code)
	}
	// unbekannter Passkey
	other := newDevice(t)
	other.user = []byte(u.Id)
	if code, body := e.login(other); code != 400 || body["message"] != msgUnknown {
		t.Fatalf("unbekannt %d %v", code, body)
	}
	// fremder userHandle zum bekannten Passkey
	d2 := *d
	d2.user = []byte("anderesKonto123")
	if code, _ := e.login(&d2); code != 400 {
		t.Fatalf("fremder Handle %d", code)
	}
	// falsche Herkunft
	d3 := *d
	d3.origin = "https://boese.example"
	if code, _ := e.login(&d3); code != 400 {
		t.Fatalf("Herkunft %d", code)
	}
	// Sitzung nur einmal und nur 5 Minuten
	_, begin := e.post("/api/passkey/login/begin", map[string]any{}, nil)
	cred := d.get(t, challengeOf(t, begin))
	if code, _ := e.post("/api/passkey/login/finish", map[string]any{"session": begin["session"], "credential": cred}, nil); code != 200 {
		t.Fatalf("erster Abschluss %d", code)
	}
	if code, body := e.post("/api/passkey/login/finish", map[string]any{"session": begin["session"], "credential": cred}, nil); code != 400 || body["message"] != msgExpired {
		t.Fatalf("Wiederholung %d %v", code, body)
	}
	_, begin = e.post("/api/passkey/login/begin", map[string]any{}, nil)
	e.now = e.now.Add(6 * time.Minute)
	if code, body := e.post("/api/passkey/login/finish", map[string]any{"session": begin["session"], "credential": d.get(t, challengeOf(t, begin))}, nil); code != 400 || body["message"] != msgExpired {
		t.Fatalf("abgelaufen %d %v", code, body)
	}
	// Registrieren-Sitzung taugt nicht zum Anmelden
	_, rb := e.post("/api/passkey/register/begin", map[string]any{}, u)
	if code, _ := e.post("/api/passkey/login/finish", map[string]any{"session": rb["session"], "credential": d.get(t, challengeOf(t, rb))}, nil); code != 400 {
		t.Fatalf("Zweck %d", code)
	}
}

func TestRegisterRules(t *testing.T) {
	e := setup(t)
	u, v := newUser(t), newUser(t)
	// ohne Anmeldung nicht
	if code, _ := e.post("/api/passkey/register/begin", map[string]any{}, nil); code != 401 {
		t.Fatalf("anonym %d", code)
	}
	// Sitzung eines anderen Kontos gilt nicht
	_, begin := e.post("/api/passkey/register/begin", map[string]any{}, u)
	d := newDevice(t)
	d.user = []byte(u.Id)
	if code, _ := e.post("/api/passkey/register/finish", map[string]any{"session": begin["session"], "credential": d.create(t, challengeOf(t, begin))}, v); code != 400 {
		t.Fatalf("fremde Sitzung %d", code)
	}
	// derselbe Passkey nicht zweimal
	if code, _ := e.register(u, d, "x"); code != 200 {
		t.Fatal(code)
	}
	if code, _ := e.register(u, d, "x"); code != 400 {
		t.Fatalf("doppelt %d", code)
	}
	// höchstens 10
	for i := 1; i < MaxPerUser; i++ {
		if code, body := e.register(u, newDevice(t), "n"); code != 200 {
			t.Fatalf("Nr. %d: %d %v", i, code, body)
		}
	}
	if code, body := e.post("/api/passkey/register/begin", map[string]any{}, u); code != 400 || body["message"] != msgFull {
		t.Fatalf("voll %d %v", code, body)
	}
	// Name höchstens 60 Zeichen
	if got := cleanName(strings.Repeat("ä", 80)); len([]rune(got)) != nameMax {
		t.Fatalf("Name %d", len([]rune(got)))
	}
}

func TestCascadeAndRules(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	if code, _ := e.register(u, newDevice(t), "a"); code != 200 {
		t.Fatal(code)
	}
	col, _ := testApp.FindCollectionByNameOrId(Collection)
	if col.CreateRule != nil || col.UpdateRule != nil {
		t.Fatal("anlegen und ändern nur über Go")
	}
	for _, r := range []*string{col.ListRule, col.ViewRule, col.DeleteRule} {
		if r == nil || *r != "user = @request.auth.id" {
			t.Fatalf("Regel %v", r)
		}
	}
	for _, f := range []string{"cred_id", "data"} {
		if !col.Fields.GetByName(f).GetHidden() {
			t.Fatalf("%s nicht versteckt", f)
		}
	}
	if err := testApp.Delete(u); err != nil {
		t.Fatal(err)
	}
	if n, _ := testApp.CountRecords(Collection); n != 0 {
		t.Fatalf("nach dem Löschen noch %d", n)
	}
}

func TestLoginLimit(t *testing.T) {
	e := setup(t)
	var last int
	for i := 0; i < loginLimit+1; i++ {
		last, _ = e.post("/api/passkey/login/begin", map[string]any{}, nil)
	}
	if last != 429 {
		t.Fatalf("Limit %d", last)
	}
}

// Ein fremder Host-Header bekommt keine Passkey-Zeremonie (Prüfung C3).
func TestUnknownHostRejected(t *testing.T) {
	e := setup(t)
	old := testHost
	testHost = "evil.example"
	defer func() { testHost = old }()
	if code, _ := e.post("/api/passkey/login/begin", map[string]any{}, nil); code < 400 {
		t.Fatalf("fremder Host: %d", code)
	}
}

// Ohne Einwilligung A legt ein Konto keinen Passkey an (403 `consent_required`), der Anmeldeweg bleibt offen
// (Abgleich Code und Doku, 24. 12. 2026).
func TestRegisterNeedsConsent(t *testing.T) {
	e := setup(t)
	ok := false
	e.s.ConsentOK = func(core.App, *core.Record) (bool, error) { return ok, nil }
	u := newUser(t)
	for _, path := range []string{"/api/passkey/register/begin", "/api/passkey/register/finish"} {
		code, m := e.post(path, map[string]any{"session": "x", "name": "iPhone", "credential": map[string]any{}}, u)
		data, _ := m["data"].(map[string]any)
		f, _ := data["consent"].(map[string]any)
		if code != http.StatusForbidden || f["code"] != "consent_required" {
			t.Fatalf("%s ohne A: %d %v", path, code, m)
		}
	}
	if code, _ := e.post("/api/passkey/login/begin", map[string]any{}, nil); code != http.StatusOK {
		t.Fatalf("Anmelden beginnen: %d", code)
	}
	ok = true
	if code, m := e.post("/api/passkey/register/begin", map[string]any{}, u); code != http.StatusOK {
		t.Fatalf("mit A: %d %v", code, m)
	}
}
