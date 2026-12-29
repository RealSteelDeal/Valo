// „Rest kürzen“ in der laufenden Einheit (Bedienung L-S13, 25. 12. 2026): Was noch offen ist, wird wie beim Start mit
// `cutPlan` auf die übrige Zeit gekürzt. Erfasstes bleibt immer stehen: gekürzt werden nur offene Sätze, die Restzeit
// eines Ausdauer-Timers und weglassbare Blöcke, in denen noch nichts gemacht ist. Rein.
import { cutPlan, blockScale } from './budget.js';
import { routineSeconds } from './routine.js';

export const REST_CHOICES = [10, 20, 30];

/**
 * Offener Rest als Plan für `cutPlan`. `blocks` = Blöcke der Einheit (mit Getauschtem und Hinzugefügtem), `st`:
 * { skipped(blockId), dropped(item), logged(item) Arbeitssätze, more(item) angehängte Sätze, checked(item), seconds(item) Soll, ran(item) gelaufen,
 *   begun(blockId), warm(item) Aufwärmsatz erfasst }. Ausdauer-Items tragen die Restzeit in `seconds` und die gelaufene Zeit in `ran` (Untergrenzen
 * gelten für den ganzen Teil), Übungen die offenen Sätze in `sets` und die erfassten in `done`. `warmed`: In dem
 * Übungsblock ist schon ein Satz erfasst, die Aufwärmzeit fällt nicht noch einmal an.
 */
export function restBlocks(blocks = [], st) {
	const out = [];
	for (const b of blocks) {
		if (st.skipped(b.id)) continue;
		const items = [];
		for (const it of b.items || []) {
			if (st.dropped(it)) continue;
			if (b.type === 'cardio') {
				const ran = Math.max(0, Number(st.ran(it)) || 0);
				const left = Math.max(0, (Number(st.seconds(it)) || 0) - ran);
				if (!st.checked(it) && left > 0) items.push({ ...it, seconds: left, ran });
			} else if (b.type === 'sets') {
				const left = (Number(it.sets) || 0) + (Number(st.more?.(it)) || 0) - st.logged(it);
				if (left > 0) items.push({ ...it, sets: left, done: st.logged(it) });
			} else if (!st.checked(it)) items.push({ ...it });
		}
		const warmed = b.type === 'sets' && (b.items || []).some((it) => st.logged(it) > 0 || st.warm?.(it));
		if (items.length) out.push({ ...b, ...(warmed ? { warmed } : {}), items, optional: !!b.optional && !st.begun(b.id) && items.length === (b.items || []).length });
	}
	return out;
}

/**
 * Faktor je Block aus der gelernten Dauer der ganzen Routine (`full` = ungekürzte Blöcke, `learned` Minuten oder
 * null): Der Rest rechnet mit demselben Maß wie „Kürzer“ beim Start.
 */
export function restScale(full, learned, est) {
	if (!learned || !full?.length) return null;
	const scale = blockScale(full, learned, est);
	const byType = {};
	for (const b of full) byType[b.type === 'cardio' ? 'cardio' : 'other'] ??= scale(b);
	return (b) => byType[b.type === 'cardio' ? 'cardio' : 'other'] ?? 1;
}

/** Rest auf `minutes` kürzen → Ergebnis von `cutPlan` (Zeiten des Rests) plus `rest` (Eingabe). */
export function cutRest(rest, minutes, { scale = null, tracking = null } = {}) {
	return { ...cutPlan(rest, minutes, { scale, tracking }), rest };
}

/**
 * Was die Einheit ändern muss: `skip` Block-IDs, `dur` [{ id, by }] (Sekunden, negativ = kürzer) je Timer, `less`
 * { Item-ID: Sätze weniger }.
 */
export function restOps(cut) {
	const before = new Map(cut.rest.flatMap((b) => b.items.map((it) => [it.id, { b, it }])));
	const dur = [];
	const less = {};
	for (const b of cut.blocks) {
		if (cut.skip[b.id]) continue;
		for (const it of b.items) {
			const was = before.get(it.id)?.it;
			if (!was) continue;
			if (b.type === 'cardio') {
				if (Number(it.seconds) < Number(was.seconds)) dur.push({ id: it.id, by: Number(it.seconds) - Number(was.seconds) });
			} else if (Number(it.sets) < Number(was.sets)) less[it.id] = Number(was.sets) - Number(it.sets);
		}
	}
	return { skip: Object.keys(cut.skip), dur, less };
}

/**
 * `n` Sätze weniger bei einer Übung: zuerst die mit „+ Satz“ angehängten (`more`), dann geplante. Umgekehrt sänke der
 * Plan unter das Offene, und die Übung gälte als fertig, obwohl noch Sätze offen sind.
 */
export function splitCut(n, more = 0) {
	const extra = Math.min(n, Number(more) || 0);
	return { more: extra, less: n - extra };
}

/** Geschätzte Sekunden des offenen Rests (mit Faktor). */
export const restSeconds = (rest, { scale = null, tracking = null } = {}) => (scale ? cutPlan(rest, 1e6, { scale, tracking }).before : routineSeconds(rest, {}, { tracking }));
