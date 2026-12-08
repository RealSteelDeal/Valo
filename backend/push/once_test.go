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
	if got := strings.Join(f.titles(), ","); got != "Heute: Kraft" {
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
