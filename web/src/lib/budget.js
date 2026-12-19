import { blockSeconds, estimateMinutes, runs, routineSeconds } from './routine.js';

// Zeitbudget beim Start („Kürzer“): den aufgelösten Plan (sessionPlan().blocks) auf eine Dauer
// kürzen. Feste Reihenfolge, jeder Schritt kürzt nur, bis es reicht, innerhalb eines Schritts von hinten
// nach vorne. Pausen werden nie verkürzt, nicht weglassbare Blöcke nie weggelassen. Weggelassen wird
// über s.skip (in der Einheit mit „Doch machen“ umkehrbar), gekürzt in der Plan-Kopie.
// Untergrenzen (Aufwärmen/Cool-down 5 min, Ausdauer-Block 15 min) sind allgemeines Trainingswissen, nicht
// fachlich geprüft.

export const BUDGET_CHOICES = [30, 45, 60];
export const MIN_WARM_SEC = 300;
export const MIN_COOL_SEC = 300;
export const MIN_ZONE2_SEC = 900;

const isZone2 = (b) => b.type === 'cardio' && !!b.cardio?.zone2;
const roleOf = (b) => (b.type === 'cardio' ? b.cardio?.role || 'main' : '');

/** Geschätzte Sekunden des Plans (routineSeconds), weggelassene Blöcke zählen 0; `opts.tracking` wie bei blockSeconds. */
export const planSeconds = (blocks, skip = {}, opts) => routineSeconds(blocks, skip, opts);

const FALLBACK = { warm: 'Aufwärmen', cool: 'Cool-down', zone2: 'Ausdauer' };
const minutes = (sec) => Math.round(sec / 60);
const cardioSeconds = (b) => (b.items || []).reduce((a, it) => a + (Number(it.seconds) || 0), 0);

/**
 * Plan-Blöcke (sessionPlan) auf `minutes` kürzen. Rein, verändert die Eingabe nicht.
 * Optionen (Planvorschlag, ohne Optionen wie beim Start): `minSets` = Untergrenze in Schritt 5 (Vorgabe 1);
 * `later(item)` = Supersätze/Einzelübungen mit einem solchen Item kürzt Schritt 5 erst in einem zweiten Durchgang;
 * `tracking(item)` = Erfassungsart für Routinen ohne aufgelöste Items (Schätzung wie blockSeconds);
 * `zone2First` = Zone 2 (Schritt 6) vor den Sätzen (Schritt 5) kürzen – Ziele mit Kraft vor Ausdauer (Z3, G).
 * → { blocks (Kopie, Sätze/Sekunden/minutes angepasst), skip: { blockId: true },
 *     changes: [{ kind: 'skip'|'warm'|'cool'|'stretch'|'sets'|'zone2'|'prep', blockId, itemIds, label, from, to }],
 *     before (s), after (s), fits, warn (true bei 'prep') }
 */
export function cutPlan(blocks, budgetMin, { minSets = 1, later = null, tracking = null, zone2First = false } = {}) {
	const est = { tracking };
	const blockSec = (b) => blockSeconds(b, est);
	const out = JSON.parse(JSON.stringify(blocks)); // auch für Svelte-Proxys
	const skip = {};
	const changes = [];
	const changed = new Set();
	const target = Math.max(0, Number(budgetMin) || 0) * 60;
	const before = planSeconds(out, {}, est);
	const total = () => planSeconds(out, skip, est);
	const over = () => total() - target;
	const fits = () => over() <= 0;
	const backwards = (f) => [...out].reverse().filter((b) => !skip[b.id] && f(b));

	// 1. Weglassbare Blöcke (nicht die Vorbereitung, nicht Zone 2)
	for (const b of backwards((b) => b.optional && b.type !== 'check' && !isZone2(b))) {
		if (fits()) break;
		skip[b.id] = true;
		changes.push({ kind: 'skip', blockId: b.id, itemIds: b.items.map((it) => it.id), label: b.name, from: minutes(blockSec(b)), to: 0 });
	}

	// 2./3./6. Cardio in ganzen Minuten bis zur Untergrenze kürzen (bzw. Planwert, falls kürzer)
	const shorten = (kind, list, floor) => {
		for (const b of list) {
			if (fits()) break;
			const it = b.items[0];
			const sec = cardioSeconds(b);
			if (!it || b.items.length !== 1) continue;
			const room = Math.max(0, sec - floor);
			if (!room) continue;
			const cut = Math.min(room, Math.ceil(over() / 60) * 60);
			it.seconds = sec - cut;
			changed.add(b.id);
			changes.push({ kind, blockId: b.id, itemIds: [it.id], label: b.name || FALLBACK[kind], from: minutes(sec), to: minutes(it.seconds) });
		}
	};
	shorten('warm', backwards((b) => roleOf(b) === 'warm'), MIN_WARM_SEC);
	shorten('cool', backwards((b) => roleOf(b) === 'cool'), MIN_COOL_SEC);

	// 4. Dehnblöcke: Sätze je Item auf 1, Haltedauer bleibt
	for (const b of backwards((b) => b.type === 'stretch')) {
		if (fits()) break;
		const items = b.items.filter((it) => Number(it.sets) > 1);
		if (!items.length) continue;
		const from = Math.max(...items.map((it) => Number(it.sets)));
		for (const it of items) it.sets = 1;
		changed.add(b.id);
		changes.push({ kind: 'stretch', blockId: b.id, itemIds: items.map((it) => it.id), label: b.name, from, to: 1 });
	}

	if (zone2First) shorten('zone2', backwards(isZone2), MIN_ZONE2_SEC);

	// 5. Kraft: −1 Satz je Supersatz bzw. Einzelübung (min. `minSets`, je Einheit einmal), hinten zuerst;
	// mit `later` erst die Einheiten ohne markiertes Item, dann die übrigen
	const passes = later ? [false, true] : [null];
	for (const pass of passes) {
		for (const b of backwards((b) => b.type === 'sets')) {
			for (const run of runs(b.items).reverse()) {
				if (fits()) break;
				const group = run.map((i) => b.items[i]);
				if (pass !== null && group.some((it) => later(it)) !== pass) continue;
				const items = group.filter((it) => Number(it.sets) > minSets);
				if (!items.length) continue;
				const from = Math.max(...group.map((it) => Number(it.sets)));
				for (const it of items) it.sets = Number(it.sets) - 1;
				changed.add(b.id);
				const names = group.map((it) => it.name).join(' + ');
				const label = group[0].group && group.length > 1 ? `Supersatz ${group[0].group} (${names})` : names;
				changes.push({ kind: 'sets', blockId: b.id, itemIds: items.map((it) => it.id), label, from, to: from - 1 });
			}
		}
	}

	if (!zone2First) shorten('zone2', backwards(isZone2), MIN_ZONE2_SEC);

	// 7. Weglassbare Vorbereitung nur, wenn es sonst nicht reicht
	let warn = false;
	for (const b of backwards((b) => b.optional && b.type === 'check')) {
		if (fits()) break;
		skip[b.id] = true;
		warn = true;
		changes.push({ kind: 'prep', blockId: b.id, itemIds: b.items.map((it) => it.id), label: b.name, from: minutes(blockSec(b)), to: 0 });
	}

	for (const b of out) if (changed.has(b.id)) b.minutes = estimateMinutes(b, est);
	const after = total();
	return { blocks: out, skip, changes, before, after, fits: after <= target, warn };
}

/** Vorschauzeile (deutsch) zu einer Änderung aus cutPlan. */
export function changeText(c) {
	switch (c.kind) {
		case 'skip': return `Weggelassen: ${c.label} (weglassbar)`;
		case 'warm':
		case 'cool':
		case 'zone2': return `Kürzer: ${c.label} ${c.from} → ${c.to}\u00a0min`;
		case 'stretch':
		case 'sets': return `Weniger Sätze: ${c.label} ${c.from} → ${c.to}`;
		case 'prep': return `${c.label} fällt weg – nur, weil es sonst nicht reicht.`;
		default: return '';
	}
}
