package push

import (
	"encoding/json"
	"sort"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// CountMin ist die Mindestdauer in Minuten, ab der eine kurze Einheit zählt (COUNT_MIN in web/src/lib/today.js, G).
const CountMin = 10

// SlotSession ist eine Einheit der Woche für AssignSlots: Art, Routine und ob sie zählt. `Activity` markiert eine
// sonstige Aktivität (außerhalb des Studios): Sie erledigt nur einen Ausdauer-Termin am selben Tag.
type SlotSession struct {
	Kind     string
	Template string
	Counts   bool
	Activity bool
}

// AssignSlots rechnet das Termin-Modell (L-S02, alles G) wie weekSlots in web/src/lib/today.js: jede zählende Einheit
// erledigt genau einen Termin – zuerst am selben Tag (geplante Routine vor gleicher Art), sonst den frühesten
// verpassten Termin gleicher Art (nachgeholt), sonst den nächsten kommenden (vorgezogen); Bonus-Termine nur am selben
// Tag. Eine zählende sonstige Aktivität erledigt einen offenen Ausdauer-Termin (auch Bonus) nur am selben Tag, nach
// den Einheiten dieses Tags und vor dem Nachholen (Entscheidung 18. 12. 2026). `planned[i]` sind die Termine des Tags
// i (Mo = 0) nach Uhrzeit, `sessions[i]` die Einheiten und Aktivitäten des Tags.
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
			return !s.Activity && i == d && p.Routine != "" && p.Routine == s.Template
		},
		func(i, d int, p PlanDay, s SlotSession) bool { return !s.Activity && i == d && p.Kind == s.Kind },
		func(i, d int, p PlanDay, s SlotSession) bool {
			return s.Activity && i == d && !p.Optional && p.Kind == "ausdauer"
		},
		func(i, d int, p PlanDay, s SlotSession) bool {
			return s.Activity && i == d && p.Optional && p.Kind == "ausdauer"
		},
		func(i, d int, p PlanDay, s SlotSession) bool {
			return !s.Activity && i < d && !p.Optional && p.Kind == s.Kind
		},
		func(i, d int, p PlanDay, s SlotSession) bool {
			return !s.Activity && i > d && !p.Optional && p.Kind == s.Kind
		},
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

// SessionCounts entspricht countsFor in web/src/lib/today.js (L-S02, G): Eine Einheit zählt nach ihrer Art, außer sie
// ist erkennbar leer (kein Arbeitssatz, weniger als CountMin Minuten Cardio und eine bekannte Dauer unter CountMin).
// Gemeinsame Testfälle: testdata/session_counts.json.
func SessionCounts(kind string, durationMin float64, workSets int, cardioMin float64) bool {
	if kind != "kraft" && kind != "ausdauer" {
		return false
	}
	short := durationMin > 0 && durationMin < CountMin
	return workSets > 0 || cardioMin >= CountMin || !short
}

// countingSessions prüft je Einheit SessionCounts. Gelesen werden nur Anzahl der Arbeitssätze und Cardio-Minuten.
func (s *Service) countingSessions(list []*core.Record) (map[string]bool, error) {
	out := map[string]bool{}
	if len(list) == 0 {
		return out, nil
	}
	ids := make([]any, 0, len(list))
	for _, x := range list {
		ids = append(ids, x.Id)
	}
	var sets []struct {
		Session string `db:"session"`
		N       int    `db:"n"`
	}
	if err := s.app.DB().Select("session", "COUNT(*) AS n").From("set_logs").
		Where(dbx.In("session", ids...)).AndWhere(dbx.NewExp("COALESCE([[type]], '') = ''")).
		GroupBy("session").All(&sets); err != nil {
		return out, err
	}
	var cardio []struct {
		Session string  `db:"session"`
		Minutes float64 `db:"m"`
	}
	if err := s.app.DB().Select("session", "COALESCE(SUM([[minutes]]), 0) AS m").From("cardio_logs").
		Where(dbx.In("session", ids...)).GroupBy("session").All(&cardio); err != nil {
		return out, err
	}
	work := map[string]int{}
	for _, r := range sets {
		work[r.Session] = r.N
	}
	minutes := map[string]float64{}
	for _, r := range cardio {
		minutes[r.Session] = r.Minutes
	}
	for _, x := range list {
		out[x.Id] = SessionCounts(x.GetString("kind"), x.GetFloat("duration_min"), work[x.Id], minutes[x.Id])
	}
	return out, nil
}

// weekSessions sind die Einheiten der Woche ab `monday` je Tag; ob eine zählt, entscheidet SessionCounts.
func (s *Service) weekSessions(userID string, monday time.Time) ([7][]SlotSession, error) {
	var out [7][]SlotSession
	list, err := s.app.FindRecordsByFilter("sessions", "user = {:u} && started >= {:a} && started < {:b}", "started", 0, 0,
		dbx.Params{"u": userID, "a": dt(monday), "b": dt(monday.AddDate(0, 0, 7))})
	if err != nil {
		return out, err
	}
	counts, err := s.countingSessions(list)
	if err != nil {
		return out, err
	}
	for _, x := range list {
		i := weekDay(x.GetDateTime("started").Time(), monday)
		if i < 0 || i > 6 {
			continue
		}
		out[i] = append(out[i], SlotSession{Kind: x.GetString("kind"), Template: x.GetString("template"), Counts: counts[x.Id]})
	}
	// Sonstige Aktivitäten: nur Art, Stufe und Start, nie die Notiz
	var acts []struct {
		Kind      string  `db:"type"`
		Intensity string  `db:"intensity"`
		Started   string  `db:"started"`
		Duration  float64 `db:"duration_min"`
	}
	err = s.app.DB().Select("type", "intensity", "started", "duration_min").From("activities").
		Where(dbx.NewExp("[[user]] = {:u} AND [[started]] >= {:a} AND [[started]] < {:b}", dbx.Params{"u": userID, "a": dt(monday), "b": dt(monday.AddDate(0, 0, 7))})).
		OrderBy("started").All(&acts)
	if err != nil {
		return out, err
	}
	for _, a := range acts {
		t, perr := types.ParseDateTime(a.Started)
		if perr != nil {
			continue
		}
		i := weekDay(t.Time(), monday)
		if i < 0 || i > 6 {
			continue
		}
		short := a.Duration > 0 && a.Duration < CountMin
		out[i] = append(out[i], SlotSession{Kind: "ausdauer", Activity: true, Counts: ActivityCountsForWho(a.Kind, a.Intensity) && !short})
	}
	return out, nil
}

// weekDay: Kalendertag (0 = Montag) von t in der Zeitzone von `monday`, auch in der Woche der Zeitumstellung
// (Stunden / 24 läge dort um eine Stunde daneben).
func weekDay(t, monday time.Time) int {
	return dayIndex(t.In(monday.Location())) - dayIndex(monday)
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
