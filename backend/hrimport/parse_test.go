package hrimport

import (
	"testing"
	"time"
)

var vienna, _ = time.LoadLocation("Europe/Vienna")

// Wie der Kurzbefehl Datum und Wert ausgibt, ist am Gerät noch offen: Die gängigen Varianten müssen alle
// denselben Zeitpunkt ergeben (4. 12. 2026, 16:00:03 in Wien = 15:00:03 UTC).
func TestParseTimeVariants(t *testing.T) {
	want := time.Date(2026, 12, 4, 15, 0, 3, 0, time.UTC)
	for _, in := range []string{
		"2026-12-04T16:00:03+01:00",
		"2026-12-04T15:00:03Z",
		"2026-12-04T15:00:03.000Z",
		"2026-12-04T16:00:03+0100",
		"2026-12-04T16:00:03",       // ohne Zone: Zone des Kontos
		"2026-12-04 16:00:03",       // Leerzeichen statt T
		"2026-12-04 15:00:03 +0000", // Versatz mit Leerzeichen
		"1796396403",                // Unix-Sekunden
		"1796396403000",             // Unix-Millisekunden
		"1796396403,0",
		"04.12.2026, 16:00:03",
		"4.12.26, 16:00:03",
		"04.12.2026 16:00:03 MEZ",
		"4. Dez. 2026 um 16:00:03",
		"4. Dezember 2026 um 16:00:03 MEZ",
		"4. Dezember 2026 um 16:00:03 Mitteleuropäische Normalzeit",
		"Dec 4, 2026 at 4:00:03 PM",
		"Dec 4, 2026 at 4:00:03 PM", // schmales Leerzeichen vor PM (iOS)
		"December 4, 2026 at 16:00:03 GMT+1",
		"12/4/26, 4:00:03 PM",
		" \"2026-12-04T16:00:03+01:00\" ",
	} {
		got, ok := ParseTime(in, vienna)
		if !ok || !got.Equal(want) {
			t.Errorf("%q → %v %v, erwartet %v", in, got.UTC(), ok, want)
		}
	}
	// Ohne Sekunden (Standardformat der Kurzbefehle-App) geht nur die Minute.
	if got, ok := ParseTime("4. Dez. 2026 um 16:00", vienna); !ok || !got.Equal(want.Add(-3*time.Second)) {
		t.Errorf("ohne Sekunden: %v %v", got, ok)
	}
	if got, ok := ParseTime("2026-07-04T16:00:03", vienna); !ok || got.UTC().Hour() != 14 {
		t.Errorf("Sommerzeit: %v", got.UTC())
	}
	if got, _ := ParseTime("Dec 4, 2026 at 12:30 AM", vienna); got.Hour() != 0 {
		t.Errorf("12 AM = 0 Uhr: %v", got)
	}
	for _, bad := range []string{"", "heute", "72", "2026-12-04", "31.02.2026 10:00", "4. Foo 2026 um 10:00", "2026-12-04T25:00:00"} {
		if _, ok := ParseTime(bad, vienna); ok {
			t.Errorf("%q darf kein Zeitpunkt sein", bad)
		}
	}
}

func TestParseBPM(t *testing.T) {
	for in, want := range map[string]float64{
		"72": 72, "72.4": 72.4, "72,6": 72.6, "72 count/min": 72, "72 Schläge/min": 72, "72 BPM": 72, " 98 bpm": 98,
		"1,5 count/s": 90, "2 Hz": 120,
	} {
		if got, ok := ParseBPM(in); !ok || got != want {
			t.Errorf("%q → %v %v, erwartet %v", in, got, ok, want)
		}
	}
	for _, bad := range []string{"", "BPM", "-", "x72"} {
		if _, ok := ParseBPM(bad); ok {
			t.Errorf("%q darf kein Wert sein", bad)
		}
	}
}

func TestParseLine(t *testing.T) {
	at := time.Date(2026, 12, 4, 15, 0, 3, 0, time.UTC)
	for in, want := range map[string]Sample{
		"2026-12-04T16:00:03+01:00;92":                               {at, 92},
		"2026-12-04T16:00:03+01:00 ; 92 count/min":                   {at, 92},
		"2026-12-04T16:00:03+01:00\t92":                              {at, 92},
		"92;2026-12-04T16:00:03+01:00":                               {at, 92},
		"1796396403|92,5":                                            {at, 92.5},
		"2026-12-04T16:00:00+01:00;2026-12-04T16:00:06+01:00;80":     {at, 80}, // Serie: Mitte
		"2026-12-04T16:00:06+01:00;2026-12-04T16:00:00+01:00;80 BPM": {at, 80},
		"4. Dez. 2026 um 16:00:03;92":                                {at, 92},
		"Dec 4, 2026 at 4:00:03 PM;92 count/min":                     {at, 92},
	} {
		got, ok := ParseLine(in, vienna)
		if !ok || !got.T.Equal(want.T) || got.BPM != want.BPM {
			t.Errorf("%q → %+v %v", in, got, ok)
		}
	}
	for _, bad := range []string{"", "92", "2026-12-04T16:00:03+01:00", "a;b", "1;2;3;4", "2026-12-04T16:00:03+01:00;keine"} {
		if _, ok := ParseLine(bad, vienna); ok {
			t.Errorf("%q darf nicht lesbar sein", bad)
		}
	}
	// Liste aus Wörterbüchern (falls der Kurzbefehl JSON-Objekte baut)
	if got, ok := ParseItem(map[string]any{"Startdatum": "2026-12-04T16:00:03+01:00", "Wert": "92 count/min"}, vienna); !ok || got.BPM != 92 || !got.T.Equal(at) {
		t.Errorf("Wörterbuch: %+v %v", got, ok)
	}
	if got, ok := ParseItem(map[string]any{"t": 1796396403.0, "bpm": 92.0}, vienna); !ok || got.BPM != 92 || !got.T.Equal(at) {
		t.Errorf("Wörterbuch mit Zahlen: %+v %v", got, ok)
	}
	if n := len(Lines("a\r\nb\rc\n\n d  e")); n != 5 {
		t.Errorf("Zeilen: %d", n)
	}
}
