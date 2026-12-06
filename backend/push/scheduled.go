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

// RunScheduled läuft jede Minute: Trainingserinnerungen laut Plan und Wochenrückblick.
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
			for _, p := range set.Plan {
				if p.Day == int(local.Weekday()) && p.Time == hm {
					errs = append(errs, s.remind(user, p, local))
				}
			}
		}
		if set.Weekly && local.Weekday() == WeeklyDay && hm == WeeklyTime {
			errs = append(errs, s.weekly(user, local))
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

// ReminderMessage ist der Text der Trainingserinnerung; mit Routinenname „Heute: <Name>“. „Optional:“ nur an einem
// Ausdauertag, der als Bonus nicht zum Soll zählt (Korrektur A30; Text wie reminderMessage in localNotify.js).
func ReminderMessage(kind, name string, optional bool) Message {
	m := Message{Title: "Heute ist Krafttag", Body: "Noch keine Einheit erfasst. Tippen, um zu starten.", URL: "/"}
	if kind == "ausdauer" {
		m.Title = "Heute ist Ausdauertag"
		m.Body = "Zone 2 nach Plan. Tippen, um die Einheit zu starten."
		if optional {
			m.Body = "Optional: " + m.Body
		}
	}
	if name != "" {
		m.Title = "Heute: " + name
	}
	return m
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

func (s *Service) remind(user *core.Record, p PlanDay, local time.Time) error {
	ref := "reminder|" + local.Format("2006-01-02") + "|" + p.Time
	if exists, err := s.jobExists(user.Id, ref); err != nil || exists {
		return err
	}
	from := dayStart(local)
	n, err := s.countSessions(user.Id, from, from.AddDate(0, 0, 1))
	if err != nil || n > 0 {
		return err
	}
	_, err = s.Schedule(user.Id, "reminder", ref, local, ReminderMessage(p.Kind, s.routineName(user.Id, p.Routine), p.Optional))
	return err
}

func (s *Service) countSessions(userID string, from, to time.Time) (int, error) {
	list, err := s.app.FindRecordsByFilter("sessions", "user = {:u} && started >= {:a} && started < {:b}", "", 0, 0,
		dbx.Params{"u": userID, "a": dt(from), "b": dt(to)})
	return len(list), err
}

// Week fasst eine Trainingswoche für den Wochenrückblick zusammen.
type Week struct {
	Number    int
	Kraft     int
	KraftSoll int
	Sessions  int
	Zone2     float64
	Warm      float64 // übriges Cardio (Aufwärmen, Cool-down, Cardio ohne Zone 2) plus zählende Aktivitäten außerhalb
	Soll      int     // Zone 2 in Minuten
	Shoulder  float64 // Durchschnitt; -1 ohne Einheit
	// NoShoulder: ohne „Schulter Ø“ im Text – Konten ab LegacyBefore (Freunde-Paket 5.5, D22), damit die Aussage der
	// Datenschutzseite „keine Gesundheitsangaben in Mitteilungen“ für sie stimmt; Bestandskonten behalten den Text.
	NoShoulder bool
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

// WeeklyMessage ist der Text des Wochenrückblicks.
func WeeklyMessage(w Week) Message {
	m := Message{Title: fmt.Sprintf("Wochenrückblick KW %d", w.Number), URL: "/auswertung"}
	if w.Sessions == 0 {
		m.Body = "Diese Woche keine Einheit erfasst. Neue Woche, neuer Anlauf."
		return m
	}
	kraft := fmt.Sprintf("Kraft %d/%d", w.Kraft, w.KraftSoll)
	if w.KraftSoll == 0 {
		kraft = fmt.Sprintf("Kraft %d", w.Kraft)
	}
	zone2 := fmt.Sprintf("Zone 2 %s/%d min", fmtNum(w.Zone2, 0), w.Soll)
	if w.Soll == 0 {
		zone2 = fmt.Sprintf("Zone 2 %s min", fmtNum(w.Zone2, 0))
	}
	m.Body = fmt.Sprintf("%s · %s · Weiteres Cardio %s min", kraft, zone2, fmtNum(w.Warm, 0))
	if !w.NoShoulder {
		m.Body += " · Schulter Ø " + fmtNum(w.Shoulder, 1)
	}
	return m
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

// cardioSoll ist das Zone-2-Soll ohne goal_log: 2 × cardio_min der Phase aus der Kraft-Vorlage mit Phasen,
// die eigene Kopie vor der Standardvorlage, Vorlagen anderer Nutzer nie (wie das alte Client-Soll).
func (s *Service) cardioSoll(userID, phase string) int {
	tpls, err := s.app.FindRecordsByFilter("templates", "kind = 'kraft' && (user = '' || user = {:u})", "-user,sort", 0, 0, dbx.Params{"u": userID})
	if err != nil {
		return 0
	}
	for _, t := range tpls {
		var phases []struct {
			Key       string  `json:"key"`
			CardioMin float64 `json:"cardio_min"`
		}
		if json.Unmarshal([]byte(t.GetString("phases")), &phases) != nil || len(phases) == 0 {
			continue
		}
		for _, p := range phases {
			if p.Key == phase {
				return int(2 * p.CardioMin)
			}
		}
		return int(2 * phases[0].CardioMin)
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
	sessions, err := s.app.FindRecordsByFilter("sessions", "user = {:u} && started >= {:a} && started < {:b}", "", 0, 0,
		dbx.Params{"u": user.Id, "a": dt(from), "b": dt(to)})
	if err != nil {
		return w, err
	}
	w.Sessions = len(sessions)
	sum := 0.0
	for _, x := range sessions {
		if x.GetString("kind") == "kraft" {
			w.Kraft++
		}
		sum += x.GetFloat("shoulder")
	}
	if w.Sessions > 0 {
		w.Shoulder = sum / float64(w.Sessions)
	}
	cardio, err := s.app.FindRecordsByFilter("cardio_logs", "session.user = {:u} && session.started >= {:a} && session.started < {:b}", "", 0, 0,
		dbx.Params{"u": user.Id, "a": dt(from), "b": dt(to)})
	if err != nil {
		return w, err
	}
	for _, c := range cardio {
		switch c.GetString("phase") {
		case "ausdauer":
			w.Zone2 += c.GetFloat("minutes")
		case "aufwaermen":
			w.Warm += c.GetFloat("minutes")
		}
	}
	outside, err := s.outsideMinutes(user.Id, from, to)
	if err != nil {
		return w, err
	}
	w.Warm += outside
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
		}
	}
	return sum, err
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
	_, err = s.Schedule(user.Id, "weekly", ref, local, WeeklyMessage(w))
	return err
}
