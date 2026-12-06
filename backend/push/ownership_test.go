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

// Korrektur A1 (1797782400_sessions_user_fixed.js): `user` einer Einheit lässt sich über die echte REST-API nicht auf
// ein fremdes Konto umschreiben; die eigene ID bzw. ein Update ohne `user` gehen weiter (alte Clients).
func TestSessionUserFixed(t *testing.T) {
	setup(t, time.Now())
	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	me := newUser(t, nil)
	other := newUser(t, nil)
	token := func(u *core.Record) string {
		t.Helper()
		tok, err := u.NewAuthToken()
		if err != nil {
			t.Fatal(err)
		}
		return tok
	}
	call := func(method, path, tok string, body any) (int, map[string]any) {
		t.Helper()
		b, _ := json.Marshal(body)
		req := httptest.NewRequest(method, path, strings.NewReader(string(b)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", tok)
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		out := map[string]any{}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return rec.Code, out
	}
	const base = "/api/collections/sessions/records"
	code, rec := call(http.MethodPost, base, token(me), map[string]any{"user": me.Id, "kind": "kraft", "started": "2026-12-03 16:30:00.000Z", "client_id": "a1"})
	if code != http.StatusOK {
		t.Fatalf("anlegen: %d %v", code, rec)
	}
	id, _ := rec["id"].(string)
	if code, _ := call(http.MethodPatch, base+"/"+id, token(me), map[string]any{"user": other.Id}); code < 400 {
		t.Fatalf("auf ein fremdes Konto umschreiben: %d, erwartet 4xx", code)
	}
	s, err := testApp.FindRecordById("sessions", id)
	if err != nil || s.GetString("user") != me.Id {
		t.Fatalf("Besitzer nach dem Versuch: %v %v", s, err)
	}
	if code, rec := call(http.MethodPatch, base+"/"+id, token(me), map[string]any{"user": me.Id, "note": "x"}); code != http.StatusOK {
		t.Fatalf("eigene ID: %d %v", code, rec)
	}
	if code, rec := call(http.MethodPatch, base+"/"+id, token(me), map[string]any{"shoulder": 2}); code != http.StatusOK {
		t.Fatalf("ohne user: %d %v", code, rec)
	}
	if code, _ := call(http.MethodPatch, base+"/"+id, token(other), map[string]any{"note": "y"}); code < 400 {
		t.Fatalf("fremdes Konto ändert: %d, erwartet 4xx", code)
	}
}

// Jede Collection mit Besitzer-Feld `user` und einer Update-Regel sperrt das Umschreiben (CLAUDE.md: „`user` nicht
// umschreibbar“); Kind-Datensätze wechseln nur in eine eigene Einheit.
func TestUserNotRewritable(t *testing.T) {
	cols, err := testApp.FindAllCollections()
	if err != nil {
		t.Fatal(err)
	}
	for _, c := range cols {
		if c.UpdateRule == nil {
			continue
		}
		rule := *c.UpdateRule
		if f := c.Fields.GetByName("user"); f != nil && f.Type() == core.FieldTypeRelation {
			if !strings.Contains(rule, "@request.body.user:isset = false || @request.body.user = @request.auth.id") {
				t.Errorf("%s: user umschreibbar (updateRule %q)", c.Name, rule)
			}
		}
		if f := c.Fields.GetByName("session"); f != nil && f.Type() == core.FieldTypeRelation {
			if !strings.Contains(rule, "@request.body.session:isset = false || @request.body.session.user = @request.auth.id") {
				t.Errorf("%s: session wechselbar (updateRule %q)", c.Name, rule)
			}
		}
	}
}
