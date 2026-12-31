package push

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
)

func (s *Service) routes(se *core.ServeEvent) {
	g := se.Router.Group("/api/push")
	g.GET("/key", s.handleKey)
	auth := g.Group("")
	auth.Bind(apis.RequireAuth("users"), apis.BodyLimit(bodyLimit))
	auth.POST("/subscribe", s.handleSubscribe)
	auth.POST("/apns", s.handleAPNs)
	auth.POST("/unsubscribe", s.handleUnsubscribe)
	auth.POST("/test", s.handleTest)
	auth.POST("/schedule", s.handleSchedule)
	auth.POST("/cancel", s.handleCancel)
}

// bodyLimit: Ein Abo bzw. ein Job ist wenige hundert Bytes groß.
const bodyLimit = 16 << 10

const tooMany = "Zu viele Anfragen. In einer Minute noch einmal versuchen."

func (s *Service) handleKey(e *core.RequestEvent) error {
	keys, err := s.VAPIDKeys()
	if err != nil {
		return e.InternalServerError("Schlüssel nicht verfügbar", err)
	}
	// apns: Der Server kann die iPhone-App über Apple erreichen; sonst plant sie ihre Mitteilungen selbst.
	return e.JSON(http.StatusOK, map[string]any{"publicKey": keys.Public, "apns": s.APNs != nil})
}

const msgConsentA = "Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen."

// consentDenied: Konto ohne Einwilligung A (ab dem Stichtag) → 403 `consent_required` wie die Records-API. Gilt für
// ein neues Abo und geplante Mitteilungen; Abbestellen und Absagen bleiben frei (Abgleich Code und Doku, 24. 12. 2026).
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

func validOrigin(o string) bool {
	u, err := url.Parse(o)
	if err != nil || u.Host == "" || u.Path != "" && u.Path != "/" {
		return false
	}
	return u.Scheme == "https" || (u.Scheme == "http" && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1"))
}

func (s *Service) handleSubscribe(e *core.RequestEvent) error {
	var in struct {
		Endpoint string `json:"endpoint"`
		Keys     struct {
			P256dh string `json:"p256dh"`
			Auth   string `json:"auth"`
		} `json:"keys"`
		Origin string `json:"origin"`
	}
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Ungültige Anfrage", err)
	}
	// Abos der iPhone-App legt nur /api/push/apns an (geprüfte Geräteadresse, eigener Schlüssel).
	if !strings.HasPrefix(in.Endpoint, "https://") || isAPNs(in.Endpoint) || in.Keys.P256dh == "" || in.Keys.Auth == "" || !validOrigin(in.Origin) {
		return e.BadRequestError("Abo unvollständig", nil)
	}
	if err := s.consentDenied(e); err != nil {
		return err
	}
	if !s.subLimit.Allow(e.Auth.Id, s.Now()) {
		return e.TooManyRequestsError(tooMany, nil)
	}
	if !s.KnownHost(in.Endpoint) {
		s.app.Logger().Warn("push: Abo mit unbekanntem Push-Dienst abgelehnt", "host", clip(endpointHost(in.Endpoint), 100))
		return e.BadRequestError("Dieser Browser nutzt einen Push-Dienst, den die App noch nicht kennt. Bitte über „Fehler oder Idee melden“ Bescheid geben.", nil)
	}
	if err := s.saveSubscription(e.Auth.Id, in.Endpoint, in.Keys.P256dh, in.Keys.Auth, strings.TrimRight(in.Origin, "/")); err != nil {
		return e.InternalServerError("Abo konnte nicht gespeichert werden", err)
	}
	return e.JSON(http.StatusOK, map[string]bool{"ok": true})
}

// handleAPNs meldet die iPhone-App an: `token` ist die Geräteadresse bei Apple, `key` der Schlüssel, mit dem der Server
// die Mitteilungen für dieses Gerät verschlüsselt (Base64, 32 Bytes; die App erzeugt ihn und behält ihn im
// Schlüsselbund). Die Antwort nennt die Adresse des Abos für /api/push/unsubscribe.
func (s *Service) handleAPNs(e *core.RequestEvent) error {
	var in struct {
		Token string `json:"token"`
		Key   string `json:"key"`
	}
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Ungültige Anfrage", err)
	}
	if _, err := apnsDeviceKey(in.Key); err != nil || !apnsTokenRe.MatchString(in.Token) {
		return e.BadRequestError("Abo unvollständig", nil)
	}
	if err := s.consentDenied(e); err != nil {
		return err
	}
	if !s.subLimit.Allow(e.Auth.Id, s.Now()) {
		return e.TooManyRequestsError(tooMany, nil)
	}
	if s.APNs == nil {
		return e.Error(http.StatusConflict, "Mitteilungen über Apple sind am Server nicht eingerichtet.", nil)
	}
	endpoint := apnsPrefix + in.Token
	if err := s.saveSubscription(e.Auth.Id, endpoint, apnsMarker, in.Key, ""); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]any{"ok": true, "endpoint": endpoint})
}

// saveSubscription legt ein Abo an oder überschreibt das mit derselben Adresse (auch das eines anderen Kontos: Das
// Gerät gehört jetzt diesem).
func (s *Service) saveSubscription(userID, endpoint, p256dh, auth, origin string) error {
	rec, err := s.app.FindFirstRecordByFilter("push_subscriptions", "endpoint = {:e}", dbx.Params{"e": endpoint})
	if errors.Is(err, sql.ErrNoRows) {
		if err := s.trimSubscriptions(userID); err != nil {
			return err
		}
		col, cerr := s.app.FindCollectionByNameOrId("push_subscriptions")
		if cerr != nil {
			return cerr
		}
		rec = core.NewRecord(col)
	} else if err != nil {
		return err
	}
	rec.Set("user", userID)
	rec.Set("endpoint", endpoint)
	rec.Set("p256dh", p256dh)
	rec.Set("auth", auth)
	rec.Set("origin", origin)
	// Korrektur A38: kein User-Agent mehr (ohne Zweck, nirgends genannt); ältere Clients schicken ihn noch, er wird
	// verworfen. Das Feld bleibt im Schema.
	rec.Set("ua", "")
	rec.Set("failures", 0)
	return s.app.Save(rec)
}

func (s *Service) handleUnsubscribe(e *core.RequestEvent) error {
	var in struct {
		Endpoint string `json:"endpoint"`
	}
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Ungültige Anfrage", err)
	}
	rec, err := s.app.FindFirstRecordByFilter("push_subscriptions", "endpoint = {:e} && user = {:u}", dbx.Params{"e": in.Endpoint, "u": e.Auth.Id})
	if err == nil {
		_ = s.app.Delete(rec)
	}
	return e.JSON(http.StatusOK, map[string]bool{"ok": true})
}

// trimSubscriptions hält vor einem neuen Abo Platz frei: Bei maxSubscriptions weicht zuerst das mit den meisten
// Fehlern in Folge (ein Browser, der sein Abo erneuert, hinterlässt das alte), bei Gleichstand das ältere. Nach
// `updated` allein träfe es das gesunde Gerät: Ein Erfolg ändert den Datensatz nicht, ein Fehlversuch schon.
func (s *Service) trimSubscriptions(userID string) error {
	subs, err := s.app.FindRecordsByFilter("push_subscriptions", "user = {:u}", "failures,-created", 0, 0, dbx.Params{"u": userID})
	if err != nil {
		return err
	}
	for i := maxSubscriptions - 1; i < len(subs); i++ {
		if err := s.app.Delete(subs[i]); err != nil {
			return err
		}
	}
	return nil
}

// nativeOrigin: Herkunft der Anfragen aus der iPhone-App (Capacitor).
const nativeOrigin = "capacitor://localhost"

// askingDevice sucht unter den Zustellungen die an das Gerät, das den Test ausgelöst hat: über die Adresse seines Abos,
// die es mitschickt. Die iPhone-App bis Build 304 schickt keine; ihr Abo ist das zuletzt erneuerte über Apple (die App
// meldet sich täglich und beim Einschalten an). known ist false, wenn sich das Gerät nicht bestimmen lässt.
func askingDevice(done []delivery, endpoint, origin string) (d delivery, known bool) {
	if endpoint == "" && origin != nativeOrigin {
		return d, false
	}
	for _, x := range done {
		if endpoint != "" && x.endpoint == endpoint || endpoint == "" && isAPNs(x.endpoint) && (d.endpoint == "" || x.updated.After(d.updated)) {
			d = x
		}
	}
	return d, true
}

// testFailure sagt, warum die Testmitteilung das eigene Gerät nicht erreicht hat. Apples Grund (z. B.
// InvalidProviderToken) ist kein Geheimnis und die einzige Stelle, an der er ohne Blick ins Dashboard sichtbar wird.
func testFailure(d delivery) string {
	var ae *APNsError
	switch {
	case d.endpoint == "":
		return "Dieses Gerät ist am Server gerade nicht angemeldet. Mitteilungen auf diesem Gerät aus- und wieder einschalten."
	case d.status == http.StatusNotFound || d.status == http.StatusGone:
		return "Der Push-Dienst kennt dieses Gerät nicht mehr. Mitteilungen auf diesem Gerät aus- und wieder einschalten."
	case errors.As(d.err, &ae):
		return "Apple hat die Mitteilung an dieses iPhone abgelehnt (" + strconv.Itoa(ae.Status) + " " + clip(ae.Reason, 60) + "). Das liegt am Server, nicht an deinem iPhone."
	}
	return "Die Mitteilung kam beim Push-Dienst nicht an. Später noch einmal versuchen; hilft das nicht, Mitteilungen auf diesem Gerät aus- und wieder einschalten."
}

// handleTest schickt die Testmitteilung an alle Geräte des Kontos. Erreicht sie gerade das Gerät nicht, das fragt, ist
// das ein Fehler, auch wenn andere sie bekommen haben (27. 12. 2026: „Gesendet an 4 Geräte“, am iPhone kam nichts an).
func (s *Service) handleTest(e *core.RequestEvent) error {
	var in struct {
		Endpoint string `json:"endpoint"`
	}
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Ungültige Anfrage", err)
	}
	if !s.testLimit.Allow(e.Auth.Id, s.Now()) {
		return e.TooManyRequestsError(tooMany, nil)
	}
	n, done, err := s.deliver(e.Request.Context(), e.Auth.Id, Message{Title: testText.Title, Body: testText.Body, URL: "/einstellungen", Tag: "test"})
	// Ins Container-Log, weil sich das Log von PocketBase nur im Dashboard lesen lässt; ohne Konto und Adresse.
	if len(done) > 0 {
		log.Printf("push: Testmitteilung: %v", done)
	}
	if errors.Is(err, ErrNoDevice) {
		return e.BadRequestError("Kein Gerät angemeldet. Mitteilungen auf diesem Gerät erst einschalten.", nil)
	}
	d, known := askingDevice(done, in.Endpoint, e.Request.Header.Get("Origin"))
	switch {
	case known && !d.ok() && !errors.Is(err, errInternal):
		return e.BadRequestError(testFailure(d), nil)
	case err != nil:
		// Nie der Text des Fehlers: Er nennt Adressen und Namen aus dem Netz des Servers (M1).
		return e.BadRequestError(testFailure(delivery{endpoint: "?"}), nil)
	}
	return e.JSON(http.StatusOK, map[string]any{"sent": n, "device": known})
}

func (s *Service) handleSchedule(e *core.RequestEvent) error {
	var in struct {
		Kind   string    `json:"kind"`
		Ref    string    `json:"ref"`
		FireAt time.Time `json:"fireAt"`
		Title  string    `json:"title"`
		Body   string    `json:"body"`
		URL    string    `json:"url"`
	}
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Ungültige Anfrage", err)
	}
	now := s.Now()
	switch {
	case !clientKinds[in.Kind]:
		return e.BadRequestError("Unbekannte Art", nil)
	case in.Ref == "" || len(in.Ref) > 200:
		return e.BadRequestError("ref fehlt", nil)
	case in.FireAt.Before(now.Add(-time.Minute)) || in.FireAt.After(now.Add(48*time.Hour)):
		return e.BadRequestError("Zeitpunkt außerhalb des erlaubten Bereichs", nil)
	case in.Title == "" || len(in.Title) > 200 || len(in.Body) > 500 || !strings.HasPrefix(in.URL, "/") || len(in.URL) > 200:
		return e.BadRequestError("Text oder Ziel ungültig", nil)
	}
	if err := s.consentDenied(e); err != nil {
		return err
	}
	if !s.schedLimit.Allow(e.Auth.Id, now) {
		return e.TooManyRequestsError(tooMany, nil)
	}
	if n, err := s.openJobs(e.Auth.Id, in.Ref); err != nil {
		return e.InternalServerError("", err)
	} else if n >= maxOpenJobs {
		return e.TooManyRequestsError("Zu viele geplante Mitteilungen.", nil)
	}
	rec, err := s.Schedule(e.Auth.Id, in.Kind, in.Ref, in.FireAt, Message{Title: in.Title, Body: in.Body, URL: in.URL})
	if err != nil {
		return e.InternalServerError("", err)
	}
	// Bereits fällige Jobs nicht erst beim nächsten Worker-Takt verschicken.
	if !in.FireAt.After(now) {
		go func() { _ = s.RunDue(context.Background()) }()
	}
	return e.JSON(http.StatusOK, map[string]string{"id": rec.Id})
}

func (s *Service) handleCancel(e *core.RequestEvent) error {
	var in struct {
		Ref    string `json:"ref"`
		Prefix bool   `json:"prefix"`
	}
	if err := e.BindBody(&in); err != nil || in.Ref == "" {
		return e.BadRequestError("ref fehlt", err)
	}
	if err := s.Cancel(e.Auth.Id, in.Ref, in.Prefix); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]bool{"ok": true})
}
