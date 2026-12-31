import { dayKey } from './phase.js';
import { weekStart, weekdayMon } from './dates.js';
import { planOn, routineFor, isOptional } from './schedule.js';
import { weekSlots } from './today.js';
import { weekSummary } from './stats.js';
import { holidaySeason } from './holidays.js';
import { pauseNow, pauseSpans, breakAllowed, BREAK_MAX_DAYS, BREAK_BACK_DAYS, weekdayDay, shortDay } from './progressField.js';

// Pause einlegen (Wochenplanung neu, Lukas 20. 12. 2026, Konzept docs/konzepte/wochenplan-pause.md Abschnitte 3 und 4).
// Rein: zwei Vorschläge statt fünf Kacheln, eigener Zeitraum, eingefrorene Abzüge vom Soll und die Erkennung echter
// Ausfälle. Alle Regeln (G), von der App festgelegt.

const toDate = (k) => {
	const [y, m, d] = k.split('-').map(Number);
	return new Date(y, m - 1, d);
};
const add = (k, n) => {
	const d = toDate(k);
	d.setDate(d.getDate() + n);
	return dayKey(d);
};
const mondayOf = (k) => dayKey(weekStart(toDate(k)));
const days = (from, to) => Math.round((toDate(to) - toDate(from)) / 86400000) + 1;

/**
 * Termine im Zeitraum `from`–`to` nach dem Plan (mit Umplanen und Vorplanen): Anzahl je Art, Pflicht-Kraft und
 * Ausdauer-Minuten der Termine, die zum Soll zählen, pro Woche (Montag). `minutes(routine)` = Schätzung; `soll(routine)` =
 * Ausdauer-Minuten wie im Soll (`sollMinutes`, auch das Aufwärmen in Kraft-Routinen), fehlt es, zählt die Schätzung der Ausdauer-Termine.
 */
export function slotsIn({ from, to, plan = [], list = [], minutes = () => 0, soll = null }) {
	const out = { total: 0, kraft: 0, ausdauer: 0, weeks: {}, days: new Set() };
	for (let k = from; k <= to; k = add(k, 1)) {
		for (const e of planOn(plan, toDate(k))) {
			const r = routineFor(e, list);
			const kind = r?.kind || e.kind;
			out.total++;
			out.days.add(k);
			if (kind === 'kraft') out.kraft++;
			else out.ausdauer++;
			if (isOptional(e)) continue;
			const w = (out.weeks[mondayOf(k)] ||= { kraft: 0, zone2: 0 });
			if (kind === 'kraft') w.kraft++;
			const z = soll ? (r ? soll(r) : 0) : kind === 'kraft' ? 0 : r ? minutes(r) : 0;
			w.zone2 += Math.max(0, Math.round(Number(z) || 0));
		}
	}
	return out;
}

/** Eingefrorene Abzüge vom Soll für den Zeitraum (`off` der Pause). */
export const offFor = (ctx, from, to) => slotsIn({ ...ctx, from, to }).weeks;

/** „5 Termine: 3× Kraft, 2× Ausdauer“ bzw. „keine Termine“. */
export function slotsText(s) {
	if (!s.total) return 'Keine Termine';
	const parts = [s.kraft && `${s.kraft}× Kraft`, s.ausdauer && `${s.ausdauer}× Ausdauer`].filter(Boolean).join(', ');
	return `${s.total} ${s.total === 1 ? 'Termin' : 'Termine'}: ${parts}`;
}

/** Kurzer Zeitraum „Mo., 21.12. bis So., 27.12.“ */
export const spanText = (from, to) => (from === to ? weekdayDay(from) : `${weekdayDay(from)} bis ${weekdayDay(to)}`);
/** Für die Hauptaktion: „21.12. bis 27.12.“ */
export const spanShort = (from, to) => (from === to ? shortDay(from) : `${shortDay(from)} bis ${shortDay(to)}`);

/**
 * Ausgefallene Pflicht-Krafttermine der letzten 14 Tage vor heute (Abschnitt 4): Termin-Modell pro Woche, kein Termin
 * an pausierten Tagen und vor der Kontoerstellung; in früheren Wochen nur, wenn die Woche ihr Kraft-Soll (`goal`, mit
 * Pausen) verfehlt hat. → aufsteigende Liste YYYY-MM-DD.
 */
export function missedKraft({ entries = [], plan = [], list = [], now = new Date(), since = null, activities = [], goal, paused = () => false }) {
	const today = dayKey(now);
	const first = add(today, -BREAK_BACK_DAYS);
	const out = [];
	for (const back of [14, 7, 0]) {
		const at = toDate(add(today, -back));
		const week = weekSlots({ entries, plan, list, now: at, since, activities, paused });
		if (back && goal) {
			const [w] = weekSummary(entries, { goal, now: at, weeks: 1 });
			if (w && w.kraft >= w.kraftSoll) continue;
		}
		for (const d of week) {
			if (d.key < first || d.key >= today || paused(d.key)) continue;
			if (d.slots.some((s) => s.kind === 'kraft' && !s.bonus && !s.done)) out.push(d.key);
		}
	}
	return [...new Set(out)].sort();
}

/**
 * Tage der letzten 14 Tage vor heute mit einer Einheit oder zählenden Aktivität (Abschnitt 4: was trainiert wurde,
 * wird nie pausiert). → aufsteigende Liste YYYY-MM-DD.
 */
export function trainedDays({ entries = [], plan = [], list = [], now = new Date(), since = null, activities = [] }) {
	const today = dayKey(now);
	const first = add(today, -BREAK_BACK_DAYS);
	const out = new Set();
	for (const back of [14, 7, 0]) {
		for (const d of weekSlots({ entries, plan, list, now: toDate(add(today, -back)), since, activities })) {
			if (d.key >= first && d.key < today && (d.entries.length || d.acts.length)) out.add(d.key);
		}
	}
	return [...out].sort();
}

/** Liegt ein trainierter Tag im Zeitraum? */
export const hasTrained = (trained, from, to) => trained.some((k) => k >= from && k <= to);

const longerTo = (span, now) => {
	const cap = add(span.from, BREAK_MAX_DAYS - 1);
	const base = span.to < dayKey(now) ? dayKey(now) : span.to;
	const to = add(base, 7);
	return to <= cap ? to : cap > span.to ? cap : null;
};

/**
 * Die zwei Vorschläge (Abschnitt 3.2, erste zutreffende Lage gewinnt). ctx: { prog, now, plan, list, minutes, missed,
 * weekOpen (heute bis Sonntag noch offene Termine dieser Woche), trained (`trainedDays`) }.
 * → { lage: 'laeuft'|'ausgefallen'|'woche'|'naechste', span (laufende bzw. geplante Pause oder null),
 *     items: [{ id, title, from, to, count, kind: 'new'|'extend'|'end'|'drop', note }] } (höchstens zwei, nie ohne Termin)
 */
export function pauseSuggestions({ prog, now = new Date(), plan = [], list = [], minutes = () => 0, missed: missedAll = [], weekOpen = false, trained = [] }) {
	const today = dayKey(now);
	const count = (from, to) => slotsIn({ from, to, plan, list, minutes });
	const ok = (from, to) => breakAllowed(prog, from, to, now) && !hasTrained(trained, from, to) && count(from, to).total > 0;
	// nur Ausfälle nach dem letzten trainierten Tag: davor wurde trainiert, das bleibt ungepaust (G)
	const lastTrained = trained.filter((k) => k < today).at(-1);
	const missed = lastTrained ? missedAll.filter((k) => k > lastTrained) : missedAll;
	const item = (id, title, from, to, kind = 'new', note = '') => ({ id, title, from, to, kind, note, count: count(from, to) });
	const { current, next } = pauseNow(prog, now);
	const span = current || next;
	if (span) {
		const items = [];
		const openAgain = (from, to) => {
			const n = count(from, to).total;
			return n ? ` · ${n} ${n === 1 ? 'Termin' : 'Termine'} wieder offen` : '';
		};
		const to = longerTo(span, now);
		if (to && !pauseSpans(prog).some((p) => p.from > span.to && p.from <= to)) items.push(item('longer', '1 Woche länger', span.from, to, 'extend'));
		if (current) items.push({ ...item('end', 'Pause heute beenden', span.from, span.to, 'end'), note: `Ab heute gilt wieder dein Plan${openAgain(today, span.to)}` });
		else items.push({ ...item('drop', 'Geplante Pause löschen', span.from, span.to, 'drop'), note: `Dein Plan läuft weiter${openAgain(span.from, span.to)}` });
		return { lage: 'laeuft', span, items };
	}
	const season = holidaySeason(now);
	const mon = mondayOf(today);
	const nextMon = add(mon, 7);
	const sun = add(mon, 6);
	const wd = weekdayMon(toDate(today));
	let lage, list2;
	if (missed.length) {
		const lastMissed = missed.at(-1);
		const to = lastMissed >= mon ? add(today, -1) : add(mondayOf(lastMissed), 6);
		const note = `${missed.length}× Kraft ausgefallen`;
		lage = 'ausgefallen';
		list2 = [item('missed', 'Ausgefallenes pausieren', missed[0], to, 'new', note), item('week', 'Ab heute 1 Woche', today, add(today, 6))];
	} else if (wd <= 3 && weekOpen) {
		lage = 'woche';
		list2 = [item('rest', 'Rest dieser Woche', today, sun), season ? item('season', 'Über die Feiertage', today, season.to) : item('rest2', 'Rest dieser und nächste Woche', today, add(sun, 7))];
	} else {
		lage = 'naechste';
		list2 = [item('next', 'Nächste Woche', nextMon, add(nextMon, 6)), season ? item('season', 'Über die Feiertage', nextMon, season.to) : item('two', '2 Wochen ab Montag', nextMon, add(nextMon, 13))];
	}
	const items = list2.filter((i) => days(i.from, i.to) <= BREAK_MAX_DAYS && ok(i.from, i.to));
	return { lage, span: null, items };
}
