package push

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
	"github.com/pocketbase/pocketbase/tools/types"
)

var testApp core.App

// Eine App für alle Tests: echte SQLite-Datenbank mit allen JS-Migrationen des Projekts.
func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pbpush")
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

var vienna, _ = time.LoadLocation("Europe/Vienna")

type sent struct {
	endpoint string
	payload  map[string]any
}

type fake struct {
	mu     sync.Mutex
	status map[string]int
	out    []sent
}

func (f *fake) send(_ context.Context, t Target, payload []byte, _ Keys) (int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var p map[string]any
	_ = json.Unmarshal(payload, &p)
	f.out = append(f.out, sent{t.Endpoint, p})
	if st, ok := f.status[t.Endpoint]; ok {
		return st, nil
	}
	return http.StatusCreated, nil
}

func (f *fake) titles() []string {
	var out []string
	for _, s := range f.out {
		out = append(out, s.payload["notification"].(map[string]any)["title"].(string))
	}
	return out
}

func setup(t *testing.T, now time.Time) (*Service, *fake) {
	t.Helper()
	for _, c := range []string{"push_jobs", "push_subscriptions", "cardio_logs", "set_logs", "sessions", "activities", "users"} {
		if _, err := testApp.DB().NewQuery("DELETE FROM " + c).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	f := &fake{status: map[string]int{}}
	s := New(testApp)
	s.Send = f.send
	s.Now = func() time.Time { return now }
	// Die Testabos liegen bei push.example; die echte Liste prüft endpoint_test.go.
	s.KnownHost = func(string) bool { return true }
	return s, f
}

func save(t *testing.T, col string, data map[string]any) *core.Record {
	t.Helper()
	c, err := testApp.FindCollectionByNameOrId(col)
	if err != nil {
		t.Fatal(err)
	}
	r := core.NewRecord(c)
	for k, v := range data {
		r.Set(k, v)
	}
	if err := testApp.Save(r); err != nil {
		t.Fatalf("%s: %v", col, err)
	}
	return r
}

var userN int

func newUser(t *testing.T, notify any, devices ...string) *core.Record {
	t.Helper()
	userN++
	// Bestandskonto (vor LegacyBefore), wie das Testkonto der E2E-Tests; neue Konten über newAccount.
	data := map[string]any{"email": fmt.Sprintf("u%d@example.com", userN), "password": "geheim-12345", "passwordConfirm": "geheim-12345"}
	if notify != nil {
		data["notify"] = notify
	}
	u := save(t, "users", data)
	setCreated(t, u, "2026-11-01 08:00:00.000Z")
	for _, d := range devices {
		save(t, "push_subscriptions", map[string]any{"user": u.Id, "endpoint": "https://push.example/" + d, "p256dh": "p", "auth": "a", "origin": "https://training.example"})
	}
	return u
}

// setCreated setzt users.created (Autodate: Record.Set ist dort wirkungslos, SetRaw beim Update bleibt).
func setCreated(t *testing.T, u *core.Record, at string) {
	t.Helper()
	dt, err := types.ParseDateTime(at)
	if err != nil {
		t.Fatal(err)
	}
	u.SetRaw("created", dt)
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
}

func openJobs(t *testing.T, userID string) []*core.Record {
	t.Helper()
	list, err := testApp.FindRecordsByFilter("push_jobs", "user = {:u} && sent = '' && cancelled = false", "ref", 0, 0, dbx.Params{"u": userID})
	if err != nil {
		t.Fatal(err)
	}
	return list
}

func TestParseSettings(t *testing.T) {
	d := ParseSettings(nil)
	if !d.Rest || !d.Reminder || !d.Upload || !d.Weekly || d.TZ != "Europe/Vienna" || len(d.Plan) != 3 {
		t.Fatalf("Standard falsch: %+v", d)
	}
	if !reflect.DeepEqual(d.Plan, []PlanDay{{Day: 1, Time: "16:00", Kind: "kraft"}, {Day: 3, Time: "08:00", Kind: "ausdauer", Optional: true}, {Day: 5, Time: "16:00", Kind: "kraft"}}) {
		t.Fatalf("Standardplan falsch: %+v", d.Plan)
	}
	s := ParseSettings([]byte(`{"rest":false,"tz":"Mars/Olympus","plan":[{"day":2,"time":"18:30","kind":"kraft"},{"day":9,"time":"18:00","kind":"kraft"},{"day":4,"time":"25:00","kind":"kraft"},{"day":6,"time":"09:00","kind":"yoga"}]}`))
	if s.Rest || !s.Weekly || s.TZ != "Europe/Vienna" || len(s.Plan) != 1 || s.Plan[0].Day != 2 {
		t.Fatalf("Eingaben falsch übernommen: %+v", s)
	}
	if e := ParseSettings([]byte(`{"plan":[]}`)); len(e.Plan) != 0 {
		t.Fatal("leerer Plan muss leer bleiben")
	}
	r := ParseSettings([]byte(`{"plan":[{"day":1,"time":"17:30","kind":"kraft","routine":"abc123","optional":false},{"day":3,"time":"08:00","kind":"ausdauer","routine":"def456","optional":true},{"day":5,"time":"16:00","kind":"kraft"}]}`))
	want := []PlanDay{{Day: 1, Time: "17:30", Kind: "kraft", Routine: "abc123"}, {Day: 3, Time: "08:00", Kind: "ausdauer", Routine: "def456", Optional: true}, {Day: 5, Time: "16:00", Kind: "kraft"}}
	if !reflect.DeepEqual(r.Plan, want) {
		t.Fatalf("Routine und Bonus nicht gelesen: %+v", r.Plan)
	}
	// Falscher Typ: wie bei jedem kaputten Wert gelten die kompletten Standardwerte (dokumentiertes Verhalten).
	if b := ParseSettings([]byte(`{"rest":false,"plan":[{"day":2,"time":"18:30","kind":"kraft","routine":5}]}`)); !b.Rest || len(b.Plan) != 3 || b.Plan[0].Day != 1 {
		t.Fatalf("routine als Zahl muss auf Standardwerte fallen: %+v", b)
	}
}

func TestPayload(t *testing.T) {
	var p map[string]any
	_ = json.Unmarshal(Payload(Message{Title: "Pause vorbei", Body: "Weiter", URL: "/einheit", Tag: "rest"}, "https://training.example/"), &p)
	n := p["notification"].(map[string]any)
	if p["web_push"].(float64) != 8030 || n["navigate"] != "https://training.example/einheit" || n["title"] != "Pause vorbei" || n["tag"] != "rest" {
		t.Fatalf("Payload falsch: %v", p)
	}
	if _, ok := p["app_badge"]; ok {
		t.Fatal("app_badge führt in Safari zu Abstürzen und darf nicht gesetzt sein")
	}
}

func TestVAPIDKeysAreStable(t *testing.T) {
	a, err := New(testApp).VAPIDKeys()
	if err != nil || a.Public == "" || a.Private == "" {
		t.Fatal(err)
	}
	b, _ := New(testApp).VAPIDKeys()
	if a != b {
		t.Fatal("zweite Instanz muss die gespeicherten Schlüssel verwenden")
	}
}

func TestScheduleReplacesAndCancels(t *testing.T) {
	now := time.Date(2026, 11, 30, 17, 0, 0, 0, vienna)
	s, _ := setup(t, now)
	u := newUser(t, nil, "a")
	msg := Message{Title: "Pause vorbei", URL: "/einheit"}
	s.Schedule(u.Id, "rest", "2026-11-30T16:00:00Z|rest", now.Add(time.Minute), msg)
	s.Schedule(u.Id, "rest", "2026-11-30T16:00:00Z|rest", now.Add(2*time.Minute), msg)
	s.Schedule(u.Id, "timer", "2026-11-30T16:00:00Z|timer|warm", now.Add(10*time.Minute), msg)
	s.Schedule(u.Id, "upload", "upload|2026-11-30T16:00:00Z", now.Add(12*time.Hour), msg)
	if n := len(openJobs(t, u.Id)); n != 3 {
		t.Fatalf("gleiche ref muss ersetzen: %d offene Jobs", n)
	}
	if err := s.Cancel(u.Id, "2026-11-30T16:00:00Z|", true); err != nil {
		t.Fatal(err)
	}
	open := openJobs(t, u.Id)
	if len(open) != 1 || open[0].GetString("kind") != "upload" {
		t.Fatalf("Präfix-Storno trifft nur Pause und Timer: %d", len(open))
	}
}

func TestRunDue(t *testing.T) {
	now := time.Date(2026, 11, 30, 17, 0, 0, 0, vienna)
	s, f := setup(t, now)
	u := newUser(t, nil, "a", "weg")
	f.status["https://push.example/weg"] = http.StatusGone
	s.Schedule(u.Id, "rest", "r1", now.Add(-5*time.Second), Message{Title: "Pause vorbei", URL: "/einheit"})
	s.Schedule(u.Id, "timer", "t1", now.Add(time.Minute), Message{Title: "Später", URL: "/einheit"})
	s.Schedule(u.Id, "rest", "alt", now.Add(-time.Hour), Message{Title: "Zu alt", URL: "/einheit"})
	if err := s.RunDue(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(f.titles(), ","); got != "Pause vorbei,Pause vorbei" {
		t.Fatalf("gesendet: %s", got)
	}
	if subs, _ := testApp.FindAllRecords("push_subscriptions", dbx.HashExp{"user": u.Id}); len(subs) != 1 {
		t.Fatalf("abgelaufenes Abo (410) muss gelöscht sein, übrig: %d", len(subs))
	}
	old, _ := testApp.FindFirstRecordByFilter("push_jobs", "ref = 'alt'")
	if !old.GetBool("cancelled") || old.GetString("error") != "zu spät" {
		t.Fatal("veraltete Pausen-Meldung muss verworfen werden")
	}
	if len(openJobs(t, u.Id)) != 1 {
		t.Fatal("zukünftiger Job muss offen bleiben")
	}
}

func TestRestSwitchedOff(t *testing.T) {
	now := time.Date(2026, 11, 30, 17, 0, 0, 0, vienna)
	s, f := setup(t, now)
	u := newUser(t, map[string]any{"rest": false}, "a")
	s.Schedule(u.Id, "rest", "r1", now, Message{Title: "Pause vorbei", URL: "/einheit"})
	s.RunDue(context.Background())
	if len(f.out) != 0 {
		t.Fatal("abgeschaltete Pausen-Meldung darf nicht gesendet werden")
	}
}

func TestUploadHint(t *testing.T) {
	started := time.Date(2026, 11, 30, 16, 0, 0, 0, vienna)
	now := started.Add(12 * time.Hour)
	s, f := setup(t, now)
	u := newUser(t, nil, "a")
	other := started.Add(-48 * time.Hour)
	save(t, "sessions", map[string]any{"user": u.Id, "kind": "kraft", "started": started.UTC()})
	s.Schedule(u.Id, "upload", "upload|"+started.UTC().Format(time.RFC3339Nano), now, Message{Title: "Hochgeladen?", URL: "/"})
	s.Schedule(u.Id, "upload", "upload|"+other.UTC().Format("2006-01-02T15:04:05.000Z"), now, Message{Title: "Nicht hochgeladen", URL: "/"})
	s.RunDue(context.Background())
	if got := strings.Join(f.titles(), ","); got != "Nicht hochgeladen" {
		t.Fatalf("nur die fehlende Einheit meldet sich: %q", got)
	}
}

func TestReminders(t *testing.T) {
	mon16 := time.Date(2026, 11, 30, 16, 0, 0, 0, vienna)
	s, f := setup(t, mon16)
	newUser(t, nil, "a")
	busy := newUser(t, nil, "b")
	off := newUser(t, map[string]any{"reminder": false}, "c")
	newUser(t, nil) // ohne Gerät: wird übersprungen
	save(t, "sessions", map[string]any{"user": busy.Id, "kind": "kraft", "started": mon16.Add(-2 * time.Hour).UTC()})

	for i := 0; i < 2; i++ { // zweimal in derselben Minute: keine doppelte Erinnerung
		if err := s.RunScheduled(mon16); err != nil {
			t.Fatal(err)
		}
	}
	s.RunDue(context.Background())
	if got := strings.Join(f.titles(), ","); got != ReminderMessage("kraft", "", false, mon16).Title {
		t.Fatalf("Montag 16:00: %q", got)
	}
	if f.out[0].endpoint != "https://push.example/a" || f.out[0].payload["notification"].(map[string]any)["navigate"] != "https://training.example/" {
		t.Fatalf("falsches Ziel: %+v", f.out[0])
	}
	_ = off

	// Mit Routine: Titel nennt sie, wenn sie dem Nutzer gehört und nicht gelöscht ist.
	f.out = nil
	named := newUser(t, nil, "n")
	foreign := newUser(t, nil, "f")
	gone := newUser(t, nil, "g")
	tpl := func(owner *core.Record, name string, archived bool) string {
		r := save(t, "templates", map[string]any{"key": "r" + owner.Id + ".u." + owner.Id, "name": name, "kind": "kraft", "user": owner.Id, "format": 2, "archived": archived, "blocks": []map[string]any{{"id": "kraft", "items": []any{}}}})
		t.Cleanup(func() { testApp.Delete(r) })
		return r.Id
	}
	kraftB := tpl(named, "Kraft B", false)
	plan := func(routine string) map[string]any {
		return map[string]any{"plan": []map[string]any{{"day": 1, "time": "16:00", "kind": "kraft", "routine": routine, "optional": false}}}
	}
	named.Set("notify", plan(kraftB))
	foreign.Set("notify", plan(kraftB))
	gone.Set("notify", plan(tpl(gone, "Alt", true)))
	for _, u := range []*core.Record{named, foreign, gone} {
		if err := testApp.Save(u); err != nil {
			t.Fatal(err)
		}
	}
	s.RunScheduled(mon16)
	s.RunDue(context.Background())
	byEndpoint := map[string]string{}
	for _, o := range f.out {
		byEndpoint[o.endpoint] = o.payload["notification"].(map[string]any)["title"].(string)
	}
	if byEndpoint["https://push.example/n"] != "🏋️ Kraft B wartet" || byEndpoint["https://push.example/f"] != "🏋️ Kraft wartet" || byEndpoint["https://push.example/g"] != "🏋️ Kraft wartet" {
		t.Fatalf("Routinenname: %v", byEndpoint)
	}
	if m := ReminderMessage("ausdauer", "Rad locker", true, mon16); m.Title != "✨ Extra-Runde gefällig?" || !strings.HasPrefix(m.Body, "Rad locker zählt heute als Bonus") {
		t.Fatalf("Text richtet sich nach der Art: %+v", m)
	}
	// Ausdauertag, der zum Soll zählt: ohne Bonus-Fassung (A30)
	if m := ReminderMessage("ausdauer", "", false, mon16); m.Title != "🏃 Runde drehen? Ausdauer" || strings.Contains(m.Title+m.Body, "Bonus") {
		t.Fatalf("Ausdauertag im Soll: %+v", m)
	}
	// ohne `optional` gilt ein Ausdauertag wie im Client als Bonus, ein Krafttag nicht
	if p := ParseSettings([]byte(`{"plan":[{"day":3,"time":"08:00","kind":"ausdauer"},{"day":4,"time":"08:00","kind":"ausdauer","optional":false},{"day":1,"time":"16:00","kind":"kraft"}]}`)).Plan; !p[0].Optional || p[1].Optional || p[2].Optional {
		t.Fatalf("optional fehlt: %+v", p)
	}

	f.out = nil
	s.RunScheduled(mon16.Add(time.Minute))
	wed8 := time.Date(2026, 12, 2, 8, 0, 0, 0, vienna)
	s.Now = func() time.Time { return wed8 }
	s.RunScheduled(wed8)
	s.RunDue(context.Background())
	if got := strings.Join(f.titles(), ","); got != "✨ Extra-Runde gefällig?,✨ Extra-Runde gefällig?" {
		t.Fatalf("Mittwoch 08:00 an beide Nutzer ohne Einheit: %q", got)
	}
}

func TestCustomPlanAndTimezone(t *testing.T) {
	// Dienstag 18:30 in New York = Mittwoch 00:30 in Wien
	ny, _ := time.LoadLocation("America/New_York")
	tue := time.Date(2026, 12, 1, 18, 30, 0, 0, ny)
	s, f := setup(t, tue)
	newUser(t, map[string]any{"tz": "America/New_York", "plan": []map[string]any{{"day": 2, "time": "18:30", "kind": "kraft"}}}, "a")
	newUser(t, nil, "b") // Wiener Standardplan: nichts um 00:30
	s.RunScheduled(tue)
	s.RunDue(context.Background())
	if len(f.out) != 1 || f.out[0].endpoint != "https://push.example/a" {
		t.Fatalf("eigener Plan in eigener Zeitzone: %+v", f.out)
	}
}

func TestWeekly(t *testing.T) {
	sun19 := time.Date(2026, 11, 29, 19, 0, 0, 0, vienna)
	s, f := setup(t, sun19)
	u := newUser(t, nil, "a")
	u.Set("phase_log", []map[string]string{{"phase": "b", "from": "2026-11-23"}})
	testApp.Save(u)
	add := func(day int, kind string, shoulder int, zone2, warm float64) {
		st := time.Date(2026, 11, day, 17, 0, 0, 0, vienna)
		x := save(t, "sessions", map[string]any{"user": u.Id, "kind": kind, "started": st.UTC(), "shoulder": shoulder})
		if zone2 > 0 {
			save(t, "cardio_logs", map[string]any{"session": x.Id, "phase": "ausdauer", "minutes": zone2})
		}
		if warm > 0 {
			save(t, "cardio_logs", map[string]any{"session": x.Id, "phase": "aufwaermen", "minutes": warm})
		}
	}
	add(23, "kraft", 2, 20, 10)
	add(25, "ausdauer", 1, 45, 10)
	add(22, "kraft", 5, 28, 10) // Vorwoche
	s.RunScheduled(sun19)
	s.RunScheduled(sun19)
	s.RunDue(context.Background())
	if len(f.out) != 1 {
		t.Fatalf("genau ein Rückblick, gesendet: %d", len(f.out))
	}
	n := f.out[0].payload["notification"].(map[string]any)
	if n["title"] != "📊 Starke Woche, KW 48" || n["body"] != "Kraft 1/2 · Ausdauer 85/60\u00a0min · Schulter Ø 1,5. Da geht nächste Woche noch was. Tippen, um KW 49 zu planen." || !strings.HasSuffix(n["navigate"].(string), "/plan/woche") {
		t.Fatalf("Rückblick: %v / %v", n["title"], n["body"])
	}

	// Mit goal_log gilt dessen Soll; ein Eintrag ab der Folgewoche zählt noch nicht.
	u.Set("goal_log", []map[string]any{{"from": "2000-01-03", "kraft": 2, "zone2": 56}, {"from": "2026-11-23", "kraft": 3, "zone2": 50}, {"from": "2026-11-30", "kraft": 0, "zone2": 0}})
	testApp.Save(u)
	w, err := s.SummarizeWeek(u, sun19)
	if err != nil {
		t.Fatal(err)
	}
	if got := WeeklyMessage(w).Body; got != "Kraft 1/3 · Ausdauer 85/50\u00a0min · Schulter Ø 1,5. Da geht nächste Woche noch was." {
		t.Fatalf("Soll aus goal_log: %s", got)
	}
	u.Set("goal_log", []map[string]any{{"from": "2026-11-23", "kraft": 0, "zone2": 0}})
	testApp.Save(u)
	w, _ = s.SummarizeWeek(u, sun19)
	if got := WeeklyMessage(w).Body; got != "Kraft 1 · Ausdauer 85\u00a0min · Schulter Ø 1,5. Schau dir die Details an." {
		t.Fatalf("ohne Soll: %s", got)
	}
}

// Gemeinsame Testfälle mit web/tests/unit/localNotify.test.js (testdata/weekly_activities.json): zählende Aktivitäten
// außerhalb des Studios gehen in die Ausdauer, der Text bleibt sonst gleich (P4-2).
func TestWeeklyActivitiesShared(t *testing.T) {
	raw, err := os.ReadFile("testdata/weekly_activities.json")
	if err != nil {
		t.Fatal(err)
	}
	var table struct {
		Who   [][]any `json:"who"`
		Weeks []struct {
			Name     string
			Goal     struct{ Kraft, Zone2 int }
			Sessions []struct {
				Day         int
				Kind        string
				Shoulder    int
				Zone2, Warm float64
			}
			Activities []struct {
				Day             int
				Type, Intensity string
				Minutes         int
			}
			Title, Body string
		} `json:"weeks"`
	}
	if err := json.Unmarshal(raw, &table); err != nil {
		t.Fatal(err)
	}
	if len(table.Who) < 18 || len(table.Weeks) < 4 {
		t.Fatalf("Tabelle unvollständig: %d/%d", len(table.Who), len(table.Weeks))
	}
	for _, c := range table.Who {
		if got := ActivityCountsForWho(c[0].(string), c[1].(string)); got != c[2].(bool) {
			t.Errorf("%v/%v zählt %v, erwartet %v", c[0], c[1], got, c[2])
		}
	}
	sun19 := time.Date(2026, 11, 29, 19, 0, 0, 0, vienna)
	monday := time.Date(2026, 11, 23, 17, 0, 0, 0, vienna)
	for _, c := range table.Weeks {
		s, _ := setup(t, sun19)
		u := newUser(t, nil)
		u.Set("goal_log", []map[string]any{{"from": "2026-11-23", "kraft": c.Goal.Kraft, "zone2": c.Goal.Zone2}})
		if err := testApp.Save(u); err != nil {
			t.Fatal(err)
		}
		for _, x := range c.Sessions {
			rec := save(t, "sessions", map[string]any{"user": u.Id, "kind": x.Kind, "started": monday.AddDate(0, 0, x.Day).UTC(), "shoulder": x.Shoulder})
			if x.Zone2 > 0 {
				save(t, "cardio_logs", map[string]any{"session": rec.Id, "phase": "ausdauer", "minutes": x.Zone2})
			}
			if x.Warm > 0 {
				save(t, "cardio_logs", map[string]any{"session": rec.Id, "phase": "aufwaermen", "minutes": x.Warm})
			}
		}
		for i, a := range c.Activities {
			save(t, "activities", map[string]any{"user": u.Id, "client_id": fmt.Sprintf("w%d", i), "started": monday.AddDate(0, 0, a.Day).UTC(), "duration_min": a.Minutes, "type": a.Type, "intensity": a.Intensity, "note": "Notiz-Probe"})
		}
		w, err := s.SummarizeWeek(u, sun19)
		if err != nil {
			t.Fatal(err)
		}
		m := WeeklyMessage(w)
		if m.Body != c.Body || m.Title != c.Title {
			t.Errorf("%s: %q / %q", c.Name, m.Title, m.Body)
		}
		if strings.Contains(m.Body, "Notiz-Probe") {
			t.Errorf("%s: Notiz im Text", c.Name)
		}
	}
}

// Eine Aktivität außerhalb hebt die Trainingserinnerung des Tages nicht auf (G: ein Spaziergang ersetzt keinen
// geplanten Krafttag), eine Einheit schon.
func TestActivityKeepsReminder(t *testing.T) {
	mon16 := time.Date(2026, 11, 30, 16, 0, 0, 0, vienna)
	s, f := setup(t, mon16)
	walker := newUser(t, nil, "w")
	save(t, "activities", map[string]any{"user": walker.Id, "client_id": "r1", "started": mon16.Add(-3 * time.Hour).UTC(), "duration_min": 60, "type": "rad", "intensity": "anstrengend"})
	if err := s.RunScheduled(mon16); err != nil {
		t.Fatal(err)
	}
	s.RunDue(context.Background())
	if got := strings.Join(f.titles(), ","); got != ReminderMessage("kraft", "", false, mon16).Title {
		t.Fatalf("Erinnerung trotz Aktivität erwartet: %q", got)
	}
}

func TestGoalAt(t *testing.T) {
	log := []byte(`[{"from":"2026-11-23","kraft":3,"zone2":50},{"from":"2000-01-03","kraft":2,"zone2":56},{"from":"kaputt","kraft":9,"zone2":9},{"from":"2026-11-02"}]`)
	mon := func(d int) time.Time { return time.Date(2026, 11, d, 0, 0, 0, 0, vienna) }
	for _, c := range []struct {
		day          int
		kraft, zone2 int
	}{{16, 2, 56}, {23, 3, 50}, {30, 3, 50}} {
		if k, z, ok := GoalAt(log, mon(c.day)); !ok || k != c.kraft || z != c.zone2 {
			t.Fatalf("Woche %d: %d/%d %v", c.day, k, z, ok)
		}
	}
	for _, raw := range []string{``, `null`, `[]`, `{}`, `[{"from":"2027-01-04","kraft":2,"zone2":40}]`} {
		if _, _, ok := GoalAt([]byte(raw), mon(30)); ok {
			t.Fatalf("%q darf kein Soll liefern", raw)
		}
	}
}

func TestCardioSollOwnCopy(t *testing.T) {
	s, _ := setup(t, time.Date(2026, 11, 29, 19, 0, 0, 0, vienna))
	me := newUser(t, nil)
	other := newUser(t, nil)
	phases := func(b float64) []map[string]any {
		return []map[string]any{{"key": "a", "sets": 2, "kraft_min": 22, "cardio_min": 28}, {"key": "b", "sets": 3, "kraft_min": 30, "cardio_min": b}}
	}
	foreign := save(t, "templates", map[string]any{"key": "gk.u." + other.Id, "name": "Fremd", "kind": "kraft", "sort": 0, "user": other.Id, "phases": phases(99), "blocks": []map[string]any{{"id": "kraft", "items": []any{}}}})
	t.Cleanup(func() { testApp.Delete(foreign) })
	if got := s.cardioSoll(me.Id, "b"); got != 60 {
		t.Fatalf("Kopie eines anderen Nutzers muss ignoriert werden: %d", got)
	}
	own := save(t, "templates", map[string]any{"key": "gk.u." + me.Id, "name": "Eigen", "kind": "kraft", "sort": 1, "user": me.Id, "phases": phases(30), "blocks": []map[string]any{
		{"id": "warm", "items": []any{map[string]any{"exercise": "warm", "seconds": 600}}},
		{"id": "kraft", "items": []any{}},
		{"id": "cardio", "items": []any{map[string]any{"exercise": "z2", "seconds": "phase.cardio_min*60"}}},
	}})
	t.Cleanup(func() { testApp.Delete(own) })
	if got := s.cardioSoll(me.Id, "b"); got != 80 {
		t.Fatalf("eigene Kopie hat Vorrang: %d", got)
	}
	if got := s.cardioSoll(me.Id, "x"); got != 76 {
		t.Fatalf("unbekannte Phase: erste Phase der Kopie: %d", got)
	}
}

func TestWeekHelpers(t *testing.T) {
	// Ende der Sommerzeit: Sonntag 25.10.2026 23:30 gehört noch zur Woche ab 19.10.
	if ws := WeekStart(time.Date(2026, 10, 25, 23, 30, 0, 0, vienna)); ws.Day() != 19 || ws.Hour() != 0 {
		t.Fatalf("Wochenstart: %v", ws)
	}
	log := []byte(`[{"phase":"b","from":"2026-11-23"}]`)
	if PhaseAt(log, time.Date(2026, 11, 16, 0, 0, 0, 0, vienna)) != "a" || PhaseAt(log, time.Date(2026, 11, 23, 0, 0, 0, 0, vienna)) != "b" || PhaseAt(nil, time.Now()) != "a" {
		t.Fatal("Phase pro Woche falsch")
	}
	for in, want := range map[float64]string{20: "20", 100: "100", 1.5: "1,5", 2.04: "2", 0: "0"} {
		if got := fmtNum(in, 1); got != want {
			t.Fatalf("fmtNum(%v) = %q, erwartet %q", in, got, want)
		}
	}
	if m := WeeklyMessage(Week{Number: 2}); !strings.Contains(m.Body, "keine Einheit") {
		t.Fatalf("leere Woche: %s", m.Body)
	}
}

// Trainingsprofil und Tipps (users.coach, users.tips) gehören nie in Mitteilungstexte: der Zeitplan liest sie nicht.
func TestScheduledIgnoresCoachAndTips(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "weigh.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		// progress (Erfolge EF-1: Pausen der Serie, später Meilensteine) gehört ebenso nie in Mitteilungen
		for _, word := range []string{`"coach"`, `"tips"`, "coach.", "tips.", `"progress"`, "progress."} {
			if strings.Contains(string(src), word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

// Puls-Importe (hr_imports, hr_keys) sind Gesundheitsdaten und gehören nie in Mitteilungen: Push liest sie nicht.
func TestPushIgnoresHrImports(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "weigh.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for _, word := range []string{"hr_imports", "hr_keys", "hr_series", "hr_avg", "hr_max", "hr_source"} {
			if strings.Contains(string(src), word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

// BMI-Automatik und „Was fällt schwer?“ (E6, coach.prefs.floor/impact) sind Gesundheitsdaten: Push liest weder
// Körperdaten (auch nicht body_more mit Start und Zwischenzielen, P4-4, und eigenen Messwerten, P4-3, und keine
// Fortschrittsfotos body_photos, P4-5) noch diese Vorlieben, und kein Text nennt den BMI.
func TestPushIgnoresBodyAndEase(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "weigh.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		lower := strings.ToLower(string(src))
		for _, word := range []string{"body_log", "body_more", "height_cm", "goal_kg", "zwischenziel", "messwert", "defs", `"profile"`, "floor", "impact", "bmi", "boden", "stoßbelastung", "body_photos", "photo", "foto"} {
			if strings.Contains(lower, word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

// Grund einer Pause (users.break_notes, „Krank“ ist eine Gesundheitsangabe; Datenschutz-Fassung 19) gehört nie in
// Mitteilungen: kein Go-Paket der Mitteilungen liest ihn, kein Text nennt „krank“.
func TestPushIgnoresBreakReason(t *testing.T) {
	files, err := filepath.Glob("*.go")
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range files {
		if strings.HasSuffix(f, "_test.go") {
			continue
		}
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		lower := strings.ToLower(string(src))
		for _, word := range []string{"break_notes", "krank", "urlaub"} {
			if strings.Contains(lower, word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

// Selbst eingetragener Puls (activities.avg_hr, Datenschutz-Fassung 17, L-E40) gehört nie in Mitteilungen: der
// Zeitplan liest bei Aktivitäten nur Art, Stufe und Dauer.
func TestPushIgnoresActivityPulse(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for _, word := range []string{"avg_hr", "hr_"} {
			if strings.Contains(string(src), word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

// Verschlüsselte Gesundheitsangaben (Freunde F-E2, users.crypt und enc_*) liest der Zeitplan nie: Der Server hat keinen
// Schlüssel, und Mitteilungen brauchen sie nicht (freunde-e2e.md 3). e2e_on darf er später lesen (Stufe 2, 10.2).
func TestPushIgnoresVault(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "weigh.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for _, word := range []string{"enc_", `"crypt"`, "crypt.", "vault"} {
			if strings.Contains(string(src), word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

// Abweichungen vom Plan (sessions.plan_trace) sind App-intern und gehören nie in Mitteilungen.
func TestPushIgnoresPlanTrace(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "weigh.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(src), "plan_trace") {
			t.Errorf("%s enthält plan_trace", f)
		}
	}
}

// Einwilligungen und Einladungen (Freunde-Paket) gehören nie in Mitteilungen: Push liest sie nicht.
func TestPushIgnoresConsentAndInvites(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "weigh.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for _, word := range []string{"consent_log", "invites", "inviters"} {
			if strings.Contains(string(src), word) {
				t.Errorf("%s enthält %s", f, word)
			}
		}
	}
}

// R6: Mitteilungen nennen die App „Valo“; der alte Name steht in keinem Text mehr.
func TestPushTextsUseAppName(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "texts.go", "catchup.go", "weigh.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for _, line := range strings.Split(string(src), "\n") {
			if i := strings.Index(line, "\""); i >= 0 && strings.Contains(line[i:], "Trainingslog") {
				t.Errorf("%s: alter Name in einem Text: %s", f, strings.TrimSpace(line))
			}
		}
	}
	if !strings.Contains(testText.Title, "Valo") {
		t.Error("Test-Mitteilung ohne den Namen Valo")
	}
}

// Freunde-Paket 5.5 (D22): Der Wochenrückblick neuer Konten (ab LegacyBefore) nennt keinen Schulterwert, damit die
// Aussage der Datenschutzseite stimmt; Bestandskonten behalten den Text (vom Nutzer festgelegt).
func TestWeeklyNoShoulderForNewAccounts(t *testing.T) {
	sun19 := time.Date(2026, 11, 29, 19, 0, 0, 0, vienna)
	monday := time.Date(2026, 11, 23, 17, 0, 0, 0, vienna)
	s, _ := setup(t, sun19)
	body := func(u *core.Record) string {
		t.Helper()
		u.Set("goal_log", []map[string]any{{"from": "2026-11-23", "kraft": 2, "zone2": 40}})
		if err := testApp.Save(u); err != nil {
			t.Fatal(err)
		}
		save(t, "sessions", map[string]any{"user": u.Id, "kind": "kraft", "started": monday.UTC(), "shoulder": 3})
		w, err := s.SummarizeWeek(u, sun19)
		if err != nil {
			t.Fatal(err)
		}
		return WeeklyMessage(w).Body
	}
	legacy := newUser(t, nil)
	if got := body(legacy); got != "Kraft 1/2 · Ausdauer 0/40\u00a0min · Schulter Ø 3. Jede Einheit zählt." {
		t.Fatalf("Bestandskonto: %s", got)
	}
	fresh := newUser(t, nil)
	setCreated(t, fresh, "2026-12-04 00:00:00.000Z")
	if LegacyAccount(fresh) {
		t.Fatal("Konto am Stichtag gilt als neu")
	}
	if got := body(fresh); got != "Kraft 1/2 · Ausdauer 0/40\u00a0min. Jede Einheit zählt." || strings.Contains(got, "Schulter") {
		t.Fatalf("neues Konto: %s", got)
	}
	// ohne lesbares created: Bestandskonto (Schutzregel wie isLegacyAccount in coach.js)
	c, _ := testApp.FindCollectionByNameOrId("users")
	if !LegacyAccount(core.NewRecord(c)) {
		t.Fatal("ohne created: Bestandskonto erwartet")
	}
	// Leere Woche: gleicher Text für beide
	if WeeklyMessage(Week{Number: 2, NoShoulder: true}).Body != WeeklyMessage(Week{Number: 2}).Body {
		t.Fatal("leere Woche unterscheidet sich")
	}
}

// Korrektur A8: Ein neues Konto ohne goal_log (Onboarding „Später“) hat kein Wochen-Soll; den Rückfall 2 Krafttage +
// Zone 2 der Phase bekommen nur Bestandskonten (wie goalAt in goal.js).
func TestWeeklyNoPhantomGoalForNewAccounts(t *testing.T) {
	sun19 := time.Date(2026, 12, 13, 19, 0, 0, 0, vienna)
	monday := time.Date(2026, 12, 7, 17, 0, 0, 0, vienna)
	s, _ := setup(t, sun19)
	fresh := newUser(t, nil)
	setCreated(t, fresh, "2026-12-05 10:00:00.000Z")
	save(t, "sessions", map[string]any{"user": fresh.Id, "kind": "kraft", "started": monday.UTC()})
	w, err := s.SummarizeWeek(fresh, sun19)
	if err != nil {
		t.Fatal(err)
	}
	if w.KraftSoll != 0 || w.Soll != 0 {
		t.Fatalf("neues Konto ohne goal_log: Soll %d/%d, erwartet 0/0", w.KraftSoll, w.Soll)
	}
	if got := WeeklyMessage(w).Body; got != "Kraft 1 · Ausdauer 0\u00a0min. Schau dir die Details an." {
		t.Fatalf("Text: %s", got)
	}
	legacy := newUser(t, nil)
	w, err = s.SummarizeWeek(legacy, sun19)
	if err != nil {
		t.Fatal(err)
	}
	if w.KraftSoll != 2 {
		t.Fatalf("Bestandskonto ohne goal_log: Kraft-Soll %d, erwartet 2 (Rückfall)", w.KraftSoll)
	}
}

// UX-Prüfung E2: „nicht angegeben“ (shoulder_none) zählt nicht in den Schulter-Schnitt; ist in der Woche kein Wert
// angegeben, nennt der Rückblick keinen Schulterwert (statt „Schulter Ø 0“).
func TestWeeklyShoulderSkipsNotGiven(t *testing.T) {
	sun19 := time.Date(2026, 11, 29, 19, 0, 0, 0, vienna)
	monday := time.Date(2026, 11, 23, 17, 0, 0, 0, vienna)
	s, _ := setup(t, sun19)
	week := func(u *core.Record, rows ...map[string]any) Week {
		t.Helper()
		u.Set("goal_log", []map[string]any{{"from": "2026-11-23", "kraft": 2, "zone2": 40}})
		if err := testApp.Save(u); err != nil {
			t.Fatal(err)
		}
		for i, r := range rows {
			r["user"], r["kind"], r["started"] = u.Id, "kraft", monday.AddDate(0, 0, i).UTC()
			save(t, "sessions", r)
		}
		w, err := s.SummarizeWeek(u, sun19)
		if err != nil {
			t.Fatal(err)
		}
		return w
	}
	mixed := week(newUser(t, nil), map[string]any{"shoulder": 4}, map[string]any{"shoulder": 0, "shoulder_none": true})
	if mixed.Shoulder != 4 || mixed.NoShoulder {
		t.Fatalf("Schnitt nur über angegebene Werte erwartet: %+v", mixed)
	}
	none := week(newUser(t, nil), map[string]any{"shoulder": 0, "shoulder_none": true})
	if !none.NoShoulder || strings.Contains(WeeklyMessage(none).Body, "Schulter") {
		t.Fatalf("ohne Angabe kein Schulterwert im Text: %+v / %s", none, WeeklyMessage(none).Body)
	}
}

// L-N04: Vorlauf 30 min kommt um 15:30 mit Uhrzeit im Text, nicht noch einmal um 16:00; ohne Vorlauf wie bisher.
func TestReminderLead(t *testing.T) {
	mon1530 := time.Date(2026, 11, 30, 15, 30, 0, 0, vienna)
	s, f := setup(t, mon1530)
	early := newUser(t, nil, "e")
	early.Set("remind_lead", 30)
	if err := testApp.Save(early); err != nil {
		t.Fatal(err)
	}
	newUser(t, nil, "z")
	odd := newUser(t, nil, "o")
	odd.Set("remind_lead", 45) // unbekannter Wert gilt als 0
	if err := testApp.Save(odd); err != nil {
		t.Fatal(err)
	}
	if err := s.RunScheduled(mon1530); err != nil {
		t.Fatal(err)
	}
	s.RunDue(context.Background())
	if len(f.out) != 1 || f.out[0].endpoint != "https://push.example/e" {
		t.Fatalf("15:30 nur mit Vorlauf: %+v", f.out)
	}
	body := f.out[0].payload["notification"].(map[string]any)["body"].(string)
	if !strings.HasPrefix(body, "Heute um 16:00. ") {
		t.Fatalf("Uhrzeit fehlt: %q", body)
	}
	f.out = nil
	mon16 := mon1530.Add(30 * time.Minute)
	s.Now = func() time.Time { return mon16 }
	s.RunScheduled(mon16)
	s.RunDue(context.Background())
	got := []string{}
	for _, o := range f.out {
		got = append(got, o.endpoint)
		if strings.HasPrefix(o.payload["notification"].(map[string]any)["body"].(string), "Heute um") {
			t.Fatalf("ohne Vorlauf keine Uhrzeit: %+v", o)
		}
	}
	sort.Strings(got)
	if strings.Join(got, ",") != "https://push.example/o,https://push.example/z" {
		t.Fatalf("16:00 nur ohne Vorlauf: %v", got)
	}
}

// L-G02: Läuft eine Einheit (live_sessions, höchstens 3 h alt), keine Erinnerung; eine 4 h alte zählt nicht.
// Gelesen werden nur sid, ended und updated.
func TestReminderSkipsLiveSession(t *testing.T) {
	mon16 := time.Date(2026, 11, 30, 16, 0, 0, 0, vienna)
	s, f := setup(t, mon16)
	if _, err := testApp.DB().NewQuery("DELETE FROM live_sessions").Execute(); err != nil {
		t.Fatal(err)
	}
	live := func(u *core.Record, sid string, ended []string, updated time.Time) {
		r := save(t, "live_sessions", map[string]any{"user": u.Id, "sid": sid, "rev": 1, "ended": ended, "state": map[string]any{"x": 1}})
		if _, err := testApp.DB().NewQuery("UPDATE live_sessions SET updated = {:u} WHERE id = {:id}").
			Bind(dbx.Params{"u": updated.UTC().Format("2006-01-02 15:04:05.000Z"), "id": r.Id}).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	fresh := newUser(t, nil, "fresh")
	old := newUser(t, nil, "old")
	done := newUser(t, nil, "done")
	live(fresh, "s1", []string{}, mon16.Add(-20*time.Minute))
	live(old, "s2", []string{}, mon16.Add(-4*time.Hour))
	live(done, "s3", []string{"s3"}, mon16.Add(-10*time.Minute))
	if err := s.RunScheduled(mon16); err != nil {
		t.Fatal(err)
	}
	s.RunDue(context.Background())
	got := []string{}
	for _, o := range f.out {
		got = append(got, o.endpoint)
	}
	sort.Strings(got)
	if strings.Join(got, ",") != "https://push.example/done,https://push.example/old" {
		t.Fatalf("laufende Einheit ohne Erinnerung: %v", got)
	}
	if !s.liveRunning(fresh.Id, mon16) || s.liveRunning(old.Id, mon16) || s.liveRunning(done.Id, mon16) {
		t.Fatal("liveRunning")
	}
}

// Gemeinsame Testfälle mit web/tests/unit/brisk.test.js (testdata/weekly_brisk.json): zügige Ausdauer zählt doppelt
// (Konzept docs/konzepte/ausdauer-anstrengend.md).
func TestBriskShared(t *testing.T) {
	raw, err := os.ReadFile("testdata/weekly_brisk.json")
	if err != nil {
		t.Fatal(err)
	}
	var table struct {
		Cardio []struct {
			Name, Device, Role, Phase string
			SpeedKmh                  float64 `json:"speed_kmh"`
			InclinePct                float64 `json:"incline_pct"`
			Watts, Spm                float64
			Brisk                     bool
		} `json:"cardio"`
		Activities [][]any `json:"activities"`
	}
	if err := json.Unmarshal(raw, &table); err != nil {
		t.Fatal(err)
	}
	if len(table.Cardio) < 30 || len(table.Activities) < 20 {
		t.Fatalf("Tabelle unvollständig: %d/%d", len(table.Cardio), len(table.Activities))
	}
	for _, c := range table.Cardio {
		if got := BriskCardio(c.Device, c.Role, c.Phase, c.SpeedKmh, c.InclinePct, c.Watts, c.Spm); got != c.Brisk {
			t.Errorf("%s: %v, erwartet %v", c.Name, got, c.Brisk)
		}
	}
	for _, a := range table.Activities {
		if got := ActivityBrisk(a[0].(string), a[1].(string)); got != a[2].(bool) {
			t.Errorf("%s/%s: %v", a[0], a[1], got)
		}
	}
}

// Wochenrückblick: ein zügiger Teil zählt doppelt, Aufwärmen mit gleichem Tempo nicht.
func TestWeeklyBriskCardio(t *testing.T) {
	sun19 := time.Date(2026, 11, 29, 19, 0, 0, 0, vienna)
	s, _ := setup(t, sun19)
	u := newUser(t, nil)
	u.Set("goal_log", []map[string]any{{"from": "2026-11-23", "kraft": 2, "zone2": 60}})
	testApp.Save(u)
	x := save(t, "sessions", map[string]any{"user": u.Id, "kind": "kraft", "started": time.Date(2026, 11, 24, 17, 0, 0, 0, vienna).UTC(), "shoulder": 1})
	save(t, "cardio_logs", map[string]any{"session": x.Id, "phase": "ausdauer", "role": "main", "device": "laufband_laufen", "minutes": 15, "speed_kmh": 9})
	save(t, "cardio_logs", map[string]any{"session": x.Id, "phase": "aufwaermen", "role": "warm", "device": "laufband_laufen", "minutes": 10, "speed_kmh": 9})
	save(t, "cardio_logs", map[string]any{"session": x.Id, "phase": "ausdauer", "role": "main", "device": "rad", "minutes": 20, "watts": 60})
	w, err := s.SummarizeWeek(u, sun19)
	if err != nil {
		t.Fatal(err)
	}
	if w.Zone2 != 60 {
		t.Fatalf("Ausdauer gezählt: %v, erwartet 15×2 + 10 + 20 = 60", w.Zone2)
	}
}

// L-W04: Die Erinnerung ans Wiegen kommt an den gewählten Tagen zur Uhrzeit, einmal je Tag, ohne Zahl im Text;
// aus, an anderen Tagen und mit ungültigen Werten nicht bzw. mit der Vorgabe.
func TestWeighReminder(t *testing.T) {
	mon7 := time.Date(2026, 11, 30, 7, 0, 0, 0, vienna)
	s, f := setup(t, mon7)
	on := newUser(t, nil, "w")
	on.Set("weigh_remind", map[string]any{"on": true, "days": []int{1, 4}, "time": "07:00"})
	off := newUser(t, nil, "x")
	off.Set("weigh_remind", map[string]any{"on": false, "days": []int{1}, "time": "07:00"})
	other := newUser(t, nil, "y")
	other.Set("weigh_remind", map[string]any{"on": true, "days": []int{2}, "time": "07:00"})
	for _, u := range []*core.Record{on, off, other} {
		if err := testApp.Save(u); err != nil {
			t.Fatal(err)
		}
	}
	newUser(t, nil, "n") // ohne Feld: aus
	for i := 0; i < 2; i++ {
		if err := s.RunScheduled(mon7); err != nil {
			t.Fatal(err)
		}
	}
	s.RunDue(context.Background())
	if len(f.out) != 1 || f.out[0].endpoint != "https://push.example/w" {
		t.Fatalf("nur das eingeschaltete Konto am Montag, einmal: %+v", f.out)
	}
	n := f.out[0].payload["notification"].(map[string]any)
	if n["title"] != "⚖️ Kurz auf die Waage?" || n["body"] != "Eintragen dauert ein paar Sekunden." || strings.ContainsAny(n["body"].(string), "0123456789") {
		t.Fatalf("Text: %+v", n)
	}
	if u, _ := n["navigate"].(string); !strings.HasSuffix(u, "/koerper?wiegen") {
		t.Fatalf("URL: %+v", f.out[0].payload)
	}
}

func TestParseWeigh(t *testing.T) {
	for raw, want := range map[string]string{
		``:            "false [1 3 5] 07:00",
		`{"on":true}`: "true [1 3 5] 07:00",
		`{"on":"ja","days":[0,6,6,7,"1",1.5],"time":"7:00"}`: "false [0 6] 07:00",
		`{"on":true,"days":[],"time":"21:30"}`:               "true [] 21:30",
		`[1,2]`:                                              "false [1 3 5] 07:00",
	} {
		w := ParseWeigh([]byte(raw))
		if got := fmt.Sprint(w.On, " ", w.Days, " ", w.Time); got != want {
			t.Errorf("%s: %s, erwartet %s", raw, got, want)
		}
	}
}
