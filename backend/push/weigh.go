package push

import (
	"encoding/json"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Weigh ist die Erinnerung ans Wiegen (users.weigh_remind, L-W04): an/aus, Wochentage (0 = Sonntag) und Uhrzeit.
// Sie kommt an den gewählten Tagen ohne Prüfung, ob schon eingetragen ist: Der Zeitplan liest keine Körperdaten
// (CLAUDE.md „Gesundheitsdaten“, TestPushIgnoresBodyAndEase), und es gibt keinen Merker „heute gewogen“ (G39, B).
type Weigh struct {
	On   bool
	Days []int
	Time string
}

// WeighDefault: Vorgabe beim Einschalten, (G) von der App festgelegt: Mo · Mi · Fr um 07:00, aus.
var WeighDefault = Weigh{Days: []int{1, 3, 5}, Time: "07:00"}

// ParseWeigh liest users.weigh_remind tolerant: Fehlt ein Wert oder hat er den falschen Typ, gilt die Vorgabe;
// ungültige Tage fallen weg, doppelte zählen einmal. Gleiche Regeln wie validWeigh in web/src/lib/weighRemind.js.
func ParseWeigh(raw []byte) Weigh {
	w := Weigh{Days: append([]int(nil), WeighDefault.Days...), Time: WeighDefault.Time}
	var in struct {
		On   json.RawMessage `json:"on"`
		Days json.RawMessage `json:"days"`
		Time json.RawMessage `json:"time"`
	}
	if json.Unmarshal(raw, &in) != nil {
		return w
	}
	w.On = string(in.On) == "true"
	var days []json.RawMessage
	if json.Unmarshal(in.Days, &days) == nil {
		seen := [7]bool{}
		w.Days = []int{}
		for _, d := range days {
			var n int
			if json.Unmarshal(d, &n) == nil && n >= 0 && n <= 6 && !seen[n] && string(d) == string(rune('0'+n)) {
				seen[n] = true
				w.Days = append(w.Days, n)
			}
		}
	}
	var hm string
	if json.Unmarshal(in.Time, &hm) == nil && hhmm.MatchString(hm) {
		w.Time = hm
	}
	return w
}

// Due: Die Erinnerung ist zu `local` (Ortszeit des Kontos, auf die Minute) fällig.
func (w Weigh) Due(local time.Time) bool {
	if !w.On || local.Format("15:04") != w.Time {
		return false
	}
	for _, d := range w.Days {
		if d == int(local.Weekday()) {
			return true
		}
	}
	return false
}

// weigh plant die Erinnerung ans Wiegen einmal je Tag; gelesen wird nur die Einstellung weigh_remind.
func (s *Service) weigh(user *core.Record, local time.Time) error {
	ref := "weigh|" + local.Format("2006-01-02")
	if exists, err := s.jobExists(user.Id, ref); err != nil || exists {
		return err
	}
	_, err := s.Schedule(user.Id, "reminder", ref, local, WeighMessage())
	return err
}
