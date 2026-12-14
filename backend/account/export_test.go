package account

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Die Feldliste des Exports ist vollständig: Jede Collection mit Kontobezug ist eingeordnet, jedes Feld steht
// entweder im Export oder mit Grund unter „ausgelassen“, und keine Liste nennt ein Feld, das es nicht gibt.
// Ein neues Feld (z. B. enc_* aus der Verschlüsselung) lässt diesen Test scheitern, bis es eingeordnet ist.
func TestExportAllowlistMatchesSchema(t *testing.T) {
	all, err := testApp.FindAllCollections()
	if err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	for _, c := range all {
		if c.System {
			continue
		}
		seen[c.Name] = true
		fields, inExport := exportFields[c.Name]
		if _, skipped := exportSkipped[c.Name]; skipped {
			if inExport {
				t.Errorf("%s steht im Export und unter exportSkipped", c.Name)
			}
			continue
		}
		if !inExport {
			t.Errorf("Collection %s ist im Export nicht eingeordnet (exportFields oder exportSkipped)", c.Name)
			continue
		}
		listed := map[string]bool{}
		for _, f := range fields {
			if listed[f] {
				t.Errorf("%s.%s doppelt im Export", c.Name, f)
			}
			listed[f] = true
			if c.Fields.GetByName(f) == nil {
				t.Errorf("%s.%s steht im Export, fehlt aber im Schema", c.Name, f)
			}
		}
		for f, why := range exportOmitted[c.Name] {
			if listed[f] {
				t.Errorf("%s.%s im Export und ausgelassen", c.Name, f)
			}
			if c.Fields.GetByName(f) == nil {
				t.Errorf("%s.%s ausgelassen, fehlt aber im Schema", c.Name, f)
			}
			if strings.TrimSpace(why) == "" {
				t.Errorf("%s.%s ohne Grund ausgelassen", c.Name, f)
			}
		}
		for _, f := range c.Fields {
			if !listed[f.GetName()] && exportOmitted[c.Name][f.GetName()] == "" {
				t.Errorf("neues Feld %s.%s ist im Export nicht eingeordnet (exportFields oder exportOmitted)", c.Name, f.GetName())
			}
		}
	}
	for name := range exportFields {
		if !seen[name] {
			t.Errorf("exportFields nennt %s, die Collection gibt es nicht", name)
		}
	}
	for name := range exportSkipped {
		if !seen[name] {
			t.Errorf("exportSkipped nennt %s, die Collection gibt es nicht", name)
		}
	}
	// Zugangsdaten nie im Export.
	for c, f := range map[string]string{"users": "password", "users ": "tokenKey", "hr_keys": "hash", "invites": "code_hash",
		"push_subscriptions": "p256dh", "push_subscriptions ": "auth"} {
		for _, x := range exportFields[strings.TrimSpace(c)] {
			if x == f {
				t.Errorf("%s.%s ist Zugangsdaten und darf nicht in den Export", c, f)
			}
		}
	}
}

type exportDoc struct {
	Format            string           `json:"format"`
	V                 int              `json:"v"`
	ExportedAt        string           `json:"exported_at"`
	Policy            int              `json:"policy"`
	Account           map[string]any   `json:"account"`
	Inviter           map[string]any   `json:"inviter"`
	HrKey             map[string]any   `json:"hr_key"`
	ConsentLog        []map[string]any `json:"consent_log"`
	Templates         []map[string]any `json:"templates"`
	Exercises         []map[string]any `json:"exercises"`
	Activities        []map[string]any `json:"activities"`
	BodyPhotos        []map[string]any `json:"body_photos"`
	HrImports         []map[string]any `json:"hr_imports"`
	PushSubscriptions []map[string]any `json:"push_subscriptions"`
	PushJobs          []map[string]any `json:"push_jobs"`
	Invites           []map[string]any `json:"invites"`
	Reports           []map[string]any `json:"reports"`
	Passkeys          []map[string]any `json:"passkeys"`
	LiveSessions      []map[string]any `json:"live_sessions"`
	Sessions          []map[string]any `json:"sessions"`
}

func sorted(list []string) []string {
	out := append([]string(nil), list...)
	sort.Strings(out)
	return out
}

func keysOf(m map[string]any) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func TestExportContent(t *testing.T) {
	e := setup(t)
	inviter := newUser(t)
	u := newUser(t)
	f := fillAccount(t, u, inviter)
	other := newUser(t)
	g := fillAccount(t, other, nil)

	req := e.do("GET", "/api/account/export", "", u)
	if req.code != http.StatusOK {
		t.Fatalf("Export: %d %s", req.code, req.body)
	}
	var doc exportDoc
	if err := json.Unmarshal([]byte(req.body), &doc); err != nil {
		t.Fatalf("kein gültiges JSON: %v", err)
	}
	if doc.Format != ExportFormat || doc.V != 1 || doc.Policy != PolicyVersion || doc.ExportedAt != "2026-12-05T10:00:00Z" {
		t.Fatalf("Kopf: %+v", doc)
	}
	// Konto: genau die Felder der Liste, Inhalte im Klartext (Bestandsfelder ohne Verschlüsselung).
	want := append([]string(nil), exportFields["users"]...)
	sort.Strings(want)
	if got := keysOf(doc.Account); strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("Kontofelder %v, erwartet %v", got, want)
	}
	if doc.Account["email"] != u.Email() || doc.Account["name"] != "Testkonto" {
		t.Fatalf("Konto: %v", doc.Account)
	}
	if notes, _ := doc.Account["ex_notes"].(map[string]any); notes["bp"] != "Sitz 4" {
		t.Fatalf("ex_notes: %v", doc.Account["ex_notes"])
	}
	if log, _ := doc.Account["body_log"].([]any); len(log) != 1 {
		t.Fatalf("body_log: %v", doc.Account["body_log"])
	}
	if more, _ := doc.Account["body_more"].(map[string]any); more == nil {
		t.Fatalf("body_more: %v", doc.Account["body_more"])
	} else if goal, _ := more["goal"].(map[string]any); goal["start"] != 82.4 {
		t.Fatalf("body_more.goal: %v", more["goal"])
	} else if defs, _ := more["defs"].([]any); len(defs) != 1 {
		t.Fatalf("body_more.defs (eigene Messwerte, P4-3): %v", more["defs"])
	} else if log, _ := more["log"].([]any); len(log) != 1 {
		t.Fatalf("body_more.log (eigene Messwerte, P4-3): %v", more["log"])
	}
	// Erfolge (EF-1): Pausen der Serie gehören zu den Trainings und stehen im Klartext im Export
	if prog, _ := doc.Account["progress"].(map[string]any); prog == nil {
		t.Fatalf("progress: %v", doc.Account["progress"])
	} else if pauses, _ := prog["pauses"].([]any); len(pauses) != 1 {
		t.Fatalf("progress.pauses: %v", prog["pauses"])
	}
	// Je Kategorie die eigenen Datensätze, nichts vom anderen Konto.
	for name, n := range map[string]int{"consent_log": len(doc.ConsentLog), "templates": len(doc.Templates),
		"exercises": len(doc.Exercises), "activities": len(doc.Activities), "body_photos": len(doc.BodyPhotos), "hr_imports": len(doc.HrImports),
		"push_subscriptions": len(doc.PushSubscriptions), "push_jobs": len(doc.PushJobs), "invites": len(doc.Invites),
		"reports": len(doc.Reports), "passkeys": len(doc.Passkeys), "live_sessions": len(doc.LiveSessions), "sessions": len(doc.Sessions)} {
		if n != 1 {
			t.Errorf("%s: %d Einträge, erwartet 1", name, n)
		}
	}
	if doc.Inviter["quota"] != float64(5) || doc.Inviter["can_reset"] != true {
		t.Errorf("inviter: %v", doc.Inviter)
	}
	if len(doc.HrKey) == 0 || doc.HrKey["key_id"] == "" || doc.HrKey["hash"] != nil {
		t.Errorf("hr_key: %v", doc.HrKey)
	}
	if doc.Templates[0]["id"] != f.template.Id || doc.Exercises[0]["id"] != f.exercise.Id {
		t.Errorf("nur eigene Routinen und Übungen: %v %v", doc.Templates, doc.Exercises)
	}
	if s := doc.PushSubscriptions[0]; s["endpoint_host"] != "push.example.com" || s["endpoint"] != nil || s["ua"] != "Test" {
		t.Errorf("Push-Abo: %v", s)
	}
	if inv := doc.Invites[0]; inv["id"] != f.ownInvite.Id || inv["kind"] != "invite" || inv["code_hash"] != nil || inv["used_by"] != nil {
		t.Errorf("Einladung: %v", inv)
	}
	// Fortschrittsfotos nur mit Metadaten (koerper-p4.md 3.4.2, F9): ohne Dateinamen, Schlüssel und Upload-Kennung.
	wantPhoto := append([]string{"encrypted"}, exportFields["body_photos"]...)
	sort.Strings(wantPhoto)
	if p := doc.BodyPhotos[0]; strings.Join(keysOf(p), ",") != strings.Join(wantPhoto, ",") || p["encrypted"] != false ||
		p["date"] != "2026-12-01" || p["pose"] != "vorne" || p["width"] != float64(8) {
		t.Errorf("Foto: %v", p)
	}
	// Meldungen (Melden, Fassung 11): Text und technische Angaben, vom Bild nur, dass es eines gibt.
	wantReport := append([]string{"has_image"}, exportFields["reports"]...)
	sort.Strings(wantReport)
	if r := doc.Reports[0]; strings.Join(keysOf(r), ",") != strings.Join(wantReport, ",") || r["has_image"] != true ||
		r["kind"] != "bug" || r["text"] != "Knopf reagiert nicht" {
		t.Errorf("Meldung: %v", r)
	} else if ctx, _ := r["context"].(map[string]any); ctx["tech"] == nil {
		t.Errorf("Meldung, context: %v", r["context"])
	}
	// Laufende Einheit (geräteübergreifend, Fassung 14): Stand und beendete Kennungen, ohne die Abgleich-Kennung.
	if l := doc.LiveSessions[0]; strings.Join(keysOf(l), ",") != strings.Join(sorted(exportFields["live_sessions"]), ",") ||
		l["sid"] != "20261201160000-abcd" || l["wid"] != nil {
		t.Errorf("Laufende Einheit: %v", l)
	}
	if c := doc.ConsentLog[0]; c["kind"] != "a" || c["given"] != true || c["text"] != "a1" || c["source"] != "register" {
		t.Errorf("Einwilligung: %v", c)
	}
	s := doc.Sessions[0]
	if s["id"] != f.session.Id || s["note"] != "gut" || s["shoulder"] != float64(2) || s["user"] != nil {
		t.Fatalf("Einheit: %v", s)
	}
	sets, _ := s["set_logs"].([]any)
	cardio, _ := s["cardio_logs"].([]any)
	if len(sets) != 2 || len(cardio) != 1 {
		t.Fatalf("Sätze %d, Cardio %d", len(sets), len(cardio))
	}
	keys := map[any]bool{}
	for _, x := range sets {
		m := x.(map[string]any)
		keys[m["exercise_key"]] = true
		if m["session"] != nil {
			t.Errorf("Satz mit session: %v", m)
		}
	}
	if !keys["bp"] || !keys[f.exercise.GetString("key")] {
		t.Errorf("Übungsschlüssel an den Sätzen: %v", keys)
	}
	// Keine Zugangsdaten, keine fremden Daten im ganzen Dokument.
	for _, secret := range f.secrets {
		if secret != "" && strings.Contains(req.body, secret) {
			t.Errorf("Zugangsdaten im Export: %q", secret)
		}
	}
	for _, x := range []string{other.Id, other.Email(), g.session.Id, g.exercise.Id, inviter.Id, inviter.Email(), `"password"`, `"tokenKey"`} {
		if strings.Contains(req.body, x) {
			t.Errorf("fremde bzw. geheime Angabe im Export: %q", x)
		}
	}
}

func TestExportHeadersCountAndLimit(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	fillAccount(t, u, nil)
	if r := e.do("GET", "/api/account/export", "", nil); r.code != http.StatusUnauthorized {
		t.Fatalf("ohne Anmeldung: %d", r.code)
	}
	if r := e.do("GET", "/api/account/export?count=1", "", nil); r.code != http.StatusUnauthorized {
		t.Fatalf("Zählen ohne Anmeldung: %d", r.code)
	}
	if r := e.do("GET", "/api/account/export?count=1", "", u); r.code != http.StatusOK || r.body != `{"sessions":1}` {
		t.Fatalf("Zählen: %d %s", r.code, r.body)
	}

	// Kopfzeilen direkt am Rekorder prüfen.
	rec := e.raw("GET", "/api/account/export", u)
	if rec.Code != http.StatusOK {
		t.Fatalf("Export: %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Errorf("Content-Type %q", ct)
	}
	if cd := rec.Header().Get("Content-Disposition"); cd != `attachment; filename="valo-export-2026-12-05.json"` {
		t.Errorf("Content-Disposition %q", cd)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("Cache-Control %q", cc)
	}
	for i := 0; i < exportLimit-1; i++ {
		if r := e.do("GET", "/api/account/export", "", u); r.code != http.StatusOK {
			t.Fatalf("Export %d: %d", i+2, r.code)
		}
	}
	if r := e.do("GET", "/api/account/export", "", u); r.code != http.StatusTooManyRequests {
		t.Fatalf("vierter Export in der Stunde: %d", r.code)
	}
	// Das Zählen hat ein eigenes Limit; nach einer Stunde geht der Export wieder.
	if r := e.do("GET", "/api/account/export?count=1", "", u); r.code != http.StatusOK {
		t.Fatalf("Zählen trotz Export-Limit gesperrt: %d", r.code)
	}
	e.s.Now = func() time.Time { return now.Add(time.Hour) }
	if r := e.do("GET", "/api/account/export", "", u); r.code != http.StatusOK {
		t.Fatalf("nach einer Stunde: %d", r.code)
	}
}

// Ein Konto ohne Daten bekommt leere Listen statt null (der Client muss nichts unterscheiden).
func TestExportEmptyAccount(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	r := e.do("GET", "/api/account/export", "", u)
	var m map[string]any
	if err := json.Unmarshal([]byte(r.body), &m); err != nil {
		t.Fatal(err)
	}
	for _, k := range []string{"consent_log", "templates", "exercises", "activities", "hr_imports", "push_subscriptions", "push_jobs", "invites", "sessions"} {
		if l, ok := m[k].([]any); !ok || len(l) != 0 {
			t.Errorf("%s: %v, erwartet []", k, m[k])
		}
	}
	if m["inviter"] != nil || m["hr_key"] != nil {
		t.Errorf("inviter/hr_key ohne Eintrag: %v %v", m["inviter"], m["hr_key"])
	}
}

// Messung (Konzept 10, unbelegt Nr. 9): Export eines großen Kontos als Strom, über mehrere Seiten.
func TestExportLargeAccount(t *testing.T) {
	if testing.Short() {
		t.Skip("Messung")
	}
	e := setup(t)
	u := newUser(t)
	sessions, sets := 450, 20
	fillLarge(t, u, sessions, sets)
	start := time.Now()
	r := e.do("GET", "/api/account/export", "", u)
	took := time.Since(start)
	var doc exportDoc
	if err := json.Unmarshal([]byte(r.body), &doc); err != nil || len(doc.Sessions) != sessions {
		t.Fatalf("Export: %v, %d Einheiten", err, len(doc.Sessions))
	}
	n := 0
	prev := ""
	for _, s := range doc.Sessions {
		n += len(s["set_logs"].([]any))
		if st := s["started"].(string); st < prev {
			t.Fatal("Einheiten nicht nach Start sortiert")
		} else {
			prev = st
		}
	}
	if n != sessions*sets {
		t.Fatalf("%d Sätze, erwartet %d", n, sessions*sets)
	}
	t.Logf("Export: %d Einheiten, %d Sätze, %d KB in %v", sessions, n, len(r.body)/1024, took)
}

func (e *env) raw(method, path string, auth *core.Record) *httptest.ResponseRecorder {
	e.t.Helper()
	req := httptest.NewRequest(method, path, nil)
	if auth != nil {
		tok, err := auth.NewAuthToken()
		if err != nil {
			e.t.Fatal(err)
		}
		req.Header.Set("Authorization", tok)
	}
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	return rec
}

// Konto mit Ende-zu-Ende-Verschlüsselung (F-E2): Der Server exportiert Schlüsseldaten und verschlüsselte Felder
// unverändert (er kann sie nicht lesen); das Entschlüsseln übernimmt der Client (freunde.md 3.8, ab F-E4).
func TestExportVault(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	blob := map[string]any{"v": 1, "kid": "0123456789abcdef", "iv": "AAAAAAAAAAAAAAAA", "ct": "AAAAAAAAAAAAAAAAAAAAAAAA"}
	u.Set("e2e_on", true)
	u.Set("crypt", map[string]any{"v": 1, "kid": "0123456789abcdef", "alg": "A256GCM"})
	u.Set("enc_coach", blob)
	u.Set("enc_body_more", blob)
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	req := e.do("GET", "/api/account/export", "", u)
	if req.code != http.StatusOK {
		t.Fatalf("Export: %d %s", req.code, req.body)
	}
	var doc exportDoc
	if err := json.Unmarshal([]byte(req.body), &doc); err != nil {
		t.Fatal(err)
	}
	a := doc.Account
	if a["e2e_on"] != true || a["crypt"].(map[string]any)["kid"] != "0123456789abcdef" {
		t.Fatalf("Schlüsseldaten: %v %v", a["e2e_on"], a["crypt"])
	}
	for _, f := range []string{"enc_coach", "enc_body_more"} {
		if m, _ := a[f].(map[string]any); m["ct"] != blob["ct"] {
			t.Errorf("%s: %v", f, a[f])
		}
	}
	if a["coach"] != nil || a["enc_profile"] != nil {
		t.Errorf("leere Felder: coach %v, enc_profile %v", a["coach"], a["enc_profile"])
	}
}
