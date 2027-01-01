package push

import (
	"encoding/json"
	"regexp"
	"strconv"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// PlanDay ist ein geplanter Trainingstag: Wochentag (0 = Sonntag), Uhrzeit der Erinnerung, Art,
// dazu die Routine (templates.id, leer bei alten Einträgen) und ob der Tag nur Bonus ist. Fehlt `optional`, gilt
// wie im Client (`isOptional` in schedule.js) ein Ausdauertag als Bonus (ParseSettings, Korrektur A30).
// Ein falscher Typ (z. B. "routine": 5) macht wie bisher den ganzen Wert ungültig: Standardwerte.
type PlanDay struct {
	Day      int    `json:"day"`
	Time     string `json:"time"`
	Kind     string `json:"kind"`
	Routine  string `json:"routine"`
	Optional bool   `json:"optional"`
	// Once ist eine einmalige Änderung für eine Woche („Woche umplanen“, 8. 12. 2026): Week = Montag YYYY-MM-DD,
	// Day = Wochentag nur in dieser Woche bzw. Skip = diese Woche ausgelassen. Nil, wenn nicht gesetzt oder ungültig.
	Once *Once `json:"once,omitempty"`
	// Ahead sind vorgeplante Änderungen für kommende Wochen (Wochen-Ritual, 20. 12. 2026; `ahead` in schedule.js).
	// `Once` gilt zuerst; ein ungültiger Eintrag zählt nicht, macht aber nie den Plan ungültig.
	Ahead []Once `json:"-"`
}

// Once ist die einmalige Änderung eines Plan-Eintrags (wie `once` in schedule.js).
type Once struct {
	Week string
	Day  int // noDay = Tag bleibt (nur andere Uhrzeit, nur in `ahead`)
	Skip bool
	Time string // Uhrzeit nur in dieser Woche, nur in `ahead`; "" = wie geplant
}

const noDay = -1

var ymd = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

// parseOnce liest `once` tolerant: ein falscher Typ macht nur diese Änderung ungültig, nie den Plan.
func parseOnce(raw json.RawMessage) *Once {
	if len(raw) == 0 {
		return nil
	}
	var o struct {
		Week string          `json:"week"`
		Day  json.RawMessage `json:"day"`
		Skip json.RawMessage `json:"skip"`
	}
	if json.Unmarshal(raw, &o) != nil || !ymd.MatchString(o.Week) {
		return nil
	}
	if string(o.Skip) == "true" {
		return &Once{Week: o.Week, Skip: true}
	}
	var d int
	if json.Unmarshal(o.Day, &d) != nil || d < 0 || d > 6 || string(o.Day) != strconv.Itoa(d) {
		return nil
	}
	return &Once{Week: o.Week, Day: d}
}

// aheadMax: höchstens so viele vorgeplante Wochen liest der Server (AHEAD_MAX in schedule.js).
const aheadMax = 8

// parseAhead liest `ahead` tolerant: nur gültige Einträge mit Tag, Uhrzeit oder Auslassen, ein reines Zeitbudget ändert den Tag
// nicht und fällt hier weg.
func parseAhead(raw json.RawMessage) []Once {
	if len(raw) == 0 {
		return nil
	}
	var list []json.RawMessage
	if json.Unmarshal(raw, &list) != nil {
		return nil
	}
	var out []Once
	for _, item := range list {
		o := parseOnce(item)
		var t struct {
			Week string          `json:"week"`
			Time json.RawMessage `json:"time"`
		}
		var hm string
		if json.Unmarshal(item, &t) == nil && ymd.MatchString(t.Week) && json.Unmarshal(t.Time, &hm) == nil && hhmm.MatchString(hm) {
			if o == nil {
				o = &Once{Week: t.Week, Day: noDay}
			}
			o.Time = hm
		}
		if o != nil && len(out) < aheadMax {
			out = append(out, *o)
		}
	}
	return out
}

// change ist die Änderung für die Woche `week`: `Once` zuerst, sonst der Eintrag aus `Ahead`; nil = wie geplant.
func (p PlanDay) change(week string) *Once {
	if p.Once != nil && p.Once.Week == week {
		return p.Once
	}
	for i := range p.Ahead {
		if p.Ahead[i].Week == week {
			return &p.Ahead[i]
		}
	}
	return nil
}

// TermOn ist der Eintrag als Termin am Tag `date`, mit der Uhrzeit dieser Woche (planOn in schedule.js); false = an
// diesem Tag kein Termin.
func (p PlanDay) TermOn(date time.Time) (PlanDay, bool) {
	if d, ok := p.DayIn(date); !ok || d != int(date.Weekday()) {
		return p, false
	}
	if o := p.change(MondayKey(date)); o != nil && o.Time != "" {
		p.Time = o.Time
	}
	return p, true
}

// DayIn ist der Wochentag des Eintrags in der Woche von `local` nach einer einmaligen bzw. vorgeplanten Änderung;
// false = ausgelassen.
func (p PlanDay) DayIn(local time.Time) (int, bool) {
	o := p.change(MondayKey(local))
	if o == nil {
		return p.Day, true
	}
	if o.Skip {
		return 0, false
	}
	if o.Day == noDay {
		return p.Day, true
	}
	return o.Day, true
}

// MondayKey ist der Montag der Woche von `t` (in dessen Zeitzone) als YYYY-MM-DD.
func MondayKey(t time.Time) string {
	d := time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, t.Location())
	return d.AddDate(0, 0, -((int(d.Weekday()) + 6) % 7)).Format("2006-01-02")
}

// Settings entspricht users.notify. Fehlende Werte fallen auf DefaultSettings zurück.
type Settings struct {
	TZ       string `json:"tz"`
	Rest     bool   `json:"rest"`
	Reminder bool   `json:"reminder"`
	Upload   bool   `json:"upload"`
	Weekly   bool   `json:"weekly"`
	// Catchup: Mitteilung „Ausgefallenes nachholen“ am Morgen nach einem ausgefallenen Krafttag (Variante C, 8. 12. 2026);
	// Vorgabe aus (G), fehlt bei älteren Clients.
	Catchup bool      `json:"catchup"`
	Plan    []PlanDay `json:"plan"`
}

// WeeklyAt ist der Zeitpunkt des Wochenrückblicks (Ortszeit).
const (
	WeeklyDay  = time.Sunday
	WeeklyTime = "19:00"
)

var DefaultSettings = Settings{
	TZ:       "Europe/Vienna",
	Rest:     true,
	Reminder: true,
	Upload:   true,
	Weekly:   true,
	Plan: []PlanDay{
		{Day: 1, Time: "16:00", Kind: "kraft"},
		{Day: 3, Time: "08:00", Kind: "ausdauer", Optional: true},
		{Day: 5, Time: "16:00", Kind: "kraft"},
	},
}

// planIn liest einen Plan-Eintrag mit der Unterscheidung „optional fehlt“ (ältere Einträge) und „false“.
type planIn struct {
	Day      int             `json:"day"`
	Time     string          `json:"time"`
	Kind     string          `json:"kind"`
	Routine  string          `json:"routine"`
	Optional *bool           `json:"optional"`
	Once     json.RawMessage `json:"once"`
	Ahead    json.RawMessage `json:"ahead"`
}

var hhmm = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)

// ParseSettings liest users.notify; ungültige Einträge werden verworfen.
func ParseSettings(raw []byte) Settings {
	s := DefaultSettings
	s.Plan = append([]PlanDay(nil), DefaultSettings.Plan...)
	if len(raw) == 0 || string(raw) == "null" {
		return s
	}
	var in struct {
		TZ       *string   `json:"tz"`
		Rest     *bool     `json:"rest"`
		Reminder *bool     `json:"reminder"`
		Upload   *bool     `json:"upload"`
		Weekly   *bool     `json:"weekly"`
		Catchup  *bool     `json:"catchup"`
		Plan     *[]planIn `json:"plan"`
	}
	if json.Unmarshal(raw, &in) != nil {
		return s
	}
	if in.TZ != nil {
		if _, err := time.LoadLocation(*in.TZ); err == nil && *in.TZ != "" {
			s.TZ = *in.TZ
		}
	}
	for _, p := range []struct {
		src *bool
		dst *bool
	}{{in.Rest, &s.Rest}, {in.Reminder, &s.Reminder}, {in.Upload, &s.Upload}, {in.Weekly, &s.Weekly}, {in.Catchup, &s.Catchup}} {
		if p.src != nil {
			*p.dst = *p.src
		}
	}
	if in.Plan != nil {
		s.Plan = nil
		for _, d := range *in.Plan {
			if d.Day >= 0 && d.Day <= 6 && hhmm.MatchString(d.Time) && (d.Kind == "kraft" || d.Kind == "ausdauer") {
				optional := d.Kind == "ausdauer"
				if d.Optional != nil {
					optional = *d.Optional
				}
				s.Plan = append(s.Plan, PlanDay{Day: d.Day, Time: d.Time, Kind: d.Kind, Routine: d.Routine, Optional: optional, Once: parseOnce(d.Once), Ahead: parseAhead(d.Ahead)})
			}
		}
	}
	return s
}

func (s Settings) Location() *time.Location {
	loc, err := time.LoadLocation(s.TZ)
	if err != nil {
		return time.UTC
	}
	return loc
}

func userSettings(u *core.Record) Settings {
	return ParseSettings([]byte(u.GetString("notify")))
}
