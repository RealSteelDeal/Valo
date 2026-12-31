package push

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// RunScheduled läuft jede Minute: Trainingserinnerungen laut Plan, Nachholen, Wochenrückblick und Wiegen (L-W04).
func (s *Service) RunScheduled(now time.Time) error {
	subs, err := s.app.FindAllRecords("push_subscriptions")
	if err != nil {
		return err
	}
	seen := map[string]bool{}
	var errs []error
	for _, sub := range subs {
		uid := sub.GetString("user")
		if seen[uid] {
			continue
		}
		seen[uid] = true
		user, err := s.app.FindRecordById("users", uid)
		if err != nil {
			continue
		}
		set := userSettings(user)
		local := now.In(set.Location())
		hm := local.Format("15:04")
		if set.Reminder {
			// Vorlauf (L-N04): die Erinnerung kommt `remind_lead` Minuten vor der Planzeit; geprüft wird der Plantag.
			lead := RemindLead(user)
			at := local.Add(time.Duration(lead) * time.Minute)
			for _, p := range set.Plan {
				if day, ok := p.DayIn(at); ok && day == int(at.Weekday()) && p.Time == at.Format("15:04") {
					errs = append(errs, s.remind(user, set.Plan, p, at, lead))
				}
			}
		}
		if set.Catchup && hm == CatchUpTime {
			errs = append(errs, s.catchUp(user, set, local))
		}
		if set.Weekly && local.Weekday() == WeeklyDay && hm == WeeklyTime {
			errs = append(errs, s.weekly(user, local))
		}
		// Wochenplanung (20. 12. 2026): „Woche planen“ am eigenen Tag bzw. ohne Rückblick zu dessen Zeit; „Morgen geht’s
		// weiter“ am letzten Pausentag
		pr := ParsePlanRemind([]byte(user.GetString("plan_remind")))
		if pr.On && ((pr.Mode == "day" && int(local.Weekday()) == pr.Day && hm == pr.Time) || (pr.Mode == "review" && !set.Weekly && local.Weekday() == WeeklyDay && hm == WeeklyTime)) {
			errs = append(errs, s.planRemind(user, set, pr, local))
		}
		if set.Reminder && hm == PauseEndTime {
			errs = append(errs, s.pauseEnd(user, set, local))
		}
		if ParseWeigh([]byte(user.GetString("weigh_remind"))).Due(local) {
			errs = append(errs, s.weigh(user, local))
		}
	}
	return errors.Join(errs...)
}

func (s *Service) jobExists(userID, ref string) (bool, error) {
	_, err := s.app.FindFirstRecordByFilter("push_jobs", "user = {:u} && ref = {:r}", dbx.Params{"u": userID, "r": ref})
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	return err == nil, err
}

func dayStart(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, t.Location())
}

// routineName ist der Name der geplanten Routine, wenn sie dem Nutzer gehört und nicht gelöscht ist.
func (s *Service) routineName(userID, id string) string {
	if id == "" {
		return ""
	}
	r, err := s.app.FindRecordById("templates", id)
	if err != nil || r.GetString("user") != userID || r.GetBool("archived") {
		return ""
	}
	return r.GetString("name")
}

// RemindLead ist der Vorlauf der Erinnerung in Minuten (users.remind_lead, L-N04): 0, 30 oder 60, sonst 0.
func RemindLead(user *core.Record) int {
	switch v := user.GetInt("remind_lead"); v {
	case 30, 60:
		return v
	}
	return 0
}

// LiveFresh ist das Alter, bis zu dem eine laufende Einheit eine Erinnerung ersetzt ((G) wie L-G01: 3 h).
const LiveFresh = 3 * time.Hour

// liveRunning: Für das Konto läuft eine Einheit (live_sessions, L-G02), zuletzt geändert vor höchstens LiveFresh.
// Gelesen werden nur Kennung, beendete Kennungen und `updated`, nie der Inhalt der Einheit (`state`).
func (s *Service) liveRunning(userID string, now time.Time) bool {
	r, err := s.app.FindFirstRecordByFilter("live_sessions", "user = {:u}", dbx.Params{"u": userID})
	if err != nil || r == nil {
		return false
	}
	sid := r.GetString("sid")
	if sid == "" {
		return false
	}
	var ended []string
	_ = json.Unmarshal([]byte(r.GetString("ended")), &ended)
	for _, e := range ended {
		if e == sid {
			return false
		}
	}
	return now.Sub(r.GetDateTime("updated").Time()) <= LiveFresh
}

// remind plant die Erinnerung an den Termin `p` um `at` (Planzeit), außer in einer Pause, wenn der Termin schon
// erledigt ist (am Tag, nachgeholt oder vorgezogen; Termin-Modell L-S02, `slotOpen`) oder gerade eine Einheit läuft
// (L-N04). Mit Vorlauf geht sie sofort hinaus und nennt die Uhrzeit.
func (s *Service) remind(user *core.Record, plan []PlanDay, p PlanDay, at time.Time, lead int) error {
	ref := "reminder|" + at.Format("2006-01-02") + "|" + p.Time
	if exists, err := s.jobExists(user.Id, ref); err != nil || exists {
		return err
	}
	if open, err := s.slotOpen(user, plan, p, at); err != nil || !open {
		return err
	}
	now := at.Add(-time.Duration(lead) * time.Minute)
	if s.liveRunning(user.Id, now) {
		return nil
	}
	m := ReminderMessage(p.Kind, s.routineName(user.Id, p.Routine), p.Optional, at)
	if lead > 0 {
		m = WithPlanTime(m, p.Time)
	}
	_, err := s.Schedule(user.Id, "reminder", ref, now, m)
	return err
}

// Week fasst eine Trainingswoche für den Wochenrückblick zusammen.
type Week struct {
	Number    int
	Kraft     int
	KraftSoll int
	Sessions  int
	Zone2     float64
	Warm      float64 // nicht mehr gezählt (ein Topf seit 7. 12. 2026), bleibt 0
	Soll      int     // Ausdauer in Minuten
	Shoulder  float64 // Durchschnitt der Einheiten mit Wert (ohne shoulder_none); -1 ohne solche
	// NoShoulder: ohne „Schulter Ø“ im Text – Konten ab LegacyBefore (Freunde-Paket 5.5, D22), damit die Aussage der
	// Datenschutzseite „keine Gesundheitsangaben in Mitteilungen“ für sie stimmt; Bestandskonten behalten den Text.
	NoShoulder bool
	// Paused: die Woche war pausiert, ganz oder so weit, dass kein Soll blieb (Soll 0, Serie bleibt; Wochenplanung neu, 20. 12. 2026)
	Paused bool
}

// LegacyBefore ist der Stichtag der Bestandskonten, gleich LEGACY_BEFORE im Trainingsprofil des Clients
// (web/src/lib, Test in localNotify.test.js).
var LegacyBefore = time.Date(2026, 12, 4, 0, 0, 0, 0, time.UTC)

// LegacyAccount: Konto vor dem Stichtag angelegt; ohne lesbares created gilt es als Bestandskonto (wie isLegacyAccount).
func LegacyAccount(user *core.Record) bool {
	created := user.GetDateTime("created")
	return created.IsZero() || created.Time().Before(LegacyBefore)
}

func fmtNum(v float64, digits int) string {
	p := math.Pow(10, float64(digits))
	v = math.Round(v*p) / p
	s := fmt.Sprintf("%.*f", digits, v)
	if strings.Contains(s, ".") {
		s = strings.TrimRight(strings.TrimRight(s, "0"), ".")
	}
	return strings.Replace(s, ".", ",", 1)
}

// PhaseAt liefert die Phase, die am Montag weekStart galt (users.phase_log); vor dem ersten Wechsel "a".
func PhaseAt(raw []byte, weekStart time.Time) string {
	var log []struct {
		Phase string `json:"phase"`
		From  string `json:"from"`
	}
	_ = json.Unmarshal(raw, &log)
	sort.Slice(log, func(i, j int) bool { return log[i].From < log[j].From })
	key := weekStart.Format("2006-01-02")
	phase := "a"
	for _, e := range log {
		if e.From <= key && e.Phase != "" {
			phase = e.Phase
		}
	}
	return phase
}

// WeekStart ist Montag 0:00 Ortszeit der Woche von t.
func WeekStart(t time.Time) time.Time {
	d := dayStart(t)
	return d.AddDate(0, 0, -((int(d.Weekday()) + 6) % 7))
}

// GoalAt liefert das Wochen-Soll aus users.goal_log, das am Montag weekStart galt (letzter Eintrag mit from ≤ Montag).
// ok = false ohne passenden Eintrag; dann gilt der Rückfall über phase_log.
func GoalAt(raw []byte, weekStart time.Time) (kraft, zone2 int, ok bool) {
	var log []struct {
		From  string   `json:"from"`
		Kraft *float64 `json:"kraft"`
		Zone2 *float64 `json:"zone2"`
	}
	if json.Unmarshal(raw, &log) != nil {
		return 0, 0, false
	}
	sort.SliceStable(log, func(i, j int) bool { return log[i].From < log[j].From })
	key := weekStart.Format("2006-01-02")
	for _, e := range log {
		if !isoDate.MatchString(e.From) || e.Kraft == nil || e.Zone2 == nil || e.From > key {
			continue
		}
		kraft, zone2, ok = int(math.Round(*e.Kraft)), int(math.Round(*e.Zone2)), true
	}
	return kraft, zone2, ok
}

var isoDate = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

// cardioSoll ist das Ausdauer-Soll ohne goal_log: 2 × alle Cardio-Minuten (Aufwärmen und Ausdauer, ein Topf seit
// 7. 12. 2026) der Kraft-Vorlage mit Phasen in der Phase, die eigene Kopie vor der Standardvorlage, Vorlagen anderer
// Nutzer nie; gleich legacyZone2Soll in web/src/lib/stats.js.
func (s *Service) cardioSoll(userID, phase string) int {
	tpls, err := s.app.FindRecordsByFilter("templates", "kind = 'kraft' && (user = '' || user = {:u})", "-user,sort", 0, 0, dbx.Params{"u": userID})
	if err != nil {
		return 0
	}
	for _, t := range tpls {
		var phases []map[string]any
		if json.Unmarshal([]byte(t.GetString("phases")), &phases) != nil || len(phases) == 0 {
			continue
		}
		chosen := phases[0]
		for _, p := range phases {
			if p["key"] == phase {
				chosen = p
				break
			}
		}
		var blocks []struct {
			Items []struct {
				Exercise string `json:"exercise"`
				Seconds  any    `json:"seconds"`
			} `json:"items"`
		}
		_ = json.Unmarshal([]byte(t.GetString("blocks")), &blocks)
		sec := 0.0
		for _, b := range blocks {
			for _, it := range b.Items {
				if it.Exercise == "warm" || it.Exercise == "z2" {
					sec += phaseValue(it.Seconds, chosen)
				}
			}
		}
		return 2 * int(math.Round(sec/60))
	}
	return 0
}

var phaseExpr = regexp.MustCompile(`^phase\.([a-z_]+)(?:\*(\d+(?:\.\d+)?))?$`)

// phaseValue löst einen Wert im Format 1 auf wie resolveValue in web/src/lib/data.js (Zahl oder „phase.x*60“).
func phaseValue(v any, phase map[string]any) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case string:
		m := phaseExpr.FindStringSubmatch(x)
		if m == nil {
			return 0
		}
		base, ok := phase[m[1]].(float64)
		if !ok {
			return 0
		}
		if m[2] != "" {
			var f float64
			fmt.Sscan(m[2], &f)
			return base * f
		}
		return base
	}
	return 0
}

// SummarizeWeek berechnet die Woche, in der local liegt (Ortszeit), wie die Auswertung der App.
func (s *Service) SummarizeWeek(user *core.Record, local time.Time) (Week, error) {
	from := WeekStart(local)
	to := from.AddDate(0, 0, 7)
	_, num := from.ISOWeek()
	w := Week{Number: num, Shoulder: -1, NoShoulder: !LegacyAccount(user)}
	if kraft, zone2, ok := GoalAt([]byte(user.GetString("goal_log")), from); ok {
		w.KraftSoll, w.Soll = kraft, zone2
	} else if LegacyAccount(user) {
		w.KraftSoll, w.Soll = 2, s.cardioSoll(user.Id, PhaseAt([]byte(user.GetString("phase_log")), from))
	}
	// Neues Konto ohne goal_log (z. B. „Später“ im Onboarding): kein Soll statt des Rückfalls älterer Konten
	// (Korrektur A8, wie goalAt in goal.js)
	// Pausen (D2): ganz pausierte Woche ohne Soll, sonst ohne die eingefrorenen Abzüge
	pauseGoal(user, &w, from)
	sessions, err := s.app.FindRecordsByFilter("sessions", "user = {:u} && started >= {:a} && started < {:b}", "", 0, 0,
		dbx.Params{"u": user.Id, "a": dt(from), "b": dt(to)})
	if err != nil {
		return w, err
	}
	// Eine leer gestartete Einheit (SessionCounts) zählt nirgends: nicht als Einheit, nicht für Kraft, Ausdauer und
	// Schulterwert (wie weekSummary und currentWeek im Client, seit 19. 12. 2026).
	counts, err := s.countingSessions(sessions)
	if err != nil {
		return w, err
	}
	n := 0
	for _, x := range sessions {
		if counts[x.Id] {
			sessions[n] = x
			n++
		}
	}
	sessions = sessions[:n]
	w.Sessions = len(sessions)
	sum, rated := 0.0, 0
	for _, x := range sessions {
		if x.GetString("kind") == "kraft" {
			w.Kraft++
		}
		// shoulder_none = Schulterwert nicht angegeben (seit UX-Prüfung E2): zählt nicht in den Schnitt
		if !x.GetBool("shoulder_none") {
			sum += x.GetFloat("shoulder")
			rated++
		}
	}
	if rated > 0 {
		w.Shoulder = sum / float64(rated)
	} else if w.Sessions > 0 {
		w.NoShoulder = true
	}
	cardio, err := s.app.FindRecordsByFilter("cardio_logs", "session.user = {:u} && session.started >= {:a} && session.started < {:b}", "", 0, 0,
		dbx.Params{"u": user.Id, "a": dt(from), "b": dt(to)})
	if err != nil {
		return w, err
	}
	// Ausdauer = alle Cardio-Teile (ein Topf seit 7. 12. 2026, wie weekSummary in stats.js); zügige zählen doppelt
	// (seit 15. 12. 2026, BriskCardio)
	for _, c := range cardio {
		if !counts[c.GetString("session")] {
			continue
		}
		m := c.GetFloat("minutes")
		w.Zone2 += m
		if BriskCardio(c.GetString("device"), c.GetString("role"), c.GetString("phase"), c.GetFloat("speed_kmh"), c.GetFloat("incline_pct"), c.GetFloat("watts"), c.GetFloat("spm")) {
			w.Zone2 += m
		}
	}
	outside, err := s.outsideMinutes(user.Id, from, to)
	if err != nil {
		return w, err
	}
	w.Zone2 += outside
	return w, nil
}

// outsideMET ist der MET-Wert je Art und Stufe einer Aktivität außerhalb des Studios, wie OUTSIDE in
// web/src/lib/energy.js (2024 Adult Compendium, erster Code der Stufe; Zuordnung der Stufen (G)).
// „sonstiges“ hat keinen Wert.
var outsideMET = map[string]map[string]float64{
	"gehen":     {"leicht": 2.8, "mittel": 3.8, "anstrengend": 4.8},
	"rad":       {"leicht": 4.3, "mittel": 7.0, "anstrengend": 9.0},
	"laufen":    {"leicht": 6.0, "mittel": 7.5, "anstrengend": 10.5},
	"schwimmen": {"leicht": 5.3, "mittel": 5.8, "anstrengend": 8.0},
	"wandern":   {"leicht": 3.8, "mittel": 5.3, "anstrengend": 6.0},
}

// ActivityCountsForWho entspricht countsForWho in web/src/lib/activity.js: Eine Aktivität zählt zu den 150 min der
// WHO ab mittlerer Intensität, also ab 3 MET; ohne MET-Wert („sonstiges“) nach der relativen Skala erst ab „mittel“
// (WHO 2020, Glossar). Gemeinsame Testfälle: testdata/weekly_activities.json.
func ActivityCountsForWho(kind, intensity string) bool {
	if intensity != "leicht" && intensity != "mittel" && intensity != "anstrengend" {
		return false
	}
	if met, ok := outsideMET[kind][intensity]; ok {
		return met >= 3
	}
	return kind == "sonstiges" && intensity != "leicht"
}

// outsideMinutes summiert die Minuten der zählenden Aktivitäten außerhalb des Studios in [from, to). Gelesen werden
// nur Art, Stufe und Dauer – nie die Notiz.
func (s *Service) outsideMinutes(userID string, from, to time.Time) (float64, error) {
	var rows []struct {
		Kind      string  `db:"type"`
		Intensity string  `db:"intensity"`
		Minutes   float64 `db:"duration_min"`
	}
	err := s.app.DB().Select("type", "intensity", "duration_min").From("activities").
		Where(dbx.NewExp("[[user]] = {:u} AND [[started]] >= {:a} AND [[started]] < {:b}", dbx.Params{"u": userID, "a": dt(from), "b": dt(to)})).
		All(&rows)
	sum := 0.0
	for _, r := range rows {
		if ActivityCountsForWho(r.Kind, r.Intensity) {
			sum += r.Minutes
			if ActivityBrisk(r.Kind, r.Intensity) {
				sum += r.Minutes
			}
		}
	}
	return sum, err
}

// ActivityBrisk entspricht isBriskActivity in web/src/lib/brisk.js: Eine zählende Aktivität zählt doppelt bei der
// Stufe „anstrengend“ (relative Skala der WHO 2020, 7–8 von 10; 75 min anstrengend ≈ 150 min mittel).
// Gemeinsame Testfälle: testdata/weekly_brisk.json.
func ActivityBrisk(kind, intensity string) bool {
	return intensity == "anstrengend" && ActivityCountsForWho(kind, intensity)
}

// BriskCardio entspricht isBriskCardio in web/src/lib/brisk.js: Ein Cardio-Teil mit Rolle Ausdauer zählt doppelt,
// wenn sein eingetragener Gerätewert nach cardioMet (web/src/lib/energy.js, 2024 Adult Compendium) mindestens 6 MET
// ergibt (WHO 2020: „vigorous“ ab 6 MET). Hier nur die daraus errechneten Schwellen je Gerät, mit derselben Rundung
// (Tempo auf 0,1 km/h, Watt und Schritte/min ganz); Wert je Gerät und Rollenregel sind Setzungen der App (G).
// Gemeinsame Testfälle: testdata/weekly_brisk.json.
func BriskCardio(device, role, phase string, speed, incline, watts, spm float64) bool {
	if role != "warm" && role != "main" && role != "cool" {
		role = "main"
		if phase == "aufwaermen" {
			role = "warm"
		}
	}
	if role != "main" {
		return false
	}
	v := math.Round(speed*10) / 10
	w := math.Round(watts)
	switch device {
	case "laufen", "laufband_laufen":
		return speed > 0 && v >= 6.4 // 12028 · 6,5 MET ab 4,0 mph
	case "laufband_gehen", "laufband":
		if incline >= 1 { // Steigung ab 1 % überdeckt das Tempo: 17035 · 7,0 MET über 5 %
			return incline > 5
		}
		return speed > 0 && v >= 7.2 // 17364 · 6,8 MET ab 4,5 mph
	case "gehen":
		return speed > 0 && v >= 7.2 // 17230 · 7,0 MET ab 4,5 mph
	case "rad":
		return watts > 0 && w >= 90 // 01220 · 6,0 MET
	case "rudern":
		return watts > 0 && w >= 100 // 02072 · 7,5 MET
	case "crosstrainer":
		return spm > 0 && math.Round(spm) >= 150 // 02049 · 9,0 MET „vigorous effort“ (Grenze selbst G)
	}
	return false
}

func (s *Service) weekly(user *core.Record, local time.Time) error {
	_, num := WeekStart(local).ISOWeek()
	year, _ := WeekStart(local).ISOWeek()
	ref := fmt.Sprintf("weekly|%d-W%02d", year, num)
	if exists, err := s.jobExists(user.Id, ref); err != nil || exists {
		return err
	}
	w, err := s.SummarizeWeek(user, local)
	if err != nil {
		return err
	}
	m := WithWeekAhead(WeeklyMessage(w), userAhead(user, WeekStart(local).AddDate(0, 0, 7)))
	// „Mit dem Rückblick“ (Vorgabe): die Planung der nächsten Woche als ein Satz am Rückblick, keine zweite Mitteilung
	if pr := ParsePlanRemind([]byte(user.GetString("plan_remind"))); pr.Mode == "review" {
		if _, _, ok := planDue(user, userSettings(user), pr, PlanWeek(local)); ok {
			m = WithPlanAppend(m, PlanWeek(local))
		}
	}
	_, err = s.Schedule(user.Id, "weekly", ref, local, m)
	return err
}
