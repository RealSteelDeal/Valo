package push

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"io"
	"log"
	"math/big"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

const apnsDevice = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

var apnsTestKey = base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef"))

type apnsCall struct {
	path    string
	header  http.Header
	payload map[string]any
}

// apple ist ein Ersatz für Apples Push-Dienst: merkt sich die Anfragen, antwortet je Gerät mit `reply`.
type apple struct {
	mu    sync.Mutex
	calls []apnsCall
	reply map[string]struct {
		status int
		reason string
	}
	srv *httptest.Server
}

func newApple(t *testing.T) *apple {
	t.Helper()
	a := &apple{reply: map[string]struct {
		status int
		reason string
	}{}}
	a.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		var p map[string]any
		_ = json.Unmarshal(body, &p)
		a.mu.Lock()
		a.calls = append(a.calls, apnsCall{r.URL.Path, r.Header.Clone(), p})
		rep, ok := a.reply[strings.TrimPrefix(r.URL.Path, "/3/device/")]
		a.mu.Unlock()
		if !ok {
			return
		}
		w.WriteHeader(rep.status)
		_, _ = w.Write([]byte(`{"reason":"` + rep.reason + `"}`))
	}))
	t.Cleanup(a.srv.Close)
	return a
}

func testP8(t *testing.T) (*ecdsa.PrivateKey, string) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatal(err)
	}
	return key, string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}))
}

func newTestAPNs(t *testing.T, a *apple, now time.Time) (*APNs, *ecdsa.PrivateKey) {
	t.Helper()
	key, p8 := testP8(t)
	out, err := NewAPNs("KEY1234567", "TEAM123456", DefaultAPNsTopic, p8)
	if err != nil {
		t.Fatal(err)
	}
	out.Base, out.Client, out.Now = a.srv.URL, a.srv.Client(), func() time.Time { return now }
	return out, key
}

func apnsOpen(t *testing.T, enc string) map[string]string {
	t.Helper()
	raw, err := base64.StdEncoding.DecodeString(enc)
	if err != nil {
		t.Fatal(err)
	}
	key, _ := base64.StdEncoding.DecodeString(apnsTestKey)
	block, _ := aes.NewCipher(key)
	gcm, _ := cipher.NewGCM(block)
	plain, err := gcm.Open(nil, raw[:gcm.NonceSize()], raw[gcm.NonceSize():], nil)
	if err != nil {
		t.Fatalf("nicht entschlüsselbar: %v", err)
	}
	var out map[string]string
	if err := json.Unmarshal(plain, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func apnsSub(t *testing.T, u *core.Record, token string) *core.Record {
	t.Helper()
	return save(t, "push_subscriptions", map[string]any{"user": u.Id, "endpoint": apnsPrefix + token, "p256dh": apnsMarker, "auth": apnsTestKey})
}

// Der Schlüssel aus dem Apple-Konto passt als Datei, mit „\n“ und einzeilig in die .env; Unsinn fällt auf.
func TestAPNsKeyFormats(t *testing.T) {
	_, p8 := testP8(t)
	lines := strings.Split(strings.TrimSpace(p8), "\n")
	oneLine := strings.Join(lines[1:len(lines)-1], "")
	for name, in := range map[string]string{"Datei": p8, "mit \\n": strings.ReplaceAll(p8, "\n", `\n`), "einzeilig": oneLine,
		"einzeilig mit BEGIN und END": lines[0] + oneLine + lines[len(lines)-1], "Umbrüche als Leerzeichen": strings.Join(lines, " "),
		"Windows": strings.ReplaceAll(p8, "\n", "\r\n"), "Windows mit \\r\\n": strings.ReplaceAll(p8, "\n", `\r\n`), "Anführungszeichen": `"` + oneLine + `"`, "unsichtbare Zeichen": "\ufeff" + oneLine + "\u200b"} {
		if _, err := NewAPNs("K", "T", "topic", in); err != nil {
			t.Fatalf("%s: %v", name, err)
		}
	}
	for _, bad := range []string{"", "kein schlüssel", base64.StdEncoding.EncodeToString([]byte("zu kurz"))} {
		if _, err := NewAPNs("K", "T", "topic", bad); err == nil {
			t.Fatalf("%q angenommen", bad)
		}
	}
	// Der Fehler steht im Log: Er nennt die Länge und was auffällt, nie den Wert.
	for name, c := range map[string]struct{ in, want string }{
		"nur die erste Zeile": {lines[1], "64 Zeichen"},
		"leer":                {"", ": 0 Zeichen"},
		"Anfang fehlt":        {oneLine[4:], "der Anfang fehlt"},
		"Befehl statt Wert":   {"(Get-Clipboard).Length", "davon 4,"},
	} {
		_, err := NewAPNs("K", "T", "topic", c.in)
		if err == nil || !strings.Contains(err.Error(), c.want) {
			t.Fatalf("%s: %v", name, err)
		}
		if len(c.in) > 8 && (strings.Contains(err.Error(), c.in[:8]) || strings.Contains(err.Error(), c.in[len(c.in)-8:])) {
			t.Fatalf("%s: Wert im Fehler", name)
		}
	}
}

func TestAPNsFromEnv(t *testing.T) {
	for _, k := range []string{"TL_APNS_KEY_ID", "TL_APNS_TEAM_ID", "TL_APNS_KEY", "TL_APNS_TOPIC"} {
		t.Setenv(k, "")
	}
	if a, err := APNsFromEnv(); a != nil || err != nil {
		t.Fatalf("ohne Werte: %v %v", a, err)
	}
	t.Setenv("TL_APNS_KEY_ID", "KEY1234567")
	if a, err := APNsFromEnv(); a != nil || err == nil {
		t.Fatal("halb gesetzt muss ein Fehler sein")
	}
	_, p8 := testP8(t)
	t.Setenv("TL_APNS_TEAM_ID", "TEAM123456")
	t.Setenv("TL_APNS_KEY", p8)
	a, err := APNsFromEnv()
	if err != nil || a.Topic != DefaultAPNsTopic {
		t.Fatalf("%v %+v", err, a)
	}
}

// Apple bekommt Anmelde-Token, Topic und Ablauf; vom Inhalt nur den neutralen Ersatztext. Titel, Text, Ziel und
// Kennung stehen verschlüsselt in `enc`, die Sammel-Kennung verrät die Art nicht.
func TestAPNsSendEncrypts(t *testing.T) {
	now := time.Date(2026, 12, 25, 10, 0, 0, 0, time.UTC)
	srv := newApple(t)
	a, key := newTestAPNs(t, srv, now)
	m := Message{Title: "🏋️ Ganzkörper wartet", Body: "Kraft 2/3 · Schulter Ø 2,5", URL: "/auswertung", Tag: "weekly"}
	status, _, err := a.Send(context.Background(), Target{Endpoint: apnsPrefix + apnsDevice, Auth: apnsTestKey}, m)
	if err != nil || status != http.StatusOK {
		t.Fatalf("%d %v", status, err)
	}
	c := srv.calls[0]
	if c.path != "/3/device/"+apnsDevice {
		t.Fatalf("Pfad %s", c.path)
	}
	for k, want := range map[string]string{"apns-topic": DefaultAPNsTopic, "apns-push-type": "alert", "apns-priority": "10", "apns-expiration": "1798236000"} {
		if got := c.header.Get(k); got != want {
			t.Fatalf("%s = %q, erwartet %q", k, got, want)
		}
	}
	raw, _ := json.Marshal(c.payload)
	for _, leak := range []string{"Ganzkörper", "Schulter", "auswertung", "weekly", "Kraft"} {
		if strings.Contains(string(raw), leak) || strings.Contains(c.header.Get("apns-collapse-id"), leak) {
			t.Fatalf("%q steht lesbar in der Anfrage: %s", leak, raw)
		}
	}
	aps := c.payload["aps"].(map[string]any)
	if alert := aps["alert"].(map[string]any); alert["title"] != apnsFallback.Title || alert["body"] != apnsFallback.Body || aps["mutable-content"] != float64(1) {
		t.Fatalf("aps %v", aps)
	}
	if got := apnsOpen(t, c.payload["enc"].(string)); got["title"] != m.Title || got["body"] != m.Body || got["url"] != m.URL || got["tag"] != m.Tag {
		t.Fatalf("entschlüsselt %v", got)
	}
	// keine Sammel-Kennung: Apple erführe sonst, welche Mitteilungen von derselben Art sind
	if id := c.header.Get("apns-collapse-id"); id != "" {
		t.Fatalf("Sammel-Kennung %q", id)
	}

	// Anmelde-Token: ES256 mit Schlüssel-ID und Team, gültige Signatur
	parts := strings.Split(strings.TrimPrefix(c.header.Get("authorization"), "bearer "), ".")
	if len(parts) != 3 {
		t.Fatalf("Token %v", parts)
	}
	var head, claims map[string]any
	hb, _ := base64.RawURLEncoding.DecodeString(parts[0])
	cb, _ := base64.RawURLEncoding.DecodeString(parts[1])
	_ = json.Unmarshal(hb, &head)
	_ = json.Unmarshal(cb, &claims)
	if head["alg"] != "ES256" || head["kid"] != "KEY1234567" || claims["iss"] != "TEAM123456" || claims["iat"] != float64(now.Unix()) {
		t.Fatalf("Token %v %v", head, claims)
	}
	sig, _ := base64.RawURLEncoding.DecodeString(parts[2])
	sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if len(sig) != 64 || !ecdsa.Verify(&key.PublicKey, sum[:], new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:])) {
		t.Fatal("Signatur ungültig")
	}
}

// Das Anmelde-Token bleibt 45 Minuten dasselbe (Apple drosselt häufige Wechsel) und wird danach bzw. nach
// „ExpiredProviderToken“ erneuert.
func TestAPNsTokenReuse(t *testing.T) {
	now := time.Date(2026, 12, 25, 10, 0, 0, 0, time.UTC)
	srv := newApple(t)
	a, _ := newTestAPNs(t, srv, now)
	a.Now = func() time.Time { return now }
	target := Target{Endpoint: apnsPrefix + apnsDevice, Auth: apnsTestKey}
	send := func() string {
		t.Helper()
		if _, _, err := a.Send(context.Background(), target, Message{Title: "x", Tag: "test"}); err != nil {
			t.Fatal(err)
		}
		return srv.calls[len(srv.calls)-1].header.Get("authorization")
	}
	first := send()
	now = now.Add(44 * time.Minute)
	if send() != first {
		t.Fatal("Token vor 45 Minuten gewechselt")
	}
	now = now.Add(2 * time.Minute)
	second := send()
	if second == first {
		t.Fatal("Token nach 45 Minuten nicht erneuert")
	}
	srv.reply[apnsDevice] = struct {
		status int
		reason string
	}{http.StatusForbidden, "ExpiredProviderToken"}
	if status, _, _ := a.Send(context.Background(), target, Message{Title: "x"}); status != http.StatusForbidden {
		t.Fatalf("Status %d", status)
	}
	delete(srv.reply, apnsDevice)
	now = now.Add(time.Second)
	if send() == second {
		t.Fatal("abgelaufenes Token wiederverwendet")
	}
}

// Was die iPhone-App selbst am Gerät erzeugt, geht nie über Apple (sonst doppelt); der Rest an Web und App.
func TestAPNsOnlyServerKinds(t *testing.T) {
	now := time.Date(2026, 12, 25, 10, 0, 0, 0, time.UTC)
	s, f := setup(t, now)
	srv := newApple(t)
	s.APNs, _ = newTestAPNs(t, srv, now)
	u := newUser(t, nil, "web")
	apnsSub(t, u, apnsDevice)
	for _, tag := range []string{"rest", "timer", "upload", "weigh"} {
		if n, err := s.SendToUser(context.Background(), u.Id, Message{Title: tag, URL: "/", Tag: tag}); err != nil || n != 1 {
			t.Fatalf("%s: %d %v", tag, n, err)
		}
	}
	if len(srv.calls) != 0 || len(f.out) != 4 {
		t.Fatalf("Apple %d, Web %d", len(srv.calls), len(f.out))
	}
	for _, tag := range []string{"reminder", "catchup", "weekly", "test"} {
		if n, err := s.SendToUser(context.Background(), u.Id, Message{Title: tag, URL: "/", Tag: tag}); err != nil || n != 2 {
			t.Fatalf("%s: %d %v", tag, n, err)
		}
	}
	if len(srv.calls) != 4 || len(f.out) != 8 {
		t.Fatalf("Apple %d, Web %d", len(srv.calls), len(f.out))
	}

	// Nur die iPhone-App angemeldet: Eine Pausen-Mitteilung eines anderen Geräts ist kein Fehler und zählt nicht.
	only := newUser(t, nil)
	sub := apnsSub(t, only, strings.Repeat("ab", 32))
	if n, err := s.SendToUser(context.Background(), only.Id, Message{Title: "Pause vorbei", URL: "/einheit", Tag: "rest"}); err != nil || n != 0 {
		t.Fatalf("%d %v", n, err)
	}
	if got, _ := testApp.FindRecordById("push_subscriptions", sub.Id); got.GetInt("failures") != 0 {
		t.Fatal("ausgelassenes Abo zählt als Fehler")
	}
}

// Kennt Apple das Gerät nicht mehr, verschwindet das Abo; andere Fehler zählen nur. Fehlt dem Server der Schlüssel
// (wieder), bleibt das Abo unberührt.
func TestAPNsSubscriptionLifecycle(t *testing.T) {
	now := time.Date(2026, 12, 25, 10, 0, 0, 0, time.UTC)
	s, _ := setup(t, now)
	srv := newApple(t)
	s.APNs, _ = newTestAPNs(t, srv, now)
	u := newUser(t, nil)
	tokens := map[string]string{"weg": strings.Repeat("a1", 32), "falsch": strings.Repeat("b2", 32), "stau": strings.Repeat("c3", 32), "gut": strings.Repeat("d4", 32)}
	subs := map[string]*core.Record{}
	for name, tok := range tokens {
		subs[name] = apnsSub(t, u, tok)
	}
	type reply = struct {
		status int
		reason string
	}
	srv.reply[tokens["weg"]] = reply{http.StatusGone, "Unregistered"}
	srv.reply[tokens["falsch"]] = reply{http.StatusBadRequest, "BadDeviceToken"}
	srv.reply[tokens["stau"]] = reply{http.StatusTooManyRequests, "TooManyRequests"}
	if n, err := s.SendToUser(context.Background(), u.Id, Message{Title: "x", URL: "/", Tag: "reminder"}); err != nil || n != 1 {
		t.Fatalf("%d %v", n, err)
	}
	for name, gone := range map[string]bool{"weg": true, "falsch": true, "stau": false, "gut": false} {
		got, err := testApp.FindRecordById("push_subscriptions", subs[name].Id)
		if (err != nil) != gone {
			t.Fatalf("%s: gelöscht %v, erwartet %v", name, err != nil, gone)
		}
		if name == "stau" && got.GetInt("failures") != 1 {
			t.Fatalf("stau: failures %d", got.GetInt("failures"))
		}
	}

	// Falsche Bundle-ID am Server träfe jedes Gerät: Das Abo bleibt, der Fehler zählt nur.
	srv.reply[tokens["gut"]] = reply{http.StatusBadRequest, "DeviceTokenNotForTopic"}
	if n, _ := s.SendToUser(context.Background(), u.Id, Message{Title: "x", URL: "/", Tag: "reminder"}); n != 0 {
		t.Fatalf("zugestellt %d", n)
	}
	if got, err := testApp.FindRecordById("push_subscriptions", subs["gut"].Id); err != nil || got.GetInt("failures") != 1 {
		t.Fatalf("Abo nach DeviceTokenNotForTopic: %v", err)
	}
	// Abgelaufenes Anmelde-Token: genau ein zweiter Versuch
	srv.reply[tokens["gut"]] = reply{http.StatusForbidden, "ExpiredProviderToken"}
	before := len(srv.calls)
	_, _ = s.SendToUser(context.Background(), u.Id, Message{Title: "x", URL: "/", Tag: "reminder"})
	if got := len(srv.calls) - before; got != 3 {
		t.Fatalf("Anfragen %d, erwartet 3 (ein Abo einmal, das mit abgelaufenem Token zweimal)", got)
	}
	delete(srv.reply, tokens["gut"])
	delete(srv.reply, tokens["stau"])
	_, _ = s.SendToUser(context.Background(), u.Id, Message{Title: "x", URL: "/", Tag: "reminder"})
	if got, _ := testApp.FindRecordById("push_subscriptions", subs["gut"].Id); got.GetInt("failures") != 0 {
		t.Fatal("Zähler nach Erfolg nicht zurückgesetzt")
	}

	// Ein Abo, das die App 60 Tage nicht erneuert hat, endet ohne Anfrage an Apple; ein erneuertes bleibt.
	// Ab der echten Uhr: `updated` setzt PocketBase selbst; vom festen `now` aus lief der Test am 26. 12. 2026 ab.
	later := time.Now().Add(61 * 24 * time.Hour)
	s.Now = func() time.Time { return later }
	before = len(srv.calls)
	if n, err := s.SendToUser(context.Background(), u.Id, Message{Title: "x", URL: "/", Tag: "reminder"}); n != 0 || err != nil {
		t.Fatalf("%d %v", n, err)
	}
	if _, err := testApp.FindRecordById("push_subscriptions", subs["gut"].Id); err == nil || len(srv.calls) != before {
		t.Fatal("altes Abo nicht beendet")
	}
	s.Now = func() time.Time { return now }
	subs["gut"] = apnsSub(t, u, tokens["gut"])

	s.APNs = nil
	calls := len(srv.calls)
	if n, err := s.SendToUser(context.Background(), u.Id, Message{Title: "x", URL: "/", Tag: "reminder"}); n != 0 || err != errNoAPNs {
		t.Fatalf("%d %v", n, err)
	}
	if len(srv.calls) != calls {
		t.Fatal("ohne Schlüssel gesendet")
	}
	if got, _ := testApp.FindRecordById("push_subscriptions", subs["gut"].Id); got == nil || got.GetInt("failures") != 0 {
		t.Fatal("Abo ohne Schlüssel am Server angetastet")
	}
}

func TestAPNsRoute(t *testing.T) {
	now := time.Date(2026, 12, 25, 10, 0, 0, 0, time.UTC)
	s, _ := setup(t, now)
	s.KnownHost = knownPushHost
	given := map[string]bool{}
	s.ConsentOK = func(_ core.App, u *core.Record) (bool, error) { return LegacyAccount(u) || given[u.Id], nil }
	u := newUser(t, nil)
	a := newAPI(t, s, u)
	body := func(token, key string) string {
		b, _ := json.Marshal(map[string]string{"token": token, "key": key})
		return string(b)
	}
	keyOf := func() any {
		req := httptest.NewRequest(http.MethodGet, "/api/push/key", nil)
		rec := httptest.NewRecorder()
		a.mux.ServeHTTP(rec, req)
		var out map[string]any
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return out["apns"]
	}

	// ohne Schlüssel von Apple: /key meldet es, die Anmeldung wird abgelehnt, nichts gespeichert
	if keyOf() != false {
		t.Fatal("/api/push/key meldet apns ohne Schlüssel")
	}
	if rec := a.post("/api/push/apns", body(apnsDevice, apnsTestKey)); rec.Code != http.StatusConflict {
		t.Fatalf("ohne Schlüssel: %d %s", rec.Code, rec.Body)
	}
	s.APNs, _ = newTestAPNs(t, newApple(t), now)
	if keyOf() != true {
		t.Fatal("/api/push/key meldet apns nicht")
	}

	short := base64.StdEncoding.EncodeToString([]byte("zu kurz"))
	for name, b := range map[string]string{
		"Token zu kurz":   body("abc123", apnsTestKey),
		"Token mit Pfad":  body(apnsDevice+"/../x", apnsTestKey),
		"Token groß":      body(strings.ToUpper(apnsDevice), apnsTestKey),
		"Schlüssel fehlt": body(apnsDevice, ""),
		"Schlüssel kurz":  body(apnsDevice, short),
	} {
		if rec := a.post("/api/push/apns", b); rec.Code != http.StatusBadRequest {
			t.Fatalf("%s: %d %s", name, rec.Code, rec.Body)
		}
	}
	// Über die Web-Route lässt sich kein Abo der iPhone-App anlegen (dort prüft niemand Adresse und Schlüssel).
	if rec := a.post("/api/push/subscribe", subBody(apnsPrefix+apnsDevice)); rec.Code != http.StatusBadRequest {
		t.Fatalf("Web-Route nimmt APNs-Adresse: %d", rec.Code)
	}
	if n, _ := testApp.CountRecords("push_subscriptions"); n != 0 {
		t.Fatalf("%d Abos gespeichert", n)
	}

	rec := a.post("/api/push/apns", body(apnsDevice, apnsTestKey))
	var out map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	if rec.Code != http.StatusOK || out["endpoint"] != apnsPrefix+apnsDevice {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	sub, err := testApp.FindFirstRecordByFilter("push_subscriptions", "user = {:u}", dbx.Params{"u": u.Id})
	if err != nil || sub.GetString("endpoint") != apnsPrefix+apnsDevice || sub.GetString("p256dh") != apnsMarker || sub.GetString("auth") != apnsTestKey {
		t.Fatalf("%v %v", err, sub)
	}

	// Anderes Konto auf demselben iPhone: Das Abo wandert mit, es bleibt eines.
	other := newUser(t, nil)
	if rec := newAPI(t, s, other).post("/api/push/apns", body(apnsDevice, apnsTestKey)); rec.Code != http.StatusOK {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if n, _ := testApp.CountRecords("push_subscriptions"); n != 1 {
		t.Fatalf("%d Abos", n)
	}
	if n, _ := testApp.CountRecords("push_subscriptions", dbx.HashExp{"user": other.Id}); n != 1 {
		t.Fatal("Abo nicht beim neuen Konto")
	}
	// Abmelden über die gemeinsame Route
	if rec := newAPI(t, s, other).post("/api/push/unsubscribe", `{"endpoint":"`+apnsPrefix+apnsDevice+`"}`); rec.Code != http.StatusOK {
		t.Fatalf("%d", rec.Code)
	}
	if n, _ := testApp.CountRecords("push_subscriptions"); n != 0 {
		t.Fatal("Abo nach dem Abmelden noch da")
	}

	// Konto ab dem Stichtag ohne Einwilligung A: 403 wie beim Web-Abo
	fresh := newUser(t, nil)
	setCreated(t, fresh, "2026-12-20 08:00:00.000Z")
	fresh, _ = testApp.FindRecordById("users", fresh.Id)
	fa := newAPI(t, s, fresh)
	if rec := fa.post("/api/push/apns", body(apnsDevice, apnsTestKey)); rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "consent_required") {
		t.Fatalf("ohne A: %d %s", rec.Code, rec.Body)
	}
	given[fresh.Id] = true
	if rec := fa.post("/api/push/apns", body(apnsDevice, apnsTestKey)); rec.Code != http.StatusOK {
		t.Fatalf("mit A: %d %s", rec.Code, rec.Body)
	}
}

// Der Zeitplan erreicht ein Konto, das nur die iPhone-App angemeldet hat, und der Text kommt verschlüsselt an.
func TestAPNsScheduledReminder(t *testing.T) {
	now := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC) // Montag 16:00 in Wien
	s, _ := setup(t, now)
	srv := newApple(t)
	s.APNs, _ = newTestAPNs(t, srv, now)
	u := newUser(t, map[string]any{"tz": "Europe/Vienna", "reminder": true, "plan": []map[string]any{{"day": 1, "time": "16:00", "kind": "kraft"}}})
	apnsSub(t, u, apnsDevice)
	if err := s.RunScheduled(now); err != nil {
		t.Fatal(err)
	}
	if err := s.RunDue(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(srv.calls) != 1 {
		t.Fatalf("%d Anfragen an Apple", len(srv.calls))
	}
	got := apnsOpen(t, srv.calls[0].payload["enc"].(string))
	if !strings.HasPrefix(got["title"], "🏋️") || !strings.Contains(got["title"], "Kraft") || got["tag"] != "reminder" || got["url"] != "/" {
		t.Fatalf("%v", got)
	}
}

// Fester Vektor: Dieselbe Zeichenkette entschlüsselt die iPhone-App in web/ios/checks/main.swift (PushCrypto.open).
// Ändert sich hier das Format, muss die Erweiterung der App mit.
const apnsVector = "8K/Dviupt9IyHoRex+NwXtWI0qmi0FfczKadED84+6IiWgzBMgZlkXJkxpQj/NwbTAOGf6pq57VulJmaypuPGpg5xlMv1OsfJpfnCclzvWPxfPhf/H1MgwAzt7UF9ecRTEly3uWq/ASDOTidGj+9P3j97N8COyXPynm0k7svu8s+Z9FbI/545EV2GdyJoHBW4JEIiA=="

func TestAPNsVector(t *testing.T) {
	got := apnsOpen(t, apnsVector)
	want := map[string]string{"title": "🏋️ Ganzkörper wartet", "body": "Einmal anfangen, dein Plan führt dich durch.", "url": "/", "tag": "reminder"}
	for k, v := range want {
		if got[k] != v {
			t.Fatalf("%s = %q, erwartet %q", k, got[k], v)
		}
	}
	if len(got) != len(want) {
		t.Fatalf("Felder %v", got)
	}
	swift, err := os.ReadFile("../../web/ios/checks/main.swift")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(swift), `let pushEnc = "`+apnsVector+`"`) {
		t.Fatal("web/ios/checks/main.swift prüft einen anderen Vektor")
	}
}

// Die Testmitteilung zählt nur als gelungen, wenn sie das fragende Gerät erreicht (27. 12. 2026: „Gesendet an
// 4 Geräte“, am iPhone kam nichts an). Die App bis Build 304 schickt keine Adresse; dort gilt das zuletzt angemeldete iPhone.
func TestTestRouteReportsAskingDevice(t *testing.T) {
	now := time.Now()
	s, f := setup(t, now)
	srv := newApple(t)
	s.APNs, _ = newTestAPNs(t, srv, now)
	u := newUser(t, nil, "web")
	a := newAPI(t, s, u)
	var logged strings.Builder
	log.SetOutput(&logged)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })
	post := func(endpoint, origin string) (int, string) {
		t.Helper()
		s.testLimit.Reset(u.Id)
		body, _ := json.Marshal(map[string]string{"endpoint": endpoint})
		if endpoint == "" {
			body = nil
		}
		req := httptest.NewRequest(http.MethodPost, "/api/push/test", strings.NewReader(string(body)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", a.tok)
		req.Header.Set("Origin", origin)
		rec := httptest.NewRecorder()
		a.mux.ServeHTTP(rec, req)
		return rec.Code, rec.Body.String()
	}
	const web = "https://training.example"
	expect := func(name string, code int, body string, wantCode int, want string) {
		t.Helper()
		if code != wantCode || !strings.Contains(body, want) {
			t.Fatalf("%s: %d %s", name, code, body)
		}
	}

	c, b := post("", nativeOrigin)
	expect("iPhone ohne Abo", c, b, http.StatusBadRequest, "nicht angemeldet")

	old := strings.Repeat("ab", 32)
	apnsSub(t, u, old)
	time.Sleep(5 * time.Millisecond)
	apnsSub(t, u, apnsDevice)
	c, b = post("", nativeOrigin)
	expect("alles gut", c, b, http.StatusOK, `"sent":3`)
	expect("alles gut", c, b, http.StatusOK, `"device":true`)

	type reply = struct {
		status int
		reason string
	}
	srv.reply[apnsDevice] = reply{http.StatusForbidden, "InvalidProviderToken"}
	for name, ep := range map[string]string{"alte App": "", "neue App": apnsPrefix + apnsDevice} {
		c, b = post(ep, nativeOrigin)
		expect(name, c, b, http.StatusBadRequest, "403 InvalidProviderToken")
	}
	if got := logged.String(); !strings.Contains(got, "403 InvalidProviderToken") && !strings.Contains(got, "InvalidProviderToken") || strings.Contains(got, apnsDevice) || strings.Contains(got, old) || strings.Contains(got, u.Id) {
		t.Fatalf("Log: %s", got)
	}
	c, b = post("", web)
	expect("Browser ohne Adresse, wie bisher", c, b, http.StatusOK, `"device":false`)
	c, b = post(apnsPrefix+old, nativeOrigin)
	expect("anderes iPhone abgelehnt, dieses nicht", c, b, http.StatusOK, `"sent":2`)

	srv.reply[apnsDevice] = reply{http.StatusBadRequest, "BadDeviceToken"}
	c, b = post(apnsPrefix+apnsDevice, nativeOrigin)
	expect("Apple kennt das Gerät nicht", c, b, http.StatusBadRequest, "kennt dieses Gerät nicht mehr")
	if len(f.out) == 0 {
		t.Fatal("Web-Gerät nicht beliefert")
	}
}
