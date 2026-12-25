package limit

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestLimiterWindow(t *testing.T) {
	l := New(3, time.Minute)
	t0 := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	for i := 0; i < 3; i++ {
		if !l.Allow("a", t0.Add(time.Duration(i)*time.Second)) {
			t.Fatalf("Treffer %d abgewiesen", i+1)
		}
	}
	if l.Allow("a", t0.Add(10*time.Second)) {
		t.Fatal("vierter Treffer im Fenster erlaubt")
	}
	if !l.Allow("b", t0.Add(10*time.Second)) {
		t.Fatal("anderer Schlüssel teilt das Limit")
	}
	// Der erste Treffer fällt nach einer Minute aus dem Fenster, abgewiesene zählen nicht.
	if !l.Allow("a", t0.Add(time.Minute)) {
		t.Fatal("nach Ablauf des ersten Treffers weiter gesperrt")
	}
	if l.Allow("a", t0.Add(time.Minute+500*time.Millisecond)) {
		t.Fatal("Fenster gleitet nicht")
	}
}

// Allow prüft und zählt in einem Schritt: Gleichzeitige Treffer bekommen zusammen nie mehr als `max` Plätze.
func TestLimiterAllowConcurrent(t *testing.T) {
	l := New(5, time.Minute)
	t0 := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	var ok atomic.Int32
	var wg sync.WaitGroup
	for i := 0; i < 50; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if l.Allow("a", t0) {
				ok.Add(1)
			}
		}()
	}
	wg.Wait()
	if n := ok.Load(); n != 5 {
		t.Fatalf("%d gleichzeitige Treffer erlaubt, erwartet 5", n)
	}
}

func TestIPKey(t *testing.T) {
	for in, want := range map[string]string{
		"203.0.113.7":         "203.0.113.7",
		"::ffff:203.0.113.7":  "203.0.113.7",
		"2001:db8:1:2::1":     "2001:db8:1:2::/64",
		"2001:db8:1:2:ff::ab": "2001:db8:1:2::/64",
		"kaputt":              "kaputt",
	} {
		if got := IPKey(in); got != want {
			t.Errorf("IPKey(%q) = %q, erwartet %q", in, got, want)
		}
	}
}

func TestLimiterBlockedAndUndo(t *testing.T) {
	l := New(2, time.Minute)
	t0 := time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
	if l.Blocked("a", t0) {
		t.Fatal("leer gesperrt")
	}
	l.Allow("a", t0)
	l.Allow("a", t0.Add(time.Second))
	if !l.Blocked("a", t0.Add(2*time.Second)) {
		t.Fatal("voll, aber nicht gesperrt")
	}
	if l.Blocked("b", t0) {
		t.Fatal("anderer Schlüssel gesperrt")
	}
	l.Undo("a", t0.Add(time.Second))
	if l.Blocked("a", t0.Add(2*time.Second)) {
		t.Fatal("Undo gibt den Platz nicht zurück")
	}
	l.Undo("a", t0.Add(time.Hour)) // unbekannter Zeitpunkt: nichts passiert
	if !l.Allow("a", t0.Add(3*time.Second)) || l.Allow("a", t0.Add(4*time.Second)) {
		t.Fatal("nach Undo stimmt die Zählung nicht")
	}
	if l.Blocked("a", t0.Add(2*time.Minute)) {
		t.Fatal("abgelaufene Treffer sperren weiter")
	}
}

func TestLimiterReset(t *testing.T) {
	l := New(2, time.Minute)
	t0 := time.Date(2026, 12, 6, 12, 0, 0, 0, time.UTC)
	l.Allow("a", t0)
	l.Allow("a", t0)
	l.Allow("b", t0)
	l.Reset("a")
	if l.Blocked("a", t0) || !l.Allow("a", t0) || !l.Allow("a", t0) || l.Allow("a", t0) {
		t.Fatal("Reset leert den Schlüssel nicht")
	}
	if !l.Allow("b", t0) || l.Allow("b", t0) {
		t.Fatal("Reset trifft einen anderen Schlüssel")
	}
	l.Reset("unbekannt") // nichts passiert
}

// N12: Abgelaufene Schlüssel bleiben nicht bis 10 000 liegen, sondern fallen nach einem Fenster weg.
func TestSweepExpiredKeys(t *testing.T) {
	l := New(2, time.Minute)
	t0 := time.Date(2026, 12, 24, 10, 0, 0, 0, time.UTC)
	for _, k := range []string{"a", "b", "c"} {
		l.Allow(k, t0)
	}
	l.Allow("d", t0.Add(30*time.Second))
	l.Allow("e", t0.Add(61*time.Second))
	if _, ok := l.hits["a"]; ok || len(l.hits) != 2 {
		t.Fatalf("abgelaufene Schlüssel bleiben: %v", l.hits)
	}
	if len(l.hits["d"]) != 1 {
		t.Fatalf("laufender Schlüssel verändert: %v", l.hits["d"])
	}
}
