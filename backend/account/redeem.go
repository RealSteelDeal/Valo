package account

import (
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"valo/limit"
)

// Registrierung mit Einladungscode (docs/konzepte/freunde.md 3.2, 5.2, 5.3, D2, D6, D24, D26; Schnitt F8).
// POST /api/invite/check { code } nennt die einladende Person (Name, sonst leer) und das Ablaufdatum; POST
// /api/invite/redeem { code, email, password, name?, consent } legt in einer Transaktion das Konto an, schreibt die
// Einwilligung A (Quelle `register`) und verbraucht den Code; die Antwort ist wie die Anmeldung. Raten: wie
// /api/account/reset belegt jede Anfrage vor der Prüfung einen Platz je IP und im globalen Deckel, nur eine Anfrage
// mit gültigem Code gibt ihn zurück. Unbekannter, verwendeter und widerrufener Code ergeben denselben Fehler, nur
// „abgelaufen“ hat einen eigenen Text (G). Beides geht nur bei offener Registrierung und mit Betreiberangaben (die
// Einwilligung verweist auf die Datenschutzerklärung, die sie nennt).

const (
	msgInviteCode    = "Code nicht gefunden oder schon verwendet."
	msgInviteExpired = "Der Code ist abgelaufen – frag nach einem neuen."
	msgEmailTaken    = "Mit dieser E-Mail gibt es schon ein Konto."
	nameMax          = 60 // (G)
)

type checkInput struct {
	Code string `json:"code"`
}

type regConsent struct {
	A      bool   `json:"a"`
	Text   string `json:"text"`
	Policy int    `json:"policy"`
}

type redeemInput struct {
	Code     string     `json:"code"`
	Email    string     `json:"email"`
	Password string     `json:"password"`
	Name     string     `json:"name"`
	Consent  regConsent `json:"consent"`
}

// Schlüssel im globalen Deckel `codeGlobal`: je Weg ein eigener Zähler.
const (
	capInvite = "invite"
	capReset  = "reset"
)

// codeGate belegt vor der Prüfung einen Platz je IP und im globalen Deckel des Wegs `way`; `done(true)` gibt ihn zurück.
func (s *Service) codeGate(e *core.RequestEvent, way string) (func(bool), error) {
	now := s.Now()
	ip := limit.IPKey(e.RealIP())
	if !s.codeFails.Allow(ip, now) {
		return nil, e.TooManyRequestsError("Zu viele Versuche – in 10 Minuten noch einmal versuchen.", nil)
	}
	if !s.codeGlobal.Allow(way, now) {
		s.codeFails.Undo(ip, now)
		// eine Warnung je Stunde und Weg, nicht je abgewiesener Anfrage
		if s.capWarned.Allow(way, now) {
			s.app.Logger().Warn("account: Deckel für abgewiesene Codes erreicht, der Weg ist bis zu einer Stunde gesperrt", "weg", way)
		}
		return nil, e.TooManyRequestsError("Gerade zu viele Versuche – in einer Stunde noch einmal versuchen.", nil)
	}
	return func(ok bool) {
		if ok {
			s.codeFails.Undo(ip, now)
			s.codeGlobal.Undo(way, now)
		}
	}, nil
}

// registrationGate: Registrierung offen und Betreiberangaben gesetzt.
func (s *Service) registrationGate(e *core.RequestEvent) error {
	if !s.Open {
		return conflict(e, "invite_closed", "Die Registrierung ist noch nicht offen.")
	}
	if !s.About().OperatorOK {
		return conflict(e, "invite_operator", "Die Registrierung ist gerade nicht möglich – die Angaben zum Betreiber fehlen.")
	}
	return nil
}

// findInvite sucht eine Einladung zum Code (nil = keine); `state` wie codeState.
func (s *Service) findInvite(app core.App, raw string) (*core.Record, string, error) {
	code, valid := normalizeCode(raw)
	if !valid {
		return nil, "", nil
	}
	pepper, err := s.codePepper()
	if err != nil {
		return nil, "", err
	}
	list, err := app.FindRecordsByFilter("invites", "kind = 'invite' && code_hash = {:h}", "", 1, 0,
		dbx.Params{"h": codeHash(pepper, code)})
	if err != nil || len(list) == 0 {
		return nil, "", err
	}
	return list[0], codeState(list[0], s.Now()), nil
}

func codeError(e *core.RequestEvent, state string) error {
	if state == "expired" {
		return badField(e, "code", "invite_expired", msgInviteExpired)
	}
	return badField(e, "code", "invite_code", msgInviteCode)
}

// POST /api/invite/check { code } → { ok, inviter, expires }
func (s *Service) handleInviteCheck(e *core.RequestEvent) error {
	noStore(e)
	if err := s.registrationGate(e); err != nil {
		return err
	}
	var in checkInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	done, err := s.codeGate(e, capInvite)
	if err != nil {
		return err
	}
	inv, state, err := s.findInvite(s.app, in.Code)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if inv == nil || state != "open" {
		return codeError(e, state)
	}
	done(true)
	name := ""
	if u, err := s.app.FindRecordById("users", inv.GetString("created_by")); err == nil {
		name = u.GetString("name")
	}
	return e.JSON(http.StatusOK, map[string]any{"ok": true, "inviter": name, "expires": isoTime(inv, "expires")})
}

var errEmailTaken = errors.New("email taken")

// POST /api/invite/redeem: Konto anlegen, Einwilligung A, Code verbrauchen – alles oder nichts.
func (s *Service) handleInviteRedeem(e *core.RequestEvent) error {
	noStore(e)
	if err := s.registrationGate(e); err != nil {
		return err
	}
	var in redeemInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	email := strings.TrimSpace(in.Email)
	name := strings.TrimSpace(in.Name)
	switch {
	case !in.Consent.A || consentTexts[in.Consent.Text] != "a":
		return badField(e, "consent", "consent_required", "Ohne Einwilligung kann die App nichts speichern.")
	case policyCode(in.Consent.Policy, PolicyVersion) != "":
		return badField(e, "consent", policyCode(in.Consent.Policy, PolicyVersion), "Die Datenschutzerklärung wurde inzwischen geändert – bitte die Seite neu laden.")
	case email == "" || !strings.Contains(email, "@") || utf8.RuneCountInString(email) > 255:
		return badField(e, "email", "email_invalid", "Bitte eine gültige E-Mail eingeben.")
	case utf8.RuneCountInString(in.Password) < passwordMin:
		return badField(e, "password", "password_short", "Mindestens 10 Zeichen.")
	case utf8.RuneCountInString(in.Password) > passwordMax:
		return badField(e, "password", "password_long", "Höchstens 71 Zeichen.")
	case len(in.Password) > passwordMaxBytes:
		return badField(e, "password", "password_long", msgPasswordBytes)
	case utf8.RuneCountInString(name) > nameMax:
		return badField(e, "name", "name_long", "Höchstens 60 Zeichen.")
	}
	done, err := s.codeGate(e, capInvite)
	if err != nil {
		return err
	}
	inv, state, err := s.findInvite(s.app, in.Code)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if inv == nil || state != "open" {
		return codeError(e, state)
	}
	done(true) // der Code stimmt; was jetzt scheitert, ist kein Raten

	now := s.Now()
	// Mit einem gültigen Code ließe sich sonst beliebig oft fragen, ob eine E-Mail schon ein Konto hat (N4).
	// Der Platz wird vor der Prüfung belegt und nur zurückgegeben, wenn die E-Mail frei war: Sonst kämen gleichzeitige
	// Anfragen alle an einer leeren Sperre vorbei.
	if !s.takenHits.Allow(inv.Id, now) {
		return e.TooManyRequestsError("Zu viele Versuche mit diesem Code – in einer Stunde noch einmal versuchen.", nil)
	}
	var user *core.Record
	err = s.app.RunInTransaction(func(tx core.App) error {
		r, err := tx.FindRecordById("invites", inv.Id)
		if err != nil {
			return err
		}
		if codeState(r, now) != "open" { // gleichzeitig eingelöst
			return errCodeUsed
		}
		if _, err := tx.FindRecordById("users", r.GetString("created_by")); err != nil {
			return errCodeUsed
		}
		if u, err := findUserByEmail(tx, email); err != nil {
			return err
		} else if u != nil {
			return errEmailTaken
		}
		c, err := tx.FindCachedCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		u := core.NewRecord(c)
		u.SetEmail(email)
		u.SetPassword(in.Password)
		u.SetVerified(false)
		u.SetEmailVisibility(false)
		if name != "" {
			u.Set("name", name)
		}
		if err := tx.Validate(u); err != nil {
			return validationErr{err}
		}
		if err := tx.Save(u); err != nil {
			return err
		}
		if err := AppendConsent(tx, u.Id, "a", true, in.Consent.Text, PolicyVersion, "register", now); err != nil {
			return err
		}
		r.Set("used_at", pbTime(now))
		r.Set("used_by", u.Id)
		if err := tx.Save(r); err != nil {
			return err
		}
		user = u
		return nil
	})
	if !errors.Is(err, errEmailTaken) {
		s.takenHits.Undo(inv.Id, now)
	}
	var verr validationErr
	switch {
	case errors.Is(err, errCodeUsed):
		return badField(e, "code", "invite_code", msgInviteCode)
	case errors.Is(err, errEmailTaken):
		return badField(e, "email", "email_taken", msgEmailTaken)
	case errors.As(err, &verr):
		return verr.respond(e)
	case err != nil:
		s.app.Logger().Error("account: Registrierung gescheitert", "invite", inv.Id, "error", err)
		return e.InternalServerError("Das Konto konnte nicht angelegt werden.", err)
	}
	s.app.Logger().Info("account: Konto über Einladung angelegt", "id", user.Id, "invite", inv.Id)
	e.Response.Header().Set("Cache-Control", "no-store")
	return apis.RecordAuthResponse(e, user, "", nil)
}

// validationErr: Prüffehler von PocketBase am neuen Konto (E-Mail-Format, Passwort) als Feldfehler, sonst 400.
type validationErr struct{ err error }

func (v validationErr) Error() string { return v.err.Error() }

func (v validationErr) respond(e *core.RequestEvent) error {
	var fields map[string]error
	if m, ok := v.err.(interface{ Map() map[string]error }); ok {
		fields = m.Map()
	}
	if _, bad := fields["email"]; bad {
		return badField(e, "email", "email_invalid", "Bitte eine gültige E-Mail eingeben.")
	}
	if _, bad := fields["password"]; bad {
		return badField(e, "password", "password_invalid", "Das Passwort passt nicht (10 bis 71 Zeichen).")
	}
	return e.BadRequestError("Die Angaben passen nicht.", map[string]router.SafeErrorItem{})
}
