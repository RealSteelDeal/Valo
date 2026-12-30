package push

import (
	"encoding/json"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"
)

// Die Texttabellen gleichen testdata/messages.json (dieselbe Datei prüft web/tests/unit/notifyText.test.js).
func TestTextsMatchSharedTable(t *testing.T) {
	raw, err := os.ReadFile("testdata/messages.json")
	if err != nil {
		t.Fatal(err)
	}
	var table struct {
		Kraft, Ausdauer, Bonus, Catchup, WeeklyEmpty, Plan                                                           []text
		WeeklyAll, WeeklySome, WeeklyNone, WeeklyNeutral, Test, Weigh, WeeklyPaused, PauseEndKraft, PauseEndAusdauer text
		PlanAppend                                                                                                   string
	}
	if err := json.Unmarshal(raw, &table); err != nil {
		t.Fatal(err)
	}
	for name, pair := range map[string][2]any{
		"kraft": {table.Kraft, kraftTexts}, "ausdauer": {table.Ausdauer, ausdauerTexts}, "bonus": {table.Bonus, bonusTexts},
		"catchup": {table.Catchup, catchUpTexts}, "weeklyEmpty": {table.WeeklyEmpty, weeklyEmptyTexts},
		"weeklyAll": {table.WeeklyAll, weeklyAll}, "weeklySome": {table.WeeklySome, weeklySome},
		"weeklyNone": {table.WeeklyNone, weeklyNone}, "weeklyNeutral": {table.WeeklyNeutral, weeklyNeutral}, "test": {table.Test, testText}, "weigh": {table.Weigh, weighText},
		"weeklyPaused": {table.WeeklyPaused, weeklyPaused}, "plan": {table.Plan, planTexts}, "planAppend": {table.PlanAppend, planAppend}, "pauseEndKraft": {table.PauseEndKraft, pauseEndKraft}, "pauseEndAusdauer": {table.PauseEndAusdauer, pauseEndAusdauer},
	} {
		if !reflect.DeepEqual(pair[0], pair[1]) {
			t.Errorf("%s weicht von messages.json ab", name)
		}
	}
}

// Rotation: fest je Datum, an zwei Tagen hintereinander nie dieselbe Variante, über die Wochen alle Varianten.
func TestReminderRotation(t *testing.T) {
	day := time.Date(2026, 11, 30, 16, 0, 0, 0, vienna)
	if a, b := ReminderMessage("kraft", "A", false, day), ReminderMessage("kraft", "A", false, day.Add(5*time.Hour)); a != b {
		t.Fatalf("gleicher Tag, anderer Text: %+v / %+v", a, b)
	}
	seen := map[string]bool{}
	for i := 0; i < 42; i++ {
		d := day.AddDate(0, 0, i)
		m := ReminderMessage("kraft", "Kraft A", false, d)
		if m.Title == ReminderMessage("kraft", "Kraft A", false, d.AddDate(0, 0, 1)).Title {
			t.Fatalf("zwei Tage hintereinander gleich: %s", m.Title)
		}
		if !strings.Contains(m.Title, "Kraft A") || strings.Contains(m.Title+m.Body, "{") || m.URL != "/" {
			t.Fatalf("Platzhalter: %+v", m)
		}
		if i%7 == 0 { // derselbe Wochentag über sechs Wochen: alle sechs Varianten
			seen[m.Title] = true
		}
	}
	if len(seen) != len(kraftTexts) {
		t.Fatalf("Wochentag sieht nur %d von %d Varianten", len(seen), len(kraftTexts))
	}
	// lokales Datum entscheidet, nicht UTC: 23:30 in Wien ist noch derselbe Tag
	if a, b := ReminderMessage("kraft", "", false, day), ReminderMessage("kraft", "", false, time.Date(2026, 11, 30, 23, 30, 0, 0, vienna)); a != b {
		t.Fatal("Datum muss lokal zählen")
	}
}

// Wochenrückblick: Lob je nach Stand, neutral ohne Ziel und ab Schulter Ø 4 (Prinzip 12).
func TestWeeklyStates(t *testing.T) {
	base := Week{Number: 50, Sessions: 3, NoShoulder: true}
	calm := "Kraft 3/3 · Ausdauer 90/90\u00a0min · Schulter Ø 4. Schau dir die Details an."
	cases := []struct {
		name             string
		kraft, kraftSoll int
		zone2            float64
		soll             int
		shoulder         float64
		title, body      string
	}{
		{"beide Ziele", 3, 3, 90, 90, 1, "📊 Volle Woche! KW 50", "Alles abgeliefert: Kraft 3/3 · Ausdauer 90/90\u00a0min."},
		{"gerundet erreicht", 3, 3, 89.6, 90, 1, "📊 Volle Woche! KW 50", "Alles abgeliefert: Kraft 3/3 · Ausdauer 90/90\u00a0min."},
		{"ein Ziel", 3, 3, 45, 90, 1, "📊 Starke Woche, KW 50", "Kraft 3/3 · Ausdauer 45/90\u00a0min. Da geht nächste Woche noch was."},
		{"kein Ziel erreicht", 1, 3, 30, 90, 1, "📊 Dran geblieben, KW 50", "Kraft 1/3 · Ausdauer 30/90\u00a0min. Jede Einheit zählt."},
		{"nur Kraftziel, erreicht", 2, 2, 20, 0, 1, "📊 Volle Woche! KW 50", "Alles abgeliefert: Kraft 2/2 · Ausdauer 20\u00a0min."},
		{"kein Ziel gesetzt", 2, 0, 45, 0, 1, "📊 Deine Woche, KW 50", "Kraft 2 · Ausdauer 45\u00a0min. Schau dir die Details an."},
		{"Schulter ab 4: kein Lob", 3, 3, 90, 90, 4, "📊 Deine Woche, KW 50", calm},
	}
	for _, c := range cases {
		w := base
		w.Kraft, w.KraftSoll, w.Zone2, w.Soll, w.Shoulder = c.kraft, c.kraftSoll, c.zone2, c.soll, c.shoulder
		if c.shoulder >= WeeklyCalmShoulder { // nur Bestandskonten: dort steht der Wert im Text
			if m := WeeklyMessage(w); m.Title != "📊 Volle Woche! KW 50" {
				t.Errorf("%s: neues Konto ohne Bezug zum Schulterwert, %q", c.name, m.Title)
			}
			w.NoShoulder = false
		}
		if m := WeeklyMessage(w); m.Title != c.title || m.Body != c.body || m.URL != "/auswertung" {
			t.Errorf("%s: %q / %q", c.name, m.Title, m.Body)
		}
	}
	if a, b := WeeklyMessage(Week{Number: 50}), WeeklyMessage(Week{Number: 51}); a.Title == b.Title || !strings.Contains(b.Body, "KW 51") {
		t.Errorf("ohne Einheit wechselt die Fassung je Woche: %q / %q", a.Title, b.Title)
	}
}

func TestCatchUpTexts(t *testing.T) {
	c := CatchUp{Label: "Montag", Name: "Kraft A", When: "am Donnerstag"}
	for i, want := range []string{
		"🗓️ Kraft A nachholen?|Montag hat nicht geklappt, kein Drama. Vorschlag: am Donnerstag. Tippen zum Verschieben.",
		"🗓️ Plan B für Kraft A|Montag ist geplatzt, am Donnerstag wäre frei. Tippen, um den Termin zu verschieben.",
		"🗓️ Neuer Termin für Kraft A?|Kein Problem. Wie wär’s am Donnerstag? Tippen zum Verschieben.",
	} {
		m := CatchUpMessage(c, time.Date(2026, 12, 9+i, 7, 30, 0, 0, vienna)) // 9. 12. 2026 = Variante 0
		if m.Title+"|"+m.Body != want || m.URL != "/?umplanen" {
			t.Errorf("Variante %d: %q / %q", i, m.Title, m.Body)
		}
	}
}

func TestJobTag(t *testing.T) {
	for _, c := range [][3]string{
		{"reminder", "reminder|2026-12-21|16:00", "reminder"},
		{"reminder", "catchup|2026-12-21", "catchup"},
		{"reminder", "weigh|2026-12-21", "weigh"},
		{"timer", "S|t1|h600", "timer"},
		{"weekly", "weekly|2026-W51", "weekly"},
	} {
		if got := jobTag(c[0], c[1]); got != c[2] {
			t.Errorf("jobTag(%q, %q) = %q, want %q", c[0], c[1], got, c[2])
		}
	}
}
