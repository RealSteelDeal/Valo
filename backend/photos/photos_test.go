package photos

import (
	"bytes"
	"crypto/aes"
	gocipher "crypto/cipher"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"math/rand"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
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
	"valo/vault"
)

var (
	testApp core.App
	mux     http.Handler
	vec     struct {
		Kid   string         `json:"kid"`
		Crypt map[string]any `json:"crypt"`
	}
)

// Eine App für alle Tests: echte SQLite-Datenbank mit allen JS-Migrationen, den Hooks von photos und vault und den
// Konto-Routen (Export, Konto löschen).
func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pbphotos")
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
	Register(app)
	vault.Register(app)
	account.RegisterHooks(app)
	r, err := apis.NewRouter(app)
	if err != nil {
		panic(err)
	}
	account.New(app, account.Config{}).Bind(r)
	if mux, err = r.BuildMux(); err != nil {
		panic(err)
	}
	raw, err := os.ReadFile("../../web/tests/fixtures/vault-vectors.json")
	if err != nil {
		panic(err)
	}
	if err := json.Unmarshal(raw, &vec); err != nil {
		panic(err)
	}
	testApp = app
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

// ---------- Testdaten (nur erzeugte Bilder, keine echten Fotos) ----------

var userN int

// newUser: Bestandskonto (vor dem Stichtag) oder neues Konto; vaultOn schaltet die Verschlüsselung mit den
// Schlüsseldaten der Testvektoren ein (direkt gespeichert, ohne Hook).
func newUser(t *testing.T, legacy, vaultOn bool) *core.Record {
	t.Helper()
	userN++
	c, _ := testApp.FindCollectionByNameOrId("users")
	u := core.NewRecord(c)
	u.SetEmail(fmt.Sprintf("foto%d@example.com", userN))
	u.SetPassword("geheim-12345")
	if vaultOn {
		u.Set("crypt", vec.Crypt)
		u.Set("e2e_on", true)
	}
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
	// Neue Konten haben Einwilligung A (Registrierung bzw. Pflichtbildschirm); ohne sie sperrt der Hook aus
	// backend/account jedes Anlegen (Freunde F6). Das gilt hier nicht als Prüfgegenstand.
	if !legacy {
		if err := account.AppendConsent(testApp, u.Id, "a", true, "a1", account.PolicyVersion, "onboarding", time.Now()); err != nil {
			t.Fatal(err)
		}
	}
	return u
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

// segment: JPEG-Segment mit Marker und Inhalt (Länge inkl. der zwei Längenbytes).
func segment(marker byte, payload []byte) []byte {
	n := len(payload) + 2
	return append([]byte{0xFF, marker, byte(n >> 8), byte(n)}, payload...)
}

// withSegment fügt ein Segment direkt hinter SOI ein (wie eine Kamera ihre Exif-Daten).
func withSegment(b []byte, marker byte, payload []byte) []byte {
	out := append([]byte{}, b[:2]...)
	out = append(out, segment(marker, payload)...)
	return append(out, b[2:]...)
}

// exifGPS: minimaler Exif-Block (TIFF, ein GPS-IFD-Verweis) – erzeugt, ohne echte Ortsdaten.
func exifGPS() []byte {
	tiff := []byte{'M', 'M', 0, 42, 0, 0, 0, 8, 0, 1, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0}
	return append([]byte("Exif\x00\x00"), tiff...)
}

var (
	plainJPEG = jpegOf(64, 48)
	plainThmb = jpegOf(36, 48)
)

// cipher: Bytes wie ein verschlüsseltes Foto (zufällig mit festem Startwert, ohne Präfix wie das echte Chiffrat).
func cipher(n int, seed int64) []byte {
	b := make([]byte, n)
	rand.New(rand.NewSource(seed)).Read(b)
	return b
}

func b64(n int, c string) string { return strings.Repeat(c, n) }

// encOf: Umschlag je Foto mit gültigem Aufbau (iv 12 Byte = 16 Zeichen, wk.ct 48 Byte = 64 Zeichen).
func encOf(kid string) map[string]any {
	return map[string]any{"v": 1, "kid": kid, "wk": map[string]any{"iv": b64(16, "A"), "ct": b64(64, "B")},
		"iv_file": b64(16, "C"), "iv_thumb": b64(16, "D")}
}

type fields map[string]any

type files map[string][]byte

type result struct {
	code int
	body map[string]any
	raw  string
}

// errCode: Fehlerkennung des ersten Felds (PocketBase-Format { data: { feld: { code } } }).
func (r result) errCode(field string) string {
	data, _ := r.body["data"].(map[string]any)
	m, _ := data[field].(map[string]any)
	c, _ := m["code"].(string)
	return c
}

func send(t *testing.T, req *http.Request, auth string) result {
	t.Helper()
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	out := map[string]any{}
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return result{rec.Code, out, rec.Body.String()}
}

func tokenOf(t *testing.T, u *core.Record) string {
	t.Helper()
	if u == nil {
		return ""
	}
	tok, err := u.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	return tok
}

// multipartReq: Anlegen bzw. Ändern mit Dateien wie das SDK (multipart, JSON-Werte als Text).
func multipartReq(t *testing.T, method, path string, data fields, fs files) *http.Request {
	t.Helper()
	return multipartNamed(t, method, path, data, fs, nil)
}

// multipartNamed: wie multipartReq, mit Dateinamen je Feld (sonst „<feld>.bin“).
func multipartNamed(t *testing.T, method, path string, data fields, fs files, names map[string]string) *http.Request {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for k, v := range data {
		s, ok := v.(string)
		if !ok {
			b, _ := json.Marshal(v)
			s = string(b)
		}
		_ = w.WriteField(k, s)
	}
	for k, b := range fs {
		name := names[k]
		if name == "" {
			name = k + ".bin"
		}
		part, _ := w.CreateFormFile(k, name)
		_, _ = part.Write(b)
	}
	_ = w.Close()
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", w.FormDataContentType())
	return req
}

func jsonReq(method, path string, body any) *http.Request {
	b, _ := json.Marshal(body)
	req := httptest.NewRequest(method, path, bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	return req
}

const recordsPath = "/api/collections/body_photos/records"

var clientN int

// create legt ein Foto über die Records-API an (Standard: Bestandskonto-Weg mit erzeugten JPEGs).
func create(t *testing.T, u *core.Record, data fields, fs files) result {
	t.Helper()
	clientN++
	base := fields{"user": u.Id, "client_id": fmt.Sprintf("c%d", clientN), "date": "2026-12-01", "pose": "vorne",
		"width": 64, "height": 48}
	for k, v := range data {
		base[k] = v
	}
	if fs == nil {
		fs = files{"file": plainJPEG, "thumb": plainThmb}
	}
	return send(t, multipartReq(t, http.MethodPost, recordsPath, base, fs), tokenOf(t, u))
}

func encrypted(t *testing.T, u *core.Record, data fields) result {
	t.Helper()
	d := fields{"enc": encOf(vec.Kid)}
	for k, v := range data {
		d[k] = v
	}
	return create(t, u, d, files{"file": cipher(4000, 1), "thumb": cipher(900, 2)})
}

func mustOK(t *testing.T, what string, r result) string {
	t.Helper()
	if r.code != http.StatusOK {
		t.Fatalf("%s: %d %s", what, r.code, r.raw)
	}
	id, _ := r.body["id"].(string)
	return id
}

func expect(t *testing.T, what string, r result, field, code string) {
	t.Helper()
	if r.code != http.StatusBadRequest || r.errCode(field) != code {
		t.Errorf("%s: %d %s, erwartet 400 %s.%s", what, r.code, r.raw, field, code)
	}
}

// ---------- Anlegen ----------

// Bestandskonto ohne Verschlüsselung: ein erzeugtes JPEG ohne Metadaten wird gespeichert, die Dateien sind geschützt.
func TestLegacyPlainJPEG(t *testing.T) {
	u := newUser(t, true, false)
	id := mustOK(t, "JPEG ohne Metadaten", create(t, u, nil, nil))
	r, err := testApp.FindRecordById(Collection, id)
	if err != nil || r.GetString("file") == "" || r.GetString("thumb") == "" || !vault.Empty(vault.Raw(r, "enc")) {
		t.Fatalf("Datensatz: %v %v", err, r)
	}
}

// Metadaten, falsches Format, zu groß, zu breit: abgewiesen, nicht still bereinigt.
func TestPlainChecks(t *testing.T) {
	u := newUser(t, true, false)
	var pngBuf bytes.Buffer
	_ = png.Encode(&pngBuf, image.NewGray(image.Rect(0, 0, 8, 8)))
	xmp := append([]byte("http://ns.adobe.com/xap/1.0/\x00"), []byte(`<x:xmpmeta xmlns:x="adobe:ns:meta/"/>`)...)
	xmpExt := append([]byte("http://ns.adobe.com/xmp/extension/\x00"), bytes.Repeat([]byte("0"), 40)...)
	iptc := append([]byte("Photoshop 3.0\x008BIM"), 4, 4, 0, 0, 0, 0, 0, 4, 0x1C, 2, 0, 0)
	// Mehrbild-Datei: hinter dem Hauptbild ein zweites mit eigenen Exif-Daten
	embedded := append(append([]byte{}, plainJPEG...), withSegment(jpegOf(8, 8), 0xE1, exifGPS())...)
	big := append(append([]byte{}, plainJPEG...), make([]byte, MaxFileBytes)...)
	for _, c := range []struct {
		what, field, code string
		fs                files
	}{
		{"Exif mit GPS", "file", "photo_meta", files{"file": withSegment(plainJPEG, 0xE1, exifGPS()), "thumb": plainThmb}},
		{"XMP", "file", "photo_meta", files{"file": withSegment(plainJPEG, 0xE1, xmp), "thumb": plainThmb}},
		{"XMP-Erweiterung", "file", "photo_meta", files{"file": withSegment(plainJPEG, 0xE1, xmpExt), "thumb": plainThmb}},
		{"IPTC (APP13)", "file", "photo_meta", files{"file": withSegment(plainJPEG, 0xED, iptc), "thumb": plainThmb}},
		{"Exif im eingebetteten Bild", "file", "photo_meta", files{"file": embedded, "thumb": plainThmb}},
		{"Exif im Vorschaubild", "thumb", "photo_meta", files{"file": plainJPEG, "thumb": withSegment(plainThmb, 0xE1, exifGPS())}},
		{"PNG", "file", "photo_format", files{"file": pngBuf.Bytes(), "thumb": plainThmb}},
		{"kein Bild", "file", "photo_format", files{"file": cipher(500, 3), "thumb": plainThmb}},
		{"breiter als 2048 px", "file", "photo_format", files{"file": jpegOf(2049, 16), "thumb": plainThmb}},
		{"höher als 2048 px", "thumb", "photo_format", files{"file": plainJPEG, "thumb": jpegOf(16, 2049)}},
		{"größer als 3 MB", "file", "photo_size", files{"file": big, "thumb": plainThmb}},
		{"Vorschaubild größer als 256 kB", "thumb", "photo_size", files{"file": plainJPEG, "thumb": append(append([]byte{}, plainThmb...), make([]byte, MaxThumbBytes)...)}},
	} {
		expect(t, c.what, create(t, u, nil, c.fs), c.field, c.code)
	}
	// Andere APP1-Segmente (z. B. ein ICC-Profil steht in APP2) sind keine Metadaten im Sinne der Prüfung.
	mustOK(t, "JPEG mit APP2", create(t, u, nil, files{"file": withSegment(plainJPEG, 0xE2, []byte("ICC_PROFILE\x00\x01\x01")), "thumb": plainThmb}))
	// Ein Umschlag beim unverschlüsselten Weg passt nicht zum Konto.
	expect(t, "enc ohne Verschlüsselung", create(t, u, fields{"enc": encOf(vec.Kid)}, nil), "enc", "photo_state")
	if n, _ := testApp.CountRecords(Collection, dbx.HashExp{"user": u.Id}); n != 1 {
		t.Fatalf("%d Fotos gespeichert, erwartet 1", n)
	}
}

// Höchstens 500 Fotos je Konto; ein anderes Konto zählt nicht mit.
func TestLimit(t *testing.T) {
	u := newUser(t, true, false)
	for i := 0; i < MaxPhotos; i++ {
		_, err := testApp.DB().NewQuery("INSERT INTO body_photos (id, [[user]], client_id, date, pose, file, thumb, enc, width, height, created, updated) " +
			"VALUES ({:id}, {:u}, '', '2026-11-01', 'vorne', 'a.jpg', 'b.jpg', 'null', 8, 8, '2026-11-01 10:00:00.000Z', '2026-11-01 10:00:00.000Z')").
			Bind(dbx.Params{"id": fmt.Sprintf("lim%012d", i), "u": u.Id}).Execute()
		if err != nil {
			t.Fatal(err)
		}
	}
	expect(t, "501. Foto", create(t, u, nil, nil), "file", "photo_limit")
	mustOK(t, "anderes Konto", create(t, newUser(t, true, false), nil, nil))
}

// Konten, die verschlüsseln müssen (neues Konto oder e2e_on): nur mit gültigem Umschlag und ohne JPEG-Kennung.
func TestEncryptedWay(t *testing.T) {
	fresh := newUser(t, false, false)
	expect(t, "neues Konto ohne eingerichtete Verschlüsselung, JPEG", create(t, fresh, nil, nil), "enc", "photo_state")
	expect(t, "neues Konto ohne Verschlüsselung, Umschlag", encrypted(t, fresh, nil), "enc", "photo_state")

	u := newUser(t, false, true)
	expect(t, "neues Konto, Klartext-JPEG", create(t, u, nil, nil), "enc", "photo_plain")
	mustOK(t, "verschlüsselt mit gültigem Umschlag", encrypted(t, u, nil))
	other := encOf("fedcba9876543210")
	if other["kid"] == vec.Kid {
		t.Fatal("Testkennung gleich der des Kontos")
	}
	expect(t, "Umschlag mit falscher Kennung", encrypted(t, u, fields{"enc": other}), "enc", "photo_form")
	for name, broken := range map[string]func(m map[string]any){
		"ohne wk":         func(m map[string]any) { delete(m, "wk") },
		"wk.ct zu kurz":   func(m map[string]any) { m["wk"] = map[string]any{"iv": b64(16, "A"), "ct": b64(40, "B")} },
		"iv_file falsch":  func(m map[string]any) { m["iv_file"] = "kurz" },
		"ohne iv_thumb":   func(m map[string]any) { delete(m, "iv_thumb") },
		"Version 2":       func(m map[string]any) { m["v"] = 2 },
		"KID großgeschr.": func(m map[string]any) { m["KID"] = m["kid"]; delete(m, "kid") },
		"next ohne wk":    func(m map[string]any) { m["next"] = map[string]any{"kid": "fedcba9876543210"} },
	} {
		m := encOf(vec.Kid)
		broken(m)
		expect(t, "Umschlag "+name, encrypted(t, u, fields{"enc": m}), "enc", "photo_form")
	}
	withNext := encOf(vec.Kid)
	withNext["next"] = map[string]any{"kid": "fedcba9876543210", "wk": map[string]any{"iv": b64(16, "E"), "ct": b64(64, "F")}}
	mustOK(t, "Umschlag mit next", encrypted(t, u, fields{"enc": withNext}))
	jpegLike := append([]byte{0xFF, 0xD8, 0xFF}, cipher(800, 4)...)
	expect(t, "verschlüsselt, aber JPEG-Kennung", create(t, u, fields{"enc": encOf(vec.Kid)}, files{"file": jpegLike, "thumb": cipher(300, 5)}), "file", "photo_plain")
	expect(t, "Vorschaubild mit JPEG-Kennung", create(t, u, fields{"enc": encOf(vec.Kid)}, files{"file": cipher(800, 6), "thumb": plainThmb}), "thumb", "photo_plain")
	// Chiffrat beginnt zufällig auch mit der Signatur eines anderen Formats (etwa jede 2500. Datei): PocketBase
	// prüft den Typ nicht (keine mimeTypes), der Upload geht durch.
	for what, sig := range map[string][]byte{"gzip": {0x1F, 0x8B}, "MP3": {0xFF, 0xFB}, "EXE": []byte("MZ"),
		"zlib": {0x78, 0x9C}, "UTF-16": {0xFF, 0xFE}, "JPEG XL": {0xFF, 0x0A}} {
		f := append(append([]byte{}, sig...), cipher(3000, 20)...)
		th := append(append([]byte{}, sig...), cipher(600, 21)...)
		mustOK(t, "Chiffrat mit "+what+"-Signatur", create(t, u, fields{"enc": encOf(vec.Kid)}, files{"file": f, "thumb": th}))
	}

	// Bestandskonto mit eingeschalteter Verschlüsselung: ab dann nur noch verschlüsselt.
	lu := newUser(t, true, true)
	expect(t, "Bestandskonto mit e2e_on, Klartext", create(t, lu, nil, nil), "enc", "photo_plain")
	mustOK(t, "Bestandskonto mit e2e_on, verschlüsselt", encrypted(t, lu, nil))
}

// Superuser (Dashboard) sind ausgenommen, wie im Vault-Hook.
func TestSuperuserExempt(t *testing.T) {
	u := newUser(t, false, false)
	c, _ := testApp.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	su := core.NewRecord(c)
	su.SetEmail("admin-foto@example.com")
	su.SetPassword("admin-geheim-123")
	if err := testApp.Save(su); err != nil {
		t.Fatal(err)
	}
	req := multipartReq(t, http.MethodPost, recordsPath, fields{"user": u.Id, "date": "2026-12-01", "pose": "seite", "width": 64, "height": 48},
		files{"file": plainJPEG, "thumb": plainThmb})
	mustOK(t, "Superuser", send(t, req, tokenOf(t, su)))
}

// Die Batch-API läuft durch dieselben Hooks.
func TestBatch(t *testing.T) {
	u := newUser(t, false, true)
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	payload, _ := json.Marshal(map[string]any{"requests": []any{map[string]any{"method": "POST", "url": recordsPath,
		"body": map[string]any{"user": u.Id, "client_id": "batch1", "date": "2026-12-01", "pose": "vorne", "width": 64, "height": 48}}}})
	_ = w.WriteField("@jsonPayload", string(payload))
	for k, b := range map[string][]byte{"requests.0.file": plainJPEG, "requests.0.thumb": plainThmb} {
		part, _ := w.CreateFormFile(k, "x.jpg")
		_, _ = part.Write(b)
	}
	_ = w.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/batch", &buf)
	req.Header.Set("Content-Type", w.FormDataContentType())
	if r := send(t, req, tokenOf(t, u)); r.code != http.StatusBadRequest || !strings.Contains(r.raw, "photo_plain") {
		t.Fatalf("Batch mit Klartext: %d %s", r.code, r.raw)
	}
	if n, _ := testApp.CountRecords(Collection, dbx.HashExp{"user": u.Id}); n != 0 {
		t.Fatalf("Batch hat %d Fotos angelegt", n)
	}
}

// ---------- Ändern ----------

func patch(t *testing.T, u *core.Record, id string, data fields, fs files) result {
	t.Helper()
	path := recordsPath + "/" + id
	if fs != nil {
		return send(t, multipartReq(t, http.MethodPatch, path, data, fs), tokenOf(t, u))
	}
	return send(t, jsonReq(http.MethodPatch, path, data), tokenOf(t, u))
}

func TestUpdate(t *testing.T) {
	u := newUser(t, true, false)
	id := mustOK(t, "Foto", create(t, u, nil, nil))
	mustOK(t, "Datum und Ansicht", patch(t, u, id, fields{"date": "2026-11-30", "pose": "hinten"}, nil))
	expect(t, "neue Datei", patch(t, u, id, fields{}, files{"file": jpegOf(32, 32)}), "file", "photo_fixed")
	expect(t, "neues Vorschaubild", patch(t, u, id, fields{}, files{"thumb": jpegOf(30, 40)}), "thumb", "photo_fixed")
	expect(t, "Datei entfernen", patch(t, u, id, fields{"file": nil}, nil), "file", "photo_fixed")
	expect(t, "client_id", patch(t, u, id, fields{"client_id": "neu"}, nil), "client_id", "photo_fixed")
	expect(t, "Breite", patch(t, u, id, fields{"width": 10}, nil), "width", "photo_fixed")
	expect(t, "Umschlag an unverschlüsseltem Foto", patch(t, u, id, fields{"enc": encOf(vec.Kid)}, nil), "enc", "photo_state")
	r, _ := testApp.FindRecordById(Collection, id)
	if r.GetString("date") != "2026-11-30" || r.GetString("pose") != "hinten" || r.GetInt("width") != 64 {
		t.Fatalf("Stand nach den Änderungen: %v", r)
	}

	// Verschlüsselt: nur der eingepackte Foto-Schlüssel ändert sich (neuer Kontoschlüssel, freunde-e2e.md 7.7 b).
	e := newUser(t, false, true)
	eid := mustOK(t, "verschlüsseltes Foto", encrypted(t, e, nil))
	next := encOf(vec.Kid)
	next["next"] = map[string]any{"kid": "fedcba9876543210", "wk": map[string]any{"iv": b64(16, "G"), "ct": b64(64, "H")}}
	mustOK(t, "enc.next", patch(t, e, eid, fields{"enc": next}, nil))
	rewrapped := encOf(vec.Kid)
	rewrapped["wk"] = map[string]any{"iv": b64(16, "I"), "ct": b64(64, "J")}
	mustOK(t, "neu eingepackt", patch(t, e, eid, fields{"enc": rewrapped, "pose": "seite"}, nil))
	ivChanged := encOf(vec.Kid)
	ivChanged["iv_file"] = b64(16, "K")
	expect(t, "iv_file geändert", patch(t, e, eid, fields{"enc": ivChanged}, nil), "enc", "photo_form")
	expect(t, "fremde Kennung", patch(t, e, eid, fields{"enc": encOf("fedcba9876543210")}, nil), "enc", "photo_form")
	expect(t, "Umschlag entfernt", patch(t, e, eid, fields{"enc": nil}, nil), "enc", "photo_state")
	expect(t, "Datei getauscht", patch(t, e, eid, fields{}, files{"file": cipher(4000, 9)}), "file", "photo_fixed")
}

// ---------- Nur der Besitzer ----------

func fileURL(r *core.Record, field, token string) string {
	u := "/api/files/" + Collection + "/" + r.Id + "/" + r.GetString(field)
	if token != "" {
		u += "?token=" + token
	}
	return u
}

func fileToken(t *testing.T, u *core.Record) string {
	t.Helper()
	tok, err := u.NewFileToken()
	if err != nil {
		t.Fatal(err)
	}
	return tok
}

func TestOnlyOwner(t *testing.T) {
	u := newUser(t, true, false)
	other := newUser(t, true, false)
	id := mustOK(t, "Foto", create(t, u, nil, nil))
	rec, _ := testApp.FindRecordById(Collection, id)

	if r := send(t, jsonReq(http.MethodGet, recordsPath, nil), tokenOf(t, other)); r.code != http.StatusOK || r.body["totalItems"] != float64(0) {
		t.Fatalf("Liste des anderen Kontos: %d %s", r.code, r.raw)
	}
	if r := send(t, jsonReq(http.MethodGet, recordsPath, nil), ""); r.code != http.StatusOK || r.body["totalItems"] != float64(0) {
		t.Fatalf("Liste ohne Anmeldung: %d %s", r.code, r.raw)
	}
	if r := send(t, jsonReq(http.MethodGet, recordsPath, nil), tokenOf(t, u)); r.body["totalItems"] != float64(1) {
		t.Fatalf("eigene Liste: %s", r.raw)
	}
	for _, c := range []struct {
		what   string
		method string
		body   any
	}{{"ansehen", http.MethodGet, nil}, {"ändern", http.MethodPatch, map[string]any{"date": "2026-11-01"}}, {"löschen", http.MethodDelete, nil}} {
		if r := send(t, jsonReq(c.method, recordsPath+"/"+id, c.body), tokenOf(t, other)); r.code != http.StatusNotFound {
			t.Errorf("anderes Konto %s: %d", c.what, r.code)
		}
	}
	// Anlegen für ein anderes Konto (createRule), umschreiben auf ein anderes Konto (updateRule)
	if r := create(t, other, fields{"user": u.Id}, nil); r.code < 400 {
		t.Errorf("Anlegen für ein anderes Konto: %d", r.code)
	}
	if r := patch(t, u, id, fields{"user": other.Id}, nil); r.code < 400 {
		t.Errorf("user umschreiben: %d", r.code)
	}

	// Dateien: ohne Token und mit fremdem Token kein Inhalt, mit eigenem Datei-Token genau die hochgeladenen Bytes.
	for _, field := range []string{"file", "thumb"} {
		for what, tok := range map[string]string{"ohne Token": "", "fremdes Token": fileToken(t, other), "Anmelde-Token": tokenOf(t, u)} {
			r := send(t, httptest.NewRequest(http.MethodGet, fileURL(rec, field, tok), nil), "")
			if r.code != http.StatusNotFound || strings.Contains(r.raw, "JFIF") || strings.HasPrefix(r.raw, "\xFF\xD8") {
				t.Errorf("%s %s: %d", field, what, r.code)
			}
		}
	}
	req := httptest.NewRequest(http.MethodGet, fileURL(rec, "file", fileToken(t, u)), nil)
	res := httptest.NewRecorder()
	mux.ServeHTTP(res, req)
	if res.Code != http.StatusOK || !bytes.Equal(res.Body.Bytes(), plainJPEG) {
		t.Fatalf("eigene Datei: %d, %d Bytes", res.Code, res.Body.Len())
	}
}

// Der Dateiname aus der Galerie (Aufnahmezeit, Ort) landet weder im Datensatz noch in den .attrs-Dateien des
// Speichers: gespeichert wird photo_<zufall>.jpg bzw. .bin, als Originalname photo.jpg bzw. photo.bin.
func TestNeutralNames(t *testing.T) {
	names := map[string]string{"file": "IMG_20261201_143000_Musterstadt.jpg", "thumb": "IMG_20261201_143000_Musterstadt-klein.jpg"}
	plain := newUser(t, true, false)
	enc := newUser(t, false, true)
	for _, c := range []struct {
		what, ext string
		u         *core.Record
		data      fields
		fs        files
	}{
		{"Klartext", ".jpg", plain, fields{}, files{"file": plainJPEG, "thumb": plainThmb}},
		{"verschlüsselt", ".bin", enc, fields{"enc": encOf(vec.Kid)}, files{"file": cipher(3000, 30), "thumb": cipher(500, 31)}},
	} {
		clientN++
		data := fields{"user": c.u.Id, "client_id": fmt.Sprintf("c%d", clientN), "date": "2026-12-01", "pose": "vorne", "width": 64, "height": 48}
		for k, v := range c.data {
			data[k] = v
		}
		id := mustOK(t, c.what, send(t, multipartNamed(t, http.MethodPost, recordsPath, data, c.fs, names), tokenOf(t, c.u)))
		rec, _ := testApp.FindRecordById(Collection, id)
		pattern := regexp.MustCompile(`^photo_[a-z0-9]{10}` + regexp.QuoteMeta(c.ext) + `$`)
		for _, field := range []string{"file", "thumb"} {
			if !pattern.MatchString(rec.GetString(field)) {
				t.Errorf("%s %s: gespeicherter Name %q", c.what, field, rec.GetString(field))
			}
		}
		entries, err := os.ReadDir(storageDir(t, id))
		if err != nil || len(entries) == 0 {
			t.Fatalf("%s: Speicherordner %v", c.what, err)
		}
		attrs := 0
		for _, e := range entries {
			low := strings.ToLower(e.Name())
			if strings.Contains(low, "20261201") || strings.Contains(low, "musterstadt") || strings.Contains(low, "img") {
				t.Errorf("%s: Datei %q trägt den Originalnamen", c.what, e.Name())
			}
			if !strings.HasSuffix(e.Name(), ".attrs") {
				continue
			}
			attrs++
			b, _ := os.ReadFile(filepath.Join(storageDir(t, id), e.Name()))
			low = strings.ToLower(string(b))
			if strings.Contains(low, "20261201") || strings.Contains(low, "musterstadt") || !strings.Contains(string(b), "photo"+c.ext) {
				t.Errorf("%s: .attrs mit Originalnamen bzw. ohne neutralen Namen: %s", c.what, b)
			}
		}
		if attrs != 2 {
			t.Errorf("%s: %d .attrs-Dateien, erwartet 2", c.what, attrs)
		}
	}
}

// ---------- Konto löschen und Export (Freunde-Routen) ----------

func storageDir(t *testing.T, id string) string {
	t.Helper()
	c, _ := testApp.FindCollectionByNameOrId(Collection)
	return filepath.Join(testApp.DataDir(), "storage", c.Id, id)
}

func TestDeleteAccountRemovesFiles(t *testing.T) {
	u := newUser(t, true, false)
	keep := newUser(t, true, false)
	ids := []string{mustOK(t, "Foto 1", create(t, u, nil, nil)), mustOK(t, "Foto 2", create(t, u, fields{"pose": "seite"}, nil))}
	other := mustOK(t, "Foto anderes Konto", create(t, keep, nil, nil))
	for _, id := range append(ids, other) {
		if entries, err := os.ReadDir(storageDir(t, id)); err != nil || len(entries) == 0 {
			t.Fatalf("Dateien von %s vor dem Löschen: %v %d", id, err, len(entries))
		}
	}
	r := send(t, jsonReq(http.MethodPost, "/api/account/delete", map[string]string{"password": "geheim-12345"}), tokenOf(t, u))
	if r.code != http.StatusOK {
		t.Fatalf("Konto löschen: %d %s", r.code, r.raw)
	}
	if n, _ := testApp.CountRecords(Collection, dbx.HashExp{"user": u.Id}); n != 0 {
		t.Fatalf("%d Fotos nach dem Löschen", n)
	}
	// PocketBase löscht die Dateien nach dem Commit im Hintergrund: kurz warten.
	for _, id := range ids {
		gone := false
		for i := 0; i < 100 && !gone; i++ {
			if _, err := os.Stat(storageDir(t, id)); os.IsNotExist(err) {
				gone = true
			} else {
				time.Sleep(20 * time.Millisecond)
			}
		}
		if !gone {
			t.Errorf("Dateien von %s nach dem Löschen noch da", id)
		}
	}
	if entries, err := os.ReadDir(storageDir(t, other)); err != nil || len(entries) == 0 {
		t.Fatalf("Dateien des anderen Kontos: %v %d", err, len(entries))
	}
}

// Beim Start: Ordner ohne Datensatz (z. B. Server endete während des Löschens im Hintergrund) werden gelöscht,
// Ordner vorhandener Fotos bleiben.
func TestSweepOrphans(t *testing.T) {
	u := newUser(t, true, false)
	id := mustOK(t, "Foto", create(t, u, nil, nil))
	c, _ := testApp.FindCollectionByNameOrId(Collection)
	fsys, err := testApp.NewFilesystem()
	if err != nil {
		t.Fatal(err)
	}
	stray := "verwaist1234567"
	if err := fsys.Upload([]byte("x"), c.Id+"/"+stray+"/file_a.bin"); err != nil {
		t.Fatal(err)
	}
	fsys.Close()
	n, err := SweepOrphans(testApp)
	if err != nil || n < 1 {
		t.Fatalf("SweepOrphans: %d %v", n, err)
	}
	if _, err := os.Stat(storageDir(t, stray)); !os.IsNotExist(err) {
		t.Errorf("verwaister Ordner noch da: %v", err)
	}
	if entries, err := os.ReadDir(storageDir(t, id)); err != nil || len(entries) == 0 {
		t.Errorf("Dateien eines vorhandenen Fotos gelöscht: %v", err)
	}
}

func TestExportOnlyMetadata(t *testing.T) {
	u := newUser(t, false, true)
	mustOK(t, "verschlüsselt", encrypted(t, u, fields{"date": "2026-11-02", "pose": "hinten"}))
	r := send(t, jsonReq(http.MethodGet, "/api/account/export", nil), tokenOf(t, u))
	if r.code != http.StatusOK {
		t.Fatalf("Export: %d", r.code)
	}
	list, _ := r.body["body_photos"].([]any)
	if len(list) != 1 {
		t.Fatalf("body_photos im Export: %v", r.body["body_photos"])
	}
	p := list[0].(map[string]any)
	if p["encrypted"] != true || p["date"] != "2026-11-02" || p["pose"] != "hinten" || p["width"] != float64(64) {
		t.Fatalf("Foto im Export: %v", p)
	}
	rec, _ := testApp.FindFirstRecordByFilter(Collection, "user = {:u}", dbx.Params{"u": u.Id})
	// client_id („c51“) mit Anführungszeichen: ohne sie steckt sie ab und zu zufällig in einer ID
	for _, x := range []string{rec.GetString("file"), rec.GetString("thumb"), b64(64, "B"), `"enc"`, `"file"`, `"thumb"`, `"` + rec.GetString("client_id") + `"`} {
		if strings.Contains(r.raw, x) {
			t.Errorf("Export enthält %q", x)
		}
	}
}

// ---------- Rein: Metadaten-Erkennung, Grenzen wie die Migration ----------

func TestHasMetadata(t *testing.T) {
	for _, c := range []struct {
		what     string
		b        []byte
		meta, ok bool
	}{
		{"ohne", plainJPEG, false, true},
		{"Exif", withSegment(plainJPEG, 0xE1, exifGPS()), true, true},
		{"APP1 ohne Kennung", withSegment(plainJPEG, 0xE1, []byte("anders\x00")), false, true},
		{"APP13 ohne Kennung", withSegment(plainJPEG, 0xED, []byte("x")), true, true},
		{"Kommentar", withSegment(plainJPEG, 0xFE, []byte("Notiz")), true, true},
		{"APP2 ohne Farbprofil", withSegment(plainJPEG, 0xE2, []byte("MPF\x00x")), true, true},
		{"Farbprofil", withSegment(plainJPEG, 0xE2, []byte("ICC_PROFILE\x00\x01\x01x")), false, true},
		{"Füllbytes vor einem Segment", append([]byte{0xFF, 0xD8, 0xFF}, plainJPEG[2:]...), false, true},
		{"kein JPEG", []byte("GIF89a"), false, false},
		{"abgeschnitten", plainJPEG[:20], false, false},
		{"Länge über das Ende", append([]byte{0xFF, 0xD8, 0xFF, 0xE1, 0xFF, 0xFF}, []byte("Exif")...), false, false},
	} {
		if meta, ok := HasMetadata(c.b); meta != c.meta || ok != c.ok {
			t.Errorf("%s: meta=%v ok=%v, erwartet %v %v", c.what, meta, ok, c.meta, c.ok)
		}
	}
}

func TestMigrationMatchesLimits(t *testing.T) {
	c, err := testApp.FindCollectionByNameOrId(Collection)
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range fileFields {
		ff, ok := c.Fields.GetByName(f.name).(*core.FileField)
		if !ok || !ff.Protected || ff.MaxSize != f.limit || ff.MaxSelect != 1 || !ff.Required || len(ff.Thumbs) != 0 {
			t.Errorf("Feld %s: %+v", f.name, ff)
		}
		// Kein Typ-Filter: Chiffrat sähe zufällig wie eine Signatur aus; Klartext prüft checkJPEG.
		if len(ff.MimeTypes) != 0 {
			t.Errorf("%s: MIME %v", f.name, ff.MimeTypes)
		}
	}
	for _, name := range []string{"width", "height"} {
		nf, _ := c.Fields.GetByName(name).(*core.NumberField)
		if nf == nil || nf.Max == nil || *nf.Max != MaxEdge || !nf.OnlyInt {
			t.Errorf("Feld %s: %+v", name, nf)
		}
	}
	// Nur der Besitzer (Regeln wie activities), user nicht umschreibbar
	own := `@request.auth.id != "" && user = @request.auth.id`
	for what, rule := range map[string]*string{"list": c.ListRule, "view": c.ViewRule, "delete": c.DeleteRule} {
		if rule == nil || *rule != own {
			t.Errorf("%sRule: %v", what, rule)
		}
	}
	if c.UpdateRule == nil || !strings.Contains(*c.UpdateRule, "@request.body.user = @request.auth.id") ||
		c.CreateRule == nil || !strings.Contains(*c.CreateRule, "@request.body.user = @request.auth.id") {
		t.Errorf("create/update: %v %v", c.CreateRule, c.UpdateRule)
	}
	rel, _ := c.Fields.GetByName("user").(*core.RelationField)
	if rel == nil || !rel.CascadeDelete || !rel.Required {
		t.Errorf("user: %+v", rel)
	}
	// Grenzen im Hook gleich der Migration
	mig, _ := os.ReadFile(migrationFile(t))
	for _, n := range []int64{MaxFileBytes, MaxThumbBytes} {
		if !strings.Contains(string(mig), "maxSize: "+strconv.FormatInt(n, 10)) {
			t.Errorf("Migration ohne maxSize %d", n)
		}
	}
}

func migrationFile(t *testing.T) string {
	t.Helper()
	m, _ := filepath.Glob("../pb_migrations/*_body_photos.js")
	if len(m) != 1 {
		t.Fatalf("genau eine Migration *_body_photos.js erwartet: %v", m)
	}
	return m[0]
}

// Logs nur mit Anzahlen bzw. Fehler; Fehlerantworten nennen weder Dateinamen noch Pfade.
func TestNoLogsNoNames(t *testing.T) {
	src, _ := os.ReadFile("photos.go")
	for _, m := range regexp.MustCompile(`Logger\(\)\.\w+\(([^)]*)\)`).FindAllStringSubmatch(string(src), -1) {
		if strings.Contains(m[1], "Name") || strings.Contains(m[1], "path") || strings.Contains(m[1], "id") {
			t.Errorf("Log mit mehr als Anzahl oder Fehler: %s", m[0])
		}
	}
	if src, _ := os.ReadFile("jpeg.go"); regexp.MustCompile(`Logger\(\)|log\.|fmt\.Print`).Match(src) {
		t.Error("jpeg.go schreibt Logs")
	}
	u := newUser(t, true, false)
	r := create(t, u, nil, files{"file": withSegment(plainJPEG, 0xE1, exifGPS()), "thumb": plainThmb})
	if strings.Contains(r.raw, "file.bin") || strings.Contains(r.raw, "storage") {
		t.Errorf("Fehler nennt Dateiname oder Pfad: %s", r.raw)
	}
}

// ---------- Testvektoren des Umschlags (P4-7, web/tests/fixtures/photo-vectors.json) ----------

type photoVectors struct {
	UID      string            `json:"uid"`
	Kid      string            `json:"kid"`
	ClientID string            `json:"client_id"`
	AAD      map[string]string `json:"aad"`
	Hex      map[string]string `json:"hex"`
	File     string            `json:"file"`
	Thumb    string            `json:"thumb"`
	Enc      map[string]any    `json:"enc"`
	Ct       map[string]string `json:"ct"`
	Next     map[string]any    `json:"next"`
}

func gcmOpen(t *testing.T, keyHex, ivB64, aad, ctB64 string) ([]byte, error) {
	t.Helper()
	key, _ := hex.DecodeString(keyHex)
	block, err := aes.NewCipher(key)
	if err != nil {
		t.Fatal(err)
	}
	g, err := gocipher.NewGCM(block)
	if err != nil {
		t.Fatal(err)
	}
	iv, _ := base64.RawURLEncoding.DecodeString(ivB64)
	ct, _ := base64.RawURLEncoding.DecodeString(ctB64)
	return g.Open(nil, iv, ct, []byte(aad))
}

// Derselbe Umschlag wie photoCrypt.js: unabhängig mit crypto/aes geöffnet (AAD bindet Konto, Foto und Teil), und der
// Hook nimmt Umschlag und Chiffrat der Testvektoren an; `next` nur mit der Kennung des Kontos als `kid`.
func TestPhotoVectors(t *testing.T) {
	raw, err := os.ReadFile("../../web/tests/fixtures/photo-vectors.json")
	if err != nil {
		t.Fatal(err)
	}
	var pv photoVectors
	if err := json.Unmarshal(raw, &pv); err != nil {
		t.Fatal(err)
	}
	if pv.Kid != vec.Kid {
		t.Fatalf("Kennung %s, Konto %s", pv.Kid, vec.Kid)
	}
	wk := pv.Enc["wk"].(map[string]any)
	pk, err := gcmOpen(t, pv.Hex["dek"], wk["iv"].(string), pv.AAD["key"], wk["ct"].(string))
	if err != nil || hex.EncodeToString(pk) != pv.Hex["photoKey"] {
		t.Fatalf("Foto-Schlüssel: %v", err)
	}
	for part, want := range map[string]string{"file": pv.File, "thumb": pv.Thumb} {
		got, err := gcmOpen(t, pv.Hex["photoKey"], pv.Enc["iv_"+part].(string), pv.AAD[part], pv.Ct[part])
		if err != nil || base64.RawURLEncoding.EncodeToString(got) != want {
			t.Fatalf("%s: %v", part, err)
		}
	}
	// vertauschter Teil bzw. anderes Foto: GCM weist ab
	if _, err := gcmOpen(t, pv.Hex["photoKey"], pv.Enc["iv_file"].(string), pv.AAD["thumb"], pv.Ct["file"]); err == nil {
		t.Fatal("Datei mit der AAD des Vorschaubilds geöffnet")
	}
	if _, err := gcmOpen(t, pv.Hex["dek"], wk["iv"].(string), strings.Replace(pv.AAD["key"], pv.ClientID, "anderes-foto", 1), wk["ct"].(string)); err == nil {
		t.Fatal("Foto-Schlüssel mit fremder client_id geöffnet")
	}
	nwk := pv.Next["wk"].(map[string]any)
	if npk, err := gcmOpen(t, pv.Hex["nextDek"], nwk["iv"].(string), pv.AAD["key"], nwk["ct"].(string)); err != nil || hex.EncodeToString(npk) != pv.Hex["photoKey"] {
		t.Fatalf("next: %v", err)
	}

	u := newUser(t, false, true)
	file, _ := base64.RawURLEncoding.DecodeString(pv.Ct["file"])
	thumb, _ := base64.RawURLEncoding.DecodeString(pv.Ct["thumb"])
	id := mustOK(t, "Testvektoren", create(t, u, fields{"enc": pv.Enc, "client_id": pv.ClientID}, files{"file": file, "thumb": thumb}))
	withNext := map[string]any{}
	for k, v := range pv.Enc {
		withNext[k] = v
	}
	withNext["next"] = pv.Next
	mustOK(t, "enc.next vor dem Update am Konto", patch(t, u, id, fields{"enc": withNext}, nil))
	promoted := map[string]any{"v": 1, "kid": pv.Next["kid"], "wk": nwk, "iv_file": pv.Enc["iv_file"], "iv_thumb": pv.Enc["iv_thumb"]}
	expect(t, "übernommen, solange das Konto die alte Kennung hat", patch(t, u, id, fields{"enc": promoted}, nil), "enc", "photo_form")
	crypt := map[string]any{}
	for k, v := range vec.Crypt {
		crypt[k] = v
	}
	crypt["kid"] = pv.Next["kid"] // Schlüssel neu erzeugt (Aufbau sonst unverändert gültig)
	u.Set("crypt", crypt)
	if err := testApp.UnsafeWithoutHooks().Save(u); err != nil {
		t.Fatal(err)
	}
	mustOK(t, "übernommen nach dem Update am Konto", patch(t, u, id, fields{"enc": promoted}, nil))
}
