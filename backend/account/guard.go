package account

import (
	"bytes"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"trainingslog/push"
	"trainingslog/vault"
)

// Sperre ohne Einwilligung A (docs/konzepte/freunde.md 3.6, D8, Schnitt F6; Sicherheitsnetz, G): Ein Konto ab dem
// Stichtag (push.LegacyBefore) ohne erteilte A darf über die Records-API (auch Batch) nichts anlegen oder ändern, was
// seine Trainings-, Körper- und Pulsdaten trägt. Der Client sendet ohne A ohnehin nichts (Pflichtbildschirm, Outbox
// und Kontofelder halten an); im Dashboard angelegte Konten treffen den Fall, über die Registrierung (F8) nie.
// Bestandskonten bleiben frei (D10: die alte App des Betreibers darf nicht stillstehen). Löschen bleibt erlaubt, ebenso
// Passwort ändern (kein JSON-Feld). Superuser sind ausgenommen. B prüft der Server nicht (coach ist verschlüsselt).

// consentGuarded: Collections, deren Datensätze nur mit A entstehen bzw. sich ändern.
var consentGuarded = []string{"sessions", "set_logs", "cardio_logs", "templates", "exercises", "activities", "body_photos"}

const msgConsentA = "Ohne deine Einwilligung speichert die App nichts. Bitte in der App zustimmen."

func registerConsentGuard(app core.App) {
	check := func(e *core.RecordRequestEvent) error {
		if err := requireConsentA(e); err != nil {
			return err
		}
		return e.Next()
	}
	for _, c := range consentGuarded {
		app.OnRecordCreateRequest(c).BindFunc(check)
		app.OnRecordUpdateRequest(c).BindFunc(check)
	}
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		if !jsonChanged(e.Record) {
			return e.Next()
		}
		return check(e)
	})
}

func requireConsentA(e *core.RecordRequestEvent) error {
	if e.HasSuperuserAuth() || e.Auth == nil || push.LegacyAccount(e.Auth) {
		return nil
	}
	ok, err := HasConsentA(e.App, e.Auth.Id)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if ok {
		return nil
	}
	return e.ForbiddenError(msgConsentA, map[string]router.SafeErrorItem{"consent": fieldErr{"consent_required", msgConsentA}})
}

// HasConsentA: jüngster Eintrag der Art a ist erteilt (gleich welcher Fassung; eine ältere fragt die App erneut, D9,
// ohne Server-Block).
func HasConsentA(app core.App, userID string) (bool, error) {
	list, err := app.FindRecordsByFilter("consent_log", "user = {:u} && kind = 'a'", "-at,-created", 1, 0, dbx.Params{"u": userID})
	if err != nil {
		return false, err
	}
	return len(list) == 1 && list[0].GetBool("given"), nil
}

// jsonChanged: Die Anfrage ändert ein JSON-Feld am Konto (Kontofelder wie coach, notify, body_log, enc_*, crypt).
func jsonChanged(r *core.Record) bool {
	orig := r.Original()
	for _, f := range r.Collection().Fields {
		if f.Type() != core.FieldTypeJSON {
			continue
		}
		if !bytes.Equal(vault.Raw(r, f.GetName()), vault.Raw(orig, f.GetName())) {
			return true
		}
	}
	return false
}
