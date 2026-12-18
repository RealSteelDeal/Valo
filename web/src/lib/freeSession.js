// Einheit ohne Routine (L-S08, Paket C3): startet leer, Übungen wählt man unterwegs. Geht ohne Netz, gespeichert wird
// wie jede Einheit über die Outbox (gestartet über startFreeSession in live.svelte.js), nur ohne Vorlage (`template` leer, wie eine nachgetragene Einheit ohne Routine).
// Die Übungen hängen als Zeilen am einen Block „Übungen“ der Plan-Kopie (`s.plan.blocks`); Ausdauer kommt über
// „Weiteres Gerät“ (`s.extra`, sections.js) dazu. Vorgaben je Zeile wie im Routineneditor (newItem): 3 Sätze, 10–12 Wdh
// bzw. 30–45 s, 90 s Pause (G). „Übung hinzufügen“ der Einheit führt hierher (`addExercises` in /einheit): mit Routine
// legt sich eine Übung als `s.added` über die Plan-Kopie (C1), ohne Routine gehört sie in die Plan-Kopie selbst – so sieht
// auch ein älterer App-Stand, der `s.added` nicht kennt, die Übungen und speichert ihre Sätze.

import { trackingOf, defaultTarget, newId } from './exercises.js';
import { normalizeGroups, estimateMinutes } from './routine.js';

export const FREE_BLOCK = 'frei';
export const FREE_NAME = 'Freie Einheit';
const FREE_SETS = 3;
const FREE_REST = 90;

/** Plan-Kopie einer Einheit ohne Routine: ein leerer Übungsblock, Art Kraft (ohne Arbeitssatz speichert sie als Ausdauer). */
export const freePlan = () => ({
	tplId: '',
	tplKey: '',
	name: FREE_NAME,
	kind: 'kraft',
	free: true,
	blocks: [{ id: FREE_BLOCK, name: 'Übungen', hint: '', type: 'sets', optional: false, cardio: null, minutes: 0, items: [] }]
});

/** Ist die laufende Einheit (bzw. ihr Plan) eine Einheit ohne Routine? */
export const isFree = (plan) => !!plan?.free;

/** Zeile der Plan-Kopie für eine unterwegs gewählte Übung (Form wie resolveRoutine). */
export function freeItem(ex, id = newId('f', 6)) {
	const tracking = trackingOf(ex);
	const d = defaultTarget(tracking);
	return {
		id, block: FREE_BLOCK, key: ex.key, name: ex.name, hint: ex.hint || '', type: 'sets', group: '', sets: FREE_SETS, reps: `${d.from}–${d.to}`,
		rest: FREE_REST, seconds: 0, tracking, hold: 0, side: false, cardio: null, optional: false
	};
}

/** Übungen ans Ende des Blocks „Übungen“ hängen (rein); schon vorhandene Übungen kommen nicht doppelt. */
export function withFreeItems(plan, exercises) {
	const block = plan.blocks.find((b) => b.id === FREE_BLOCK);
	if (!block) return plan;
	const have = new Set(block.items.map((it) => it.key));
	const add = exercises.filter((ex) => ex && !have.has(ex.key)).map((ex) => freeItem(ex));
	return { ...plan, blocks: plan.blocks.map((b) => (b === block ? { ...b, items: [...b.items, ...add] } : b)) };
}

/**
 * „Als Routine speichern?“ nach einer Einheit ohne Routine (Lukas 18. 12. 2026): Blöcke einer neuen Kraft-Routine aus
 * den Übungen, die Arbeitssätze haben (rein). Sätze = gemachte Arbeitssätze (1–10), Wdh bzw. Sekunden und Pause aus der
 * Zeile der Einheit (Tausch und Wechsel eingerechnet); Übungen ohne Arbeitssatz und weiteres Ausdauer-Gerät bleiben
 * draußen (G). `null`, wenn keine Übung bleibt.
 */
export function freeRoutineBlocks(block, workSets) {
	const done = (block?.items || []).filter((it) => it.type === 'sets' && workSets(it) > 0);
	if (!done.length) return null;
	const items = normalizeGroups(done.map((it) => ({
		id: newId('i', 6),
		exercise: it.key,
		group: it.group || '',
		sets: Math.min(10, workSets(it)),
		reps: String(it.reps || ''),
		rest: Math.max(0, Math.min(600, Number(it.rest) || 0)),
		tracking: it.tracking
	}))).map(({ tracking: _t, ...it }) => it);
	const out = { type: 'sets', name: 'Kraft', hint: '', optional: false, items };
	return [{ ...out, minutes: estimateMinutes(out, { tracking: (it) => done[items.indexOf(it)]?.tracking }) }];
}
