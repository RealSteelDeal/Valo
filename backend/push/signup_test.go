package push

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Keine Selbstregistrierung (1796918800_users_no_signup.js): Konten legt nur der Superuser an.
func TestUsersNoSignup(t *testing.T) {
	setup(t, time.Now())
	c, err := testApp.FindCollectionByNameOrId("users")
	if err != nil {
		t.Fatal(err)
	}
	if c.CreateRule != nil {
		t.Fatalf("users.createRule = %q, erwartet null (nur Superuser)", *c.CreateRule)
	}

	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	n := 0
	create := func(token string) (int, string) {
		t.Helper()
		n++
		email := "signup" + strings.Repeat("x", n) + "@example.com"
		body := `{"email":"` + email + `","password":"geheim-12345","passwordConfirm":"geheim-12345"}`
		req := httptest.NewRequest(http.MethodPost, "/api/collections/users/records", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.Header.Set("Authorization", token)
		}
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		return rec.Code, email
	}
	exists := func(email string) bool {
		_, err := testApp.FindAuthRecordByEmail("users", email)
		return err == nil
	}

	if code, email := create(""); code != http.StatusForbidden || exists(email) {
		t.Fatalf("anonym: Status %d (erwartet 403), angelegt %v", code, exists(email))
	}

	me := newUser(t, nil)
	tok, err := me.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	if code, email := create(tok); code != http.StatusForbidden || exists(email) {
		t.Fatalf("angemeldetes Konto: Status %d (erwartet 403), angelegt %v", code, exists(email))
	}

	su := core.NewRecord(mustCollection(t, core.CollectionNameSuperusers))
	su.SetEmail("admin-signup@example.com")
	su.SetPassword("geheim-12345")
	if err := testApp.Save(su); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { testApp.Delete(su) })
	suTok, err := su.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	code, email := create(suTok)
	if code != http.StatusOK || !exists(email) {
		t.Fatalf("Superuser: Status %d (erwartet 200), angelegt %v", code, exists(email))
	}
	if u, err := testApp.FindAuthRecordByEmail("users", email); err == nil {
		testApp.Delete(u)
	}
}

func mustCollection(t *testing.T, name string) *core.Collection {
	t.Helper()
	c, err := testApp.FindCollectionByNameOrId(name)
	if err != nil {
		t.Fatal(err)
	}
	return c
}
