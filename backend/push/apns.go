package push

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdsa"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

// Apples Push-Dienst (APNs) für die iPhone-App (25. 12. 2026). Anders als Web Push verschlüsselt APNs den Inhalt
// nicht für das Gerät: Der Server verschlüsselt Titel, Text und Ziel deshalb selbst mit einem Schlüssel, den die App
// bei der Anmeldung erzeugt (AES-256-GCM, liegt im Abo unter `auth`), die Erweiterung der App entschlüsselt am Gerät.
// Apple sieht nur den neutralen Ersatztext, Zeitpunkt und Größe. Ohne Schlüssel am Server (TL_APNS_*) bleibt alles
// aus: /api/push/key meldet `apns: false`, die App plant ihre Mitteilungen weiter selbst.

const (
	apnsOrigin = "https://api.push.apple.com"
	apnsPrefix = apnsOrigin + "/3/device/"
	// apnsMarker steht bei einem Abo der iPhone-App in `p256dh` (Pflichtfeld, bei APNs ohne Bedeutung).
	apnsMarker = "apns"
	// DefaultAPNsTopic ist die Bundle-ID der iPhone-App.
	DefaultAPNsTopic = "at.schuetters.trainingslog"
	// apnsTokenAge: Apple verlangt ein neues Anmelde-Token frühestens nach 20 und spätestens nach 60 Minuten.
	apnsTokenAge = 45 * time.Minute
	apnsKeyLen   = 32
)

// apnsFallback zeigt iOS, wenn das Gerät nicht entschlüsseln kann (G): ohne Angaben des Kontos.
var apnsFallback = text{"Valo meldet sich", "Tippen, um die App zu öffnen."}

// deviceOnly: Diese Arten erzeugt die iPhone-App selbst am Gerät (ohne Netz im Studio, Wiegen kennt die Einträge);
// über APNs gehen sie nie, sonst kämen sie doppelt. Die übrigen (Erinnerung, Umplanen, Woche planen, Pausenende,
// Wochenrückblick, Test) plant die App nicht mehr, solange ihr Gerät am Server angemeldet ist.
var deviceOnly = map[string]bool{"rest": true, "timer": true, "upload": true, "weigh": true}

var apnsTokenRe = regexp.MustCompile(`^[0-9a-f]{64,200}$`)

func isAPNs(endpoint string) bool { return strings.HasPrefix(endpoint, apnsPrefix) }

// APNs versendet mit einem Anmelde-Token (ES256) aus dem Schlüssel des Apple-Entwicklerkontos.
type APNs struct {
	KeyID, TeamID, Topic string
	// Base und Client ersetzen Tests; sonst Apples Adresse über den gehärteten pushClient.
	Base   string
	Client *http.Client
	Now    func() time.Time

	key *ecdsa.PrivateKey

	mu     sync.Mutex
	token  string
	issued time.Time
}

// APNsFromEnv liest TL_APNS_KEY_ID, TL_APNS_TEAM_ID, TL_APNS_KEY (Inhalt der .p8-Datei, auch einzeilig) und optional
// TL_APNS_TOPIC. Fehlt alles: nil ohne Fehler (nicht eingerichtet).
func APNsFromEnv() (*APNs, error) {
	id, team, key := os.Getenv("TL_APNS_KEY_ID"), os.Getenv("TL_APNS_TEAM_ID"), os.Getenv("TL_APNS_KEY")
	if id == "" && team == "" && key == "" {
		return nil, nil
	}
	if id == "" || team == "" || key == "" {
		return nil, errors.New("TL_APNS_KEY_ID, TL_APNS_TEAM_ID und TL_APNS_KEY gehören zusammen")
	}
	topic := os.Getenv("TL_APNS_TOPIC")
	if topic == "" {
		topic = DefaultAPNsTopic
	}
	return NewAPNs(id, team, topic, key)
}

// pemLine trifft die BEGIN- und END-Zeile auch dann, wenn beim Einfügen alles in eine Zeile gerutscht ist.
var pemLine = regexp.MustCompile(`-----[A-Z ]+-----`)

// apnsKeyText holt den Base64-Teil aus dem eingetragenen Wert: PEM mit Umbrüchen, mit „\n“ oder einzeilig, mit oder ohne
// BEGIN und END; Leerraum, Anführungszeichen und unsichtbare Zeichen aus der Zwischenablage zählen nicht.
func apnsKeyText(p8 string) string {
	body := pemLine.ReplaceAllString(strings.NewReplacer(`\r`, "", `\n`, "\n").Replace(p8), "")
	return strings.Map(func(r rune) rune {
		if unicode.IsSpace(r) || unicode.Is(unicode.Cf, r) || strings.ContainsRune(`"'`, r) {
			return -1
		}
		return r
	}, body)
}

// apnsKeyError sagt, was am eingetragenen Wert nicht stimmt, damit es im Log steht. Nie den Wert selbst oder Teile davon.
func apnsKeyError(text string) error {
	n, foreign := utf8.RuneCountInString(text), 0
	for _, r := range text {
		if !strings.ContainsRune("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=", r) {
			foreign++
		}
	}
	out := "TL_APNS_KEY ist kein .p8-Schlüssel: " + strconv.Itoa(n) + " Zeichen ohne BEGIN und END (bei Apple sind es 200)"
	switch {
	case foreign > 0:
		out += ", davon " + strconv.Itoa(foreign) + ", die in keinem Schlüssel vorkommen"
	case n > 0 && !strings.HasPrefix(text, "MI"):
		out += ", der Anfang fehlt oder ist ein anderer Text"
	}
	return errors.New(out)
}

// NewAPNs nimmt den Schlüssel in jeder Form, die apnsKeyText kennt.
func NewAPNs(keyID, teamID, topic, p8 string) (*APNs, error) {
	text := apnsKeyText(p8)
	der, err := base64.StdEncoding.DecodeString(text)
	if err != nil {
		return nil, apnsKeyError(text)
	}
	parsed, err := x509.ParsePKCS8PrivateKey(der)
	if err != nil {
		return nil, apnsKeyError(text)
	}
	key, ok := parsed.(*ecdsa.PrivateKey)
	if !ok || key.Curve.Params().BitSize != 256 {
		return nil, errors.New("TL_APNS_KEY ist kein P-256-Schlüssel")
	}
	return &APNs{KeyID: keyID, TeamID: teamID, Topic: topic, Base: apnsOrigin, Client: pushClient, Now: time.Now, key: key}, nil
}

func b64url(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

// providerToken liefert das Anmelde-Token und erneuert es nach apnsTokenAge.
func (a *APNs) providerToken() (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	now := a.Now()
	if a.token != "" && now.Sub(a.issued) < apnsTokenAge {
		return a.token, nil
	}
	head, _ := json.Marshal(map[string]string{"alg": "ES256", "kid": a.KeyID})
	claims, _ := json.Marshal(map[string]any{"iss": a.TeamID, "iat": now.Unix()})
	signing := b64url(head) + "." + b64url(claims)
	sum := sha256.Sum256([]byte(signing))
	r, s, err := ecdsa.Sign(rand.Reader, a.key, sum[:])
	if err != nil {
		return "", err
	}
	sig := make([]byte, 64)
	r.FillBytes(sig[:32])
	s.FillBytes(sig[32:])
	a.token, a.issued = signing+"."+b64url(sig), now
	return a.token, nil
}

func (a *APNs) forgetToken() {
	a.mu.Lock()
	a.token = ""
	a.mu.Unlock()
}

// apnsSeal verschlüsselt mit AES-256-GCM; Ergebnis Nonce, Daten und Prüfsumme hintereinander (wie CryptoKit
// `AES.GCM.SealedBox(combined:)`).
func apnsSeal(key, plain []byte) ([]byte, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	return gcm.Seal(nonce, nonce, plain, nil), nil
}

// apnsDeviceKey liest den Schlüssel des Geräts aus dem Abo (`auth`, Base64, 32 Bytes).
func apnsDeviceKey(auth string) ([]byte, error) {
	key, err := base64.StdEncoding.DecodeString(auth)
	if err != nil || len(key) != apnsKeyLen {
		return nil, errors.New("Schlüssel des Geräts ungültig")
	}
	return key, nil
}

// apnsPayload: sichtbar für Apple nur der Ersatztext; `enc` trägt Titel, Text, Ziel und Kennung verschlüsselt.
// `mutable-content` lässt die Erweiterung der App den Inhalt vor der Anzeige ersetzen.
func apnsPayload(m Message, key []byte) ([]byte, error) {
	plain, _ := json.Marshal(map[string]string{"title": m.Title, "body": m.Body, "url": m.URL, "tag": m.Tag})
	sealed, err := apnsSeal(key, plain)
	if err != nil {
		return nil, err
	}
	return json.Marshal(map[string]any{
		"aps": map[string]any{
			"alert":           map[string]string{"title": apnsFallback.Title, "body": apnsFallback.Body},
			"sound":           "default",
			"mutable-content": 1,
		},
		"enc": base64.StdEncoding.EncodeToString(sealed),
	})
}

// apnsTTL: wie lange Apple eine Mitteilung für ein Gerät ohne Netz aufhebt (G). Der Rückblick gilt den ganzen Abend,
// eine Erinnerung nur kurz: Stunden später stimmt sie nicht mehr.
func apnsTTL(tag string) time.Duration {
	if tag == "weekly" {
		return 12 * time.Hour
	}
	return 2 * time.Hour
}

// apnsMaxPayload ist Apples Grenze für eine Mitteilung.
const apnsMaxPayload = 4096

// APNsError trägt Apples Grund für eine abgelehnte Mitteilung (kein Geheimnis), damit er im Log steht.
type APNsError struct {
	Status int
	Reason string
}

func (e *APNsError) Error() string {
	return "Apple lehnt ab: " + strconv.Itoa(e.Status) + " " + e.Reason
}

// Send stellt eine Mitteilung zu und liefert den Status und Apples Kennung der angenommenen Mitteilung (damit lässt
// sie sich in Apples Push-Konsole suchen). Eine Geräteadresse, die Apple nicht (mehr) kennt, meldet es als 410, damit
// der Aufrufer das Abo löscht.
func (a *APNs) Send(ctx context.Context, t Target, m Message) (int, string, error) {
	key, err := apnsDeviceKey(t.Auth)
	if err != nil {
		return http.StatusGone, "", err
	}
	payload, err := apnsPayload(m, key)
	if err == nil && len(payload) > apnsMaxPayload {
		// Routinennamen bestimmt der Nutzer: lieber gekürzt als von Apple abgewiesen
		if r := []rune(m.Body); len(r) > 400 {
			m.Body = string(r[:400]) + "…"
		}
		if r := []rune(m.Title); len(r) > 100 {
			m.Title = string(r[:100]) + "…"
		}
		payload, err = apnsPayload(m, key)
	}
	if err != nil {
		return 0, "", err
	}
	// Ein abgelaufenes Anmelde-Token (Uhr, Neustart bei Apple) kostet keine Mitteilung: einmal mit neuem Token.
	for attempt := 0; ; attempt++ {
		status, id, reason, err := a.post(ctx, t, m, payload)
		switch {
		case err != nil:
			return 0, "", err
		case status == http.StatusOK:
			return status, id, nil
		case reason == "ExpiredProviderToken" && attempt == 0:
			a.forgetToken()
			continue
		case reason == "BadDeviceToken" || reason == "Unregistered":
			return http.StatusGone, "", &APNsError{Status: status, Reason: reason}
		}
		// alles andere (falsche Key-ID, Team-ID oder Bundle-ID, auch DeviceTokenNotForTopic) liegt am Server und träfe
		// jedes Gerät: nur melden, kein Abo löschen
		return status, "", &APNsError{Status: status, Reason: reason}
	}
}

func (a *APNs) post(ctx context.Context, t Target, m Message, payload []byte) (status int, id, reason string, err error) {
	token, err := a.providerToken()
	if err != nil {
		return 0, "", "", err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, a.Base+"/3/device/"+strings.TrimPrefix(t.Endpoint, apnsPrefix), bytes.NewReader(payload))
	if err != nil {
		return 0, "", "", err
	}
	req.Header.Set("authorization", "bearer "+token)
	req.Header.Set("apns-topic", a.Topic)
	req.Header.Set("apns-push-type", "alert")
	req.Header.Set("apns-priority", "10")
	req.Header.Set("apns-expiration", strconv.FormatInt(a.Now().Add(apnsTTL(m.Tag)).Unix(), 10))
	resp, err := a.Client.Do(req)
	if err != nil {
		return 0, "", "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusOK {
		return resp.StatusCode, resp.Header.Get("apns-id"), "", nil
	}
	var out struct {
		Reason string `json:"reason"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 4<<10)).Decode(&out)
	return resp.StatusCode, "", out.Reason, nil
}
