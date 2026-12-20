// Tauschen in der Einheit (Verschlanken V19 b, N23; rein): höchstens drei gleichwertige Vorschläge für „Statt <Übung>“.
// Reihenfolge: erst die Alternativen der Übung (Katalog), dann `ranking` aus suggest.js für den Platz der Übung (Muster,
// bei „Arm/Bein isoliert“ mit Hauptmuskel). Nie unter den Vorschlägen: gemiedene Belastung, fehlendes Gerät, „Lieber nicht“
// (und „fehlt im Studio“); in der Suche bleiben sie mit Markierung wählbar. Eine Übung mit offener Klären-Frage reiht
// `ranking` hinter die übrigen; landet sie doch unter den drei, trägt sie die Markierung aus `exerciseFlag`.
// „Was fällt schwer?“ wirkt hier nicht (nur Planvorschlag und Plan aktualisieren, ease.js).
// Gesperrtes Trainingsprofil (verschlüsselt, Gerät ohne Schlüssel): keine Vorschläge – ohne Einschränkungen und Geräte
// wären „gleichwertige“ Vorschläge geraten; der Picker öffnet dann gleich die Suche mit dem Hinweis zum Entsperren.
// Übungen, die in der Einheit ohnehin noch dran sind (`exclude`), schlägt der Tausch nicht vor (G): sonst macht man sie
// doppelt, und ein Vorschlagsplatz wäre verschenkt.
import { makeCtx, ranking, slotOf } from './suggest.js';
import { stressOf } from './exercises.js';
import { gearOk } from './gear.js';
import { exerciseFlag } from './coach.js';

export const SWAP_LIMIT = 3; // (G)

/**
 * Vorschläge zum Tauschen.
 * @param {object} ex Übung aus dem Plan (Katalog-Eintrag mit `alternatives`)
 * @param {object} o { exercises, coach, entries, now, legacy, exclude: Keys, die nicht in Frage kommen (alle Übungen der
 *   Einheit), locked: Trainingsprofil auf diesem Gerät gesperrt, limit, avail: Ausrüstung statt des Profils (Set, L-E39) }
 * @returns {{ list: Array<{ ex, flag }>, more: boolean }} `flag` = Markierung „Mit Behandlungsteam klären: …“ oder null
 */
export function swapSuggestions(ex, { exercises = [], coach = {}, entries = [], now = new Date(), legacy = false, exclude = [], locked = false, limit = SWAP_LIMIT, avail = undefined } = {}) {
	if (!ex || locked) return { list: [], more: false };
	const ctx = makeCtx({ coach, exercises, entries, now, legacy });
	// „Heute ohne Studio“ (L-E39): Ausrüstung für daheim statt des Profils
	if (avail !== undefined) ctx.avail = avail;
	const skip = new Set([ex.key, ...exclude]);
	const fits = (x) =>
		x && !x.archived && !skip.has(x.key) &&
		!ctx.missing.has(x.key) && !ctx.dislikes.has(x.key) &&
		gearOk(x, ctx.avail) &&
		!stressOf(x).some((t) => ctx.avoid.has(t));
	const out = [];
	const seen = new Set();
	const push = (x) => {
		if (!fits(x) || seen.has(x.key)) return;
		seen.add(x.key);
		out.push(x);
	};
	const asks = (x) => (x && stressOf(x).some((t) => ctx.ask.has(t)) ? 1 : 0);
	// Alternativen in Katalog-Reihenfolge, solche mit Klären-Frage dahinter (wie `ranking`)
	const alts = (ex.alternatives || []).map((k) => ctx.byKey[k]);
	for (const x of alts.filter((a) => !asks(a))) push(x);
	for (const x of alts.filter((a) => asks(a))) push(x);
	const slot = slotOf(ex);
	if (slot) for (const x of ranking(slot, ctx).list) push(x);
	return {
		list: out.slice(0, limit).map((x) => ({ ex: x, flag: flagOf(x, coach, legacy) })),
		more: out.length > limit
	};
}

/**
 * Darf `to` statt `ex` angeboten werden, ohne dass jemand danach sucht (Hinweis nach 2× gleichem Tausch, 20. 12. 2026)?
 * Gleiche Filter wie die Vorschläge (gemieden, fehlendes Gerät, „Lieber nicht“, „Heute ohne Studio“, schon in der
 * Einheit, gesperrtes Profil) und zusätzlich keine Klären-Markierung, weil der Hinweis keine Markierung trägt.
 */
export function swapTargetOk(ex, to, { exercises = [], coach = {}, legacy = false, exclude = [], locked = false, avail = undefined } = {}) {
	if (!ex || !to || locked) return false;
	const ctx = makeCtx({ coach, exercises, entries: [], now: new Date(), legacy });
	if (avail !== undefined) ctx.avail = avail;
	const x = ctx.byKey[to];
	return !!x && !x.archived && x.key !== ex.key && !exclude.includes(x.key) &&
		!ctx.missing.has(x.key) && !ctx.dislikes.has(x.key) && gearOk(x, ctx.avail) &&
		!stressOf(x).some((t) => ctx.avoid.has(t) || ctx.ask.has(t)) && !exerciseFlag(x, coach, legacy);
}

function flagOf(x, coach, legacy) {
	const f = exerciseFlag(x, coach, legacy);
	return f && f.tone === 'ask' ? f : null;
}
