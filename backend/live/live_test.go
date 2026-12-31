package live

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
	"github.com/pocketbase/pocketbase/tools/types"

	"valo/account"
)

var testApp core.App

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pblive")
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
	account.RegisterHooks(app)
	testApp = app
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

type env struct {
	t   *testing.T
	s   *Service
	mux http.Handler
}

func setup(t *testing.T) *env {
	t.Helper()
	s := New(testApp, account.ConsentOK)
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

func newUser(t *testing.T, legacy, consent bool) *core.Record {
	t.Helper()
	userN++
	c, _ := testApp.FindCollectionByNameOrId("users")
	u := core.NewRecord(c)
	u.SetEmail(fmt.Sprintf("live%d@example.com", userN))
	u.SetPassword("geheim-12345")
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	at := "2026-12-05 08:00:00.000Z"
	if legacy {
		at = "2026-11-01 08:00:00.000Z"
	}
	dt, _ := types.ParseDateTime(at)
	u.SetRaw("created", dt)
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	if consent {
		if err := account.AppendConsent(testApp, u.Id, "a", true, "a1", account.PolicyVersion, "onboarding", time.Now()); err != nil {
			t.Fatal(err)
		}
	}
	return u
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

func (e *env) do(method, path string, body any, auth *core.Record) resp {
	e.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if s, ok := body.(string); ok {
			buf.WriteString(s)
		} else {
			json.NewEncoder(&buf).Encode(body)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if auth != nil {
		token, err := auth.NewAuthToken()
		if err != nil {
			e.t.Fatal(err)
		}
		req.Header.Set("Authorization", token)
	}
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	return resp{rec.Code, rec.Body.String()}
}

func put(sid string, base int, wid string, state map[string]any) map[string]any {
	return map[string]any{"sid": sid, "base": base, "wid": wid, "device": "iPad", "state": state}
}

func TestRoundTrip(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	if r := e.do("GET", "/api/live", nil, nil); r.code != http.StatusUnauthorized {
		t.Fatalf("ohne Anmeldung: %d", r.code)
	}
	g := e.do("GET", "/api/live", nil, u)
	if g.code != 200 || g.json(t)["rev"] != float64(0) || g.json(t)["state"] != nil {
		t.Fatalf("leer: %d %s", g.code, g.body)
	}
	r := e.do("PUT", "/api/live", put("20261214120000-ab12", 0, "w1", map[string]any{"step": 2}), u)
	if r.code != 200 || r.json(t)["rev"] != float64(1) {
		t.Fatalf("erster Stand: %d %s", r.code, r.body)
	}
	g = e.do("GET", "/api/live", nil, u)
	m := g.json(t)
	if m["sid"] != "20261214120000-ab12" || m["device"] != "iPad" || m["wid"] != "w1" || m["state"].(map[string]any)["step"] != float64(2) {
		t.Fatalf("Stand: %s", g.body)
	}
	// Anderes Konto sieht nichts
	if o := e.do("GET", "/api/live", nil, newUser(t, true, false)); o.json(t)["rev"] != float64(0) {
		t.Fatalf("fremdes Konto: %s", o.body)
	}
	// Veralteter Stand → 409 mit dem Stand am Server
	c := e.do("PUT", "/api/live", put("20261214120000-ab12", 0, "w2", map[string]any{"step": 3}), u)
	if c.code != http.StatusConflict || c.json(t)["code"] != "live_conflict" ||
		c.json(t)["current"].(map[string]any)["rev"] != float64(1) || c.json(t)["current"].(map[string]any)["wid"] != "w1" {
		t.Fatalf("Konflikt: %d %s", c.code, c.body)
	}
	if r := e.do("PUT", "/api/live", put("20261214120000-ab12", 1, "w3", map[string]any{"step": 3}), u); r.json(t)["rev"] != float64(2) {
		t.Fatalf("zweiter Stand: %s", r.body)
	}
}

func TestEnd(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	sid := "20261214120000-cd34"
	e.do("PUT", "/api/live", put(sid, 0, "w1", map[string]any{"step": 1}), u)
	r := e.do("POST", "/api/live/end", map[string]any{"sid": sid}, u)
	if r.code != 200 || r.json(t)["rev"] != float64(2) {
		t.Fatalf("Ende: %d %s", r.code, r.body)
	}
	g := e.do("GET", "/api/live", nil, u).json(t)
	if g["state"] != nil || g["sid"] != sid || fmt.Sprint(g["ended"]) != "["+sid+"]" {
		t.Fatalf("nach dem Ende: %v", g)
	}
	// Zweites Ende ändert nichts
	if r := e.do("POST", "/api/live/end", map[string]any{"sid": sid}, u); r.json(t)["rev"] != float64(2) {
		t.Fatalf("zweites Ende: %s", r.body)
	}
	// Ein Gerät, das noch den alten Stand schickt, erfährt das Ende (auch mit passendem base)
	c := e.do("PUT", "/api/live", put(sid, 2, "w2", map[string]any{"step": 5}), u)
	if c.code != http.StatusConflict || c.json(t)["code"] != "live_ended" {
		t.Fatalf("beendet: %d %s", c.code, c.body)
	}
	// Ende ohne Datensatz legt einen an, damit andere Geräte es sehen
	v := newUser(t, true, false)
	if r := e.do("POST", "/api/live/end", map[string]any{"sid": sid}, v); r.code != 200 || r.json(t)["rev"] != float64(1) {
		t.Fatalf("Ende ohne Datensatz: %s", r.body)
	}
}

func TestReplaceOther(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	e.do("PUT", "/api/live", put("20261214120000-aaaa", 0, "w1", map[string]any{"step": 1}), u)
	r := e.do("PUT", "/api/live", put("20261214130000-bbbb", 1, "w2", map[string]any{"step": 1}), u)
	if r.code != 200 {
		t.Fatalf("ersetzen: %s", r.body)
	}
	g := e.do("GET", "/api/live", nil, u).json(t)
	if g["sid"] != "20261214130000-bbbb" || fmt.Sprint(g["ended"]) != "[20261214120000-aaaa]" {
		t.Fatalf("ersetzte Einheit fehlt in ended: %v", g)
	}
	// Die ersetzte darf nicht zurückkommen
	if c := e.do("PUT", "/api/live", put("20261214120000-aaaa", 2, "w3", map[string]any{}), u); c.json(t)["code"] != "live_ended" {
		t.Fatalf("ersetzte zurück: %s", c.body)
	}
}

func TestEndedCapped(t *testing.T) {
	list := []string{}
	for i := 0; i < MaxEnded+5; i++ {
		list = addEnded(list, fmt.Sprintf("s%d", i))
	}
	if len(list) != MaxEnded || list[0] != "s5" || list[MaxEnded-1] != fmt.Sprintf("s%d", MaxEnded+4) {
		t.Fatalf("ended: %v", list)
	}
	if got := addEnded(list, "s10"); len(got) != MaxEnded {
		t.Fatalf("Dublette: %v", got)
	}
}

func TestValidation(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	for name, body := range map[string]any{
		"sid":     put("../x", 0, "w1", map[string]any{}),
		"wid":     put("20261214120000-ab12", 0, "W!", map[string]any{}),
		"base":    put("20261214120000-ab12", -1, "w1", map[string]any{}),
		"device":  map[string]any{"sid": "20261214120000-ab12", "base": 0, "wid": "w1", "device": strings.Repeat("x", 21), "state": map[string]any{}},
		"state":   map[string]any{"sid": "20261214120000-ab12", "base": 0, "wid": "w1", "state": []int{1}},
		"leer":    map[string]any{"sid": "20261214120000-ab12", "base": 0, "wid": "w1"},
		"zu groß": put("20261214120000-ab12", 0, "w1", map[string]any{"x": strings.Repeat("a", MaxStateBytes)}),
		"kaputt":  "{",
	} {
		if r := e.do("PUT", "/api/live", body, u); r.code != http.StatusBadRequest && r.code != http.StatusRequestEntityTooLarge {
			t.Errorf("%s: %d %s", name, r.code, r.body)
		}
	}
	if r := e.do("POST", "/api/live/end", map[string]any{"sid": ""}, u); r.code != http.StatusBadRequest {
		t.Errorf("Ende ohne sid: %d", r.code)
	}
}

func TestConsent(t *testing.T) {
	e := setup(t)
	fresh := newUser(t, false, false)
	if r := e.do("PUT", "/api/live", put("20261214120000-ab12", 0, "w1", map[string]any{}), fresh); r.code != http.StatusForbidden {
		t.Fatalf("ohne Einwilligung: %d", r.code)
	}
	if r := e.do("POST", "/api/live/end", map[string]any{"sid": "20261214120000-ab12"}, fresh); r.code != http.StatusForbidden {
		t.Fatalf("Ende ohne Einwilligung: %d", r.code)
	}
	ok := newUser(t, false, true)
	if r := e.do("PUT", "/api/live", put("20261214120000-ab12", 0, "w1", map[string]any{}), ok); r.code != 200 {
		t.Fatalf("mit Einwilligung: %d %s", r.code, r.body)
	}
}

func TestRateLimit(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	now := time.Date(2026, 12, 14, 12, 0, 0, 0, time.UTC)
	e.s.Now = func() time.Time { return now }
	for i := 0; i < HourLimit; i++ {
		if !e.s.hits.Allow(u.Id, now) {
			t.Fatalf("zu früh begrenzt bei %d", i)
		}
	}
	if r := e.do("PUT", "/api/live", put("20261214120000-ab12", 0, "w1", map[string]any{}), u); r.code != http.StatusTooManyRequests {
		t.Fatalf("Limit: %d", r.code)
	}
}

// Keine API-Regeln: Die Records-API liest und schreibt die Collection für Konten nie.
func TestNoAPIRules(t *testing.T) {
	c, err := testApp.FindCollectionByNameOrId(Collection)
	if err != nil {
		t.Fatal(err)
	}
	for name, rule := range map[string]*string{"list": c.ListRule, "view": c.ViewRule, "create": c.CreateRule, "update": c.UpdateRule, "delete": c.DeleteRule} {
		if rule != nil {
			t.Errorf("%sRule gesetzt: %q", name, *rule)
		}
	}
}

// Ein Gerät beendet auf einem älteren Stand (ohne Netz gespeichert, das andere trug inzwischen weiter ein): `stale`.
func TestStaleEnd(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	sid := "20261214120000-ef56"
	e.do("PUT", "/api/live", put(sid, 0, "w1", map[string]any{"step": 1}), u)
	e.do("PUT", "/api/live", put(sid, 1, "w2", map[string]any{"step": 2}), u)
	if r := e.do("POST", "/api/live/end", map[string]any{"sid": sid, "rev": 1}, u); r.code != 200 {
		t.Fatalf("Ende: %s", r.body)
	}
	g := e.do("GET", "/api/live", nil, u).json(t)
	if fmt.Sprint(g["stale"]) != "["+sid+"]" || g["state"] != nil || fmt.Sprint(g["ended"]) != "["+sid+"]" {
		t.Fatalf("stale: %v", g)
	}
	// Auf dem aktuellen Stand beendet: nicht stale
	v := newUser(t, true, false)
	e.do("PUT", "/api/live", put(sid, 0, "w1", map[string]any{"step": 1}), v)
	e.do("POST", "/api/live/end", map[string]any{"sid": sid, "rev": 1}, v)
	if g := e.do("GET", "/api/live", nil, v).json(t); fmt.Sprint(g["stale"]) != "[]" {
		t.Fatalf("nicht stale: %v", g)
	}
}

// L-E21: das Ende nennt Gerät, gespeichert/verworfen und Zeitpunkt; ältere Clients ohne Gerät lassen es leer.
func TestLastEnd(t *testing.T) {
	e := setup(t)
	now := time.Date(2026, 12, 16, 15, 41, 0, 0, time.UTC)
	e.s.Now = func() time.Time { return now }
	u := newUser(t, true, false)
	sid := "20261216150000-le01"
	e.do("PUT", "/api/live", put(sid, 0, "w1", map[string]any{"step": 1}), u)
	e.do("POST", "/api/live/end", map[string]any{"sid": sid}, u)
	if g := e.do("GET", "/api/live", nil, u).json(t); g["lastEnd"] != nil {
		t.Fatalf("ohne Gerät kein lastEnd: %v", g["lastEnd"])
	}
	sid2 := "20261216150000-le02"
	e.do("PUT", "/api/live", put(sid2, 2, "w2", map[string]any{"step": 1}), u)
	r := e.do("POST", "/api/live/end", map[string]any{"sid": sid2, "device": "iPhone", "saved": true, "at": "2026-12-16T15:30:00Z"}, u)
	if r.code != 200 {
		t.Fatalf("Ende: %d %s", r.code, r.body)
	}
	le := e.do("GET", "/api/live", nil, u).json(t)["lastEnd"].(map[string]any)
	if le["sid"] != sid2 || le["device"] != "iPhone" || le["saved"] != true || le["at"] != "2026-12-16T15:30:00Z" {
		t.Fatalf("lastEnd: %v", le)
	}
	// Zeitpunkt in der Zukunft bzw. zu alt: jetzt
	for _, at := range []string{"2026-12-17T10:00:00Z", "2026-11-01T10:00:00Z", "kaputt"} {
		sid3 := "20261216150000-x" + fmt.Sprint(len(at))
		e.do("POST", "/api/live/end", map[string]any{"sid": sid3, "device": "iPad", "at": at}, u)
		le := e.do("GET", "/api/live", nil, u).json(t)["lastEnd"].(map[string]any)
		if le["at"] != "2026-12-16T15:41:00Z" || le["saved"] != false {
			t.Fatalf("%s: %v", at, le)
		}
	}
	if r := e.do("POST", "/api/live/end", map[string]any{"sid": sid, "device": strings.Repeat("x", 21)}, u); r.code != 400 {
		t.Fatalf("Gerät zu lang: %d", r.code)
	}
}

// N12: Eine liegengebliebene Einheit wird nach 7 Tagen geleert, zählt aber nicht als beendet: Das Gerät, das sie noch
// hat, lädt sie wieder hoch.
func TestCleanupIdle(t *testing.T) {
	e := setup(t)
	idle, fresh := newUser(t, true, false), newUser(t, true, false)
	for _, u := range []*core.Record{idle, fresh} {
		if r := e.do("PUT", "/api/live", put("20261214120000-idle", 0, "w1", map[string]any{"step": 2}), u); r.code != 200 {
			t.Fatalf("Stand: %d %s", r.code, r.body)
		}
	}
	age := func(u *core.Record, d time.Duration) {
		at := time.Now().Add(-d).UTC().Format(types.DefaultDateLayout)
		if _, err := testApp.DB().NewQuery("UPDATE live_sessions SET updated = {:t} WHERE user = {:u}").Bind(dbx.Params{"t": at, "u": u.Id}).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	age(idle, IdleAge+time.Hour)
	age(fresh, IdleAge-time.Hour)
	if n, err := e.s.Cleanup(time.Now()); err != nil || n != 1 {
		t.Fatalf("Aufräumen: %d %v", n, err)
	}
	m := e.do("GET", "/api/live", nil, idle).json(t)
	if m["state"] != nil || m["sid"] != "20261214120000-idle" || m["rev"] != float64(1) || len(m["ended"].([]any)) != 0 {
		t.Fatalf("geleert: %v", m)
	}
	if e.do("GET", "/api/live", nil, fresh).json(t)["state"] == nil {
		t.Fatal("jüngerer Stand geleert")
	}
	age(idle, IdleAge+time.Hour)
	if n, _ := e.s.Cleanup(time.Now()); n != 0 {
		t.Fatalf("schon geleert: %d", n)
	}
	if r := e.do("PUT", "/api/live", put("20261214120000-idle", 1, "w2", map[string]any{"step": 3}), idle); r.code != 200 {
		t.Fatalf("Gerät lädt wieder hoch: %d %s", r.code, r.body)
	}
}
