// Spontane Änderungen an der laufenden Einheit (rein, ohne Svelte): Übung hinzufügen und nach Satz 1 tauschen
// (L-E09, `s.added`), im Wechsel (L-E13, `s.pairs`), gewählte Pause je Übung (L-E12, `s.restSel`), heute weglassen
// (L-E11, `s.skip[itemId]`). Diese Sammlungen legen sich beim Anzeigen über die Plan-Kopie `s.plan` und stehen in
// MAP_KEYS (liveMerge.js). Ältere App-Stände kennen sie nicht; damit sie beim Übernehmen einer laufenden Einheit (liveSync)
// die Sätze hinzugefügter Übungen mitspeichern, stehen diese Übungen zusätzlich als Items mit `added: true` in der
// Plan-Kopie (`planWithAdded`, nur additiv). Die App selbst nimmt sie dort heraus (`stripAdded`) und legt `s.added` darüber.
//
// s.added[id] = { key, block, after, sets, reps, rest, at, from?, keep?, group? }
//   after: Item, hinter dem die Übung steht; from/keep: Tausch nach dem ersten Satz – das Item `from` behält `keep`
//   Sätze (die erfassten), die neue Übung übernimmt die offenen.
// s.pairs[itemId] = nextItemId (nur für diese Einheit im Wechsel, Pausen wie im Supersatz)
// s.restSel[itemId] = Sekunden (mit −15/+15 s gewählte Pause)
// s.swapHint[itemId] = 'off' | 'kept' (Hinweis „Die letzten 2 Male …“ geschlossen bzw. in die Routine übernommen)

import { trackingOf, defaultTarget, swapReps, newId } from './exercises.js';
import { applyChanges } from './planupdate.js';
import { stripAdded } from './liveMerge.js';

export { stripAdded };

export const ADD_SETS = 3; // (G) Sätze einer hinzugefügten Übung
export const ADD_REST = 90; // (G) Pause einer hinzugefügten Übung, wie eine neue Zeile im Editor
export const REPEAT_SWAPS = 2; // (G) so oft hintereinander getauscht, bis die Einheit an der Übung fragt (Lukas 20. 12. 2026)
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// Einzelübung: ohne Buchstaben oder allein in ihrer Gruppe (der Editor vergibt auch Einzelnen einen Buchstaben)
const solo = (items, x) => !x.group || items.filter((z) => z.block === x.block && z.group === x.group).length === 1;

/** Neue Item-ID wie im Routinen-Editor (i + 6 Zeichen), damit „In die Routine übernehmen“ sie behalten kann. */
export const addedId = (taken = {}) => {
	let id = '';
	while (!id || taken[id]) id = newId('i', 6);
	return id;
};

const repsText = (tracking) => {
	const d = defaultTarget(tracking);
	return `${d.from}–${d.to}`;
};

/**
 * Eintrag für „Übung hinzufügen“: nach `after` (Item) im Block `block`, 3 Sätze und Zielbereich der Erfassungsart (G).
 */
export function addEntry(ex, { block, after = '', at = Date.now() } = {}) {
	const tracking = trackingOf(ex);
	return { key: ex.key, block, after, sets: ADD_SETS, reps: repsText(tracking), rest: ADD_REST, at };
}

/**
 * Eintrag für den Tausch nach dem ersten Satz: erfasste Sätze bleiben bei `it`, die neue Übung übernimmt die offenen
 * (mindestens 1), mit Zielbereich und Pause von `it`, im selben Supersatz.
 */
export function splitEntry(it, ex, logged, { at = Date.now() } = {}) {
	const tracking = trackingOf(ex);
	return { key: ex.key, block: it.block, after: it.id, from: it.id, keep: logged, sets: Math.max(1, (Number(it.sets) || 1) - logged), reps: swapReps(it, tracking), rest: Number(it.rest) || 0, group: it.group || '', at };
}

/** Item der Einheit aus einem Eintrag (Name, Hinweis, Erfassungsart aus dem Katalog). */
export function addedItem(id, e, ex) {
	const x = ex || { key: e.key, name: e.key, hint: '' };
	return {
		id, block: e.block, key: x.key, name: x.name, hint: x.hint || '', type: 'sets', group: e.group || '',
		sets: Math.max(1, Number(e.sets) || ADD_SETS), reps: e.reps || '', rest: Number(e.rest) || 0, seconds: 0,
		tracking: trackingOf(x), hold: 0, side: false, cardio: null, optional: false, added: true, ...(e.from ? { splitFrom: e.from } : {})
	};
}

/**
 * Hinzugefügte Übungen in die Blöcke legen (reihum nach `at`): hinter `after` bzw. hinter schon eingefügte Übungen
 * mit demselben `after` (leer: an den Anfang), unbekanntes `after` ans Ende des Blocks; fehlt der Block, ans Ende des letzten Kraft-Blocks.
 * Ein Tausch nach Satz 1 (`from`) kürzt das alte Item auf `keep` Sätze.
 */
export function withAdded(blocks, added, exByKey = {}) {
	blocks = stripAdded(blocks);
	const list = Object.entries(added || {}).filter(([, e]) => e && e.key).sort((a, b) => (Number(a[1].at) || 0) - (Number(b[1].at) || 0));
	if (!list.length) return blocks;
	const out = blocks.map((b) => ({ ...b, items: [...b.items] }));
	const lastSets = [...out].reverse().find((b) => b.type === 'sets' || b.items.some((it) => it.type === 'sets'));
	for (const [id, e] of list) {
		const b = out.find((x) => x.id === e.block) || lastSets;
		if (!b) continue;
		const item = addedItem(id, { ...e, block: b.id }, exByKey[e.key]);
		// ohne `after` an den Anfang des Blocks (der aktuelle Schritt liegt davor), unbekanntes `after` ans Ende
		let i = e.after ? b.items.findIndex((x) => x.id === e.after) : -1;
		if (e.after && i < 0) i = b.items.length - 1;
		while (b.items[i + 1]?.added && b.items[i + 1].after === e.after) i++;
		b.items.splice(i + 1, 0, { ...item, after: e.after });
		if (e.from) {
			const k = b.items.findIndex((x) => x.id === e.from);
			if (k >= 0) b.items[k] = { ...b.items[k], sets: Math.max(0, Number(e.keep) || 0), splitTo: id };
		}
	}
	return out;
}

/**
 * Plan-Kopie mit den hinzugefügten Übungen als eigene Items (für ältere App-Stände, siehe oben); nach jeder Änderung an
 * `s.added` neu bilden. Beim Tausch nach Satz 1 behält das alte Item hier seine geplanten Sätze (ein älterer Stand zeigt
 * dann mehr offene Sätze, verliert aber keinen erfassten); Rückgängig muss so nichts wiederherstellen.
 */
export function planWithAdded(plan, added, exByKey = {}) {
	if (!plan || !Array.isArray(plan.blocks)) return plan;
	const base = stripAdded(plan.blocks);
	const orig = new Map(base.flatMap((b) => b.items).map((x) => [x.id, x]));
	const blocks = withAdded(base, added, exByKey).map((b) => ({ ...b, items: b.items.map((x) => (x.splitTo && orig.has(x.id) ? orig.get(x.id) : x)) }));
	return { ...plan, blocks };
}

/**
 * Spontaner Wechsel (L-E13): `pairs[a] = b` legt zwei benachbarte Einzelübungen eines Blocks in einen Supersatz mit
 * freiem Buchstaben; die Pause trägt wie im Supersatz die zweite (die längere der beiden), die erste hat keine.
 */
export function withPairs(blocks, pairs) {
	const on = Object.entries(pairs || {}).filter(([, v]) => !!v);
	if (!on.length) return blocks;
	return blocks.map((b) => {
		let items = b.items;
		for (const [a, next] of on) {
			const i = items.findIndex((x) => x.id === a);
			if (i < 0 || items[i + 1]?.id !== next) continue;
			const x = items[i], y = items[i + 1];
			if (x.type !== 'sets' || y.type !== 'sets' || !solo(items, x) || !solo(items, y)) continue;
			const used = new Set(items.map((z) => z.group).filter(Boolean));
			const g = x.group || y.group || [...LETTERS].find((l) => !used.has(l)) || 'Z';
			const rest = Math.max(Number(x.rest) || 0, Number(y.rest) || 0);
			items = [...items.slice(0, i), { ...x, group: g, rest: 0, paired: next }, { ...y, group: g, rest, pairedWith: a }, ...items.slice(i + 2)];
		}
		return items === b.items ? b : { ...b, items };
	});
}

/** Gewählte Pause (L-E12) statt der Pause aus dem Plan. */
export const restOf = (it, restSel) => {
	const v = Number(restSel?.[it.id]);
	return v > 0 ? v : Number(it.rest) || 0;
};

/** Nächste Einzelübung im selben Block (für „Mit nächster Übung im Wechsel“), sonst null. */
export function pairCandidate(items, it) {
	if (it.type !== 'sets' || !solo(items, it)) return null;
	const i = items.findIndex((x) => x.id === it.id);
	const n = items[i + 1];
	return n && n.block === it.block && n.type === 'sets' && solo(items, n) && n.id !== it.splitTo ? n : null;
}

// ---------- Abweichungen vom Plan (L-E12) ----------

const mmss = (sec) => {
	sec = Math.max(0, Math.round(Number(sec) || 0));
	return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};
const short = (n) => String(n || '').split(',')[0];

/**
 * Was in einer gespeicherten Spur (plantrace.js) vom Plan abwich, als Änderungen für applyChanges (planupdate.js):
 * add, swap, sets, link, rest. Weggelassenes (heute) ist keine Änderung der Routine.
 * → [{ type, blockId, … , text }]  (text mit Namen aus `nameOf(key)`)
 */
export function traceEdits(trace, planBlocks = [], nameOf = (k) => k) {
	if (!trace) return [];
	const where = {};
	for (const b of planBlocks || []) for (const it of b.items || []) where[it.id] = { blockId: b.id, key: it.key ?? it.exercise, sets: Number(it.sets) || 0, rest: Number(it.rest) || 0 };
	const out = [];
	for (const a of trace.add || []) {
		if (!a?.key || !a.block) continue;
		out.push({ type: 'add', blockId: a.block, item: { id: a.id, exercise: a.key, sets: a.sets, reps: a.reps, rest: a.rest }, ...(a.before ? { before: a.before } : {}), text: `${short(nameOf(a.key))} dazu` });
		where[a.id] = { blockId: a.block, key: a.key, sets: Number(a.sets) || 0, rest: Number(a.rest) || 0 };
	}
	for (const x of trace.swaps || []) {
		const w = where[x.item];
		if (w) out.push({ type: 'swap', blockId: w.blockId, itemId: x.item, from: x.from, to: x.to, text: `${short(nameOf(x.to))} statt ${short(nameOf(x.from))}` });
	}
	for (const x of trace.sets || []) {
		const w = where[x.item];
		const n = (Number(x.to) || 0) - (Number(x.from) || 0);
		if (w && n > 0) out.push({ type: 'sets', blockId: w.blockId, itemId: x.item, from: String(x.from), to: String(x.to), text: n === 1 ? '1 Satz mehr' : `${n} Sätze mehr` });
	}
	for (const x of trace.link || []) {
		const w = where[x.item], v = where[x.next];
		if (w && v) out.push({ type: 'link', blockId: w.blockId, itemId: x.item, next: x.next, text: `${short(nameOf(w.key))} und ${short(nameOf(v.key))} im Wechsel` });
	}
	for (const x of trace.rest || []) {
		const w = where[x.item];
		if (w && Number(x.to) > 0 && Number(x.to) !== Number(x.from)) out.push({ type: 'rest', blockId: w.blockId, itemId: x.item, from: String(x.from), to: String(x.to), text: `Pause ${mmss(x.to)} statt ${mmss(x.from)}` });
	}
	return out;
}

/** Zeile der Vorschau „In die Routine übernehmen“: „Latzug · 3 × 10–12 · Pause 1:30“ (Zeit-Übungen „3 × 30–45 s“). */
export function takeLine(it, ex) {
	const reps = String(it.reps || '').trim();
	const time = trackingOf(ex || { tracking: it.tracking }) === 'time';
	const dose = reps ? `${it.sets}\u00a0×\u00a0${reps}${time ? '\u00a0s' : ''}` : `${it.sets}\u00a0${Number(it.sets) === 1 ? 'Satz' : 'Sätze'}`;
	const rest = Number(it.rest) > 0 ? ` · Pause ${mmss(it.rest)}` : '';
	return `${ex?.name || it.exercise} · ${dose}${rest}`;
}

/**
 * Hinweis nach „Aus Routinen entfernen/ersetzen“ (L-E11): n = übernommene Routinen, changed = Namen der Routinen, die sich
 * inzwischen geändert haben (nichts übernommen, wie im Sheet „In die Routine übernehmen“). Nie „Aus 0 Routinen …“.
 */
export function removeText({ mode, n = 0, changed = [] }) {
	if (mode === 'none') return 'Steht unter „Lieber nicht“';
	const verb = mode === 'replace' ? 'ersetzt' : 'entfernt';
	const other = changed.length === 1 ? `„${changed[0]}“ hat sich inzwischen geändert` : changed.length ? `${changed.length} Routinen haben sich inzwischen geändert` : '';
	if (!n) return other ? `${other} – nichts ${verb}` : `In keiner Routine ${verb}`;
	const done = `${n === 1 ? 'Aus 1 Routine' : `Aus ${n} Routinen`} ${verb}`;
	return other ? `${done}; ${other}` : done;
}

/** „Latzug dazu, 1 Satz mehr“ (erste drei, dann „…“). */
export function editsLine(edits, max = 3) {
	const t = edits.map((e) => e.text);
	return t.length > max ? `${t.slice(0, max).join(', ')} …` : t.join(', ');
}

/**
 * Änderungen für saveRoutineChanges (planActions.js), je Änderung ein Eintrag: applyChanges prüft jeden auf dem Stand
 * nach den vorigen, so findet „im Wechsel“ die eben hinzugefügte Übung; eine veraltete hält die übrigen nicht auf.
 */
export const takeChanges = (routineId, edits) => edits.map(({ text: _t, ...e }, i) => ({ key: `take:${routineId}:${i}`, routineId, edits: [e] }));

/**
 * Was davon in `routine` noch offen ist (applyChanges je Änderung: schon übernommen oder veraltet fällt weg),
 * dazu die Routine danach für die Vorschau. → { edits, routine | null, marks: { itemId: [text] } }
 */
export function openEdits(routine, edits, exercises = []) {
	if (!routine || !edits?.length) return { edits: [], routine: null, marks: {} };
	const res = applyChanges(routine, takeChanges(routine.id, edits), exercises);
	const keep = edits.filter((_, i) => res.applied.includes(`take:${routine.id}:${i}`));
	const marks = {};
	for (const e of keep) {
		const id = e.type === 'add' ? e.item.id : e.itemId;
		(marks[id] ||= []).push(e.type === 'add' ? 'neu' : e.text);
	}
	return { edits: keep, routine: res.ok && keep.length ? res.routine : null, marks };
}

/**
 * Hinweis an der Übung (Lukas 20. 12. 2026): Wurde das Item in den letzten `n` Einheiten derselben Routine jedes Mal
 * gegen dieselbe Übung getauscht (auch nach Satz 1), deren Key, sonst ''. Zählt nur Einheiten mit lesbarer Spur
 * (`planTrace`); eine Einheit ohne Spur oder ohne diesen Tausch unterbricht die Reihe. Der Tausch muss von der Übung
 * ausgehen, die heute im Plan steht (sonst hat sich die Routine inzwischen geändert).
 * entries: buildEntries/knownEntries (aufsteigend nach Start).
 */
export function repeatSwap(entries, { routineId, itemId, planKey, n = REPEAT_SWAPS } = {}) {
	if (!routineId || !itemId || !planKey || !(n > 0)) return '';
	const last = (entries || []).filter((e) => e?.template === routineId).slice(-n);
	if (last.length < n) return '';
	let to = '';
	for (const e of last) {
		const x = (e.planTrace?.swaps || []).find((w) => w?.item === itemId);
		if (!x || x.from !== planKey || !x.to || x.to === planKey || (to && x.to !== to)) return '';
		to = x.to;
	}
	return to;
}
