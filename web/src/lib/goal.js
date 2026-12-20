import { pb } from './pb.js';
import { userField } from './userField.js';
import { weekStart, legacyZone2Soll, KRAFT_SOLL } from './stats.js';
import { dayKey, phaseAt, cachedPhaseLog, pendingPhaseLog, dropPendingPhase, validPhaseLog } from './phase.js';
import { routineFor, isOptional } from './schedule.js';
import { fromLegacy, isRoutine, routines, cachedCatalog } from './data.js';
import { cardioMinutes } from './routine.js';
import { readNotify } from './notify.js';
import { isLegacyAccount } from './legacy.js';

// Wochen-Soll als Verlauf am Konto (users.goal_log): [{ from: Montag YYYY-MM-DD, kraft, zone2 }].
// Ein Eintrag gilt ab seinem Montag bis zum nächsten. Neu geschrieben wird er nach dem Speichern von Wochenplan
// oder Routine (refreshGoal) und einmal für Einträge vor „ein Topf“ beim Laden von Start bzw. Plan mit frisch geholtem
// Katalog (`adoptPlanGoal`), nie aus dem Cache, damit ein veralteter Stand kein Soll setzt. Vergangene Wochen bleiben immer, wie sie waren.

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** Gültige Einträge, nach Datum sortiert, Werte gerundet. */
export function validGoalLog(log) {
	if (!Array.isArray(log)) return [];
	return log
		.filter((e) => e && typeof e.from === 'string' && ISO.test(e.from) && num(e.kraft) && num(e.zone2))
		.map((e) => ({ from: e.from, kraft: Math.round(e.kraft), zone2: Math.round(e.zone2), ...(e.auto === true ? { auto: true } : {}) }))
		.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

export const goalLog = userField('goal_log', [], validGoalLog);

export const sameGoal = (a, b) => !!a && !!b && a.kraft === b.kraft && a.zone2 === b.zone2;

/** Eintrag, der in der Woche von `date` gilt (letzter mit from ≤ Montag), sonst null. */
export function goalEntryAt(log, date) {
	const k = dayKey(weekStart(date));
	let g = null;
	for (const e of validGoalLog(log)) if (e.from <= k) g = e;
	return g;
}

/**
 * Soll der Woche von `date`. Ohne passenden Eintrag (Konto vor den Routinen) wie früher:
 * 2 Krafttage und 2 × cardio_min der Phase, die damals galt – nur für Bestandskonten (`legacy`, Vorgabe: das
 * angemeldete Konto). Ein neues Konto ohne Eintrag (Onboarding „Später“) hat kein Soll (Korrektur A8, wie Go).
 */
export function goalAt(log, date, { templates = [], phaseLog = [], legacy = isLegacyAccount(pb.authStore.record) } = {}) {
	const g = goalEntryAt(log, date);
	if (g) return { kraft: g.kraft, zone2: g.zone2 };
	if (!legacy) return { kraft: 0, zone2: 0 };
	return { kraft: KRAFT_SOLL, zone2: legacyZone2Soll(templates, phaseAt(phaseLog, date)) };
}

/** Für weekSummary: Wochenstart → Soll, mit dem Rückfall aus Vorlagen und Phasen-Log. */
export const goalOf = (log, templates) => {
	const fallback = { templates, phaseLog: cachedPhaseLog() };
	return (start) => goalAt(log, start, fallback);
};

/** Montag, ab dem das Soll der Woche von `date` gilt (null im Rückfall). */
export function goalSince(log, date) {
	const g = goalEntryAt(log, date);
	if (!g) return null;
	const [y, m, d] = g.from.split('-').map(Number);
	return new Date(y, m - 1, d);
}

/** Einträge ohne Änderung zum Vorgänger fallen weg. */
const compact = (log) => log.filter((e, i) => i === 0 || !sameGoal(log[i - 1], e));

/**
 * Neues Log mit `goal` ab der Woche von `now`: Einträge ab diesem Montag werden ersetzt; gleicht
 * das Soll dem Vorgänger, entsteht kein Eintrag (ein Eintrag dieser Woche fällt dann weg).
 */
export function withGoal(log, goal, now = new Date(), { auto = false } = {}) {
	const from = dayKey(weekStart(now));
	const before = validGoalLog(log).filter((e) => e.from < from);
	return sameGoal(before.at(-1), goal) ? before : [...before, { from, kraft: goal.kraft, zone2: goal.zone2, ...(auto ? { auto: true } : {}) }];
}

/**
 * Letzter Soll-Eintrag, den eine Planänderung geschrieben hat. `auto: true` = nur nachgerechnet (`adoptPlanGoal`, UX-Prüfung
 * 14. 12. 2026): gilt als Soll, ist aber keine Änderung am Plan und setzt „Plan aktualisieren“ und Tipps nicht zurück.
 */
export const lastPlanGoal = (log) => (Array.isArray(log) ? [...log].reverse().find((e) => e && !e.auto) : undefined);

/**
 * Soll aus dem Wochenplan: nur Einträge, die nicht Bonus sind. kraft = Anzahl der Tage mit einer
 * Kraft-Routine, zone2 = Ausdauer-Minuten dieser Routinen (alle Cardio-Blöcke, seit 7. 12. 2026). Vorlagen im Format 1 werden mit
 * `phaseKey` umgerechnet (Rückfall offline, bevor die eigenen Routinen angelegt sind).
 */
/** Ausdauer-Minuten einer Routine fürs Soll (wie `goalFromPlan`: Cardio-Minuten, auch das Aufwärmen in Kraft-Routinen). */
export const sollMinutes = (r, { phaseKey = 'a', exercises = [] } = {}) => (r ? cardioMinutes(isRoutine(r) ? r : fromLegacy(r, phaseKey, exercises)) : 0);

export function goalFromPlan(plan, list, { phaseKey = 'a', exercises = [] } = {}) {
	let kraft = 0;
	let zone2 = 0;
	for (const e of plan || []) {
		if (isOptional(e)) continue;
		const r = routineFor(e, list);
		if (!r) continue;
		if (r.kind === 'kraft') kraft++;
		zone2 += sollMinutes(r, { phaseKey, exercises });
	}
	return { kraft, zone2: Math.round(zone2) };
}

/**
 * Nach dem Speichern von Wochenplan oder Routine: Soll neu aus dem Plan berechnen und ab dieser
 * Woche festhalten, wenn es sich ändert. Liefert { goal, changed }.
 */
export function refreshGoal({ plan = readNotify().plan, templates = cachedCatalog().templates, exercises = cachedCatalog().exercises, now = new Date(), auto = false } = {}) {
	const list = routines(templates);
	if (!list.length) return { goal: null, changed: false }; // Katalog noch nicht geladen: kein Soll aus dem Nichts
	const fallback = { templates, phaseLog: cachedPhaseLog() };
	const goal = goalFromPlan(plan, list, { phaseKey: phaseAt(fallback.phaseLog, now), exercises });
	const log = goalLog.get();
	if (sameGoal(goalAt(log, now, fallback), goal)) return { goal, changed: false };
	goalLog.set(withGoal(log, goal, now, { auto }));
	return { goal, changed: true };
}

/**
 * Start und Plan zeigen dasselbe Soll (Prüfung 14. 12. 2026, S1): Stammt das Soll der laufenden Woche aus der Zeit vor
 * „ein Topf“ (7. 12. 2026, damals ohne Aufwärmen) oder ist es ein krummes Ausdauer-Soll von vor `FIVE_STEP`, gilt ab
 * dieser Woche das Soll des Wochenplans.
 * Nur mit frisch vom Server geholtem Katalog (`fresh`) und nach dem Abgleich des Kontofelds.
 */
export const ONE_POT = '2026-12-07';
// Ausdauer in 5er-Schritten (Lukas 20. 12. 2026, Migration `cardio_five`): ein krummes Soll von davor (28 min Zone 2 →
// z. B. 76 min) folgt einmal dem Plan mit den gerundeten Routinen
export const FIVE_STEP = '2026-12-21';
export async function adoptPlanGoal(fresh, { now = new Date(), plan = readNotify().plan } = {}) {
	if (!fresh) return { goal: null, changed: false };
	await goalLog.sync();
	// Nur Soll-Einträge aus der Zeit vor „ein Topf“: ein später gespeichertes Soll bleibt, wie es ist
	const g = goalEntryAt(goalLog.get(), now);
	if (!g || (g.from >= ONE_POT && !(g.from < FIVE_STEP && g.zone2 % 5))) return { goal: null, changed: false };
	return refreshGoal({ plan, templates: fresh.templates, exercises: fresh.exercises, now, auto: true });
}

/**
 * Ein offline gewählter Phasenwechsel eines früheren App-Stands wurde nie hochgeladen: einmal als
 * Soll übernommen (Krafttage wie bisher, Zone 2 = 2 × cardio_min der Phase), danach verworfen.
 * Braucht Netz (frisches goal_log) und die Vorlagen mit Phasen; sonst beim nächsten Start.
 */
export async function adoptPendingPhase(templates = cachedCatalog().templates) {
	const local = pendingPhaseLog();
	if (!local) return false;
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
	const uid = pb.authStore.isValid ? pb.authStore.record?.id : null;
	if (!uid || !legacyZone2Soll(templates, 'a')) return false;
	let rec;
	try { rec = await pb.collection('users').getOne(uid, { fields: 'goal_log,phase_log' }); } catch { return false; }
	if (!pb.authStore.isValid || pb.authStore.record?.id !== uid) return false;
	const server = validPhaseLog(rec.phase_log);
	const key = (e) => `${e.from}|${e.phase}`;
	const onServer = new Set(server.map(key));
	const onLocal = new Set(local.map(key));
	// Woche des jüngsten Unterschieds; die Phase dort ist die lokal gewählte.
	const changed = [...local.filter((e) => !onServer.has(key(e))), ...server.filter((e) => !onLocal.has(key(e)))].map((e) => e.from).sort().at(-1);
	if (changed) {
		const [y, m, d] = changed.split('-').map(Number);
		const monday = weekStart(new Date(y, m - 1, d));
		const base = goalLog.pending() ? goalLog.get() : validGoalLog(rec.goal_log);
		const fallback = { templates, phaseLog: server };
		const goal = { kraft: goalAt(base, monday, fallback).kraft, zone2: legacyZone2Soll(templates, phaseAt(local, monday)) };
		const from = dayKey(monday);
		const next = compact(validGoalLog([...base.filter((e) => e.from !== from), { from, ...goal }]));
		if (JSON.stringify(next) !== JSON.stringify(base)) goalLog.set(next);
	}
	dropPendingPhase();
	return !!changed;
}
