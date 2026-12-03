import { pb } from './pb.js';
import { loadCatalog, routines } from './data.js';
import { ensureRoutines } from './routine.js';
import { readNotify, saveNotify } from './notify.js';
import { routineFor, isOptional } from './schedule.js';
import { goalLog, goalFromPlan } from './goal.js';
import { cachedPhaseLog, phaseAt } from './phase.js';

// Konto ohne eigene Routinen (neu angelegt nach der Umstellung): beim ersten Laden mit Netz die
// Standardroutinen anlegen, den Wochenplan mit ihnen verknüpfen und das Soll ab sofort festhalten.

/** Plan-Einträge ohne `routine` bekommen die passende Routine und „Bonus“ wie bisher (Ausdauer). */
export function linkPlan(plan, list) {
	let changed = false;
	const out = plan.map((e) => {
		if (typeof e.routine === 'string' && e.routine) return e;
		const r = routineFor(e, list);
		if (!r) return e;
		changed = true;
		return { ...e, routine: r.id, optional: isOptional(e) };
	});
	return { plan: out, changed };
}

let running = null;

/**
 * Einmal je Start: legt fehlende Routinen an (ensureRoutines) und ergänzt Wochenplan und Soll.
 * Liefert { created, catalog } – `catalog` ist der frisch geladene Stand oder null (offline, Fehler).
 */
export function adoptStandardPlan({ load = loadCatalog } = {}) {
	return (running ||= run(load).finally(() => (running = null)));
}

async function run(load) {
	if (!pb.authStore.isValid || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { created: false, catalog: null };
	try {
		let catalog = await load();
		if (!catalog.templates.length) return { created: false, catalog };
		const res = await ensureRoutines(catalog, { phase: phaseAt(cachedPhaseLog(), new Date()) });
		if (!res.created.length && !res.converted.length && !res.conflict) return { created: false, catalog };
		catalog = await load();
		if (!res.created.length) return { created: false, catalog };
		const list = routines(catalog.templates);
		const n = readNotify();
		const linked = linkPlan(n.plan, list);
		if (linked.changed) await saveNotify({ ...n, plan: linked.plan }).catch(() => {});
		await goalLog.sync().catch(() => {});
		if (!goalLog.get().length) goalLog.set([{ from: '2000-01-03', ...goalFromPlan(linked.plan, list) }]);
		return { created: true, catalog };
	} catch {
		return { created: false, catalog: null };
	}
}
