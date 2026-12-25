package report

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
	"github.com/pocketbase/pocketbase/tools/types"

	"valo/account"
	"valo/photos"
)

var testApp core.App

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pbreport")
	if err != nil {
		panic(err)
	}
	app := pocketbase.NewWithConfig(pocketbase.Config{DefaultDataDir: dir})
	jsvm.MustRegister(app, jsvm.Config{MigrationsDir: "../pb_migrations"})
	if err := app.Bootstrap(); err != nil {
		panic(err)
	}
	if err := app.RunAllMigrations(); err != nil {
		panic(err)
	}
	account.RegisterHooks(app)
	testApp = app
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

var now = time.Date(2026, 12, 9, 18, 0, 0, 0, time.UTC)

type env struct {
	t   *testing.T
	s   *Service
	mux http.Handler
}

func setup(t *testing.T) *env {
	t.Helper()
	if _, err := testApp.DB().NewQuery("DELETE FROM reports").Execute(); err != nil {
		t.Fatal(err)
	}
	s := New(testApp, account.ConsentOK)
	s.Now = func() time.Time { return now }
	r, err := apis.NewRouter(testApp)
	if err != nil {
		t.Fatal(err)
	}
	s.Bind(r)
	account.New(testApp, account.Config{}).Bind(r)
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	return &env{t, s, mux}
}

var userN int

// newUser: Bestandskonto (vor dem Stichtag) bzw. neues Konto, dieses mit oder ohne Einwilligung A.
func newUser(t *testing.T, legacy, consent bool) *core.Record {
	t.Helper()
	userN++
	c, _ := testApp.FindCollectionByNameOrId("users")
	u := core.NewRecord(c)
	u.SetEmail(fmt.Sprintf("melden%d@example.com", userN))
	u.SetPassword("geheim-12345")
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	at := "2026-12-05 08:00:00.000Z"
	if legacy {
		at = "2026-11-01 08:00:00.000Z"
	}
	dt, _ := types.ParseDateTime(at)
	u.SetRaw("created", dt)
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	if consent {
		if err := account.AppendConsent(testApp, u.Id, "a", true, "a1", account.PolicyVersion, "onboarding", time.Now()); err != nil {
			t.Fatal(err)
		}
	}
	return u
}

func superuser(t *testing.T) *core.Record {
	t.Helper()
	c, _ := testApp.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	userN++
	su := core.NewRecord(c)
	su.SetEmail(fmt.Sprintf("admin%d@example.com", userN))
	su.SetPassword("geheim-12345")
	if err := testApp.Save(su); err != nil {
		t.Fatal(err)
	}
	return su
}

func jpegOf(w, h int) []byte {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y += 4 {
		for x := 0; x < w; x += 4 {
			img.Set(x, y, color.RGBA{uint8(x), uint8(y), 120, 255})
		}
	}
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, img, &jpeg.Options{Quality: 85}); err != nil {
		panic(err)
	}
	return buf.Bytes()
}

// withExif setzt ein APP1-Segment mit Exif-Kennung hinter den Dateikopf.
func withExif(b []byte) []byte {
	payload := append([]byte("Exif\x00\x00"), []byte("II*\x00\x08\x00\x00\x00")...)
	seg := append([]byte{0xFF, 0xE1, byte((len(payload) + 2) >> 8), byte(len(payload) + 2)}, payload...)
	return append(append(append([]byte{}, b[:2]...), seg...), b[2:]...)
}

type upload struct {
	name string
	data []byte
}

type resp struct {
	code int
	body string
}

func (r resp) data(t *testing.T) map[string]any {
	t.Helper()
	var m struct {
		Data map[string]any `json:"data"`
	}
	if err := json.Unmarshal([]byte(r.body), &m); err != nil {
		t.Fatalf("keine JSON-Antwort: %s", r.body)
	}
	return m.Data
}

func (e *env) request(method, path string, body *bytes.Buffer, ctype string, auth *core.Record) resp {
	e.t.Helper()
	if body == nil {
		body = &bytes.Buffer{}
	}
	req := httptest.NewRequest(method, path, body)
	if ctype != "" {
		req.Header.Set("Content-Type", ctype)
	}
	if auth != nil {
		token, err := auth.NewAuthToken()
		if err != nil {
			e.t.Fatal(err)
		}
		req.Header.Set("Authorization", token)
	}
	rec := httptest.NewRecorder()
	e.mux.ServeHTTP(rec, req)
	return resp{rec.Code, rec.Body.String()}
}

func (e *env) send(auth *core.Record, fields map[string]string, files ...upload) resp {
	e.t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for k, v := range fields {
		w.WriteField(k, v)
	}
	for _, f := range files {
		part, _ := w.CreateFormFile("image", f.name)
		part.Write(f.data)
	}
	w.Close()
	return e.request("POST", "/api/report", &buf, w.FormDataContentType(), auth)
}

func reportsOf(t *testing.T, uid string) []*core.Record {
	t.Helper()
	list, err := testApp.FindAllRecords(Collection, dbx.HashExp{"user": uid})
	if err != nil {
		t.Fatal(err)
	}
	return list
}

const ctxOK = `{"tech":{"app":"abc1234","path":"/plan"},"errors":[],"state":{"online":true}}`

func TestCreate(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	r := e.send(u, map[string]string{"kind": "bug", "text": "  Der Knopf reagiert nicht.  ", "context": ctxOK},
		upload{"IMG_2026-12-09 Fitnessstudio.jpg", jpegOf(64, 48)})
	if r.code != http.StatusOK {
		t.Fatalf("Meldung: %d %s", r.code, r.body)
	}
	list := reportsOf(t, u.Id)
	if len(list) != 1 {
		t.Fatalf("%d Meldungen", len(list))
	}
	rec := list[0]
	if rec.GetString("kind") != "bug" || rec.GetString("text") != "Der Knopf reagiert nicht." {
		t.Errorf("Felder: %v %q", rec.GetString("kind"), rec.GetString("text"))
	}
	var ctx map[string]any
	if err := rec.UnmarshalJSONField("context", &ctx); err != nil || ctx["tech"].(map[string]any)["path"] != "/plan" {
		t.Errorf("context: %v %v", ctx, err)
	}
	// Der Dateiname trägt nie Inhalt.
	if name := rec.GetString("image"); !regexp.MustCompile(`^bild_[a-z0-9]{10}(_[a-z0-9]+)?\.jpg$`).MatchString(name) {
		t.Errorf("Dateiname %q", name)
	}
	// Die Antwort nennt nur ID und Zeitpunkt.
	var out map[string]any
	json.Unmarshal([]byte(r.body), &out)
	if out["id"] != rec.Id || len(out) != 2 {
		t.Errorf("Antwort: %s", r.body)
	}

	// Idee ohne Bild und ohne technische Angaben.
	if r := e.send(u, map[string]string{"kind": "idea", "text": "Dunkleres Theme"}); r.code != http.StatusOK {
		t.Fatalf("Idee: %d %s", r.code, r.body)
	}
	if n := len(reportsOf(t, u.Id)); n != 2 {
		t.Fatalf("%d Meldungen", n)
	}
}

func TestCreateRejects(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	var pngBuf bytes.Buffer
	png.Encode(&pngBuf, image.NewRGBA(image.Rect(0, 0, 8, 8)))
	big := bytes.Repeat([]byte("x"), MaxContextBytes)
	cases := []struct {
		name   string
		fields map[string]string
		files  []upload
		field  string
		code   string
	}{
		{"Art fehlt", map[string]string{"text": "a"}, nil, "kind", "report_kind"},
		{"Art unbekannt", map[string]string{"kind": "lob", "text": "a"}, nil, "kind", "report_kind"},
		{"Text leer", map[string]string{"kind": "bug", "text": "   "}, nil, "text", "report_text"},
		{"Text zu lang", map[string]string{"kind": "bug", "text": strings.Repeat("ä", MaxText+1)}, nil, "text", "report_text"},
		{"context kein Objekt", map[string]string{"kind": "bug", "text": "a", "context": `[1]`}, nil, "context", "report_context"},
		{"context null", map[string]string{"kind": "bug", "text": "a", "context": `null`}, nil, "context", "report_context"},
		{"context fremder Schlüssel", map[string]string{"kind": "bug", "text": "a", "context": `{"body_log":[]}`}, nil, "context", "report_context"},
		{"context zu groß", map[string]string{"kind": "bug", "text": "a", "context": `{"state":"` + string(big) + `"}`}, nil, "context", "report_context"},
		{"Bild PNG", map[string]string{"kind": "bug", "text": "a"}, []upload{{"a.jpg", pngBuf.Bytes()}}, "image", "report_image"},
		{"Bild mit Metadaten", map[string]string{"kind": "bug", "text": "a"}, []upload{{"a.jpg", withExif(jpegOf(16, 16))}}, "image", "report_image_meta"},
		{"Bild zu breit", map[string]string{"kind": "bug", "text": "a"}, []upload{{"a.jpg", jpegOf(2052, 8)}}, "image", "report_image"},
		{"zwei Bilder", map[string]string{"kind": "bug", "text": "a"}, []upload{{"a.jpg", jpegOf(8, 8)}, {"b.jpg", jpegOf(8, 8)}}, "image", "report_image"},
	}
	for _, c := range cases {
		r := e.send(u, c.fields, c.files...)
		if r.code != http.StatusBadRequest {
			t.Errorf("%s: %d %s", c.name, r.code, r.body)
			continue
		}
		if item, _ := r.data(t)[c.field].(map[string]any); item["code"] != c.code {
			t.Errorf("%s: %s", c.name, r.body)
		}
	}
	// Text mit genau 2000 Zeichen (Umlaute zählen einfach) geht.
	if r := e.send(u, map[string]string{"kind": "bug", "text": strings.Repeat("ä", MaxText)}); r.code != http.StatusOK {
		t.Errorf("2000 Zeichen: %d %s", r.code, r.body)
	}
	if n := len(reportsOf(t, u.Id)); n != 1 {
		t.Errorf("%d Meldungen gespeichert, erwartet 1", n)
	}
	// Ohne Anmeldung nichts.
	if r := e.send(nil, map[string]string{"kind": "bug", "text": "a"}); r.code != http.StatusUnauthorized {
		t.Errorf("anonym: %d", r.code)
	}
}

func TestConsentRequired(t *testing.T) {
	e := setup(t)
	without := newUser(t, false, false)
	r := e.send(without, map[string]string{"kind": "bug", "text": "a"})
	if r.code != http.StatusForbidden {
		t.Fatalf("ohne A: %d %s", r.code, r.body)
	}
	if item, _ := r.data(t)["consent"].(map[string]any); item["code"] != "consent_required" {
		t.Errorf("ohne A: %s", r.body)
	}
	if n := len(reportsOf(t, without.Id)); n != 0 {
		t.Errorf("%d Meldungen ohne A", n)
	}
	with := newUser(t, false, true)
	if r := e.send(with, map[string]string{"kind": "bug", "text": "a"}); r.code != http.StatusOK {
		t.Errorf("mit A: %d %s", r.code, r.body)
	}
}

func TestLimits(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	other := newUser(t, true, false)
	for i := 0; i < HourLimit; i++ {
		// Abgewiesene Eingaben verbrauchen keinen Platz.
		if r := e.send(u, map[string]string{"kind": "bug", "text": ""}); r.code != http.StatusBadRequest {
			t.Fatalf("leer: %d", r.code)
		}
		if r := e.send(u, map[string]string{"kind": "bug", "text": fmt.Sprint(i)}); r.code != http.StatusOK {
			t.Fatalf("Meldung %d: %d %s", i, r.code, r.body)
		}
	}
	if r := e.send(u, map[string]string{"kind": "bug", "text": "eine zu viel"}); r.code != http.StatusTooManyRequests {
		t.Fatalf("über dem Limit: %d %s", r.code, r.body)
	}
	if r := e.send(other, map[string]string{"kind": "bug", "text": "anderes Konto"}); r.code != http.StatusOK {
		t.Errorf("anderes Konto: %d", r.code)
	}
	now = now.Add(time.Hour + time.Second)
	defer func() { now = time.Date(2026, 12, 9, 18, 0, 0, 0, time.UTC) }()
	if r := e.send(u, map[string]string{"kind": "bug", "text": "nach einer Stunde"}); r.code != http.StatusOK {
		t.Errorf("nach einer Stunde: %d", r.code)
	}

	// Höchstens MaxStored gespeicherte Meldungen je Konto.
	full := newUser(t, true, false)
	c, _ := testApp.FindCollectionByNameOrId(Collection)
	for i := 0; i < MaxStored; i++ {
		r := core.NewRecord(c)
		r.Set("user", full.Id)
		r.Set("kind", "idea")
		r.Set("text", "x")
		if err := testApp.Save(r); err != nil {
			t.Fatal(err)
		}
	}
	r := e.send(full, map[string]string{"kind": "bug", "text": "voll"})
	if item, _ := r.data(t)["text"].(map[string]any); r.code != http.StatusBadRequest || item["code"] != "report_limit" {
		t.Errorf("volle Ablage: %d %s", r.code, r.body)
	}
}

// Keine API-Regeln: Über die Records-API kommt niemand außer dem Betreiber an Meldungen, auch nicht an die eigenen.
func TestNoRecordsAPI(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	if r := e.send(u, map[string]string{"kind": "bug", "text": "a"}, upload{"a.jpg", jpegOf(8, 8)}); r.code != http.StatusOK {
		t.Fatal(r.body)
	}
	rec := reportsOf(t, u.Id)[0]
	c, _ := testApp.FindCollectionByNameOrId(Collection)
	for _, rule := range []*string{c.ListRule, c.ViewRule, c.CreateRule, c.UpdateRule, c.DeleteRule} {
		if rule != nil {
			t.Fatalf("reports hat eine API-Regel: %q", *rule)
		}
	}
	f, ok := c.Fields.GetByName("image").(*core.FileField)
	if !ok || !f.Protected || f.MaxSize != MaxImageBytes || f.MaxSelect != 1 {
		t.Errorf("Bildfeld: %+v", f)
	}
	if tf, ok := c.Fields.GetByName("text").(*core.TextField); !ok || tf.Max != MaxText {
		t.Errorf("Textfeld: %+v", tf)
	}
	if jf, ok := c.Fields.GetByName("context").(*core.JSONField); !ok || jf.MaxSize != MaxContextBytes {
		t.Errorf("context: %+v", jf)
	}
	json := "application/json"
	for name, r := range map[string]resp{
		"list":   e.request("GET", "/api/collections/reports/records", nil, "", u),
		"view":   e.request("GET", "/api/collections/reports/records/"+rec.Id, nil, "", u),
		"create": e.request("POST", "/api/collections/reports/records", bytes.NewBufferString(fmt.Sprintf(`{"user":%q,"kind":"bug","text":"a"}`, u.Id)), json, u),
		"update": e.request("PATCH", "/api/collections/reports/records/"+rec.Id, bytes.NewBufferString(`{"text":"b"}`), json, u),
		"delete": e.request("DELETE", "/api/collections/reports/records/"+rec.Id, nil, "", u),
	} {
		if r.code != http.StatusForbidden {
			t.Errorf("%s: %d %s", name, r.code, r.body)
		}
	}
	// Das Bild liefert der Server ohne Datei-Token des Betreibers nicht aus.
	if r := e.request("GET", "/api/files/reports/"+rec.Id+"/"+rec.GetString("image"), nil, "", u); r.code == http.StatusOK {
		t.Errorf("Bild ohne Token abrufbar")
	}
}

func TestOperatorExport(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	e.send(u, map[string]string{"kind": "bug", "text": "erste", "context": ctxOK}, upload{"a.jpg", jpegOf(8, 8)})
	e.send(u, map[string]string{"kind": "idea", "text": "zweite"})
	if r := e.request("GET", "/api/report/export", nil, "", nil); r.code != http.StatusUnauthorized {
		t.Errorf("anonym: %d", r.code)
	}
	if r := e.request("GET", "/api/report/export", nil, "", u); r.code != http.StatusForbidden {
		t.Errorf("Konto: %d", r.code)
	}
	r := e.request("GET", "/api/report/export", nil, "", superuser(t))
	if r.code != http.StatusOK {
		t.Fatalf("Betreiber: %d %s", r.code, r.body)
	}
	var doc struct {
		Format     string           `json:"format"`
		V          int              `json:"v"`
		ExportedAt string           `json:"exported_at"`
		Reports    []map[string]any `json:"reports"`
	}
	if err := json.Unmarshal([]byte(r.body), &doc); err != nil {
		t.Fatal(err)
	}
	if doc.Format != ExportFormat || doc.V != 1 || doc.ExportedAt != "2026-12-09T18:00:00Z" || len(doc.Reports) != 2 {
		t.Fatalf("Export: %s", r.body)
	}
	// Beide Meldungen können in derselben Millisekunde entstehen; dann
	// entscheidet die zufällige id die Reihenfolge. Nach Text zuordnen.
	a, b := doc.Reports[0], doc.Reports[1]
	if a["text"] != "erste" {
		a, b = b, a
	}
	if a["text"] != "erste" || a["kind"] != "bug" || a["has_image"] != true || a["user"] != u.Id || a["context"].(map[string]any)["tech"] == nil {
		t.Errorf("erste: %v", a)
	}
	if b["text"] != "zweite" || b["has_image"] != false || b["context"] != nil {
		t.Errorf("zweite: %v", b)
	}
	// Keine E-Mail-Adresse und kein Dateiname im Export.
	if strings.Contains(r.body, u.Email()) || strings.Contains(r.body, "bild_") {
		t.Errorf("Export nennt E-Mail oder Dateinamen: %s", r.body)
	}
}

// Mit dem Konto verschwinden die Meldungen samt Bild.
func TestDeletedWithAccount(t *testing.T) {
	e := setup(t)
	u := newUser(t, true, false)
	keep := newUser(t, true, false)
	e.send(u, map[string]string{"kind": "bug", "text": "a"}, upload{"a.jpg", jpegOf(8, 8)})
	e.send(keep, map[string]string{"kind": "bug", "text": "b"})
	if _, err := account.DeleteAccount(testApp, u.Id); err != nil {
		t.Fatal(err)
	}
	if n := len(reportsOf(t, u.Id)); n != 0 {
		t.Errorf("%d Meldungen nach dem Löschen", n)
	}
	if n := len(reportsOf(t, keep.Id)); n != 1 {
		t.Errorf("anderes Konto: %d Meldungen", n)
	}
}

// Kein Text einer Meldung im Log (nur ID, Art, Bild ja/nein).
func TestLogHasNoContent(t *testing.T) {
	src, err := os.ReadFile("report.go")
	if err != nil {
		t.Fatal(err)
	}
	for _, m := range regexp.MustCompile(`Logger\(\)\.\w+\([^\n]*`).FindAllString(string(src), -1) {
		if regexp.MustCompile(`\btext\b|\bcontext\b`).MatchString(m) {
			t.Errorf("Log nennt Inhalt: %s", m)
		}
	}
}

// N12: Dateiordner ohne Meldung (Server endete während des Löschens) räumt der Start auf, vorhandene bleiben.
func TestSweepOrphanImages(t *testing.T) {
	c, _ := testApp.FindCollectionByNameOrId(Collection)
	fsys, err := testApp.NewFilesystem()
	if err != nil {
		t.Fatal(err)
	}
	u := newUser(t, true, false)
	r := core.NewRecord(c)
	r.Load(map[string]any{"user": u.Id, "kind": "bug", "text": "Bild"})
	if err := testApp.Save(r); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"verwaist1234567", r.Id} {
		if err := fsys.Upload([]byte("x"), c.Id+"/"+id+"/bild.jpg"); err != nil {
			t.Fatal(err)
		}
	}
	fsys.Close()
	n, err := photos.SweepOrphansOf(testApp, Collection)
	if err != nil || n < 1 { // frühere Tests können weitere Ordner ohne Meldung hinterlassen
		t.Fatalf("SweepOrphansOf: %d %v", n, err)
	}
	dir := filepath.Join(testApp.DataDir(), "storage", c.Id)
	if _, err := os.Stat(filepath.Join(dir, "verwaist1234567")); !os.IsNotExist(err) {
		t.Errorf("verwaister Ordner noch da: %v", err)
	}
	if _, err := os.Stat(filepath.Join(dir, r.Id, "bild.jpg")); err != nil {
		t.Errorf("Bild einer vorhandenen Meldung gelöscht: %v", err)
	}
}
