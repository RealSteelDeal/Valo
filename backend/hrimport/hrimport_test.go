package hrimport

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"

	"trainingslog/account"
)

var testApp core.App

// Eine App für alle Tests: echte SQLite-Datenbank mit allen JS-Migrationen des Projekts.
func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pbhr")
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

// now = Freitag 4. 12. 2026, 17:30 in Wien; die Messungen liegen davor.
var now = time.Date(2026, 12, 4, 17, 30, 0, 0, vienna)

type env struct {
	t   *testing.T
	s   *Service
	mux http.Handler
}

func setup(t *testing.T) *env {
	t.Helper()
	for _, c := range []string{"hr_imports", "hr_keys", "sessions", "users"} {
		if _, err := testApp.DB().NewQuery("DELETE FROM " + c).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	s := New(testApp)
	s.Now = func() time.Time { return now }
	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	s.Bind(r)
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	return &env{t, s, mux}
}

var userN int

func newUser(t *testing.T, data map[string]any) *core.Record {
	t.Helper()
	userN++
	c, _ := testApp.FindCollectionByNameOrId("users")
	u := core.NewRecord(c)
	u.Set("email", fmt.Sprintf("hr%d@example.com", userN))
	u.Set("password", "geheim-12345")
	for k, v := range data {
		u.Set(k, v)
	}
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	return u
}

func token(t *testing.T, u *core.Record) string {
	t.Helper()
	tok, err := u.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	return tok
}

type resp struct {
	code int
	body string
}

func (r resp) json() map[string]any {
	m := map[string]any{}
	_ = json.Unmarshal([]byte(r.body), &m)
	return m
}

func (e *env) do(method, path, body, tok, ip string) resp {
	e.t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if tok != "" {
		req.Header.Set("Authorization", tok)
	}
	if ip == "" {
		ip = "192.0.2.1"
	}
	req.RemoteAddr = ip + ":4711"
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	return resp{rec.Code, rec.Body.String()}
}

func (e *env) key(u *core.Record) string {
	e.t.Helper()
	r := e.do(http.MethodPost, "/api/hr/key", "", token(e.t, u), "")
	k, _ := r.json()["key"].(string)
	if r.code != 200 || k == "" {
		e.t.Fatalf("Schlüssel erzeugen: %d %s", r.code, r.body)
	}
	return k
}

func payload(key string, lines ...string) string {
	b, _ := json.Marshal(map[string]any{"v": 1, "key": key, "source": "Polar Flow", "data": strings.Join(lines, "\n")})
	return string(b)
}

func (e *env) post(body string) resp {
	e.t.Helper()
	return e.do(http.MethodPost, "/api/hr/import", body, "", "")
}

func imports(t *testing.T, u *core.Record) []*core.Record {
	t.Helper()
	list, err := testApp.FindRecordsByFilter("hr_imports", "user = {:u}", "from", 0, 0, dbx.Params{"u": u.Id})
	if err != nil {
		t.Fatal(err)
	}
	return list
}

func samplesOf(t *testing.T, r *core.Record) samplesJSON {
	t.Helper()
	var s samplesJSON
	if err := json.Unmarshal([]byte(r.GetString("samples")), &s); err != nil {
		t.Fatal(err)
	}
	return s
}

// at: Zeitpunkt in Wien als ISO mit Versatz, Minute/Sekunde nach 16:00.
func at(min, sec int) string {
	return time.Date(2026, 12, 4, 16, min, sec, 0, vienna).Format(time.RFC3339)
}

func TestKeyLifecycle(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	tok := token(t, u)

	if r := e.do(http.MethodGet, "/api/hr/key", "", "", ""); r.code != 401 {
		t.Fatalf("ohne Anmeldung: %d", r.code)
	}
	if r := e.do(http.MethodPost, "/api/hr/key", "", "", ""); r.code != 401 {
		t.Fatalf("Schlüssel nur angemeldet erzeugen: %d", r.code)
	}
	if r := e.do(http.MethodGet, "/api/hr/key", "", tok, ""); r.json()["exists"] != false {
		t.Fatalf("ohne Schlüssel: %s", r.body)
	}
	k1 := e.key(u)
	if !regexp.MustCompile(`^tlhr_[0-9a-f]{16}_[A-Za-z0-9_-]{43}$`).MatchString(k1) {
		t.Fatalf("Format: %q", k1)
	}
	recs, _ := testApp.FindAllRecords("hr_keys", dbx.HashExp{"user": u.Id})
	if len(recs) != 1 {
		t.Fatalf("ein Schlüssel je Konto: %d", len(recs))
	}
	secret := k1[len("tlhr_")+17:]
	if h := recs[0].GetString("hash"); h == secret || strings.Contains(h, secret) || h != hashSecret(secret) {
		t.Fatal("am Server darf nur der SHA-256-Hash liegen")
	}
	info := e.do(http.MethodGet, "/api/hr/key", "", tok, "")
	if info.json()["exists"] != true || strings.Contains(info.body, secret) || strings.Contains(info.body, recs[0].GetString("hash")) || strings.Contains(info.body, k1[5:21]) {
		t.Fatalf("GET verrät Schlüssel oder Hash: %s", info.body)
	}
	if r := e.post(payload(k1, at(0, 1)+";90")); r.code != 200 {
		t.Fatalf("gültiger Schlüssel: %d %s", r.code, r.body)
	}
	if info := e.do(http.MethodGet, "/api/hr/key", "", tok, "").json(); info["last_used"] == "" {
		t.Fatal("last_used fehlt")
	}

	k2 := e.key(u)
	if r := e.post(payload(k1, at(0, 2)+";90")); r.code != 401 {
		t.Fatalf("alter Schlüssel nach Neuerzeugen: %d", r.code)
	}
	if r := e.post(payload(k2, at(0, 2)+";90")); r.code != 200 {
		t.Fatalf("neuer Schlüssel: %d", r.code)
	}
	if recs, _ := testApp.FindAllRecords("hr_keys", dbx.HashExp{"user": u.Id}); len(recs) != 1 {
		t.Fatalf("alter Schlüssel muss gelöscht sein: %d", len(recs))
	}
	if r := e.do(http.MethodDelete, "/api/hr/key", "", tok, ""); r.code != 200 {
		t.Fatalf("widerrufen: %d", r.code)
	}
	if r := e.post(payload(k2, at(0, 3)+";90")); r.code != 401 {
		t.Fatalf("widerrufener Schlüssel: %d", r.code)
	}
	// Ein anderes Konto widerruft nicht fremde Schlüssel.
	k3 := e.key(u)
	other := newUser(t, nil)
	e.do(http.MethodDelete, "/api/hr/key", "", token(t, other), "")
	if r := e.post(payload(k3, at(0, 4)+";90")); r.code != 200 {
		t.Fatalf("fremdes Widerrufen darf nicht wirken: %d", r.code)
	}
}

func TestImportParsesAndStores(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	k := e.key(u)
	base := time.Date(2026, 12, 4, 16, 0, 0, 0, vienna)
	r := e.post(payload(k,
		at(0, 5)+";95", // unsortiert
		at(0, 1)+";90", // ISO mit Versatz
		fmt.Sprintf("%d;91,4", base.Add(2*time.Second).Unix()), // Unix-Sekunden, Dezimalkomma
		at(0, 3)+";92 count/min",
		at(0, 3)+";94",           // gleiche Sekunde: gemittelt
		at(0, 4)+";20",           // unter 25: verworfen
		at(0, 4)+";241",          // über 240: verworfen
		"Kopfzeile;Wert",         // unlesbar
		"2026-12-04T16:00:06;96", // ohne Zone: Zone des Kontos (Wien)
	))
	if r.code != 200 {
		t.Fatalf("%d %s", r.code, r.body)
	}
	res := r.json()
	if res["status"] != "gespeichert" || res["n"] != 5.0 || res["received"] != 5.0 || res["unreadable"] != 1.0 || res["skipped"] != 2.0 || res["step"] != 1.0 {
		t.Fatalf("Antwort: %s", r.body)
	}
	list := imports(t, u)
	if len(list) != 1 {
		t.Fatalf("ein Datensatz: %d", len(list))
	}
	rec := list[0]
	if !rec.GetDateTime("from").Time().Equal(base.Add(time.Second)) || !rec.GetDateTime("to").Time().Equal(base.Add(6*time.Second)) {
		t.Fatalf("from/to: %v %v", rec.GetDateTime("from"), rec.GetDateTime("to"))
	}
	s := samplesOf(t, rec)
	if fmt.Sprint(s.T) != "[0 1 2 4 5]" || fmt.Sprint(s.BPM) != "[90 91 93 95 96]" || rec.GetInt("n") != 5 || rec.GetString("source") != "Polar Flow" {
		t.Fatalf("samples: %+v n=%d", s, rec.GetInt("n"))
	}
}

func TestImportFormats(t *testing.T) {
	e := setup(t)
	u := newUser(t, map[string]any{"notify": map[string]any{"tz": "America/New_York"}})
	k := e.key(u)
	// Ohne Zone gilt die Zeitzone des Kontos (New York), deutsches Format der Kurzbefehle-App.
	if r := e.post(payload(k, "4. Dez. 2026 um 10:00:03;80 Schläge/min", "4. Dez. 2026 um 10:00:08;81")); r.code != 200 || r.json()["step"] != 5.0 {
		t.Fatalf("%d %s", r.code, r.body)
	}
	rec := imports(t, u)[0]
	if got := rec.GetDateTime("from").Time(); !got.Equal(time.Date(2026, 12, 4, 15, 0, 3, 0, time.UTC)) {
		t.Fatalf("Zone des Kontos: %v", got)
	}
	// tz im Body hat Vorrang; data als Liste von Wörterbüchern; Formular statt JSON.
	e2 := setup(t)
	u2 := newUser(t, nil)
	k2 := e2.key(u2)
	body, _ := json.Marshal(map[string]any{"v": "1", "key": " " + k2 + "\n", "tz": "UTC", "data": []any{
		map[string]any{"Startdatum": "2026-12-04 15:00:03", "Wert": "70 count/min"},
		map[string]any{"start": "2026-12-04 15:00:04", "end": "2026-12-04 15:00:06", "value": 72.0},
	}})
	if r := e2.post(string(body)); r.code != 200 || r.json()["n"] != 2.0 {
		t.Fatalf("Liste: %d %s", r.code, r.body)
	}
	s := samplesOf(t, imports(t, u2)[0])
	if fmt.Sprint(s.T) != "[0 2]" || fmt.Sprint(s.BPM) != "[70 72]" {
		t.Fatalf("Serie in der Mitte: %+v", s)
	}
	form := url.Values{"v": {"1"}, "key": {k2}, "data": {at(10, 0) + ";88"}}.Encode()
	req := httptest.NewRequest(http.MethodPost, "/api/hr/import", strings.NewReader(form))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rec2 := httptest.NewRecorder()
	e2.mux.ServeHTTP(rec2, req)
	if rec2.Code != 200 || !strings.Contains(rec2.Body.String(), `"received":1`) {
		t.Fatalf("Formular: %d %s", rec2.Code, rec2.Body.String())
	}
	// from/to begrenzen die Messungen.
	e3 := setup(t)
	u3 := newUser(t, nil)
	k3 := e3.key(u3)
	b3, _ := json.Marshal(map[string]any{"v": 1, "key": k3, "from": at(1, 0), "to": at(2, 0), "data": strings.Join([]string{at(0, 59) + ";80", at(1, 30) + ";81", at(2, 1) + ";82"}, "\n")})
	if r := e3.post(string(b3)); r.json()["n"] != 1.0 || r.json()["skipped"] != 2.0 {
		t.Fatalf("from/to: %s", r.body)
	}
}

func TestImportLimits(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	k := e.key(u)
	lines := make([]string, 20001)
	for i := range lines {
		lines[i] = fmt.Sprintf("%d;90", now.Add(-time.Hour).Unix()+int64(i))
	}
	if r := e.post(payload(k, lines...)); r.code != 413 {
		t.Fatalf("20 001 Zeilen: %d", r.code)
	}
	if r := e.post(payload(k, strings.Repeat("x", MaxBody))); r.code != 413 {
		t.Fatalf("Body über 1 MB: %d", r.code)
	}
	if r := e.post(payload(k, at(0, 0)+";90", time.Date(2026, 12, 4, 9, 59, 0, 0, vienna).Format(time.RFC3339)+";90")); r.code != 400 || !strings.Contains(r.body, "6 h") {
		t.Fatalf("Spanne über 6 h: %d %s", r.code, r.body)
	}
	old := now.Add(-15 * 24 * time.Hour).Format(time.RFC3339)
	future := now.Add(6 * time.Minute).Format(time.RFC3339)
	r := e.post(payload(k, old+";90", future+";90"))
	if r.code != 200 || r.json()["status"] != "leer" || r.json()["n"] != 0.0 || r.json()["skipped"] != 2.0 {
		t.Fatalf("zu alt/Zukunft: %d %s", r.code, r.body)
	}
	if len(imports(t, u)) != 0 {
		t.Fatal("ohne gültige Werte darf nichts gespeichert werden")
	}
	if r := e.post(payload(k, now.Add(4*time.Minute).Format(time.RFC3339)+";90")); r.json()["n"] != 1.0 {
		t.Fatalf("bis 5 min Zukunft erlaubt: %s", r.body)
	}
	for _, v := range []string{`2`, `"2"`, `null`, `"eins"`} {
		if r := e.post(`{"v":` + v + `,"key":"` + k + `","data":""}`); r.code != 400 {
			t.Fatalf("v=%s: %d", v, r.code)
		}
	}
	if r := e.post(`{"key":"` + k + `","data":""}`); r.code != 400 {
		t.Fatalf("ohne v: %d", r.code)
	}
	if r := e.post(`{"v":1,"key":"` + k + `"}`); r.code != 400 {
		t.Fatalf("ohne data: %d", r.code)
	}
}

func TestImportAuth(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	k := e.key(u)
	wrongSecret := k[:len(k)-4] + "AAAA"
	unknownID := "tlhr_0000000000000000" + k[len("tlhr_")+16:]
	a := e.post(payload(wrongSecret, at(0, 1)+";90"))
	b := e.post(payload(unknownID, at(0, 1)+";90"))
	if a.code != 401 || b.code != 401 || a.body != b.body {
		t.Fatalf("falscher Geheimteil und unbekannte ID müssen gleich antworten: %d %s / %d %s", a.code, a.body, b.code, b.body)
	}
	for _, body := range []string{`{"v":1,"data":"x"}`, `{"v":1,"key":"","data":"x"}`, `{"v":1,"key":"tlhr_","data":"x"}`, `{"v":1,"key":"irgendwas","data":"x"}`} {
		if r := e.post(body); r.code != 401 {
			t.Fatalf("%s: %d", body, r.code)
		}
	}
	// Der Schlüssel ist kein PocketBase-Token.
	if r := e.do(http.MethodGet, "/api/collections/users/records/"+u.Id, "", k, ""); r.code == 200 {
		t.Fatal("Import-Schlüssel darf nichts lesen")
	}
}

func TestRateLimits(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	k := e.key(u)
	for i := 0; i < 10; i++ {
		if r := e.do(http.MethodPost, "/api/hr/import", payload(k, at(0, i)+";90"), "", fmt.Sprintf("198.51.100.%d", i)); r.code != 200 {
			t.Fatalf("Import %d: %d", i+1, r.code)
		}
	}
	if r := e.do(http.MethodPost, "/api/hr/import", payload(k, at(0, 30)+";90"), "", "198.51.100.99"); r.code != 429 {
		t.Fatalf("11. Import je Schlüssel: %d", r.code)
	}
	now = now.Add(11 * time.Minute)
	defer func() { now = now.Add(-11 * time.Minute) }()
	if r := e.do(http.MethodPost, "/api/hr/import", payload(k, at(0, 31)+";90"), "", "198.51.100.98"); r.code != 200 {
		t.Fatalf("nach 10 min wieder frei: %d", r.code)
	}

	e2 := setup(t)
	for i := 0; i < 30; i++ {
		if r := e2.do(http.MethodPost, "/api/hr/import", `{"v":1,"key":"falsch"}`, "", "203.0.113.7"); r.code != 401 {
			t.Fatalf("Anfrage %d: %d", i+1, r.code)
		}
	}
	if r := e2.do(http.MethodPost, "/api/hr/import", `{"v":1,"key":"falsch"}`, "", "203.0.113.7"); r.code != 429 {
		t.Fatalf("31. Anfrage je IP: %d", r.code)
	}
	if r := e2.do(http.MethodPost, "/api/hr/import", `{"v":1,"key":"falsch"}`, "", "203.0.113.8"); r.code != 401 {
		t.Fatalf("andere IP nicht betroffen: %d", r.code)
	}
	// Hinter dem Reverse-Proxy teilen sich alle eine IP: Abgewiesene Anfragen sperren einen gültigen Schlüssel
	// von derselben IP nicht, und gültige Anfragen zählen nicht zum Limit je IP.
	owner := newUser(t, nil)
	ok := e2.key(owner)
	for i := 0; i < 3; i++ {
		if r := e2.do(http.MethodPost, "/api/hr/import", payload(ok, at(1, i)+";90"), "", "203.0.113.7"); r.code != 200 {
			t.Fatalf("gültiger Schlüssel trotz gesperrter IP: %d %s", r.code, r.body)
		}
	}
	e3 := setup(t)
	k3 := e3.key(newUser(t, nil))
	for i := 0; i < 10; i++ {
		e3.do(http.MethodPost, "/api/hr/import", payload(k3, at(0, i)+";90"), "", "203.0.113.9")
	}
	for i := 0; i < 30; i++ {
		if r := e3.do(http.MethodPost, "/api/hr/import", `{"v":2}`, "", "203.0.113.9"); r.code != 400 {
			t.Fatalf("abgewiesene Anfrage %d nach 10 gültigen: %d", i+1, r.code)
		}
	}
	if r := e3.do(http.MethodPost, "/api/hr/import", `{"v":2}`, "", "203.0.113.9"); r.code != 429 {
		t.Fatalf("31. abgewiesene Anfrage: %d", r.code)
	}
}

// Ein Datenbankfehler ist kein „Schlüssel ungültig“: 500 statt 401 (sonst wäre der Smoke-Test auch ohne Tabelle grün).
func TestImportDBError(t *testing.T) {
	e := setup(t)
	k := e.key(newUser(t, nil))
	if _, err := testApp.DB().NewQuery("ALTER TABLE hr_keys RENAME TO hr_keys_weg").Execute(); err != nil {
		t.Fatal(err)
	}
	defer func() {
		if _, err := testApp.DB().NewQuery("ALTER TABLE hr_keys_weg RENAME TO hr_keys").Execute(); err != nil {
			t.Fatal(err)
		}
	}()
	if r := e.post(payload(k, at(0, 0)+";90")); r.code != 500 {
		t.Fatalf("DB-Fehler: %d %s", r.code, r.body)
	}
}

func TestMerge(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	k := e.key(u)
	e.post(payload(k, at(0, 0)+";90", at(0, 1)+";91", at(0, 2)+";92"))
	// Überlappend, die doppelte Sekunde bekommt den neuen Wert.
	if r := e.post(payload(k, at(0, 2)+";99", at(0, 3)+";93")); r.json()["n"] != 4.0 {
		t.Fatalf("zusammengeführt: %s", r.body)
	}
	list := imports(t, u)
	if len(list) != 1 || fmt.Sprint(samplesOf(t, list[0]).BPM) != "[90 91 99 93]" {
		t.Fatalf("Überlappung: %d %+v", len(list), samplesOf(t, list[0]))
	}
	// Lücke von 10 min: noch derselbe Datensatz.
	e.post(payload(k, at(10, 3)+";95"))
	if list := imports(t, u); len(list) != 1 || list[0].GetInt("n") != 5 {
		t.Fatalf("Lücke 10 min: %d", len(list))
	}
	// Lücke über 10 min: eigener Datensatz.
	e.post(payload(k, at(25, 0)+";96"))
	if list := imports(t, u); len(list) != 2 {
		t.Fatalf("Lücke 15 min: %d", len(list))
	}
	// Ein Lauf, der beide verbindet, vereinigt sie.
	e.post(payload(k, at(15, 0)+";97", at(20, 0)+";98"))
	list = imports(t, u)
	if len(list) != 1 || list[0].GetInt("n") != 8 || !list[0].GetDateTime("to").Time().Equal(time.Date(2026, 12, 4, 16, 25, 0, 0, vienna)) {
		t.Fatalf("vereinigt: %d", len(list))
	}
	// Eine Anfrage mit einer Lücke über 10 min (zwei Einheiten im 6-h-Fenster des Widgets) ergibt zwei Datensätze.
	if r := e.post(payload(k, at(50, 0)+";100", at(51, 0)+";101", at(75, 0)+";102", at(76, 0)+";103")); r.json()["runs"] != 2.0 || r.json()["n"] != 4.0 {
		t.Fatalf("zwei Läufe: %s", r.body)
	}
	if list := imports(t, u); len(list) != 3 || list[1].GetInt("n") != 2 || list[2].GetInt("n") != 2 {
		t.Fatalf("Lücke in einer Anfrage trennt: %d", len(list))
	}
	// Ein anderes Konto wird nie zusammengeführt.
	other := newUser(t, nil)
	e.post(payload(e.key(other), at(0, 0)+";80"))
	if len(imports(t, u)) != 3 || len(imports(t, other)) != 1 {
		t.Fatal("Konten getrennt")
	}
}

// Eine Kette naher Läufe über 6 h wird nie zu einem Datensatz über 6 h oder 20 000 Werten, und kein Wert geht verloren.
func TestMergeChainLimits(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	k := e.key(u)
	start := time.Date(2026, 12, 3, 6, 0, 0, 0, vienna)
	total := 0
	for run := 0; run < 3; run++ {
		from := start.Add(time.Duration(run) * (5*time.Hour + 5*time.Minute))
		lines := make([]string, 0, 9000)
		for i := 0; i < 9000; i++ {
			lines = append(lines, from.Add(time.Duration(i)*2*time.Second).Format(time.RFC3339)+";"+fmt.Sprint(80+i%40))
		}
		r := e.post(payload(k, lines...))
		if r.code != 200 || r.json()["received"] != 9000.0 {
			t.Fatalf("Lauf %d: %d %s", run+1, r.code, r.body)
		}
		total += 9000
	}
	list := imports(t, u)
	sum := 0
	for _, r := range list {
		span := r.GetDateTime("to").Time().Sub(r.GetDateTime("from").Time())
		if span > MaxSpan || r.GetInt("n") > MaxLines || len(samplesOf(t, r).T) != r.GetInt("n") {
			t.Fatalf("Datensatz über den Grenzen: %v, %d Werte", span, r.GetInt("n"))
		}
		sum += r.GetInt("n")
	}
	if sum != total || len(list) < 3 {
		t.Fatalf("Werte verloren: %d von %d in %d Datensätzen", sum, total, len(list))
	}
}

func TestRules(t *testing.T) {
	e := setup(t)
	a := newUser(t, nil)
	b := newUser(t, nil)
	e.post(payload(e.key(a), at(0, 0)+";90"))
	rec := imports(t, a)[0]
	col, _ := testApp.FindCollectionByNameOrId("hr_imports")
	if col.CreateRule != nil || col.UpdateRule != nil {
		t.Fatal("hr_imports: Anlegen und Ändern nur über Go")
	}
	can := func(auth *core.Record, rule *string) bool {
		ok, err := testApp.CanAccessRecord(rec, &core.RequestInfo{Auth: auth}, rule)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	for name, rule := range map[string]*string{"list": col.ListRule, "view": col.ViewRule, "delete": col.DeleteRule} {
		if rule == nil || !can(a, rule) || can(b, rule) || can(nil, rule) {
			t.Fatalf("%s: nur der Besitzer", name)
		}
	}
	keys, _ := testApp.FindCollectionByNameOrId("hr_keys")
	if keys.ListRule != nil || keys.ViewRule != nil || keys.CreateRule != nil || keys.UpdateRule != nil || keys.DeleteRule != nil {
		t.Fatal("hr_keys ist über die Records-API nicht erreichbar")
	}
	ta, tb := token(t, a), token(t, b)
	if r := e.do(http.MethodGet, "/api/collections/hr_imports/records", "", tb, ""); !strings.Contains(r.body, `"totalItems":0`) {
		t.Fatalf("B sieht A's Importe: %s", r.body)
	}
	if r := e.do(http.MethodGet, "/api/collections/hr_imports/records", "", ta, ""); !strings.Contains(r.body, `"totalItems":1`) {
		t.Fatalf("A sieht eigene Importe nicht: %s", r.body)
	}
	if r := e.do(http.MethodDelete, "/api/collections/hr_imports/records/"+rec.Id, "", tb, ""); r.code == 204 {
		t.Fatal("B darf A's Import nicht löschen")
	}
	if r := e.do(http.MethodPost, "/api/collections/hr_imports/records", `{"user":"`+a.Id+`","from":"2026-12-04 15:00:00Z","to":"2026-12-04 15:00:00Z"}`, ta, ""); r.code == 200 {
		t.Fatal("Anlegen über die Records-API muss gesperrt sein")
	}
	if r := e.do(http.MethodPatch, "/api/collections/hr_imports/records/"+rec.Id, `{"n":1}`, ta, ""); r.code == 200 {
		t.Fatal("Ändern über die Records-API muss gesperrt sein")
	}
	if r := e.do(http.MethodGet, "/api/collections/hr_keys/records", "", ta, ""); r.code == 200 && !strings.Contains(r.body, `"totalItems":0`) {
		t.Fatalf("hr_keys sichtbar: %s", r.body)
	}
	if r := e.do(http.MethodDelete, "/api/collections/hr_imports/records/"+rec.Id, "", ta, ""); r.code != 204 {
		t.Fatalf("Besitzer löscht (= übernommen/verworfen): %d", r.code)
	}
}

func TestCleanup(t *testing.T) {
	e := setup(t)
	u := newUser(t, nil)
	k := e.key(u)
	e.post(payload(k, at(0, 0)+";90"))
	e.post(payload(k, at(40, 0)+";91"))
	list := imports(t, u)
	if len(list) != 2 {
		t.Fatalf("zwei Importe erwartet: %d", len(list))
	}
	real := time.Now()
	setAge := func(r *core.Record, d time.Time) {
		v := d.UTC().Format("2006-01-02 15:04:05.000Z")
		if _, err := testApp.DB().NewQuery("UPDATE hr_imports SET created = {:c}, updated = {:c} WHERE id = {:id}").Bind(dbx.Params{"c": v, "id": r.Id}).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	setAge(list[0], real.Add(-15*24*time.Hour))
	setAge(list[1], real.Add(-13*24*time.Hour))
	if n, err := e.s.Cleanup(real); err != nil || n != 1 {
		t.Fatalf("gelöscht: %d %v", n, err)
	}
	if left := imports(t, u); len(left) != 1 || left[0].Id != list[1].Id {
		t.Fatal("der jüngere Import bleibt")
	}
	// Ein alter Datensatz, in den gerade neue Werte zusammengeführt wurden, gilt ab jetzt wieder 14 Tage.
	setAge(list[1], real.Add(-15*24*time.Hour))
	e.post(payload(k, at(41, 0)+";92"))
	if n, err := e.s.Cleanup(real); err != nil || n != 0 {
		t.Fatalf("frisch zusammengeführt gelöscht: %d %v", n, err)
	}
	if left := imports(t, u); len(left) != 1 || left[0].GetInt("n") != 2 {
		t.Fatal("zusammengeführter Import bleibt")
	}
}

// Antworten enthalten nur Anzahlen; Trainings- und Körperprofil bleiben unberührt.
func TestPrivacy(t *testing.T) {
	e := setup(t)
	coach := map[string]any{"v": 1, "restrictions": []any{}}
	profile := map[string]any{"sex": "m", "birth_year": 1990, "weight_kg": 80}
	u := newUser(t, map[string]any{"coach": coach, "profile": profile})
	before := []string{u.GetString("coach"), u.GetString("profile")}
	k := e.key(u)
	r := e.post(payload(k, at(0, 0)+";173", at(0, 1)+";177", at(0, 2)+";179"))
	for _, v := range []string{"173", "177", "179", "Polar"} {
		if strings.Contains(r.body, v) {
			t.Fatalf("Antwort enthält %s: %s", v, r.body)
		}
	}
	e.key(u)
	e.do(http.MethodDelete, "/api/hr/key", "", token(t, u), "")
	fresh, _ := testApp.FindRecordById("users", u.Id)
	if fresh.GetString("coach") != before[0] || fresh.GetString("profile") != before[1] {
		t.Fatal("coach/profile verändert")
	}
	for _, f := range []string{"hrimport.go", "parse.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for _, word := range []string{`"coach"`, `"profile"`, `"tips"`, "Logger().Info(\"hr-import: Import"} {
			if strings.Contains(string(src), word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

func TestSessionHrSource(t *testing.T) {
	setup(t)
	u := newUser(t, nil)
	c, _ := testApp.FindCollectionByNameOrId("sessions")
	f, ok := c.Fields.GetByName("hr_source").(*core.SelectField)
	if !ok || fmt.Sprint(f.Values) != "[gurt health]" || f.Required {
		t.Fatalf("sessions.hr_source: %+v", f)
	}
	for v, want := range map[string]bool{"": true, "gurt": true, "health": true, "watch": false} {
		r := core.NewRecord(c)
		r.Set("user", u.Id)
		r.Set("kind", "kraft")
		r.Set("started", now)
		r.Set("hr_source", v)
		if err := testApp.Save(r); (err == nil) != want {
			t.Errorf("hr_source %q: %v", v, err)
		}
	}
}

// fromProxy: Anfrage wie hinter Caddy – Absender ist der Proxy, die Client-IP steht in X-Forwarded-For.
func (e *env) fromProxy(body, xff string) resp {
	e.t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/hr/import", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Forwarded-For", xff)
	req.RemoteAddr = "172.18.0.2:4711" // Caddy im Docker-Netz
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	return resp{rec.Code, rec.Body.String()}
}

// Hinter Caddy gilt das Limit je echter Client-IP (Migration *_trusted_proxy.js), nicht je Proxy-IP.
func TestRateLimitClientIP(t *testing.T) {
	bad := `{"v":1,"key":"falsch"}`
	exhaust := func(e *env, xff string) {
		t.Helper()
		for i := 0; i < ipLimit; i++ {
			if r := e.fromProxy(bad, xff); r.code != 401 {
				t.Fatalf("%s Anfrage %d: %d", xff, i+1, r.code)
			}
		}
		if r := e.fromProxy(bad, xff); r.code != 429 {
			t.Fatalf("%s über dem Limit: %d", xff, r.code)
		}
	}

	e := setup(t)
	exhaust(e, "203.0.113.7")
	if r := e.fromProxy(bad, "203.0.113.8"); r.code != 401 {
		t.Fatalf("anderer Absender hinter demselben Proxy: %d (getrenntes Limit erwartet)", r.code)
	}

	// Ein vom Client vorangestellter Eintrag ändert nichts: Caddy hängt die gesehene IP rechts an.
	e = setup(t)
	exhaust(e, "203.0.113.7")
	for _, xff := range []string{"1.2.3.4, 203.0.113.7", "198.51.100.1,203.0.113.7", "kaputt, 203.0.113.7"} {
		if r := e.fromProxy(bad, xff); r.code != 429 {
			t.Fatalf("gefälschter linker Eintrag %q umgeht das Limit: %d", xff, r.code)
		}
	}
	if r := e.fromProxy(bad, "203.0.113.7, 1.2.3.4"); r.code != 401 {
		t.Fatalf("rechter Eintrag zählt: %d", r.code)
	}

	// IPv6: ein Limit je /64.
	e = setup(t)
	exhaust(e, "2001:db8:1:2::1")
	for _, xff := range []string{"2001:db8:1:2::abcd", "2001:db8:1:2:ffff:ffff:ffff:ffff"} {
		if r := e.fromProxy(bad, xff); r.code != 429 {
			t.Fatalf("%s im selben /64: %d", xff, r.code)
		}
	}
	if r := e.fromProxy(bad, "2001:db8:1:3::1"); r.code != 401 {
		t.Fatalf("anderes /64: %d", r.code)
	}

	// Gültige Importe hinter dem Proxy bleiben vom Limit je IP unberührt.
	e = setup(t)
	k := e.key(newUser(t, nil))
	exhaust(e, "203.0.113.9")
	if r := e.fromProxy(payload(k, at(2, 0)+";90"), "203.0.113.9"); r.code != 200 {
		t.Fatalf("gültiger Schlüssel trotz gesperrter IP: %d %s", r.code, r.body)
	}
}

func TestLimitKey(t *testing.T) {
	for in, want := range map[string]string{
		"203.0.113.7":                             "203.0.113.7",
		"::ffff:203.0.113.7":                      "203.0.113.7",
		"2001:db8:1:2::1":                         "2001:db8:1:2::/64",
		"2001:0db8:0001:0002:0000:0000:0000:0001": "2001:db8:1:2::/64",
		"2001:db8:1:2:ffff::1":                    "2001:db8:1:2::/64",
		"fe80::1%eth0":                            "fe80::/64",
		"":                                        "",
		"kaputt":                                  "kaputt",
	} {
		if got := limitKey(in); got != want {
			t.Errorf("limitKey(%q) = %q, erwartet %q", in, got, want)
		}
	}
}

// Freunde F6 (Review): Konto ab dem Stichtag ohne Einwilligung A legt weder einen Import-Schlüssel an noch landen
// Pulsdaten am Server; mit A bzw. als Bestandskonto wie bisher. Prüfung über account.ConsentOK (wie main.go).
func TestImportNeedsConsentA(t *testing.T) {
	e := setup(t)
	e.s.ConsentOK = account.ConsentOK
	u := newUser(t, nil) // jetzt angelegt = nach dem Stichtag, ohne A (wie im Dashboard)
	forbidden := func(step string, r resp) {
		t.Helper()
		data, _ := r.json()["data"].(map[string]any)
		f, _ := data["consent"].(map[string]any)
		if r.code != http.StatusForbidden || f["code"] != "consent_required" {
			t.Fatalf("%s ohne A: %d %s, erwartet 403 consent_required", step, r.code, r.body)
		}
	}
	forbidden("Schlüssel anlegen", e.do(http.MethodPost, "/api/hr/key", "", token(t, u), ""))
	if n, _ := testApp.CountRecords("hr_keys"); n != 0 {
		t.Fatalf("%d Schlüssel trotz Sperre", n)
	}
	// Schlüssel aus der Zeit vor der Sperre (bzw. direkt angelegt): Import trotzdem gesperrt
	k, err := e.s.CreateKey(u.Id)
	if err != nil {
		t.Fatal(err)
	}
	forbidden("Import", e.post(payload(k, at(0, 0)+";120", at(0, 5)+";121")))
	if len(imports(t, u)) != 0 {
		t.Fatal("Pulsdaten trotz fehlender Einwilligung gespeichert")
	}
	// Mit A frei
	if err := account.AppendConsent(testApp, u.Id, "a", true, "a1", account.PolicyVersion, "onboarding", time.Now()); err != nil {
		t.Fatal(err)
	}
	if r := e.post(payload(k, at(0, 0)+";120", at(0, 5)+";121")); r.code != http.StatusOK {
		t.Fatalf("Import mit A: %d %s", r.code, r.body)
	}
	if r := e.do(http.MethodPost, "/api/hr/key", "", token(t, u), ""); r.code != http.StatusOK {
		t.Fatalf("Schlüssel mit A: %d %s", r.code, r.body)
	}
	// Bestandskonto ohne A: frei (D10)
	old := newUser(t, nil)
	if _, err := testApp.DB().NewQuery("UPDATE users SET created = '2026-11-01 08:00:00.000Z' WHERE id = {:id}").Bind(dbx.Params{"id": old.Id}).Execute(); err != nil {
		t.Fatal(err)
	}
	old, _ = testApp.FindRecordById("users", old.Id)
	if r := e.do(http.MethodPost, "/api/hr/key", "", token(t, old), ""); r.code != http.StatusOK {
		t.Fatalf("Bestandskonto: %d %s", r.code, r.body)
	}
}
