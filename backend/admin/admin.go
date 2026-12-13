// Package admin schützt das Dashboard (/_/) mit einem E-Mail-Code (Prüfung A2, Entscheidung Lukas 13. 12. 2026):
// Sobald SMTP in den Einstellungen eingeschaltet ist, schaltet Valo für Superuser MFA (Passwort + Code per Mail) und
// den Login-Alarm ein, vorher nicht (sonst sperrte sich der Betreiber aus). SMTP lässt sich danach nicht mehr
// ausschalten, solange MFA an ist; der Rückweg geht nur am Server über `admin mfa off` (schaltet beides aus).
package admin

import (
	"errors"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/spf13/cobra"
)

const msgSMTPLocked = "Solange der E-Mail-Code für das Dashboard an ist, bleibt SMTP an. Zum Abschalten am Server: admin mfa off."

var (
	otpMail = core.EmailTemplate{
		Subject: "Valo: dein Anmeldecode",
		Body: "<p>Hallo,</p>\n<p>dein Code für das Valo-Dashboard: <strong>{OTP}</strong></p>\n" +
			"<p>Er gilt 3 Minuten. Hast du dich gerade nicht angemeldet, ändere bitte dein Superuser-Passwort.</p>",
	}
	alertMail = core.EmailTemplate{
		Subject: "Valo: Anmeldung am Dashboard von einem neuen Gerät",
		Body: "<p>Hallo,</p>\n<p>am Valo-Dashboard hat sich jemand von einem neuen Ort angemeldet:</p>\n<p><em>{ALERT_INFO}</em></p>\n" +
			"<p>Warst du das nicht, ändere sofort dein Superuser-Passwort. Damit enden alle anderen Anmeldungen.</p>",
	}
)

// Register: beim Start und nach jedem Speichern der Einstellungen MFA nachziehen; SMTP-Abschalten sperren.
func Register(app core.App) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		if err := Ensure(e.App); err != nil {
			e.App.Logger().Error("admin: MFA nicht eingeschaltet", "error", err)
		}
		return e.Next()
	})
	app.OnSettingsUpdateRequest().BindFunc(func(e *core.SettingsUpdateRequestEvent) error {
		if !e.NewSettings.SMTP.Enabled && MFA(e.App) {
			return e.BadRequestError(msgSMTPLocked, nil)
		}
		if err := e.Next(); err != nil {
			return err
		}
		if err := Ensure(e.App); err != nil {
			e.App.Logger().Error("admin: MFA nicht eingeschaltet", "error", err)
		}
		return nil
	})
}

// MFA: E-Mail-Code für Superuser ist an (für /api/about).
func MFA(app core.App) bool {
	c, err := app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	return err == nil && c.MFA.Enabled && c.OTP.Enabled
}

// Ensure schaltet MFA, Code per Mail und Login-Alarm für Superuser ein, sobald SMTP an ist. Ohne SMTP nichts.
func Ensure(app core.App) error {
	if !app.Settings().SMTP.Enabled {
		return nil
	}
	c, err := app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	if err != nil {
		return err
	}
	if c.MFA.Enabled && c.OTP.Enabled && c.AuthAlert.Enabled {
		return nil
	}
	c.MFA.Enabled = true
	c.MFA.Rule = ""
	c.OTP.Enabled = true
	c.OTP.Duration = 180
	c.OTP.Length = 8
	c.OTP.EmailTemplate = otpMail
	c.AuthAlert.Enabled = true
	c.AuthAlert.EmailTemplate = alertMail
	return app.Save(c)
}

// Off: Rückweg am Server, wenn die Mail nicht mehr ankommt. Schaltet MFA und SMTP aus (sonst schaltete der nächste
// Start MFA wieder ein); der Login-Alarm bleibt eingetragen, versendet ohne SMTP aber nichts.
func Off(app core.App) error {
	c, err := app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
	if err != nil {
		return err
	}
	c.MFA.Enabled = false
	c.OTP.Enabled = false
	if err := app.Save(c); err != nil {
		return err
	}
	s := app.Settings()
	s.SMTP.Enabled = false
	return app.Save(s)
}

// RegisterCommands: `admin mfa off` (docker exec trainingslog /pb/pocketbase admin mfa off --dir=/pb/pb_data).
func RegisterCommands(app *pocketbase.PocketBase) {
	root := &cobra.Command{Use: "admin", Short: "Schutz des Dashboards"}
	mfa := &cobra.Command{Use: "mfa", Short: "E-Mail-Code für Superuser"}
	mfa.AddCommand(&cobra.Command{
		Use:   "off",
		Short: "E-Mail-Code und SMTP ausschalten (Rückweg, wenn keine Mail ankommt)",
		RunE: func(cmd *cobra.Command, args []string) error {
			if len(args) > 0 {
				return errors.New("keine Argumente")
			}
			if !app.IsBootstrapped() {
				if err := app.Bootstrap(); err != nil {
					return err
				}
			}
			if err := Off(app); err != nil {
				return err
			}
			cmd.Println("E-Mail-Code und SMTP sind aus. SMTP im Dashboard wieder einschalten, sobald die Mail geht.")
			return nil
		},
	})
	root.AddCommand(mfa)
	app.RootCmd.AddCommand(root)
}
