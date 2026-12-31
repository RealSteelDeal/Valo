package push

import (
	"context"
	"strings"
	"testing"
	"time"
)

// Woche umplanen (8. 12. 2026): `once` verschiebt einen Eintrag nur in einer Woche bzw. lässt ihn aus; ein falscher
// Typ macht nur diese Änderung ungültig, nie den Plan (wie `onceFor` in schedule.js).
func TestPlanOnce(t *testing.T) {
	s := ParseSettings([]byte(`{"tz":"Europe/Vienna","plan":[
		{"day":1,"time":"16:00","kind":"kraft","routine":"a","optional":false,"once":{"week":"2026-12-07","day":2}},
		{"day":5,"time":"16:00","kind":"kraft","once":{"week":"2026-12-07","skip":true}},
		{"day":3,"time":"08:00","kind":"ausdauer","once":{"week":"2026-12-07","day":"2"}},
		{"day":6,"time":"09:00","kind":"kraft","once":"x"},
		{"day":0,"time":"09:00","kind":"kraft","once":{"week":"2026-12-07","day":7}}]}`))
	if len(s.Plan) != 5 {
		t.Fatalf("Plan verkürzt: %+v", s.Plan)
	}
	if o := s.Plan[0].Once; o == nil || o.Week != "2026-12-07" || o.Day != 2 || o.Skip {
		t.Fatalf("once falsch: %+v", o)
	}
	if o := s.Plan[1].Once; o == nil || !o.Skip {
		t.Fatalf("skip falsch: %+v", o)
	}
	for i := 2; i < 5; i++ {
		if s.Plan[i].Once != nil {
			t.Fatalf("ungültiges once %d übernommen: %+v", i, s.Plan[i].Once)
		}
	}
	loc, _ := time.LoadLocation("Europe/Vienna")
	tue := time.Date(2026, 12, 8, 16, 0, 0, 0, loc)
	if MondayKey(tue) != "2026-12-07" || MondayKey(time.Date(2026, 12, 13, 23, 0, 0, 0, loc)) != "2026-12-07" {
		t.Fatal("MondayKey falsch")
	}
	if d, ok := s.Plan[0].DayIn(tue); !ok || d != 2 {
		t.Fatalf("verschoben: %d %v", d, ok)
	}
	if _, ok := s.Plan[1].DayIn(tue); ok {
		t.Fatal("ausgelassen trotzdem geplant")
	}
	next := time.Date(2026, 12, 14, 9, 0, 0, 0, loc)
	if d, ok := s.Plan[0].DayIn(next); !ok || d != 1 {
		t.Fatal("nächste Woche wieder Montag")
	}
	if d, ok := s.Plan[1].DayIn(next); !ok || d != 5 {
		t.Fatal("nächste Woche wieder Freitag")
	}
}

// Erinnerung am verschobenen Tag, keine am alten und keine am ausgelassenen.
func TestReminderFollowsOnce(t *testing.T) {
	mon16 := time.Date(2026, 12, 7, 16, 0, 0, 0, vienna)
	s, f := setup(t, mon16)
	newUser(t, map[string]any{"plan": []map[string]any{
		{"day": 1, "time": "16:00", "kind": "kraft", "optional": false, "once": map[string]any{"week": "2026-12-07", "day": 2}},
		{"day": 5, "time": "16:00", "kind": "kraft", "optional": false, "once": map[string]any{"week": "2026-12-07", "skip": true}}}}, "a")
	s.RunScheduled(mon16)
	s.RunDue(context.Background())
	if len(f.out) != 0 {
		t.Fatalf("Montag verschoben, trotzdem erinnert: %v", f.titles())
	}
	tue16 := mon16.AddDate(0, 0, 1)
	s.Now = func() time.Time { return tue16 }
	s.RunScheduled(tue16)
	fri16 := mon16.AddDate(0, 0, 4)
	s.Now = func() time.Time { return fri16 }
	s.RunScheduled(fri16)
	s.RunDue(context.Background())
	if got := strings.Join(f.titles(), ","); got != ReminderMessage("kraft", "", false, tue16).Title {
		t.Fatalf("nur Dienstag: %q", got)
	}
	f.out = nil
	nextMon := mon16.AddDate(0, 0, 7)
	s.Now = func() time.Time { return nextMon }
	s.RunScheduled(nextMon)
	s.RunDue(context.Background())
	if len(f.out) != 1 {
		t.Fatal("nächste Woche wieder Montag")
	}
}

// Variante C: Mitteilung „Ausgefallenes nachholen“ am Morgen nach einem ausgefallenen Krafttag, nur mit Schalter, einmal je Tag,
// Vorschlag wie catchUp in today.js; nicht, wenn der Tag trainiert bzw. schon nachgeholt wurde.
func TestCatchUpNotice(t *testing.T) {
	tue := time.Date(2026, 12, 8, 7, 30, 0, 0, vienna)
	s, f := setup(t, tue)
	plan := []map[string]any{
		{"day": 1, "time": "16:00", "kind": "kraft", "optional": false},
		{"day": 3, "time": "08:00", "kind": "ausdauer", "optional": true},
		{"day": 5, "time": "16:00", "kind": "kraft", "optional": false}}
	newUser(t, map[string]any{"plan": plan}, "off")
	newUser(t, map[string]any{"catchup": true, "plan": plan}, "on")
	// Pause nur heute: kein Vorschlag, auch wenn Mittwoch frei wäre
	off := newUser(t, map[string]any{"catchup": true, "plan": plan}, "pause")
	off.Set("progress", map[string]any{"v": 1, "breaks": []map[string]any{{"from": "2026-12-08", "to": "2026-12-08"}}})
	if err := s.app.Save(off); err != nil {
		t.Fatal(err)
	}
	done := newUser(t, map[string]any{"catchup": true, "plan": plan}, "done")
	save(t, "sessions", map[string]any{"user": done.Id, "kind": "kraft", "started": tue.AddDate(0, 0, -1).Add(9 * time.Hour).UTC()})
	s.RunScheduled(tue)
	s.RunScheduled(tue) // gleiche Minute zweimal: nur ein Job
	s.RunDue(context.Background())
	if got := strings.Join(f.titles(), ","); got != "🗓️ Neuer Termin für Kraft?" {
		t.Fatalf("Titel: %q", got)
	}
	body := f.out[0].payload["notification"].(map[string]any)["body"].(string)
	if body != "Kein Problem. Wie wär’s heute? Tippen zum Verschieben." {
		t.Fatalf("Text: %q", body)
	}
	f.out = nil
	wed := tue.AddDate(0, 0, 1)
	s.Now = func() time.Time { return wed }
	s.RunScheduled(wed) // Montag liegt nicht mehr „gestern“: keine zweite Mitteilung
	s.RunDue(context.Background())
	if len(f.out) != 0 {
		t.Fatalf("zweite Mitteilung: %v", f.titles())
	}
}

func TestFindCatchUp(t *testing.T) {
	kraft := PlanDay{Kind: "kraft"}
	bonus := PlanDay{Kind: "ausdauer", Optional: true}
	wd := func(i int) int { return (i + 1) % 7 }
	var w [7]CatchUpDay
	w[0].Planned = []PlanDay{kraft}
	w[2].Planned = []PlanDay{bonus}
	w[4].Planned = []PlanDay{kraft}
	// Dienstag: Montag ausgefallen, heute frei, bis Freitag zwei Tage Pause → heute
	if miss, when, _, ok := FindCatchUp(w, 1, 0, wd); !ok || miss != 0 || when != "heute" {
		t.Fatalf("Dienstag: %d %q %v", miss, when, ok)
	}
	// Donnerstag: nur Samstag/Sonntag frei, Samstag direkt nach Freitag, Sonntag 2 Tage → am Sonntag? Sonntag ohne
	// Abstand nach hinten, gap = 2 (Freitag) → erster mit gap ≥ 2
	if _, when, _, ok := FindCatchUp(w, 3, 0, wd); !ok || when != "am Sonntag" {
		t.Fatalf("Donnerstag: %q %v", when, ok)
	}
	// Sonntag nie
	if _, _, _, ok := FindCatchUp(w, 6, 0, wd); ok {
		t.Fatal("Sonntag")
	}
	// Eine Kraft-Einheit am Dienstag holt Montag nach
	n := w
	n[1] = CatchUpDay{Sessions: 1, DoneKraft: true}
	if _, _, _, ok := FindCatchUp(n, 2, 0, wd); ok {
		t.Fatal("schon nachgeholt")
	}
	// Konto erst ab Mittwoch: Montag zählt nicht
	if _, _, _, ok := FindCatchUp(w, 3, 2, wd); ok {
		t.Fatal("vor der Kontoerstellung")
	}
	// Pausierter Dienstag ist kein freier Tag: Vorschlag rückt weiter (20. 12. 2026)
	p := w
	p[1].Paused = true
	if _, when, _, ok := FindCatchUp(p, 1, 0, wd); !ok || when == "heute" {
		t.Fatalf("pausiert: %q %v", when, ok)
	}
}
