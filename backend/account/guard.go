package account

import (
	"bytes"
	"reflect"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"valo/push"
	"valo/vault"
)

// Sperre ohne Einwilligung A (docs/konzepte/freunde.md 3.6, D8, Schnitt F6; Sicherheitsnetz, G): Ein Konto ab dem
// Stichtag (push.LegacyBefore) ohne erteilte A darf über die Records-API (auch Batch) nichts anlegen oder ändern, was
// seine Trainings-, Körper- und Pulsdaten trägt; den Puls-Import (`/api/hr/key` anlegen, `/api/hr/import`) sperrt
// backend/hrimport mit derselben Prüfung (`ConsentOK`, in main.go übergeben). Der Client sendet ohne A ohnehin nichts (Pflichtbildschirm, Outbox
// und Kontofelder halten an); im Dashboard angelegte Konten treffen den Fall, über die Registrierung (F8) nie.
// Bestandskonten bleiben frei (D10: die alte App des Betreibers darf nicht stillstehen). Löschen bleibt erlaubt, ebenso
// Passwort und E-Mail ändern (Anmeldefelder, siehe authFields). Superuser sind ausgenommen. B prüft der Server nicht
// (coach ist verschlüsselt). Seit 24. 12. 2026 (Abgleich Code und Doku) gilt die Sperre am Konto für jedes Feld außer
// den Anmeldefeldern (vorher nur für JSON-Felder: Name, `remind_lead` und `e2e_on` gingen durch), und die eigenen
// Routen für Push-Abos, geplante Mitteilungen (backend/push) und neue Passkeys (backend/passkey) prüfen `ConsentOK`
// ebenso, auch Einladen und Reset-Codes erzeugen (invite.go); Anmelden mit Passkey, Abbestellen, Absagen und
// Widerrufen bleiben frei.

// consentGuarded: Collections, deren Datensätze nur mit A entstehen bzw. sich ändern.
var consentGuarded = []string{"sessions", "set_logs", "cardio_logs", "templates", "exercises", "activities", "body_photos"}

const msgConsentA = "Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen."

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
		if !accountDataChanged(e.Record) {
			return e.Next()
		}
		return check(e)
	})
}

// ConsentOK: Das Konto darf am Server etwas anlegen oder ändern (Bestandskonto oder A erteilt).
func ConsentOK(app core.App, user *core.Record) (bool, error) {
	if push.LegacyAccount(user) {
		return true, nil
	}
	return HasConsentA(app, user.Id)
}

func requireConsentA(e *core.RecordRequestEvent) error {
	if e.HasSuperuserAuth() || e.Auth == nil {
		return nil
	}
	ok, err := ConsentOK(e.App, e.Auth)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if ok {
		return nil
	}
	return e.ForbiddenError(msgConsentA, map[string]router.SafeErrorItem{"consent": fieldErr{"consent_required", msgConsentA}})
}

// consentDenied: dieselbe Prüfung für eigene Routen dieses Pakets (Einladen, Reset-Code erzeugen).
func consentDenied(e *core.RequestEvent) error {
	if e.Auth == nil {
		return nil
	}
	ok, err := ConsentOK(e.App, e.Auth)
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

// authFields: Felder am Konto, die zur Anmeldung gehören und ohne A änderbar bleiben (Passwort ändern, E-Mail-Wechsel
// von PocketBase); `id`, `created` und `updated` setzt der Server.
var authFields = map[string]bool{
	"id": true, "created": true, "updated": true,
	core.FieldNamePassword: true, core.FieldNameTokenKey: true, core.FieldNameEmail: true,
	core.FieldNameEmailVisibility: true, core.FieldNameVerified: true,
}

// accountDataChanged: Die Anfrage ändert ein Feld am Konto, das nicht zur Anmeldung gehört (Kontofelder wie coach,
// notify, body_log, enc_*, crypt, aber auch Name, remind_lead und e2e_on). Ein neues Feld ist damit von selbst gesperrt.
func accountDataChanged(r *core.Record) bool {
	orig := r.Original()
	for _, f := range r.Collection().Fields {
		name := f.GetName()
		if authFields[name] {
			continue
		}
		if f.Type() == core.FieldTypeJSON {
			if !bytes.Equal(vault.Raw(r, name), vault.Raw(orig, name)) {
				return true
			}
			continue
		}
		if !reflect.DeepEqual(r.Get(name), orig.Get(name)) {
			return true
		}
	}
	return false
}
