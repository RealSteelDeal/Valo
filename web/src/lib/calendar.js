// Kalender beim Planen (Lukas 1. 1. 2027, „2 B“ und „3 A“): Die iPhone-App liest über das native Modul „Calendar“
// (EventKit) nur, wann du belegt bist. Titel, Orte und Teilnehmer verlassen das Modul nicht, die Zeiten bleiben im
// Speicher dieser Seite: nichts davon wird gespeichert, hochgeladen oder protokolliert. Im Browser gibt es keinen Zugang.
import { hasPlugin, nativePlugin } from './platform.js';
import { toMin, toTime } from './usualTime.js';

const KEY = 'tl-calendar';

// (G) Abstand zu einem Kalendertermin und Tageszeiten, in denen die App etwas vorschlägt
export const GAP_MIN = 15;
const STEP = 15;
export const DAY_FROM = 6 * 60;
export const DAY_TO = 22 * 60;

async function plugin() {
	if (globalThis.__tlCalendar) return globalThis.__tlCalendar;
	return hasPlugin('Calendar') ? nativePlugin('Calendar') : null;
}
export const calendarSupported = () => !!globalThis.__tlCalendar || hasPlugin('Calendar');

/** 'on' | 'off' (ausgeschaltet oder „Später“) | '' (noch nie gefragt). */
export function calendarChoice() {
	try {
		const v = localStorage.getItem(KEY);
		return v === 'on' || v === 'off' ? v : '';
	} catch { return ''; }
}
export function setCalendarChoice(on) {
	try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* voll oder gesperrt */ }
}

const AUTH = ['granted', 'denied', 'prompt'];
const authOf = (r) => (AUTH.includes(r?.auth) ? r.auth : 'unknown');
/** Freigabe 'granted' | 'prompt' | 'denied' | 'unknown'; löst nie einen Dialog aus. */
export async function calendarAuth() {
	try { return authOf(await (await plugin())?.status()); } catch { return 'unknown'; }
}
/** Freigabe anfragen, nur aus einem Tipp nach der Erklärung. */
export async function requestCalendar() {
	try { return authOf(await (await plugin())?.request()); } catch { return 'unknown'; }
}

/** Belegte Zeiten zwischen zwei Zeitpunkten, zusammengefasst; null, wenn der Kalender nicht lesbar ist. */
export async function busyTimes(from, to) {
	try {
		const p = await plugin();
		if (!p) return null;
		return mergeBusy((await p.busy({ from: +from, to: +to }))?.busy);
	} catch { return null; }
}

/** Überlappende und direkt anschließende Zeiten zusammenfassen: [{ start, end }] in Millisekunden. */
export function mergeBusy(list) {
	const out = [];
	const ok = (Array.isArray(list) ? list : []).map((b) => ({ start: Number(b?.start), end: Number(b?.end) })).filter((b) => Number.isFinite(b.start) && b.end > b.start);
	for (const b of ok.sort((x, y) => x.start - y.start)) {
		const last = out.at(-1);
		if (last && b.start <= last.end) last.end = Math.max(last.end, b.end);
		else out.push(b);
	}
	return out;
}

/** Belegte Zeiten am Kalendertag von `date` (eine Einheit über Mitternacht prüft nur ihren ersten Tag) in Minuten der Ortszeit (Uhrzeit, auch am Tag der Zeitumstellung). */
function busyOn(busy, date) {
	const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
	const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
	const clock = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
	return busy.filter((b) => b.start < +next && b.end > +day)
		.map((b) => ({ start: b.start <= +day ? 0 : clock(b.start), end: b.end >= +next ? 1440 : clock(b.end) }));
}

/**
 * Überschneidung eines Termins mit dem Kalender (rein) oder null: { from, to, free }. `free` = nächste freie Uhrzeit am
 * selben Tag mit `GAP_MIN` Abstand, erst danach, sonst davor; null ohne Lücke. `taken` = andere Trainings-Termine des
 * Tags [{ time, minutes }], sie begrenzen nur den Vorschlag. Vor `now` schlägt die App nichts vor.
 */
export function clashOf({ date, time, minutes, busy = [], taken = [], now = new Date() }) {
	const len = Math.max(minutes || 0, STEP);
	const start = toMin(time);
	const day = busyOn(busy, date);
	const hit = day.find((b) => b.start < start + len && b.end > start);
	if (!hit) return null;
	const blocks = [...day, ...taken.map((t) => ({ start: toMin(t.time), end: toMin(t.time) + Math.max(t.minutes || 0, STEP) }))].sort((a, b) => a.start - b.start);
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const first = new Date(date.getFullYear(), date.getMonth(), date.getDate()) <= today ? Math.max(DAY_FROM, now.getHours() * 60 + now.getMinutes()) : DAY_FROM;
	const fits = (at) => at >= first && at + len <= DAY_TO && blocks.every((b) => at >= b.end + GAP_MIN || at + len <= b.start - GAP_MIN);
	const up = (m) => Math.ceil(m / STEP) * STEP;
	const down = (m) => Math.floor(m / STEP) * STEP;
	const after = blocks.map((b) => up(b.end + GAP_MIN)).filter((at) => at > start && fits(at)).sort((a, b) => a - b)[0];
	const before = blocks.map((b) => down(b.start - GAP_MIN - len)).filter((at) => at < start && fits(at)).sort((a, b) => b - a)[0];
	const free = after ?? before;
	return { from: hit.start, to: hit.end, late: hit.start > start, free: free == null ? null : toTime(free) };
}

/** „Belegt bis 17:30, Vorschlag 17:45“ · „Belegt ab 17:00, an dem Tag keine Lücke“ */
export function clashText(c) {
	const when = c.late ? `ab ${toTime(c.from)}` : c.to >= 1440 ? 'bis zum Abend' : `bis ${toTime(c.to)}`;
	return `Belegt ${when}, ${c.free ? `Vorschlag ${c.free}` : 'an dem Tag keine Lücke'}`;
}
