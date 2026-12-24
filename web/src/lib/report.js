// Melden (Bug/Idee, entschieden 9. 12. 2026): Meldung an den Betreiber über POST /api/report (backend/report).
// Mit geht nur, was hier aus einer festen Liste gebaut wird (`buildContext`): Technik, letzte Fehler ohne Inhalte und
// der Zustand der App als Anzahlen und Ja/Nein – nie Trainings-, Körper- oder Gesundheitsdaten, keine Namen von
// Übungen oder Routinen, keine Eingaben. Die letzten Fehler liegen nur im Speicher dieses Tabs (kein Gerätespeicher).
import { pb } from './pb.js';

export const REPORT_KINDS = [{ key: 'bug', label: 'Fehler' }, { key: 'idea', label: 'Idee' }];
/** Grenzen wie backend/report/report.go (Test gleicht sie ab). */
export const MAX_TEXT = 2000;
export const MAX_CONTEXT_BYTES = 20000;
export const MAX_IMAGE_BYTES = 1572864;
export const IMAGE_EDGE = 1600;
export const MAX_ERRORS = 10;
export const MAX_MESSAGE = 160;
export const CONTEXT_KEYS = ['tech', 'errors', 'state'];

export const REPORT_TEXTS = {
	bug: { label: 'Was ist passiert?', placeholder: 'Was hast du gemacht, was hast du erwartet, was kam stattdessen?' },
	idea: { label: 'Was wünschst du dir?', placeholder: 'Was fehlt dir oder was ginge einfacher?' }
};
export const REPORT_NOTE = 'Geht nur an den Betreiber, ohne Daten zu Einheiten, Körper und Gesundheit.'; // L-T43
export const REPORT_OFFLINE = 'Senden geht nur mit Netz. Dein Text bleibt stehen, solange die App offen ist.';
export const REPORT_DONE = { bug: 'Danke, der Fehler ist gemeldet.', idea: 'Danke, die Idee ist angekommen.' };

// ——— Letzte Fehler (nur im Speicher) ———

const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi;
const LONG_ID = /\b[A-Za-z0-9_-]{15,}\b/g;
const QUOTED = /(["'`])[^"'`]{0,200}\1|„[^“”"]{0,200}[“”"]|“[^”]{0,200}”|‚[^‘’']{0,200}[‘’']|‘[^’]{0,200}’|«[^»]{0,200}»/g;

/**
 * Fehlertext ohne Inhalte: Text in Anführungszeichen (kann eine Eingabe oder ein Name sein), E-Mail-Adressen und
 * lange Kennungen (IDs, Token) werden ersetzt, der Rest auf `MAX_MESSAGE` Zeichen gekürzt.
 */
export function scrubMessage(msg) {
	return String(msg ?? '').replace(/\s+/g, ' ').trim()
		.replace(EMAIL, '[E-Mail]').replace(QUOTED, '[…]').replace(LONG_ID, '[ID]').slice(0, MAX_MESSAGE);
}

/** Pfad ohne Abfrage und Anker (IDs stehen in dieser App nur in der Abfrage); fremde Adressen nur als Host. */
export function plainPath(url, base = 'http://x') {
	try {
		const u = new URL(String(url ?? ''), base);
		const path = u.pathname.replace(/\/[a-z0-9]{15}(?=\/|$)/g, '/:id');
		return u.origin === new URL(base).origin || u.protocol === 'capacitor:' ? path : `${u.host}${path}`;
	} catch {
		return '';
	}
}

/** Erste Stelle im Stack als `datei:zeile` (ohne Adresse und Abfrage). */
export function stackPlace(stack) {
	const m = /(?:https?|capacitor):\/\/[^\s)]+?\/([^\s/?#):]+)(?:\?[^\s):]*)?:(\d+):\d+/.exec(String(stack ?? ''));
	return m ? `${m[1]}:${m[2]}` : '';
}

let errors = [];
/** Fehler merken: { type: 'error'|'promise'|'page'|'request', name, message, where, status, path, at }. */
export function noteError({ type = 'error', name = '', message = '', where = '', status = 0, path = '', at = new Date().toISOString() } = {}) {
	const e = { type: String(type).slice(0, 12), at: String(at).slice(0, 24), path: plainPath(path) };
	if (name) e.name = String(name).replace(/[^\w.]/g, '').slice(0, 40);
	if (message) e.message = scrubMessage(message);
	if (where) e.where = String(where).slice(0, 80);
	if (Number(status)) e.status = Number(status);
	errors = [...errors, e].slice(-MAX_ERRORS);
	return e;
}
export const recentErrors = () => errors.map((e) => ({ ...e }));
export const clearErrors = () => { errors = []; };

/** Fehler aus einem Error-Objekt (JS-Fehler, abgelehntes Promise, Antwort des Servers ohne ihren Inhalt). */
export function noteThrown(err, type, path) {
	const status = Number(err?.status) || 0;
	const isResponse = status > 0 || typeof err?.url === 'string';
	return noteError({
		type: isResponse ? 'request' : type,
		name: err?.name || (typeof err),
		// Antwort des Servers: nur Status und Pfad der Anfrage, nie `data`
		message: isResponse ? plainPath(err?.url || '') : (err?.message ?? String(err ?? '')),
		where: isResponse ? '' : stackPlace(err?.stack),
		status,
		path
	});
}

/** Einmal je Fenster: unbehandelte Fehler und abgelehnte Promises mitschreiben. */
export function installErrorLog(win = globalThis.window) {
	if (!win || win.__tlReportLog) return;
	win.__tlReportLog = true;
	win.addEventListener('error', (ev) => {
		if (!ev?.error && !ev?.message) return; // Ladefehler von Bildern u. Ä.
		noteError({ type: 'error', name: ev.error?.name || 'Error', message: ev.error?.message || ev.message, where: stackPlace(ev.error?.stack) || (ev.filename ? `${String(ev.filename).split('/').pop().split('?')[0]}:${ev.lineno || 0}` : ''), path: win.location?.pathname });
	});
	win.addEventListener('unhandledrejection', (ev) => noteThrown(ev?.reason, 'promise', win.location?.pathname));
}

// ——— Was mitgeht (rein) ———

const yes = (v) => !!v;
const count = (v) => Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
const short = (v, n = 40) => String(v ?? '').slice(0, n);
const oneOf = (v, list, other = '') => (list.includes(v) ? v : other);

/**
 * Baut `context` aus rohen Angaben; alles andere fällt weg. `tech`: Stand, Seite, Gerät. `state`: Zustand der App nur
 * als Ja/Nein, Anzahl bzw. feste Kennung. `errors`: schon bereinigte Einträge aus `recentErrors()`.
 */
export function buildContext({ tech = {}, state = {}, errors: list = [] } = {}) {
	const live = state.live || null;
	const out = {
		tech: {
			app: short(tech.app, 20),
			at: short(tech.at, 24),
			path: plainPath(tech.path),
			platform: oneOf(tech.platform, ['ios-app', 'pwa', 'web'], 'web'),
			ua: short(tech.ua, 300),
			lang: short(tech.lang, 12),
			screen: /^\d{2,5}×\d{2,5}$/.test(tech.screen || '') ? tech.screen : '',
			dpr: Math.round((Number(tech.dpr) || 0) * 100) / 100,
			theme: oneOf(tech.theme, ['studio', 'puls', 'klar']),
			mode: oneOf(tech.mode, ['light', 'dark']),
			own_colors: yes(tech.ownColors),
			reduced_motion: yes(tech.reducedMotion),
			online: yes(tech.online),
			sw: yes(tech.sw),
			notify: oneOf(tech.notify, ['granted', 'denied', 'default'], 'none')
		},
		errors: (Array.isArray(list) ? list : []).slice(-MAX_ERRORS),
		state: {
			update_ready: yes(state.updateReady),
			waiting_sessions: count(state.waitingSessions),
			failed_sessions: count(state.failedSessions),
			failed_status: (Array.isArray(state.failedStatus) ? state.failedStatus : []).map(count).slice(0, 5),
			waiting_activities: count(state.waitingActivities),
			waiting_photos: count(state.waitingPhotos),
			consent: oneOf(state.consent, ['ok', 'outdated', 'none'], 'none'),
			legacy: yes(state.legacy),
			e2e: yes(state.e2e),
			live: live ? {
				kind: oneOf(live.kind, ['kraft', 'ausdauer']),
				minutes: count(live.minutes),
				paused: yes(live.paused),
				ended: yes(live.ended),
				resting: yes(live.resting),
				blocks: count(live.blocks),
				budget: yes(live.budget)
			} : null
		}
	};
	// Passt es nicht in die Grenze des Servers, fallen erst die ältesten Fehler weg.
	while (out.errors.length && JSON.stringify(out).length > MAX_CONTEXT_BYTES) out.errors = out.errors.slice(1);
	return out;
}

const JA = (v) => (v ? 'ja' : 'nein');
const PLATFORM = { 'ios-app': 'iPhone-App', pwa: 'Web-App (installiert)', web: 'Browser' };
const CONSENT = { ok: 'erteilt', outdated: 'ältere Fassung', none: 'offen' };
const NOTIFY = { granted: 'erlaubt', denied: 'blockiert', default: 'nicht gefragt', none: 'nicht verfügbar' };
const ERR_TYPE = { error: 'Fehler', promise: 'Fehler', page: 'Seitenfehler', request: 'Anfrage' };

/** Für die Anzeige vor dem Senden: Gruppen mit Zeilen { label, value } – genau das, was `context` enthält. */
export function contextRows(ctx, { appText = (v) => v, timeText = (v) => v } = {}) {
	const t = ctx.tech;
	const s = ctx.state;
	const tech = [
		{ label: 'Stand der App', value: appText(t.app) || 'unbekannt' },
		{ label: 'Seite', value: t.path },
		{ label: 'Gerät', value: PLATFORM[t.platform] },
		{ label: 'Browser', value: t.ua },
		{ label: 'Bildschirm', value: [t.screen, t.dpr ? `${String(t.dpr).replace('.', ',')}-fach` : ''].filter(Boolean).join(', ') },
		{ label: 'Sprache', value: t.lang },
		{ label: 'Darstellung', value: [t.theme, t.mode === 'dark' ? 'dunkel' : t.mode === 'light' ? 'hell' : '', t.own_colors ? 'eigene Farben' : '', t.reduced_motion ? 'Bewegung reduziert' : ''].filter(Boolean).join(', ') },
		{ label: 'Netz', value: t.online ? 'online' : 'offline' },
		{ label: 'Offline-Speicher aktiv', value: JA(t.sw) },
		{ label: 'Mitteilungen', value: NOTIFY[t.notify] },
		{ label: 'Zeitpunkt', value: timeText(t.at) }
	].filter((r) => r.value);
	const state = [
		{ label: 'Neue Version bereit', value: JA(s.update_ready) },
		{ label: 'Wartende Einheiten', value: s.failed_sessions ? `${s.waiting_sessions}, davon ${s.failed_sessions} mit Fehler${s.failed_status.length ? ` (${s.failed_status.join(', ')})` : ''}` : String(s.waiting_sessions) },
		{ label: 'Wartende Aktivitäten', value: String(s.waiting_activities) },
		{ label: 'Wartende Fotos', value: String(s.waiting_photos) },
		{ label: 'Einwilligung', value: CONSENT[s.consent] },
		{ label: 'Konto vor dem 4.12.2026', value: JA(s.legacy) },
		{ label: 'Verschlüsselung', value: s.e2e ? 'an' : 'aus' },
		{ label: 'Laufende Einheit', value: s.live ? [s.live.kind === 'ausdauer' ? 'Ausdauer' : s.live.kind === 'kraft' ? 'Kraft' : 'ja', `${s.live.minutes}\u00a0min`, `${s.live.blocks} Blöcke`, s.live.paused ? 'pausiert' : '', s.live.resting ? 'in der Pause' : '', s.live.ended ? 'im Abschluss' : '', s.live.budget ? 'gekürzt' : ''].filter(Boolean).join(', ') : 'keine' }
	];
	const errs = ctx.errors.map((e) => ({
		label: `${ERR_TYPE[e.type] || 'Fehler'}${e.status ? ` ${e.status}` : ''}`,
		value: [e.name && e.type !== 'request' ? e.name : '', e.message, e.where, e.path ? `auf ${e.path}` : ''].filter(Boolean).join(' · ')
	}));
	return [
		{ title: 'Technik', rows: tech },
		{ title: 'Zustand der App', rows: state },
		{ title: 'Letzte Fehler', rows: errs, empty: 'Keine seit dem Öffnen der App.' }
	];
}

// ——— Prüfen und Senden ———

/** Prüft die Eingabe: null oder { field, text }. */
export function checkReport({ kind, text }) {
	if (!REPORT_KINDS.some((k) => k.key === kind)) return { field: 'kind', text: 'Bitte „Fehler“ oder „Idee“ wählen.' };
	const n = [...String(text ?? '').trim()].length;
	if (n === 0) return { field: 'text', text: 'Bitte kurz beschreiben, worum es geht.' };
	if (n > MAX_TEXT) return { field: 'text', text: `Bitte kürzen: höchstens ${MAX_TEXT} Zeichen, das sind ${n}.` };
	return null;
}

/** FormData wie die Route es erwartet; `image` = JPEG-Bytes (ArrayBuffer) oder null. */
export function reportForm({ kind, text, context = null, image = null }) {
	const fd = new FormData();
	fd.append('kind', kind);
	fd.append('text', String(text).trim());
	if (context) fd.append('context', JSON.stringify(context));
	if (image) fd.append('image', new Blob([image], { type: 'image/jpeg' }), 'bild.jpg');
	return fd;
}

/** Deutscher Text zu einem Fehler beim Senden (nie der rohe SDK-Text). */
export function reportErrorText(e) {
	const status = Number(e?.status) || 0;
	const data = e?.response?.data || e?.data?.data || {};
	const field = Object.values(data).find((x) => x && typeof x.message === 'string' && /^(report_|consent_)/.test(x.code || ''));
	if (field) return field.message;
	if (status === 0) return 'Keine Verbindung – nicht gesendet. Mit Netz noch einmal versuchen.';
	if (status === 401) return 'Nicht gesendet: Bitte neu anmelden.';
	if (status === 413) return 'Nicht gesendet: Das Bild ist zu groß.';
	if (status === 429) return 'Höchstens 10 Meldungen je Stunde – in einer Stunde noch einmal versuchen.';
	if (status >= 500) return 'Server gerade nicht erreichbar. In ein paar Minuten noch einmal versuchen.';
	return 'Nicht gesendet: Der Server hat die Meldung nicht angenommen. In ein paar Minuten noch einmal senden.';
}

export const sendReport = (report, { client = pb } = {}) => client.send('/api/report', { method: 'POST', body: reportForm(report) });
