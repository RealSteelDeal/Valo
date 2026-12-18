package push

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Aktivitäten außerhalb des Studios (1797177600_activities.js) über die echte REST-API: nur der Besitzer liest,
// legt an, ändert und löscht; `user` nicht umschreibbar; client_id je Konto eindeutig; Konto löschen löscht sie mit.
func TestActivitiesRules(t *testing.T) {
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
		var rd *strings.Reader
		if body != nil {
			b, _ := json.Marshal(body)
			rd = strings.NewReader(string(b))
		} else {
			rd = strings.NewReader("")
		}
		req := httptest.NewRequest(method, path, rd)
		req.Header.Set("Content-Type", "application/json")
		if tok != "" {
			req.Header.Set("Authorization", tok)
		}
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		out := map[string]any{}
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return rec.Code, out
	}
	const base = "/api/collections/activities/records"
	body := func(u *core.Record, clientID string) map[string]any {
		return map[string]any{"user": u.Id, "client_id": clientID, "started": "2026-12-03 16:30:00.000Z", "duration_min": 45, "type": "rad", "intensity": "mittel", "km": 14.5, "note": "Donauinsel"}
	}

	if code, _ := call(http.MethodPost, base, "", body(me, "a1")); code < 400 {
		t.Fatalf("anonym anlegen: %d, erwartet 4xx", code)
	}
	if code, _ := call(http.MethodPost, base, token(other), body(me, "a1")); code < 400 {
		t.Fatalf("für ein fremdes Konto anlegen: %d, erwartet 4xx", code)
	}
	code, rec := call(http.MethodPost, base, token(me), body(me, "20261203163000-ab12"))
	if code != http.StatusOK {
		t.Fatalf("Besitzer anlegen: %d %v", code, rec)
	}
	id, _ := rec["id"].(string)
	if code, _ := call(http.MethodPost, base, token(me), body(me, "20261203163000-ab12")); code != http.StatusBadRequest {
		t.Fatalf("gleiche client_id zweimal: %d, erwartet 400", code)
	}
	if code, _ := call(http.MethodPost, base, token(other), body(other, "20261203163000-ab12")); code != http.StatusOK {
		t.Fatalf("gleiche client_id bei einem anderen Konto: %d, erwartet 200", code)
	}
	if code, _ := call(http.MethodPost, base, token(me), body(me, "")); code != http.StatusOK {
		t.Fatalf("ohne client_id (nicht eindeutig): %d", code)
	}
	if code, _ := call(http.MethodPost, base, token(me), body(me, "")); code != http.StatusOK {
		t.Fatalf("zweimal ohne client_id: %d", code)
	}
	for name, change := range map[string]map[string]any{
		"Dauer 0":           {"duration_min": 0},
		"Dauer 601":         {"duration_min": 601},
		"Dauer mit Komma":   {"duration_min": 30.5},
		"unbekannte Art":    {"type": "klettern"},
		"unbekannte Stufe":  {"intensity": "maximal"},
		"Strecke über 500":  {"km": 501},
		"Notiz über 500":    {"note": strings.Repeat("x", 501)},
		"ohne Start":        {"started": ""},
		"client_id über 60": {"client_id": strings.Repeat("1", 61)},
	} {
		b := body(me, "")
		for k, v := range change {
			b[k] = v
		}
		if code, _ := call(http.MethodPost, base, token(me), b); code != http.StatusBadRequest {
			t.Errorf("%s: %d, erwartet 400", name, code)
		}
	}

	if code, out := call(http.MethodGet, base, token(other), nil); code != http.StatusOK || out["totalItems"].(float64) != 1 {
		t.Fatalf("fremdes Konto sieht nur die eigene: %d %v", code, out["totalItems"])
	}
	if code, out := call(http.MethodGet, base, token(me), nil); code != http.StatusOK || out["totalItems"].(float64) != 3 {
		t.Fatalf("Besitzer sieht seine drei: %d %v", code, out["totalItems"])
	}
	if code, out := call(http.MethodGet, base, "", nil); code == http.StatusOK && out["totalItems"].(float64) != 0 {
		t.Fatalf("anonym sieht %v Aktivitäten", out["totalItems"])
	}
	if code, _ := call(http.MethodGet, base+"/"+id, token(other), nil); code != http.StatusNotFound {
		t.Fatalf("fremdes Konto liest einzeln: %d, erwartet 404", code)
	}
	if code, _ := call(http.MethodPatch, base+"/"+id, token(other), map[string]any{"duration_min": 50}); code != http.StatusNotFound {
		t.Fatalf("fremdes Konto ändert: %d, erwartet 404", code)
	}
	if code, _ := call(http.MethodPatch, base+"/"+id, token(me), map[string]any{"user": other.Id}); code < 400 {
		t.Fatalf("Aktivität einem anderen Konto geben: %d, erwartet 4xx", code)
	}
	if code, out := call(http.MethodPatch, base+"/"+id, token(me), map[string]any{"duration_min": 50, "intensity": "anstrengend", "user": me.Id}); code != http.StatusOK || out["duration_min"].(float64) != 50 {
		t.Fatalf("Besitzer ändert: %d %v", code, out)
	}
	if code, _ := call(http.MethodDelete, base+"/"+id, token(other), nil); code != http.StatusNotFound {
		t.Fatalf("fremdes Konto löscht: %d, erwartet 404", code)
	}
	if code, _ := call(http.MethodDelete, base+"/"+id, token(me), nil); code != http.StatusNoContent {
		t.Fatalf("Besitzer löscht: %d", code)
	}

	// Konto löschen löscht seine Aktivitäten mit (cascadeDelete).
	if err := testApp.Delete(me); err != nil {
		t.Fatal(err)
	}
	left, err := testApp.FindRecordsByFilter("activities", "user = {:u}", "", 0, 0, map[string]any{"u": me.Id})
	if err != nil || len(left) != 0 {
		t.Fatalf("Aktivitäten nach dem Löschen des Kontos: %d %v", len(left), err)
	}
}

// Notizen zu Aktivitäten sind Freitext und gehören nie in Mitteilungen: Push liest weder Notizen noch (bis P4-2)
// die Collection `activities`.
func TestPushIgnoresActivityNotes(t *testing.T) {
	for _, f := range []string{"scheduled.go", "jobs.go", "push.go", "routes.go", "settings.go", "slots.go"} {
		src, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(src), `"note"`) {
			t.Errorf("%s enthält \"note\"", f)
		}
		// Aktivitäten liest der Wochenrückblick (P4-2) nur mit Art, Stufe und Dauer, die Erinnerung (Termin erledigt,
		// 18. 12. 2026) nur mit Art, Stufe und Start.
		n := strings.Count(string(src), `"activities"`)
		if f == "slots.go" && (n != 1 || !strings.Contains(string(src), `Select("type", "intensity", "started", "duration_min").From("activities")`)) {
			t.Errorf("slots.go darf activities nur mit type, intensity und started lesen")
		}
		if f != "scheduled.go" && f != "slots.go" && n > 0 {
			t.Errorf("%s liest activities", f)
		}
		if f == "scheduled.go" && (n != 1 || !strings.Contains(string(src), `Select("type", "intensity", "duration_min").From("activities")`)) {
			t.Errorf("scheduled.go darf activities nur mit type, intensity und duration_min lesen")
		}
	}
}
