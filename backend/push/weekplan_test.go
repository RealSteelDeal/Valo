package push

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Wochenplanung neu (20. 12. 2026): Pausen auf den Tag genau, Abzüge vom Soll, Vorplanen, „Woche planen“,
// „Pause endet morgen“. Gleiche Regeln wie web/tests/unit/wochenplan.test.js und progressField.test.js.

func TestPausedDayBreaksAndLegacy(t *testing.T) {
	raw := []byte(`{"v":1,"pauses":[{"from":"2026-11-30","to":"2026-12-06","at":"a"}],"breaks":[{"from":"2026-12-10","to":"2026-12-12","at":"b","off":{"2026-12-07":{"kraft":1,"zone2":30},"2026-12-08":{"kraft":5},"x":1}},{"from":"bad","to":"2026-12-12"}]}`)
	for k, want := range map[string]bool{"2026-12-02": true, "2026-12-09": false, "2026-12-10": true, "2026-12-12": true, "2026-12-13": false} {
		if PausedDay(raw, k) != want {
			t.Errorf("PausedDay %s: %v erwartet", k, want)
		}
	}
	if !PausedWeek(raw, "2026-11-30") || PausedWeek(raw, "2026-12-07") {
		t.Fatal("PausedWeek: nur ganze Wochen")
	}
	if k, z := BreakOff(raw, "2026-12-07"); k != 1 || z != 30 {
		t.Fatalf("BreakOff: %d %d", k, z)
	}
	if k, z := BreakOff(raw, "2026-12-08"); k != 0 || z != 0 {
		t.Fatal("Abzug nur je Montag gelesen, aber nie über die Woche verteilt")
	}
	// Abzüge: bleibt Soll übrig, keine Pause-Woche; ist alles abgezogen, im Rückblick wie pausiert
	w := Week{KraftSoll: 2, Soll: 60}
	applyPause(raw, &w, "2026-12-07")
	if w.Paused || w.KraftSoll != 1 || w.Soll != 30 {
		t.Fatalf("teilweise: %+v", w)
	}
	w = Week{KraftSoll: 1, Soll: 30}
	applyPause(raw, &w, "2026-12-07")
	if !w.Paused || w.KraftSoll != 0 || w.Soll != 0 {
		t.Fatalf("kein Soll übrig: %+v", w)
	}
	w = Week{}
	applyPause(raw, &w, "2026-12-14")
	if w.Paused {
		t.Fatal("ohne Pause und ohne Soll keine Pause-Woche")
	}
	if PausedDay([]byte(`{"breaks":"x"}`), "2026-12-10") || PausedDay(nil, "2026-12-10") {
		t.Fatal("ungültig zählt nicht")
	}
	if !PauseEndsToday(raw, time.Date(2026, 12, 12, 18, 0, 0, 0, vienna)) || PauseEndsToday(raw, time.Date(2026, 12, 11, 18, 0, 0, 0, vienna)) {
		t.Fatal("PauseEndsToday")
	}
}

func TestPlanAhead(t *testing.T) {
	s := ParseSettings([]byte(`{"plan":[{"day":1,"time":"17:00","kind":"kraft","ahead":[{"week":"2026-12-21","day":2},{"week":"2026-12-28","skip":true},{"week":"2027-01-04","budget":30},{"week":"x","day":3},{"week":"2027-01-11","day":9}]},{"day":4,"time":"17:00","kind":"kraft","ahead":"kaputt","once":{"week":"2026-12-21","day":5}}]}`))
	if len(s.Plan) != 2 || len(s.Plan[0].Ahead) != 2 {
		t.Fatalf("ahead: %+v", s.Plan)
	}
	mon := s.Plan[0]
	if d, ok := mon.DayIn(time.Date(2026, 12, 23, 9, 0, 0, 0, vienna)); !ok || d != 2 {
		t.Fatalf("verschoben auf Di: %d %v", d, ok)
	}
	if _, ok := mon.DayIn(time.Date(2026, 12, 29, 9, 0, 0, 0, vienna)); ok {
		t.Fatal("ausgelassen")
	}
	if d, ok := mon.DayIn(time.Date(2027, 1, 5, 9, 0, 0, 0, vienna)); !ok || d != 1 {
		t.Fatal("nur Zeitbudget: Tag bleibt")
	}
	if d, _ := s.Plan[1].DayIn(time.Date(2026, 12, 22, 9, 0, 0, 0, vienna)); d != 5 {
		t.Fatal("once gilt, kaputtes ahead stört nicht")
	}
	// `once` gilt vor `ahead`
	both := PlanDay{Day: 1, Once: &Once{Week: "2026-12-21", Day: 3}, Ahead: []Once{{Week: "2026-12-21", Day: 2}}}
	if d, _ := both.DayIn(time.Date(2026, 12, 21, 9, 0, 0, 0, vienna)); d != 3 {
		t.Fatal("once vor ahead")
	}
}

func TestParsePlanRemind(t *testing.T) {
	if r := ParsePlanRemind(nil); r != PlanRemindDefault || !r.On || r.Mode != "review" || r.Time != "19:00" {
		t.Fatalf("Vorgabe: %+v", r)
	}
	r := ParsePlanRemind([]byte(`{"on":false,"mode":"day","day":6,"time":"09:30","done":"2026-12-21"}`))
	if r.On || r.Mode != "day" || r.Day != 6 || r.Time != "09:30" || r.Done != "2026-12-21" {
		t.Fatalf("gelesen: %+v", r)
	}
	if r := ParsePlanRemind([]byte(`{"mode":"x","day":3,"time":"25:00","done":5}`)); r.Mode != "review" || r.Day != 0 || r.Time != "19:00" || r.Done != "" || !r.On {
		t.Fatalf("ungültig: %+v", r)
	}
	if PlanWeek(time.Date(2026, 12, 21, 8, 0, 0, 0, vienna)).Format("2006-01-02") != "2026-12-21" || PlanWeek(time.Date(2026, 12, 20, 19, 0, 0, 0, vienna)).Format("2006-01-02") != "2026-12-21" || PlanWeek(time.Date(2026, 12, 19, 9, 0, 0, 0, vienna)).Format("2006-01-02") != "2026-12-21" {
		t.Fatal("PlanWeek")
	}
}

func TestPlanTexts(t *testing.T) {
	plan := []PlanDay{{Day: 1, Time: "17:00", Kind: "kraft"}, {Day: 3, Time: "17:00", Kind: "ausdauer"}, {Day: 6, Time: "10:00", Kind: "ausdauer", Optional: true}, {Day: 5, Time: "17:00", Kind: "kraft"}}
	monday := time.Date(2026, 12, 21, 0, 0, 0, 0, vienna)
	days, n := PlanDays(plan, monday, []byte(`{"breaks":[{"from":"2026-12-25","to":"2026-12-25","at":"a"}]}`))
	if days != "Mo Kraft · Mi Ausdauer · Sa Bonus" || n != 3 {
		t.Fatalf("PlanDays: %q %d", days, n)
	}
	// Ausblick im Wochenrückblick, nach Art gebündelt (gleiche Fälle in wochenplan.test.js)
	if got := WeekAhead(append(plan, PlanDay{Day: 1, Time: "19:00", Kind: "kraft"}), monday, nil); got != "Mo und Fr Kraft, Mi Ausdauer, Sa Bonus" {
		t.Fatalf("WeekAhead: %q", got)
	}
	if got := WeekAhead([]PlanDay{{Day: 1, Kind: "kraft"}, {Day: 3, Kind: "kraft"}, {Day: 5, Kind: "kraft"}}, monday, nil); got != "Mo, Mi und Fr Kraft" {
		t.Fatalf("WeekAhead drei Tage: %q", got)
	}
	if got := WeekAhead(plan, monday, []byte(`{"breaks":[{"from":"2026-12-21","to":"2026-12-27","at":"a"}]}`)); got != "" {
		t.Fatalf("WeekAhead in der Pause: %q", got)
	}
	seen := map[string]bool{}
	for i := 0; i < 3; i++ {
		m := PlanMessage(days, n, monday, time.Date(2026, 12, 20+i, 19, 0, 0, 0, vienna))
		seen[m.Title] = true
		if m.URL != "/plan/woche" || strings.Contains(m.Title+m.Body, "{") || !strings.HasPrefix(m.Title, "🗓️ ") {
			t.Fatalf("PlanMessage: %+v", m)
		}
	}
	if len(seen) != len(planTexts) {
		t.Fatal("alle Varianten")
	}
	if m := PlanMessage("Mo Kraft", 1, monday, time.Date(2026, 12, 21, 9, 0, 0, 0, vienna)); m.Title == "🗓️ Neue Woche, KW 52" && !strings.HasPrefix(m.Body, "1 Termin steht bereit.") {
		t.Fatal("Einzahl")
	}
	w := WithPlanAppend(WeeklyMessage(Week{Number: 51, Sessions: 2, Kraft: 2, KraftSoll: 2, NoShoulder: true}), monday)
	if !strings.HasSuffix(w.Body, ". Tippen, um KW 52 zu planen.") || w.URL != "/plan/woche" || !strings.HasPrefix(w.Title, "📊") {
		t.Fatalf("Anhang: %+v", w)
	}
	if m := WeeklyMessage(Week{Number: 52, Paused: true}); m.Title != "📊 Pause-Woche, KW 52" || !strings.Contains(m.Body, "Serie bleibt") {
		t.Fatalf("Pause-Woche: %+v", m)
	}
	if m := PauseEndMessage("kraft", "", "07:30"); m.Title != "🏋️ Morgen geht’s weiter" || m.Body != "Kraft um 07:30. Die Pause ist vorbei, dein Plan läuft wieder." || m.URL != "/" {
		t.Fatalf("Pause endet: %+v", m)
	}
	if m := PauseEndMessage("ausdauer", "Lauf", "17:00"); !strings.HasPrefix(m.Title, "🏃 ") || !strings.HasPrefix(m.Body, "Lauf um 17:00.") {
		t.Fatalf("Pause endet Ausdauer: %+v", m)
	}
}

// Server: Soll ohne Pausiertes, Rückblick mit Anhang bzw. Pause-Woche, eigener Tag, Pause endet morgen.
func TestWeekPlanScheduled(t *testing.T) {
	sun19 := time.Date(2026, 12, 20, 19, 0, 0, 0, vienna)
	s, f := setup(t, sun19)
	plan := map[string]any{"weekly": true, "plan": []map[string]any{{"day": 1, "time": "17:00", "kind": "kraft", "optional": false}, {"day": 4, "time": "17:00", "kind": "kraft", "optional": false}}}
	newUser(t, plan, "review")
	done := newUser(t, plan, "done")
	done.Set("plan_remind", map[string]any{"on": true, "mode": "review", "day": 0, "time": "19:00", "done": "2026-12-21"})
	off := newUser(t, plan, "off")
	off.Set("plan_remind", map[string]any{"on": false})
	paused := newUser(t, plan, "paused")
	paused.Set("progress", map[string]any{"v": 1, "breaks": []map[string]any{{"from": "2026-12-14", "to": "2026-12-27", "at": "2026-12-10T08:00:00Z"}}})
	part := newUser(t, plan, "part")
	part.Set("goal_log", []map[string]any{{"from": "2026-11-30", "kraft": 2, "zone2": 150}})
	part.Set("progress", map[string]any{"v": 1, "breaks": []map[string]any{{"from": "2026-12-17", "to": "2026-12-17", "at": "2026-12-10T08:00:00Z", "off": map[string]any{"2026-12-14": map[string]any{"kraft": 1, "zone2": 0}}}}})
	weeklyOff := newUser(t, map[string]any{"weekly": false, "plan": plan["plan"]}, "weeklyoff")
	for _, u := range []*core.Record{done, off, paused, part} {
		if err := testApp.Save(u); err != nil {
			t.Fatal(err)
		}
	}
	if w, err := s.SummarizeWeek(part, sun19); err != nil || w.KraftSoll != 1 || w.Soll != 150 || w.Paused {
		t.Fatalf("Soll mit Abzug: %+v %v", w, err)
	}
	if w, _ := s.SummarizeWeek(paused, sun19); !w.Paused || w.KraftSoll != 0 || w.Soll != 0 {
		t.Fatalf("Pause-Woche: %+v", w)
	}
	if err := s.RunScheduled(sun19); err != nil {
		t.Fatal(err)
	}
	s.RunDue(context.Background())
	got := map[string]map[string]any{}
	for _, o := range f.out {
		got[strings.TrimPrefix(o.endpoint, "https://push.example/")] = o.payload["notification"].(map[string]any)
	}
	body := func(k string) string { return got[k]["body"].(string) }
	if !strings.HasSuffix(body("review"), " Tippen, um KW 52 zu planen.") || !strings.HasSuffix(body("part"), " Tippen, um KW 52 zu planen.") {
		t.Fatalf("Anhang fehlt: %v", got)
	}
	for _, k := range []string{"done", "off", "paused"} {
		if strings.Contains(body(k), "planen") {
			t.Errorf("%s ohne Anhang erwartet: %s", k, body(k))
		}
	}
	for _, k := range []string{"review", "done", "off", "part"} {
		if !strings.Contains(body(k), ". Nächste Woche: Mo und Do Kraft.") {
			t.Errorf("%s ohne Ausblick: %s", k, body(k))
		}
	}
	if strings.Contains(body("paused"), "Nächste Woche") {
		t.Errorf("Pause-Woche mit Ausblick: %s", body("paused"))
	}
	if got["paused"]["title"] != "📊 Pause-Woche, KW 51" {
		t.Fatalf("Pause-Woche: %v", got["paused"])
	}
	if !strings.HasPrefix(got["weeklyoff"]["title"].(string), "🗓️ ") {
		t.Fatalf("ohne Rückblick eigene Mitteilung: %v", got["weeklyoff"])
	}
	_ = weeklyOff
}

func TestPlanRemindDayAndPauseEnd(t *testing.T) {
	sat9 := time.Date(2026, 12, 19, 9, 0, 0, 0, vienna)
	s, f := setup(t, sat9)
	plan := map[string]any{"plan": []map[string]any{{"day": 1, "time": "17:00", "kind": "kraft", "optional": false}, {"day": 0, "time": "10:00", "kind": "ausdauer", "optional": false}}}
	day := newUser(t, plan, "day")
	day.Set("plan_remind", map[string]any{"on": true, "mode": "day", "day": 6, "time": "09:00"})
	review := newUser(t, plan, "review")
	ending := newUser(t, plan, "ending")
	ending.Set("progress", map[string]any{"v": 1, "breaks": []map[string]any{{"from": "2026-12-14", "to": "2026-12-19", "at": "2026-12-10T08:00:00Z"}}})
	// endet am Sa, aber am So kein Pflicht-Termin: nichts anzukündigen
	quiet := newUser(t, map[string]any{"plan": []map[string]any{{"day": 1, "time": "17:00", "kind": "kraft", "optional": false}}}, "quiet")
	quiet.Set("progress", map[string]any{"v": 1, "breaks": []map[string]any{{"from": "2026-12-14", "to": "2026-12-19", "at": "2026-12-10T08:00:00Z"}}})
	for _, u := range []*core.Record{day, ending, quiet} {
		if err := testApp.Save(u); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.RunScheduled(sat9); err != nil {
		t.Fatal(err)
	}
	if err := s.RunScheduled(sat9); err != nil { // zweiter Lauf: höchstens einmal je Woche
		t.Fatal(err)
	}
	sat18 := time.Date(2026, 12, 19, 18, 0, 0, 0, vienna)
	s.Now = func() time.Time { return sat18 }
	if err := s.RunScheduled(sat18); err != nil {
		t.Fatal(err)
	}
	s.RunDue(context.Background())
	var titles []string
	for _, o := range f.out {
		titles = append(titles, strings.TrimPrefix(o.endpoint, "https://push.example/")+": "+o.payload["notification"].(map[string]any)["title"].(string))
	}
	joined := strings.Join(titles, "\n")
	if strings.Count(joined, "day: 🗓️") != 1 || strings.Contains(joined, "review: ") || strings.Contains(joined, "quiet: ") || !strings.Contains(joined, "ending: 🏃 Morgen geht’s weiter") {
		t.Fatalf("Mitteilungen: %s", joined)
	}
	_ = review
}

// Uhrzeit nur für eine Woche (`ahead[].time`, 1. 1. 2027; planOn in schedule.js): Termin und Erinnerung nehmen sie, ein
// falscher Typ macht nur diese Änderung ungültig.
func TestPlanAheadTime(t *testing.T) {
	s := ParseSettings([]byte(`{"plan":[{"day":1,"time":"16:00","kind":"kraft","ahead":[{"week":"2027-01-04","time":"17:45"},{"week":"2027-01-11","day":2,"time":"18:00"},{"week":"2027-01-18","time":5},{"week":"2027-01-25","skip":true,"time":"18:00"},{"week":"2027-02-01","time":"25:00"}]}]}`))
	if len(s.Plan) != 1 || len(s.Plan[0].Ahead) != 3 {
		t.Fatalf("ahead: %+v", s.Plan)
	}
	p := s.Plan[0]
	for _, c := range []struct {
		date string
		ok   bool
		time string
	}{
		{"2027-01-04", true, "17:45"}, {"2027-01-05", false, ""}, {"2027-01-11", false, ""}, {"2027-01-12", true, "18:00"},
		{"2027-01-18", true, "16:00"}, {"2027-01-25", false, ""}, {"2027-02-01", true, "16:00"}, {"2027-02-08", true, "16:00"},
	} {
		d, _ := time.ParseInLocation("2006-01-02", c.date, vienna)
		got, ok := p.TermOn(d)
		if ok != c.ok || (ok && got.Time != c.time) {
			t.Errorf("%s: %v %q, erwartet %v %q", c.date, ok, got.Time, c.ok, c.time)
		}
	}
	if p.Time != "16:00" {
		t.Error("der Plan selbst bleibt")
	}
	monday, _ := time.ParseInLocation("2006-01-02", "2027-01-04", vienna)
	if w := weekPlan(s.Plan, monday); len(w[0]) != 1 || w[0][0].Time != "17:45" {
		t.Errorf("weekPlan: %+v", w)
	}
	if f, ok := firstDue(s.Plan, monday); !ok || f.Time != "17:45" {
		t.Errorf("firstDue: %+v", f)
	}
}
