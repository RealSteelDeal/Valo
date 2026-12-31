// Package report nimmt Meldungen aus der App an („Melden“: Bug oder Idee, entschieden 9. 12. 2026) und legt sie nur
// am eigenen Server ab (Collection `reports` ohne API-Regeln, Migration *_reports.js).
//
//   - POST /api/report (angemeldet, multipart): `kind` bug|idea, `text` 1–2000 Zeichen, optional `context` (JSON-Objekt
//     mit höchstens den Schlüsseln tech, errors, state, bis 20 000 Byte) und optional `image` (ein JPEG bis 1,5 MB,
//     Kanten bis 2048 px, ohne Metadaten; geprüft wie Fortschrittsfotos, der Dateiname wird ersetzt).
//   - GET /api/report/export (nur Superuser): alle Meldungen als JSON für den Betreiber, mit Konto-ID, ohne E-Mail.
//
// Grenzen (G): 10 Meldungen je Konto und Stunde, höchstens 200 gespeicherte je Konto. Ein Konto ab dem Stichtag ohne
// Einwilligung A speichert auch keine Meldung (gleiche Prüfung wie backend/account, in main.go übergeben).
//
// Datenschutz: Logs nennen nur Konto-ID, Art und ob ein Bild dabei ist, nie den Text. Den Inhalt von `context` baut
// der Client aus einer festen Liste (web/src/lib/report.js, ohne Gesundheits- und Körperdaten); der Server prüft Form
// und Größe, nicht den Inhalt.
package report

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/security"

	"valo/limit"
	"valo/photos"
)

// Grenzen wie die Migration *_reports.js und web/src/lib/report.js (Tests gleichen sie ab).
const (
	Collection      = "reports"
	MaxText         = 2000
	MaxContextBytes = 20000
	MaxImageBytes   = 1572864
	MaxStored       = 200
	HourLimit       = 10
	bodyLimit       = MaxImageBytes + MaxContextBytes + 4*MaxText + 16384
	ExportFormat    = "valo-reports"
	exportPage      = 200
)

var contextKeys = map[string]bool{"tech": true, "errors": true, "state": true}

const (
	msgKind    = "Bitte „Fehler“ oder „Idee“ wählen."
	msgText    = "Bitte kurz beschreiben, worum es geht (höchstens 2000 Zeichen)."
	msgContext = "Die technischen Angaben sind ungültig."
	msgImage   = "Nur ein JPEG-Bild bis 1,5\u00a0MB."
	msgMeta    = "Das Bild enthält Metadaten."
	msgStored  = "Es liegen schon 200 Meldungen von dir vor."
	msgConsent = "Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen."
	msgRate    = "Höchstens 10 Meldungen je Stunde – in einer Stunde noch einmal versuchen."
)

// ConsentFunc: Das Konto darf Daten am Server ablegen (account.ConsentOK).
type ConsentFunc func(app core.App, user *core.Record) (bool, error)

type Service struct {
	app     core.App
	consent ConsentFunc
	Now     func() time.Time
	hits    *limit.Limiter
}

func New(app core.App, consent ConsentFunc) *Service {
	return &Service{app: app, consent: consent, Now: time.Now, hits: limit.New(HourLimit, time.Hour)}
}

// Register hängt die Routen an die App.
func Register(app core.App, consent ConsentFunc) *Service {
	s := New(app, consent)
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		s.Bind(e.Router)
		// Bilder gelöschter Meldungen (Konto löschen), deren Dateien ein Neustart liegen ließ: wie bei den Fotos (N12)
		if n, err := photos.SweepOrphansOf(e.App, Collection); err != nil {
			e.App.Logger().Error("report: verwaiste Dateien", "error", err)
		} else if n > 0 {
			e.App.Logger().Info("report: verwaiste Dateien gelöscht", "ordner", n)
		}
		return e.Next()
	})
	return s
}

func (s *Service) Bind(r *router.Router[*core.RequestEvent]) {
	r.POST("/api/report", s.handleCreate).Bind(apis.RequireAuth("users"), apis.BodyLimit(bodyLimit))
	r.GET("/api/report/export", s.handleExport).Bind(apis.RequireSuperuserAuth())
}

type fieldErr struct{ code, msg string }

func (f fieldErr) Code() string  { return f.code }
func (f fieldErr) Error() string { return f.msg }
func (f fieldErr) MarshalJSON() ([]byte, error) {
	return json.Marshal(map[string]string{"code": f.code, "message": f.msg})
}

func bad(e *core.RequestEvent, field, code, msg string) error {
	return e.BadRequestError(msg, map[string]router.SafeErrorItem{field: fieldErr{code, msg}})
}

// validContext: leer oder ein JSON-Objekt mit höchstens den bekannten Schlüsseln.
func validContext(raw string) bool {
	if raw == "" {
		return true
	}
	if len(raw) > MaxContextBytes {
		return false
	}
	var m map[string]json.RawMessage
	if json.Unmarshal([]byte(raw), &m) != nil || m == nil {
		return false
	}
	for k := range m {
		if !contextKeys[k] {
			return false
		}
	}
	return true
}

func (s *Service) handleCreate(e *core.RequestEvent) error {
	ok, err := s.consent(e.App, e.Auth)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if !ok {
		return e.ForbiddenError(msgConsent, map[string]router.SafeErrorItem{"consent": fieldErr{"consent_required", msgConsent}})
	}
	if err := e.Request.ParseMultipartForm(1 << 20); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	kind := e.Request.FormValue("kind")
	text := strings.TrimSpace(e.Request.FormValue("text"))
	context := e.Request.FormValue("context")
	switch {
	case kind != "bug" && kind != "idea":
		return bad(e, "kind", "report_kind", msgKind)
	case text == "" || utf8.RuneCountInString(text) > MaxText:
		return bad(e, "text", "report_text", msgText)
	case !validContext(context):
		return bad(e, "context", "report_context", msgContext)
	}
	files, err := e.FindUploadedFiles("image")
	if err != nil && err != http.ErrMissingFile {
		return bad(e, "image", "report_image", msgImage)
	}
	if len(files) > 1 {
		return bad(e, "image", "report_image", msgImage)
	}
	if len(files) == 1 {
		f := files[0]
		if f.Size > MaxImageBytes {
			return bad(e, "image", "report_image", msgImage)
		}
		rc, err := f.Reader.Open()
		if err != nil {
			return bad(e, "image", "report_image", msgImage)
		}
		b, err := io.ReadAll(io.LimitReader(rc, MaxImageBytes+1))
		rc.Close()
		if err != nil || len(b) > MaxImageBytes {
			return bad(e, "image", "report_image", msgImage)
		}
		switch photos.CheckPlainJPEG(b) {
		case "":
		case "photo_meta":
			return bad(e, "image", "report_image_meta", msgMeta)
		default:
			return bad(e, "image", "report_image", msgImage)
		}
		// Der Dateiname trägt nie Inhalt (wie bei Fortschrittsfotos).
		f.OriginalName = "bild.jpg"
		f.Name = "bild_" + security.RandomStringWithAlphabet(10, "abcdefghijklmnopqrstuvwxyz0123456789") + ".jpg"
	}

	n, err := s.app.CountRecords(Collection, dbx.HashExp{"user": e.Auth.Id})
	if err != nil {
		return e.InternalServerError("", err)
	}
	if n >= MaxStored {
		return bad(e, "text", "report_limit", msgStored)
	}
	// Erst nach der Prüfung zählen: Eine abgewiesene Eingabe verbraucht keinen Platz im Limit.
	if !s.hits.Allow(e.Auth.Id, s.Now()) {
		return e.TooManyRequestsError(msgRate, nil)
	}

	c, err := s.app.FindCollectionByNameOrId(Collection)
	if err != nil {
		return e.InternalServerError("", err)
	}
	r := core.NewRecord(c)
	r.Set("user", e.Auth.Id)
	r.Set("kind", kind)
	r.Set("text", text)
	if context != "" {
		var compact bytes.Buffer
		if json.Compact(&compact, []byte(context)) != nil {
			return bad(e, "context", "report_context", msgContext)
		}
		r.Set("context", json.RawMessage(compact.Bytes()))
	}
	if len(files) == 1 {
		r.Set("image", files[0])
	}
	if err := s.app.Save(r); err != nil {
		return e.InternalServerError("", err)
	}
	s.app.Logger().Info("report: Meldung", "id", e.Auth.Id, "kind", kind, "image", len(files) == 1)
	return e.JSON(http.StatusOK, map[string]any{"id": r.Id, "created": r.GetDateTime("created").String()})
}

// exportRow: eine Meldung für den Betreiber. Kein Dateiname: Das Bild ruft der Betreiber im Dashboard ab.
func exportRow(r *core.Record) map[string]any {
	var ctx any
	if raw, ok := r.GetRaw("context").(interface{ String() string }); ok && raw.String() != "" && raw.String() != "null" {
		ctx = json.RawMessage(raw.String())
	}
	return map[string]any{
		"id": r.Id, "user": r.GetString("user"), "kind": r.GetString("kind"), "text": r.GetString("text"),
		"context": ctx, "has_image": r.GetString("image") != "", "created": r.GetDateTime("created").String(),
	}
}

func (s *Service) handleExport(e *core.RequestEvent) error {
	rows := []map[string]any{}
	for offset := 0; ; offset += exportPage {
		page, err := s.app.FindRecordsByFilter(Collection, "", "created,id", exportPage, offset)
		if err != nil {
			return e.InternalServerError("", err)
		}
		for _, r := range page {
			rows = append(rows, exportRow(r))
		}
		if len(page) < exportPage {
			break
		}
	}
	h := e.Response.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("Content-Disposition", `attachment; filename="valo-meldungen-`+s.Now().UTC().Format("2006-01-02")+`.json"`)
	return e.JSON(http.StatusOK, map[string]any{
		"format": ExportFormat, "v": 1, "exported_at": s.Now().UTC().Format(time.RFC3339), "reports": rows,
	})
}
