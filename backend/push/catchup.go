package push

import (
	"math"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// CatchUpTime ist die Uhrzeit der Mitteilung „Ausgefallenes nachholen“ am Morgen nach einem ausgefallenen Krafttag
// (Variante C, 8. 12. 2026, G), gleich CATCHUP_TIME in web/src/lib/localNotify.js.
const CatchUpTime = "07:30"

var dayLong = []string{"Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"}

// CatchUp ist das Ergebnis der Erkennung: ausgefallener Krafttag, Name der Routine und Vorschlag („heute“, „morgen“,
// „am Donnerstag“). Missed nennt alle ausgefallenen Tage der Woche (YYYY-MM-DD).
type CatchUp struct {
	Label  string
	Name   string
	When   string
	Missed []string
}

// CatchUpDay ist ein Tag der Woche für FindCatchUp: geplante Einträge (nach `once`) und erfasste Einheiten.
type CatchUpDay struct {
	Planned   []PlanDay
	Sessions  int
	DoneKraft bool
	Paused    bool
}

// FindCatchUp rechnet wie catchUp in web/src/lib/today.js (alles G): `days` sind Montag bis Sonntag, `ti` der Index von
// heute, `first` der erste Tag des Kontos (Index, davor zählt nichts). Ausgefallen = Tag vor heute mit Krafttag zum
// Soll ohne Kraft-Einheit; eine Kraft-Einheit an einem Tag ohne Kraft-Plan holt einen nach. Frei = ab heute ohne
// Pause, Plan-Eintrag und Einheit. Vorschlag = erster freier Tag mit einem Tag Pause zu jedem anderen Krafttag, sonst der
// mit dem größten Abstand. Sonntags bzw. ohne freien Tag: ok = false.
func FindCatchUp(days [7]CatchUpDay, ti, first int, weekday func(i int) int) (miss int, when string, missed []int, ok bool) {
	if ti == 6 {
		return 0, "", nil, false
	}
	kraft := func(d CatchUpDay) int {
		n := 0
		for _, p := range d.Planned {
			if !p.Optional && p.Kind == "kraft" {
				n++
			}
		}
		return n
	}
	extra := 0
	for i, d := range days {
		if i < first {
			continue
		}
		if i < ti && kraft(d) > 0 && !d.DoneKraft {
			missed = append(missed, i)
		}
		if i <= ti && d.DoneKraft && kraft(d) == 0 {
			extra++
		}
	}
	if extra >= len(missed) {
		return 0, "", missed, false
	}
	miss = missed[extra]
	var kraftAt []int
	for i, d := range days {
		if i != miss && i >= first && (d.DoneKraft || (i >= ti && kraft(d) > 0)) {
			kraftAt = append(kraftAt, i)
		}
	}
	best, bestGap, pick := -1, -1, -1
	for i := ti; i < 7; i++ {
		d := days[i]
		if i < first || d.Paused || len(d.Planned) > 0 || d.Sessions > 0 {
			continue
		}
		gp, gn := math.Inf(1), math.Inf(1)
		for _, k := range kraftAt {
			if k < i && float64(i-k) < gp {
				gp = float64(i - k)
			}
			if k > i && float64(k-i) < gn {
				gn = float64(k - i)
			}
		}
		gap := int(math.Min(math.Min(gp, gn), 99))
		if pick < 0 && gap >= 2 {
			pick = i
		}
		if gap > bestGap {
			best, bestGap = i, gap
		}
	}
	if best < 0 {
		return 0, "", missed, false
	}
	if pick < 0 {
		pick = best
	}
	switch pick {
	case ti:
		when = "heute"
	case ti + 1:
		when = "morgen"
	default:
		when = "am " + dayLong[weekday(pick)]
	}
	return miss, when, missed, true
}

// catchUp prüft am Morgen, ob gestern ein Krafttag ausgefallen ist, und plant höchstens eine Mitteilung je
// ausgefallenem Tag (ref „catchup|<Tag>“, Art „reminder“: push_jobs.kind kennt keine eigene, so ohne Migration).
// Gezählt werden nur Einheiten am Server.
func (s *Service) catchUp(user *core.Record, set Settings, local time.Time) error {
	yesterday := dayStart(local).AddDate(0, 0, -1)
	ref := "catchup|" + yesterday.Format("2006-01-02")
	if exists, err := s.jobExists(user.Id, ref); err != nil || exists {
		return err
	}
	if s.liveRunning(user.Id, local) {
		return nil // L-G02: wer gerade trainiert, wird nicht ans Nachholen erinnert
	}
	monday := WeekStart(local)
	list, err := s.app.FindRecordsByFilter("sessions", "user = {:u} && started >= {:a} && started < {:b}", "", 0, 0,
		dbx.Params{"u": user.Id, "a": dt(monday), "b": dt(monday.AddDate(0, 0, 7))})
	if err != nil {
		return err
	}
	var days [7]CatchUpDay
	progress := []byte(user.GetString("progress"))
	for i := range days {
		date := monday.AddDate(0, 0, i)
		// pausierte Tage haben keinen Termin: nichts ausgefallen, kein Vorschlag (L-S07, tagesgenau seit 20. 12. 2026)
		if PausedDay(progress, date.Format("2006-01-02")) {
			days[i].Paused = true
			continue
		}
		for _, p := range set.Plan {
			if wd, ok := p.DayIn(date); ok && wd == int(date.Weekday()) {
				days[i].Planned = append(days[i].Planned, p)
			}
		}
	}
	for _, x := range list {
		i := int(x.GetDateTime("started").Time().In(local.Location()).Sub(monday).Hours() / 24)
		if i < 0 || i > 6 {
			continue
		}
		days[i].Sessions++
		if x.GetString("kind") == "kraft" {
			days[i].DoneKraft = true
		}
	}
	first := 0
	if created := user.GetDateTime("created"); !created.IsZero() {
		c := dayStart(created.Time().In(local.Location()))
		if c.After(monday) {
			first = int(math.Round(c.Sub(monday).Hours() / 24))
		}
	}
	ti := (int(local.Weekday()) + 6) % 7
	// Beginnt heute eine Pause, kommt kein Vorschlag zum Nachholen (31. 12. 2026)
	if days[ti].Paused {
		return nil
	}
	miss, when, missed, ok := FindCatchUp(days, ti, first, func(i int) int { return (i + 1) % 7 })
	if !ok || len(missed) == 0 || missed[len(missed)-1] != ti-1 {
		return nil
	}
	entry := PlanDay{}
	for _, p := range days[miss].Planned {
		if !p.Optional && p.Kind == "kraft" {
			entry = p
			break
		}
	}
	name := s.routineName(user.Id, entry.Routine)
	if name == "" {
		name = "Kraft"
	}
	_, err = s.Schedule(user.Id, "reminder", ref, local, CatchUpMessage(CatchUp{Label: dayLong[(miss+1)%7], Name: name, When: when}, local))
	return err
}
