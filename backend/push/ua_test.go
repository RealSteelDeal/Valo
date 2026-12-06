package push

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Korrektur A38: das Abo speichert keinen User-Agent, auch wenn ein älterer Client ihn noch schickt; ein schon
// gespeicherter Wert wird beim nächsten Abo geleert.
func TestSubscribeStoresNoUA(t *testing.T) {
	s, _ := setup(t, time.Now())
	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	s.routes(&core.ServeEvent{App: testApp, Router: r})
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	u := newUser(t, nil)
	old := save(t, "push_subscriptions", map[string]any{"user": u.Id, "endpoint": "https://push.example/alt", "p256dh": "p", "auth": "a", "origin": "https://training.example", "ua": "Mozilla/5.0 (iPhone)"})
	tok, err := u.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	for _, ep := range []string{"https://push.example/neu", old.GetString("endpoint")} {
		b, _ := json.Marshal(map[string]any{"endpoint": ep, "keys": map[string]string{"p256dh": "p", "auth": "a"}, "origin": "https://training.example", "ua": "Mozilla/5.0 (iPhone)"})
		req := httptest.NewRequest(http.MethodPost, "/api/push/subscribe", strings.NewReader(string(b)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", tok)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s: %d %s", ep, rec.Code, rec.Body.String())
		}
		got, err := testApp.FindFirstRecordByData("push_subscriptions", "endpoint", ep)
		if err != nil {
			t.Fatal(err)
		}
		if ua := got.GetString("ua"); ua != "" {
			t.Fatalf("%s: ua = %q, erwartet leer", ep, ua)
		}
	}
}
