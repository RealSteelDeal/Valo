// Package photos prüft Fortschrittsfotos (Collection body_photos, Paket 4 P4-5, docs/konzepte/koerper-p4.md 3.4.2)
// beim Anlegen und Ändern über die Records-API (auch Batch). Die API-Regeln der Migration lassen nur den Besitzer
// zu; dieser Hook prüft, was dort nicht geht:
//
//   - Unverschlüsselt (nur Bestandskonto ohne `e2e_on`): `file` und `thumb` sind JPEG mit Kanten bis 2048 px und
//     ohne Metadaten (APP1 mit Exif- oder XMP-Kennung, APP13/IPTC, auch in eingebetteten Bildern). Abgewiesen wird,
//     nicht still bereinigt: Die Metadaten entfernt der Client, der Server ist das Netz darunter (Verteidigung in
//     der Tiefe). `enc` bleibt leer.
//   - Verschlüsselt (Konto muss verschlüsseln, vault.MustEncrypt): `enc` mit gültigem Aufbau und der Kennung des
//     Kontoschlüssels (vault.ValidPhotoEnc); Dateien ohne `enc` oder mit JPEG-Kennung am Anfang weist er ab. Den
//     Inhalt kann der Server nicht prüfen.
//   - Höchstens 500 Fotos je Konto (G).
//   - Der Dateiname trägt nie Inhalt: Der Hook ersetzt Name und Originalnamen jeder hochgeladenen Datei durch
//     `photo_<zufall>.jpg` bzw. `.bin` (verschlüsselt), sonst stünden etwa Aufnahmedatum oder Ort aus dem
//     Galerienamen im Datensatz und in den `.attrs`-Dateien des Speichers (Konzept 3.5 „Was im Klartext bleibt“).
//     Den Typ prüft PocketBase nicht (keine `mimeTypes`, Chiffrat sähe zufällig wie eine Signatur aus), Klartext
//     prüft checkJPEG.
//   - Beim Ändern bleiben `file`, `thumb`, `client_id`, `width` und `height` gleich (G); änderbar sind `date`,
//     `pose` und bei verschlüsselten Fotos `enc` (neu eingepackter Foto-Schlüssel, iv_file/iv_thumb gleich).
//
// Superuser (Dashboard) sind ausgenommen, wie im Vault-Hook.
//
// Beim Start löscht SweepOrphans Dateiordner ohne Datensatz (Konto löschen, falls der Server während des Löschens
// im Hintergrund endete).
//
// Datenschutz: Fehlertexte nennen nur die Fehlerart, nie Dateinamen, Pfade oder Inhalte; Logs nur Anzahlen.
package photos

import (
	"bytes"
	"encoding/json"
	"image/jpeg"
	"io"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/security"

	"valo/vault"
)

// Grenzen wie die Migration *_body_photos.js (Test gleicht sie ab); Grenzwerte (G, Konzept 6.13).
const (
	Collection    = "body_photos"
	MaxPhotos     = 500
	MaxEdge       = 2048
	MaxFileBytes  = 3146752
	MaxThumbBytes = 262144
)

var fileFields = []struct {
	name  string
	limit int64
}{{"file", MaxFileBytes}, {"thumb", MaxThumbBytes}}

const (
	msgMeta   = "Foto enthält Metadaten."
	msgFormat = "Nur JPEG-Fotos bis 2048 px."
	msgSize   = "Foto zu groß."
	msgPlain  = "Fotos nur verschlüsselt."
	msgState  = "Verschlüsselte Fotos nur mit eingeschalteter Verschlüsselung."
	msgForm   = "Verschlüsselte Fotos haben einen ungültigen Aufbau."
	msgLimit  = "Höchstens 500 Fotos je Konto."
	msgFixed  = "Ein Foto lässt sich nicht austauschen, nur Datum und Ansicht ändern."
)

// Register hängt die Prüfung an Anlegen und Ändern von body_photos und räumt beim Start verwaiste Dateien auf.
func Register(app core.App) {
	app.OnRecordCreateRequest(Collection).BindFunc(guardCreate)
	app.OnRecordUpdateRequest(Collection).BindFunc(guardUpdate)
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		if n, err := SweepOrphans(e.App); err != nil {
			e.App.Logger().Error("photos: verwaiste Dateien", "error", err)
		} else if n > 0 {
			e.App.Logger().Info("photos: verwaiste Dateien gelöscht", "ordner", n)
		}
		return e.Next()
	})
}

type problem struct{ field, code, msg string }

func reject(e *core.RecordRequestEvent, p *problem) error {
	return e.BadRequestError(p.msg, map[string]router.SafeErrorItem{p.field: fieldErr{p.code, p.msg}})
}

func guardCreate(e *core.RecordRequestEvent) error {
	neutralNames(e.Record)
	if e.HasSuperuserAuth() {
		return e.Next()
	}
	// Die createRule hat schon geprüft, dass `user` das angemeldete Konto ist.
	user, err := e.App.FindRecordById("users", e.Record.GetString("user"))
	if err != nil {
		return e.Next() // Feldprüfung meldet den fehlenden Besitzer
	}
	// Anzahl vor dem Speichern gezählt: Zwei gleichzeitige Uploads können die Grenze um eins überschreiten (G).
	n, err := e.App.CountRecords(Collection, dbx.HashExp{"user": user.Id})
	if err != nil {
		return e.InternalServerError("", err)
	}
	if n >= MaxPhotos {
		return reject(e, &problem{"file", "photo_limit", msgLimit})
	}
	if p := checkCreate(e.Record, user); p != nil {
		return reject(e, p)
	}
	return e.Next()
}

func checkCreate(r, user *core.Record) *problem {
	files := map[string][][]byte{}
	for _, f := range fileFields {
		for _, u := range r.GetUnsavedFiles(f.name) {
			b, ok := readLimited(u, f.limit)
			if !ok {
				return &problem{f.name, "photo_size", msgSize}
			}
			files[f.name] = append(files[f.name], b)
		}
	}
	enc := vault.Raw(r, "enc")
	if vault.MustEncrypt(user) {
		kid, ok := vault.Key(user)
		if !ok {
			return &problem{"enc", "photo_state", msgState}
		}
		if vault.Empty(enc) {
			return &problem{"enc", "photo_plain", msgPlain}
		}
		if !vault.ValidPhotoEnc(enc, nil, kid) {
			return &problem{"enc", "photo_form", msgForm}
		}
		for _, f := range fileFields {
			for _, b := range files[f.name] {
				if bytes.HasPrefix(b, jpegStart) {
					return &problem{f.name, "photo_plain", msgPlain}
				}
			}
		}
		return nil
	}
	if !vault.Empty(enc) {
		return &problem{"enc", "photo_state", msgState}
	}
	for _, f := range fileFields {
		for _, b := range files[f.name] {
			if p := checkJPEG(b, f.name); p != nil {
				return p
			}
		}
	}
	return nil
}

func guardUpdate(e *core.RecordRequestEvent) error {
	neutralNames(e.Record)
	if e.HasSuperuserAuth() {
		return e.Next()
	}
	if p := checkUpdate(e.App, e.Record); p != nil {
		return reject(e, p)
	}
	return e.Next()
}

func checkUpdate(app core.App, r *core.Record) *problem {
	orig := r.Original()
	for _, f := range fileFields {
		if len(r.GetUnsavedFiles(f.name)) > 0 || r.GetString(f.name) != orig.GetString(f.name) {
			return &problem{f.name, "photo_fixed", msgFixed}
		}
	}
	for _, f := range []string{"client_id", "width", "height"} {
		if r.GetString(f) != orig.GetString(f) {
			return &problem{f, "photo_fixed", msgFixed}
		}
	}
	enc, prev := vault.Raw(r, "enc"), vault.Raw(orig, "enc")
	if bytes.Equal(enc, prev) {
		return nil
	}
	// Ein unverschlüsseltes Foto wird nicht nachträglich „verschlüsselt“ (die Datei bliebe Klartext), ein
	// verschlüsseltes verliert seinen Umschlag nicht (die Datei wäre unlesbar). Umladen = neues Foto (3.5).
	if vault.Empty(enc) || vault.Empty(prev) {
		return &problem{"enc", "photo_state", msgState}
	}
	user, err := app.FindRecordById("users", r.GetString("user"))
	if err != nil {
		return &problem{"enc", "photo_state", msgState}
	}
	kid, ok := vault.Key(user)
	if !ok {
		return &problem{"enc", "photo_state", msgState}
	}
	if !vault.ValidPhotoEnc(enc, prev, kid) {
		return &problem{"enc", "photo_form", msgForm}
	}
	return nil
}

// neutralNames ersetzt den Namen jeder ungespeicherten Datei, bevor PocketBase ihn in den gespeicherten Dateinamen
// und als `original-filename` in die `.attrs`-Datei übernimmt (auch für Superuser: der Name trägt nie Inhalt).
// Endung nur `.jpg` (Klartext) bzw. `.bin` (verschlüsselt), damit auch die Auslieferung keinen Typ aus der Endung
// ableitet (PocketBase setzt z. B. für `.svg` den Content-Type nach der Endung).
func neutralNames(r *core.Record) {
	ext := ".jpg"
	if !vault.Empty(vault.Raw(r, "enc")) {
		ext = ".bin"
	}
	for _, f := range fileFields {
		for _, u := range r.GetUnsavedFiles(f.name) {
			if u == nil {
				continue
			}
			u.OriginalName = "photo" + ext
			u.Name = "photo_" + security.RandomStringWithAlphabet(10, nameAlphabet) + ext
		}
	}
}

const nameAlphabet = "abcdefghijklmnopqrstuvwxyz0123456789"

// readLimited liest eine hochgeladene Datei bis zur Grenze; false, wenn sie größer ist oder sich nicht lesen lässt.
func readLimited(f *filesystem.File, limit int64) ([]byte, bool) {
	if f == nil || f.Reader == nil || f.Size > limit {
		return nil, false
	}
	rc, err := f.Reader.Open()
	if err != nil {
		return nil, false
	}
	defer rc.Close()
	b, err := io.ReadAll(io.LimitReader(rc, limit+1))
	if err != nil || int64(len(b)) > limit {
		return nil, false
	}
	return b, true
}

// checkJPEG: unverschlüsseltes Foto bzw. Vorschaubild ist JPEG mit Kanten bis MaxEdge und ohne Metadaten.
func checkJPEG(b []byte, field string) *problem {
	meta, ok := HasMetadata(b)
	if !ok {
		return &problem{field, "photo_format", msgFormat}
	}
	cfg, err := jpeg.DecodeConfig(bytes.NewReader(b))
	if err != nil || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > MaxEdge || cfg.Height > MaxEdge {
		return &problem{field, "photo_format", msgFormat}
	}
	if meta {
		return &problem{field, "photo_meta", msgMeta}
	}
	return nil
}

// CheckPlainJPEG prüft ein unverschlüsseltes Bild wie ein Fortschrittsfoto (JPEG, Kanten bis MaxEdge, ohne
// Metadaten) für andere Pakete (backend/report): "" = in Ordnung, sonst der Code (photo_format, photo_meta).
func CheckPlainJPEG(b []byte) string {
	if p := checkJPEG(b, "image"); p != nil {
		return p.code
	}
	return ""
}

// fieldErr: Feldfehler im PocketBase-Format { data: { <feld>: { code, message } } } (wie in backend/vault).
type fieldErr struct{ code, msg string }

func (f fieldErr) Code() string  { return f.code }
func (f fieldErr) Error() string { return f.msg }

// MarshalJSON: für das Request-Log von PocketBase, das die Fehlerdetails als JSON schreibt.
func (f fieldErr) MarshalJSON() ([]byte, error) {
	return json.Marshal(map[string]string{"code": f.code, "message": f.msg})
}
