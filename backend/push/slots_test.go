package push

import (
	"context"
	"testing"
	"time"
)

// Termin-Modell (L-S02): gleiche Zuordnung wie weekSlots in today.js.
func TestAssignSlots(t *testing.T) {
	var planned [7][]PlanDay
	planned[0] = []PlanDay{{Kind: "kraft", Routine: "a"}}
	planned[2] = []PlanDay{{Kind: "ausdauer", Optional: true}}
	planned[4] = []PlanDay{{Kind: "kraft", Routine: "b"}}
	var sessions [7][]SlotSession
	sessions[1] = []SlotSession{{Kind: "kraft", Counts: true}}    // Di: holt Mo nach
	sessions[3] = []SlotSession{{Kind: "kraft", Counts: true}}    // Do: zieht Fr vor
	sessions[5] = []SlotSession{{Kind: "ausdauer", Counts: true}} // Sa: Bonus am Mi bleibt offen
	done := AssignSlots(planned, sessions)
	if !done[0][0] || !done[4][0] || done[2][0] {
		t.Fatalf("Zuordnung: %v", done)
	}
	// nicht zählende Einheit erledigt nichts; gleicher Tag mit Routine geht vor gleicher Art
	sessions = [7][]SlotSession{}
	sessions[0] = []SlotSession{{Kind: "kraft", Counts: false}}
	if d := AssignSlots(planned, sessions); d[0][0] {
		t.Fatal("kurze Einheit zählt")
	}
	planned[0] = []PlanDay{{Kind: "kraft", Routine: "a", Time: "08:00"}, {Kind: "kraft", Routine: "b", Time: "18:00"}}
	sessions[0] = []SlotSession{{Kind: "kraft", Template: "b", Counts: true}}
	if d := AssignSlots(planned, sessions); d[0][0] || !d[0][1] {
		t.Fatalf("Routine zuerst: %v", d)
	}
}

func TestPausedWeek(t *testing.T) {
	raw := []byte(`{"v":1,"pauses":[{"from":"2026-12-07","to":"2026-12-20","at":"x"}]}`)
	if !PausedWeek(raw, "2026-12-14") || PausedWeek(raw, "2026-12-21") || PausedWeek([]byte(`{"pauses":"x"}`), "2026-12-14") || PausedWeek(nil, "2026-12-14") {
		t.Fatal("PausedWeek falsch")
	}
}

// Erinnerung nur, wenn der Termin noch offen ist (L-T46): keine in der Pause, keine für einen vorgezogenen Termin.
func TestReminderSlotDone(t *testing.T) {
	fri16 := time.Date(2026, 12, 11, 16, 0, 0, 0, vienna)
	s, f := setup(t, fri16)
	plan := map[string]any{"plan": []map[string]any{
		{"day": 1, "time": "16:00", "kind": "kraft", "optional": false},
		{"day": 5, "time": "16:00", "kind": "kraft", "optional": false}}}
	early := newUser(t, plan, "early")
	short := newUser(t, plan, "short")
	paused := newUser(t, plan, "paused")
	newUser(t, plan, "open")
	mon := time.Date(2026, 12, 7, 16, 0, 0, 0, vienna)
	thu := time.Date(2026, 12, 10, 16, 0, 0, 0, vienna)
	for _, u := range []string{early.Id, short.Id} {
		save(t, "sessions", map[string]any{"user": u, "kind": "kraft", "started": mon.UTC(), "duration_min": 50})
	}
	save(t, "sessions", map[string]any{"user": early.Id, "kind": "kraft", "started": thu.UTC(), "duration_min": 50})
	save(t, "sessions", map[string]any{"user": short.Id, "kind": "kraft", "started": thu.UTC(), "duration_min": 5})
	paused.Set("progress", map[string]any{"v": 1, "pauses": []map[string]any{{"from": "2026-12-07", "to": "2026-12-13", "at": "2026-12-07T08:00:00Z"}}})
	if err := testApp.Save(paused); err != nil {
		t.Fatal(err)
	}
	if err := s.RunScheduled(fri16); err != nil {
		t.Fatal(err)
	}
	s.RunDue(context.Background())
	got := map[string]bool{}
	for _, o := range f.out {
		got[o.endpoint] = true
	}
	if got["https://push.example/early"] || got["https://push.example/paused"] || !got["https://push.example/short"] || !got["https://push.example/open"] {
		t.Fatalf("Erinnerungen: %v", got)
	}
}
