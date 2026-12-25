package passkey

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestAppIDs(t *testing.T) {
	if got := AppIDs(" ABCDE12345 "); len(got) != 1 || got[0] != "ABCDE12345.at.schuetters.trainingslog" {
		t.Fatalf("AppIDs = %v", got)
	}
	for _, bad := range []string{"", "abcde12345", "ABCDE1234", "ABCDE12345X", "ABCDE-2345", `ABCDE12345","x`} {
		if got := AppIDs(bad); got != nil {
			t.Fatalf("AppIDs(%q) = %v, erwartet nil", bad, got)
		}
	}
}

func TestAssocRoute(t *testing.T) {
	e := setup(t)
	get := func() *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, AssocPath, nil)
		req.Host = testHost
		rec := httptest.NewRecorder()
		e.mux.ServeHTTP(rec, req)
		return rec
	}

	t.Setenv(teamEnv, "")
	if rec := get(); rec.Code != http.StatusNotFound {
		t.Fatalf("ohne Team-ID: %d, erwartet 404", rec.Code)
	}

	t.Setenv(teamEnv, "ABCDE12345")
	rec := get()
	if rec.Code != http.StatusOK {
		t.Fatalf("mit Team-ID: %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Fatalf("Content-Type = %q", ct)
	}
	var body struct {
		Webcredentials struct {
			Apps []string `json:"apps"`
		} `json:"webcredentials"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Webcredentials.Apps) != 1 || body.Webcredentials.Apps[0] != "ABCDE12345.at.schuetters.trainingslog" {
		t.Fatalf("apps = %v", body.Webcredentials.Apps)
	}
}
