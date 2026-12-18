package static

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/pocketbase/pocketbase/core"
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
		if !strings.HasPrefix(h.Get("Strict-Transport-Security"), "max-age=") || h.Get("Referrer-Policy") == "" || !strings.Contains(h.Get("Permissions-Policy"), "camera=()") {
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
