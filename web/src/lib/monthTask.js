// Monatsaufgabe (Erfolge EF-5, Konzept docs/konzepte/erfolge.md G2 und Abschnitt „EF-5“; rein bis auf Importe, alle
// Regeln (G)): eine selbst gewählte Aufgabe je Monat (in ganzen Wochen, `taskMonth`) aus höchstens fünf Vorschlägen, alle aus dem eigenen Plan,
// nie über ihm. Gespeichert wird nur die Wahl am Konto (`progress.month` = { m: 'YYYY-MM', task, at, done? }); der
// Fortschritt wird aus den Einheiten gerechnet. Nicht geschafft endet sie still (kein „verfehlt“, keine Fehlerfarbe);
// geschafft wird sie einmal in der Zusammenfassung gefeiert wie ein Meilenstein. Nie in Mitteilungen, CSV, Health, Push.

import { weekSummary, weekStart, countsFor } from './stats.js';
import { isWork } from './sets.js';
import { dayKey } from './phase.js';
import { validMonth, MONTH_TASK_IDS } from './progressField.js';
import { isOptional } from './schedule.js';
import { RIR_ASK } from './cardline.js';

// Hinweise mit der Zahl aus dem Wochenplan des Monats (L-T37 mit L-V25): ohne Plan-Zahlen die allgemeine Fassung.
export const MONTH_TASKS = [
	{ id: 'kraft', title: 'Jede Woche das Kraft-Soll', hint: 'Jede Woche das Kraft-Soll wie im Plan.' },
	{ id: 'ausdauer', title: 'Jede Woche das Ausdauer-Soll', hint: 'Jede Woche das Ausdauer-Soll wie im Plan.' },
	{ id: 'anstrengung', title: 'Bei jeder Einheit die Anstrengung eintragen', hint: 'Bei jeder Einheit im Abschluss die Anstrengung angeben.' },
	{ id: 'reserve', title: 'Bei jedem Arbeitssatz die Reserve notieren', hint: `Nach jedem Arbeitssatz „${RIR_ASK}“ beantworten.` },
	{ id: 'neu', title: 'Eine neue Übung ausprobieren', hint: 'Eine neue Übung ausprobieren, z.\u00a0B. über „Tauschen“.' }
];
const NB = '\u00a0';
const most = (list) => {
	const n = {};
	for (const v of list) n[v] = (n[v] || 0) + 1;
	return Number(Object.keys(n).sort((a, b) => n[b] - n[a] || b - a)[0]) || 0;
};

/** Zahlen des Monats aus dem Plan: Kraft je Woche, Ausdauer-Minuten je Woche, Einheiten und Kraft im Monat. */
export function monthNumbers(m, ctx) {
	const weeks = monthWeekRows(m, ctx);
	return {
		kraft: most(weeks.map((w) => w.kraftSoll || 0).filter((x) => x > 0)),
		ausdauer: Math.round(most(weeks.map((w) => w.soll || 0).filter((x) => x > 0))),
		einheiten: (ctx.planDays || 0) * weeks.length,
		kraftTotal: weeks.reduce((a, w) => a + (w.kraftSoll || 0), 0)
	};
}

/** Hinweis einer Aufgabe mit konkreter Zahl („Jede Woche 2× Kraft wie im Plan.“). */
export function taskHint(id, n = {}) {
	if (id === 'kraft' && n.kraft > 0) return `Jede Woche ${n.kraft}×${NB}Kraft wie im Plan.`;
	if (id === 'ausdauer' && n.ausdauer > 0) return `Jede Woche ${n.ausdauer}${NB}min Ausdauer wie im Plan.`;
	if (id === 'anstrengung' && n.einheiten > 0) return `Bei ${n.einheiten} Einheiten im Abschluss die Anstrengung angeben.`;
	if (id === 'reserve' && n.kraftTotal > 0) return `Bei ${n.kraftTotal}×${NB}Kraft nach jedem Arbeitssatz „${RIR_ASK}“ beantworten.`;
	return taskOf(id)?.hint || '';
}
export const TASK_IDS = MONTH_TASK_IDS;
export const taskOf = (id) => MONTH_TASKS.find((t) => t.id === id) || null;

const NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** 'YYYY-MM' in Ortszeit. */
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/**
 * Monat, zu dem die laufende Woche gehört (ISO: ihr Donnerstag), als 'YYYY-MM'. Die Aufgabe zählt in ganzen Wochen
 * (`monthWeeks`); liefe sie nach dem Kalendermonat ab, wären Termine vom 1.–3. eines Monats nicht mehr zu schaffen
 * (Prüfung 23. 12. 2026, LOG2-01: Dezember 2026 reicht von Mo 30. 11. bis So 3. 1.).
 */
export function taskMonth(now = new Date()) {
	const mon = weekStart(now);
	return monthKey(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 3));
}
export const monthName = (m) => NAMES[Number(String(m).slice(5, 7)) - 1] || '';
export { validMonth };

/** Die Wahl dieses Monats (null = keine bzw. aus einem früheren Monat). */
export function currentChoice(prog, now = new Date()) {
	const c = validMonth(prog?.month);
	return c && c.m === taskMonth(now) ? c : null;
}

/** Wahl setzen (rein): neue Aufgabe für den laufenden Monat; `null` = Aufgabe beenden. */
export function chooseTask(prog, task, now = new Date()) {
	const out = { ...(prog || {}) };
	if (!task) delete out.month;
	else out.month = { m: taskMonth(now), task, at: now.toISOString() };
	return out;
}

/** Als gefeiert merken (rein); null = nichts zu tun. */
export function markMonthDone(prog, m, today = new Date()) {
	const c = validMonth(prog?.month);
	if (!c || c.m !== m || c.done) return null;
	return { ...prog, month: { ...c, done: dayKey(today) } };
}

/** Mondays der Wochen, die zum Monat gehören (ISO: der Donnerstag liegt im Monat). */
export function monthWeeks(m) {
	const [y, mo] = m.split('-').map(Number);
	const first = new Date(y, mo - 1, 1);
	const out = [];
	for (let d = weekStart(first); ; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) {
		const thu = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3);
		if (thu.getFullYear() > y || (thu.getFullYear() === y && thu.getMonth() > mo - 1)) break;
		if (thu.getMonth() === mo - 1) out.push(d);
	}
	return out;
}

const parse = (s) => new Date(String(s).replace(' ', 'T'));

/**
 * Wochen des Monats mit Soll und Ist (`weekSummary`), pausierte Wochen (Serie pausieren) zählen nicht (Pausen nie
 * bestrafen, Prinzip 2).
 */
function monthWeekRows(m, { entries, goal, activities, paused }) {
	const mons = monthWeeks(m);
	if (!mons.length) return [];
	const rows = weekSummary(entries, { goal, now: mons.at(-1), weeks: mons.length, activities });
	return rows.filter((w) => !paused?.(w));
}

/**
 * Fortschritt einer Aufgabe im Monat `m` bis `now` (rein): { value, target, done, over, unit, text }. `over` = nicht
 * mehr zu schaffen (still, nur intern). ctx: { entries, goal, activities, paused, tracking (key → Erfassungsart),
 * planDays (zählende Einträge im Wochenplan) }.
 */
export function taskProgress(task, m, ctx, now = new Date()) {
	const { entries = [], planDays = 0, tracking = () => 'weight_reps' } = ctx;
	const thisWeek = weekStart(now).getTime();
	if (task === 'kraft' || task === 'ausdauer') {
		const rows = monthWeekRows(m, ctx).filter((w) => (task === 'kraft' ? w.kraftSoll > 0 : w.soll > 0));
		const met = rows.filter((w) => (task === 'kraft' ? w.kraft >= w.kraftSoll : w.zone2 >= w.soll));
		const over = rows.some((w) => w.start.getTime() < thisWeek && !met.includes(w));
		const target = rows.length;
		return { value: met.length, target, done: target > 0 && met.length === target, over, text: `${met.length} von ${target} ${target === 1 ? 'Woche' : 'Wochen'}` };
	}
	// Gezählt wird im selben Raster wie das Ziel: Einheiten in den Wochen des Monats, ohne pausierte Wochen (LOG2-01).
	const weeks = monthWeekRows(m, ctx);
	const weekEnd = (w) => new Date(w.start.getFullYear(), w.start.getMonth(), w.start.getDate() + 7).getTime();
	const inWeeks = (e) => {
		const t = parse(e.started).getTime();
		return weeks.some((w) => t >= w.start.getTime() && t < weekEnd(w));
	};
	const mine = entries.filter((e) => inWeeks(e) && parse(e.started) <= now && countsFor(e)); // leere zählen nirgends
	if (task === 'anstrengung') {
		const target = planDays * weeks.length;
		const ok = mine.filter((e) => Number(e.rpe) >= 1).length;
		const over = ok < mine.length;
		return { value: ok, target, done: target > 0 && !over && ok >= target, over, text: `${Math.min(ok, target)} von ${target} Einheiten` };
	}
	if (task === 'reserve') {
		const target = weeks.reduce((a, w) => a + (w.kraftSoll || 0), 0);
		const rated = (s) => Number(s.rpe) >= 1 || !!s.failure;
		const sessions = mine.map((e) => (e.sets || []).filter((s) => isWork(s) && tracking(s.key) !== 'time')).filter((l) => l.length);
		const ok = sessions.filter((l) => l.every(rated)).length;
		const over = ok < sessions.length;
		return { value: ok, target, done: target > 0 && !over && ok >= target, over, text: `Kraft ${Math.min(ok, target)} von ${target}` };
	}
	if (task === 'neu') {
		const start = monthWeeks(m)[0] || new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1);
		const known = new Set(entries.filter((e) => parse(e.started) < start).flatMap((e) => (e.sets || []).filter(isWork).map((s) => s.key)));
		const fresh = [...new Set(mine.flatMap((e) => (e.sets || []).filter(isWork).map((s) => s.key)))].filter((k) => !known.has(k));
		return { value: fresh.length ? 1 : 0, target: 1, done: fresh.length > 0, over: false, keys: fresh, text: fresh.length ? 'geschafft' : 'noch offen' };
	}
	return null;
}

/** Vorschläge für den Monat (höchstens fünf, alle aus dem eigenen Plan): nur mit Soll bzw. Trainingstagen. */
export function offerTasks(m, ctx) {
	const weeks = monthWeekRows(m, ctx);
	const kraft = weeks.some((w) => w.kraftSoll > 0);
	const ausdauer = weeks.some((w) => w.soll > 0);
	const ok = { kraft, ausdauer, anstrengung: (ctx.planDays || 0) > 0 && weeks.length > 0, reserve: kraft, neu: kraft };
	const n = monthNumbers(m, ctx);
	return MONTH_TASKS.filter((t) => ok[t.id]).map((t) => ({ ...t, hint: taskHint(t.id, n) }));
}

/**
 * Zeile im Verlauf (rein): { state 'choose'|'open'|'done', m, name, task, progress, fresh } bzw. null.
 * `choose` = noch keine Wahl in diesem Monat („Neue Monatsaufgabe wählen?“, wenn es im Vormonat eine gab).
 */
export function monthRow(prog, ctx, now = new Date()) {
	const m = taskMonth(now);
	const choice = currentChoice(prog, now);
	if (!choice) {
		if (!offerTasks(m, ctx).length) return null;
		const before = validMonth(prog?.month);
		return { state: 'choose', m, name: monthName(m), again: !!before };
	}
	const p = taskProgress(choice.task, m, ctx, now);
	const t = taskOf(choice.task);
	// einmal geschafft und gefeiert (`done`) bleibt geschafft, auch wenn eine spätere Zählregel weniger zählt
	return { state: p?.done || choice.done ? 'done' : 'open', m, name: monthName(m), task: t && { ...t, hint: taskHint(t.id, monthNumbers(m, ctx)) }, progress: p };
}

/**
 * Beim Speichern einer Einheit (rein): geschafft durch diese Einheit und noch nicht gefeiert → { m, title }, sonst null.
 * `before`/`after` = Einheiten ohne bzw. mit ihr.
 */
export function monthCelebration({ prog, before, after, ctx, now = new Date() }) {
	const choice = currentChoice(prog, now);
	if (!choice || choice.done) return null;
	const a = taskProgress(choice.task, choice.m, { ...ctx, entries: after }, now);
	const b = taskProgress(choice.task, choice.m, { ...ctx, entries: before }, now);
	if (!a?.done || b?.done) return null;
	return { m: choice.m, task: choice.task, title: taskOf(choice.task).title };
}

/** Zählende Einträge im Wochenplan (ohne „Bonus“): Trainings je Woche laut Plan. */
export const planDaysOf = (plan = []) => (Array.isArray(plan) ? plan.filter((e) => !isOptional(e)).length : 0);
