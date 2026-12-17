package admin

import (
	"strings"

	"github.com/pocketbase/pocketbase/core"
)

// Fassung aus PR 173 (14. 12. 2026), wörtlich eingefroren: Live-Vorlagen in genau dieser Form ersetzt Mails durch
// die aktuelle; nicht ändern, sonst bleiben sie stehen.

const (
	v1Head = `<div style="margin:0;padding:24px 12px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413">` +
		`<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">` +
		`<div style="background:#141413;padding:16px 24px"><img src="{APP_URL}/icon-192.png" width="40" height="40" alt="{APP_NAME}" style="display:inline-block;vertical-align:middle;border-radius:10px">` +
		`<span style="display:inline-block;vertical-align:middle;margin-left:12px;color:#f7f7f7;font-size:20px;font-weight:700;letter-spacing:0.04em">VALO</span></div>` +
		`<div style="padding:24px;font-size:16px;line-height:1.5">`
	v1Foot = `</div><div style="padding:16px 24px;border-top:1px solid #e0e0dd;font-size:13px;color:#4a4a49">` +
		`Diese Mail kommt automatisch von {APP_NAME} ({APP_URL}). Antworten liest niemand.</div></div></div>`
)

func v1Mail(subject, body string) core.EmailTemplate {
	return core.EmailTemplate{Subject: subject, Body: v1Head + body + v1Foot}
}

func v1Button(href, label string) string {
	return `<p style="margin:24px 0"><a href="` + href + `" target="_blank" rel="noopener" style="display:inline-block;background:#f97d14;color:#141413;` +
		`font-weight:700;text-decoration:none;padding:12px 20px;border-radius:8px">` + label + `</a></p>`
}

func v1Note(text string) string {
	return `<p style="font-size:14px;color:#4a4a49">` + text + `</p>`
}

var (
	v1VerifyMail = v1Mail("✉️ {APP_NAME}: E-Mail-Adresse bestätigen",
		`<p>Hallo,</p><p>bitte bestätige deine E-Mail-Adresse für {APP_NAME}.</p>`+
			v1Button("{APP_URL}/_/#/auth/confirm-verification/{TOKEN}", "Adresse bestätigen")+
			v1Note("Hast du kein Konto angelegt, kannst du diese Mail ignorieren."))
	v1ResetMail = v1Mail("🔑 {APP_NAME}: Passwort neu setzen",
		`<p>Hallo,</p><p>über den Knopf setzt du ein neues Passwort für {APP_NAME}.</p>`+
			v1Button("{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}", "Neues Passwort setzen")+
			v1Note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Dein Passwort bleibt dann, wie es ist."))
	v1EmailChangeMail = v1Mail("✉️ {APP_NAME}: neue E-Mail-Adresse bestätigen",
		`<p>Hallo,</p><p>bitte bestätige deine neue E-Mail-Adresse für {APP_NAME}.</p>`+
			v1Button("{APP_URL}/_/#/auth/confirm-email-change/{TOKEN}", "Neue Adresse bestätigen")+
			v1Note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Die bisherige Adresse bleibt."))
	v1OtpMail = v1Mail("🔐 {APP_NAME}: dein Anmeldecode",
		`<p>Hallo,</p><p>dein Anmeldecode für {APP_NAME}:</p>`+
			`<p style="margin:20px 0;font-size:28px;font-weight:700;letter-spacing:0.12em;font-family:ui-monospace,Menlo,Consolas,monospace">{OTP}</p>`+
			v1Note("Er gilt 3 Minuten. Hast du dich gerade nicht angemeldet, ändere bitte dein Passwort."))
	v1AlertMail = v1Mail("⚠️ {APP_NAME}: Anmeldung von einem neuen Gerät",
		`<p>Hallo,</p><p>bei {APP_NAME} hat sich jemand mit deinem Konto von einem neuen Ort angemeldet:</p>`+
			`<p style="padding:12px 16px;background:#f5f5f5;border-radius:8px;font-size:14px">{ALERT_INFO}</p>`+
			`<p><strong>Warst du das nicht, ändere sofort dein Passwort.</strong> Damit enden alle anderen Anmeldungen.</p>`+
			v1Note("Warst du es, musst du nichts tun."))
)

// Fassung aus PR 181 (15. 12. 2026), wörtlich eingefroren wie oben.

const v2Name = "Valo"

func v2Mail(subject, preview, body string) core.EmailTemplate {
	return core.EmailTemplate{Subject: subject, Body: v2Head(preview) + body + v2Foot}
}

// v2Head: Die versteckte Vorschauzeile füllt die Zeile unter dem Betreff in der Postfach-Liste (sonst stünde dort
// „VALO Hallo,“); die unsichtbaren Füllzeichen danach halten den Rest der Mail aus der Vorschau.
func v2Head(preview string) string {
	return `<div style="display:none;max-height:0;overflow:hidden;opacity:0">` + preview + strings.Repeat("&#847;&zwnj;&nbsp;", 40) + `</div>` +
		`<div style="margin:0;padding:24px 12px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413">` +
		`<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">` +
		`<div style="background:#141413;padding:16px 24px"><img src="{APP_URL}/icon-192.png" width="40" height="40" alt="" style="display:inline-block;vertical-align:middle;border-radius:10px">` +
		`<span style="display:inline-block;vertical-align:middle;margin-left:12px;color:#f7f7f7;font-size:20px;font-weight:700;letter-spacing:0.04em">VALO</span></div>` +
		`<div style="padding:24px;font-size:16px;line-height:1.5">`
}

// Antworten landen beim Betreiber (Absender ist ein Alias auf sein Postfach), deshalb kein „Antworten liest niemand“.
const v2Foot = `</div><div style="padding:16px 24px;border-top:1px solid #e0e0dd;font-size:13px;color:#4a4a49">` +
	`Diese Mail hat ` + v2Name + ` automatisch geschickt.</div></div></div>`

func v2Button(href, label string) string {
	return `<p style="margin:24px 0"><a href="` + href + `" target="_blank" rel="noopener" style="display:inline-block;background:#f97d14;color:#141413;` +
		`font-weight:700;text-decoration:none;padding:12px 20px;border-radius:8px">` + label + `</a></p>`
}

func v2Note(text string) string {
	return `<p style="font-size:14px;color:#4a4a49">` + text + `</p>`
}

var (
	v2VerifyMail = v2Mail("✉️ "+v2Name+": E-Mail-Adresse bestätigen", "Bitte bestätige deine E-Mail-Adresse.",
		`<p>Hallo,</p><p>bitte bestätige deine E-Mail-Adresse für `+v2Name+`.</p>`+
			v2Button("{APP_URL}/_/#/auth/confirm-verification/{TOKEN}", "Adresse bestätigen")+
			v2Note("Hast du kein Konto bei "+v2Name+", kannst du diese Mail ignorieren."))
	v2ResetMail = v2Mail("🔑 "+v2Name+": neues Passwort setzen", "Hier setzt du ein neues Passwort.",
		`<p>Hallo,</p><p>über den Knopf setzt du ein neues Passwort für `+v2Name+`.</p>`+
			v2Button("{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}", "Neues Passwort setzen")+
			v2Note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Dein Passwort bleibt dann, wie es ist."))
	v2EmailChangeMail = v2Mail("✉️ "+v2Name+": neue E-Mail-Adresse bestätigen", "Bitte bestätige deine neue E-Mail-Adresse.",
		`<p>Hallo,</p><p>bitte bestätige deine neue E-Mail-Adresse für `+v2Name+`.</p>`+
			v2Button("{APP_URL}/_/#/auth/confirm-email-change/{TOKEN}", "Neue Adresse bestätigen")+
			v2Note("Hast du das nicht angefordert, kannst du diese Mail ignorieren. Die bisherige Adresse bleibt."))
	v2OtpMail = v2Mail("🔐 "+v2Name+": dein Anmeldecode", "Dein Code gilt 3\u00a0Minuten.",
		`<p>Hallo,</p><p>dein Anmeldecode für `+v2Name+`:</p>`+
			`<p style="margin:20px 0;font-size:28px;font-weight:700;letter-spacing:0.12em;font-family:ui-monospace,Menlo,Consolas,monospace">{OTP}</p>`+
			v2Note("Er gilt 3\u00a0Minuten. Hast du dich gerade nicht angemeldet, ändere bitte dein Passwort."))
	v2AlertMail = v2Mail("⚠️ "+v2Name+": neue Anmeldung bei deinem Konto", "Warst du das nicht, ändere sofort dein Passwort.",
		`<p>Hallo,</p><p>bei deinem Konto gab es eine Anmeldung von einem neuen Gerät oder Ort:</p>`+
			`<p style="padding:12px 16px;background:#f5f5f5;border-radius:8px;font-size:14px">{ALERT_INFO}</p>`+
			`<p><strong>Warst du das nicht, ändere sofort dein Passwort.</strong> Damit enden alle anderen Anmeldungen.</p>`+
			v2Note("Warst du es, musst du nichts tun."))
)
