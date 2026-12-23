import { outsideMet } from './energy.js';
import { rangeError } from './fieldCheck.js';

// Sonstige Aktivitäten außerhalb des Studios (Paket 4, P4-1; Konzept koerper-p4.md 3.1): Arten, Intensität, Prüfung,
// WHO-Zählung und Texte. Rein, ohne Server und Speicher.

export const ACTIVITY_TYPES = [
	{ key: 'gehen', label: 'Gehen' },
	{ key: 'rad', label: 'Radfahren' },
	{ key: 'laufen', label: 'Laufen' },
	{ key: 'schwimmen', label: 'Schwimmen' },
	{ key: 'wandern', label: 'Wandern' },
	{ key: 'sonstiges', label: 'Sonstiges' }
];

// Ankertexte nach der relativen Skala der WHO 2020 [6] (Glossar: leicht 2–4, mittel 5–6, anstrengend 7–8 von 10);
// die Kurzbeschreibung vor der Klammer ist eine Setzung (G).
export const INTENSITIES = [
	{ key: 'leicht', label: 'leicht', anchor: 'Puls und Atmung kaum erhöht (etwa 2–4 von 10)' },
	{ key: 'mittel', label: 'mittel', anchor: 'spürbar anstrengend (etwa 5–6 von 10)' },
	{ key: 'anstrengend', label: 'anstrengend', anchor: 'deutlich anstrengend (etwa 7–8 von 10)' }
];

export const ACTIVITY_LIMIT = { minutes: 600, note: 500 };
// Strecke (G): zwei Nachkommastellen; Schwimmen in kurzen Bahnen, sonst bis 500 km.
export const kmRange = (type) => (type === 'schwimmen' ? [0.05, 20] : [0.1, 500]);
export const DEFAULT_MINUTES = 30; // (G)
export const DEFAULT_INTENSITY = 'mittel'; // (G)

export const activityLabel = (type) => ACTIVITY_TYPES.find((t) => t.key === type)?.label ?? 'Aktivität';
export const intensityOf = (key) => INTENSITIES.find((i) => i.key === key) ?? null;

/** MET-Eintrag der Aktivität (Art × Stufe) aus dem Compendium; null bei „Sonstiges“. */
export const activityMet = (type, intensity) => outsideMet(type, intensity);

/**
 * Zählt die Aktivität zu den 150 min der WHO? [6]: mittlere Intensität ab 3 MET (absolute Skala). Ohne MET-Eintrag
 * („Sonstiges“) gilt die relative Skala: erst ab „mittel“. Kurze Abschnitte zählen mit („bouts of any duration“).
 */
export function countsForWho({ type, intensity } = {}) {
	if (!intensityOf(intensity)) return false;
	const m = activityMet(type, intensity);
	if (m) return m.met >= 3;
	return type === 'sonstiges' && intensity !== 'leicht';
}

export const WHO_YES = 'Zählt zur Ausdauer.';
export const WHO_NO = 'Zählt nicht zur Ausdauer: erst ab mittlerer Anstrengung.';
/** Erklärung im Info-Knopf an der Zeile (seit 7. 12. 2026 zählen diese Minuten auch zum Ausdauer-Soll). */
export const WHO_DOUBLE = 'Zählt doppelt zur Ausdauer.';
export const WHO_WHY = 'Zählt zur Ausdauer ab mittlerer Anstrengung (WHO); „Sonstiges“ ab „mittel“; „anstrengend“ zählt doppelt.';
/** „anstrengend“ zählt seit 15. 12. 2026 doppelt zum Soll (gleiche Regel wie `isBriskActivity` in brisk.js). */
export const whoLine = (a) => (!countsForWho(a) ? WHO_NO : a.intensity === 'anstrengend' ? WHO_DOUBLE : WHO_YES);

/** Compendium-Codes für „Wie wird gerechnet?“: aufsteigend; zwei Einträge sind zwei Werte, kein Bereich dazwischen. */
export const metCodes = (codes = []) => {
	const list = [...codes].sort();
	return list.length > 1 ? `Codes ${list.slice(0, -1).join(', ')} und ${list.at(-1)}` : `Code ${list[0] ?? ''}`;
};

/** Zahl aus einer Eingabe mit Komma oder Punkt; leer → null, ungültig → NaN. */
export function parseNumber(v) {
	const s = String(v ?? '').trim().replace(',', '.');
	if (!s) return null;
	return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

const pad = (n) => String(n).padStart(2, '0');
/** ISO bzw. PocketBase-Datum → Wert für <input type="datetime-local"> in Ortszeit. */
export function toLocalInput(iso) {
	const d = iso instanceof Date ? iso : new Date(String(iso).replace(' ', 'T'));
	if (Number.isNaN(d.getTime())) return '';
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Vorgabe für den Start: jetzt minus Dauer, auf 5 min abgerundet (Konzept 3.1.1; Rundung wie beim Nachtragen, G). */
export function defaultStart(minutes, now = Date.now()) {
	const m = Number.isInteger(minutes) && minutes > 0 ? minutes : DEFAULT_MINUTES;
	return toLocalInput(new Date(Math.floor((now - m * 60000) / 300000) * 300000));
}

/** Neues Formular: Dauer 30 min, Start über `defaultStart`. */
export function newActivityForm(now = Date.now()) {
	return { type: '', started: defaultStart(DEFAULT_MINUTES, now), duration_min: String(DEFAULT_MINUTES), km: '', avg_hr: '', intensity: DEFAULT_INTENSITY, note: '' };
}

const fmtKm = (km) => (km ? String(Math.round(km * 100) / 100).replace('.', ',') : '');

/** Server-Datensatz bzw. Warteschlangen-Eintrag → Formular. */
export const activityToForm = (a) => ({
	type: a.type || '',
	started: toLocalInput(a.started),
	duration_min: String(a.duration_min ?? ''),
	km: fmtKm(Number(a.km) || 0),
	avg_hr: Number(a.avg_hr) > 0 ? String(a.avg_hr) : '',
	intensity: a.intensity || DEFAULT_INTENSITY,
	note: a.note || ''
});

/**
 * Fehler je Feld ({} = gültig). Wie beim Nachtragen: Start nicht in der Zukunft, Ende höchstens 5 min nach jetzt,
 * Dauer ganze 1–600 min. Strecke optional mit höchstens zwei Nachkommastellen, Ø Puls optional 30–230 /min (wie in der
 * Einheit, L-E04/L-E40), Notiz bis 500 Zeichen.
 */
export function validateActivity(form, now = Date.now()) {
	const err = {};
	if (!ACTIVITY_TYPES.some((t) => t.key === form.type)) err.type = 'Bitte eine Art wählen.';
	if (!intensityOf(form.intensity)) err.intensity = 'Bitte eine Anstrengung wählen.';
	const dur = parseNumber(form.duration_min);
	if (!Number.isInteger(dur) || dur < 1 || dur > ACTIVITY_LIMIT.minutes) err.duration_min = `Ganze Minuten zwischen 1 und ${ACTIVITY_LIMIT.minutes}.`;
	const started = form.started ? new Date(form.started).getTime() : NaN;
	if (Number.isNaN(started)) err.started = 'Datum und Startzeit fehlen.';
	else if (started > now) err.started = 'Liegt in der Zukunft.';
	else if (Number.isInteger(dur) && started + dur * 60000 > now + 5 * 60000) err.started = 'Endet in der Zukunft.';
	const km = parseNumber(form.km);
	if (km !== null) {
		const [lo, hi] = kmRange(form.type);
		const fmt = (v) => String(v).replace('.', ',');
		const twoPlaces = /^\d+([.,]\d{1,2})?$/.test(String(form.km).trim());
		if (Number.isNaN(km) || !twoPlaces || km < lo || km > hi) err.km = `Strecke ${fmt(lo)}–${fmt(hi)}\u00a0km, höchstens zwei Nachkommastellen.`;
	}
	const hr = rangeError(form.avg_hr, 'pulse');
	if (hr) err.avg_hr = hr;
	if (String(form.note ?? '').length > ACTIVITY_LIMIT.note) err.note = `Höchstens ${ACTIVITY_LIMIT.note} Zeichen.`;
	return err;
}

/** Formular → Felder für Server und Warteschlange (Start als ISO, Strecke und Puls 0 = keine Angabe). */
export function activityFromForm(form) {
	return {
		started: new Date(form.started).toISOString(),
		duration_min: parseNumber(form.duration_min),
		type: form.type,
		intensity: form.intensity,
		km: parseNumber(form.km) ?? 0,
		avg_hr: Math.round(parseNumber(form.avg_hr) ?? 0),
		note: String(form.note ?? '').trim()
	};
}

/** Kurzzeile für Listen: „45 min · mittel · 14,5 km · Ø Puls 142“. */
export function activityLine(a) {
	const km = Number(a.km) || 0;
	const hr = Number(a.avg_hr) || 0;
	return [`${a.duration_min}\u00a0min`, intensityOf(a.intensity)?.label, km ? `${fmtKm(km)}\u00a0km` : '', hr ? `Ø Puls ${hr}` : ''].filter(Boolean).join(' · ');
}

/** Tag und Uhrzeit wie bei den Einheiten in /einheiten: „Do., 3.12. · 17:30“. */
export function activityWhen(started) {
	const d = started instanceof Date ? started : new Date(String(started).replace(' ', 'T'));
	return `${d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' })} · ${d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })}`;
}

// Wartende Einträge tragen ISO mit „T“, Server-Einträge ein Leerzeichen: nach Zeit sortieren, nicht als Text (LOG2-02)
const startedMs = (a) => Date.parse(String(a?.started || '').replace(' ', 'T')) || 0;

/**
 * Zuletzt genutzte Arten (L-V14), neueste zuerst, ohne Doppelte. items: Aktivitäten mit `type` und `started`.
 * Die Seite stellt sie im Raster nach vorn und wählt die erste vor (Zusatz „zuletzt“ am Chip).
 */
export function recentTypes(items = [], max = 3) {
	const out = [];
	for (const a of [...items].sort((x, y) => startedMs(y) - startedMs(x))) {
		if (a?.type && ACTIVITY_TYPES.some((t) => t.key === a.type) && !out.includes(a.type)) out.push(a.type);
		if (out.length >= max) break;
	}
	return out;
}
