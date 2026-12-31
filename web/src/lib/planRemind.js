import { userField, mergeKeys } from './userField.js';
import { dayKey } from './phase.js';
import { weekStart } from './dates.js';
import { planOn, isOptional, mondayKey } from './schedule.js';
import { isoWeek } from './stats.js';

// Erinnerung „Woche planen“ (users.plan_remind, Wochenplanung neu, Lukas 20. 12. 2026, D4): { on, mode, day, time, done }.
// mode 'review' hängt sie als Satz an den Wochenrückblick (So 19:00; ist der Rückblick aus, kommt sie zur selben Zeit
// allein), 'day' kommt am gewählten Tag (Sa, So oder Mo) zur gewählten Zeit. `done` = Montag der zuletzt im Ritual
// festgelegten Woche. Eigenes Kontofeld, weil saveNotify unbekannte Schlüssel in `notify` verwirft (wie weigh_remind).
// Gleiche Regeln wie ParsePlanRemind und planDue in backend/push/weekplan.go. Alle Regeln (G).

/** Vorgabe: an, mit dem Rückblick (D4). */
export const PLAN_REMIND_DEFAULT = Object.freeze({ on: true, mode: 'review', day: 0, time: '19:00', done: '' });
/** Wählbare Tage, Reihenfolge der Chips. */
export const PLAN_REMIND_DAYS = [[6, 'Sa'], [0, 'So'], [1, 'Mo']];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Tolerant wie ParsePlanRemind in Go: falscher Wert = Vorgabe. */
export function validPlanRemind(v) {
	const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	return {
		on: o.on !== false,
		mode: o.mode === 'day' ? 'day' : 'review',
		day: [0, 1, 6].includes(o.day) ? o.day : PLAN_REMIND_DEFAULT.day,
		time: typeof o.time === 'string' && HHMM.test(o.time) ? o.time : PLAN_REMIND_DEFAULT.time,
		done: typeof o.done === 'string' && YMD.test(o.done) ? o.done : ''
	};
}

export const planRemind = userField('plan_remind', { ...PLAN_REMIND_DEFAULT }, validPlanRemind, { merge: mergeKeys });

/** Montag der Woche, die eine Planung zu `now` meint: am Montag diese, sonst die nächste (PlanWeek in Go). */
export function planWeek(now = new Date()) {
	const d = weekStart(now);
	if (now.getDay() !== 1) d.setDate(d.getDate() + 7);
	return d;
}

const DAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** Termine der Woche ab `monday` ohne pausierte Tage: [{ day: 'Mo', word: 'Kraft' | 'Ausdauer' | 'Bonus' }]. */
function weekTerms(plan, monday, paused) {
	const out = [];
	for (let i = 0; i < 7; i++) {
		const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
		if (paused(dayKey(d))) continue;
		for (const e of planOn(plan, d)) out.push({ day: DAY_SHORT[d.getDay()], word: e.kind === 'ausdauer' ? (isOptional(e) ? 'Bonus' : 'Ausdauer') : 'Kraft' });
	}
	return out;
}

/**
 * Termine der Woche ab `monday` ohne pausierte Tage: „Mo Kraft · Mi Ausdauer · Sa Bonus“ und Anzahl (PlanDays in Go).
 * Nur Tag und Art, nie Routinennamen.
 */
export function planDaysText(plan = [], monday, paused = () => false) {
	const list = weekTerms(plan, monday, paused);
	return { text: list.map((x) => `${x.day} ${x.word}`).join(' · '), n: list.length };
}

/** Ausblick im Wochenrückblick, nach Art gebündelt: „Mo und Fr Kraft, Mi Ausdauer“; '' ohne Termin (WeekAhead in Go). */
export function weekAheadText(plan = [], monday, paused = () => false) {
	const list = weekTerms(plan, monday, paused);
	return ['Kraft', 'Ausdauer', 'Bonus'].map((word) => {
		const days = [...new Set(list.filter((x) => x.word === word).map((x) => x.day))];
		return days.length ? `${[days.slice(0, -1).join(', '), days.at(-1)].filter(Boolean).join(' und ')} ${word}` : '';
	}).filter(Boolean).join(', ');
}

/**
 * Soll die Planung für die Woche ab `monday` erinnern? Nicht, wenn aus, schon festgelegt, ganz pausiert oder ohne
 * Termin (planDue in Go). → { text, n, kw } oder null.
 */
export function planDue(pr, plan, monday, paused = () => false) {
	const v = validPlanRemind(pr);
	const key = mondayKey(monday);
	if (!v.on || v.done === key) return null;
	let all = true;
	for (let i = 0; i < 7 && all; i++) all = !!paused(dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));
	if (all) return null;
	const { text, n } = planDaysText(plan, monday, paused);
	return n ? { text, n, kw: isoWeek(monday).week } : null;
}

/** Heute letzter Pausentag, morgen gilt wieder der Plan (PauseEndsToday in Go). */
export function pauseEndsToday(paused, day) {
	const tomorrow = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
	return !!paused(dayKey(day)) && !paused(dayKey(tomorrow));
}

/**
 * Kurzfassung für die Einstellungen: „Mit dem Wochenrückblick, So 19:00“ bzw. „Sa um 9:00“ bzw. „Aus“. Ist der
 * Wochenrückblick aus (`weekly` false), kommt die Erinnerung allein zur selben Zeit: „So um 19:00“.
 */
export function planRemindText(pr, weekly = true) {
	const v = validPlanRemind(pr);
	if (!v.on) return 'Aus';
	if (v.mode === 'review') return weekly ? 'Mit dem Wochenrückblick, So 19:00' : 'So um 19:00';
	return `${DAY_SHORT[v.day]} um ${v.time}`;
}
