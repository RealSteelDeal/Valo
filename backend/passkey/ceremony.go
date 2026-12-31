package passkey

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net"
	"strings"
	"time"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/types"

	"valo/limit"
)

// user verbindet ein Konto mit seinen Passkeys für go-webauthn.
type user struct {
	rec   *core.Record
	creds []webauthn.Credential
}

func (u *user) WebAuthnID() []byte   { return []byte(u.rec.Id) }
func (u *user) WebAuthnName() string { return u.rec.GetString("email") }
func (u *user) WebAuthnDisplayName() string {
	if n := strings.TrimSpace(u.rec.GetString("name")); n != "" {
		return n
	}
	return u.rec.GetString("email")
}
func (u *user) WebAuthnCredentials() []webauthn.Credential { return u.creds }

// CredID ist die Kennung eines Passkeys, wie sie in `cred_id` steht.
func CredID(raw []byte) string { return base64.RawURLEncoding.EncodeToString(raw) }

// rpHosts: Rechnernamen, für die Passkeys gelten (Prüfung C3, 13. 12. 2026): nie ein beliebiger Host-Header.
var rpHosts = map[string]bool{"training.schuetters.at": true, "localhost": true, "127.0.0.1": true}

// relyingParty: ID und Herkunft aus dem Host der Anfrage, nur aus rpHosts. http nur für localhost.
func relyingParty(e *core.RequestEvent) (*webauthn.WebAuthn, error) {
	host := e.Request.Host
	name := host
	if h, _, err := net.SplitHostPort(host); err == nil {
		name = h
	}
	if !rpHosts[name] {
		return nil, errors.New("passkey: unbekannter Host")
	}
	origins := []string{"https://" + host}
	if name == "localhost" || name == "127.0.0.1" {
		origins = append(origins, "http://"+host)
	}
	return webauthn.New(&webauthn.Config{
		RPID:          name,
		RPDisplayName: displayName,
		RPOrigins:     origins,
	})
}

func newSessionID() string {
	b := make([]byte, 18)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (s *Service) put(p pending) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.Now()
	if len(s.sessions) >= maxSessions {
		for k, v := range s.sessions {
			if now.After(v.exp) {
				delete(s.sessions, k)
			}
		}
		if len(s.sessions) >= maxSessions { // voll mit offenen: die älteste fliegt
			var oldK string
			var oldT time.Time
			for k, v := range s.sessions {
				if oldK == "" || v.exp.Before(oldT) {
					oldK, oldT = k, v.exp
				}
			}
			delete(s.sessions, oldK)
		}
	}
	id := newSessionID()
	p.exp = now.Add(sessionTTL)
	s.sessions[id] = p
	return id
}

// take holt eine offene Zeremonie genau einmal.
func (s *Service) take(id, purpose string) (pending, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, ok := s.sessions[id]
	if ok {
		delete(s.sessions, id)
	}
	if !ok || p.purpose != purpose || s.Now().After(p.exp) {
		return pending{}, false
	}
	return p, true
}

func noStore(e *core.RequestEvent) { e.Response.Header().Set("Cache-Control", "no-store") }

func (s *Service) loadUser(id string) (*user, error) {
	rec, err := s.app.FindRecordById("users", id)
	if err != nil {
		return nil, err
	}
	list, err := s.app.FindRecordsByFilter(Collection, "user = {:u}", "", 0, 0, dbx.Params{"u": id})
	if err != nil {
		return nil, err
	}
	u := &user{rec: rec}
	for _, r := range list {
		var c webauthn.Credential
		if json.Unmarshal([]byte(r.GetString("data")), &c) == nil && len(c.ID) > 0 {
			u.creds = append(u.creds, c)
		}
	}
	return u, nil
}

// ---- Registrieren (angemeldet) ----

const msgConsentA = "Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen."

// consentDenied: Konto ohne Einwilligung A (ab dem Stichtag) → 403 `consent_required` wie die Records-API; ein neuer
// Passkey ist ein neuer Datensatz am Konto (Abgleich Code und Doku, 24. 12. 2026).
func (s *Service) consentDenied(e *core.RequestEvent) error {
	if s.ConsentOK == nil || e.Auth == nil {
		return nil
	}
	ok, err := s.ConsentOK(s.app, e.Auth)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if ok {
		return nil
	}
	return e.ForbiddenError(msgConsentA, map[string]router.SafeErrorItem{"consent": consentErr{}})
}

type consentErr struct{}

func (consentErr) Code() string  { return "consent_required" }
func (consentErr) Error() string { return msgConsentA }

// MarshalJSON für das Request-Log von PocketBase (wie fieldErr in backend/account).
func (consentErr) MarshalJSON() ([]byte, error) {
	return json.Marshal(map[string]string{"code": "consent_required", "message": msgConsentA})
}

func (s *Service) handleRegisterBegin(e *core.RequestEvent) error {
	noStore(e)
	if err := s.consentDenied(e); err != nil {
		return err
	}
	if !s.regHits.Allow(e.Auth.Id, s.Now()) {
		return e.TooManyRequestsError("Zu viele Versuche – in einer Stunde noch einmal versuchen.", nil)
	}
	u, err := s.loadUser(e.Auth.Id)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if len(u.creds) >= MaxPerUser {
		return e.BadRequestError(msgFull, nil)
	}
	w, err := relyingParty(e)
	if err != nil {
		return e.BadRequestError(msgRegFailed, nil)
	}
	creation, data, err := w.BeginRegistration(u,
		webauthn.WithResidentKeyRequirement(protocol.ResidentKeyRequirementRequired),
		webauthn.WithAuthenticatorSelection(protocol.AuthenticatorSelection{
			ResidentKey:      protocol.ResidentKeyRequirementRequired,
			UserVerification: protocol.VerificationRequired,
		}),
		webauthn.WithExclusions(webauthn.Credentials(u.creds).CredentialDescriptors()),
	)
	if err != nil {
		return e.InternalServerError("", err)
	}
	id := s.put(pending{data: *data, user: e.Auth.Id, purpose: purposeReg})
	return e.JSON(200, map[string]any{"session": id, "options": creation.Response})
}

type finishInput struct {
	Session    string          `json:"session"`
	Name       string          `json:"name"`
	Credential json.RawMessage `json:"credential"`
}

func cleanName(n string) string {
	n = strings.Join(strings.Fields(n), " ")
	if r := []rune(n); len(r) > nameMax {
		n = string(r[:nameMax])
	}
	return n
}

func (s *Service) handleRegisterFinish(e *core.RequestEvent) error {
	noStore(e)
	var in finishInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	if err := s.consentDenied(e); err != nil {
		return err
	}
	p, ok := s.take(in.Session, purposeReg)
	if !ok || p.user != e.Auth.Id {
		return e.BadRequestError(msgExpired, nil)
	}
	u, err := s.loadUser(e.Auth.Id)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if len(u.creds) >= MaxPerUser {
		return e.BadRequestError(msgFull, nil)
	}
	parsed, err := protocol.ParseCredentialCreationResponseBytes(in.Credential)
	if err != nil {
		return e.BadRequestError(msgRegFailed, nil)
	}
	w, err := relyingParty(e)
	if err != nil {
		return e.BadRequestError(msgRegFailed, nil)
	}
	cred, err := w.CreateCredential(u, p.data, parsed)
	if err != nil {
		s.app.Logger().Info("passkey: Registrieren abgewiesen", "user", e.Auth.Id)
		return e.BadRequestError(msgRegFailed, nil)
	}
	raw, err := json.Marshal(cred)
	if err != nil {
		return e.InternalServerError("", err)
	}
	col, err := s.app.FindCollectionByNameOrId(Collection)
	if err != nil {
		return e.InternalServerError("", err)
	}
	rec := core.NewRecord(col)
	rec.Set("user", e.Auth.Id)
	rec.Set("cred_id", CredID(cred.ID))
	rec.Set("name", cleanName(in.Name))
	rec.Set("data", types.JSONRaw(raw))
	if err := s.app.Save(rec); err != nil {
		return e.BadRequestError(msgRegFailed, nil) // z. B. schon registriert (eindeutige Kennung)
	}
	s.app.Logger().Info("passkey: angelegt", "user", e.Auth.Id)
	return e.JSON(200, map[string]any{"id": rec.Id, "name": rec.GetString("name"), "created": rec.GetString("created")})
}

// ---- Anmelden (öffentlich) ----

func (s *Service) handleLoginBegin(e *core.RequestEvent) error {
	noStore(e)
	if !s.ipHits.Allow(limit.IPKey(e.RealIP()), s.Now()) {
		return e.TooManyRequestsError(msgTooMany, nil)
	}
	w, err := relyingParty(e)
	if err != nil {
		return e.BadRequestError(msgFailed, nil)
	}
	assertion, data, err := w.BeginDiscoverableLogin(webauthn.WithUserVerification(protocol.VerificationRequired))
	if err != nil {
		return e.InternalServerError("", err)
	}
	id := s.put(pending{data: *data, purpose: purposeLogin})
	return e.JSON(200, map[string]any{"session": id, "options": assertion.Response})
}

func (s *Service) handleLoginFinish(e *core.RequestEvent) error {
	noStore(e)
	if !s.ipHits.Allow(limit.IPKey(e.RealIP()), s.Now()) {
		return e.TooManyRequestsError(msgTooMany, nil)
	}
	var in finishInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	p, ok := s.take(in.Session, purposeLogin)
	if !ok {
		return e.BadRequestError(msgExpired, nil)
	}
	parsed, err := protocol.ParseCredentialRequestResponseBytes(in.Credential)
	if err != nil {
		return e.BadRequestError(msgFailed, nil)
	}
	w, err := relyingParty(e)
	if err != nil {
		return e.BadRequestError(msgFailed, nil)
	}
	var rec *core.Record
	handler := func(rawID, userHandle []byte) (webauthn.User, error) {
		r, err := s.app.FindFirstRecordByFilter(Collection, "cred_id = {:c}", dbx.Params{"c": CredID(rawID)})
		if err != nil || r.GetString("user") != string(userHandle) {
			return nil, errUnknown
		}
		rec = r
		return s.loadUser(r.GetString("user"))
	}
	u, cred, err := w.ValidatePasskeyLogin(handler, p.data, parsed)
	if err != nil || rec == nil {
		if rec == nil {
			return e.BadRequestError(msgUnknown, nil)
		}
		s.app.Logger().Info("passkey: Anmelden abgewiesen", "user", rec.GetString("user"))
		return e.BadRequestError(msgFailed, nil)
	}
	if cred.Authenticator.CloneWarning {
		s.app.Logger().Warn("passkey: Zähler rückwärts, abgewiesen", "user", rec.GetString("user"))
		return e.BadRequestError(msgFailed, nil)
	}
	if raw, err := json.Marshal(cred); err == nil {
		rec.Set("data", types.JSONRaw(raw))
	}
	rec.Set("last_used", types.NowDateTime())
	if err := s.app.Save(rec); err != nil {
		s.app.Logger().Error("passkey: Stand nicht gespeichert", "error", err)
	}
	account := u.(*user).rec
	return apis.RecordAuthResponse(e, account, "passkey", nil)
}

var errUnknown = errors.New("passkey: unbekannt")
