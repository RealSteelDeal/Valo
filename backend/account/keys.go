package account

import (
	"strings"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
)

// Schlüssel eigener Übungen und Routinen (Prüfung Server 23. 12. 2026, M4): `key` ist über alle Konten eindeutig, und
// Katalog-Migrationen suchen globale Übungen und Vorlagen über ihn. Ohne diese Sperre könnte ein Konto einen künftigen
// globalen Schlüssel belegen (die Migration scheitert oder überspringt die Übung) oder den Schlüssel eines anderen
// Kontos (`gk.u.<fremde ID>`). Ein Konto vergibt deshalb nur Schlüssel, die auf `.u.<eigene ID>` enden, wie es der
// Client seit jeher tut (`exerciseKey`, `routineKey`, Kopien `gk.u.<ID>`); ohne Schlüssel anlegen bleibt erlaubt.
// Ändern lässt sich ein Schlüssel nicht. Bestehende Datensätze bleiben, wie sie sind. Superuser (Migrationen,
// Dashboard) sind ausgenommen.
var ownKeyed = []string{"exercises", "templates"}

const (
	msgKeyOwner = "Der Schlüssel gehört nicht zu diesem Konto."
	msgKeyFixed = "Der Schlüssel lässt sich nicht ändern."
)

func registerKeyGuard(app core.App) {
	check := func(e *core.RecordRequestEvent) error {
		if err := checkOwnKey(e); err != nil {
			return err
		}
		return e.Next()
	}
	for _, c := range ownKeyed {
		app.OnRecordCreateRequest(c).BindFunc(check)
		app.OnRecordUpdateRequest(c).BindFunc(check)
	}
}

func checkOwnKey(e *core.RecordRequestEvent) error {
	if e.HasSuperuserAuth() || e.Auth == nil {
		return nil
	}
	key := e.Record.GetString("key")
	if !e.Record.IsNew() {
		if key == e.Record.Original().GetString("key") {
			return nil
		}
		return e.BadRequestError(msgKeyFixed, map[string]router.SafeErrorItem{"key": fieldErr{"key_fixed", msgKeyFixed}})
	}
	if key == "" || ownKey(key, e.Auth.Id) {
		return nil
	}
	return e.BadRequestError(msgKeyOwner, map[string]router.SafeErrorItem{"key": fieldErr{"key_owner", msgKeyOwner}})
}

// ownKey: `<name>.u.<ID>` mit nicht leerem Namen.
func ownKey(key, userID string) bool {
	suffix := ".u." + userID
	return userID != "" && len(key) > len(suffix) && strings.HasSuffix(key, suffix)
}
