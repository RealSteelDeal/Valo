// Package vault schützt die Gesundheitsangaben am Konto vor Klartext am Server (Ende-zu-Ende-Verschlüsselung
// Stufe 1, docs/konzepte/freunde-e2e.md 6.2, Schnitt F-E2). Ver- und entschlüsselt wird nur im Client
// (web/src/lib/vault.js); der Server kennt keinen Schlüssel und prüft nur, was am Datensatz `users` landet:
//
//   - Bei eingeschalteter Verschlüsselung (`e2e_on`) dürfen die geheimen Felder (`PlainFields`) keinen Klartext
//     bekommen; sie stehen dann nur als `enc_<feld>` am Konto. Für neue Konten (ab dem Stichtag push.LegacyBefore)
//     gilt das auch ohne `e2e_on` (`guardNewAccounts`, seit F-E4: Der Client richtet die Verschlüsselung unter
//     Einstellungen → Konto und Sicherheit → Verschlüsselung ein und hält die Angaben bis dahin nur auf dem Gerät).
//   - `e2e_on` lässt sich nicht ausschalten, nur zurücksetzen (Schlüsseldaten und alle `enc_*` zugleich leer).
//   - `crypt` und `enc_*` brauchen den Aufbau aus vault.js (`validCrypt`, `validBlob`) und gehören zu `e2e_on`.
//
// Superuser (Dashboard) sind ausgenommen (Pflege). Der Hook hängt an den Anfragen der Records-API (auch Batch);
// eigene Go-Routen speichern ohne ihn und schreiben diese Felder nicht.
//
// Datenschutz: Fehlertexte und Logs nennen nur Feldnamen, nie Inhalte.
package vault

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"math"
	"regexp"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/types"

	"valo/push"
)

// PlainFields: geheime Kontofelder (vault.js SECRET_FIELDS plus body_more, koerper-p4.md 3.2.2, und seit 22. 12. 2026
// break_notes, Grund einer Pause, wochenplan-pause.md 3.5).
var PlainFields = []string{"coach", "profile", "body_log", "body_more", "ex_notes", "tips", "break_notes"}

// encryptedOnly: geheime Felder, die nie als Klartext am Server stehen, auch nicht bei Bestandskonten ohne
// Verschlüsselung (der Pausengrund „Krank“ kam nach dem Stichtag; ohne eingerichtete Verschlüsselung bleibt er auf dem
// Gerät, userField `encryptedOnly`).
var encryptedOnly = []string{"break_notes"}

// Grenzen wie vault.js (KDF_ITER_MIN/MAX, SALT_BYTES, IV_BYTES); Test vaultServer.test.js gleicht sie ab.
const (
	Version   = 1
	Alg       = "A256GCM"
	IterMin   = 100_000
	IterMax   = 10_000_000
	SaltBytes = 16
	IVBytes   = 12
	WrapBytes = 32 + 16 // eingepackter AES-256-Schlüssel plus GCM-Tag
	ivChars   = 16      // 12 Byte als Base64url ohne Auffüllung
	ctMin     = 22      // mindestens das GCM-Tag (16 Byte)
)

// guardNewAccounts: Klartext-Sperre für neue Konten auch ohne `e2e_on` (Konzept 6.2). An seit F-E4, zusammen mit
// dem Client, der verschlüsseln kann (`vaultPolicy.requireNewAccounts` in userField.js, Seite /einstellungen/sicherheit)
// und vor der ersten Einladung (F8). Eine Variable, damit Tests den Stand vor F-E4 nachstellen können.
var guardNewAccounts = true

// MustEncrypt entscheidet, ob ein Konto Gesundheitsangaben nur verschlüsselt speichern darf (freunde-e2e.md 6.2):
// mit eingeschalteter Verschlüsselung (`e2e_on`) oder wenn es kein Bestandskonto ist (ab dem Stichtag
// push.LegacyBefore; beim Anlegen immer). Die Regel steht nur hier; der Foto-Hook (backend/photos, koerper-p4.md
// 3.4.2) nutzt sie unmittelbar. Für die Kontofelder gilt der zweite Teil über guardNewAccounts (seit F-E4 an).
func MustEncrypt(user *core.Record) bool {
	return user.GetBool("e2e_on") || user.IsNew() || !push.LegacyAccount(user)
}

// Key liefert die Kennung (`kid`) des Kontoschlüssels, wenn die Verschlüsselung eingeschaltet ist und `crypt` den
// Aufbau aus vault.js hat; sonst false.
func Key(user *core.Record) (string, bool) {
	if !user.GetBool("e2e_on") {
		return "", false
	}
	return validCrypt(rawOf(user, "crypt"))
}

// Raw: JSON eines Felds ohne Leerraum außen; nil, wenn nicht gesetzt (für Vergleiche in anderen Hooks).
func Raw(r *core.Record, name string) []byte { return rawOf(r, name) }

// Empty: JSON ohne Inhalt (nichts, null, "", {} oder []).
func Empty(raw []byte) bool { return empty(raw) }

// ValidPhotoEnc prüft den Umschlag eines verschlüsselten Fotos (koerper-p4.md 3.5, Gegenstück photos.js ab P4-7):
// { v: 1, kid, wk: { iv, ct }, iv_file, iv_thumb, next?: { kid, wk } }. `wk` ist der mit dem Kontoschlüssel
// eingepackte Foto-Schlüssel (AES-256 plus GCM-Tag), `kid` gleich dem des Kontos; `next` trägt beim neuen
// Kontoschlüssel (freunde-e2e.md 7.7 b) den neu eingepackten Foto-Schlüssel und darf eine andere Kennung haben.
// Mit `prev` (gespeicherter Umschlag) müssen iv_file und iv_thumb gleich bleiben: Die Dateien ändern sich nie, nur
// das Einpacken des Foto-Schlüssels (G).
func ValidPhotoEnc(raw, prev []byte, kid string) bool {
	m, ok := object(raw)
	if !ok || !isInt(m["v"], Version, Version) {
		return false
	}
	if k, ok := str(m, "kid"); !ok || k != kid || !kidRE.MatchString(k) || !validWrap(m["wk"]) {
		return false
	}
	ivFile, okF := str(m, "iv_file")
	ivThumb, okT := str(m, "iv_thumb")
	if !okF || !okT || bytesLen(ivFile) != IVBytes || bytesLen(ivThumb) != IVBytes {
		return false
	}
	if next, ok := m["next"]; ok && string(bytes.TrimSpace(next)) != "null" {
		n, ok := object(next)
		if k, okK := str(n, "kid"); !ok || !okK || !kidRE.MatchString(k) || !validWrap(n["wk"]) {
			return false
		}
	}
	if prev != nil {
		p, ok := object(prev)
		pf, _ := str(p, "iv_file")
		pt, _ := str(p, "iv_thumb")
		if !ok || pf != ivFile || pt != ivThumb {
			return false
		}
	}
	return true
}

// validWrap: eingepackter AES-256-Schlüssel { iv (12 Byte), ct (32 Byte plus GCM-Tag) } wie `wp` in crypt.
func validWrap(raw json.RawMessage) bool {
	w, ok := object(raw)
	return ok && b64Len(w, "iv") == IVBytes && b64Len(w, "ct") == WrapBytes
}

// EncField: Feld der verschlüsselten Fassung (`enc_coach` …).
func EncField(field string) string { return "enc_" + field }

var (
	kidRE = regexp.MustCompile(`^[0-9a-f]{16}$`)
	b64RE = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)
)

const (
	msgPlain = "Gesundheitsangaben werden nur verschlüsselt gespeichert."
	msgOff   = "Die Verschlüsselung lässt sich nicht ausschalten, nur zurücksetzen."
	msgState = "Verschlüsselte Angaben nur mit eingeschalteter Verschlüsselung und gültigem Schlüssel."
	msgForm  = "Verschlüsselte Angaben haben einen ungültigen Aufbau."
)

// Register hängt die Prüfung an Anlegen und Ändern von `users` über die Records-API.
func Register(app core.App) {
	app.OnRecordCreateRequest("users").BindFunc(guard)
	app.OnRecordUpdateRequest("users").BindFunc(guard)
}

func guard(e *core.RecordRequestEvent) error {
	if e.HasSuperuserAuth() {
		return e.Next()
	}
	if field, code, msg := Check(e.Record); field != "" {
		return e.BadRequestError(msg, map[string]router.SafeErrorItem{field: fieldErr{code, msg}})
	}
	return e.Next()
}

// Check prüft den Endzustand eines Kontos (e.Record nach dem Laden der Anfrage) gegen den gespeicherten Stand
// (Original). Ergebnis: leeres Feld = in Ordnung, sonst Feld, Fehlerkennung und Text.
func Check(r *core.Record) (field, code, msg string) {
	isNew := r.IsNew()
	orig := r.Original()
	changed := func(name string) bool {
		return isNew || !bytes.Equal(rawOf(r, name), rawOf(orig, name))
	}
	on := r.GetBool("e2e_on")
	wasOn := !isNew && orig.GetBool("e2e_on")
	turningOn := on && !wasOn
	dropStale(r, changed, wasOn && !on)

	// Ausschalten gibt es nicht (Konzept 7.7, G); Zurücksetzen leert crypt und alle enc_* zugleich.
	if wasOn && !on && !allEmpty(r) {
		return "e2e_on", "vault_off", msgOff
	}

	// Klartext: bei E2E bzw. (mit guardNewAccounts) neuen Konten (beim Anlegen immer neu). Nur Felder, die diese
	// Anfrage setzt bzw. die beim Einschalten noch stehen; ein älterer Wert blockiert keine andere Änderung (z. B.
	// Wochenplan), G.
	if on || (guardNewAccounts && MustEncrypt(r)) {
		for _, f := range PlainFields {
			if !empty(rawOf(r, f)) && (changed(f) || turningOn) {
				return f, "vault_plain", msgPlain
			}
		}
	}
	for _, f := range encryptedOnly {
		if !empty(rawOf(r, f)) && changed(f) {
			return f, "vault_plain", msgPlain
		}
	}

	// Schlüsseldaten und verschlüsselte Felder nur zusammen mit e2e_on; geprüft, sobald eines davon geändert wird.
	touched := changed("crypt") || turningOn
	for _, f := range PlainFields {
		touched = touched || changed(EncField(f))
	}
	if !touched {
		return "", "", ""
	}
	crypt := rawOf(r, "crypt")
	kid, cryptOK := validCrypt(crypt)
	if !empty(crypt) && !cryptOK {
		return "crypt", "vault_form", msgForm
	}
	if (!empty(crypt) || turningOn) && !on {
		return "e2e_on", "vault_state", msgState
	}
	if turningOn && !cryptOK {
		return "crypt", "vault_state", msgState
	}
	for _, f := range PlainFields {
		ef := EncField(f)
		raw := rawOf(r, ef)
		if empty(raw) {
			continue
		}
		if !on || !cryptOK {
			return ef, "vault_state", msgState
		}
		if !validBlob(raw, kid) {
			return ef, "vault_form", msgForm
		}
	}
	return "", "", ""
}

// dropStale: Ältere Clients kennen die Felder aus `encryptedOnly` nicht (Pausengrund, 22. 12. 2026). Setzen sie die
// Verschlüsselung zurück bzw. erzeugen den Schlüssel neu, ohne das Feld anzufassen, fiele der alte Umschlag sonst als
// „vault_off“ bzw. „vault_form“ durch. Der Inhalt ist freiwillig, also verwerfen statt abweisen (G).
func dropStale(r *core.Record, changed func(string) bool, reset bool) {
	if r.IsNew() {
		return
	}
	kid, cryptOK := validCrypt(rawOf(r, "crypt"))
	for _, f := range encryptedOnly {
		ef := EncField(f)
		raw := rawOf(r, ef)
		if empty(raw) || changed(ef) {
			continue
		}
		if reset || (changed("crypt") && (!cryptOK || !validBlob(raw, kid))) {
			r.Set(ef, nil)
		}
	}
}

// allEmpty: crypt und alle enc_* leer (Zurücksetzen).
func allEmpty(r *core.Record) bool {
	if !empty(rawOf(r, "crypt")) {
		return false
	}
	for _, f := range PlainFields {
		if !empty(rawOf(r, EncField(f))) {
			return false
		}
	}
	return true
}

// rawOf: JSON eines Felds ohne Leerraum außen; nil, wenn nicht gesetzt.
func rawOf(r *core.Record, name string) []byte {
	if r == nil {
		return nil
	}
	switch v := r.GetRaw(name).(type) {
	case nil:
		return nil
	case types.JSONRaw:
		return bytes.TrimSpace(v)
	case []byte:
		return bytes.TrimSpace(v)
	case string:
		return bytes.TrimSpace([]byte(v))
	default:
		b, _ := json.Marshal(v)
		return b
	}
}

// empty: ohne Inhalt (nichts, null, "", {} oder []); trägt keine Angabe, ist also kein Klartext.
func empty(raw []byte) bool {
	switch string(raw) {
	case "", "null", `""`, "{}", "[]":
		return true
	}
	return false
}

// validCrypt: Aufbau wie vault.js validCrypt; liefert die Kennung des Schlüssels. Schlüssel nur exakt (wie `c.kid` im
// Client): json.Unmarshal in ein Struct ordnete auch `KID` oder `Kdf` zu, die vault.js nicht kennt.
func validCrypt(raw []byte) (string, bool) {
	c, ok := object(raw)
	if !ok {
		return "", false
	}
	kid, okKid := str(c, "kid")
	alg, _ := str(c, "alg")
	if !isInt(c["v"], Version, Version) || alg != Alg || !okKid || !kidRE.MatchString(kid) {
		return "", false
	}
	k, ok := object(c["kdf"])
	if !ok {
		return "", false
	}
	name, _ := str(k, "name")
	hash, _ := str(k, "hash")
	if name != "PBKDF2" || hash != "SHA-256" || !isInt(k["iter"], IterMin, IterMax) || b64Len(k, "salt") != SaltBytes {
		return "", false
	}
	wp, okP := object(c["wp"])
	wr, okR := object(c["wr"])
	if !okP || !okR || b64Len(wr, "salt") != SaltBytes {
		return "", false
	}
	for _, w := range []map[string]json.RawMessage{wp, wr} {
		if b64Len(w, "iv") != IVBytes || b64Len(w, "ct") != WrapBytes {
			return "", false
		}
	}
	return kid, true
}

// validBlob: Aufbau wie vault.js validBlob ({ v: 1, kid, iv (16 Zeichen), ct }) und gleiche Kennung wie crypt.
func validBlob(raw []byte, kid string) bool {
	b, ok := object(raw)
	if !ok {
		return false
	}
	bk, okK := str(b, "kid")
	iv, okI := str(b, "iv")
	ct, okC := str(b, "ct")
	return isInt(b["v"], Version, Version) && okK && kidRE.MatchString(bk) && bk == kid &&
		okI && len(iv) == ivChars && b64RE.MatchString(iv) && okC && len(ct) >= ctMin && b64RE.MatchString(ct)
}

// object: JSON-Objekt mit exakten Schlüsseln (bei doppelten gilt wie in JSON.parse der letzte).
func object(raw []byte) (map[string]json.RawMessage, bool) {
	var m map[string]json.RawMessage
	if err := json.Unmarshal(raw, &m); err != nil || m == nil {
		return nil, false
	}
	return m, true
}

// str: Zeichenkette unter genau diesem Schlüssel.
func str(m map[string]json.RawMessage, key string) (string, bool) {
	var s string
	if raw, ok := m[key]; !ok || json.Unmarshal(raw, &s) != nil {
		return "", false
	}
	return s, true
}

// b64Len: Länge der Base64url-Zeichenkette unter dem Schlüssel in Byte; -1, wenn sie fehlt oder ungültig ist.
func b64Len(m map[string]json.RawMessage, key string) int {
	s, ok := str(m, key)
	if !ok {
		return -1
	}
	return bytesLen(s)
}

// isInt: JSON-Zahl (keine Zeichenkette, wie Number.isInteger in vault.js) im Bereich.
func isInt(raw json.RawMessage, min, max float64) bool {
	var f float64
	if len(raw) == 0 || json.Unmarshal(raw, &f) != nil {
		return false
	}
	return f == math.Trunc(f) && f >= min && f <= max
}

// bytesLen: Länge nach Base64url (ohne Auffüllung, wie fromB64u in vault.js); -1 bei ungültigem Text.
func bytesLen(s string) int {
	if !b64RE.MatchString(s) || len(s)%4 == 1 {
		return -1
	}
	b, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil {
		return -1
	}
	return len(b)
}

// fieldErr: Feldfehler im PocketBase-Format { data: { <feld>: { code, message } } } (wie im Paket account).
type fieldErr struct{ code, msg string }

func (f fieldErr) Code() string  { return f.code }
func (f fieldErr) Error() string { return f.msg }

// MarshalJSON: für das Request-Log von PocketBase, das die Fehlerdetails als JSON schreibt.
func (f fieldErr) MarshalJSON() ([]byte, error) {
	return json.Marshal(map[string]string{"code": f.code, "message": f.msg})
}
