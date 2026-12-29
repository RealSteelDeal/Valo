// Package static liefert das gebaute Frontend aus pb_public aus (wie apis.Static) und setzt Cache-Control,
// damit Updates der Web-App ankommen: Ohne Header cacht Safari index.html, service-worker.js und Co.
// heuristisch nach last-modified und die installierte Web-App startet tagelang mit dem alten Stand.
package static

import (
	"io/fs"
	"net/http"
	"path"
	"strings"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/hook"
	"github.com/pocketbase/pocketbase/tools/router"
)

const (
	// NoCache: Der Browser darf die Antwort speichern, muss aber vor jeder Nutzung beim Server nachfragen
	// (dank last-modified meist nur ein 304).
	NoCache = "no-cache"
	// Immutable: Dateien unter _app/immutable tragen einen Inhalts-Hash im Namen und ändern sich nie.
	Immutable = "public, max-age=31536000, immutable"
)

// Dateien, die sich bei jedem Ausrollen ändern, ohne dass sich ihr Name ändert.
var alwaysFresh = map[string]bool{
	"service-worker.js":    true,
	"version.json":         true,
	"manifest.webmanifest": true,
	"_app/version.json":    true,
}

// CacheControl liefert den Header für einen Pfad relativ zum Wurzelverzeichnis ("" = unverändert lassen).
// exists: Die Datei liegt vor; sonst antwortet der SPA-Fallback mit der index.html.
func CacheControl(name string, exists bool) string {
	switch {
	case !exists:
		return NoCache
	case strings.HasPrefix(name, "_app/immutable/"):
		return Immutable
	case alwaysFresh[name], path.Ext(name) == ".html":
		return NoCache
	}
	return "" // Schriften, Icons: wie bisher (heuristisch über last-modified)
}

// Verzeichnisse ohne SPA-Fallback: Eine fehlende Datei darin ist ein 404, nie die index.html.
// _app: Eine noch offene alte Seite erkennt einen fehlenden Chunk dann als Ladefehler (SvelteKit prüft die
// Version und lädt vollständig neu), statt HTML als Skript zu bekommen.
// media: Übungsbilder; der Service Worker merkt sie dauerhaft, eine index.html darf dort nie als Bild landen
// (z. B. ein gestrichenes Bild, das eine noch offene Seite eines älteren Stands anfragt).
var noFallback = []string{"_app", "media", "fotos"}

func withoutFallback(name string) bool {
	for _, dir := range noFallback {
		if name == dir || strings.HasPrefix(name, dir+"/") {
			return true
		}
	}
	return false
}

// Handler ersetzt apis.Static(fsys, indexFallback) für die Route GET /{path...}. Fehlende Dateien unter
// noFallback bekommen 404 statt der index.html.
func Handler(fsys fs.FS, indexFallback bool) func(*core.RequestEvent) error {
	serve := apis.Static(fsys, indexFallback)
	return func(e *core.RequestEvent) error {
		name := path.Clean(strings.TrimPrefix(e.Request.PathValue(apis.StaticWildcardParam), "/"))
		fi, err := fs.Stat(fsys, name)
		// Ein Verzeichnis liefert seine index.html bzw. eine Weiterleitung: wie der Fallback behandeln.
		exists := err == nil && !fi.IsDir()
		if !exists && withoutFallback(name) {
			e.Response.Header().Set("Cache-Control", NoCache)
			return router.ErrFileNotFound
		}
		if v := CacheControl(name, exists); v != "" {
			e.Response.Header().Set("Cache-Control", v)
		}
		if exists && path.Ext(name) == ".webmanifest" {
			// Go kennt die Endung nicht und riete text/plain
			e.Response.Header().Set("Content-Type", "application/manifest+json")
		}
		return serve(e)
	}
}

// Sicherheits-Header für alle Antworten (Prüfung A1, 13. 12. 2026). Die Content-Security-Policy der Seiten steht als
// <meta> im Build (web/svelte.config.js); ein <meta> kann frame-ancestors nicht, das kommt hier dazu. Das Dashboard
// (/_/) setzt seine eigene CSP und bleibt davon unberührt. HSTS ohne includeSubDomains: andere Subdomains des
// Betreibers sind nicht Sache dieser App.
var securityHeaders = map[string]string{
	"Strict-Transport-Security": "max-age=31536000",
	"Referrer-Policy":           "strict-origin-when-cross-origin",
	// Skripte und Stile gelten nur mit passendem Content-Type (Prüfung Server 23. 12. 2026, N12); Go setzt ihn nach
	// der Endung, hochgeladene Dateien (Fotos, Meldungen) liefert PocketBase mit ihrem geprüften Typ.
	"X-Content-Type-Options": "nosniff",
	"Permissions-Policy":     "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=()",
}

const frameAncestors = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"

// SecurityHeaders: Middleware für den ganzen Router (main.go).
func SecurityHeaders(e *core.RequestEvent) error {
	h := e.Response.Header()
	for k, v := range securityHeaders {
		h.Set(k, v)
	}
	if p := e.Request.URL.Path; p != "/_" && !strings.HasPrefix(p, "/_/") {
		h.Set("Content-Security-Policy", frameAncestors)
	}
	return e.Next()
}

// Endungen, bei denen gzip sich lohnt. Fotos (jpg, webp, png), Schriften (woff2) und Symbole sind schon gepackt:
// dort kostete es nur Rechenzeit. Ohne Endung liefert der SPA-Fallback die index.html.
var compressible = map[string]bool{
	"": true, ".html": true, ".js": true, ".css": true, ".json": true, ".svg": true, ".webmanifest": true, ".txt": true, ".md": true, ".map": true,
}

// Compressible sagt, ob die Antwort für diesen Pfad (relativ zum Wurzelverzeichnis) gepackt wird.
func Compressible(name string) bool {
	if name == "." { // path.Clean("") für die Startseite
		return true
	}
	return compressible[strings.ToLower(path.Ext(name))]
}

// Compress packt Skripte, Stile, Seiten und Strichzeichnungen mit gzip, wenn der Browser es annimmt (Code-Review
// Frontend 24. 12. 2026): Der Container lieferte das Frontend ungepackt (Erstaufruf 1,44 MB statt 0,66 MB); ob der
// Proxy davor packt, liegt außerhalb des Repos. Caddys `encode` lässt Antworten mit gesetztem Content-Encoding
// unverändert, doppelt gepackt wird also nicht. Teilabrufe (Range) bleiben ungepackt, sonst passten die Bereiche
// nicht zum Inhalt; HEAD ebenso (behält Content-Length). Nur für die Static-Route binden, nicht für die API.
func Compress() *hook.Handler[*core.RequestEvent] {
	gz := apis.GzipWithConfig(apis.GzipConfig{MinLength: 1024})
	return &hook.Handler[*core.RequestEvent]{
		Id: "valoStaticGzip",
		Func: func(e *core.RequestEvent) error {
			name := path.Clean(strings.TrimPrefix(e.Request.PathValue(apis.StaticWildcardParam), "/"))
			if e.Request.Method != http.MethodGet || e.Request.Header.Get("Range") != "" || !Compressible(name) {
				return e.Next()
			}
			return gz.Func(e)
		},
	}
}
