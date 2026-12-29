// Zeiträume im Verlauf (Paket 3, 24. 12. 2026): Woche, Monat, Jahr mit Blättern, Tageswerte für Kalender und
// Jahresbild, Trainingslast mit Ø 4 Wochen. Alles rein, aus den Einheiten und Aktivitäten, die der Verlauf schon lädt.
import { weekStart, isoWeek, weekMet, countsFor } from './stats.js';
import { briskExtra } from './brisk.js';
import { dayKey, pad2, serverDate } from './dates.js';
import { MONTH_NAMES, MONTH_SHORT } from './monthStats.js';

export const PERIOD_KINDS = ['woche', 'monat', 'jahr'];
export const PERIOD_OPTIONS = [{ key: 'woche', label: 'Woche' }, { key: 'monat', label: 'Monat' }, { key: 'jahr', label: 'Jahr' }];

const parse = (v) => (v instanceof Date ? v : serverDate(v));
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const thursday = (monday) => addDays(monday, 3);
const dm = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;

/** Montage der Wochen, deren Donnerstag die Bedingung erfüllt, ab dem Montag der Woche von `first` (A4, G). */
function weeksWhile(first, inside) {
	let mo = weekStart(first);
	if (!inside(thursday(mo))) mo = addDays(mo, 7);
	const out = [];
	while (inside(thursday(mo))) { out.push(mo); mo = addDays(mo, 7); }
	return out;
}
/** Wochen eines Monats: Eine Woche gehört zu dem Monat, in dem ihr Donnerstag liegt (wie die Kalenderwoche zum Jahr). */
export const weeksOfMonth = (y, m) => weeksWhile(new Date(y, m, 1), (t) => t.getFullYear() === y && t.getMonth() === m);
/** Kalenderwochen eines Jahres (52 oder 53). */
export const weeksOfYear = (y) => weeksWhile(new Date(y, 0, 1), (t) => t.getFullYear() === y);

/** Kennung des Zeitraums, in dem `d` liegt: Woche = Montag „2026-12-21“, Monat „2026-12“, Jahr „2026“. */
export function periodKey(kind, d) {
	if (kind === 'jahr') return String(d.getFullYear());
	if (kind === 'monat') return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
	return dayKey(weekStart(d));
}

/** Erster Tag des Zeitraums aus der Kennung; ungültig → null. */
function periodStart(kind, key) {
	const m = kind === 'jahr' ? /^(\d{4})$/.exec(key) : kind === 'monat' ? /^(\d{4})-(\d{2})$/.exec(key) : /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
	if (!m) return null;
	const d = new Date(Number(m[1]), m[2] ? Number(m[2]) - 1 : 0, m[3] ? Number(m[3]) : 1);
	if (Number.isNaN(d.getTime()) || (m[2] && d.getMonth() !== Number(m[2]) - 1)) return null;
	return kind === 'woche' ? weekStart(d) : d;
}

/**
 * Zeitraum zum Anzeigen und Blättern. `first` = Tag der ersten Einheit bzw. Aktivität (davor wird nicht geblättert).
 * Ungültige Kennungen und Zeiträume in der Zukunft fallen auf den laufenden zurück, Zeiträume vor `first` auf den ersten.
 * → { kind, key, current, start, end (ausschließlich), weeks: [Montage], title, sub, prev, next } – prev/next sind
 * Kennungen oder null (gesperrt).
 */
export function periodRange(kind, key, { now = new Date(), first = null } = {}) {
	const k = PERIOD_KINDS.includes(kind) ? kind : 'woche';
	const nowKey = periodKey(k, now);
	let start = periodStart(k, key || nowKey) || periodStart(k, nowKey);
	if (periodKey(k, start) > nowKey) start = periodStart(k, nowKey);
	if (first && periodKey(k, start) < periodKey(k, first)) start = periodStart(k, periodKey(k, first));
	const shift = (dir) => (k === 'jahr' ? new Date(start.getFullYear() + dir, 0, 1) : k === 'monat' ? new Date(start.getFullYear(), start.getMonth() + dir, 1) : addDays(start, 7 * dir));
	const end = shift(1);
	const y = start.getFullYear();
	const weeks = k === 'jahr' ? weeksOfYear(y) : k === 'monat' ? weeksOfMonth(y, start.getMonth()) : [start];
	const kw = (mo) => isoWeek(mo).week;
	const title = k === 'jahr' ? String(y) : k === 'monat' ? `${MONTH_NAMES[start.getMonth()]} ${y}` : `KW\u00a0${kw(start)}`;
	const sub = k === 'jahr' ? '' : k === 'monat'
		? (weeks.length ? `KW\u00a0${kw(weeks[0])}–${kw(weeks.at(-1))}` : '')
		: `${dm(start)}–${dm(addDays(start, 6))}${thursday(start).getFullYear() === now.getFullYear() ? '' : ` ${thursday(start).getFullYear()}`}`;
	const thisKey = periodKey(k, start);
	const firstKey = first ? periodKey(k, first) : thisKey;
	return {
		kind: k, key: thisKey, current: thisKey === nowKey, start, end, weeks, title, sub,
		prev: thisKey > firstKey ? periodKey(k, shift(-1)) : null,
		next: thisKey < nowKey ? periodKey(k, end) : null
	};
}

/** Zeitraum aus der Adresse (`z`, `d`); ohne bzw. mit ungültigen Werten die laufende Woche. */
export function parsePeriod(z, d, now = new Date()) {
	const kind = PERIOD_KINDS.includes(z) ? z : 'woche';
	const start = periodStart(kind, d || '');
	return { kind, key: start ? periodKey(kind, start) : periodKey(kind, now) };
}

/** Wörter zum Blättern: „Vorheriger Monat“, „Nächstes Jahr“. */
export const navLabel = (kind, dir) => ({
	woche: ['Vorherige Woche', 'Nächste Woche'], monat: ['Vorheriger Monat', 'Nächster Monat'], jahr: ['Vorheriges Jahr', 'Nächstes Jahr']
}[kind] || ['Zurück', 'Weiter'])[dir < 0 ? 0 : 1];

/**
 * Werte je Tag aus Einheiten und sonstigen Aktivitäten. `minutes` = Dauer aller Einheiten des Tags plus zählende
 * Aktivitäten (für das Jahresbild, A5), `ausdauer` wie in der Woche (Cardio-Minuten, zügig doppelt, zählende Aktivitäten).
 * → Map dayKey → { minutes, sessions, kraft, ausdauer, outside }
 */
export function dayTotals(entries = [], activities = []) {
	const out = new Map();
	const at = (d) => {
		const k = dayKey(d);
		if (!out.has(k)) out.set(k, { minutes: 0, sessions: 0, kraft: 0, ausdauer: 0, outside: 0 });
		return out.get(k);
	};
	for (const e of entries) {
		if (!countsFor(e)) continue;
		const t = at(parse(e.started));
		t.sessions += 1;
		if (e.kind === 'kraft') t.kraft += 1;
		t.minutes += Number(e.duration) || 0;
		t.ausdauer += (e.cardio || []).reduce((a, c) => a + (Number(c.minutes) || 0) + briskExtra(c), 0);
	}
	for (const a of activities || []) {
		const t = at(parse(a.started));
		t.outside += 1;
		if (!a.counts) continue;
		t.minutes += a.duration;
		t.ausdauer += a.duration * (a.brisk ? 2 : 1);
	}
	return out;
}

/** Summen über die Tage von `from` bis vor `to`. → { sessions, kraft, ausdauer, minutes, days } (days = Tage mit Einheit) */
export function sumDays(totals, from, to) {
	const sum = { sessions: 0, kraft: 0, ausdauer: 0, minutes: 0, days: 0 };
	for (let d = new Date(from); d < to; d = addDays(d, 1)) {
		const t = totals.get(dayKey(d));
		if (!t) continue;
		sum.sessions += t.sessions;
		sum.kraft += t.kraft;
		sum.ausdauer += t.ausdauer;
		sum.minutes += t.minutes;
		if (t.sessions) sum.days += 1;
	}
	return sum;
}

/**
 * „Soll erreicht in a von b Wochen“ (A20): gezählt werden Wochen mit einem Soll, abgeschlossene immer, die laufende
 * nur, wenn sie schon erreicht ist. `weeks` aus `weekSummary`, `nowStart` = Montag der laufenden Woche.
 */
export function metWeeks(weeks, nowStart) {
	const soll = weeks.filter((w) => (w.kraftSoll > 0 || w.soll > 0) && (w.start < nowStart || weekMet(w)));
	return { met: soll.filter(weekMet).length, of: soll.length };
}

// Jahresbild: Stufe nach Minuten des Tags, Grenzen von der App festgelegt (G, A5)
export const HEAT_STEPS = [30, 60, 90];
export const heatLevel = (minutes, sessions = 0) => (minutes > 0 || sessions > 0 ? 1 + HEAT_STEPS.filter((s) => minutes >= s).length : 0);

/**
 * Raster des Jahres: je Kalenderwoche eine Spalte mit sieben Tagen (Mo–So); Tage in der Zukunft tragen `future`.
 * → { weeks: [{ week (Montag als Schlüssel), days: [{ date, key, minutes, sessions, level, future, out }] }], months: [{ m, label, col }] } –
 * `col` = Spalte der Woche, in der der Monat beginnt (für die Monatsnamen über dem Raster).
 */
export function yearGrid(year, totals, now = new Date()) {
	const today = dayKey(now);
	// vom Montag der Woche mit dem 1.1. bis zur Woche mit dem 31.12.: jeder Tag des Jahres steht im Raster, Tage der
	// Nachbarjahre in den Randspalten tragen `out` und bleiben leer (die Kennzahlen zählen nach dem Kalender)
	const mondays = [];
	for (let mo = weekStart(new Date(year, 0, 1)); mo <= new Date(year, 11, 31); mo = addDays(mo, 7)) mondays.push(mo);
	const weeks = mondays.map((mo) => ({
		week: dayKey(mo),
		days: Array.from({ length: 7 }, (_, i) => {
			const date = addDays(mo, i);
			const key = dayKey(date);
			const out = date.getFullYear() !== year;
			const t = out ? null : totals.get(key);
			return { date, key, minutes: t?.minutes || 0, sessions: t?.sessions || 0, level: heatLevel(t?.minutes || 0, t?.sessions || 0), future: key > today, out };
		})
	}));
	const months = [];
	weeks.forEach((w, col) => {
		const th = thursday(w.days[0].date);
		const m = th.getFullYear() < year ? 0 : th.getFullYear() > year ? 11 : th.getMonth();
		if (!months.length || months.at(-1).m !== m) months.push({ m, label: MONTH_SHORT[m], col });
	});
	return { weeks, months };
}

/** Zeilen der Monatstabelle eines Jahres bis zum laufenden Monat. `weeksOf(y, m)` → `weekSummary`-Wochen des Monats. */
export function monthRows(year, totals, { now = new Date(), weeksOf = () => [] } = {}) {
	const last = year < now.getFullYear() ? 11 : now.getMonth();
	const nowStart = weekStart(now);
	const rows = [];
	for (let m = 0; m <= last; m++) {
		const sum = sumDays(totals, new Date(year, m, 1), new Date(year, m + 1, 1));
		rows.push({ m, key: `${year}-${pad2(m + 1)}`, label: MONTH_NAMES[m], ...sum, ...metWeeks(weeksOf(year, m), nowStart) });
	}
	return rows;
}

/** So viele Wochen vor der ersten gezeigten braucht der Ø, damit er dort schon über vier Wochen rechnet. */
export const TREND_LEAD = 3;

/**
 * Ø 4 Wochen der Trainingslast (G): Mittel der Woche und der drei davor, nur über Wochen mit Anstrengungsangabe; ein
 * Wert erst, sobald vier solche Wochen im übergebenen Zeitraum vorliegen und mindestens zwei davon im Fenster. Die laufende Woche bekommt keinen Wert (sie ist noch nicht zu Ende).
 * `weeks` aus `weekSummary` in zeitlicher Folge, `nowStart` = Montag der laufenden Woche.
 * → [{ date, week, value }] nur für Wochen mit Wert
 */
export function loadTrend(weeks, nowStart = null, n = 4) {
	const out = [];
	let rated = 0;
	weeks.forEach((w, i) => {
		if (w.rated > 0 && w.load > 0) rated += 1;
		if (nowStart && w.start >= nowStart) return;
		const win = weeks.slice(Math.max(0, i - n + 1), i + 1).filter((k) => k.rated > 0 && k.load > 0);
		if (rated < n || win.length < 2) return;
		out.push({ date: w.start, week: w.week, value: Math.round(win.reduce((a, k) => a + k.load, 0) / win.length) });
	});
	return out;
}
