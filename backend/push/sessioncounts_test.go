package push

import (
	"encoding/json"
	"os"
	"testing"
	"time"
)

// Dieselben Fälle prüft web/tests/unit/today.test.js gegen countsFor (L-S02).
func TestSessionCountsShared(t *testing.T) {
	raw, err := os.ReadFile("testdata/session_counts.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Note     string  `json:"note"`
		Kind     string  `json:"kind"`
		Duration float64 `json:"duration"`
		WorkSets int     `json:"workSets"`
		Cardio   float64 `json:"cardio"`
		Counts   bool    `json:"counts"`
	}
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, c := range cases {
		if got := SessionCounts(c.Kind, c.Duration, c.WorkSets, c.Cardio); got != c.Counts {
			t.Errorf("%s: SessionCounts = %v, want %v", c.Note, got, c.Counts)
		}
	}
}

// Eine leer gestartete Einheit zählt im Wochenrückblick nirgends (Einheiten, Kraft, Ausdauer, Schulterwert) und
// erledigt keinen Termin; ein kurzer Satz bzw. 10 min Cardio zählen.
func TestEmptySessionCountsNowhere(t *testing.T) {
	sun19 := time.Date(2026, 11, 29, 19, 0, 0, 0, vienna)
	s, _ := setup(t, sun19)
	u := newUser(t, nil, "a")
	u.Set("goal_log", []map[string]any{{"from": "2026-11-23", "kraft": 2, "zone2": 60}})
	testApp.Save(u)
	at := func(day int) time.Time { return time.Date(2026, 11, day, 17, 0, 0, 0, vienna).UTC() }
	full := save(t, "sessions", map[string]any{"user": u.Id, "kind": "kraft", "started": at(23), "duration_min": 60, "shoulder": 2})
	save(t, "cardio_logs", map[string]any{"session": full.Id, "phase": "ausdauer", "minutes": 20})
	empty := save(t, "sessions", map[string]any{"user": u.Id, "kind": "kraft", "started": at(24), "duration_min": 3, "shoulder": 8})
	save(t, "cardio_logs", map[string]any{"session": empty.Id, "phase": "ausdauer", "minutes": 2})
	w, err := s.SummarizeWeek(u, sun19)
	if err != nil {
		t.Fatal(err)
	}
	if w.Sessions != 1 || w.Kraft != 1 || w.Zone2 != 20 || w.Shoulder != 2 {
		t.Fatalf("leere Einheit gezählt: %+v", w)
	}
	monday := WeekStart(sun19)
	days, err := s.weekSessions(u.Id, monday)
	if err != nil {
		t.Fatal(err)
	}
	if !days[0][0].Counts || days[1][0].Counts {
		t.Fatalf("Termin-Zählung: %+v", days)
	}
	// Kurze Einheit mit Arbeitssatz zählt (wie countsFor), ein Aufwärmsatz allein nicht.
	ex, err := testApp.FindFirstRecordByFilter("exercises", "user = ''")
	if err != nil {
		t.Fatal(err)
	}
	save(t, "set_logs", map[string]any{"session": empty.Id, "exercise": ex.Id, "set_no": 1, "kg": 20, "reps": 10, "type": "warmup"})
	if w, _ = s.SummarizeWeek(u, sun19); w.Sessions != 1 {
		t.Fatalf("Aufwärmsatz macht die Einheit nicht zählend: %+v", w)
	}
	save(t, "set_logs", map[string]any{"session": empty.Id, "exercise": ex.Id, "set_no": 2, "kg": 40, "reps": 8})
	if w, _ = s.SummarizeWeek(u, sun19); w.Sessions != 2 || w.Kraft != 2 || w.Zone2 != 22 {
		t.Fatalf("kurze Einheit mit Arbeitssatz: %+v", w)
	}
}
