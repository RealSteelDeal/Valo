import { serverDate } from './dates.js';
import { countsFor } from './stats.js';
import { median } from './duration.js';
import { routineFor } from './schedule.js';

// Übliche Trainingszeit je Wochentag (Lukas 1. 1. 2027, „1 A“): Startest du am selben Wochentag meist deutlich neben der
// Planzeit, fragt „Deine neue Woche“ am Termin, ob die Uhrzeit immer gelten soll. Grenzen (G), von der App festgelegt.
export const MIN_OFF_MIN = 45;
export const MIN_STARTS = 4;
const LAST_STARTS = 8; // nur die letzten Starte, damit eine neue Gewohnheit zählt
const WINDOW_DAYS = 84;
const STEP = 15;

const WEEKLY = ['Sonntags', 'Montags', 'Dienstags', 'Mittwochs', 'Donnerstags', 'Freitags', 'Samstags'];
/** „Montags“ */
export const weeklyWord = (day) => WEEKLY[day];

export const toMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export const toTime = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * Übliche Startzeit „17:30“ (auf Viertelstunden) zum Plan-Eintrag oder null: mindestens `MIN_STARTS` zählende Einheiten
 * derselben Art am selben Wochentag mehr als `MIN_OFF_MIN` daneben, alle auf derselben Seite, und der Median ebenso.
 * Wann die Planzeit zuletzt geändert wurde, weiß die App nicht: Nach einer bewussten Änderung kann die Frage einmal kommen.
 * Zwei Termine gleicher Art am selben Tag: nicht zuzuordnen, keine Frage.
 */
export function usualTime(entry, { plan = [], list = [], entries = [], now = new Date() } = {}) {
	if (!entry) return null;
	const kindOf = (e) => routineFor(e, list)?.kind || e.kind;
	const kind = kindOf(entry);
	if (plan.filter((e) => e?.day === entry.day && kindOf(e) === kind).length > 1) return null;
	const from = now.getTime() - WINDOW_DAYS * 864e5;
	const starts = entries
		.filter((e) => countsFor(e) === kind)
		.map((e) => serverDate(e.started))
		.filter((d) => d.getDay() === entry.day && +d >= from && d <= now)
		.sort((a, b) => a - b)
		.slice(-LAST_STARTS)
		.map((d) => d.getHours() * 60 + d.getMinutes());
	const planned = toMin(entry.time);
	const mid = starts.length ? median(starts) : planned;
	const side = Math.sign(mid - planned);
	if (Math.abs(mid - planned) <= MIN_OFF_MIN || starts.filter((m) => side * (m - planned) > MIN_OFF_MIN).length < MIN_STARTS) return null;
	return toTime(Math.min(Math.round(mid / STEP) * STEP, 1440 - STEP));
}

// „So lassen“ gilt je Wochentag, Art und Planzeit auf diesem Gerät, bis die übliche Zeit sich wieder deutlich ändert.
const KEY = 'tl-usual-time';
const slotKey = (e) => `${e.day}|${e.kind}|${e.time}`;
function readKept() {
	try {
		const o = JSON.parse(localStorage.getItem(KEY));
		return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
	} catch { return {}; }
}
export function keepTime(entry, usual) {
	try { localStorage.setItem(KEY, JSON.stringify({ ...readKept(), [slotKey(entry)]: usual })); } catch { /* voll oder gesperrt */ }
}
export function isKept(entry, usual) {
	const old = readKept()[slotKey(entry)];
	return typeof old === 'string' && /^\d{2}:\d{2}$/.test(old) && Math.abs(toMin(old) - toMin(usual)) <= MIN_OFF_MIN;
}
