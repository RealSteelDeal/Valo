package static

import (
	"compress/gzip"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/hook"
	"github.com/pocketbase/pocketbase/tools/router"
)

// Aufbau wie der Build in pb_public (adapter-static + version.json aus dem Dockerfile).
var site = fstest.MapFS{
	"index.html":                       {Data: []byte(`<html><link rel="manifest" href="/manifest.webmanifest"></html>`)},
	"einheiten/index.html":             {Data: []byte("<html>einheiten</html>")},
	"einheiten/bearbeiten.html":        {Data: []byte("<html>bearbeiten</html>")},
	"service-worker.js":                {Data: []byte("self.x=1")},
	"version.json":                     {Data: []byte(`{"sha":"abc"}`)},
	"manifest.webmanifest":             {Data: []byte(`{"name":"Valo"}`)},
	"_app/version.json":                {Data: []byte(`{"version":"1"}`)},
	"_app/immutable/entry/start.Ab.js": {Data: []byte("export{}")},
	"_app/immutable/assets/0.Cd.css":   {Data: []byte("a{}")},
	"fonts/inter-latin.woff2":          {Data: []byte("font")},
	"icon-192.png":                     {Data: []byte("png")},
	"favicon.ico":                      {Data: []byte("\x00\x00\x01\x00\x02\x00ico")},
	"splash/splash-1170x2532.png":      {Data: []byte("\x89PNG\r\n\x1a\nsplash")},
	"media/bp/1.svg":                   {Data: []byte("<svg/>")},
	"fotos/login.webp":                 {Data: []byte("RIFFwebp")},
}

func serve(t *testing.T, target string) (*httptest.ResponseRecorder, error) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, target, nil)
	req.SetPathValue("path", strings.TrimPrefix(strings.SplitN(target, "?", 2)[0], "/"))
	rec := httptest.NewRecorder()
	e := new(core.RequestEvent)
	e.Request = req
	e.Response = rec
	return rec, Handler(site, true)(e)
}

func TestCacheControlHeaders(t *testing.T) {
	cases := []struct {
		path, want, body string
	}{
		{"/", NoCache, "manifest"},
		{"/index.html", NoCache, ""},                        // Weiterleitung auf /
		{"/plan", NoCache, "manifest"},                      // SPA-Fallback
		{"/einheiten/bearbeiten?id=x", NoCache, "manifest"}, // Fallback (Datei heißt .html)
		{"/einheiten/", NoCache, "einheiten"},
		{"/einheiten/bearbeiten.html", NoCache, "bearbeiten"},
		{"/service-worker.js", NoCache, "self.x"},
		{"/version.json", NoCache, "sha"},
		{"/manifest.webmanifest", NoCache, "Valo"},
		{"/_app/version.json", NoCache, "version"},
		{"/_app/immutable/entry/start.Ab.js", Immutable, "export"},
		{"/_app/immutable/assets/0.Cd.css", Immutable, "a{}"},
		{"/fonts/inter-latin.woff2", "", "font"},
		{"/icon-192.png", "", "png"},
		{"/media/bp/1.svg?v=abc", "", "<svg/>"},
		{"/fotos/login.webp?v=abc", "", "RIFFwebp"},
		{"/mediathek", NoCache, "manifest"}, // nur das Verzeichnis media/ ohne Fallback
	}
	for _, c := range cases {
		rec, err := serve(t, c.path)
		if err != nil {
			t.Errorf("%s: Fehler %v", c.path, err)
			continue
		}
		if got := rec.Header().Get("Cache-Control"); got != c.want {
			t.Errorf("%s: Cache-Control %q, erwartet %q", c.path, got, c.want)
		}
		if c.body != "" && !strings.Contains(rec.Body.String(), c.body) {
			t.Errorf("%s: Inhalt %q enthält nicht %q", c.path, rec.Body.String(), c.body)
		}
	}
}

// R6: Favicon und Startbilder kommen als Bild (Go kennt .ico nicht als Endung, erkennt die Datei aber am Inhalt),
// ohne Cache-Control wie die übrigen Icons; /favicon.ico fällt nicht mehr auf die index.html zurück.
func TestBrandFiles(t *testing.T) {
	// .ico: je nach mime.types des Systems image/vnd.microsoft.icon, sonst über den Inhalt image/x-icon
	for path, want := range map[string]string{"/favicon.ico": "image/", "/splash/splash-1170x2532.png": "image/png"} {
		rec, err := serve(t, path)
		if err != nil {
			t.Fatalf("%s: %v", path, err)
		}
		if got := rec.Header().Get("Content-Type"); !strings.HasPrefix(got, want) {
			t.Errorf("%s: Content-Type %q, erwartet %q", path, got, want)
		}
		if got := rec.Header().Get("Cache-Control"); got != "" {
			t.Errorf("%s: Cache-Control %q", path, got)
		}
	}
}

// Das Manifest der Web-App trägt seinen eigenen Typ, auch gepackt.
func TestManifestType(t *testing.T) {
	rec, err := serve(t, "/manifest.webmanifest")
	if err != nil {
		t.Fatal(err)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/manifest+json" {
		t.Errorf("Content-Type %q", got)
	}
	if got := serveCompressed(t, "/manifest.webmanifest", map[string]string{"Accept-Encoding": "gzip"}).Header().Get("Content-Type"); got != "application/manifest+json" {
		t.Errorf("mit gzip: Content-Type %q", got)
	}
}

// Ein Chunk eines älteren Stands fehlt nach dem Ausrollen: 404 statt index.html (sonst käme HTML als Skript
// und würde ein Jahr lang als unveränderlich gecacht). Ebenso ein gestrichenes Übungsbild (sonst merkte der
// Service Worker die index.html dauerhaft als Bild), auch ein gestrichenes Stockfoto.
func TestMissingAppFileIs404(t *testing.T) {
	for _, p := range []string{"/_app/immutable/nodes/3.alt.js", "/_app/immutable/assets/alt.css", "/_app/", "/media/xy/3.svg?v=alt", "/media/", "/media", "/fotos/alt.webp?v=alt", "/fotos/"} {
		rec, err := serve(t, p)
		if !errors.Is(err, router.ErrFileNotFound) {
			t.Errorf("%s: erwartet ErrFileNotFound, bekam %v (Inhalt %q)", p, err, rec.Body.String())
		}
		if got := rec.Header().Get("Cache-Control"); got != NoCache {
			t.Errorf("%s: Cache-Control %q", p, got)
		}
	}
}

func TestCacheControlRule(t *testing.T) {
	if got := CacheControl("_app/immutable/chunks/x.js", false); got != NoCache {
		t.Errorf("fehlende Datei: %q", got)
	}
	if got := CacheControl("plan.html", true); got != NoCache {
		t.Errorf("HTML: %q", got)
	}
	if got := CacheControl("fonts/a.woff2", true); got != "" {
		t.Errorf("Schrift: %q", got)
	}
}

func TestSecurityHeaders(t *testing.T) {
	for _, target := range []string{"/", "/api/about", "/_/"} {
		req := httptest.NewRequest(http.MethodGet, target, nil)
		rec := httptest.NewRecorder()
		e := new(core.RequestEvent)
		e.Request = req
		e.Response = rec
		_ = SecurityHeaders(e)
		h := rec.Header()
		if !strings.HasPrefix(h.Get("Strict-Transport-Security"), "max-age=") || h.Get("Referrer-Policy") == "" || h.Get("X-Content-Type-Options") != "nosniff" || !strings.Contains(h.Get("Permissions-Policy"), "camera=()") {
			t.Errorf("%s: Header fehlen: %v", target, h)
		}
		csp := h.Get("Content-Security-Policy")
		if target == "/_/" && csp != "" {
			t.Errorf("/_/ bekommt fremde CSP: %q", csp)
		}
		if target != "/_/" && !strings.Contains(csp, "frame-ancestors 'none'") {
			t.Errorf("%s: frame-ancestors fehlt: %q", target, csp)
		}
	}
}

// Middleware und Handler in einer Kette, wie der Router sie für die Static-Route ausführt.
func chain(e *core.RequestEvent) error {
	h := &hook.Hook[*core.RequestEvent]{}
	h.Bind(Compress())
	return h.Trigger(e, func(e *core.RequestEvent) error { return Handler(big, true)(e) })
}

// Antwort der Static-Route mit gzip-Middleware davor, wie in main.go gebunden.
func serveCompressed(t *testing.T, target string, header map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, target, nil)
	req.SetPathValue("path", strings.TrimPrefix(strings.SplitN(target, "?", 2)[0], "/"))
	for k, v := range header {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	e := new(core.RequestEvent)
	e.Request = req
	e.Response = rec
	if err := chain(e); err != nil {
		t.Fatalf("%s: Fehler %v", target, err)
	}
	return rec
}

var long = strings.Repeat("const wert = 'abcdefghij';\n", 200) // über der Mindestlänge von 1024 Bytes

var big = fstest.MapFS{
	"index.html":                     {Data: []byte("<html>" + long + "</html>")},
	"_app/immutable/chunks/gross.js": {Data: []byte(long)},
	"_app/immutable/chunks/klein.js": {Data: []byte("export{}")},
	"manifest.webmanifest":           {Data: []byte(`{"x":"` + strings.Repeat("a", 2000) + `"}`)},
	"_app/immutable/assets/0.Cd.css": {Data: []byte(strings.Repeat("a{color:red}", 200))},
	"media/bp/1.svg":                 {Data: []byte("<svg>" + long + "</svg>")},
	"fotos/login.webp":               {Data: []byte("RIFF" + long)},
	"fonts/inter-latin.woff2":        {Data: []byte("wOF2" + long)},
	"icon-192.png":                   {Data: []byte("\x89PNG\r\n\x1a\n" + long)},
}

func gunzip(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	r, err := gzip.NewReader(rec.Body)
	if err != nil {
		t.Fatalf("kein gzip: %v", err)
	}
	b, err := io.ReadAll(r)
	if err != nil {
		t.Fatalf("gzip unlesbar: %v", err)
	}
	return string(b)
}

// Skripte, Stile, Seiten (auch der SPA-Fallback) und Strichzeichnungen kommen gepackt, wenn der Browser gzip annimmt;
// schon gepackte Formate, kleine Dateien, Teilabrufe und Browser ohne gzip bekommen die Datei unverändert.
func TestCompress(t *testing.T) {
	gz := map[string]string{"Accept-Encoding": "gzip, deflate, br"}
	packed := []struct{ path, want string }{
		{"/_app/immutable/chunks/gross.js", "const wert"},
		{"/_app/immutable/assets/0.Cd.css", "a{color:red}"},
		{"/", "<html>"},
		{"/plan", "<html>"}, // SPA-Fallback
		{"/media/bp/1.svg?v=abc", "<svg>"},
	}
	for _, c := range packed {
		rec := serveCompressed(t, c.path, gz)
		if got := rec.Header().Get("Content-Encoding"); got != "gzip" {
			t.Errorf("%s: Content-Encoding %q, erwartet gzip", c.path, got)
			continue
		}
		if !strings.Contains(rec.Header().Get("Vary"), "Accept-Encoding") {
			t.Errorf("%s: Vary ohne Accept-Encoding", c.path)
		}
		if rec.Body.Len() >= len(long) {
			t.Errorf("%s: %d Bytes, nicht kleiner als das Original", c.path, rec.Body.Len())
		}
		if body := gunzip(t, rec); !strings.Contains(body, c.want) {
			t.Errorf("%s: entpackter Inhalt enthält nicht %q", c.path, c.want)
		}
	}
	if got := serveCompressed(t, "/_app/immutable/chunks/gross.js", gz).Header().Get("Cache-Control"); got != Immutable {
		t.Errorf("gepackt: Cache-Control %q, erwartet %q", got, Immutable)
	}
	plain := []struct {
		path   string
		header map[string]string
	}{
		{"/fotos/login.webp", gz},
		{"/fonts/inter-latin.woff2", gz},
		{"/icon-192.png", gz},
		{"/_app/immutable/chunks/klein.js", gz},  // unter 1024 Bytes
		{"/_app/immutable/chunks/gross.js", nil}, // Browser ohne gzip
		{"/_app/immutable/chunks/gross.js", map[string]string{"Accept-Encoding": "br"}}, // nur Brotli
	}
	for _, c := range plain {
		rec := serveCompressed(t, c.path, c.header)
		if got := rec.Header().Get("Content-Encoding"); got != "" {
			t.Errorf("%s (%v): Content-Encoding %q, erwartet keines", c.path, c.header, got)
		}
		if rec.Code != http.StatusOK || rec.Body.Len() == 0 {
			t.Errorf("%s (%v): Status %d, %d Bytes", c.path, c.header, rec.Code, rec.Body.Len())
		}
	}
	// Teilabruf: ungepackt und als 206, sonst passten die Bereiche nicht zum Inhalt
	rec := serveCompressed(t, "/_app/immutable/chunks/gross.js", map[string]string{"Accept-Encoding": "gzip", "Range": "bytes=0-9"})
	if rec.Code != http.StatusPartialContent || rec.Header().Get("Content-Encoding") != "" || rec.Body.String() != long[:10] {
		t.Errorf("Range: Status %d, Content-Encoding %q, Inhalt %q", rec.Code, rec.Header().Get("Content-Encoding"), rec.Body.String())
	}
	// HEAD: ungepackt, damit Content-Length stehen bleibt
	head := httptest.NewRequest(http.MethodHead, "/_app/immutable/chunks/gross.js", nil)
	head.SetPathValue("path", "_app/immutable/chunks/gross.js")
	head.Header.Set("Accept-Encoding", "gzip")
	hrec := httptest.NewRecorder()
	he := new(core.RequestEvent)
	he.Request = head
	he.Response = hrec
	if err := chain(he); err != nil || hrec.Header().Get("Content-Encoding") != "" || hrec.Header().Get("Content-Length") != strconv.Itoa(len(long)) {
		t.Errorf("HEAD: Fehler %v, Content-Encoding %q, Content-Length %q", err, hrec.Header().Get("Content-Encoding"), hrec.Header().Get("Content-Length"))
	}
	// Fehlende Datei unter _app: weiter 404 statt gepackter index.html
	req := httptest.NewRequest(http.MethodGet, "/_app/immutable/chunks/fehlt.js", nil)
	req.SetPathValue("path", "_app/immutable/chunks/fehlt.js")
	req.Header.Set("Accept-Encoding", "gzip")
	e := new(core.RequestEvent)
	e.Request = req
	e.Response = httptest.NewRecorder()
	if err := chain(e); !errors.Is(err, router.ErrFileNotFound) {
		t.Errorf("fehlender Chunk: %v, erwartet ErrFileNotFound", err)
	}
}

func TestCompressible(t *testing.T) {
	for name, want := range map[string]bool{
		"": true, ".": true, "plan": true, "index.html": true, "_app/immutable/chunks/a.JS": true, "media/bp/1.svg": true,
		"manifest.webmanifest": true, "version.json": true, "fotos/a.webp": false, "fotos/a.jpg": false, "fonts/x.woff2": false,
		"icon-192.png": false, "favicon.ico": false,
	} {
		if got := Compressible(name); got != want {
			t.Errorf("Compressible(%q) = %v, erwartet %v", name, got, want)
		}
	}
}
