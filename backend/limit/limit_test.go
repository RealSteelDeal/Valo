package limit

import (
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

func TestLimiterFull(t *testing.T) {
	l := New(2, time.Minute)
	t0 := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	if l.Full("a", t0) {
		t.Fatal("leerer Schlüssel voll")
	}
	l.Allow("a", t0)
	if l.Full("a", t0) || l.Full("a", t0) {
		t.Fatal("Full zählt mit oder meldet zu früh")
	}
	l.Allow("a", t0.Add(time.Second))
	if !l.Full("a", t0.Add(2*time.Second)) {
		t.Fatal("nach zwei Treffern nicht voll")
	}
	if l.Full("a", t0.Add(time.Minute)) {
		t.Fatal("erster Treffer nach dem Fenster noch gezählt")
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
