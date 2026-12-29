package account

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"unicode/utf8"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Passwort vergessen ohne Mail (docs/konzepte/freunde.md 3.5, 5.2, 5.3, D11; Schnitt F7): POST /api/account/reset
// { email, code, password } setzt mit einem Reset-Code des Einladenden ein neues Passwort, macht damit alle Anmeldungen
// des Kontos ungültig (neuer tokenKey) und antwortet wie die Anmeldung, damit die App direkt angemeldet ist.
// Raten: Jede Anfrage belegt vor der Prüfung einen Platz je IP (10 in 10 min) und im globalen Deckel (100 je Stunde);
// nur eine erfolgreiche gibt ihn zurück. Ein falscher Code für eine gefundene E-Mail zählt zusätzlich je Konto; nach 5
// verfallen dessen offene Reset-Codes. Unbekannte E-Mail, falscher, verwendeter oder widerrufener Code ergeben denselben
// Fehler; nur ein abgelaufener Code mit richtiger E-Mail sagt „abgelaufen“ (G). Die Verschlüsselung hängt nicht am
// Passwort: Ein Reset öffnet nie die verschlüsselten Angaben (freunde-e2e.md 5.4).

const (
	msgResetCode    = "Code oder E-Mail stimmt nicht."
	msgResetExpired = "Der Code ist abgelaufen – frag nach einem neuen."
	passwordMin     = 10 // wie die Migration *_users_auth_hardening.js (D13)
	// Wie PocketBase: höchstens 71 Zeichen (Runen); bcrypt nimmt zusätzlich höchstens 72 Bytes, Umlaute zählen dabei
	// doppelt (Korrektur A23: vorher 71 Bytes mit dem Text „Höchstens 71 Zeichen.“).
	passwordMax      = 71
	passwordMaxBytes = 72
	msgPasswordBytes = "Zu lang – Umlaute und Sonderzeichen zählen dabei mehrfach."
)

type resetInput struct {
	Email    string `json:"email"`
	Code     string `json:"code"`
	Password string `json:"password"`
}

func (s *Service) handleAccountReset(e *core.RequestEvent) error {
	noStore(e)
	now := s.Now()
	var in resetInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	if utf8.RuneCountInString(in.Password) < passwordMin {
		return badField(e, "password", "reset_password", "Mindestens 10 Zeichen.")
	}
	if utf8.RuneCountInString(in.Password) > passwordMax {
		return badField(e, "password", "reset_password", "Höchstens 71 Zeichen.")
	}
	if len(in.Password) > passwordMaxBytes {
		return badField(e, "password", "reset_password", msgPasswordBytes)
	}
	done, err := s.codeGate(e, capReset)
	if err != nil {
		return err
	}
	ok := false
	defer func() { done(ok) }()

	user, err := findUserByEmail(s.app, in.Email)
	if err != nil {
		return e.InternalServerError("", err)
	}
	// Auch ohne Konto zur E-Mail denselben Weg rechnen (Geheimnis lesen, Hash, Abfrage): Sonst verriete die Antwortzeit,
	// ob es das Konto gibt (Prüfung Server 23. 12. 2026, N9).
	target := "-"
	if user != nil {
		target = user.Id
	}
	pepper, err := s.codePepper()
	if err != nil {
		return e.InternalServerError("", err)
	}
	code, valid := normalizeCode(in.Code)
	var inv *core.Record
	if valid {
		list, err := s.app.FindRecordsByFilter("invites", "kind = 'reset' && code_hash = {:h} && target = {:t}", "", 1, 0,
			dbx.Params{"h": codeHash(pepper, code), "t": target})
		if err != nil {
			return e.InternalServerError("", err)
		}
		if len(list) == 1 {
			inv = list[0]
		}
	}
	if user == nil {
		return badField(e, "code", "reset_code", msgResetCode)
	}
	state := ""
	if inv != nil {
		state = codeState(inv, now)
	}
	if state != "open" {
		// Falscher Code für ein vorhandenes Konto: nach 5 verfallen dessen offene Reset-Codes (5.2)
		s.resetFails.Allow(user.Id, now)
		if s.resetFails.Blocked(user.Id, now) {
			if err := revokeOpenResets(s.app, user.Id, "", now); err != nil {
				s.app.Logger().Error("account: Reset-Codes nicht widerrufen", "target", user.Id, "error", err)
			}
		}
		if state == "expired" {
			return badField(e, "code", "reset_expired", msgResetExpired)
		}
		return badField(e, "code", "reset_code", msgResetCode)
	}

	removed := 0
	err = s.app.RunInTransaction(func(tx core.App) error {
		r, err := tx.FindRecordById("invites", inv.Id)
		if err != nil {
			return err
		}
		if codeState(r, now) != "open" { // gleichzeitig eingelöst
			return errCodeUsed
		}
		u, err := tx.FindRecordById("users", user.Id)
		if err != nil {
			return err
		}
		u.SetPassword(in.Password) // neuer tokenKey: alle bisherigen Anmeldungen ungültig
		// Nur ein Prüffehler am Passwort ist ein Eingabefehler; alles andere (Datenbank, andere Felder) endet als 500
		// mit Logeintrag, statt der Nutzerin ein passendes Passwort als falsch zu melden.
		if f := u.Collection().Fields.GetByName(core.FieldNamePassword); f != nil {
			if err := f.ValidateValue(context.Background(), tx, u); err != nil {
				return errPasswordInvalid
			}
		}
		if err := tx.Save(u); err != nil {
			return err
		}
		r.Set("used_at", pbTime(now))
		r.Set("used_by", u.Id)
		if err := tx.Save(r); err != nil {
			return err
		}
		user = u
		if removed, err = removePasskeys(tx, u.Id); err != nil {
			return err
		}
		return revokeOpenResets(tx, u.Id, "", now)
	})
	switch {
	case errors.Is(err, errCodeUsed):
		return badField(e, "code", "reset_code", msgResetCode)
	case errors.Is(err, errPasswordInvalid):
		ok = true // Code stimmte; nur das Passwort passt nicht
		return badField(e, "password", "reset_password", "Das Passwort passt nicht (10 bis 71 Zeichen).")
	case err != nil:
		s.app.Logger().Error("account: Passwort mit Reset-Code nicht gesetzt", "id", user.Id, "error", err)
		return e.InternalServerError("Das Passwort konnte nicht gesetzt werden.", err)
	}
	ok = true
	s.app.Logger().Info("account: Passwort mit Reset-Code gesetzt", "id", user.Id, "passkeys", removed)
	e.Response.Header().Set("Cache-Control", "no-store")
	return apis.RecordAuthResponse(e, user, "", map[string]any{"passkeys_removed": removed})
}

// removePasskeys löscht die Passkeys eines Kontos (Prüfung Server 23. 12. 2026, N5): Wer das Passwort zurücksetzt,
// hat die Kontrolle über die Anmeldung womöglich verloren; ein fremder Passkey bliebe sonst gültig. Gilt für den Code
// des Einladenden (hier) und für den Link aus der Mail (`registerPasskeyReset`); „Passwort ändern“ mit dem alten
// Passwort lässt sie stehen. Das Sheet „Passwort vergessen?“ sagt es vorher, die Antwort nennt die Anzahl.
func removePasskeys(app core.App, userID string) (int, error) {
	keys, err := app.FindRecordsByFilter("passkeys", "user = {:u}", "", 0, 0, dbx.Params{"u": userID})
	if err != nil {
		return 0, err
	}
	for _, k := range keys {
		if err := app.Delete(k); err != nil {
			return 0, err
		}
	}
	return len(keys), nil
}

// registerPasskeyReset: Auch das Zurücksetzen über den Link aus der Mail (PocketBase `confirm-password-reset`, möglich
// seit SMTP eingetragen ist) entfernt die Passkeys, nachdem das neue Passwort gespeichert ist.
func registerPasskeyReset(app core.App) {
	app.OnRecordConfirmPasswordResetRequest("users").BindFunc(func(e *core.RecordConfirmPasswordResetRequestEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		if e.Record == nil {
			return nil
		}
		n, err := removePasskeys(e.App, e.Record.Id)
		if err != nil {
			e.App.Logger().Error("account: Passkeys nach dem Zurücksetzen per Mail nicht entfernt", "id", e.Record.Id, "error", err)
			return nil
		}
		e.App.Logger().Info("account: Passwort per Mail zurückgesetzt", "id", e.Record.Id, "passkeys", n)
		return nil
	})
	// Setzt der Betreiber das Passwort im Dashboard (Superuser), gilt dasselbe. Ändert das Konto sein Passwort selbst mit
	// dem alten, bleiben die Passkeys.
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		changed := e.HasSuperuserAuth() && e.Record.GetString("password:hash") != e.Record.Original().GetString("password:hash")
		if err := e.Next(); err != nil || !changed {
			return err
		}
		n, err := removePasskeys(e.App, e.Record.Id)
		if err != nil {
			e.App.Logger().Error("account: Passkeys nach neuem Passwort aus dem Dashboard nicht entfernt", "id", e.Record.Id, "error", err)
			return nil
		}
		e.App.Logger().Info("account: Passwort im Dashboard gesetzt", "id", e.Record.Id, "passkeys", n)
		return nil
	})
}

var (
	errCodeUsed        = errors.New("code used")
	errPasswordInvalid = errors.New("password invalid")
)

// findUserByEmail ohne Unterschied der Groß-/Kleinschreibung (Tastaturen am Handy beginnen gern groß); nil = keins.
func findUserByEmail(app core.App, email string) (*core.Record, error) {
	email = strings.TrimSpace(email)
	if email == "" {
		return nil, nil
	}
	u := &core.Record{}
	err := app.RecordQuery("users").AndWhere(dbx.NewExp("lower([[email]]) = lower({:e})", dbx.Params{"e": email})).Limit(1).One(u)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return u, nil
}
