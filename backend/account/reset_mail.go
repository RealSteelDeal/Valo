package account

import (
	"crypto/subtle"
	"net/http"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/pocketbase/ozzo-validation/v4/is"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"valo/admin"
	"valo/limit"
)

// Passwort vergessen mit Code per Mail (freunde.md 3.5, F9, 1. 1. 2027): POST /api/account/reset/mail { email } schickt
// einen Code an die Adresse des Kontos; eingelöst wird er wie der Code der einladenden Person über /api/account/reset
// (reset.go, gleiches Format). Code statt Link aus demselben Grund wie in email.go.
// Die Antwort verrät nie, ob es zur Adresse ein Konto gibt: Suchen, Code und Versand laufen erst danach, und die Grenzen
// zählen je Adresse, IP und insgesamt, gleich ob ein Konto dahintersteht. Ein gescheiterter Versand steht nur im Log.
// Falsche Eingaben entwerten sie nicht, aus demselben Grund; gegen Raten stehen je IP und insgesamt die Sperren aus
// reset.go (100 Versuche je Stunde bei 30^8 Codes).
// Offene Codes liegen nur im Speicher (als HMAC), nie in der Datenbank oder einer Sicherung.

const (
	resetMailLimit       = 5   // Codes je Adresse und Stunde (G)
	resetMailIPLimit     = 10  // Anfragen je IP und Stunde (G)
	resetMailGlobalLimit = 100 // Anfragen insgesamt je Stunde (G), schützt das Kontingent des Mail-Dienstes
	resetMailKeep        = time.Hour

	msgResetMailMany = "Zu viele Codes – in einer Stunde noch einmal versuchen."
)

type resetMail struct {
	hash     string
	tokenKey string // ein neues Passwort oder eine neue E-Mail macht den Code ungültig
	expires  time.Time
}

// POST /api/account/reset/mail { email } → { minutes }
func (s *Service) handleResetMail(e *core.RequestEvent) error {
	noStore(e)
	now := s.Now()
	var in struct {
		Email string `json:"email"`
	}
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	email := strings.TrimSpace(in.Email)
	if email == "" || utf8.RuneCountInString(email) > 255 || is.EmailFormat.Validate(email) != nil {
		return badField(e, "email", "email_invalid", msgEmailInvalid)
	}
	if !s.MailOn() {
		return e.Error(http.StatusConflict, msgEmailOff, map[string]router.SafeErrorItem{"mail": fieldErr{"email_off", msgEmailOff}})
	}
	if !s.resetMailIP.Allow(limit.IPKey(e.RealIP()), now) || !s.resetMailHits.Allow(strings.ToLower(email), now) {
		return e.TooManyRequestsError(msgResetMailMany, nil)
	}
	if !s.resetMailAll.Allow("", now) {
		if s.capWarned.Allow("reset-mail", now) {
			s.app.Logger().Warn("account: Deckel für Reset-Codes per Mail erreicht, der Weg ist bis zu einer Stunde gesperrt")
		}
		return e.TooManyRequestsError(msgResetMailMany, nil)
	}
	go s.sendResetMail(email)
	return e.JSON(http.StatusOK, map[string]any{"minutes": int(resetTTL.Minutes())})
}

// sendResetMail legt einen Code an und verschickt ihn, wenn es das Konto gibt. Frühere Codes gelten weiter: Sonst
// könnte jeder, der die Adresse kennt, mit einer Anfrage den gerade verschickten Code entwerten.
func (s *Service) sendResetMail(email string) {
	user, err := findUserByEmail(s.app, email)
	if err != nil {
		s.app.Logger().Error("account: Reset-Code per Mail nicht angelegt", "error", err)
		return
	}
	if user == nil {
		return
	}
	pepper, err := s.codePepper()
	if err != nil {
		s.app.Logger().Error("account: Reset-Code per Mail nicht angelegt", "id", user.Id, "error", err)
		return
	}
	code, err := newCode()
	if err != nil {
		s.app.Logger().Error("account: Reset-Code per Mail nicht angelegt", "id", user.Id, "error", err)
		return
	}
	s.putResetMail(user.Id, resetMail{hash: codeHash(pepper, code), tokenKey: user.TokenKey(), expires: s.Now().Add(resetTTL)})
	// An die Adresse im Konto, nicht an die eingetippte Schreibweise
	if err := s.Send(user.Email(), admin.ResetCodeMail(formatCode(code), int(resetTTL.Minutes()), s.app.Settings().Meta.AppURL)); err != nil {
		// Fehlertexte von Mailservern können die Adresse enthalten: nicht ins Log
		s.app.Logger().Error("account: Reset-Code per Mail nicht verschickt", "id", user.Id)
		return
	}
	s.app.Logger().Info("account: Reset-Code per Mail verschickt", "id", user.Id)
}

// takeResetMail nimmt den Code eines Kontos an sich, wenn er stimmt und noch gilt ("open"): Gleichzeitige Anfragen
// kommen damit nicht zweimal durch. Scheitert das Speichern danach, legt putResetMail ihn zurück.
func (s *Service) takeResetMail(user *core.Record, hash string, now time.Time) (resetMail, string) {
	s.resetMailMu.Lock()
	defer s.resetMailMu.Unlock()
	for id, list := range s.resetMails {
		list = slices.DeleteFunc(list, func(m resetMail) bool { return !now.Before(m.expires.Add(resetMailKeep)) })
		if s.resetMails[id] = list; len(list) == 0 {
			delete(s.resetMails, id)
		}
	}
	list := s.resetMails[user.Id]
	i := slices.IndexFunc(list, func(m resetMail) bool {
		return m.tokenKey == user.TokenKey() && subtle.ConstantTimeCompare([]byte(m.hash), []byte(hash)) == 1
	})
	if i < 0 {
		return resetMail{}, ""
	}
	m := list[i]
	if !now.Before(m.expires) {
		return resetMail{}, "expired"
	}
	s.resetMails[user.Id] = slices.Delete(list, i, i+1)
	return m, "open"
}

func (s *Service) putResetMail(id string, m resetMail) {
	s.resetMailMu.Lock()
	defer s.resetMailMu.Unlock()
	s.resetMails[id] = append(s.resetMails[id], m)
}
