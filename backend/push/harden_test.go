package push

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Prüfung Server 23. 12. 2026 (M1–M3, N10): Abo-Adressen, Fehlertexte, Grenzen.

func TestKnownPushHost(t *testing.T) {
	for ep, want := range map[string]bool{
		"https://fcm.googleapis.com/fcm/send/abc":                 true,
		"https://jmt17.google.com/fcm/send/abc":                   true,
		"https://updates.push.services.mozilla.com/wpush/v2/abc":  true,
		"https://web.push.apple.com/QabC":                         true,
		"https://wns2-par02p.notify.windows.com/w/?token=abc":     true,
		"https://WEB.PUSH.APPLE.COM/x":                            false,
		"https://web.push.apple.com:443/x":                        false,
		"https://web.push.apple.com./x":                           false,
		"https://.push.apple.com/x":                               false,
		"https://web.push.apple.com":                              false,
		"https://127.0.0.1:1/intern":                              false,
		"https://caddy/":                                          false,
		"https://push.example/a":                                  false,
		"https://evilpush.apple.com/x":                            false,
		"https://web.push.apple.com.evil.example/x":               false,
		"https://fcm.googleapis.com.evil.example/x":               false,
		"https://user:pw@fcm.googleapis.com/x":                    false,
		"https://fcm.googleapis.com:8443/x":                       false,
		"http://fcm.googleapis.com/x":                             false,
		"https://fcm.googleapis.com/" + strings.Repeat("a", 2000): false,
		"https://notify.windows.com/x":                            false,
		"":                                                        false,
	} {
		if got := knownPushHost(ep); got != want {
			t.Errorf("%q: %v, erwartet %v", ep, got, want)
		}
	}
}

func TestPublicAddr(t *testing.T) {
	for addr, ok := range map[string]bool{
		"17.57.146.10:443":         true,
		"[2a00:1450:4001::5f]:443": true,
		"127.0.0.1:443":            false,
		"10.0.0.5:443":             false,
		"172.18.0.2:443":           false,
		"192.168.1.1:443":          false,
		"169.254.169.254:443":      false,
		"[::1]:443":                false,
		"[fd00::1]:443":            false,
		"[fe80::1]:443":            false,
		"[::ffff:10.0.0.1]:443":    false,
		"0.0.0.0:443":              false,
		"100.64.0.1:443":           false,
		"198.18.0.1:443":           false,
		"240.0.0.1:443":            false,
		"[64:ff9b::a00:1]:443":     false,
		"[2002:a00:1::1]:443":      false,
		"[fec0::1]:443":            false,
		"caddy:443":                false,
	} {
		if err := publicAddr(addr); (err == nil) != ok {
			t.Errorf("%s: %v, erwartet ok=%v", addr, err, ok)
		}
	}
}

// Der HTTP-Client verbindet nicht ins eigene Netz, auch wenn die Adresse an der Liste vorbeikäme.
func TestPushClientRefusesLocal(t *testing.T) {
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(201) }))
	defer srv.Close()
	resp, err := pushClient.Post(srv.URL, "text/plain", strings.NewReader("x"))
	if err == nil {
		resp.Body.Close()
		t.Fatal("Verbindung zu 127.0.0.1 erlaubt")
	}
	if !errors.Is(err, errPrivateAddr) {
		t.Fatalf("anderer Fehler: %v", err)
	}
}

type api struct {
	mux http.Handler
	tok string
}

func newAPI(t *testing.T, s *Service, u *core.Record) api {
	t.Helper()
	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	s.routes(&core.ServeEvent{App: testApp, Router: r})
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	tok, err := u.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	return api{mux, tok}
}

func (a api) post(path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", a.tok)
	rec := httptest.NewRecorder()
	a.mux.ServeHTTP(rec, req)
	return rec
}

func subBody(endpoint string) string {
	return fmt.Sprintf(`{"endpoint":%q,"keys":{"p256dh":"p","auth":"a"},"origin":"https://training.example"}`, endpoint)
}

func TestSubscribeOnlyKnownPushServices(t *testing.T) {
	s, _ := setup(t, time.Now())
	s.KnownHost = knownPushHost
	u := newUser(t, nil)
	a := newAPI(t, s, u)
	for _, ep := range []string{"https://127.0.0.1:1/intern", "https://caddy/x", "https://push.example/a"} {
		rec := a.post("/api/push/subscribe", subBody(ep))
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("%s: %d %s", ep, rec.Code, rec.Body)
		}
	}
	if n, _ := testApp.CountRecords("push_subscriptions"); n != 0 {
		t.Fatalf("%d Abos gespeichert", n)
	}
	if rec := a.post("/api/push/subscribe", subBody("https://web.push.apple.com/QabC")); rec.Code != http.StatusOK {
		t.Fatalf("Apple: %d %s", rec.Code, rec.Body)
	}
}

// Ein vor der Liste gespeichertes Abo mit fremder Adresse wird nie aufgerufen.
func TestUnknownHostIsNotCalled(t *testing.T) {
	s, f := setup(t, time.Now())
	s.KnownHost = knownPushHost
	u := newUser(t, nil)
	save(t, "push_subscriptions", map[string]any{"user": u.Id, "endpoint": "https://127.0.0.1:1/intern", "p256dh": "p", "auth": "a", "origin": "https://training.example", "failures": maxFailures - 1})
	if _, err := s.SendToUser(context.Background(), u.Id, Message{Title: "x"}); err == nil {
		t.Fatal("kein Fehler")
	}
	if len(f.out) != 0 {
		t.Fatalf("gesendet: %v", f.out)
	}
	if n, _ := testApp.CountRecords("push_subscriptions"); n != 0 {
		t.Fatal("Abo mit unbekanntem Dienst bleibt nach maxFailures")
	}
}

func TestSubscriptionCap(t *testing.T) {
	now := time.Now()
	s, _ := setup(t, now)
	u := newUser(t, nil)
	other := newUser(t, nil, "fremd")
	a := newAPI(t, s, u)
	for i := 0; i < maxSubscriptions+2; i++ {
		ep := fmt.Sprintf("https://push.example/cap-%02d", i)
		if rec := a.post("/api/push/subscribe", subBody(ep)); rec.Code != http.StatusOK {
			t.Fatalf("%d: %d %s", i, rec.Code, rec.Body)
		}
		// „created“ je Abo eindeutig, damit „das älteste“ feststeht; das jüngste der ersten zwölf hat Fehler
		if i == maxSubscriptions {
			if _, err := testApp.DB().NewQuery("UPDATE push_subscriptions SET failures = 3 WHERE endpoint = {:e}").Bind(map[string]any{"e": ep}).Execute(); err != nil {
				t.Fatal(err)
			}
		}
		if _, err := testApp.DB().NewQuery("UPDATE push_subscriptions SET created = {:t} WHERE endpoint = {:e}").Bind(map[string]any{"t": dt(now.Add(time.Duration(i) * time.Minute)), "e": ep}).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	subs, err := testApp.FindAllRecords("push_subscriptions")
	if err != nil {
		t.Fatal(err)
	}
	mine := map[string]bool{}
	for _, r := range subs {
		if r.GetString("user") == u.Id {
			mine[r.GetString("endpoint")] = true
		}
	}
	// zuerst weicht das Abo mit Fehlern (cap-10), dann das älteste (cap-00)
	if len(mine) != maxSubscriptions || mine["https://push.example/cap-10"] || mine["https://push.example/cap-00"] || !mine["https://push.example/cap-01"] || !mine["https://push.example/cap-11"] {
		t.Fatalf("Abos: %v", mine)
	}
	if len(subs) != maxSubscriptions+1 {
		t.Fatalf("Abo des anderen Kontos (%s) angefasst: %d", other.Id, len(subs))
	}
}

// longErr ahmt den Fehler des HTTP-Clients nach: Er nennt die ganze Adresse des Abos.
func longErr(endpoint string) error {
	return &url.Error{Op: "Post", URL: endpoint, Err: errors.New("dial tcp 172.18.0.3:443: connect: connection refused " + strings.Repeat("x", 600))}
}

func TestTestRouteHidesErrorAndIsLimited(t *testing.T) {
	s, _ := setup(t, time.Now())
	u := newUser(t, nil, "geheim")
	s.Send = func(_ context.Context, tg Target, _ []byte, _ Keys) (int, error) { return 0, longErr(tg.Endpoint) }
	a := newAPI(t, s, u)
	for i := 0; i < 5; i++ {
		rec := a.post("/api/push/test", "")
		body := rec.Body.String()
		if rec.Code != http.StatusBadRequest || strings.Contains(body, "dial") || strings.Contains(body, "172.18") || strings.Contains(body, "geheim") || strings.Contains(body, "push.example") {
			t.Fatalf("%d %s", rec.Code, body)
		}
	}
	if rec := a.post("/api/push/test", ""); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("6. Versuch: %d", rec.Code)
	}
	// vorübergehender Fehler: Das Abo bleibt, auch nach vielen Versuchen
	for i := 0; i < maxFailures+2; i++ {
		_, _ = s.SendToUser(context.Background(), u.Id, Message{Title: "x"})
	}
	if n, _ := testApp.CountRecords("push_subscriptions"); n != 1 {
		t.Fatal("Abo nach Verbindungsfehlern gelöscht")
	}
}

// Eine Ablehnung des Dienstes (403) zählt nur: Sie kann am eigenen Server liegen (VAPID-Schlüssel, Uhr) und der
// Client meldet ein gelöschtes Abo nicht von selbst neu an.
func TestRejectedSubscriptionStays(t *testing.T) {
	s, f := setup(t, time.Now())
	u := newUser(t, nil, "ab", "ok")
	f.status["https://push.example/ab"] = http.StatusForbidden
	for i := 0; i < maxFailures+2; i++ {
		if n, err := s.SendToUser(context.Background(), u.Id, Message{Title: "x"}); n != 1 || err != nil {
			t.Fatalf("%d %v", n, err)
		}
	}
	bad, err := testApp.FindFirstRecordByData("push_subscriptions", "endpoint", "https://push.example/ab")
	if err != nil || bad.GetInt("failures") != maxFailures+2 {
		t.Fatalf("Abo gelöscht oder nicht gezählt: %v", err)
	}
}

// M2 und N10: Ein langer Fehlertext lässt den Job nicht offen, und die Adresse des Abos steht nicht in push_jobs.
func TestJobFinishesOnLongError(t *testing.T) {
	now := time.Date(2026, 12, 23, 10, 0, 0, 0, time.UTC)
	s, _ := setup(t, now)
	u := newUser(t, map[string]any{"rest": true}, "geheimer-pfad")
	var calls atomic.Int32
	s.Send = func(_ context.Context, tg Target, _ []byte, _ Keys) (int, error) {
		calls.Add(1)
		return 0, longErr(tg.Endpoint)
	}
	j, err := s.Schedule(u.Id, "rest", "rest|1", now, Message{Title: "Pause vorbei", URL: "/"})
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 3; i++ {
		if err := s.RunDue(context.Background()); err != nil {
			t.Fatal(err)
		}
	}
	got, err := testApp.FindRecordById("push_jobs", j.Id)
	if err != nil {
		t.Fatal(err)
	}
	if got.GetDateTime("sent").IsZero() || calls.Load() != 1 {
		t.Fatalf("Job offen oder mehrfach gelaufen: sent=%v, Versuche=%d", got.GetDateTime("sent"), calls.Load())
	}
	if e := got.GetString("error"); e != errUnreachable.Error() {
		t.Fatalf("error = %q", e)
	}
	if clip(strings.Repeat("ä", 600), maxJobError) != strings.Repeat("ä", 500) || clip("kurz", maxJobError) != "kurz" {
		t.Fatal("clip")
	}
}

// M3 d: Worker und Sofortlauf verschicken denselben Job nicht doppelt.
func TestRunDueNotConcurrent(t *testing.T) {
	now := time.Date(2026, 12, 23, 10, 0, 0, 0, time.UTC)
	s, _ := setup(t, now)
	u := newUser(t, map[string]any{"rest": true}, "a")
	var calls atomic.Int32
	started, release := make(chan struct{}), make(chan struct{})
	s.Send = func(context.Context, Target, []byte, Keys) (int, error) {
		if calls.Add(1) == 1 {
			close(started)
		}
		<-release
		return http.StatusCreated, nil
	}
	if _, err := s.Schedule(u.Id, "rest", "rest|1", now, Message{Title: "Pause vorbei", URL: "/"}); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	wg.Add(1)
	go func() { defer wg.Done(); _ = s.RunDue(context.Background()) }()
	<-started
	if err := s.RunDue(context.Background()); err != nil {
		t.Fatal(err)
	}
	close(release)
	wg.Wait()
	if calls.Load() != 1 {
		t.Fatalf("%d Zustellungen", calls.Load())
	}
}

func TestScheduleLimits(t *testing.T) {
	now := time.Date(2026, 12, 23, 10, 0, 0, 0, time.UTC)
	s, _ := setup(t, now)
	u := newUser(t, map[string]any{"rest": true})
	a := newAPI(t, s, u)
	body := func(ref string) string {
		return fmt.Sprintf(`{"kind":"rest","ref":%q,"fireAt":%q,"title":"Pause vorbei","body":"","url":"/"}`, ref, now.Add(time.Hour).Format(time.RFC3339))
	}
	if rec := a.post("/api/push/schedule", `{"kind":"rest","pad":"`+strings.Repeat("x", bodyLimit)+`"}`); rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("großer Körper: %d", rec.Code)
	}
	for i := 0; i < 120; i++ {
		if rec := a.post("/api/push/schedule", body("rest|1")); rec.Code != http.StatusOK {
			t.Fatalf("%d: %d %s", i, rec.Code, rec.Body)
		}
	}
	if rec := a.post("/api/push/schedule", body("rest|1")); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("121.: %d", rec.Code)
	}
	if n, _ := s.openJobs(u.Id, ""); n != 1 {
		t.Fatalf("offene Jobs: %d", n)
	}
	// Deckel offener Jobs: eigenes Limit, damit die Minute nicht stört
	s2, _ := setup(t, now)
	u2 := newUser(t, map[string]any{"rest": true})
	for i := 0; i < maxOpenJobs; i++ {
		save(t, "push_jobs", map[string]any{"user": u2.Id, "kind": "rest", "ref": fmt.Sprintf("r|%d", i), "fire_at": now.Add(time.Hour)})
	}
	if rec := newAPI(t, s2, u2).post("/api/push/schedule", body("neu")); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("Deckel: %d", rec.Code)
	}
}

// M3 c: Erledigte Jobs verschwinden nach 30 Tagen, offene und jüngere bleiben.
func TestCleanupFinishedJobs(t *testing.T) {
	now := time.Date(2026, 12, 23, 3, 27, 0, 0, time.UTC)
	s, _ := setup(t, now)
	u := newUser(t, nil)
	old, fresh := now.Add(-31*24*time.Hour), now.Add(-29*24*time.Hour)
	mk := func(ref string, updated time.Time, data map[string]any) {
		data["user"], data["kind"], data["ref"], data["fire_at"] = u.Id, "reminder", ref, updated
		r := save(t, "push_jobs", data)
		if _, err := testApp.DB().NewQuery("UPDATE push_jobs SET updated = {:t} WHERE id = {:id}").Bind(map[string]any{"t": dt(updated), "id": r.Id}).Execute(); err != nil {
			t.Fatal(err)
		}
	}
	mk("alt-gesendet", old, map[string]any{"sent": old})
	mk("alt-storniert", old, map[string]any{"cancelled": true})
	mk("alt-offen", old, map[string]any{})
	mk("neu-gesendet", fresh, map[string]any{"sent": fresh})
	mk("neu-storniert", fresh, map[string]any{"cancelled": true})
	n, err := s.Cleanup(now)
	if err != nil || n != 2 {
		t.Fatalf("gelöscht: %d %v", n, err)
	}
	left, _ := testApp.FindAllRecords("push_jobs")
	got := map[string]bool{}
	for _, r := range left {
		got[r.GetString("ref")] = true
	}
	if len(got) != 3 || !got["alt-offen"] || !got["neu-gesendet"] || !got["neu-storniert"] {
		t.Fatalf("übrig: %v", got)
	}
}

// Ohne Einwilligung A (Konto ab dem Stichtag) nimmt der Server weder ein Abo noch eine geplante Mitteilung an;
// Abbestellen und Absagen bleiben frei, Bestandskonten ebenso (Abgleich Code und Doku, 24. 12. 2026).
func TestSubscribeAndScheduleNeedConsent(t *testing.T) {
	now := time.Date(2026, 12, 24, 10, 0, 0, 0, time.UTC)
	s, _ := setup(t, now)
	given := map[string]bool{}
	s.ConsentOK = func(_ core.App, u *core.Record) (bool, error) { return LegacyAccount(u) || given[u.Id], nil }
	u := newUser(t, nil)
	setCreated(t, u, "2026-12-20 08:00:00.000Z")
	u, _ = testApp.FindRecordById("users", u.Id)
	a := newAPI(t, s, u)
	job := fmt.Sprintf(`{"kind":"rest","ref":"r1","fireAt":%q,"title":"Pause vorbei","body":"","url":"/einheit"}`, now.Add(time.Minute).Format(time.RFC3339))
	for name, rec := range map[string]*httptest.ResponseRecorder{
		"Abo":  a.post("/api/push/subscribe", subBody("https://push.example/neu")),
		"Plan": a.post("/api/push/schedule", job),
	} {
		if rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "consent_required") {
			t.Fatalf("%s ohne A: %d %s", name, rec.Code, rec.Body)
		}
	}
	for _, c := range []string{"push_subscriptions", "push_jobs"} {
		if n, _ := testApp.CountRecords(c); n != 0 {
			t.Fatalf("%s: %d Datensätze trotz Sperre", c, n)
		}
	}
	for _, path := range []string{"/api/push/unsubscribe", "/api/push/cancel"} {
		if rec := a.post(path, `{"endpoint":"https://push.example/neu","kind":"rest","ref":"r1"}`); rec.Code == http.StatusForbidden {
			t.Fatalf("%s ohne A gesperrt: %s", path, rec.Body)
		}
	}
	given[u.Id] = true
	if rec := a.post("/api/push/subscribe", subBody("https://push.example/neu")); rec.Code != http.StatusOK {
		t.Fatalf("Abo mit A: %d %s", rec.Code, rec.Body)
	}
	if rec := a.post("/api/push/schedule", job); rec.Code != http.StatusOK {
		t.Fatalf("Plan mit A: %d %s", rec.Code, rec.Body)
	}
	old := newUser(t, nil) // Bestandskonto
	if rec := newAPI(t, s, old).post("/api/push/subscribe", subBody("https://push.example/alt")); rec.Code != http.StatusOK {
		t.Fatalf("Bestandskonto: %d %s", rec.Code, rec.Body)
	}
}
