import { readNotify, saveNotify } from './notify.js';
import { refreshGoal } from './goal.js';
import { refreshPush } from './push.js';
import { archiveRoutine, restoreRoutine } from './routine.js';
import { routines } from './data.js';
import { withoutRoutine } from './schedule.js';

// Speichern von Wochenplan und Löschen von Routinen (beides nur online), danach Soll und
// Mitteilungen neu. Gemeinsam für /plan und den Routinen-Editor.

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
