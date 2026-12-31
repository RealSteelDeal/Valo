// Package live legt den Stand der laufenden Einheit am Server ab, damit ein anderes Gerät sie fortsetzen kann
// (Entscheidung Lukas 14. 12. 2026, „Fließend mitnehmen“; Konzept docs/konzepte/einheit-geraete.md). Collection
// `live_sessions` ohne API-Regeln (Migration *_live_sessions.js), je Konto ein Datensatz.
//
//   - GET /api/live: aktueller Stand { sid, rev, state, ended, device, wid, updated } (ohne Datensatz rev 0).
//   - PUT /api/live { sid, base, state, device, wid }: speichert nur, wenn `base` der Stand am Server ist (`rev`),
//     sonst 409 `live_conflict` mit dem Stand am Server; ist `sid` schon beendet, 409 `live_ended`. Ersetzt eine
//     andere laufende Einheit (das Gerät hat sie gesehen, sonst stimmte `base` nicht), landet deren `sid` in `ended`.
//   - POST /api/live/end { sid, rev, device?, saved?, at? }: Einheit beendet (gespeichert oder verworfen); `sid` kommt
//     nach `ended`, läuft sie gerade, wird `state` geleert. Abschließen gewinnt immer; war `rev` (Stand des beendenden
//     Geräts) älter als der am Server, kommt `sid` zusätzlich nach `stale`: ein Gerät mit dem neueren Stand fragt dann,
//     statt still zu verwerfen. Mit `device` (L-E21) merkt sich der Server Gerät, gespeichert/verworfen und Zeitpunkt
//     (`at` des Geräts, nie in der Zukunft und höchstens 7 Tage zurück, sonst jetzt) in `last_end`.
//
// Seit 31. 12. 2026 leert `Cleanup` nachts Stände, die seit 7 Tagen niemand geändert hat (N12).
//
// Konten ab dem Stichtag ohne Einwilligung A speichern nichts (gleiche Prüfung wie backend/account). Logs nennen nur
// Konto-ID und Status, nie Inhalte. Grenzen (G): 1200 Schreibvorgänge je Konto und Stunde, Stand bis 380 000 Byte.
package live

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"slices"
	"time"
	"unicode/utf8"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/types"

	"valo/limit"
)

const (
	Collection    = "live_sessions"
	MaxStateBytes = 380000
	MaxEnded      = 20
	HourLimit     = 1200
	// IdleAge: So lange nach der letzten Änderung wird der Stand einer liegengebliebenen Einheit geleert (G). Andere
	// Geräte übernehmen sie schon nach 24 Stunden nicht mehr (ADOPT_MAX_MS in liveMerge.js).
	IdleAge   = 7 * 24 * time.Hour
	bodyLimit = MaxStateBytes + 4096
)

const (
	msgConsent  = "Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen."
	msgInvalid  = "Der Stand der Einheit ist ungültig."
	msgTooLarge = "Die Einheit ist zu groß für den Abgleich mit anderen Geräten. Auf diesem Gerät läuft sie normal weiter."
	msgRate     = "Zu viele Abgleiche – in einer Stunde noch einmal versuchen."
	msgConflict = "Die Einheit wurde auf einem anderen Gerät geändert."
	msgEnded    = "Die Einheit wurde auf einem anderen Gerät beendet."
)

var (
	sidRe = regexp.MustCompile(`^[0-9A-Za-z-]{1,40}$`)
	widRe = regexp.MustCompile(`^[0-9a-z]{1,20}$`)
)

// ConsentFunc: Das Konto darf Daten am Server ablegen (account.ConsentOK).
type ConsentFunc func(app core.App, user *core.Record) (bool, error)

type Service struct {
	app     core.App
	consent ConsentFunc
	Now     func() time.Time
	hits    *limit.Limiter
}

func New(app core.App, consent ConsentFunc) *Service {
	return &Service{app: app, consent: consent, Now: time.Now, hits: limit.New(HourLimit, time.Hour)}
}

// Register hängt die Routen an die App.
func Register(app core.App, consent ConsentFunc) *Service {
	s := New(app, consent)
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		s.Bind(e.Router)
		return e.Next()
	})
	app.Cron().MustAdd("live_idle_cleanup", "37 3 * * *", func() {
		if n, err := s.Cleanup(s.Now()); err != nil {
			app.Logger().Error("live: Aufräumen", "error", err)
		} else if n > 0 {
			app.Logger().Info("live: liegengebliebene Einheiten geleert", "count", n)
		}
	})
	return s
}

func (s *Service) Bind(r *router.Router[*core.RequestEvent]) {
	r.GET("/api/live", s.handleGet).Bind(apis.RequireAuth("users"))
	r.PUT("/api/live", s.handlePut).Bind(apis.RequireAuth("users"), apis.BodyLimit(bodyLimit))
	r.POST("/api/live/end", s.handleEnd).Bind(apis.RequireAuth("users"), apis.BodyLimit(4096))
}

// Cleanup leert Stände, die seit IdleAge niemand geändert hat (N12). `sid` und `rev` bleiben, die Einheit kommt nicht nach
// `ended`: Ein Gerät, das sie noch hat, behält sie und lädt sie beim nächsten Abgleich wieder hoch (planSync).
func (s *Service) Cleanup(now time.Time) (int, error) {
	cutoff := now.Add(-IdleAge).UTC().Format(types.DefaultDateLayout)
	n := 0
	err := s.app.RunInTransaction(func(tx core.App) error {
		list, err := tx.FindRecordsByFilter(Collection, "updated < {:t}", "", 0, 0, dbx.Params{"t": cutoff})
		if err != nil {
			return err
		}
		for _, r := range list {
			if !activeState(r) {
				continue
			}
			r.Set("state", nil)
			if err := tx.Save(r); err != nil {
				return err
			}
			n++
		}
		return nil
	})
	return n, err
}

// Current ist der Stand am Server, wie ihn der Client sieht.
type Current struct {
	Sid     string          `json:"sid"`
	Rev     int             `json:"rev"`
	State   json.RawMessage `json:"state"`
	Ended   []string        `json:"ended"`
	Stale   []string        `json:"stale"`
	Device  string          `json:"device"`
	Wid     string          `json:"wid"`
	Updated string          `json:"updated"`
	LastEnd *LastEnd        `json:"lastEnd"`
}

// LastEnd: wo und wann die zuletzt beendete Einheit gespeichert bzw. verworfen wurde (L-E21).
type LastEnd struct {
	Sid    string `json:"sid"`
	Device string `json:"device"`
	Saved  bool   `json:"saved"`
	At     string `json:"at"`
}

// MaxEndAge: so weit zurück darf der Zeitpunkt eines nachgereichten Endes liegen (G, Gerät eine Woche ohne Netz).
const MaxEndAge = 7 * 24 * time.Hour

func currentOf(r *core.Record) Current {
	c := Current{State: json.RawMessage("null"), Ended: []string{}, Stale: []string{}}
	if r == nil {
		return c
	}
	c.Sid = r.GetString("sid")
	c.Rev = r.GetInt("rev")
	if raw, ok := r.GetRaw("state").(types.JSONRaw); ok && len(raw) > 0 {
		c.State = json.RawMessage(raw)
	}
	c.Ended = listOf(r, "ended")
	c.Stale = listOf(r, "stale")
	c.Device = r.GetString("device")
	c.Wid = r.GetString("wid")
	c.Updated = r.GetDateTime("updated").String()
	if raw, ok := r.GetRaw("last_end").(types.JSONRaw); ok && len(raw) > 0 && string(raw) != "null" {
		var le LastEnd
		if json.Unmarshal(raw, &le) == nil && le.Sid != "" {
			c.LastEnd = &le
		}
	}
	return c
}

func endedOf(r *core.Record) []string { return listOf(r, "ended") }

func listOf(r *core.Record, field string) []string {
	var list []string
	if raw, ok := r.GetRaw(field).(types.JSONRaw); ok && len(raw) > 0 {
		_ = json.Unmarshal(raw, &list)
	}
	if list == nil {
		list = []string{}
	}
	return list
}

// addEnded hängt `sid` an (ohne Dublette) und behält die letzten MaxEnded.
func addEnded(list []string, sid string) []string {
	if sid == "" || slices.Contains(list, sid) {
		return list
	}
	list = append(list, sid)
	if len(list) > MaxEnded {
		list = list[len(list)-MaxEnded:]
	}
	return list
}

func activeState(r *core.Record) bool {
	raw, ok := r.GetRaw("state").(types.JSONRaw)
	return ok && len(raw) > 0 && string(raw) != "null"
}

func find(app core.App, uid string) (*core.Record, error) {
	r, err := app.FindFirstRecordByFilter(Collection, "user = {:u}", dbx.Params{"u": uid})
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return r, nil
}

func (s *Service) handleGet(e *core.RequestEvent) error {
	r, err := find(e.App, e.Auth.Id)
	if err != nil {
		return e.InternalServerError("", err)
	}
	e.Response.Header().Set("Cache-Control", "no-store")
	return e.JSON(http.StatusOK, currentOf(r))
}

func (s *Service) allowed(e *core.RequestEvent) error {
	ok, err := s.consent(e.App, e.Auth)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if !ok {
		return e.ForbiddenError(msgConsent, map[string]router.SafeErrorItem{"consent": fieldErr{"consent_required", msgConsent}})
	}
	if !s.hits.Allow(e.Auth.Id, s.Now()) {
		return e.TooManyRequestsError(msgRate, nil)
	}
	return nil
}

type putBody struct {
	Sid    string          `json:"sid"`
	Base   int             `json:"base"`
	State  json.RawMessage `json:"state"`
	Device string          `json:"device"`
	Wid    string          `json:"wid"`
}

type conflict struct {
	Code    string  `json:"code"`
	Message string  `json:"message"`
	Current Current `json:"current"`
}

func (s *Service) handlePut(e *core.RequestEvent) error {
	if err := s.allowed(e); err != nil {
		return err
	}
	var b putBody
	if err := json.NewDecoder(e.Request.Body).Decode(&b); err != nil {
		return e.BadRequestError(msgInvalid, nil)
	}
	if len(b.State) > MaxStateBytes {
		return e.BadRequestError(msgTooLarge, nil)
	}
	var obj map[string]json.RawMessage
	if !sidRe.MatchString(b.Sid) || !widRe.MatchString(b.Wid) || b.Base < 0 || utf8.RuneCountInString(b.Device) > 20 ||
		json.Unmarshal(b.State, &obj) != nil || obj == nil {
		return e.BadRequestError(msgInvalid, nil)
	}
	var out *conflict
	var rev int
	err := e.App.RunInTransaction(func(tx core.App) error {
		r, err := find(tx, e.Auth.Id)
		if err != nil {
			return err
		}
		if r == nil {
			c, err := tx.FindCollectionByNameOrId(Collection)
			if err != nil {
				return err
			}
			r = core.NewRecord(c)
			r.Set("user", e.Auth.Id)
			r.Set("ended", []string{})
		}
		ended := endedOf(r)
		switch {
		case slices.Contains(ended, b.Sid):
			out = &conflict{"live_ended", msgEnded, currentOf(r)}
			return nil
		case r.GetInt("rev") != b.Base:
			out = &conflict{"live_conflict", msgConflict, currentOf(r)}
			return nil
		}
		if old := r.GetString("sid"); old != "" && old != b.Sid && activeState(r) {
			ended = addEnded(ended, old)
		}
		rev = r.GetInt("rev") + 1
		r.Set("sid", b.Sid)
		r.Set("state", types.JSONRaw(b.State))
		r.Set("ended", ended)
		r.Set("device", b.Device)
		r.Set("wid", b.Wid)
		r.Set("rev", rev)
		return tx.Save(r)
	})
	if err != nil {
		return e.InternalServerError("", err)
	}
	if out != nil {
		return e.JSON(http.StatusConflict, out)
	}
	return e.JSON(http.StatusOK, map[string]int{"rev": rev})
}

type endBody struct {
	Sid    string `json:"sid"`
	Rev    *int   `json:"rev"`
	Device string `json:"device"`
	Saved  bool   `json:"saved"`
	At     string `json:"at"`
}

// endAt: Zeitpunkt des Geräts, wenn er plausibel ist (nicht in der Zukunft, höchstens MaxEndAge alt), sonst jetzt.
func endAt(at string, now time.Time) time.Time {
	t, err := time.Parse(time.RFC3339Nano, at)
	if err != nil || t.After(now.Add(time.Minute)) || now.Sub(t) > MaxEndAge {
		return now
	}
	if t.After(now) {
		return now
	}
	return t
}

func (s *Service) handleEnd(e *core.RequestEvent) error {
	if err := s.allowed(e); err != nil {
		return err
	}
	var b endBody
	if err := json.NewDecoder(e.Request.Body).Decode(&b); err != nil || !sidRe.MatchString(b.Sid) || utf8.RuneCountInString(b.Device) > 20 {
		return e.BadRequestError(msgInvalid, nil)
	}
	now := s.Now()
	var rev int
	err := e.App.RunInTransaction(func(tx core.App) error {
		r, err := find(tx, e.Auth.Id)
		if err != nil {
			return err
		}
		if r == nil {
			c, err := tx.FindCollectionByNameOrId(Collection)
			if err != nil {
				return err
			}
			r = core.NewRecord(c)
			r.Set("user", e.Auth.Id)
		}
		ended := endedOf(r)
		if slices.Contains(ended, b.Sid) {
			rev = r.GetInt("rev")
			return nil
		}
		if r.GetString("sid") == b.Sid {
			if b.Rev != nil && *b.Rev < r.GetInt("rev") && activeState(r) {
				r.Set("stale", addEnded(listOf(r, "stale"), b.Sid))
			}
			r.Set("state", nil)
		}
		rev = r.GetInt("rev") + 1
		r.Set("ended", addEnded(ended, b.Sid))
		r.Set("rev", rev)
		if b.Device != "" {
			r.Set("last_end", LastEnd{Sid: b.Sid, Device: b.Device, Saved: b.Saved, At: endAt(b.At, now).UTC().Format(time.RFC3339)})
		}
		return tx.Save(r)
	})
	if err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]int{"rev": rev})
}

type fieldErr struct{ code, msg string }

func (f fieldErr) Code() string  { return f.code }
func (f fieldErr) Error() string { return f.msg }
func (f fieldErr) MarshalJSON() ([]byte, error) {
	return json.Marshal(map[string]string{"code": f.code, "message": f.msg})
}
