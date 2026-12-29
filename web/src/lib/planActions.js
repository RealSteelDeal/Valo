import { readNotify, saveNotify } from './notify.js';
import { refreshGoal } from './goal.js';
import { refreshPush } from './push.js';
import { archiveRoutine, restoreRoutine, saveRoutine, hasDraft, ROUTINE_FORMAT } from './routine.js';
import { pb } from './pb.js';
import { failReason, networkError, reachedServer } from './safeSend.js';
import { applyChanges, applyPlanChanges, appliedMarks, validUpdKey } from './planApply.js';
import { routines } from './data.js';
import { withoutRoutine } from './schedule.js';
import { coach, hasCoach } from './coach.js';
import { dismissChange, changeEntries, restoreChanges } from './tips.js';
import { dayKey } from './phase.js';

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
	const changed = after.length !== before.length;
	const set = (archived) => templates.filter((t) => t.id === r.id).forEach((t) => (t.archived = archived));
	// Erst der Plan, dann die Routine (LOG2-09): Scheitert der Plan, ist nichts geändert und der Aufrufer zeigt den
	// Fehler; vorher blieb ein Termin stehen, der auf eine gelöschte Routine zeigt. Scheitert das Archivieren, geht
	// der Plan zurück.
	if (changed) await savePlan(after, { templates, exercises });
	try {
		await archiveRoutine(r);
	} catch (e) {
		// Antwort verloren, am Server aber archiviert: nicht zurückrollen (sonst zeigten Tage auf eine gelöschte Routine)
		if (reachedServer(e)) { set(true); throw e; }
		// Scheitert auch der Rückweg, gilt der Plan ohne die Tage (Stand am Server); die Seite liest ihn nach dem Fehler neu
		if (changed) await savePlan(before, { templates, exercises }).catch(() => {});
		throw e;
	}
	set(true);
	refreshGoal({ plan: changed ? after : before, templates, exercises });
	return async () => {
		await restoreRoutine(r);
		set(false);
		if (after.length !== before.length) await savePlan(before, { templates, exercises });
		else refreshGoal({ plan: before, templates, exercises });
	};
}

/**
 * Rückfrage vor dem Löschen einer Routine, die im Wochenplan steht (L-Z02 Teil 3: Plan und Editor gleich);
 * `days` aus routineDays („Mo, Fr“). Leer = keine Rückfrage, sofort löschen mit Rückgängig.
 */
export const removeQuestion = (name, days) => (days ? `„${name}“ steht im Wochenplan (${days}); diese Tage werden Ruhetage.` : '');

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
 *   | { ok: false, reason: 'draft'|'gone' (anderswo gelöscht)|'changed'|'stale'|'rejected'|'invalid', errors?, stale?, rejected? }
 */
export async function saveRoutineChanges(routine, changes, { templates = [], exercises = [] } = {}) {
	if (hasDraft(routine.id)) return { ok: false, reason: 'draft' };
	const current = await pb.collection('templates').getOne(routine.id);
	if (current.archived) {
		templates.filter((t) => t.id === routine.id).forEach((t) => (t.archived = true));
		return { ok: false, reason: 'gone' };
	}
	if (routine.updated && current.updated !== routine.updated) return { ok: false, reason: 'changed' };
	const res = applyChanges(current, changes, exercises);
	if (!res.ok) return { ok: false, reason: 'invalid', errors: res.errors };
	if (!res.applied.length) return { ok: false, reason: res.rejected.length ? 'rejected' : 'stale', stale: res.stale, rejected: res.rejected, current };
	const saved = await saveRoutine(current, res.form, [], exercises);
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

/**
 * „Plan aktualisieren“ übernehmen (nur online): je Routine saveRoutineChanges (Entwurf, neuerer Serverstand und
 * veraltete Änderungen stehen im Ergebnis), danach die Woche über applyPlanChanges + changePlan. Ist etwas
 * übernommen: `coach.plan_applied` = heute (nur mit ausgefülltem Trainingsprofil, wie beim Planvorschlag) und die
 * Ruhe-Marken aus appliedMarks. Ein Teilfehler hält das Übrige nicht auf.
 * groups: [{ id, name, changes }] je Routine, week: Zeilen der Woche, list: Routinen (Katalog-Stand).
 * → { routines: [outcome], week: outcome | null, applied (Zeilen), failed (Teile), undo | null }
 *   outcome: { id, name, ok, reason?, applied, stale, rejected, net?, message? }
 * `undo()` nimmt alles in umgekehrter Reihenfolge zurück und liefert die Zahl der fehlgeschlagenen Schritte.
 */
export async function applyPlanUpdate({ groups = [], week = [], list = [], templates = [], exercises = [], now = new Date() } = {}) {
	const undos = [];
	const done = [];
	// Nur ein echter Netzfehler heißt „Kein Netz“; Serverantworten und Programmfehler mit ihrem Grund (UX-Prüfung S19)
	const fail = (base, e) => ({ ...base, ok: false, reason: 'error', net: networkError(e), message: networkError(e) ? '' : failReason(e).replace(/\.$/, '') });
	const outcomes = [];
	for (const g of groups) {
		const routine = list.find((r) => r.id === g.id);
		const base = { id: g.id, name: routine?.name || g.name, applied: [], stale: [], rejected: [] };
		if (!routine) {
			outcomes.push({ ...base, ok: false, reason: 'changed' });
			continue;
		}
		try {
			const res = await saveRoutineChanges(routine, g.changes, { templates, exercises });
			if (res.ok) {
				undos.push(res.undo);
				done.push(...g.changes.filter((c) => res.applied.includes(c.key)));
			}
			outcomes.push({ ...base, ok: res.ok, reason: res.reason, applied: res.applied || [], stale: res.stale || [], rejected: res.rejected || [] });
		} catch (e) {
			outcomes.push(fail(base, e));
		}
	}
	let weekOut = null;
	if (week.length) {
		const base = { id: 'w', name: 'Wochenplan', applied: [], stale: [], rejected: [] };
		const prev = readNotify().plan;
		const res = applyPlanChanges(prev, week, list);
		if (!res.applied.length) weekOut = { ...base, ok: !res.stale.length, reason: res.stale.length ? 'stale' : undefined, stale: res.stale };
		else {
			try {
				const saved = await changePlan(res.plan, { prev, templates, exercises });
				undos.push(saved.undo);
				done.push(...week.filter((c) => res.applied.includes(c.key)));
				weekOut = { ...base, ok: true, applied: res.applied, stale: res.stale };
			} catch (e) {
				weekOut = fail(base, e);
			}
		}
	}
	const failed = [...outcomes, ...(weekOut ? [weekOut] : [])].filter((o) => !o.ok).length;
	if (!done.length) return { routines: outcomes, week: weekOut, applied: 0, failed, undo: null };

	const coachBefore = coach.get();
	const withCoach = hasCoach(coachBefore);
	if (withCoach) coach.set({ ...coachBefore, plan_applied: dayKey(now) });
	const marks = appliedMarks(done);
	const marksBefore = changeEntries(marks);
	if (marks.length) dismissChange(marks, 'ok', now, { valid: (k) => validUpdKey(k, routines(templates)) });

	return {
		routines: outcomes,
		week: weekOut,
		applied: done.length,
		failed,
		undo: async () => {
			let errors = 0;
			for (const u of [...undos].reverse()) {
				try {
					await u();
				} catch {
					errors++;
				}
			}
			if (withCoach) coach.set({ ...coach.get(), plan_applied: coachBefore.plan_applied });
			if (marks.length) restoreChanges(marksBefore);
			return errors;
		}
	};
}
