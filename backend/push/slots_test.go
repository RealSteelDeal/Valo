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

// Sonstige Aktivität (18. 12. 2026): erledigt einen Ausdauer-Termin nur am selben Tag, nie Kraft, nie nachgeholt;
// eine Studio-Einheit am selben Tag geht vor, eine nicht zählende (leicht) erledigt nichts.
func TestAssignSlotsActivity(t *testing.T) {
	var planned [7][]PlanDay
	planned[1] = []PlanDay{{Kind: "ausdauer"}}
	planned[2] = []PlanDay{{Kind: "kraft"}}
	planned[3] = []PlanDay{{Kind: "ausdauer", Optional: true}}
	var s [7][]SlotSession
	s[1] = []SlotSession{{Kind: "ausdauer", Activity: true, Counts: true}}
	s[2] = []SlotSession{{Kind: "ausdauer", Activity: true, Counts: true}}
	s[3] = []SlotSession{{Kind: "ausdauer", Activity: true, Counts: true}}
	if d := AssignSlots(planned, s); !d[1][0] || d[2][0] || !d[3][0] {
		t.Fatalf("gleicher Tag: %v", d)
	}
	s = [7][]SlotSession{}
	s[2] = []SlotSession{{Kind: "ausdauer", Activity: true, Counts: true}}
	if d := AssignSlots(planned, s); d[1][0] {
		t.Fatal("Aktivität holt nach")
	}
	s[1] = []SlotSession{{Kind: "ausdauer", Activity: true, Counts: false}}
	if d := AssignSlots(planned, s); d[1][0] {
		t.Fatal("leichte Aktivität erledigt")
	}
	// Studio-Ausdauer am Mi holt den Di nach, wenn dort keine Aktivität war; mit Aktivität am Di bleibt sie frei
	s = [7][]SlotSession{}
	s[1] = []SlotSession{{Kind: "ausdauer", Activity: true, Counts: true}}
	s[3] = []SlotSession{{Kind: "ausdauer", Counts: true}}
	if d := AssignSlots(planned, s); !d[1][0] || !d[3][0] {
		t.Fatalf("Reihenfolge: %v", d)
	}
	// fester Termin vor Bonus am selben Tag
	var two [7][]PlanDay
	two[1] = []PlanDay{{Kind: "ausdauer", Optional: true}, {Kind: "ausdauer"}}
	s = [7][]SlotSession{}
	s[1] = []SlotSession{{Kind: "ausdauer", Activity: true, Counts: true}}
	if d := AssignSlots(two, s); d[1][0] || !d[1][1] {
		t.Fatalf("Bonus statt fester Termin: %v", d)
	}
}

// Kalendertag auch in der Woche der Zeitumstellung (Oktober: Sonntag 23:30, März: Montag 0:30)
func TestWeekDayDST(t *testing.T) {
	oct := time.Date(2026, 10, 19, 0, 0, 0, 0, vienna)
	if i := weekDay(time.Date(2026, 10, 25, 23, 30, 0, 0, vienna), oct); i != 6 {
		t.Fatalf("Oktober: %d", i)
	}
	mar := time.Date(2026, 3, 30, 0, 0, 0, 0, vienna)
	if i := weekDay(time.Date(2026, 3, 30, 0, 30, 0, 0, vienna), mar); i != 0 {
		t.Fatalf("März: %d", i)
	}
	mar2 := time.Date(2026, 3, 23, 0, 0, 0, 0, vienna)
	if i := weekDay(time.Date(2026, 3, 29, 23, 30, 0, 0, vienna), mar2); i != 6 {
		t.Fatalf("März Sonntag: %d", i)
	}
}

func TestPausedWeek(t *testing.T) {
	raw := []byte(`{"v":1,"pauses":[{"from":"2026-12-07","to":"2026-12-20","at":"x"}],"breaks":[{"from":"2026-12-21","to":"2026-12-26","at":"y"}]}`)
	if !PausedWeek(raw, "2026-12-14") || PausedWeek(raw, "2026-12-21") || !PausedDay(raw, "2026-12-26") || PausedDay(raw, "2026-12-27") || PausedWeek([]byte(`{"pauses":"x"}`), "2026-12-14") || PausedWeek(nil, "2026-12-14") {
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

// Lauf draußen am Ausdauer-Tag (18. 12. 2026): keine Erinnerung mehr; eine leichte Aktivität erledigt nichts.
func TestReminderActivityDone(t *testing.T) {
	fri16 := time.Date(2026, 12, 11, 16, 0, 0, 0, vienna)
	s, f := setup(t, fri16)
	plan := map[string]any{"plan": []map[string]any{{"day": 5, "time": "16:00", "kind": "ausdauer", "optional": false}}}
	ran := newUser(t, plan, "ran")
	walked := newUser(t, plan, "walked")
	short := newUser(t, plan, "short")
	morning := time.Date(2026, 12, 11, 7, 0, 0, 0, vienna)
	save(t, "activities", map[string]any{"user": ran.Id, "client_id": "a1", "type": "laufen", "intensity": "mittel", "duration_min": 30, "started": morning.UTC()})
	save(t, "activities", map[string]any{"user": short.Id, "client_id": "a3", "type": "laufen", "intensity": "mittel", "duration_min": 5, "started": morning.UTC()})
	save(t, "activities", map[string]any{"user": walked.Id, "client_id": "a2", "type": "gehen", "intensity": "leicht", "duration_min": 30, "started": morning.UTC()})
	if err := s.RunScheduled(fri16); err != nil {
		t.Fatal(err)
	}
	s.RunDue(context.Background())
	got := map[string]bool{}
	for _, o := range f.out {
		got[o.endpoint] = true
	}
	if got["https://push.example/ran"] || !got["https://push.example/walked"] || !got["https://push.example/short"] {
		t.Fatalf("Erinnerungen: %v", got)
	}
}
