// Package account bündelt die Server-Teile des Freunde-Pakets (docs/konzepte/freunde.md): öffentliche Angaben zur
// App (/api/about), Einwilligungsprotokoll (/api/account/consent), später Einladung, Export und Konto löschen.
// Stand F1: Grundlage ohne Einladung; die Registrierung bleibt zu (users.createRule null).
//
// Datenschutz: Antworten und Logs enthalten keine E-Mail-Adressen, Codes oder Inhalte, nur Anzahlen und IDs.
// Das Paket liest am Konto nie Trainingsprofil, Körperdaten oder Tipps.
package account

import (
	"errors"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"trainingslog/limit"
)

// PolicyVersion ist die Fassung der Datenschutzerklärung; gleich `POLICY_VERSION` in web/src/lib/consent.js (Test).
const PolicyVersion = 1

// PrivateDirName: Ordner in pb_data außerhalb der PocketBase-Sicherungen (Lösch-Liste, Code-Pepper; 3.9, 5.2).
const PrivateDirName = "tl_private"

type Config struct {
	PublicDir string // gebautes Frontend, für die Version aus version.json
}

type Service struct {
	app       core.App
	Now       func() time.Time
	Getenv    func(string) string
	publicDir string

	consentHits *limit.Limiter

	versionOnce sync.Once
	version     string
}

func New(app core.App, cfg Config) *Service {
	return &Service{
		app:         app,
		Now:         time.Now,
		Getenv:      os.Getenv,
		publicDir:   cfg.PublicDir,
		consentHits: limit.New(consentLimit, time.Hour),
	}
}

// Register hängt Routen und Hooks an die App.
func Register(app core.App, cfg Config) *Service {
	s := New(app, cfg)
	RegisterHooks(app)
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		s.Bind(e.Router)
		return e.Next()
	})
	return s
}

func (s *Service) Bind(r *router.Router[*core.RequestEvent]) {
	r.GET("/api/about", s.handleAbout)
	g := r.Group("/api/account")
	g.GET("/consent", s.handleConsentGet).Bind(apis.RequireAuth("users"))
	g.POST("/consent", s.handleConsentPost).Bind(apis.RequireAuth("users"), apis.BodyLimit(4096))
}

var errConsentLocked = errors.New("Das Einwilligungsprotokoll ist nicht änderbar.")

// RegisterHooks: tl_private nie in PocketBase-Sicherungen und beim Zurückspielen stehen lassen (wie `backups`);
// Einträge im Einwilligungsprotokoll nie ändern, auch nicht als Superuser im Dashboard (nur anhängen, D7).
func RegisterHooks(app core.App) {
	exclude := func(e *core.BackupEvent) error {
		e.Exclude = append(e.Exclude, PrivateDirName)
		return e.Next()
	}
	app.OnBackupCreate().BindFunc(exclude)
	app.OnBackupRestore().BindFunc(exclude)
	app.OnRecordUpdate("consent_log").BindFunc(func(e *core.RecordEvent) error {
		return errConsentLocked
	})
}

// PrivateDir legt pb_data/tl_private bei Bedarf an (nur für den Server lesbar).
func PrivateDir(app core.App) (string, error) {
	dir := filepath.Join(app.DataDir(), PrivateDirName)
	return dir, os.MkdirAll(dir, 0o700)
}

// fieldErr: Feldfehler im PocketBase-Format { data: { <feld>: { code, message } } }.
type fieldErr struct{ code, msg string }

func (f fieldErr) Code() string  { return f.code }
func (f fieldErr) Error() string { return f.msg }

func badField(e *core.RequestEvent, field, code, msg string) error {
	return e.BadRequestError(msg, map[string]router.SafeErrorItem{field: fieldErr{code, msg}})
}
