package admin

import (
	"fmt"
	"html"
	netmail "net/mail"
	"strings"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

// Mails im Stil der App (14. 12. 2026, Wunsch Lukas: „gleich wie bei den Benachrichtigungen“): deutsch, sachlich,
// ein Emoji am Anfang des Betreffs, schlichtes HTML mit Inline-Styles (Mailprogramme kennen kein CSS der App) in
// den festen Markenfarben des Startbilds (Studio dunkel #141413, Signalorange #f97d14). Ersetzt werden nur Vorlagen,
// die noch einer PocketBase-Vorgabe oder einer früheren Fassung von Valo gleichen; im Dashboard Geändertes bleibt (G).
// Der Name steht fest drin statt {APP_NAME}: Der Anwendungsname in den Einstellungen hieß noch „Trainingslog“
// (15. 12. 2026), und eine Mail soll nie den alten Namen tragen.

const appName = "Valo"

func mail(subject, preview, body string) core.EmailTemplate {
	return core.EmailTemplate{Subject: subject, Body: mailHead(preview) + body + mailFoot}
}

// mailHead: Die versteckte Vorschauzeile füllt die Zeile unter dem Betreff in der Postfach-Liste (sonst stünde dort
// „VALO Hallo,“); die unsichtbaren Füllzeichen danach halten den Rest der Mail aus der Vorschau. Zeichen und Wortmarke
// stehen als ein Bild im Kopf (web/scripts/brand.mjs), nicht als Text: Manche Postfächer (MailCraft, 17. 12. 2026)
// ignorieren die Füllzeichen und lasen „VALO“ in die Vorschau. Leerer Alt-Text, damit es auch ohne Bilder nicht dort steht.
func mailHead(preview string) string {
	return `<div style="display:none;max-height:0;overflow:hidden;opacity:0">` + preview + strings.Repeat("&#847;&zwnj;&nbsp;", 40) + `</div>` +
		`<div style="margin:0;padding:24px 12px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413">` +
		`<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">` +
		`<div style="background:#141413;padding:16px 24px"><img src="{APP_URL}/mail/kopf.png" width="144" height="40" alt="" style="display:block;border:0">` +
		`</div>` +
		`<div style="padding:24px;font-size:16px;line-height:1.5">`
}

// Antworten landen beim Betreiber (Absender ist ein Alias auf sein Postfach), deshalb kein „Antworten liest niemand“.
const mailFoot = `</div><div style="padding:16px 24px;border-top:1px solid #e0e0dd;font-size:13px;color:#4a4a49">` +
	`Diese Mail hat ` + appName + ` automatisch geschickt.</div></div></div>`

func button(href, label string) string {
	return `<p style="margin:24px 0"><a href="` + href + `" target="_blank" rel="noopener" style="display:inline-block;background:#f97d14;color:#141413;` +
		`font-weight:700;text-decoration:none;padding:12px 20px;border-radius:8px">` + label + `</a></p>`
}

func note(text string) string {
	return `<p style="font-size:14px;color:#4a4a49">` + text + `</p>`
}

var (
	verifyMail = mail("✉️ "+appName+": E-Mail-Adresse bestätigen", "Bitte bestätige deine E-Mail-Adresse.",
		`<p>Hallo,</p><p>bitte bestätige deine E-Mail-Adresse für `+appName+`.</p>`+
			button("{APP_URL}/_/#/auth/confirm-verification/{TOKEN}", "Adresse bestätigen")+
			note("Hast du kein Konto bei "+appName+", kannst du diese Mail ignorieren."))
	resetMail = mail("🔑 "+appName+": neues Passwort setzen", "Hier setzt du ein neues Passwort.",
		`<p>Hallo,</p><p>über den Knopf setzt du ein neues Passwort für `+appName+`.</p>`+
			button("{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}", "Neues Passwort setzen")+
			note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Dein Passwort bleibt dann, wie es ist."))
	emailChangeMail = mail("✉️ "+appName+": neue E-Mail-Adresse bestätigen", "Bitte bestätige deine neue E-Mail-Adresse.",
		`<p>Hallo,</p><p>bitte bestätige deine neue E-Mail-Adresse für `+appName+`.</p>`+
			button("{APP_URL}/_/#/auth/confirm-email-change/{TOKEN}", "Neue Adresse bestätigen")+
			note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Die bisherige Adresse bleibt."))
	otpMail = mail("🔐 "+appName+": dein Anmeldecode", "Dein Code gilt 3\u00a0Minuten.",
		`<p>Hallo,</p><p>dein Anmeldecode für `+appName+`:</p>`+
			`<p style="margin:20px 0;font-size:28px;font-weight:700;letter-spacing:0.12em;font-family:ui-monospace,Menlo,Consolas,monospace">{OTP}</p>`+
			note("Er gilt 3\u00a0Minuten. Hast du dich gerade nicht angemeldet, ändere bitte dein Passwort."))
	alertMail = mail("⚠️ "+appName+": neue Anmeldung bei deinem Konto", "Warst du das nicht, ändere sofort dein Passwort.",
		`<p>Hallo,</p><p>bei deinem Konto gab es eine Anmeldung von einem neuen Gerät oder Ort:</p>`+
			`<p style="padding:12px 16px;background:#f5f5f5;border-radius:8px;font-size:14px">{ALERT_INFO}</p>`+
			`<p><strong>Warst du das nicht, ändere sofort dein Passwort.</strong> Damit enden alle anderen Anmeldungen.</p>`+
			note("Warst du es, musst du nichts tun."))
)

// EmailCodeMail geht an die neue Adresse, wenn ein Konto seine E-Mail selbst ändert (backend/account/email.go).
func EmailCodeMail(code string, minutes int, appURL string) core.EmailTemplate {
	return withURL(mail("✉️ "+appName+": Code für deine neue E-Mail-Adresse", fmt.Sprintf("Dein Code gilt %d\u00a0Minuten.", minutes),
		`<p>Hallo,</p><p>mit diesem Code bestätigst du deine neue E-Mail-Adresse in `+appName+`:</p>`+
			`<p style="margin:20px 0;font-size:28px;font-weight:700;letter-spacing:0.12em;font-family:ui-monospace,Menlo,Consolas,monospace">`+code+`</p>`+
			note(fmt.Sprintf("Er gilt %d\u00a0Minuten. Hast du das nicht angefordert, kannst du diese Mail ignorieren.", minutes))), appURL)
}

// ResetCodeMail geht an das Konto, wenn jemand beim Anmelden „Passwort vergessen?“ nutzt (backend/account/reset_mail.go).
func ResetCodeMail(code string, minutes int, appURL string) core.EmailTemplate {
	return withURL(mail("🔑 "+appName+": Code für dein neues Passwort", fmt.Sprintf("Dein Code gilt %d\u00a0Minuten.", minutes),
		`<p>Hallo,</p><p>mit diesem Code setzt du ein neues Passwort für `+appName+`:</p>`+
			`<p style="margin:20px 0;font-size:28px;font-weight:700;letter-spacing:0.12em;font-family:ui-monospace,Menlo,Consolas,monospace">`+code+`</p>`+
			`<p>Ist das Feld für den Code nicht mehr offen, tippe beim Anmelden auf „Passwort vergessen?“ und dann auf „Ich habe schon einen Code“.</p>`+
			note(fmt.Sprintf("Er gilt %d\u00a0Minuten. Hast du das nicht angefordert, kannst du diese Mail ignorieren. Dein Passwort bleibt dann, wie es ist.", minutes))), appURL)
}

// EmailChangedMail geht nach dem Wechsel an die bisherige Adresse; die neue steht nicht darin.
func EmailChangedMail(appURL string) core.EmailTemplate {
	return withURL(mail("✉️ "+appName+": E-Mail-Adresse geändert", "Warst du das nicht, antworte auf diese Mail.",
		`<p>Hallo,</p><p>dein Konto bei `+appName+` hat jetzt eine neue E-Mail-Adresse. Mit dieser hier kannst du dich nicht mehr anmelden.</p>`+
			`<p><strong>Warst du das nicht, antworte gleich auf diese Mail.</strong></p>`+
			note("Warst du es, musst du nichts tun.")), appURL)
}

func withURL(t core.EmailTemplate, appURL string) core.EmailTemplate {
	t.Body = strings.ReplaceAll(t.Body, "{APP_URL}", strings.TrimRight(appURL, "/"))
	return t
}

// Frühere Fassungen von Valo (PR 168, PR 173, PR 181), damit sie ersetzt werden; im Dashboard Geändertes nicht.
var oldMails = []core.EmailTemplate{
	v1VerifyMail, v1ResetMail, v1EmailChangeMail, v1OtpMail, v1AlertMail,
	v2VerifyMail, v2ResetMail, v2EmailChangeMail, v2OtpMail, v2AlertMail,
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

// englishDefault: englische PocketBase-Vorgabe, auch aus älteren Versionen mit anderem Text im Rumpf oder mit
// einem schon eingesetzten Namen statt {APP_NAME} (die Live-Vorlage der users wurde nicht ersetzt, 15. 12. 2026).
func englishDefault(cur, def core.EmailTemplate) bool {
	if !strings.Contains(cur.Body, "<p>Hello,</p>") {
		return false
	}
	for _, name := range []string{core.EmailPlaceholderAppName, "Trainingslog", "Acme", appName} {
		if strings.TrimSpace(cur.Subject) == strings.ReplaceAll(def.Subject, core.EmailPlaceholderAppName, name) {
			return true
		}
	}
	return false
}

// replaceable: Vorlage ist leer, eine PocketBase-Vorgabe oder eine frühere Fassung von Valo.
func replaceable(cur, def core.EmailTemplate) bool {
	if cur.Subject == "" && cur.Body == "" {
		return true
	}
	if same(cur, def) || englishDefault(cur, def) {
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
	// Scheitert das Umbenennen (z. B. an einer anderen ungültigen Einstellung), sollen die Vorlagen trotzdem kommen.
	changed, err := fixNames(app)
	if err != nil {
		app.Logger().Error("admin: Namen nicht auf Valo gestellt", "error", err)
	}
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

// fixNames: Anwendungs- und Absendername tragen noch die PocketBase-Vorgabe oder den alten Namen (R6); beide
// landen in Mails (Absender, Systemwarnungen) und im Dashboard. Ein eigener Name bleibt.
func fixNames(app core.App) (bool, error) {
	s, err := app.Settings().Clone()
	if err != nil {
		return false, err
	}
	stale := func(v string) bool {
		return v == "" || v == "Acme" || v == "Acme Support" || v == "Support" || v == "Trainingslog"
	}
	dirty := false
	if stale(s.Meta.AppName) {
		s.Meta.AppName = appName
		dirty = true
	}
	if stale(s.Meta.SenderName) {
		s.Meta.SenderName = appName
		dirty = true
	}
	if !dirty {
		return false, nil
	}
	if err := app.Save(s); err != nil {
		return false, err
	}
	return true, nil
}

// systemAlert übersetzt die Systemwarnung von PocketBase (heute nur: automatische Sicherung fehlgeschlagen), die
// fest englisch und ohne Vorlage verschickt wird. Die Fehlerdetails bleiben im Wortlaut (für die Fehlersuche).
func systemAlert(e *core.MailerEvent) error {
	m := e.Message
	marker := " system alert] "
	i := strings.Index(m.Subject, marker)
	if !strings.HasPrefix(m.Subject, "[") || i < 0 {
		return e.Next()
	}
	what := html.UnescapeString(m.Subject[i+len(marker):])
	subject := "Systemwarnung"
	if what == "Autobackup failure" {
		subject = "Sicherung fehlgeschlagen"
	}
	details := ""
	if a, b := strings.Index(m.HTML, "<strong>"), strings.Index(m.HTML, "</strong>"); a >= 0 && b > a {
		details = m.HTML[a+len("<strong>") : b]
	}
	t := mail("⚠️ "+appName+": "+subject, "Bitte im Dashboard bei den Sicherungen nachsehen.",
		`<p>Hallo,</p><p>am Server von `+appName+` ist etwas schiefgegangen:</p>`+
			`<p style="padding:12px 16px;background:#f5f5f5;border-radius:8px;font-size:14px;white-space:pre-wrap">`+details+`</p>`+
			`<p>Sieh im Dashboard bei den Sicherungen nach, ob die letzte fehlt, und lege bei Bedarf eine von Hand an. Die Logs dort nennen den Grund.</p>`)
	m.Subject = t.Subject
	m.HTML = strings.ReplaceAll(t.Body, "{APP_URL}", strings.TrimRight(e.App.Settings().Meta.AppURL, "/"))
	m.Text = ""
	return e.Next()
}

// OffsiteAlert schickt allen Superusern eine Mail, wenn der Upload der Sicherung nach außerhalb des VPS scheitert
// (Prüfung Server 23. 12. 2026, N11): wie die Systemwarnung zur lokalen Sicherung, im Stil der App. Die
// Fehlermeldung steht gekürzt im Wortlaut; Zugangsdaten und Passphrase kommen darin nicht vor (offsite nennt nur
// Namen und Antworten des Speichers). Ohne Mail-Versand bleibt es beim Log.
func OffsiteAlert(app core.App) func(error) {
	return func(cause error) {
		superusers, err := app.FindAllRecords(core.CollectionNameSuperusers)
		if err != nil {
			app.Logger().Error("offsite: Warnung nicht verschickt", "error", err)
			return
		}
		t := offsiteAlertMail(cause, app.Settings().Meta.AppURL)
		for _, su := range superusers {
			m := &mailer.Message{
				From:    netmail.Address{Name: app.Settings().Meta.SenderName, Address: app.Settings().Meta.SenderAddress},
				To:      []netmail.Address{{Address: su.Email()}},
				Subject: t.Subject,
				HTML:    t.Body,
			}
			if err := app.NewMailClient().Send(m); err != nil {
				app.Logger().Error("offsite: Warnung nicht verschickt", "error", err)
			}
		}
	}
}

func offsiteAlertMail(cause error, appURL string) core.EmailTemplate {
	details := cause.Error()
	if r := []rune(details); len(r) > 500 {
		details = string(r[:500]) + "…"
	}
	t := mail("⚠️ "+appName+": Sicherung außerhalb des Servers fehlgeschlagen", "Die lokale Sicherung liegt vor, die Kopie außerhalb fehlt.",
		`<p>Hallo,</p><p>die Sicherung von `+appName+` ließ sich nicht außerhalb des Servers ablegen oder prüfen:</p>`+
			`<p style="padding:12px 16px;background:#f5f5f5;border-radius:8px;font-size:14px;white-space:pre-wrap">`+html.EscapeString(details)+`</p>`+
			`<p>Die lokale Sicherung am Server ist davon nicht betroffen. Sieh im Dashboard unter <code>tl_offsite</code> nach, ob Adresse und Zugang stimmen; nach dem Speichern lädt der Server die jüngste Sicherung noch einmal hoch. Die Logs dort nennen den Grund.</p>`)
	t.Body = strings.ReplaceAll(t.Body, "{APP_URL}", strings.TrimRight(appURL, "/"))
	return t
}
