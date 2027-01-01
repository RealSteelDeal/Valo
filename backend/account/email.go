package account

import (
	"crypto/rand"
	"crypto/subtle"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	netmail "net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/pocketbase/ozzo-validation/v4/is"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
	"github.com/pocketbase/pocketbase/tools/router"

	"valo/admin"
)

// E-Mail-Adresse selbst ändern (freunde.md F9, 1. 1. 2027): POST /api/account/email { email, password } schickt einen
// sechsstelligen Code an die neue Adresse, POST /api/account/email/confirm { code } stellt das Konto um und antwortet wie
// die Anmeldung, damit dieses Gerät angemeldet bleibt (PocketBase erneuert mit der Adresse den tokenKey, alle anderen
// Anmeldungen enden). GET /api/account/email nennt einen offenen Wechsel, falls die App beim Wechsel ins Postfach neu
// geladen hat. Code statt Link (G): Ein Link aus der Mail öffnet am iPhone Safari statt der installierten App, dort ist
// niemand angemeldet. Die bisherige Adresse bekommt danach eine Nachricht.
// Ein offener Wechsel liegt nur im Speicher, nie in der Datenbank oder einer Sicherung; nach einem Neustart braucht es
// einen neuen Code.

const (
	emailTTL       = 15 * time.Minute // (G)
	emailSendLimit = 5                // Codes je Konto und Stunde (G); bremst auch das Abfragen fremder Adressen
	emailTryLimit  = 5                // falsche Eingaben je Code (G), danach ist ein neuer nötig

	msgEmailInvalid = "Bitte eine gültige E-Mail eingeben."
	msgEmailCode    = "Der Code stimmt nicht."
	msgEmailGone    = "Der Code gilt nicht mehr – lass dir einen neuen schicken."
	msgEmailOff     = "Der Server kann gerade keine Mails verschicken – gib dem Betreiber Bescheid."
	msgEmailSend    = "Die Mail ließ sich nicht verschicken – Adresse prüfen und noch einmal versuchen."
)

// blockBuiltinMailRoutes sperrt die Mail-Routen, die PocketBase selbst mitbringt. E-Mail ändern: Dort ließen sich ohne
// Passwort fremde Adressen abfragen und mit dem Token aus der Mail Passwörter ohne Grenze probieren, und die bisherige
// Adresse erführe nichts davon. Passwort zurücksetzen und Adresse bestätigen: Die Links führen auf englische Seiten des
// Dashboards, und jeder könnte an fremde Konten Mails auslösen; beides bleibt nur den Superusern, die sonst keinen Weg
// zurück ins Dashboard hätten. Vor der Route statt als Hook, weil PocketBase das Konto schon vor dem Hook sucht.
func (s *Service) blockBuiltinMailRoutes(e *core.RequestEvent) error {
	rest, ok := strings.CutPrefix(strings.TrimRight(e.Request.URL.Path, "/"), "/api/collections/")
	if !ok {
		return e.Next()
	}
	col, action, _ := strings.Cut(rest, "/")
	switch action {
	case "request-email-change", "confirm-email-change":
		return e.NotFoundError("", nil)
	case "request-password-reset", "confirm-password-reset", "request-verification", "confirm-verification":
		if c, err := s.app.FindCachedCollectionByNameOrId(col); err != nil || c.Name != core.CollectionNameSuperusers {
			return e.NotFoundError("", nil)
		}
	}
	return e.Next()
}

type emailChange struct {
	email    string
	code     string
	tokenKey string // ein neues Passwort macht den offenen Wechsel ungültig
	expires  time.Time
	tries    int
}

var errEmailGone = errors.New("email change gone")

// sendMail verschickt über die Mail-Einstellungen des Servers.
func (s *Service) sendMail(to string, t core.EmailTemplate) error {
	meta := s.app.Settings().Meta
	return s.app.NewMailClient().Send(&mailer.Message{
		From:    netmail.Address{Name: meta.SenderName, Address: meta.SenderAddress},
		To:      []netmail.Address{{Address: to}},
		Subject: t.Subject,
		HTML:    t.Body,
	})
}

func newEmailCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n), nil
}

// pendingEmail liefert den offenen Wechsel eines Kontos (Kopie) und räumt abgelaufene weg.
func (s *Service) pendingEmail(user *core.Record, now time.Time) *emailChange {
	s.emailMu.Lock()
	defer s.emailMu.Unlock()
	return s.pendingEmailLocked(user, now)
}

func (s *Service) pendingEmailLocked(user *core.Record, now time.Time) *emailChange {
	for id, p := range s.emailChanges {
		if !now.Before(p.expires) {
			delete(s.emailChanges, id)
		}
	}
	p, ok := s.emailChanges[user.Id]
	if !ok {
		return nil
	}
	if p.tokenKey != user.TokenKey() {
		delete(s.emailChanges, user.Id)
		return nil
	}
	return &p
}

// tryEmailCode prüft den Code und zählt Fehlversuche in einem Schritt; ein richtiger Code ist danach verbraucht.
func (s *Service) tryEmailCode(user *core.Record, code string, now time.Time) (p *emailChange, ok bool) {
	s.emailMu.Lock()
	defer s.emailMu.Unlock()
	p = s.pendingEmailLocked(user, now)
	if p == nil {
		return nil, false
	}
	if subtle.ConstantTimeCompare([]byte(code), []byte(p.code)) == 1 {
		delete(s.emailChanges, user.Id)
		return p, true
	}
	p.tries++
	if p.tries >= emailTryLimit {
		delete(s.emailChanges, user.Id)
		return nil, false
	}
	s.emailChanges[user.Id] = *p
	return p, false
}

func emailState(p *emailChange) map[string]any {
	if p == nil {
		return map[string]any{"email": "", "expires": ""}
	}
	return map[string]any{"email": p.email, "expires": p.expires.UTC().Format(time.RFC3339)}
}

// GET /api/account/email → { email, expires }, leer ohne offenen Wechsel
func (s *Service) handleEmailGet(e *core.RequestEvent) error {
	noStore(e)
	return e.JSON(http.StatusOK, emailState(s.pendingEmail(e.Auth, s.Now())))
}

type emailInput struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// POST /api/account/email { email, password } → { email, expires }
func (s *Service) handleEmailRequest(e *core.RequestEvent) error {
	noStore(e)
	now := s.Now()
	uid := e.Auth.Id
	var in emailInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	email := strings.TrimSpace(in.Email)
	switch {
	case email == "" || utf8.RuneCountInString(email) > 255 || is.EmailFormat.Validate(email) != nil:
		return badField(e, "email", "email_invalid", msgEmailInvalid)
	case strings.EqualFold(email, e.Auth.Email()):
		return badField(e, "email", "email_same", "Das ist schon deine E-Mail-Adresse.")
	case !s.MailOn():
		return e.Error(http.StatusConflict, msgEmailOff, map[string]router.SafeErrorItem{"mail": fieldErr{"email_off", msgEmailOff}})
	}
	// Gemeinsame Sperre mit „Konto löschen“: Beide prüfen dasselbe Passwort. Platz vor der Prüfung belegen (handleDelete).
	if !s.deleteFails.Allow(uid, now) {
		return e.TooManyRequestsError("Zu viele Fehlversuche – in 10 Minuten noch einmal versuchen.", nil)
	}
	if in.Password == "" || !e.Auth.ValidatePassword(in.Password) {
		return badField(e, "password", "account_password", "Das Passwort stimmt nicht.")
	}
	s.deleteFails.Undo(uid, now)
	if !s.emailHits.Allow(uid, now) {
		return e.TooManyRequestsError("Zu viele Codes – in einer Stunde noch einmal versuchen.", nil)
	}
	if u, err := findUserByEmail(s.app, email); err != nil {
		return e.InternalServerError("", err)
	} else if u != nil {
		return badField(e, "email", "email_taken", msgEmailTaken)
	}
	code, err := newEmailCode()
	if err != nil {
		return e.InternalServerError("", err)
	}
	if err := s.Send(email, admin.EmailCodeMail(code, int(emailTTL.Minutes()), s.app.Settings().Meta.AppURL)); err != nil {
		s.emailHits.Undo(uid, now)
		// Fehlertexte von Mailservern können die Adresse enthalten: nicht ins Log
		s.app.Logger().Error("account: Code für die neue E-Mail nicht verschickt", "id", uid)
		return e.Error(http.StatusBadGateway, msgEmailSend, map[string]router.SafeErrorItem{"mail": fieldErr{"email_send", msgEmailSend}})
	}
	p := emailChange{email: email, code: code, tokenKey: e.Auth.TokenKey(), expires: now.Add(emailTTL)}
	s.emailMu.Lock()
	s.emailChanges[uid] = p
	s.emailMu.Unlock()
	s.app.Logger().Info("account: Code für neue E-Mail verschickt", "id", uid)
	return e.JSON(http.StatusOK, emailState(&p))
}

// POST /api/account/email/confirm { code } → wie die Anmeldung
func (s *Service) handleEmailConfirm(e *core.RequestEvent) error {
	noStore(e)
	var in struct {
		Code string `json:"code"`
	}
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	p, ok := s.tryEmailCode(e.Auth, strings.Join(strings.Fields(in.Code), ""), s.Now())
	if p == nil {
		return badField(e, "code", "email_code_gone", msgEmailGone)
	}
	if !ok {
		return badField(e, "code", "email_code", msgEmailCode)
	}
	var user *core.Record
	old := ""
	err := s.app.RunInTransaction(func(tx core.App) error {
		if u, err := findUserByEmail(tx, p.email); err != nil {
			return err
		} else if u != nil { // inzwischen vergeben
			return errEmailTaken
		}
		u, err := tx.FindRecordById("users", e.Auth.Id)
		if err != nil {
			return err
		}
		if u.TokenKey() != p.tokenKey { // Passwort währenddessen geändert
			return errEmailGone
		}
		old = u.Email()
		u.SetEmail(p.email) // neuer tokenKey: alle bisherigen Anmeldungen ungültig
		u.SetVerified(true)
		user = u
		return tx.Save(u)
	})
	if errors.Is(err, errEmailGone) {
		return badField(e, "code", "email_code_gone", msgEmailGone)
	}
	if errors.Is(err, errEmailTaken) {
		return badField(e, "email", "email_taken", msgEmailTaken)
	}
	if err != nil {
		s.app.Logger().Error("account: E-Mail nicht geändert", "id", e.Auth.Id, "error", err)
		return e.InternalServerError("", err)
	}
	s.app.Logger().Info("account: E-Mail geändert", "id", user.Id)
	// Die Nachricht an die bisherige Adresse hält die Antwort nicht auf; scheitert sie, bleibt die Änderung gültig.
	go func() {
		if err := s.Send(old, admin.EmailChangedMail(s.app.Settings().Meta.AppURL)); err != nil {
			s.app.Logger().Error("account: Nachricht an die bisherige E-Mail nicht verschickt", "id", user.Id)
		}
	}()
	return apis.RecordAuthResponse(e, user, "", nil)
}
