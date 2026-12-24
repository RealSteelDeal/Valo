package account

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/types"

	"valo/push"
)

// Einladungs- und Reset-Codes für Einladende (docs/konzepte/freunde.md 3.1, 3.5, 5.1–5.3, D3, D4, D11, D28; Schnitt F7).
// Wer einlädt, bestimmt `inviters` (Superuser im Dashboard), ohne Eintrag gelten Vorgaben: Bestandskonto 5 Einladungen
// und Reset-Codes, neues Konto keine (G). Gezählt werden offene und angenommene Einladungen; abgelaufene und
// widerrufene geben das Kontingent zurück, Reset-Codes zählen nie. Ein Code steht genau einmal im Klartext in der
// Antwort; gespeichert ist nur sein HMAC (codes.go). Vom angenommenen Konto sieht der Einladende nur Name bzw. E-Mail
// und Datum (D28). Eingelöst wird ein Code über /api/invite/redeem (redeem.go, F8).

// RegistrationOpen: Einladungen dürfen erzeugt und eingelöst werden (seit F8 mit /api/invite/check, /api/invite/redeem
// und der Seite /registrieren). Beides bleibt zusätzlich gesperrt, solange die Betreiberangaben fehlen (`operator_ok`).
var RegistrationOpen = true

const (
	inviteTTL      = 14 * 24 * time.Hour // (D4)
	resetTTL       = 30 * time.Minute    // (3.5)
	inviteLimit    = 10                  // erzeugte Codes je Konto und Stunde (5.3, G)
	codeFailLimit  = 10                  // abgewiesene Code-Prüfungen je IP in 10 min (5.2, G)
	codeFailWindow = 10 * time.Minute
	// abgewiesene Code-Prüfungen insgesamt je Stunde (5.2, G), getrennt für Einladungen und Reset-Codes: Wer den einen
	// Deckel füllt, sperrt nicht auch den anderen Weg (Prüfung Server 23. 12. 2026, N8). Ist ein Deckel voll, kann bis
	// zu einer Stunde niemand diesen Weg nutzen; das steht dann als Warnung im Log.
	codeGlobalLimit = 100
	takenLimit      = 5 // Antworten „E-Mail schon vergeben“ je Einladungscode und Stunde (N4, G)
	resetFailLimit  = 5 // falsche Reset-Codes je gefundenem Konto, danach verfallen dessen offene (5.2)
	legacyQuota     = 5 // Vorgabe für Bestandskonten (3.1, G)
	maxQuota        = 20
	listMax         = 50 // Einträge je Liste (G)
)

type inviteRights struct {
	Quota    int
	CanReset bool
}

// rightsOf: Eintrag in `inviters`, sonst Vorgabe nach dem Stichtag (gleiche Grenze wie push.LegacyAccount).
func (s *Service) rightsOf(user *core.Record) (inviteRights, error) {
	r, err := s.app.FindFirstRecordByFilter("inviters", "user = {:u}", dbx.Params{"u": user.Id})
	if err == nil {
		q := r.GetInt("quota")
		if q < 0 {
			q = 0
		}
		if q > maxQuota {
			q = maxQuota
		}
		return inviteRights{q, r.GetBool("can_reset")}, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return inviteRights{}, err
	}
	if push.LegacyAccount(user) {
		return inviteRights{legacyQuota, true}, nil
	}
	return inviteRights{}, nil
}

func pbTime(t time.Time) string {
	return t.UTC().Format(types.DefaultDateLayout)
}

// usedInvites: offene und angenommene Einladungen (zählen gegen das Kontingent).
func (s *Service) usedInvites(app core.App, uid string, now time.Time) (int, error) {
	list, err := app.FindRecordsByFilter("invites",
		"created_by = {:u} && kind = 'invite' && (used_at != '' || (revoked = false && expires > {:now}))", "", 0, 0,
		dbx.Params{"u": uid, "now": pbTime(now)})
	return len(list), err
}

// saveCode legt einen Code an; ein (sehr unwahrscheinlicher) Treffer auf einen vorhandenen Hash nimmt einen neuen.
func (s *Service) saveCode(app core.App, kind, uid, target string, now time.Time, ttl time.Duration) (string, *core.Record, error) {
	pepper, err := s.codePepper()
	if err != nil {
		return "", nil, err
	}
	c, err := app.FindCachedCollectionByNameOrId("invites")
	if err != nil {
		return "", nil, err
	}
	for try := 0; try < 5; try++ {
		code, err := newCode()
		if err != nil {
			return "", nil, err
		}
		h := codeHash(pepper, code)
		if _, err := app.FindFirstRecordByData("invites", "code_hash", h); err == nil {
			continue
		}
		r := core.NewRecord(c)
		r.Set("kind", kind)
		r.Set("code_hash", h)
		r.Set("created_by", uid)
		if target != "" {
			r.Set("target", target)
		}
		r.Set("expires", pbTime(now.Add(ttl)))
		if err := app.Save(r); err != nil {
			return "", nil, err
		}
		return code, r, nil
	}
	return "", nil, errors.New("kein freier Code")
}

func isoTime(r *core.Record, field string) string {
	dt := r.GetDateTime(field)
	if dt.IsZero() {
		return ""
	}
	return dt.Time().UTC().Format(time.RFC3339)
}

func codeState(r *core.Record, now time.Time) string {
	switch {
	case !r.GetDateTime("used_at").IsZero():
		return "used"
	case r.GetBool("revoked"):
		return "revoked"
	case !r.GetDateTime("expires").Time().After(now):
		return "expired"
	}
	return "open"
}

func conflict(e *core.RequestEvent, code, msg string) error {
	return e.Error(http.StatusConflict, msg, map[string]router.SafeErrorItem{"invite": fieldErr{code, msg}})
}

const (
	msgClosed   = "Eingeladene können sich noch nicht registrieren – Einladen geht ab dem nächsten Update."
	msgOperator = "Einladen geht erst, wenn der Betreiber seine Angaben für die Datenschutzerklärung eingetragen hat."
	msgQuota    = "Keine Einladung mehr frei."
)

// POST /api/invite: Einladungscode erzeugen (3.1). Reihenfolge der Sperren: Registrierung offen, Betreiberangaben,
// Kontingent; Codes je Konto höchstens 10 je Stunde.
func (s *Service) handleInviteCreate(e *core.RequestEvent) error {
	noStore(e)
	if err := consentDenied(e); err != nil {
		return err
	}
	now := s.Now()
	if !s.Open {
		return conflict(e, "invite_closed", msgClosed)
	}
	if !s.About().OperatorOK {
		return conflict(e, "invite_operator", msgOperator)
	}
	rights, err := s.rightsOf(e.Auth)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if rights.Quota == 0 {
		return e.ForbiddenError("Dieses Konto kann niemanden einladen.", map[string]router.SafeErrorItem{"invite": fieldErr{"invite_forbidden", "Dieses Konto kann niemanden einladen."}})
	}
	s.codeMu.Lock()
	defer s.codeMu.Unlock()
	used, err := s.usedInvites(s.app, e.Auth.Id, now)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if used >= rights.Quota {
		return conflict(e, "invite_quota", msgQuota)
	}
	if !s.inviteHits.Allow(e.Auth.Id, now) {
		return e.TooManyRequestsError("Zu viele Codes – in einer Stunde noch einmal versuchen.", nil)
	}
	code, r, err := s.saveCode(s.app, "invite", e.Auth.Id, "", now, inviteTTL)
	if err != nil {
		return e.InternalServerError("Der Code konnte nicht angelegt werden.", err)
	}
	s.app.Logger().Info("account: Einladung erzeugt", "id", r.Id, "by", e.Auth.Id)
	return e.JSON(http.StatusOK, map[string]any{
		"id": r.Id, "code": formatCode(code), "expires": isoTime(r, "expires"), "free": rights.Quota - used - 1,
	})
}

type inviteUser struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

type inviteRow struct {
	ID      string      `json:"id"`
	State   string      `json:"state"` // open | used | expired
	Created string      `json:"created"`
	Expires string      `json:"expires"`
	UsedAt  string      `json:"used_at"`
	User    *inviteUser `json:"user"` // angenommene Einladung: das Konto (null, wenn es gelöscht ist)
}

type resetRow struct {
	ID      string `json:"id"`
	Target  string `json:"target"`
	State   string `json:"state"`
	Created string `json:"created"`
	Expires string `json:"expires"`
	UsedAt  string `json:"used_at"`
}

// GET /api/invite/list: eigene Einladungen und Reset-Codes, getrennt (3.1 Punkt 4), widerrufene nicht. Dazu Kontingent,
// Reset-Recht und die Sperren, damit die App den Grund zeigen kann, bevor jemand tippt.
func (s *Service) handleInviteList(e *core.RequestEvent) error {
	noStore(e)
	now := s.Now()
	uid := e.Auth.Id
	rights, err := s.rightsOf(e.Auth)
	if err != nil {
		return e.InternalServerError("", err)
	}
	used, err := s.usedInvites(s.app, uid, now)
	if err != nil {
		return e.InternalServerError("", err)
	}
	invites, err := s.app.FindRecordsByFilter("invites", "created_by = {:u} && kind = 'invite' && revoked = false",
		"-created", listMax, 0, dbx.Params{"u": uid})
	if err != nil {
		return e.InternalServerError("", err)
	}
	rows := make([]inviteRow, 0, len(invites))
	for _, r := range invites {
		row := inviteRow{ID: r.Id, State: codeState(r, now), Created: isoTime(r, "created"), Expires: isoTime(r, "expires"), UsedAt: isoTime(r, "used_at")}
		if id := r.GetString("used_by"); id != "" {
			if u, err := s.app.FindRecordById("users", id); err == nil {
				row.User = &inviteUser{ID: u.Id, Name: u.GetString("name"), Email: u.Email()}
			}
		}
		rows = append(rows, row)
	}
	resets, err := s.app.FindRecordsByFilter("invites", "created_by = {:u} && kind = 'reset' && revoked = false",
		"-created", listMax, 0, dbx.Params{"u": uid})
	if err != nil {
		return e.InternalServerError("", err)
	}
	rrows := make([]resetRow, 0, len(resets))
	for _, r := range resets {
		rrows = append(rrows, resetRow{ID: r.Id, Target: r.GetString("target"), State: codeState(r, now), Created: isoTime(r, "created"), Expires: isoTime(r, "expires"), UsedAt: isoTime(r, "used_at")})
	}
	free := rights.Quota - used
	if free < 0 {
		free = 0
	}
	return e.JSON(http.StatusOK, map[string]any{
		"quota": rights.Quota, "free": free, "can_reset": rights.CanReset,
		"open": s.Open, "operator_ok": s.About().OperatorOK,
		"invites": rows, "resets": rrows,
	})
}

type idInput struct {
	ID   string `json:"id"`
	User string `json:"user"`
}

// POST /api/invite/revoke { id }: eigenen offenen Code (Einladung oder Reset) widerrufen; danach gilt er nicht mehr,
// eine Einladung gibt ihren Platz im Kontingent zurück.
func (s *Service) handleInviteRevoke(e *core.RequestEvent) error {
	noStore(e)
	var in idInput
	if err := e.BindBody(&in); err != nil || !idPattern.MatchString(strings.TrimSpace(in.ID)) {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	s.codeMu.Lock()
	defer s.codeMu.Unlock()
	r, err := s.app.FindRecordById("invites", strings.TrimSpace(in.ID))
	if err != nil || r.GetString("created_by") != e.Auth.Id {
		return e.NotFoundError("Code nicht gefunden.", nil)
	}
	if codeState(r, s.Now()) != "open" {
		return badField(e, "id", "invite_state", "Der Code ist schon verwendet oder abgelaufen.")
	}
	r.Set("revoked", true)
	if err := s.app.Save(r); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]bool{"revoked": true})
}

// revokeOpenResets: offene Reset-Codes eines Kontos widerrufen (neuer Code, eingelöst, zu viele Fehlversuche).
// `by` leer = von allen Einladenden.
func revokeOpenResets(app core.App, target, by string, now time.Time) error {
	filter := "kind = 'reset' && target = {:t} && used_at = '' && revoked = false && expires > {:now}"
	params := dbx.Params{"t": target, "now": pbTime(now)}
	if by != "" {
		filter += " && created_by = {:b}"
		params["b"] = by
	}
	list, err := app.FindRecordsByFilter("invites", filter, "", 0, 0, params)
	if err != nil {
		return err
	}
	for _, r := range list {
		r.Set("revoked", true)
		if err := app.Save(r); err != nil {
			return err
		}
	}
	return nil
}

// POST /api/invite/reset { user }: Code zum Zurücksetzen des Passworts (3.5), nur mit `can_reset` und nur für Konten,
// die dieses Konto eingeladen hat; 30 min, einmal; ein neuer Code widerruft den vorigen offenen für dasselbe Konto.
func (s *Service) handleResetCreate(e *core.RequestEvent) error {
	noStore(e)
	if err := consentDenied(e); err != nil {
		return err
	}
	now := s.Now()
	var in idInput
	if err := e.BindBody(&in); err != nil || !idPattern.MatchString(strings.TrimSpace(in.User)) {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	target := strings.TrimSpace(in.User)
	rights, err := s.rightsOf(e.Auth)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if !rights.CanReset {
		return e.ForbiddenError("Dieses Konto kann keine Codes zum Zurücksetzen erzeugen.", map[string]router.SafeErrorItem{"user": fieldErr{"reset_forbidden", "Keine Berechtigung"}})
	}
	invited, err := s.app.FindRecordsByFilter("invites", "created_by = {:u} && kind = 'invite' && used_by = {:t}", "", 1, 0,
		dbx.Params{"u": e.Auth.Id, "t": target})
	if err != nil {
		return e.InternalServerError("", err)
	}
	if len(invited) == 0 || target == e.Auth.Id {
		return e.NotFoundError("Nur für Konten, die du eingeladen hast.", map[string]router.SafeErrorItem{"user": fieldErr{"reset_target", "Nicht eingeladen"}})
	}
	if _, err := s.app.FindRecordById("users", target); err != nil {
		return e.NotFoundError("Das Konto gibt es nicht mehr.", map[string]router.SafeErrorItem{"user": fieldErr{"reset_target", "Konto gelöscht"}})
	}
	if !s.inviteHits.Allow(e.Auth.Id, now) {
		return e.TooManyRequestsError("Zu viele Codes – in einer Stunde noch einmal versuchen.", nil)
	}
	var code string
	var rec *core.Record
	err = s.app.RunInTransaction(func(tx core.App) error {
		if err := revokeOpenResets(tx, target, e.Auth.Id, now); err != nil {
			return err
		}
		var err error
		code, rec, err = s.saveCode(tx, "reset", e.Auth.Id, target, now, resetTTL)
		return err
	})
	if err != nil {
		return e.InternalServerError("Der Code konnte nicht angelegt werden.", err)
	}
	// Fehlversuche galten den bisherigen Codes: Ein neuer Code bekommt wieder 5, sonst widerriefe ihn noch im Fenster
	// der Sperre der erste Tippfehler (G).
	s.resetFails.Reset(target)
	s.app.Logger().Info("account: Reset-Code erzeugt", "id", rec.Id, "by", e.Auth.Id, "target", target)
	return e.JSON(http.StatusOK, map[string]any{"id": rec.Id, "code": formatCode(code), "expires": isoTime(rec, "expires")})
}
