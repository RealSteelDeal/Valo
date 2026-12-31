import { splitTitle } from './fitLine.js';
import { blockSeconds, estimateMinutes, runs, routineSeconds, BLOCK_CHANGE_SEC } from './routine.js';

// Zeitbudget beim Start („Kürzer“): den aufgelösten Plan (sessionPlan().blocks) auf eine Dauer
// kürzen. Feste Reihenfolge, jeder Schritt kürzt nur, bis es reicht, innerhalb eines Schritts von hinten
// nach vorne. Pausen werden nie verkürzt, nicht weglassbare Blöcke nie weggelassen. Weggelassen wird
// über s.skip (in der Einheit mit „Doch machen“ umkehrbar), gekürzt in der Plan-Kopie.
// Untergrenzen (Aufwärmen/Cool-down 5 min, Ausdauer-Block 15 min) sind allgemeines Trainingswissen, nicht
// fachlich geprüft.
// Gelernte Dauer (Lukas 25. 12. 2026): Mit `learned` rechnet das Kürzen mit der Dauer aus den eigenen letzten
// Einheiten (duration.js), also mit derselben Zahl wie die Heute-Karte. Je Block skaliert (G): Ausdauer-Blöcke
// laufen nach der Uhr und bleiben, wie sie geplant sind, der Rest trägt die ganze Abweichung.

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

/** Bleibt neben der geplanten Ausdauer weniger übrig (Modell oder gelernt), skalieren alle Blöcke gleich (G). */
export const MIN_FLEX_SEC = 300;
/** Ebenso, wenn der Rest unter einem Viertel der Routine liegt oder sein Faktor über das Doppelte bzw. unter die Hälfte ginge (G). */
const MIN_FLEX_SHARE = 0.25;
const MAX_FLEX_FACTOR = 2;

/**
 * Faktor je Block, mit dem die Schätzung des Modells zur gelernten Dauer wird (`learnedMin` Minuten, sonst 1).
 * → (block) => Faktor; die Summe der skalierten Blöcke ergibt genau die gelernte Dauer.
 */
export function blockScale(blocks, learnedMin, est) {
	const learned = (Number(learnedMin) || 0) * 60;
	const model = routineSeconds(blocks, {}, est);
	if (!(learned > 0) || !(model > 0)) return () => 1;
	const last = blocks.at(-1);
	const fixed = blocks.filter((b) => b.type === 'cardio').reduce((a, b) => a + blockSeconds(b, est) - (b === last ? BLOCK_CHANGE_SEC : 0), 0);
	const uniform = () => learned / model;
	if (model - fixed < Math.max(MIN_FLEX_SEC, model * MIN_FLEX_SHARE) || learned - fixed < MIN_FLEX_SEC) return uniform;
	const k = (learned - fixed) / (model - fixed);
	if (k < 1 / MAX_FLEX_FACTOR || k > MAX_FLEX_FACTOR) return uniform;
	return (b) => (b.type === 'cardio' ? 1 : k);
}

/**
 * Plan-Blöcke (sessionPlan) auf `minutes` kürzen. Rein, verändert die Eingabe nicht.
 * Optionen (Planvorschlag, ohne Optionen wie beim Start): `minSets` = Untergrenze in Schritt 5 (Vorgabe 1);
 * `later(item)` = Supersätze/Einzelübungen mit einem solchen Item kürzt Schritt 5 erst in einem zweiten Durchgang;
 * `tracking(item)` = Erfassungsart für Routinen ohne aufgelöste Items (Schätzung wie blockSeconds);
 * `zone2First` = Zone 2 (Schritt 6) vor den Sätzen (Schritt 5) kürzen – Ziele mit Kraft vor Ausdauer (Z3, G);
 * `learned` = gelernte Dauer der ungekürzten Routine in Minuten (`shownDuration`): Budget, `before` und `after`
 * gelten dann in gelernter Zeit (`blockScale`), die Minuten der Ausdauer-Blöcke bleiben Planwerte;
 * `scale(block)` = fertiger Faktor je Block statt `learned` („Rest kürzen“, restCut.js). Ein Ausdauer-Item mit `ran`
 * (schon gelaufene Sekunden) zählt sie bei der Untergrenze mit.
 * → { blocks (Kopie, Sätze/Sekunden/minutes angepasst), skip: { blockId: true },
 *     changes: [{ kind: 'skip'|'warm'|'cool'|'stretch'|'sets'|'zone2'|'prep', blockId, itemIds, label, from, to }],
 *     before (s), after (s), fits, warn (true bei 'prep') }
 */
export function cutPlan(blocks, budgetMin, { minSets = 1, later = null, tracking = null, zone2First = false, learned = null, scale: given = null } = {}) {
	const est = { tracking };
	const scale = given || blockScale(blocks, learned, est);
	const factor = Object.fromEntries(blocks.map((b) => [b.id, scale(b)]));
	const blockSec = (b) => blockSeconds(b, est) * factor[b.id];
	const out = JSON.parse(JSON.stringify(blocks)); // auch für Svelte-Proxys
	const skip = {};
	const changes = [];
	const changed = new Set();
	const target = Math.max(0, Number(budgetMin) || 0) * 60;
	// wie routineSeconds (ohne den Wechsel nach dem letzten Block), je Block mit seinem Faktor
	const total = () => {
		const list = out.filter((b) => !skip[b.id]);
		return list.length ? Math.max(0, list.reduce((a, b) => a + blockSec(b), 0) - BLOCK_CHANGE_SEC * factor[list.at(-1).id]) : 0;
	};
	const before = total();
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
			const room = Math.max(0, sec - Math.max(0, floor - (Number(it.ran) || 0)));
			if (!room) continue;
			const cut = Math.min(room, Math.ceil(over() / factor[b.id] / 60) * 60);
			it.seconds = sec - cut;
			changed.add(b.id);
			changes.push({ kind, blockId: b.id, itemIds: [it.id], label: b.name || FALLBACK[kind], from: minutes(sec + (Number(it.ran) || 0)), to: minutes(it.seconds + (Number(it.ran) || 0)) });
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
				// `done` = schon erfasste Sätze („Rest kürzen“): die Zeile nennt die Sätze der ganzen Übung
				const from = Math.max(...group.map((it) => Number(it.sets) + (Number(it.done) || 0)));
				for (const it of items) it.sets = Number(it.sets) - 1;
				changed.add(b.id);
				// Namen wie in der Übersicht der Einheit; Buchstaben gibt es nur für die Übungen im Wechsel (E-020)
				const label = group.map((it) => (group.length > 1 ? splitTitle(it.name).main : it.name)).join(' + ');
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

/** Alle Kürzungen in einer Zeile für den ersten Blick (Prüfung 23. 12. 2026, E-021): „Aufwärmen 5 min · Ausdauer 15 min · 3 Übungen mit weniger Sätzen“. */
export function changeSummary(changes) {
	const out = [];
	for (const c of changes) {
		if (c.kind === 'skip') out.push(`ohne ${c.label}`);
		else if (['warm', 'cool', 'zone2'].includes(c.kind)) out.push(`${c.label} ${c.to}\u00a0min`);
	}
	const fewer = new Set(changes.filter((c) => c.kind === 'sets' || c.kind === 'stretch').flatMap((c) => c.itemIds || [])).size;
	if (fewer) out.push(`${fewer} ${fewer === 1 ? 'Übung' : 'Übungen'} mit weniger Sätzen`);
	return out.join(' · ');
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
