package account

import (
	"database/sql"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"

	"valo/limit"
)

// Konto löschen (docs/konzepte/freunde.md 3.9, D18): nur über POST /api/account/delete mit Passwort, weil
// users.deleteRule null ist (users_auth_hardening). Eine Transaktion in fester Reihenfolge: erst die Einheiten
// (Kaskade auf set_logs/cardio_logs), dann die eigenen Einladungen, dann das Konto (Kaskade auf exercises,
// templates, activities, body_photos und reports samt Dateien, live_sessions, push_*, hr_*, consent_log, inviters; fremde
// invites.target/used_by werden geleert).
// Die Reihenfolge ist nötig: PocketBase kaskadiert alphabetisch, exercises vor sessions, und set_logs.exercise
// ist Pflicht ohne Kaskade – ein Konto mit eigener Übung samt Sätzen ließe sich sonst nicht löschen.
// Die CLAUDE.md-Regel „nie hart löschen“ schützt Verweise alter Clients; für das ganze Konto gilt sie nicht (G).

const (
	deleteFailLimit = 5 // Versuche mit Passwort je Konto in 10 min (G, Konzept 5.3)
	deleteWindow    = 10 * time.Minute
	existsLimit     = 30 // Anfragen je IP in 10 min (G, Konzept 5.3)
)

// DeleteAccount löscht ein Konto mit allem, was dazugehört, in einer Transaktion. Bei einem Fehler bleibt alles
// bestehen. Liefert die Zahl der gelöschten Einheiten (für das Log, nie Inhalte).
func DeleteAccount(app core.App, userID string) (int, error) {
	n := 0
	err := app.RunInTransaction(func(tx core.App) error {
		user, err := tx.FindRecordById("users", userID)
		if err != nil {
			return err
		}
		sessions, err := tx.FindAllRecords("sessions", dbx.HashExp{"user": userID})
		if err != nil {
			return err
		}
		for _, r := range sessions {
			if err := tx.Delete(r); err != nil {
				return err
			}
		}
		n = len(sessions)
		invites, err := tx.FindAllRecords("invites", dbx.HashExp{"created_by": userID})
		if err != nil {
			return err
		}
		for _, r := range invites {
			if err := tx.Delete(r); err != nil {
				return err
			}
		}
		return tx.Delete(user)
	})
	return n, err
}

type deleteInput struct {
	Password string `json:"password"`
}

// handleDelete: Jeder Versuch mit lesbarer Anfrage belegt seinen Platz im Limit, bevor das Passwort geprüft wird.
// Belegen und Prüfen des Limits sind ein Schritt (Allow unter einem Mutex): Gleichzeitige Anfragen kommen so nicht
// alle an einer noch leeren Sperre vorbei, während bcrypt noch rechnet. Ist das Limit erreicht, wird das Passwort
// gar nicht erst geprüft (sonst verriete eine richtige Eingabe nach der Sperre den Treffer). Ein Versuch mit dem
// richtigen Passwort zählt mit; er löscht das Konto, danach gibt es nichts mehr zu zählen.
func (s *Service) handleDelete(e *core.RequestEvent) error {
	noStore(e)
	now := s.Now()
	uid := e.Auth.Id
	var in deleteInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	if !s.deleteFails.Allow(uid, now) {
		return e.TooManyRequestsError("Zu viele Fehlversuche – in 10 Minuten noch einmal versuchen.", nil)
	}
	if in.Password == "" || !e.Auth.ValidatePassword(in.Password) {
		return badField(e, "password", "account_password", "Das Passwort stimmt nicht.")
	}
	n, err := DeleteAccount(s.app, uid)
	if err != nil {
		return e.InternalServerError("Das Konto konnte nicht gelöscht werden. Es ist unverändert.", err)
	}
	// Erst nach dem Commit: ein Eintrag für ein nicht gelöschtes Konto würde es beim nächsten Start löschen.
	if err := s.recordDeletion(uid, now); err != nil {
		s.app.Logger().Error("account: Lösch-Liste nicht geschrieben", "id", uid, "error", err)
	}
	s.app.Logger().Info("account: Konto gelöscht", "id", uid, "sessions", n)
	return e.JSON(http.StatusOK, map[string]any{"deleted": true})
}

// PocketBase-IDs: 15 Zeichen a–z, 0–9 (Standard-Muster des id-Felds).
var idPattern = regexp.MustCompile(`^[a-z0-9]{15}$`)

// handleExists: Ein Gerät, dessen Anmeldung mit 401 endet, unterscheidet damit „Konto gelöscht“ von „Anmeldung
// abgelaufen“ (3.9 Punkt 5). Verrät nur, ob es zu einer 15-stelligen Zufalls-ID ein Konto gibt (G).
func (s *Service) handleExists(e *core.RequestEvent) error {
	noStore(e)
	if !s.existsHits.Allow(limit.IPKey(e.RealIP()), s.Now()) {
		return e.TooManyRequestsError("Zu viele Anfragen – in 10 Minuten noch einmal versuchen.", nil)
	}
	id := strings.TrimSpace(e.Request.URL.Query().Get("id"))
	if !idPattern.MatchString(id) {
		return badField(e, "id", "account_id", "Ungültige Konto-ID.")
	}
	_, err := s.app.FindRecordById("users", id)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]bool{"exists": err == nil})
}

func noStore(e *core.RequestEvent) {
	e.Response.Header().Set("Cache-Control", "no-store")
}
