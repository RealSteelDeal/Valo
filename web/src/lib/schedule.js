import { dayKey, weekStart } from './dates.js';

// Wochenplan (users.notify.plan): welcher Tag mit welcher Routine, und ob er zum Wochen-Soll zählt.
// Einträge alter Clients haben nur `kind`; dann gilt die erste Routine dieser Art und „Bonus“ bei Ausdauer.

/** Routine eines Plan-Eintrags: gespeicherte `routine`, sonst (fehlt, unbekannt, archiviert) die erste aktive mit gleicher Art. */
export function routineFor(entry, list = []) {
	if (!entry) return null;
	const active = list.filter((r) => r && !r.archived);
	return (entry.routine && active.find((r) => r.id === entry.routine)) || active.find((r) => r.kind === entry.kind) || null;
}

/** Bonus-Eintrag (zählt nicht zum Soll). Ohne Angabe wie früher: der Ausdauertag ist Bonus. */
export const isOptional = (entry) => (typeof entry?.optional === 'boolean' ? entry.optional : entry?.kind === 'ausdauer');

/** Erster Eintrag (früheste Uhrzeit) am Wochentag von `date`, sonst null. */
export function planForDay(plan = [], date = new Date()) {
	const day = date.getDay();
	return plan.filter((e) => e?.day === day).sort((a, b) => String(a.time).localeCompare(String(b.time)))[0] || null;
}

const DAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
/** Wochentage Montag zuerst (0 = Sonntag am Ende). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const dayShort = (day) => DAY_SHORT[day] ?? '';

const byTime = (a, b) => String(a.time).localeCompare(String(b.time));

/** Alle Einträge eines Wochentags, früheste Uhrzeit zuerst (Altdaten können mehrere haben). */
export const dayEntries = (plan = [], day) => plan.filter((e) => e?.day === day).sort(byTime);

/** Plan mit genau `entry` an seinem Wochentag (null = Ruhetag an `day`); ersetzt alle Einträge dieses Tags. */
export function setDay(plan = [], day, entry) {
	const rest = plan.filter((e) => e?.day !== day);
	return entry ? [...rest, { ...entry, day }] : rest;
}

/** Wochentage (Montag zuerst), an denen die Routine geplant ist, als Kurzform: „Mo, Fr“. */
export function routineDays(plan = [], routine, list = [], name = dayShort) {
	if (!routine) return '';
	return WEEK_ORDER.filter((d) => routineFor(dayEntries(plan, d)[0], list)?.id === routine.id).map(name).join(', ');
}

/** Wochentage (0 = So, in Wochenreihenfolge Mo–So), an denen `routine` geplant ist; leer = nicht im Wochenplan. */
export const routineWeekdays = (plan = [], routine, list = []) =>
	routine ? WEEK_ORDER.filter((d) => routineFor(dayEntries(plan, d)[0], list)?.id === routine.id) : [];

/** Ohne die Tage, an denen `routineId` geplant ist (Routine gelöscht → Ruhetag). */
export const withoutRoutine = (plan = [], routineId, list = []) => plan.filter((e) => routineFor(e, list)?.id !== routineId);

const DEFAULT_TIME = '16:00';
/** Tage, an die „Ganzkörper A/B“ die beiden Routinen legt: Montag A, Freitag B. */
export const AB_WEEKDAYS = [1, 5];
const WED = 3;

/**
 * Vorschlag nach dem Anlegen von „Ganzkörper A/B“: Montag → `a`, Freitag → `b` (Uhrzeit des bisherigen
 * Eintrags, sonst 16:00; zählt zum Soll). Hat der Mittwoch eine Ausdauer-Routine, zählt er mit
 * `wedCounts` zum Soll (sonst Bonus). Andere Tage bleiben. Liefert { plan, changes: [{ day, before, after }],
 * wednesday } – `before`/`after` sind Routinen (null = Ruhetag), `wednesday` der Ausdauer-Eintrag am Mittwoch oder null.
 */
export function abPlan(plan = [], list = [], a, b, { wedCounts = true } = {}) {
	let next = plan;
	const changes = [];
	AB_WEEKDAYS.forEach((day, i) => {
		const r = i ? b : a;
		const entries = dayEntries(plan, day);
		const before = entries[0] || null;
		const same = entries.length === 1 && routineFor(before, list)?.id === r.id && !isOptional(before);
		if (same) return;
		next = setDay(next, day, { day, time: before?.time || DEFAULT_TIME, kind: 'kraft', routine: r.id, optional: false });
		changes.push({ day, before: before && routineFor(before, list), after: r, time: before?.time || DEFAULT_TIME, counts: true });
	});
	const wed = dayEntries(plan, WED)[0] || null;
	const wr = routineFor(wed, list);
	const wednesday = wr?.kind === 'ausdauer' ? wed : null;
	if (wednesday && isOptional(wednesday) === wedCounts) {
		next = setDay(next, WED, { day: WED, time: wednesday.time, kind: 'ausdauer', routine: wr.id, optional: !wedCounts });
		changes.push({ day: WED, before: wr, after: wr, time: wednesday.time, counts: wedCounts });
	}
	return { plan: next, changes, wednesday };
}

// Woche umplanen (8. 12. 2026): Eine einmalige Änderung steht im Plan-Eintrag als `once` = { week: Montag
// YYYY-MM-DD, day: 0–6 } (nur in dieser Woche an einem anderen Tag) bzw. { week, skip: true } (diese Woche
// ausgelassen). Der Wochenplan selbst bleibt; Soll, Plan-Check und Editor lesen weiter `day`. Ältere Clients und das
// Go-Backend vor diesem Stand reichen das Feld unverändert durch. Ein ungültiges `once` wird ignoriert, nie der
// Eintrag verworfen.
/** Montag der Woche von `date` (Ortszeit) als YYYY-MM-DD. */
export function mondayKey(date = new Date()) {
	return dayKey(weekStart(date));
}

/** Einmalige Änderung des Eintrags für die Woche `week` (Montag): { skip: true } | { day } | null. */
export function onceFor(entry, week) {
	const o = entry?.once;
	if (!o || typeof o !== 'object' || o.week !== week) return null;
	if (o.skip === true) return { skip: true };
	return Number.isInteger(o.day) && o.day >= 0 && o.day <= 6 ? { day: o.day } : null;
}

// Vorplanen (Wochen-Ritual, 20. 12. 2026): `ahead` = [{ week, day?, skip?, budget?, time? }] im Plan-Eintrag hält Änderungen
// für kommende Wochen (höchstens `AHEAD_MAX`, vergangene fallen beim nächsten Schreiben weg). `once` gilt vor `ahead`
// (ältere Clients schreiben nur `once`). `budget` = Minuten für „Wenig Zeit“ in dieser Woche (startet gekürzt),
// `time` = Uhrzeit nur in dieser Woche (1. 1. 2027, `TermOn` in Go; ältere Stände zeigen die geplante). Ältere
// Clients und Server reichen das Feld durch; ein ungültiger Eintrag wird ignoriert.
export const AHEAD_MAX = 8;
const AHEAD_WEEK = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const validBudget = (b) => (Number.isInteger(b) && b >= 15 && b <= 180 ? b : null);

/** Eintrag aus `ahead` für die Woche `week` (Montag) oder null. */
function aheadItem(entry, week) {
	const list = Array.isArray(entry?.ahead) ? entry.ahead : [];
	return list.find((a) => a && typeof a === 'object' && AHEAD_WEEK.test(a.week) && a.week === week) || null;
}

/** Vorgeplante Änderung des Eintrags für `week`: { skip: true } | { day?, time? } | null (ohne Zeitbudget). */
export function aheadFor(entry, week) {
	const a = aheadItem(entry, week);
	if (!a) return null;
	if (a.skip === true) return { skip: true };
	const out = {};
	if (Number.isInteger(a.day) && a.day >= 0 && a.day <= 6) out.day = a.day;
	if (typeof a.time === 'string' && HHMM.test(a.time)) out.time = a.time;
	return Object.keys(out).length ? out : null;
}

/** Zeitbudget (Minuten) des Eintrags in der Woche `week` oder null. */
export const budgetFor = (entry, week) => validBudget(aheadItem(sourceEntry(entry), week)?.budget);

/** Änderung für `week` nach `once` und `ahead`. */
export const changeFor = (entry, week) => onceFor(entry, week) || aheadFor(entry, week);

/**
 * Plan mit der vorgeplanten Änderung `change` ({ day } | { skip: true } | { budget } | { time } | Kombination, null = keine) am
 * Eintrag `entry` für die Woche `week`. Vergangene Wochen (vor `now`) fallen weg, höchstens `AHEAD_MAX` bleiben.
 */
export function withAhead(plan = [], entry, week, change, now = new Date()) {
	const src = sourceEntry(entry);
	const cur = mondayKey(now);
	return plan.map((e) => {
		if (e !== src) return e;
		const { ahead, ...rest } = e;
		let list = (Array.isArray(ahead) ? ahead : []).filter((a) => a && AHEAD_WEEK.test(a?.week) && a.week >= cur && a.week !== week);
		list = list.sort((a, b) => (a.week < b.week ? -1 : 1));
		if (change) {
			const item = { week };
			if (change.skip === true) item.skip = true;
			else if (Number.isInteger(change.day) && change.day !== e.day) item.day = change.day;
			if (!item.skip && HHMM.test(change.time || '') && change.time !== e.time) item.time = change.time;
			if (validBudget(change.budget)) item.budget = change.budget;
			// die neue Änderung bleibt immer; über der Grenze fällt die fernste andere Woche weg
			if (Object.keys(item).length > 1) list = [...list.slice(0, AHEAD_MAX - 1), item].sort((a, b) => (a.week < b.week ? -1 : 1));
		}
		list = list.slice(0, AHEAD_MAX);
		return list.length ? { ...rest, ahead: list } : rest;
	});
}

/**
 * Einträge am Kalendertag `date` nach den einmaligen Änderungen seiner Woche, früheste Uhrzeit zuerst: verschobene
 * stehen am neuen Tag bzw. zur neuen Uhrzeit (Kopie mit `movedFrom` bzw. `timeFrom`, der gespeicherte Eintrag über
 * `sourceEntry`), ausgelassene fehlen.
 */
export function planOn(plan = [], date = new Date()) {
	const week = mondayKey(date);
	const day = date.getDay();
	const out = [];
	for (const e of plan) {
		if (!e) continue;
		const o = changeFor(e, week);
		if (o?.skip) continue;
		const target = o?.day ?? e.day;
		const time = o?.time ?? e.time;
		if (target !== day) continue;
		if (target === e.day && time === e.time) out.push(e);
		else {
			const copy = { ...e, day, time, ...(target !== e.day ? { movedFrom: e.day } : {}), ...(time !== e.time ? { timeFrom: e.time } : {}) };
			Object.defineProperty(copy, 'src', { value: e, enumerable: false });
			out.push(copy);
		}
	}
	return out.sort(byTime);
}
/** Gespeicherter Eintrag zu einem Eintrag aus `planOn`. */
export const sourceEntry = (e) => e?.src || e;

/** Plan mit der einmaligen Änderung `change` ({ day } bzw. { skip: true }, null = keine) am Eintrag `entry` für `week`. */
export function withOnce(plan = [], entry, week, change) {
	const src = sourceEntry(entry);
	return plan.map((e) => {
		if (e !== src) return e;
		const { once, ...rest } = e;
		return change ? { ...rest, once: { week, ...change } } : rest;
	});
}

/** Plan, in dem `entry` in der Woche `week` wieder wie geplant steht (Tag, Uhrzeit, nicht ausgelassen); das Zeitbudget bleibt. */
export function resetWeek(plan = [], entry, week, now = new Date()) {
	const budget = budgetFor(entry, week);
	const src = sourceEntry(entry);
	const i = plan.indexOf(src);
	const next = src?.once?.week === week ? withOnce(plan, src, week, null) : plan;
	return aheadFor(src, week) ? withAhead(next, next[i], week, budget ? { budget } : null, now) : next;
}
