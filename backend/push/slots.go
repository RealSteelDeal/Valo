package push

import (
	"encoding/json"
	"sort"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// CountMin ist die Mindestdauer in Minuten, ab der eine kurze Einheit zählt (COUNT_MIN in web/src/lib/today.js, G).
const CountMin = 10

// SlotSession ist eine Einheit der Woche für AssignSlots: Art, Routine und ob sie zählt.
type SlotSession struct {
	Kind     string
	Template string
	Counts   bool
}

// AssignSlots rechnet das Termin-Modell (L-S02, alles G) wie weekSlots in web/src/lib/today.js: jede zählende Einheit
// erledigt genau einen Termin – zuerst am selben Tag (geplante Routine vor gleicher Art), sonst den frühesten
// verpassten Termin gleicher Art (nachgeholt), sonst den nächsten kommenden (vorgezogen); Bonus-Termine nur am selben
// Tag. `planned[i]` sind die Termine des Tags i (Mo = 0) nach Uhrzeit, `sessions[i]` die Einheiten des Tags.
// Ergebnis: je Tag und Termin, ob er erledigt ist.
func AssignSlots(planned [7][]PlanDay, sessions [7][]SlotSession) [7][]bool {
	var done [7][]bool
	for i := range planned {
		done[i] = make([]bool, len(planned[i]))
	}
	find := func(ok func(i int, p PlanDay) bool) (int, int) {
		for i := range planned {
			for j, p := range planned[i] {
				if !done[i][j] && ok(i, p) {
					return i, j
				}
			}
		}
		return -1, -1
	}
	// Regel für Regel über alle Einheiten der Woche (wie weekSlots in today.js): erst der eigene Tag, dann nachholen,
	// dann vorziehen
	rules := []func(i, d int, p PlanDay, s SlotSession) bool{
		func(i, d int, p PlanDay, s SlotSession) bool {
			return i == d && p.Routine != "" && p.Routine == s.Template
		},
		func(i, d int, p PlanDay, s SlotSession) bool { return i == d && p.Kind == s.Kind },
		func(i, d int, p PlanDay, s SlotSession) bool { return i < d && !p.Optional && p.Kind == s.Kind },
		func(i, d int, p PlanDay, s SlotSession) bool { return i > d && !p.Optional && p.Kind == s.Kind },
	}
	var used [7][]bool
	for d := range sessions {
		used[d] = make([]bool, len(sessions[d]))
	}
	for _, rule := range rules {
		for d := range sessions {
			for k, s := range sessions[d] {
				if used[d][k] || !s.Counts {
					continue
				}
				if i, j := find(func(i int, p PlanDay) bool { return rule(i, d, p, s) }); i >= 0 {
					done[i][j] = true
					used[d][k] = true
				}
			}
		}
	}
	return done
}

// PausedWeek: die Woche mit dem Montag `monday` (YYYY-MM-DD) liegt in einer Pause aus users.progress.pauses
// (pausedWeek in web/src/lib/progressField.js). Ungültige Werte zählen nicht.
func PausedWeek(raw []byte, monday string) bool {
	var v struct {
		Pauses []struct {
			From string `json:"from"`
			To   string `json:"to"`
		} `json:"pauses"`
	}
	if len(raw) == 0 || json.Unmarshal(raw, &v) != nil {
		return false
	}
	for _, p := range v.Pauses {
		if len(p.From) == 10 && len(p.To) == 10 && p.From <= monday && monday <= p.To {
			return true
		}
	}
	return false
}

// weekPlan sind die Termine der Woche ab `monday` je Tag (nach `once`), früheste Uhrzeit zuerst.
func weekPlan(plan []PlanDay, monday time.Time) [7][]PlanDay {
	var out [7][]PlanDay
	for i := range out {
		date := monday.AddDate(0, 0, i)
		for _, p := range plan {
			if wd, ok := p.DayIn(date); ok && wd == int(date.Weekday()) {
				out[i] = append(out[i], p)
			}
		}
		sort.SliceStable(out[i], func(a, b int) bool { return out[i][a].Time < out[i][b].Time })
	}
	return out
}

// weekSessions sind die Einheiten der Woche ab `monday` je Tag. Gezählt wird ohne Blick auf die Sätze (der Client prüft
// zusätzlich, ob ein Satz zählt): nur eine Einheit mit bekannter Dauer unter CountMin zählt nicht.
func (s *Service) weekSessions(userID string, monday time.Time) ([7][]SlotSession, error) {
	var out [7][]SlotSession
	list, err := s.app.FindRecordsByFilter("sessions", "user = {:u} && started >= {:a} && started < {:b}", "started", 0, 0,
		dbx.Params{"u": userID, "a": dt(monday), "b": dt(monday.AddDate(0, 0, 7))})
	if err != nil {
		return out, err
	}
	for _, x := range list {
		i := int(x.GetDateTime("started").Time().In(monday.Location()).Sub(monday).Hours() / 24)
		if i < 0 || i > 6 {
			continue
		}
		dur := x.GetFloat("duration_min")
		kind := x.GetString("kind")
		out[i] = append(out[i], SlotSession{Kind: kind, Template: x.GetString("template"), Counts: (kind == "kraft" || kind == "ausdauer") && !(dur > 0 && dur < CountMin)})
	}
	return out, nil
}

// slotOpen: Der Termin `p` heute ist weder in einer Pause noch durch eine Einheit dieser Woche erledigt
// (Erinnerung nur, „wenn der Termin noch nicht erledigt ist“, L-T46).
func (s *Service) slotOpen(user *core.Record, plan []PlanDay, p PlanDay, local time.Time) (bool, error) {
	monday := WeekStart(local)
	if PausedWeek([]byte(user.GetString("progress")), MondayKey(local)) {
		return false, nil
	}
	planned := weekPlan(plan, monday)
	sessions, err := s.weekSessions(user.Id, monday)
	if err != nil {
		return false, err
	}
	done := AssignSlots(planned, sessions)
	ti := (int(local.Weekday()) + 6) % 7
	for j, q := range planned[ti] {
		if q.Time == p.Time && q.Kind == p.Kind && q.Routine == p.Routine {
			return !done[ti][j], nil
		}
	}
	return true, nil
}
