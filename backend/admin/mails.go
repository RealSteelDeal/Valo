package admin

import (
	"strings"

	"github.com/pocketbase/pocketbase/core"
)

// Mails im Stil der App (14. 12. 2026, Wunsch Lukas: „gleich wie bei den Benachrichtigungen“): deutsch, sachlich,
// ein Emoji am Anfang des Betreffs, schlichtes HTML mit Inline-Styles (Mailprogramme kennen kein CSS der App) in
// den festen Markenfarben des Startbilds (Studio dunkel #141413, Signalorange #f97d14). Ersetzt werden nur Vorlagen,
// die noch der PocketBase-Vorgabe oder einer früheren Fassung von Valo gleichen; im Dashboard Geändertes bleibt (G).

const (
	mailHead = `<div style="margin:0;padding:24px 12px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413">` +
		`<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">` +
		`<div style="background:#141413;padding:16px 24px"><img src="{APP_URL}/icon-192.png" width="40" height="40" alt="{APP_NAME}" style="display:inline-block;vertical-align:middle;border-radius:10px">` +
		`<span style="display:inline-block;vertical-align:middle;margin-left:12px;color:#f7f7f7;font-size:20px;font-weight:700;letter-spacing:0.04em">VALO</span></div>` +
		`<div style="padding:24px;font-size:16px;line-height:1.5">`
	mailFoot = `</div><div style="padding:16px 24px;border-top:1px solid #e0e0dd;font-size:13px;color:#4a4a49">` +
		`Diese Mail kommt automatisch von {APP_NAME} ({APP_URL}). Antworten liest niemand.</div></div></div>`
)

func mail(subject, body string) core.EmailTemplate {
	return core.EmailTemplate{Subject: subject, Body: mailHead + body + mailFoot}
}

func button(href, label string) string {
	return `<p style="margin:24px 0"><a href="` + href + `" target="_blank" rel="noopener" style="display:inline-block;background:#f97d14;color:#141413;` +
		`font-weight:700;text-decoration:none;padding:12px 20px;border-radius:8px">` + label + `</a></p>`
}

func note(text string) string {
	return `<p style="font-size:14px;color:#4a4a49">` + text + `</p>`
}

var (
	verifyMail = mail("✉️ {APP_NAME}: E-Mail-Adresse bestätigen",
		`<p>Hallo,</p><p>bitte bestätige deine E-Mail-Adresse für {APP_NAME}.</p>`+
			button("{APP_URL}/_/#/auth/confirm-verification/{TOKEN}", "Adresse bestätigen")+
			note("Hast du kein Konto angelegt, kannst du diese Mail ignorieren."))
	resetMail = mail("🔑 {APP_NAME}: Passwort neu setzen",
		`<p>Hallo,</p><p>über den Knopf setzt du ein neues Passwort für {APP_NAME}.</p>`+
			button("{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}", "Neues Passwort setzen")+
			note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Dein Passwort bleibt dann, wie es ist."))
	emailChangeMail = mail("✉️ {APP_NAME}: neue E-Mail-Adresse bestätigen",
		`<p>Hallo,</p><p>bitte bestätige deine neue E-Mail-Adresse für {APP_NAME}.</p>`+
			button("{APP_URL}/_/#/auth/confirm-email-change/{TOKEN}", "Neue Adresse bestätigen")+
			note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Die bisherige Adresse bleibt."))
	otpMail = mail("🔐 {APP_NAME}: dein Anmeldecode",
		`<p>Hallo,</p><p>dein Anmeldecode für {APP_NAME}:</p>`+
			`<p style="margin:20px 0;font-size:28px;font-weight:700;letter-spacing:0.12em;font-family:ui-monospace,Menlo,Consolas,monospace">{OTP}</p>`+
			note("Er gilt 3 Minuten. Hast du dich gerade nicht angemeldet, ändere bitte dein Passwort."))
	alertMail = mail("⚠️ {APP_NAME}: Anmeldung von einem neuen Gerät",
		`<p>Hallo,</p><p>bei {APP_NAME} hat sich jemand mit deinem Konto von einem neuen Ort angemeldet:</p>`+
			`<p style="padding:12px 16px;background:#f5f5f5;border-radius:8px;font-size:14px">{ALERT_INFO}</p>`+
			`<p><strong>Warst du das nicht, ändere sofort dein Passwort.</strong> Damit enden alle anderen Anmeldungen.</p>`+
			note("Warst du es, musst du nichts tun."))
)

// Frühere Fassungen von Valo (PR 168), damit sie ersetzt werden; im Dashboard Geändertes nicht.
var oldMails = []core.EmailTemplate{
	{
		Subject: "Valo: dein Anmeldecode",
		Body: "<p>Hallo,</p>\n<p>dein Code für das Valo-Dashboard: <strong>{OTP}</strong></p>\n" +
			"<p>Er gilt 3 Minuten. Hast du dich gerade nicht angemeldet, ändere bitte dein Superuser-Passwort.</p>",
	},
	{
		Subject: "Valo: Anmeldung am Dashboard von einem neuen Gerät",
		Body: "<p>Hallo,</p>\n<p>am Valo-Dashboard hat sich jemand von einem neuen Ort angemeldet:</p>\n<p><em>{ALERT_INFO}</em></p>\n" +
			"<p>Warst du das nicht, ändere sofort dein Superuser-Passwort. Damit enden alle anderen Anmeldungen.</p>",
	},
}

func same(a, b core.EmailTemplate) bool {
	return strings.TrimSpace(a.Subject) == strings.TrimSpace(b.Subject) && strings.TrimSpace(a.Body) == strings.TrimSpace(b.Body)
}

// replaceable: Vorlage ist leer, die PocketBase-Vorgabe oder eine frühere Fassung von Valo.
func replaceable(cur, def core.EmailTemplate) bool {
	if cur.Subject == "" && cur.Body == "" {
		return true
	}
	if same(cur, def) {
		return true
	}
	for _, o := range oldMails {
		if same(cur, o) {
			return true
		}
	}
	return false
}

// Mails setzt die deutschen Vorlagen an Superusern und `users`. Gibt zurück, ob etwas geändert wurde.
func Mails(app core.App) (bool, error) {
	def := core.NewAuthCollection("_defaults")
	changed := false
	for _, name := range []string{core.CollectionNameSuperusers, "users"} {
		c, err := app.FindCollectionByNameOrId(name)
		if err != nil {
			return changed, err
		}
		dirty := false
		set := func(cur *core.EmailTemplate, d, next core.EmailTemplate) {
			if !same(*cur, next) && replaceable(*cur, d) {
				*cur = next
				dirty = true
			}
		}
		set(&c.VerificationTemplate, def.VerificationTemplate, verifyMail)
		set(&c.ResetPasswordTemplate, def.ResetPasswordTemplate, resetMail)
		set(&c.ConfirmEmailChangeTemplate, def.ConfirmEmailChangeTemplate, emailChangeMail)
		set(&c.OTP.EmailTemplate, def.OTP.EmailTemplate, otpMail)
		set(&c.AuthAlert.EmailTemplate, def.AuthAlert.EmailTemplate, alertMail)
		if dirty {
			if err := app.Save(c); err != nil {
				return changed, err
			}
			changed = true
		}
	}
	return changed, nil
}
