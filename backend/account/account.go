// Package account bündelt die Server-Teile des Freunde-Pakets (docs/konzepte/freunde.md): öffentliche Angaben zur
// App (/api/about), Einwilligungsprotokoll (/api/account/consent), Datenexport (/api/account/export), Konto löschen
// (/api/account/delete, /api/account/exists) mit Lösch-Liste in pb_data/tl_private, seit F7 Einladungs- und Reset-Codes
// (/api/invite*, /api/account/reset) mit Code-Pepper in pb_data/tl_private. Die Registrierung (Einlösen eines
// Einladungscodes, F8) läuft über /api/invite/redeem: users.createRule bleibt null. Seit 1. 1. 2027 ändert ein Konto
// seine E-Mail-Adresse selbst (/api/account/email, email.go) und bekommt einen Reset-Code auch per Mail (reset_mail.go).
//
// Datenschutz: Antworten und Logs enthalten keine E-Mail-Adressen, Codes oder Inhalte, nur Anzahlen und IDs.
// Das Paket liest am Konto nie Trainingsprofil, Körperdaten oder Tipps.
package account

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"valo/limit"
	"valo/offsite"
)

// PolicyVersion ist die Fassung der Datenschutzerklärung; gleich `POLICY_VERSION` in web/src/lib/consent.js (Test).
const PolicyVersion = 22

// PrivateDirName: Ordner in pb_data außerhalb der PocketBase-Sicherungen (Lösch-Liste, Code-Pepper; 3.9, 5.2).
const PrivateDirName = "tl_private"

type Config struct {
	PublicDir string           // gebautes Frontend, für die Version aus version.json
	Offsite   *offsite.Service // verschlüsselte Sicherung außerhalb des VPS, Stand für /api/about; nil = keine
}

type Service struct {
	app       core.App
	Now       func() time.Time
	Getenv    func(string) string
	publicDir string
	offsite   *offsite.Service

	consentHits   *limit.Limiter
	deleteFails   *limit.Limiter
	existsHits    *limit.Limiter
	exportHits    *limit.Limiter
	countHits     *limit.Limiter
	inviteHits    *limit.Limiter // Codes erzeugen je Konto
	codeFails     *limit.Limiter // abgewiesene Code-Prüfungen je IP
	codeGlobal    *limit.Limiter // abgewiesene Code-Prüfungen insgesamt (Deckel gegen verteiltes Raten)
	resetFails    *limit.Limiter // falsche Reset-Codes je gefundenem Konto
	takenHits     *limit.Limiter // „E-Mail schon vergeben“ je Einladungscode
	emailHits     *limit.Limiter // Codes für eine neue E-Mail je Konto
	resetMailIP   *limit.Limiter // Reset-Codes per Mail: je IP,
	resetMailHits *limit.Limiter // je Adresse (auch ohne Konto)
	resetMailAll  *limit.Limiter // und insgesamt
	capWarned     *limit.Limiter // eine Log-Warnung je Stunde und Weg, wenn der Deckel erreicht ist

	// Open: Einladungen dürfen erzeugt werden (Registrierung offen). Vorgabe RegistrationOpen; Tests setzen es selbst.
	Open bool

	// E-Mail ändern (email.go): Versand und ob er eingerichtet ist, für Tests austauschbar; offene Wechsel je Konto
	Send         func(to string, t core.EmailTemplate) error
	MailOn       func() bool
	emailMu      sync.Mutex
	emailChanges map[string]emailChange

	// Passwort vergessen mit Code per Mail (reset_mail.go): offene Codes je Konto
	resetMailMu sync.Mutex
	resetMails  map[string][]resetMail

	pepperMu sync.Mutex
	pepper   []byte
	codeMu   sync.Mutex // Kontingent prüfen und Code anlegen in einem Schritt

	listMu sync.Mutex // Lösch-Liste in tl_private

	backups backupState

	versionOnce sync.Once
	version     string
}

func New(app core.App, cfg Config) *Service {
	s := &Service{
		app:         app,
		Now:         time.Now,
		Getenv:      os.Getenv,
		publicDir:   cfg.PublicDir,
		offsite:     cfg.Offsite,
		consentHits: limit.New(consentLimit, time.Hour),
		deleteFails: limit.New(deleteFailLimit, deleteWindow),
		existsHits:  limit.New(existsLimit, deleteWindow),
		exportHits:  limit.New(exportLimit, time.Hour),
		countHits:   limit.New(countLimit, time.Hour),
		inviteHits:  limit.New(inviteLimit, time.Hour),
		codeFails:   limit.New(codeFailLimit, codeFailWindow),
		codeGlobal:  limit.New(codeGlobalLimit, time.Hour),
		resetFails:  limit.New(resetFailLimit, resetTTL),
		takenHits:   limit.New(takenLimit, time.Hour),
		capWarned:   limit.New(1, time.Hour),
		emailHits:   limit.New(emailSendLimit, time.Hour),
		Open:        RegistrationOpen,

		resetMailIP:   limit.New(resetMailIPLimit, time.Hour),
		resetMailHits: limit.New(resetMailLimit, time.Hour),
		resetMailAll:  limit.New(resetMailGlobalLimit, time.Hour),
		resetMails:    map[string][]resetMail{},

		emailChanges: map[string]emailChange{},
	}
	s.Send = s.sendMail
	s.MailOn = func() bool { return app.Settings().SMTP.Enabled }
	return s
}

// Register hängt Routen und Hooks an die App.
func Register(app core.App, cfg Config) *Service {
	s := New(app, cfg)
	RegisterHooks(app)
	s.registerPurge(app)
	s.registerBackups(app)
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		s.Bind(e.Router)
		return e.Next()
	})
	return s
}

func (s *Service) Bind(r *router.Router[*core.RequestEvent]) {
	r.BindFunc(s.blockBuiltinMailRoutes)
	r.GET("/api/about", s.handleAbout)
	g := r.Group("/api/account")
	g.GET("/consent", s.handleConsentGet).Bind(apis.RequireAuth("users"))
	g.POST("/consent", s.handleConsentPost).Bind(apis.RequireAuth("users"), apis.BodyLimit(4096))
	g.GET("/export", s.handleExport).Bind(apis.RequireAuth("users"))
	g.POST("/delete", s.handleDelete).Bind(apis.RequireAuth("users"), apis.BodyLimit(4096))
	g.GET("/exists", s.handleExists)
	g.POST("/reset", s.handleAccountReset).Bind(apis.BodyLimit(4096))
	g.POST("/reset/mail", s.handleResetMail).Bind(apis.BodyLimit(4096))
	g.GET("/email", s.handleEmailGet).Bind(apis.RequireAuth("users"))
	g.POST("/email", s.handleEmailRequest).Bind(apis.RequireAuth("users"), apis.BodyLimit(4096))
	g.POST("/email/confirm", s.handleEmailConfirm).Bind(apis.RequireAuth("users"), apis.BodyLimit(4096))
	r.POST("/api/invite/check", s.handleInviteCheck).Bind(apis.BodyLimit(4096))
	r.POST("/api/invite/redeem", s.handleInviteRedeem).Bind(apis.BodyLimit(4096))
	inv := r.Group("/api/invite")
	inv.Bind(apis.RequireAuth("users"))
	inv.POST("", s.handleInviteCreate).Bind(apis.BodyLimit(4096))
	inv.GET("/list", s.handleInviteList)
	inv.POST("/revoke", s.handleInviteRevoke).Bind(apis.BodyLimit(4096))
	inv.POST("/reset", s.handleResetCreate).Bind(apis.BodyLimit(4096))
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
	registerConsentGuard(app)
	registerPasskeyReset(app)
	registerKeyGuard(app)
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

// MarshalJSON: Das Request-Log von PocketBase schreibt die Fehlerdetails als JSON; ohne diese Methode scheitert
// der Log-Eintrag („Failed to write log“).
func (f fieldErr) MarshalJSON() ([]byte, error) {
	return json.Marshal(map[string]string{"code": f.code, "message": f.msg})
}

func badField(e *core.RequestEvent, field, code, msg string) error {
	return e.BadRequestError(msg, map[string]router.SafeErrorItem{field: fieldErr{code, msg}})
}
