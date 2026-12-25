// Abweichungen einer Einheit vom Plan (sessions.plan_trace), Datenbasis für „Plan aktualisieren“.
// Rein, ohne Abhängigkeiten. Nur App-intern: nie CSV, Apple Health, Push oder lokale Mitteilungen.
//
// { v: 1, rv?: Fingerabdruck der Routinen-Blöcke beim Start (routineFingerprint), budget?: { minutes, from, to, skip?: [Block-ID] }, skip?: [Block-ID],
//   swaps?: [{ item: Item-ID, from: Übungs-Key im Plan, to: Übungs-Key in der Einheit }],
//   add?, sets?, link?, rest? (spontane Änderungen der Einheit, L-E12, siehe liveChanges) }
//
// `skip` = selbst weggelassen, `budget.skip` = vom Zeitbudget weggelassen (cutPlan), beide nur, was beim
// Speichern noch weggelassen ist. So verwechseln spätere Vorschläge knappe Zeit nicht mit einer Entscheidung.
// Fehlt `rv`, ist der Routinenstand unbekannt (laufende Einheit eines älteren App-Stands). Fehlt bei einem
// Budget `budget.skip` (ebenso älterer Stand), ist die Herkunft des Weggelassenen unbekannt: dann fehlt auch
// `skip`. Fehlt das ganze Feld, gilt die Einheit als unbekannt (alte Clients und Outbox-Einträge,
// nachgetragene Einheiten).

export const PLAN_TRACE_VERSION = 1;
/** maxSize des Felds in der Migration 1797005000_session_plan_trace.js. */
export const PLAN_TRACE_MAX_BYTES = 10000;
// Grenzen (G): halten den Eintrag sicher unter maxSize, damit ein zu großes Feld nie den Upload blockiert.
// skip und budget.skip teilen sich die Grenze der Listen.
export const TRACE_MAX_LIST = 25;
export const TRACE_MAX_ID = 64;

/** Schlüssel sortiert, damit dieselben Blöcke unabhängig von der Reihenfolge der Felder gleich ergeben. */
function stable(v) {
	if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
	if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
	return JSON.stringify(v ?? null);
}

function fnv1a(str, seed) {
	let h = seed >>> 0;
	for (let i = 0; i < str.length; i++) {
		h ^= str.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h.toString(16).padStart(8, '0');
}

/**
 * Inhaltlicher Stand einer Routine (`rv`): nur Blöcke (Format 2) bzw. Phasen und Blöcke (Format 1), vor dem
 * Kürzen durch das Zeitbudget. Nicht `templates.updated`: das ändert sich auch beim Umbenennen, Sortieren
 * und Archivieren, ohne dass sich der Plan ändert. Kein Kryptohash nötig, nur Gleichheit.
 */
export function routineFingerprint(routine) {
	const blocks = routine?.blocks;
	if (!Array.isArray(blocks) || !blocks.length) return null;
	const src = stable(Number(routine.format) === 2 ? blocks : { blocks, phases: routine.phases ?? null });
	return 'f1:' + fnv1a(src, 0x811c9dc5) + fnv1a(src, 0x01234567);
}

const okId = (v) => typeof v === 'string' && v.length > 0 && v.length <= TRACE_MAX_ID;
const int = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

/**
 * Spur aus der laufenden Einheit (s = tl-live). Ohne Plan-Kopie null.
 * Weggelassen zählt nur, was beim Speichern noch weggelassen ist („Doch machen“ nimmt es zurück), getrennt
 * nach Zeitbudget (plan.budget.skip) und eigener Wahl; Tausch nur, wenn die Übung tatsächlich eine andere ist.
 */
export function planTrace(s) {
	if (!s?.plan || !Array.isArray(s.plan.blocks)) return null;
	// hinzugefügte Übungen stehen für ältere App-Stände auch in der Plan-Kopie (`added: true`, liveEdit.js): kein Plan
	const plan = { ...s.plan, blocks: s.plan.blocks.map((b) => ({ ...b, items: (b.items || []).filter((x) => !x?.added) })) };
	const trace = { v: PLAN_TRACE_VERSION };
	if (okId(plan.rv)) trace.rv = plan.rv;
	const blockIds = new Set(plan.blocks.map((b) => b.id));
	const skipped = Object.keys(s.skip || {}).filter((id) => s.skip[id] && blockIds.has(id) && okId(id)).slice(0, TRACE_MAX_LIST);
	const budget = plan.budget && Number(plan.budget.minutes) > 0 ? plan.budget : null;
	// Budget eines älteren Stands ohne Liste: Herkunft unbekannt
	const byBudget = budget ? (Array.isArray(budget.skip) ? new Set(budget.skip) : null) : new Set();
	if (budget) {
		trace.budget = { minutes: int(budget.minutes), from: int(budget.from), to: int(budget.to), ...(budget.rest ? { rest: true } : {}) };
		if (byBudget) trace.budget.skip = skipped.filter((id) => byBudget.has(id));
	}
	const own = byBudget ? skipped.filter((id) => !byBudget.has(id)) : [];
	if (own.length) trace.skip = own;
	const planKey = Object.fromEntries(plan.blocks.flatMap((b) => b.items || []).map((it) => [it.id, it.key]));
	const swaps = Object.entries(s.swaps || {})
		.filter(([item, to]) => okId(item) && okId(to) && okId(planKey[item]) && planKey[item] !== to)
		.slice(0, TRACE_MAX_LIST)
		.map(([item, to]) => ({ item, from: planKey[item], to }));
	// Tausch nach dem ersten Satz (L-E09): das Item behält die erfassten Sätze, die neue Übung die offenen
	const added = Object.entries(s.added || {}).filter(([id, e]) => okId(id) && e && okId(e.key));
	for (const [, e] of added) if (e.from && okId(planKey[e.from]) && planKey[e.from] !== e.key && swaps.length < TRACE_MAX_LIST && !swaps.some((x) => x.item === e.from)) swaps.push({ item: e.from, from: planKey[e.from], to: e.key });
	if (swaps.length) trace.swaps = swaps;
	Object.assign(trace, liveChanges(s, plan, planKey, added));
	return trace;
}

/**
 * Spontane Änderungen der Einheit (L-E12) für „In die Routine übernehmen“, auch später aus dem Verlauf:
 * add [{ id, block, key, sets, reps, rest, before? }] (hinzugefügt, nicht der Tausch nach Satz 1), sets [{ item, from, to }]
 * (mehr Arbeitssätze als geplant), link [{ item, next }] (im Wechsel), rest [{ item, from, to }] (gewählte Pause).
 */
function liveChanges(s, plan, planKey, added) {
	const out = {};
	const items = Object.fromEntries(plan.blocks.flatMap((b) => (b.items || []).map((it, i) => [it.id, { ...it, block: b.id, next: (b.items || [])[i + 1]?.id || '' }])));
	const logged = (id) => (Array.isArray(s.sets?.[id]) ? s.sets[id].length : 0);
	const add = added
		.filter(([, e]) => !e.from && okId(e.block))
		.sort((a, b) => (Number(a[1].at) || 0) - (Number(b[1].at) || 0))
		.slice(0, TRACE_MAX_LIST)
		.map(([id, e]) => {
			const first = plan.blocks.find((x) => x.id === e.block)?.items?.[0]?.id || '';
			const before = !e.after ? first : items[e.after]?.block === e.block ? items[e.after].next : '';
			const key = okId(s.swaps?.[id]) ? s.swaps[id] : e.key;
			return { id, block: e.block, key, sets: Math.max(int(e.sets) || 1, logged(id)), reps: String(e.reps || '').slice(0, 20), rest: int(e.rest), ...(okId(before) ? { before } : {}) };
		});
	if (add.length) out.add = add;
	const sets = Object.keys(s.more || {})
		.filter((id) => okId(id) && items[id] && !s.skip?.[items[id].block] && logged(id) > int(items[id].sets))
		.slice(0, TRACE_MAX_LIST)
		.map((id) => ({ item: id, from: int(items[id].sets), to: logged(id) }));
	if (sets.length) out.sets = sets;
	const link = Object.entries(s.pairs || {}).filter(([a, b]) => okId(a) && okId(b)).slice(0, TRACE_MAX_LIST).map(([item, next]) => ({ item, next }));
	if (link.length) out.link = link;
	const planRest = (id) => (items[id] ? int(items[id].rest) : int(s.added?.[id]?.rest));
	const rest = Object.entries(s.restSel || {})
		.filter(([id, v]) => okId(id) && int(v) > 0 && int(v) !== planRest(id) && (items[id] || s.added?.[id]))
		.slice(0, TRACE_MAX_LIST)
		.map(([item, v]) => ({ item, from: planRest(item), to: int(v) }));
	if (rest.length) out.rest = rest;
	return out;
}

/** Spur eines Datensatzes bzw. Outbox-Eintrags lesen; fehlend oder unbekannte Version = null. */
export function readPlanTrace(raw) {
	return raw && typeof raw === 'object' && raw.v === PLAN_TRACE_VERSION ? raw : null;
}

const bytes = (v) => new TextEncoder().encode(JSON.stringify(v)).length;

/**
 * Sitzungsdaten für das Create der Outbox: plan_trace nur, wenn lesbar und unter maxSize. Sonst fällt es weg,
 * statt den Upload mit einem Validierungsfehler dauerhaft zu blockieren.
 */
export function traceForUpload(session) {
	if (!session || !('plan_trace' in session)) return session;
	const { plan_trace: raw, ...rest } = session;
	const trace = readPlanTrace(raw);
	return trace && bytes(trace) <= PLAN_TRACE_MAX_BYTES ? { ...rest, plan_trace: trace } : rest;
}
