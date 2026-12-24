// Einladungs- und Reset-Codes für Einladende (Freunde-Paket F7, Konzept docs/konzepte/freunde.md 3.1, 3.5, 6.1, D3,
// D4, D11, D28): Liste, Einladung erzeugen bzw. widerrufen, Code zum Zurücksetzen für eingeladene Konten. Die Codes
// stehen nur einmal in der Antwort des Servers (gespeichert ist ein HMAC); die App merkt sie sich nicht (den eigenen
// Code im Entwurf der Registrierung hält nur `regDraft.js` für den laufenden Tab). Einladen geht seit F8, solange die
// Betreiberangaben gesetzt sind; dazu Prüfen und Einlösen (F8). Rein bis auf die Aufrufe über `pb`.
import { pb } from './pb.js';
import { SERVER, isNative } from './platform.js';
import { noConnection, reachedServer, failReason } from './safeSend.js';

/** Alphabet der Codes wie backend/account/codes.go (ohne 0/O, 1/I/L, U). */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const RESET_MINUTES = 30;

/** Code normalisieren: Großbuchstaben, ohne Leerzeichen und Bindestriche. `ok` = 8 Zeichen aus dem Alphabet. */
export function normalizeCode(input) {
	const code = String(input || '').toUpperCase().replace(/[\s\-‐‑–—]/g, '');
	return { code, ok: code.length === 8 && [...code].every((c) => CODE_ALPHABET.includes(c)) };
}

/** XXXX-XXXX */
export const formatCode = (c) => (c && c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c || '');

/** Name für Screenreader: Zeichen für Zeichen („Code 2 3 A B, Bindestrich …“ wäre zu lang: nur die Zeichen). */
export const spellCode = (c) => `Code ${[...String(c || '').replace(/-/g, '')].join(' ')}`;

const day = (iso) => new Date(iso).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' }).replace(/\s/g, '');
const clock = (iso) => new Date(iso).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
export const fmtDay = (iso) => (iso ? day(iso) : '');
export const fmtClock = (iso) => (iso ? clock(iso) : '');

/** „Gültig bis 20.12.“ (Einladung) bzw. „Gültig bis 14:35“ (Reset-Code, 30 min). */
export const validText = (kind, expires) => `Gültig bis ${kind === 'reset' ? fmtClock(expires) : fmtDay(expires)} · einmal verwendbar`;

/** Link zur Registrierung mit dem Code im Fragment (erreicht weder Server-Logs noch Proxy, D4). */
export function inviteLink(code, origin = isNative() ? SERVER : globalThis.location?.origin || SERVER) {
	return `${origin.replace(/\/$/, '')}/registrieren#code=${formatCode(code)}`;
}

/** Text zum Teilen; ohne Namen der App und ohne Daten des Kontos. */
export function shareText(kind, code, expires) {
	if (kind === 'reset') {
		return `Dein Code zum Zurücksetzen des Passworts: ${formatCode(code)} (gültig bis ${fmtClock(expires)}, einmal verwendbar). In der App beim Anmelden auf „Passwort vergessen?“ tippen.`;
	}
	return `Einladung: Mit diesem Code legst du dein eigenes Konto an – ${inviteLink(code)} (Code ${formatCode(code)}, gültig bis ${fmtDay(expires)}, einmal verwendbar).`;
}

/**
 * Warum „Freund einladen“ gesperrt ist (Zeilen, leer = frei). Registrierung zu und fehlende Betreiberangaben können
 * zugleich gelten; beide werden genannt, damit der Betreiber weiß, was ihm noch zu tun bleibt.
 */
export function lockReasons(list, online = true) {
	if (!online) return ['Einladen geht nur mit Netz.'];
	if (!list) return [];
	const out = [];
	if (!list.open) out.push('Eingeladene können sich noch nicht registrieren – Einladen geht ab dem nächsten Update.');
	if (!list.operator_ok) out.push('Einladen geht erst, wenn der Betreiber seine Angaben für die Datenschutzerklärung eingetragen hat.');
	if (list.open && list.operator_ok && list.quota > 0 && list.free === 0) out.push('Keine Einladung mehr frei. Ein widerrufener oder abgelaufener Code gibt seinen Platz zurück.');
	return out;
}

export const canInvite = (list, online = true) => !!list && list.quota > 0 && lockReasons(list, online).length === 0;

/** „3 Einladungen frei“ */
export const freeText = (n) => (n === 1 ? '1 Einladung frei' : `${n} Einladungen frei`);

/** „3 von 5 Einladungen frei“ */
export const freeOfText = (free, quota) => `${free} von ${quota} ${quota === 1 ? 'Einladung' : 'Einladungen'} frei`;

/** Akkordeon zeigen: mit Kontingent, mit vorhandenen Einladungen bzw. (ohne Stand) beim Bestandskonto (Vorgabe 5). */
export const showInvites = (list, legacy) => (list ? list.quota > 0 || list.invites.length > 0 : !!legacy);

/** Kurzfassung für den Teaser. */
export function inviteTeaser(list, online = true) {
	if (!list) return online ? 'Freunde einladen, Codes zum Zurücksetzen' : 'Einladen geht nur mit Netz.';
	const accepted = list.invites.filter((r) => r.state === 'used').length;
	const parts = [!list.open ? 'Einladen noch nicht freigeschaltet' : !list.operator_ok ? 'Einladen noch nicht möglich' : freeText(list.free)];
	if (accepted) parts.push(`${accepted} eingeladen`);
	return parts.join(' · ');
}

/**
 * Zeilen der Liste: je Einladung Titel, Unterzeile und welche Aktionen gehen; ein offener Reset-Code hängt am
 * eingeladenen Konto (nur der jüngste).
 */
export function inviteRows(list, now = new Date()) {
	if (!list) return [];
	const openReset = {};
	for (const r of list.resets || []) {
		if (r.state === 'open' && new Date(r.expires) > now && !openReset[r.target]) openReset[r.target] = r;
	}
	return list.invites.map((r) => {
		if (r.state === 'open') return { id: r.id, state: 'open', title: 'Offen', sub: `gültig bis ${fmtDay(r.expires)} · Code nur beim Erzeugen sichtbar`, revoke: true };
		if (r.state === 'expired') return { id: r.id, state: 'expired', title: 'Abgelaufen', sub: `am ${fmtDay(r.expires)}, nicht verwendet` };
		const u = r.user;
		if (!u) return { id: r.id, state: 'used', title: 'Konto gelöscht', sub: `angenommen am ${fmtDay(r.used_at)}` };
		const reset = openReset[u.id] || null;
		return {
			id: r.id, state: 'used', user: u.id,
			title: u.name || u.email,
			sub: [u.name ? u.email : '', `angenommen am ${fmtDay(r.used_at)}`].filter(Boolean).join(' · '),
			canReset: !!list.can_reset,
			reset: reset ? { id: reset.id, text: `Code zum Zurücksetzen gültig bis ${fmtClock(reset.expires)}` } : null
		};
	});
}

/** Fehler → deutscher Text. */
export function inviteError(e) {
	if (noConnection(e)) return 'Keine Verbindung – mit Netz noch einmal versuchen.';
	const data = e?.response?.data || {};
	const code = Object.values(data)[0]?.code;
	if (e?.status === 429) return e?.response?.message || 'Zu viele Codes – in einer Stunde noch einmal versuchen.';
	if (code === 'invite_quota') return 'Keine Einladung mehr frei.';
	if (code === 'invite_closed' || code === 'invite_operator' || code === 'invite_forbidden') return e.response.message;
	if (code === 'reset_forbidden') return 'Dieses Konto kann keine Codes zum Zurücksetzen erzeugen.';
	if (code === 'reset_target') return 'Nur für Konten, die du eingeladen hast.';
	if (code === 'invite_state') return 'Der Code ist schon verwendet oder abgelaufen.';
	return `Hat nicht geklappt: ${failReason(e)}`;
}

export const loadInvites = () => pb.send('/api/invite/list', {});
export const createInvite = () => pb.send('/api/invite', { method: 'POST', body: {} });
export const revokeCode = (id) => pb.send('/api/invite/revoke', { method: 'POST', body: { id } });
export const createResetCode = (user) => pb.send('/api/invite/reset', { method: 'POST', body: { user } });

/** Antwort abgerissen, aber der Server hat mit 2xx geantwortet: Passwort gesetzt, Code verbraucht. */
export const RESET_SAVED = 'Das neue Passwort ist wahrscheinlich schon gespeichert – melde dich damit an.';

/**
 * Fehler beim Zurücksetzen (Login) → { field: 'email'|'code'|'password'|null, text, saved? }. `saved`: Die Antwort riss
 * nach 2xx ab (`reachedServer`) – das Passwort gilt schon, ein zweiter Versuch mit demselben Code scheiterte nur noch.
 */
export function resetError(e) {
	if (reachedServer(e)) return { field: null, text: RESET_SAVED, saved: true };
	if (noConnection(e)) return { field: null, text: 'Keine Verbindung – mit Netz noch einmal versuchen.' };
	if (e?.status === 429) return { field: null, text: e?.response?.message || 'Zu viele Versuche – in 10 Minuten noch einmal versuchen.' };
	const data = e?.response?.data || {};
	if (data.password) return { field: 'password', text: data.password.message || 'Mindestens 10 Zeichen.' };
	if (data.code?.code === 'reset_expired') return { field: 'code', text: 'Der Code ist abgelaufen – frag nach einem neuen.' };
	if (data.code) return { field: 'code', text: 'Code oder E-Mail stimmt nicht.' };
	return { field: null, text: `Hat nicht geklappt: ${failReason(e)}` };
}

// ---------- Registrierung (F8, Konzept 3.2) ----------

/** Code prüfen (öffentlich): `{ ok, inviter, expires }`; Fehler werfen wie `pb.send` (Texte über `registerError`). */
export const checkInvite = (code, client = pb) => client.send('/api/invite/check', { method: 'POST', body: { code } });

/** Code aus dem Fragment `#code=…` (Einladungslink); '' ohne. */
export function codeFromHash(hash) {
	const m = /(?:^#|&)code=([^&]*)/.exec(String(hash || ''));
	if (!m) return '';
	try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

/** Antwort abgerissen, Konto aber angelegt: anmelden statt noch einmal registrieren. */
export const REGISTER_SAVED = 'Dein Konto ist wahrscheinlich schon angelegt – melde dich mit E-Mail und Passwort an.';

/**
 * Fehler bei Prüfen bzw. Registrieren → { field: 'code'|'email'|'password'|'name'|'consent'|null, text, saved?, closed?,
 * taken? }. `saved`: Antwort nach 2xx abgerissen (Konto angelegt). `taken`: E-Mail schon vergeben („Stattdessen anmelden“).
 */
export function registerError(e) {
	if (reachedServer(e)) return { field: null, text: REGISTER_SAVED, saved: true };
	if (noConnection(e)) return { field: null, text: 'Keine Verbindung – mit Netz noch einmal versuchen.' };
	if (e?.status === 429) return { field: null, text: e?.response?.message || 'Zu viele Versuche – in 10 Minuten noch einmal versuchen.' };
	const data = e?.response?.data || {};
	if (data.invite) return { field: null, text: 'Die Registrierung ist gerade nicht möglich. Frag die Person, die dich eingeladen hat.', closed: true };
	if (data.code?.code === 'invite_expired') return { field: 'code', text: 'Der Code ist abgelaufen – frag nach einem neuen.' };
	if (data.code) return { field: 'code', text: 'Code nicht gefunden oder schon verwendet.' };
	if (data.email?.code === 'email_taken') return { field: 'email', text: 'Mit dieser E-Mail gibt es schon ein Konto.', taken: true };
	if (data.email) return { field: 'email', text: 'Bitte eine gültige E-Mail eingeben.' };
	if (data.password) return { field: 'password', text: data.password.message || 'Mindestens 10 Zeichen.' };
	if (data.name) return { field: 'name', text: 'Höchstens 60 Zeichen.' };
	if (data.consent?.code === 'consent_policy_outdated') return { field: null, text: 'Die Datenschutzerklärung wurde inzwischen geändert – bitte die Seite neu laden.' };
	if (data.consent) return { field: 'consent', text: 'Ohne Einwilligung kann die App nichts speichern.' };
	return { field: null, text: `Hat nicht geklappt: ${failReason(e)}` };
}

/** Kopieren schlägt fehl (z. B. ohne Freigabe der Zwischenablage): nächster Schritt statt Stille (L-Z19). */
export const COPY_FAIL = {
	invite: 'Kopieren ging nicht. Teile den Link oder schreib den Code ab.',
	reset: 'Kopieren ging nicht. Teile den Code oder schreib ihn ab.',
	// ohne „Teilen“ (kein navigator.share) nennt die Meldung nur den Weg, den es gibt
	plain: 'Kopieren ging nicht. Schreib den Code ab.'
};
