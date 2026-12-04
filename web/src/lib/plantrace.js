// Abweichungen einer Einheit vom Plan (sessions.plan_trace), Datenbasis für „Plan aktualisieren“.
// Rein, ohne Abhängigkeiten. Nur App-intern: nie CSV, Apple Health, Push oder lokale Mitteilungen.
//
// { v: 1, rv?: templates.updated beim Start, budget?: { minutes, from, to }, skip?: [Block-ID],
//   swaps?: [{ item: Item-ID, from: Übungs-Key im Plan, to: Übungs-Key in der Einheit }] }
//
// Fehlt `rv`, ist der Routinenstand unbekannt (laufende Einheit eines älteren App-Stands). Fehlt das ganze
// Feld, gilt die Einheit als unbekannt (alte Clients und Outbox-Einträge, nachgetragene Einheiten).

export const PLAN_TRACE_VERSION = 1;
/** maxSize des Felds in der Migration 1797005000_session_plan_trace.js. */
export const PLAN_TRACE_MAX_BYTES = 10000;
// Grenzen (G): halten den Eintrag sicher unter maxSize, damit ein zu großes Feld nie den Upload blockiert.
export const TRACE_MAX_LIST = 25;
export const TRACE_MAX_ID = 64;

const okId = (v) => typeof v === 'string' && v.length > 0 && v.length <= TRACE_MAX_ID;
const int = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

/**
 * Spur aus der laufenden Einheit (s = tl-live). Ohne Plan-Kopie null.
 * Weggelassen zählt nur, was beim Speichern noch weggelassen ist („Doch machen“ nimmt es zurück);
 * Tausch nur, wenn die Übung tatsächlich eine andere ist.
 */
export function planTrace(s) {
	const plan = s?.plan;
	if (!plan || !Array.isArray(plan.blocks)) return null;
	const trace = { v: PLAN_TRACE_VERSION };
	if (okId(plan.rv)) trace.rv = plan.rv;
	if (plan.budget && Number(plan.budget.minutes) > 0) {
		trace.budget = { minutes: int(plan.budget.minutes), from: int(plan.budget.from), to: int(plan.budget.to) };
	}
	const blockIds = new Set(plan.blocks.map((b) => b.id));
	const skip = Object.keys(s.skip || {}).filter((id) => s.skip[id] && blockIds.has(id) && okId(id)).slice(0, TRACE_MAX_LIST);
	if (skip.length) trace.skip = skip;
	const planKey = Object.fromEntries(plan.blocks.flatMap((b) => b.items || []).map((it) => [it.id, it.key]));
	const swaps = Object.entries(s.swaps || {})
		.filter(([item, to]) => okId(item) && okId(to) && okId(planKey[item]) && planKey[item] !== to)
		.slice(0, TRACE_MAX_LIST)
		.map(([item, to]) => ({ item, from: planKey[item], to }));
	if (swaps.length) trace.swaps = swaps;
	return trace;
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
