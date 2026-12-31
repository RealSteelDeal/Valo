package push

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Wochenplanung neu (Lukas 20. 12. 2026, docs/konzepte/wochenplan-pause.md): Pausen auf den Tag genau mit
// eingefrorenen Abzügen vom Soll, Erinnerung „Woche planen“ und „Pause endet morgen“. Gleiche Regeln wie
// web/src/lib/progressField.js, planRemind.js und localNotify.js. Alle Regeln (G).

type pauseSpan struct {
	From, To string
	Off      map[string]struct{ Kraft, Zone2 int }
}

// pauseSpans liest users.progress tolerant: `breaks` (auf den Tag genau) und `pauses` (ganze Wochen älterer Stände
// und Spiegel der neuen). Ungültige Einträge zählen nicht; ein Spiegel deckt nur Tage, die seine Pause ohnehin deckt.
func pauseSpans(raw []byte) []pauseSpan {
	var v struct {
		Pauses []json.RawMessage `json:"pauses"`
		Breaks []json.RawMessage `json:"breaks"`
	}
	if len(raw) == 0 || json.Unmarshal(raw, &v) != nil {
		return nil
	}
	var out []pauseSpan
	read := func(list []json.RawMessage, withOff bool) {
		for _, item := range list {
			var p struct {
				From string          `json:"from"`
				To   string          `json:"to"`
				Off  json.RawMessage `json:"off"`
			}
			if json.Unmarshal(item, &p) != nil || !ymd.MatchString(p.From) || !ymd.MatchString(p.To) || p.To < p.From {
				continue
			}
			sp := pauseSpan{From: p.From, To: p.To}
			if withOff {
				sp.Off = parseOff(p.Off)
			}
			out = append(out, sp)
		}
	}
	read(v.Pauses, false)
	read(v.Breaks, true)
	return out
}

func parseOff(raw json.RawMessage) map[string]struct{ Kraft, Zone2 int } {
	var m map[string]json.RawMessage
	if len(raw) == 0 || json.Unmarshal(raw, &m) != nil {
		return nil
	}
	out := map[string]struct{ Kraft, Zone2 int }{}
	for k, item := range m {
		var o struct {
			Kraft json.RawMessage `json:"kraft"`
			Zone2 json.RawMessage `json:"zone2"`
		}
		day, err := time.Parse("2006-01-02", k)
		if err != nil || day.Weekday() != time.Monday || json.Unmarshal(item, &o) != nil {
			continue
		}
		num := func(r json.RawMessage, max int) int {
			var n int
			if json.Unmarshal(r, &n) != nil || n < 0 || n > max {
				return 0
			}
			return n
		}
		out[k] = struct{ Kraft, Zone2 int }{num(o.Kraft, 14), num(o.Zone2, 3000)}
	}
	return out
}

// PausedDay: der Tag `key` (YYYY-MM-DD) liegt in einer Pause (pausedDay in progressField.js).
func PausedDay(raw []byte, key string) bool {
	for _, p := range pauseSpans(raw) {
		if p.From <= key && key <= p.To {
			return true
		}
	}
	return false
}

// PausedWeek: die ganze Woche Mo–So ab `monday` (YYYY-MM-DD) ist pausiert (pausedWeek in progressField.js).
func PausedWeek(raw []byte, monday string) bool {
	m, err := time.Parse("2006-01-02", monday)
	if err != nil {
		return false
	}
	spans := pauseSpans(raw)
	for i := 0; i < 7; i++ {
		k := m.AddDate(0, 0, i).Format("2006-01-02")
		in := false
		for _, p := range spans {
			if p.From <= k && k <= p.To {
				in = true
				break
			}
		}
		if !in {
			return false
		}
	}
	return true
}

// BreakOff sind die eingefrorenen Abzüge vom Soll der Woche `monday` aus allen Pausen (offOf in progressField.js).
func BreakOff(raw []byte, monday string) (kraft, zone2 int) {
	for _, p := range pauseSpans(raw) {
		if o, ok := p.Off[monday]; ok {
			kraft += o.Kraft
			zone2 += o.Zone2
		}
	}
	return
}

// pauseGoal zieht die Pausen vom Soll der Woche ab `from` ab (breakGoal in progressField.js): ganz pausiert = kein Soll
// und `Paused`, sonst ohne die eingefrorenen Abzüge, nie unter 0 (bleibt so kein Soll, auch `Paused`). Nur die Zahlen gehen in den Rückblick, nie Zeiträume.
func pauseGoal(user *core.Record, w *Week, from time.Time) {
	applyPause([]byte(user.GetString("progress")), w, from.Format("2006-01-02"))
}

func applyPause(progress []byte, w *Week, key string) {
	if PausedWeek(progress, key) {
		w.Paused, w.KraftSoll, w.Soll = true, 0, 0
		return
	}
	k, z := BreakOff(progress, key)
	w.KraftSoll, w.Soll = max(0, w.KraftSoll-k), max(0, w.Soll-z)
	// teilweise pausiert und dadurch kein Soll mehr: im Rückblick wie eine Pause-Woche, nicht „keine Einheit“
	w.Paused = (k > 0 || z > 0) && w.KraftSoll == 0 && w.Soll == 0
}

// PlanRemind ist die Erinnerung „Woche planen“ (users.plan_remind): Mode "review" hängt sie an den Wochenrückblick
// (So 19:00, ohne Rückblick eigene Mitteilung zur selben Zeit), "day" kommt am Tag `Day` (0 = So, 1 = Mo, 6 = Sa) um
// `Time`. Done = Montag der zuletzt festgelegten Woche („Woche festlegen“ im Ritual).
type PlanRemind struct {
	On   bool
	Mode string
	Day  int
	Time string
	Done string
}

// PlanRemindDefault: an, mit dem Rückblick (Lukas 20. 12. 2026, D4).
var PlanRemindDefault = PlanRemind{On: true, Mode: "review", Day: 0, Time: WeeklyTime}

// ParsePlanRemind liest users.plan_remind tolerant wie validPlanRemind in web/src/lib/planRemind.js: fehlt das Feld,
// gilt die Vorgabe; ein falscher Wert fällt auf die Vorgabe zurück.
func ParsePlanRemind(raw []byte) PlanRemind {
	r := PlanRemindDefault
	var in struct {
		On   json.RawMessage `json:"on"`
		Mode string          `json:"mode"`
		Day  json.RawMessage `json:"day"`
		Time string          `json:"time"`
		Done string          `json:"done"`
	}
	if len(raw) == 0 || string(raw) == "null" || json.Unmarshal(raw, &in) != nil {
		return r
	}
	if string(in.On) == "false" {
		r.On = false
	}
	if in.Mode == "day" {
		r.Mode = "day"
	}
	switch string(in.Day) {
	case "0", "1", "6":
		r.Day = int(in.Day[0] - '0')
	}
	if hhmm.MatchString(in.Time) {
		r.Time = in.Time
	}
	if ymd.MatchString(in.Done) {
		r.Done = in.Done
	}
	return r
}

// PlanWeek ist der Montag der Woche, die eine Erinnerung zu `local` meint: am Montag diese, sonst die nächste.
func PlanWeek(local time.Time) time.Time {
	if local.Weekday() == time.Monday {
		return WeekStart(local)
	}
	return WeekStart(local).AddDate(0, 0, 7)
}

var dayShort = [7]string{"So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"}

// PlanDays sind die Termine der Woche ab `monday` ohne pausierte Tage als „Mo Kraft · Mi Ausdauer · Sa Bonus“ und
// ihre Anzahl (planDaysText in planRemind.js). Nur Art und Tag, nie Routinennamen oder Gesundheitsangaben.
func PlanDays(plan []PlanDay, monday time.Time, progress []byte) (string, int) {
	var parts []string
	for _, t := range weekTerms(plan, monday, progress) {
		parts = append(parts, t.day+" "+t.word)
	}
	return strings.Join(parts, " · "), len(parts)
}

// WeekAhead ist der Ausblick im Wochenrückblick, nach Art gebündelt: „Mo und Fr Kraft, Mi Ausdauer“; "" ohne Termin
// (weekAheadText in planRemind.js).
func WeekAhead(plan []PlanDay, monday time.Time, progress []byte) string {
	terms := weekTerms(plan, monday, progress)
	var out []string
	for _, word := range []string{"Kraft", "Ausdauer", "Bonus"} {
		var days []string
		for _, t := range terms {
			if t.word == word && !slices.Contains(days, t.day) {
				days = append(days, t.day)
			}
		}
		switch n := len(days); n {
		case 0:
		case 1:
			out = append(out, days[0]+" "+word)
		default:
			out = append(out, strings.Join(days[:n-1], ", ")+" und "+days[n-1]+" "+word)
		}
	}
	return strings.Join(out, ", ")
}

// userAhead ist der Ausblick auf die Woche ab `monday` aus Plan und Pausen des Kontos.
func userAhead(user *core.Record, monday time.Time) string {
	return WeekAhead(userSettings(user).Plan, monday, []byte(user.GetString("progress")))
}

type term struct{ day, word string }

func weekTerms(plan []PlanDay, monday time.Time, progress []byte) []term {
	var out []term
	for i, list := range weekPlan(plan, monday) {
		date := monday.AddDate(0, 0, i)
		if PausedDay(progress, date.Format("2006-01-02")) {
			continue
		}
		for _, p := range list {
			word := "Kraft"
			if p.Kind == "ausdauer" {
				word = "Ausdauer"
				if p.Optional {
					word = "Bonus"
				}
			}
			out = append(out, term{dayShort[date.Weekday()], word})
		}
	}
	return out
}

func termine(n int) string {
	if n == 1 {
		return "1 Termin steht"
	}
	return fmt.Sprintf("%d Termine stehen", n)
}

// PlanMessage ist die eigene Mitteilung „Woche planen“ am Tag `day` für die Woche ab `monday`.
func PlanMessage(days string, n int, monday, day time.Time) Message {
	_, kw := monday.ISOWeek()
	return pick(planTexts, dayIndex(day)).message("/plan/woche", "{tage}", days, "{termine}", termine(n), "{kw}", fmt.Sprint(kw))
}

// WithWeekAhead hängt den Ausblick an den Wochenrückblick (Lukas 31. 12. 2026); ohne Termine bleibt er, wie er ist.
func WithWeekAhead(m Message, days string) Message {
	if days != "" {
		m.Body += strings.ReplaceAll(weekAhead, "{tage}", days)
	}
	return m
}

// WithPlanAppend hängt die Planung an den Wochenrückblick (Vorgabe „Mit dem Rückblick“): ein Satz, Tipp ins Ritual.
func WithPlanAppend(m Message, monday time.Time) Message {
	_, kw := monday.ISOWeek()
	m.Body += strings.ReplaceAll(planAppend, "{kw}", fmt.Sprint(kw))
	m.URL = "/plan/woche"
	return m
}

// PauseEndMessage ist der Text „Morgen geht’s weiter“ am letzten Pausentag (W4) für den ersten Pflicht-Termin von
// morgen; Routinenname als Anzeigename (M-13), ohne Routine „Kraft“ bzw. „Ausdauer“.
func PauseEndMessage(kind, name, hm string) Message {
	t, fallback := pauseEndKraft, "Kraft"
	if kind == "ausdauer" {
		t, fallback = pauseEndAusdauer, "Ausdauer"
	}
	name = RoutineLabel(name, RoutineLabelOpts{})
	if name == "" {
		name = fallback
	}
	return t.message("/", "{name}", name, "{time}", hm)
}

// PauseEndsToday: heute ist der letzte Tag einer Pause, morgen gilt wieder der Plan (pauseEndsToday in planRemind.js).
func PauseEndsToday(raw []byte, local time.Time) bool {
	today := local.Format("2006-01-02")
	tomorrow := dayStart(local).AddDate(0, 0, 1).Format("2006-01-02")
	return PausedDay(raw, today) && !PausedDay(raw, tomorrow)
}

// planDue: Soll die Planung für die Woche ab `monday` erinnern? Nicht, wenn sie schon festgelegt oder ganz pausiert
// ist oder keinen Termin hat.
func planDue(user *core.Record, set Settings, r PlanRemind, monday time.Time) (string, int, bool) {
	key := monday.Format("2006-01-02")
	if !r.On || r.Done == key {
		return "", 0, false
	}
	progress := []byte(user.GetString("progress"))
	if PausedWeek(progress, key) {
		return "", 0, false
	}
	days, n := PlanDays(set.Plan, monday, progress)
	return days, n, n > 0
}

// planRemind plant die eigene Mitteilung „Woche planen“ (ref plan|<Montag>, Art „reminder“: push_jobs.kind kennt
// keine eigene, so ohne Migration), höchstens einmal je Woche.
func (s *Service) planRemind(user *core.Record, set Settings, r PlanRemind, local time.Time) error {
	monday := PlanWeek(local)
	ref := "plan|" + monday.Format("2006-01-02")
	if exists, err := s.jobExists(user.Id, ref); err != nil || exists {
		return err
	}
	days, n, ok := planDue(user, set, r, monday)
	if !ok {
		return nil
	}
	_, err := s.Schedule(user.Id, "reminder", ref, local, PlanMessage(days, n, monday, local))
	return err
}

// pauseEnd plant „Morgen geht’s weiter“ am letzten Pausentag um PauseEndTime (ref pauseend|<Tag>), nur wenn morgen
// ein Pflicht-Termin ansteht (sonst gibt es nichts anzukündigen).
func (s *Service) pauseEnd(user *core.Record, set Settings, local time.Time) error {
	ref := "pauseend|" + local.Format("2006-01-02")
	if exists, err := s.jobExists(user.Id, ref); err != nil || exists {
		return err
	}
	if !PauseEndsToday([]byte(user.GetString("progress")), local) {
		return nil
	}
	p, ok := firstDue(set.Plan, dayStart(local).AddDate(0, 0, 1))
	if !ok {
		return nil
	}
	_, err := s.Schedule(user.Id, "reminder", ref, local, PauseEndMessage(p.Kind, s.routineName(user.Id, p.Routine), p.Time))
	return err
}

// firstDue ist der früheste Pflicht-Termin am Tag `day` (nach Umplanen und Vorplanen).
func firstDue(plan []PlanDay, day time.Time) (PlanDay, bool) {
	var best PlanDay
	found := false
	for _, p := range plan {
		if d, ok := p.DayIn(day); ok && d == int(day.Weekday()) && !p.Optional && (!found || p.Time < best.Time) {
			best, found = p, true
		}
	}
	return best, found
}

// PauseEndTime: „Morgen geht’s weiter“ am Vorabend (G).
const PauseEndTime = "18:00"
