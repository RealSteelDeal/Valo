// Package passkey: Anmelden mit Passkey (WebAuthn, W2, 13. 12. 2026). PocketBase bringt keine Passkeys mit; die
// Zeremonien laufen hier über go-webauthn, die Anmeldung endet wie ein Passwort-Login in apis.RecordAuthResponse
// (gleiche Hooks, gleiches Token). Die Herausforderungen liegen 5 Minuten im Speicher (ein Container).
package passkey

import (
	"sync"
	"time"

	"github.com/go-webauthn/webauthn/webauthn"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"valo/limit"
)

const (
	Collection   = "passkeys"
	sessionTTL   = 5 * time.Minute
	maxSessions  = 2000
	MaxPerUser   = 10
	nameMax      = 60
	loginLimit   = 30 // je IP und 10 Minuten (Beginn und Abschluss zählen je einmal)
	registerMax  = 20 // je Konto und Stunde
	msgFailed    = "Anmelden mit Passkey hat nicht geklappt. Noch einmal versuchen oder mit dem Passwort anmelden."
	msgRegFailed = "Passkey anlegen hat nicht geklappt. Bitte noch einmal versuchen."
	msgUnknown   = "Diesen Passkey kennt Valo nicht oder nicht mehr. Melde dich mit dem Passwort an."
	msgExpired   = "Zu lange gewartet – bitte noch einmal versuchen."
	msgTooMany   = "Zu viele Versuche – in 10 Minuten noch einmal versuchen."
	msgFull      = "Höchstens 10 Passkeys je Konto. Entferne erst einen."
	displayName  = "Valo"
	purposeLogin = "login"
	purposeReg   = "register"
)

type pending struct {
	data    webauthn.SessionData
	user    string
	purpose string
	exp     time.Time
}

// Service hält die offenen Zeremonien und Limits.
type Service struct {
	app      core.App
	Now      func() time.Time
	mu       sync.Mutex
	sessions map[string]pending
	ipHits   *limit.Limiter
	regHits  *limit.Limiter
	// ConsentOK: darf das Konto Daten am Server ablegen (Bestandskonto bzw. Einwilligung A)? main.go setzt
	// account.ConsentOK; nil = keine Prüfung (Tests dieses Pakets). Gilt nur für das Anlegen, nie für das Anmelden.
	ConsentOK func(app core.App, user *core.Record) (bool, error)
}

func New(app core.App) *Service {
	return &Service{
		app:      app,
		Now:      time.Now,
		sessions: map[string]pending{},
		ipHits:   limit.New(loginLimit, 10*time.Minute),
		regHits:  limit.New(registerMax, time.Hour),
	}
}

// Register hängt die Routen an den Server.
func Register(app core.App) *Service {
	s := New(app)
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		s.Bind(e.Router)
		return e.Next()
	})
	return s
}

// Bind ist getrennt von Register, damit die Tests einen eigenen Router bauen können.
func (s *Service) Bind(r *router.Router[*core.RequestEvent]) {
	g := r.Group("/api/passkey")
	g.POST("/register/begin", s.handleRegisterBegin).Bind(apis.RequireAuth("users"), apis.BodyLimit(1024))
	g.POST("/register/finish", s.handleRegisterFinish).Bind(apis.RequireAuth("users"), apis.BodyLimit(32768))
	g.POST("/login/begin", s.handleLoginBegin).Bind(apis.BodyLimit(1024))
	g.POST("/login/finish", s.handleLoginFinish).Bind(apis.BodyLimit(32768))
	r.GET(AssocPath, handleAssoc)
}
