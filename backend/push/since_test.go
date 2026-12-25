package push

import (
	"context"
	"os"
	"testing"
	"time"
)

// N7: Fällt die Minute der Erinnerung in einen Neustart, holt der nächste Lauf sie nach, aber nur einmal und nur
// innerhalb von MaxMissed.
func TestRunScheduledSince(t *testing.T) {
	mon16 := time.Date(2026, 11, 30, 16, 0, 0, 0, vienna)
	s, f := setup(t, mon16)
	t.Cleanup(func() { os.Remove(s.lastRunPath()) })
	os.Remove(s.lastRunPath())
	newUser(t, nil, "a")
	run := func(at time.Time) {
		t.Helper()
		if err := s.RunScheduledSince(at); err != nil {
			t.Fatal(err)
		}
		s.RunDue(context.Background())
	}

	run(mon16.Add(-2 * time.Minute)) // 15:58, erster Lauf ohne Stand
	if len(f.out) != 0 {
		t.Fatalf("vor der Planzeit: %v", f.titles())
	}
	run(mon16.Add(3*time.Minute + 20*time.Second)) // 16:03 nach dem Neustart: 16:00 wird nachgeholt
	run(mon16.Add(4 * time.Minute))
	if got := f.titles(); len(got) != 1 || got[0] != ReminderMessage("kraft", "", false, mon16).Title {
		t.Fatalf("nachgeholt, einmal: %v", got)
	}
	if last, ok := s.lastRun(); !ok || !last.Equal(mon16.Add(4*time.Minute)) {
		t.Fatalf("Stand: %v %v", last, ok)
	}

	// Lücke über MaxMissed: Mittwoch 08:00 liegt 20 Minuten zurück und entfällt
	f.out = nil
	wed := time.Date(2026, 12, 2, 8, 20, 0, 0, vienna)
	if err := s.saveLastRun(wed.Add(-time.Hour)); err != nil {
		t.Fatal(err)
	}
	s.Now = func() time.Time { return wed }
	run(wed)
	if len(f.out) != 0 {
		t.Fatalf("älter als MaxMissed: %v", f.titles())
	}
	// unlesbarer Stand: nur die aktuelle Minute
	if err := os.WriteFile(s.lastRunPath(), []byte("kaputt"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := s.RunScheduledSince(wed); err != nil {
		t.Fatal(err)
	}
}
