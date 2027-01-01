// Kraftziel je Übung (Lukas 1. 1. 2027, Wahl 1 B, 2 A, 3 B): Stand, Texte und Formular zum Ziel aus `liftGoals.js`.
// Start, Stand und „Geschafft am“ rechnet die App aus den Einheiten, eine Korrektur dort zieht also von selbst nach.
// Keine Prognose, bis wann das Ziel erreicht ist (dafür fehlt eine fachliche Quelle).
import { int } from './liftGoals.js';
import { serverDate } from './dates.js';
import { isWork } from './sets.js';
import { numDe, round2, gridNext } from './num.js';
import { loadUnit } from './loadRef.js';
import { trackingOf } from './exercises.js';
import { LIMIT } from './edit.js';
import { REVIEW_BEFORE, reviewCandidates, readChecked } from './loadRefReview.js';
import { avoidedKeys, feierLocked, showAchievements } from './achieve.js';
import { celebrationAllowed } from './motion.js';
import { shoulderRise } from './tips.js';
import { shoulderEntries } from './stats.js';
import { asksShoulder } from './coach.js';

const NB = '\u00a0';
/** Ohne Routine und ohne frühere Sätze (G). */
const DEFAULT_REPS = 8;
const DEFAULT_SEC = 60;

/** Passt das Ziel zur Erfassungsart? Bei eigenen Übungen lässt sie sich ändern; ein unpassendes Ziel gilt als keines. */
export function goalFits(goal, tracking) {
	if (!goal) return false;
	if (tracking === 'time') return goal.sec > 0;
	if (tracking === 'bodyweight') return goal.reps > 0 && goal.kg == null;
	return goal.reps > 0 && (tracking === 'assisted' ? goal.kg >= 0 : goal.kg > 0);
}

/** Alte Gewichte mit ungeklärtem Bezug (L-E05) zählen fürs Ziel erst nach „Alte Einträge prüfen“. → Zeitpunkt oder 0 */
export const goalSince = (entries, ex, checked = readChecked()) => (reviewCandidates(entries, [ex], REVIEW_BEFORE, checked).length ? REVIEW_BEFORE : 0);

/** Zeile dazu an Karte und Formular. */
export const OLD_KG = 'Gewichte von vor dem 17.12. zählen, sobald du sie im Verlauf unter „Alte Einträge prüfen“ bestätigt hast.';

/** Was ein Satz zum Ziel beiträgt: kg (nur mit genug Wdh), Wdh oder Sekunden; null = zählt nicht. */
function valueOf(s, tracking, reps) {
	if (!isWork(s) || s.unsure) return null;
	if (tracking === 'time') return Number(s.seconds) > 0 ? Number(s.seconds) : null;
	if (!(s.reps > 0)) return null;
	if (tracking === 'bodyweight') return s.reps;
	if (s.reps < reps) return null;
	const kg = Number(s.kg) || 0;
	return tracking === 'assisted' || kg > 0 ? kg : null;
}

/**
 * Stand zum Ziel: `best` = bester Arbeitssatz mit mindestens den Ziel-Wdh (Gegengewicht: der leichteste), `first` = der
 * beste der ersten solchen Einheit, `left` = was fehlt, `pct` = Weg von `first` zum Ziel (0–1), `doneAt` = Start der
 * ersten Einheit, die es geschafft hat. Auffällige Sätze ohne „Stimmt“ zählen nicht (M-12, wie bei Bestwerten).
 */
export function goalState(goal, entries, key, tracking, { since = 0 } = {}) {
	const target = tracking === 'time' ? goal.sec : tracking === 'bodyweight' ? goal.reps : goal.kg;
	const down = tracking === 'assisted';
	const better = (a, b) => (down ? a < b : a > b);
	let first = null;
	let best = null;
	let doneAt = null;
	const list = (entries || []).map((e) => ({ e, at: +serverDate(e.started) })).filter((x) => x.e.imported || x.at >= since).sort((a, b) => a.at - b.at);
	for (const { e, at } of list) {
		let top = null;
		for (const s of e.sets || []) {
			if (s.key !== key) continue;
			const v = valueOf(s, tracking, goal.reps);
			if (v != null && (top == null || better(v, top))) top = v;
		}
		if (top == null) continue;
		first ??= top;
		if (best == null || better(top, best)) best = top;
		if (!doneAt && !better(target, top)) doneAt = new Date(at);
	}
	const span = first == null ? 0 : Math.abs(target - first);
	const pct = doneAt ? 1 : span ? Math.min(1, Math.abs(best - first) / span) : 0;
	return { target, first, best, left: best == null || doneAt ? 0 : round2(Math.abs(target - best)), pct, doneAt };
}

/** Wert mit Einheit: „62,5 kg“, „12 Wdh“, „45 s“; Gegengewicht 0 heißt „ohne Gegengewicht“. */
export function goalValue(v, tracking, unit = 'kg') {
	if (tracking === 'time') return `${v}${NB}s`;
	if (tracking === 'bodyweight') return `${v}${NB}Wdh`;
	return tracking === 'assisted' && v === 0 ? 'ohne Gegengewicht' : `${numDe(v)}${NB}${unit}`;
}

/** Das Ziel als Text: „80 kg × 8“, „12 Wdh“, „60 s“. */
export function goalText(goal, tracking) {
	if (tracking === 'time' || tracking === 'bodyweight') return goalValue(goal.sec ?? goal.reps, tracking);
	return `${goalValue(goal.kg, tracking)}${NB}×${NB}${goal.reps}`;
}

/** „Noch 17,5 kg“, Gegengewicht „Noch 10 kg weniger“. */
export const leftText = (st, tracking) => `Noch ${goalValue(st.left, tracking)}${tracking === 'assisted' ? ' weniger' : ''}`;

/** Satz im Formular, ab wann das Ziel geschafft ist. */
export function goalRule(goal, tracking, unit) {
	const what = tracking === 'time' ? `mindestens ${goal.sec}${NB}s lang ist`
		: tracking === 'bodyweight' ? `mindestens ${goal.reps}${NB}Wdh hat`
			: tracking === 'assisted' ? `${goal.kg ? `mit höchstens ${goalValue(goal.kg, tracking, unit)}` : 'ohne Gegengewicht'} mindestens ${goal.reps}${NB}Wdh hat`
				: `${goalValue(goal.kg, tracking, unit)} mit mindestens ${goal.reps}${NB}Wdh hat`;
	return `Geschafft, sobald ein Arbeitssatz ${what}.`;
}

/** Wdh bzw. Sekunden der Übung in einer Routine („8–12“ → 8), die erste gefundene; sonst null. */
export function routineReps(key, routines = []) {
	for (const r of routines) for (const b of Array.isArray(r.blocks) ? r.blocks : []) for (const it of b?.items || []) {
		const n = it?.exercise === key ? parseInt(it.reps, 10) : NaN;
		if (n > 0) return n;
	}
	return null;
}

/** Bester Arbeitssatz überhaupt für „Dein Bestwert“, gleiche Reihenfolge wie bei Bestwerten; null = noch keiner. */
export function bestSetOf(entries, key, tracking, { since = 0 } = {}) {
	const size = (s) => (tracking === 'time' ? [Number(s.seconds), 0] : tracking === 'bodyweight' ? [s.reps, 0] : [(tracking === 'assisted' ? -1 : 1) * (Number(s.kg) || 0), s.reps]);
	let top = null;
	for (const e of entries || []) {
		if (!e.imported && !(+serverDate(e.started) >= since)) continue;
		for (const s of e.sets || []) {
			if (s.key !== key || valueOf(s, tracking, 1) == null) continue;
			const [a, b] = size(s);
			if (!top || a > top.a || (a === top.a && b > top.b)) top = { a, b, s };
		}
	}
	if (!top) return null;
	return tracking === 'time' ? { sec: Number(top.s.seconds) } : tracking === 'bodyweight' ? { reps: top.s.reps } : { kg: Number(top.s.kg) || 0, reps: top.s.reps };
}

/**
 * Vorgewähltes Ziel: Wdh aus der Routine, sonst die des besten Satzes; der Wert rund 10 % über dem bisher Geschafften,
 * auf den Gewichtsschritt der Übung und mindestens einen Schritt (G, nur ein Startwert, keine Empfehlung).
 */
export function suggestGoal({ entries, key, tracking, step = 2.5, reps = null, since = 0 }) {
	const top = bestSetOf(entries, key, tracking, { since });
	if (tracking === 'time') return { sec: top ? Math.min(LIMIT.seconds, gridNext(top.sec, top.sec * 1.1, 5)) : reps || DEFAULT_SEC };
	if (tracking === 'bodyweight') return { reps: top ? Math.min(LIMIT.reps, gridNext(top.reps, top.reps * 1.1, 1)) : reps || DEFAULT_REPS };
	const n = reps || top?.reps || DEFAULT_REPS;
	const base = goalState({ kg: 0, reps: n }, entries, key, tracking, { since }).best;
	// mit so vielen Wdh noch nichts geschafft: das bisher schwerste Gewicht reicht als Ziel
	if (base == null) return { kg: top?.kg ?? null, reps: n };
	if (tracking === 'assisted' && base === 0) return { kg: 0, reps: Math.min(LIMIT.reps, Math.max(n, top.reps) + 1) };
	return { kg: tracking === 'assisted' ? Math.max(0, round2(base - gridNext(0, base * 0.1, step))) : Math.min(LIMIT.kg, gridNext(base, base * 1.1, step)), reps: n };
}

const digits = (v) => (/^\d+([.,]\d+)?$/.test(String(v ?? '').trim()) ? Number(String(v).trim().replace(',', '.')) : NaN);
/** Eingabe (Texte der Felder) → { goal } oder { error, field }. */
export function parseGoal({ kg, reps, sec }, tracking) {
	const bad = (field, error) => ({ error, field });
	if (tracking === 'time') {
		const s = digits(sec);
		return int(s, LIMIT.seconds) ? { goal: { sec: s } } : bad('sec', `Sekunden: ganze Zahl von 1 bis ${LIMIT.seconds}.`);
	}
	const n = digits(reps);
	if (tracking !== 'bodyweight') {
		const w = digits(kg);
		const assisted = tracking === 'assisted';
		if (!(w >= 0 && w <= LIMIT.kg) || (!assisted && round2(w) === 0)) return bad('kg', `${assisted ? 'Gegengewicht: 0' : 'Gewicht: über 0'} bis ${LIMIT.kg}${NB}kg.`);
		return int(n, LIMIT.reps) ? { goal: { kg: round2(w), reps: n } } : bad('reps', `Wdh: ganze Zahl von 1 bis ${LIMIT.reps}.`);
	}
	return int(n, LIMIT.reps) ? { goal: { reps: n } } : bad('reps', `Wdh: ganze Zahl von 1 bis ${LIMIT.reps}.`);
}

/**
 * Karte „Deine Ziele“ im Verlauf: je Übung mit passendem Ziel eine Zeile, offene zuerst (die nächsten am Ziel oben),
 * danach geschaffte (jüngste oben). Archivierte und unbekannte Übungen fehlen. → [{ key, name, tracking, unit, goal, …goalState }]
 */
export function goalRows(goals, entries, exercises, checked = readChecked()) {
	return Object.entries(goals || {})
		.map(([key, goal]) => ({ key, goal, ex: (exercises || []).find((e) => e.key === key) }))
		.filter(({ ex, goal }) => ex && !ex.archived && ex.kind === 'kraft' && goalFits(goal, trackingOf(ex)))
		.map(({ key, goal, ex }) => {
			const tracking = trackingOf(ex);
			return { key, name: ex.name, tracking, unit: loadUnit(ex, tracking), goal, ...goalState(goal, entries, key, tracking, { since: goalSince(entries, ex, checked) }) };
		})
		.sort((a, b) => !!a.doneAt - !!b.doneAt || (a.doneAt ? b.doneAt - a.doneAt : b.pct - a.pct) || a.name.localeCompare(b.name, 'de'));
}

/**
 * Ziele, die genau diese Einheit geschafft hat (Zusammenfassung, Lukas 1. 1. 2027): `entries` samt der Einheit, `started`
 * = ihr Start. War ein Ziel schon früher geschafft, zählt es nicht noch einmal. → [{ key, name, text }]
 */
export const goalsDoneBy = (goals, entries, exercises, started) => goalRows(goals, entries, exercises)
	.filter((r) => r.doneAt && +r.doneAt === +serverDate(started))
	.map((r) => ({ key: r.key, name: r.name, text: goalText(r.goal, r.tracking) }));

/** Stand einer Zeile: „62,5 von 80 kg“, ohne Satz mit genug Wdh „Ziel 80 kg × 8“, Gegengewicht „30 kg, Ziel 10 kg“. */
export function rowText(r) {
	if (r.best == null) return `Ziel ${goalText(r.goal, r.tracking)}`;
	if (r.tracking === 'assisted') return `${goalValue(r.best, r.tracking)}, Ziel ${goalValue(r.target, r.tracking)}`;
	return `${numDe(r.best)} von ${goalValue(r.target, r.tracking)}`;
}

/**
 * Welche geschafften Ziele in Gold stehen: wie bei Bestwerten nur mit „Erfolge zeigen“, ungedämpft (J3) und nicht bei
 * einer Übung unter „Meiden“. Der Text „Geschafft am …“ bleibt in jedem Fall. → key => bool
 */
export function goalGold(entries, exercises, prog) {
	const rated = shoulderEntries(entries || [], asksShoulder());
	const last = rated.reduce((a, e) => (!a || serverDate(e.started) > serverDate(a.started) ? e : a), null);
	const calm = !celebrationAllowed({ shoulder: last?.shoulder || 0, shoulderRise: !!shoulderRise(rated), locked: feierLocked() });
	return (key) => showAchievements(prog) && !calm && !avoidedKeys([key], exercises).size;
}
