import { pb } from './pb.js';
import { loadCatalog, routines } from './data.js';
import { ensureRoutines, archiveRoutine } from './routine.js';
import { isLegacyAccount } from './legacy.js';
import { readNotify, saveNotify, DEFAULT_NOTIFY } from './notify.js';
import { routineFor, isOptional } from './schedule.js';
import { goalLog, goalFromPlan, refreshGoal } from './goal.js';
import { cachedPhaseLog, phaseAt } from './phase.js';

// Konto ohne eigene Routinen: Bestandskonten (vor dem Stichtag, `isLegacyAccount`) bekommen beim ersten Laden mit Netz
// still die Standardroutinen, den mit ihnen verknüpften Wochenplan und das Soll ab sofort. Neue Konten nie still
// (Einfach E7, Konzept 4.4/4.6): sie wählen im Onboarding einen Vorschlag oder ausdrücklich den Standardplan
// (`chooseStandardPlan`); bis dahin wandelt die Startseite nur eigene Format-1-Vorlagen um.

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
 * Einmal je Start: wandelt eigene Format-1-Vorlagen um; nur bei Bestandskonten legt es fehlende Routinen an
 * (ensureRoutines) und ergänzt Wochenplan und Soll. Liefert { created, catalog } – `catalog` ist der frisch
 * geladene Stand oder null (offline, Fehler).
 */
export function adoptStandardPlan({ load = loadCatalog } = {}) {
	return (running ||= run(load).finally(() => (running = null)));
}

async function run(load) {
	if (!pb.authStore.isValid || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { created: false, catalog: null };
	try {
		let catalog = await load();
		if (!catalog.templates.length) return { created: false, catalog };
		const create = isLegacyAccount(pb.authStore.record);
		const res = await ensureRoutines(catalog, { phase: phaseAt(cachedPhaseLog(), new Date()), create });
		if (!res.created.length && !res.converted.length && !res.conflict) return { created: false, catalog };
		catalog = await load();
		if (!res.created.length) return { created: false, catalog };
		await linkAndGoal(catalog);
		return { created: true, catalog };
	} catch {
		return { created: false, catalog: null };
	}
}

async function linkAndGoal(catalog) {
	const list = routines(catalog.templates);
	const n = readNotify();
	const linked = linkPlan(n.plan, list);
	if (linked.changed) await saveNotify({ ...n, plan: linked.plan }).catch(() => {});
	await goalLog.sync().catch(() => {});
	if (!goalLog.get().length) goalLog.set([{ from: '2000-01-03', ...goalFromPlan(linked.plan, list) }]);
}

/**
 * Wochenplan für den ausdrücklich gewählten Standardplan (Konzept 4.4): leerer Plan → Standard Mo 16:00 Kraft,
 * Mi 08:00 Ausdauer (Bonus), Fr 16:00 Kraft; jeder Eintrag, der auf keine aktive Routine zeigt (ohne `routine`, z. B.
 * der unveränderte Standard, oder auf eine archivierte), bekommt die neue Routine seiner Art. Eigene Uhrzeiten und
 * „Bonus“ bleiben. → { plan, changed }
 */
export function standardWeek(plan, list, created) {
	const base = plan?.length ? plan : DEFAULT_NOTIFY.plan.map((e) => ({ ...e }));
	const active = new Set(list.filter((r) => !r.archived).map((r) => r.id));
	let changed = !plan?.length;
	const out = base.map((e) => {
		if (typeof e.routine === 'string' && active.has(e.routine)) return e;
		const r = created.find((x) => x.kind === e.kind);
		if (!r) return e;
		changed = true;
		return { ...e, routine: r.id, optional: isOptional(e) };
	});
	return { plan: out, changed };
}

/**
 * Standardplan als ausdrückliche Wahl im Onboarding (Konzept 4.4, nur online): Kopien von „Ganzkörper · Kraft“ und
 * „Ausdauer“ (bis 20. 12. 2026 „Ganzkörper · Krafttag“ und „Mittwoch · Ausdauer“), Wochenplan Mo/Mi/Fr damit verknüpft (`standardWeek`; ein leerer Plan, z. B. nach „Später“,
 * bekommt den Standard), Soll aus diesem Plan ab dieser Woche (`refreshGoal`; nur ohne jeden Eintrag wie bei
 * Bestandskonten ab 2000-01-03). Scheitert das Anlegen oder das Speichern des Wochenplans, werden schon angelegte Kopien archiviert und der Fehler geht
 * weiter. Liefert { created, catalog, undo } – `undo()` archiviert die Kopien und stellt Wochenplan und Soll wieder her.
 */
export async function chooseStandardPlan({ load = loadCatalog } = {}) {
	let catalog = await load();
	await goalLog.sync().catch(() => {});
	const before = { plan: readNotify().plan, goal: goalLog.get() };
	let res;
	try {
		res = await ensureRoutines(catalog, { phase: phaseAt(cachedPhaseLog(), new Date()), force: true });
	} catch (e) {
		await Promise.all((e.created || []).map((r) => archiveRoutine(r).catch(() => {})));
		throw e;
	}
	catalog = await load();
	const created = res.created;
	if (created.length) {
		const list = routines(catalog.templates);
		const n = readNotify();
		const week = standardWeek(n.plan, list, created);
		if (week.changed) {
			try {
				await saveNotify({ ...n, plan: week.plan });
			} catch (e) {
				await Promise.all(created.map((r) => archiveRoutine(r).catch(() => {})));
				throw e;
			}
		}
		if (!goalLog.get().length) goalLog.set([{ from: '2000-01-03', ...goalFromPlan(week.plan, list) }]);
		else refreshGoal({ plan: week.plan, templates: catalog.templates, exercises: catalog.exercises });
	}
	return {
		created,
		catalog,
		// Erst Wochenplan und Soll, dann archivieren (Korrektur A32): Scheitert der Wochenplan, ist nichts geändert;
		// scheitert danach das Archivieren, bleiben nur die Routinen (`kept`), der Plan zeigt nie auf archivierte.
		undo: async () => {
			await saveNotify({ ...readNotify(), plan: before.plan });
			goalLog.set(before.goal);
			const kept = (await Promise.allSettled(created.map((r) => archiveRoutine(r)))).some((x) => x.status === 'rejected');
			return { kept };
		}
	};
}
