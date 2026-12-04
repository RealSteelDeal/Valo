import { readNotify, saveNotify } from './notify.js';
import { refreshGoal } from './goal.js';
import { refreshPush } from './push.js';
import { archiveRoutine, restoreRoutine, saveRoutine, hasDraft, ROUTINE_FORMAT } from './routine.js';
import { pb } from './pb.js';
import { applyChanges } from './planupdate.js';
import { routines } from './data.js';
import { withoutRoutine } from './schedule.js';

// Speichern von Wochenplan und Routinen sowie Löschen von Routinen (alles nur online), danach Soll und
// Mitteilungen neu. Gemeinsam für /plan, den Routinen-Editor und „Plan aktualisieren“.

/** Wochenplan speichern; das Soll gilt ab dieser Woche, Erinnerungen werden neu geplant. */
export async function savePlan(plan, { templates, exercises } = {}) {
	const saved = await saveNotify({ ...readNotify(), plan });
	const goal = refreshGoal({ plan: saved.plan, templates, exercises });
	refreshPush();
	return { saved, goal };
}

/**
 * Routine löschen (archivieren); Tage mit dieser Routine werden Ruhetage. `templates` ist der
 * Katalog-Stand (wird angepasst). Liefert die Rücknahme (stellt Routine und Tage wieder her).
 */
export async function removeRoutine(r, { templates, exercises }) {
	const list = routines(templates);
	const before = readNotify().plan;
	const after = withoutRoutine(before, r.id, list);
	await archiveRoutine(r);
	const set = (archived) => templates.filter((t) => t.id === r.id).forEach((t) => (t.archived = archived));
	set(true);
	if (after.length !== before.length) await savePlan(after, { templates, exercises }).catch(() => {});
	else refreshGoal({ plan: before, templates, exercises });
	return async () => {
		await restoreRoutine(r);
		set(false);
		if (after.length !== before.length) await savePlan(before, { templates, exercises });
		else refreshGoal({ plan: before, templates, exercises });
	};
}

let chain = Promise.resolve();

/**
 * Wochenplan ändern (gemeinsam für /plan und „Plan aktualisieren“): Speichervorgänge laufen nacheinander, damit
 * schnelle Änderungen sich nicht überholen. `prev` = Stand vor der Änderung (Vorgabe: der gespeicherte Plan).
 * Liefert { saved, goal, undo } – `undo()` speichert `prev` wieder (der Hinweis mit „Rückgängig“ ist Sache der
 * Seite); wirft, wenn das Speichern scheitert (offline), dann ist nichts geändert.
 */
export function changePlan(next, { prev = readNotify().plan, templates, exercises } = {}) {
	const run = chain.then(async () => {
		const res = await savePlan(next, { templates, exercises });
		return { ...res, undo: () => changePlan(prev, { prev: res.saved.plan, templates, exercises }) };
	});
	chain = run.catch(() => {});
	return run;
}

/**
 * Vorschläge („Plan aktualisieren“) in eine Routine übernehmen: neu laden, bei abweichendem `updated` oder offenem
 * Editor-Entwurf nichts tun (Konflikt), sonst applyChanges und Speichern wie im Editor (format: 2, Alt-IDs bleiben).
 * `templates` (Katalog-Stand) wird angepasst, danach Soll und Mitteilungen neu.
 * Abgewiesene Änderungen (Block entfernen, bei dem eine Alt-ID wandern würde) stehen in `rejected`.
 * → { ok: true, routine, applied, stale, rejected, undo }
 *   | { ok: false, reason: 'draft'|'changed'|'stale'|'rejected'|'invalid', errors?, stale?, rejected? }
 */
export async function saveRoutineChanges(routine, changes, { templates = [], exercises = [] } = {}) {
	if (hasDraft(routine.id)) return { ok: false, reason: 'draft' };
	const current = await pb.collection('templates').getOne(routine.id);
	if (routine.updated && current.updated !== routine.updated) return { ok: false, reason: 'changed' };
	const res = applyChanges(current, changes, exercises);
	if (!res.ok) return { ok: false, reason: 'invalid', errors: res.errors };
	if (!res.applied.length) return { ok: false, reason: res.rejected.length ? 'rejected' : 'stale', stale: res.stale, rejected: res.rejected };
	const saved = await saveRoutine(current, res.form);
	const set = (blocks, updated) => templates.filter((t) => t.id === routine.id).forEach((t) => Object.assign(t, { blocks, format: ROUTINE_FORMAT, ...(updated ? { updated } : {}) }));
	set(saved.blocks || res.routine.blocks, saved.updated);
	refreshGoal({ plan: readNotify().plan, templates, exercises });
	refreshPush();
	return {
		ok: true,
		routine: saved,
		applied: res.applied,
		stale: res.stale,
		rejected: res.rejected,
		undo: async () => {
			const back = await pb.collection('templates').update(routine.id, { blocks: current.blocks, format: ROUTINE_FORMAT });
			set(current.blocks, back?.updated);
			refreshGoal({ plan: readNotify().plan, templates, exercises });
			refreshPush();
			return back;
		}
	};
}
