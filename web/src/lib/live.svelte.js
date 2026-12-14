// Laufende Einheit. Liegt im localStorage, damit Neuladen, Bildschirmsperre
// oder ein Funkloch nichts kaputt machen. Zeiten werden aus Zeitstempeln
// berechnet, nicht hochgezählt – so laufen sie auch im Hintergrund weiter.
// Der Plan wird beim Start kopiert (s.plan); die Einheit liest danach nur diese Kopie.

import { sessionPlan, legacySessionPlan } from './data.js';
import { cutPlan, changeText } from './budget.js';
import { routineFingerprint } from './plantrace.js';

const KEY = 'tl-live';

const load = () => {
	try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};

export const live = $state({ s: typeof localStorage !== 'undefined' ? load() : null });

export function persist() {
	try {
		if (live.s) localStorage.setItem(KEY, JSON.stringify(live.s));
		else localStorage.removeItem(KEY);
	} catch { /* voll oder gesperrt */ }
}

/**
 * routine: Vorlage aus dem Katalog; `phaseKey` nur für Vorlagen im Format 1 (Phasen).
 * budget (Minuten): Plan-Kopie mit cutPlan kürzen; Weggelassenes landet in s.skip (umkehrbar mit „Doch machen“)
 * und zusätzlich als plan.budget.skip, damit die Spur Zeitbudget und eigenes Weglassen trennt.
 * plan.rv = inhaltlicher Stand der Routine beim Start (routineFingerprint, vor dem Kürzen), für sessions.plan_trace.
 */
export function startSession(routine, catalog, phaseKey = 'a', { budget = null } = {}) {
	const plan = sessionPlan(routine, catalog.exercises, phaseKey);
	const rv = routineFingerprint(routine);
	if (rv) plan.rv = rv;
	let skip = {};
	if (budget > 0) {
		const cut = cutPlan(plan.blocks, budget);
		plan.blocks = cut.blocks;
		plan.budget = { minutes: budget, from: Math.round(cut.before / 60), to: Math.round(cut.after / 60), changes: cut.changes.map(changeText), skip: Object.keys(cut.skip) };
		skip = cut.skip;
	}
	live.s = {
		tplKey: routine.key,
		plan,
		skip,
		startedAt: new Date().toISOString(),
		clock: { acc: 0, since: Date.now() },
		inputs: {},
		sets: {},
		checks: {},
		timers: {},
		rest: null,
		fin: { shoulder: null, note: '', cardio: '', device: '' }
	};
	persist();
}

/** Laufende Einheit eines älteren App-Stands (ohne `plan`) einmal auflösen. false = Vorlage fehlt. */
export function ensurePlan(s, catalog) {
	if (!s) return false;
	if (s.plan) return true;
	const plan = legacySessionPlan(s, catalog);
	if (!plan) return false;
	s.plan = plan;
	persist();
	return true;
}

export function discardSession() {
	live.s = null;
	persist();
}

export const elapsedSec = (clock, now) => Math.round(clock.acc + (clock.since ? (now - clock.since) / 1000 : 0));
export const timerLeft = (t, now) => Math.max(0, t.left - (t.since ? (now - t.since) / 1000 : 0));
