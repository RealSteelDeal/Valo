// PocketBase als Go-Programm: Verhalten wie das offizielle Binary (JS-Migrationen,
// Hooks, statisches Frontend mit Cache-Control), ergänzt um den Push-Versand unter /api/push, den
// Puls-Import aus Apple Health unter /api/hr, die Konto-Routen des Freunde-Pakets (/api/about, /api/account) und den
// Schutz der Gesundheitsangaben vor Klartext bei Ende-zu-Ende-Verschlüsselung (vault) und die Prüfung der
// Fortschrittsfotos (photos), die Meldungen aus der App unter /api/report (report) und die verschlüsselte Sicherung
// außerhalb des VPS (offsite).
package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
	"github.com/pocketbase/pocketbase/plugins/migratecmd"
	"github.com/pocketbase/pocketbase/tools/hook"
	"github.com/pocketbase/pocketbase/tools/osutils"

	"valo/account"
	"valo/admin"
	"valo/hrimport"
	"valo/live"
	"valo/offsite"
	"valo/passkey"
	"valo/photos"
	"valo/push"
	"valo/report"
	"valo/static"
	"valo/vault"

	_ "time/tzdata" // Zeitzonen auch im schlanken Alpine-Image
)

func main() {
	app := pocketbase.New()

	var hooksDir, migrationsDir, publicDir string
	var hooksWatch, automigrate, indexFallback bool
	var hooksPool int
	flags := app.RootCmd.PersistentFlags()
	flags.StringVar(&hooksDir, "hooksDir", "", "the directory with the JS app hooks")
	flags.BoolVar(&hooksWatch, "hooksWatch", true, "auto restart the app on pb_hooks file change")
	flags.IntVar(&hooksPool, "hooksPool", 15, "the total prewarm goja.Runtime instances for the JS app hooks execution")
	flags.StringVar(&migrationsDir, "migrationsDir", "", "the directory with the user defined migrations")
	flags.BoolVar(&automigrate, "automigrate", true, "enable/disable auto migrations")
	flags.StringVar(&publicDir, "publicDir", defaultPublicDir(), "the directory to serve static files")
	flags.BoolVar(&indexFallback, "indexFallback", true, "fallback the request to index.html on missing static path")
	app.RootCmd.ParseFlags(os.Args[1:])

	jsvm.MustRegister(app, jsvm.Config{
		MigrationsDir: migrationsDir,
		HooksDir:      hooksDir,
		HooksWatch:    hooksWatch,
		HooksPoolSize: hooksPool,
	})
	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		TemplateLang: migratecmd.TemplateLangJS,
		Automigrate:  automigrate,
		Dir:          migrationsDir,
	})

	push.Register(app).ConsentOK = account.ConsentOK
	hrimport.Register(app, account.ConsentOK)
	off := offsite.Register(app)
	off.Alert = admin.OffsiteAlert(app)
	offsite.RegisterCommands(app)
	account.Register(app, account.Config{PublicDir: publicDir, Offsite: off})
	vault.Register(app)
	photos.Register(app)
	report.Register(app, account.ConsentOK)
	live.Register(app, account.ConsentOK)
	passkey.Register(app).ConsentOK = account.ConsentOK
	admin.Register(app)
	admin.RegisterCommands(app)

	app.OnServe().Bind(&hook.Handler[*core.ServeEvent]{
		Func: func(e *core.ServeEvent) error {
			e.Router.BindFunc(static.SecurityHeaders)
			if !e.Router.HasRoute(http.MethodGet, "/{path...}") {
				// wie apis.Static, zusätzlich Cache-Control (static.Handler), damit Updates der Web-App ankommen, und gzip
				// für Skripte, Stile und Seiten (static.Compress)
				e.Router.GET("/{path...}", static.Handler(os.DirFS(publicDir), indexFallback)).Bind(static.Compress())
			}
			return e.Next()
		},
		Priority: 999,
	})

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}

func defaultPublicDir() string {
	if osutils.IsProbablyGoRun() {
		return "./pb_public"
	}
	return filepath.Join(os.Args[0], "../pb_public")
}
