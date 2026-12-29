package push

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
	"time"
)

type labelCase struct {
	Name string `json:"name"`
	Kind *bool  `json:"kind"`
	Day  string `json:"day"`
	Want string `json:"want"`
}

// Dieselben Fälle prüft web/tests/unit/muster.test.js gegen routineLabel (M-13).
func TestRoutineLabelMatchesWeb(t *testing.T) {
	raw, err := os.ReadFile("testdata/routine_labels.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []labelCase
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, c := range cases {
		o := RoutineLabelOpts{Day: c.Day, NoKind: c.Kind != nil && !*c.Kind}
		if got := RoutineLabel(c.Name, o); got != c.Want {
			t.Errorf("RoutineLabel(%q, %+v) = %q, want %q", c.Name, o, got, c.Want)
		}
	}
}

// Erinnerung und „Ausgefallenes nachholen“ nennen den Anzeigenamen, nie die Vorlagen-Endung „Krafttag“/„Ausdauertag“.
func TestPushTextsUseRoutineLabel(t *testing.T) {
	day := time.Date(2026, 12, 14, 8, 0, 0, 0, time.UTC)
	for i := 0; i < 7; i++ {
		d := day.AddDate(0, 0, i)
		for _, m := range []Message{
			ReminderMessage("kraft", "Ganzkörper · Krafttag", false, d),
			ReminderMessage("ausdauer", "Mittwoch · Ausdauertag", false, d),
			ReminderMessage("ausdauer", "Mittwoch · Ausdauertag", true, d),
			CatchUpMessage(CatchUp{Label: "Montag", Name: "Ganzkörper · Krafttag", When: "heute"}, d),
		} {
			text := m.Title + " " + m.Body
			if strings.Contains(text, "Krafttag") || strings.Contains(text, "Ausdauertag") {
				t.Errorf("Rohname in Mitteilung: %q", text)
			}
			if !strings.Contains(text, "Ganzkörper · Kraft") && !strings.Contains(text, "Mittwoch · Ausdauer") {
				t.Errorf("Anzeigename fehlt: %q", text)
			}
		}
	}
	if m := ReminderMessage("kraft", "Krafttag", false, day); strings.Contains(m.Title+m.Body, "Krafttag") {
		t.Errorf("Rohname in Mitteilung: %+v", m)
	}
}
