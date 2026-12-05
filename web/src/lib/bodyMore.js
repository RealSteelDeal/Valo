import { userField } from './userField.js';
import { dayKey } from './phase.js';
import { goalStartValue, bodyLog } from './body.js';
import { profileField } from './profile.js';

// Weitere Körperdaten am Konto (users.body_more, Konzept koerper-p4.md 3.2.2):
// { v: 1, defs: [], hide: [], log: [], goal?: { kg, start, from: 'YYYY-MM-DD', seen: [kg] } }.
// Eigenes Feld statt profile/body_log, weil ältere Clients unbekannte Schlüssel dort beim Speichern löschen.
// P4-4 (Zwischenziele) nutzt nur `goal`; defs/hide/log (eigene Messwerte, P4-3) und unbekannte Schlüssel
// reicht dieser Stand unverändert durch, damit er Daten eines neueren Clients nicht verliert.
// Das Zielgewicht selbst bleibt profile.goal_kg (eine Quelle); `goal.kg` merkt nur, zu welchem Ziel der Start gehört.

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SEEN_MAX = 200;
const kgOf = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 30 && v <= 250 ? Math.round(v * 100) / 100 : null);
const cents = (v) => Math.round(v * 100);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function validGoal(g) {
	if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
	const kg = kgOf(g.kg), start = kgOf(g.start);
	if (kg == null || start == null || typeof g.from !== 'string' || !DATE.test(g.from)) return null;
	const seen = [...new Set((Array.isArray(g.seen) ? g.seen : []).map(kgOf).filter((v) => v != null))].slice(0, SEEN_MAX);
	return { kg, start, from: g.from, seen };
}

export function validMore(v) {
	const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	const arr = (x) => (Array.isArray(x) ? x : []);
	const out = { ...o, v: 1, defs: arr(o.defs), hide: arr(o.hide), log: arr(o.log) };
	const goal = validGoal(o.goal);
	if (goal) out.goal = goal; else delete out.goal;
	return out;
}

const sameGoal = (a, b) => cents(a.kg) === cents(b.kg) && cents(a.start) === cents(b.start) && a.from === b.from;

/**
 * Zusammenführen je Schlüssel (3-Wege): Was hier seit dem letzten Abgleich geändert wurde, gilt wie hier, alles
 * andere wie am Server. Haben zwei Geräte zum selben Start Zwischenziele gesehen, zählen beide (kein zweiter Hinweis).
 */
export function mergeMore(base, local, server) {
	const out = { ...server };
	for (const k of new Set([...Object.keys(base), ...Object.keys(local)])) {
		if (same(base[k], local[k])) continue;
		if (local[k] === undefined) delete out[k]; else out[k] = local[k];
	}
	if (out.goal && server.goal && out.goal !== server.goal && sameGoal(out.goal, server.goal)) {
		out.goal = { ...out.goal, seen: [...new Set([...out.goal.seen, ...server.goal.seen])].slice(0, SEEN_MAX) };
	}
	return out;
}

export const bodyMore = userField('body_more', { v: 1, defs: [], hide: [], log: [] }, validMore, { merge: mergeMore, secret: true });

/**
 * Welcher Start zum Zielgewicht `goalKg` gehört (rein): `undefined` = nichts zu tun, `null` = `goal` entfernen,
 * sonst der neue `goal`. Neu gesetzt wird, wenn kein Start da ist oder er zu einem anderen Ziel gehört (Ziel im
 * Sheet geändert, von einem älteren Client, einem anderen Gerät oder dem Onboarding; G). Ohne Gewicht wartet es.
 */
export function goalUpdate(goal, { goalKg, log, profileKg, now = new Date() }) {
	const kg = kgOf(goalKg);
	if (kg == null) return goal ? null : undefined;
	if (goal && cents(goal.kg) === cents(kg)) return undefined;
	const start = kgOf(goalStartValue(log, profileKg));
	if (start == null) return goal ? null : undefined;
	return { kg, start, from: dayKey(now), seen: [] };
}

function writeGoal(goal) {
	const next = { ...bodyMore.get() };
	if (goal) next.goal = goal; else delete next.goal;
	return bodyMore.set(next);
}

/** Start an das aktuelle Zielgewicht angleichen; gibt `true` zurück, wenn etwas geschrieben wurde. */
export function syncGoalStart(ctx) {
	// Automatisch: Ist eine der Quellen gesperrt (verschlüsselt, hier noch nicht entschlüsselt), fehlen Ziel bzw. Gewicht
	// nur scheinbar – nichts schreiben, sonst fiele der Start weg.
	if (bodyMore.locked() || profileField.locked() || bodyLog.locked()) return false;
	const next = goalUpdate(bodyMore.get().goal ?? null, ctx);
	if (next === undefined) return false;
	writeGoal(next);
	return true;
}

/** Erreichte Zwischenziele als gesehen merken (einmaliger Hinweis je Konto, nicht je Gerät). */
export function markSeen(kgs) {
	if (bodyMore.locked()) return;
	const goal = bodyMore.get().goal;
	if (!goal || !kgs.length) return;
	const seen = [...new Set([...goal.seen, ...kgs.map(kgOf).filter((v) => v != null)])];
	if (seen.length !== goal.seen.length) writeGoal({ ...goal, seen });
}
