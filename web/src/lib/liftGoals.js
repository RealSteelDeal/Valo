// Kontofeld users.lift_goals: selbst gesetztes Kraftziel je Übung { <übungs-key>: { kg, reps } }, bei Eigengewicht
// { reps }, bei Zeit { sec }. Gespeichert wird nur das Ziel; alles Weitere rechnet liftGoal.js. Eigene kleine Datei, weil
// das Layout sie im Erstaufruf lädt. Nie in Mitteilungen, CSV, Health oder Push (Tests).
import { userField, mergeKeys } from './userField.js';
import { round2 } from './num.js';

const MAX_EX = 200;
/** Obergrenzen wie `LIMIT` in edit.js (Test), hier ohne dessen Importe. */
export const GOAL_LIMIT = { kg: 1000, reps: 200, seconds: 3600 };

/** Ganze Zahl von 1 bis `max`, sonst null. */
export const int = (v, max) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : null);

/** Ein Ziel normalisieren; null = ungültig. Gegengewicht darf 0 kg sein („ohne Gegengewicht“). */
function validGoal(g) {
	if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
	const sec = int(g.sec, GOAL_LIMIT.seconds);
	if (sec) return { sec };
	const reps = int(g.reps, GOAL_LIMIT.reps);
	if (!reps) return null;
	if (g.kg == null) return { reps };
	return typeof g.kg === 'number' && g.kg >= 0 && g.kg <= GOAL_LIMIT.kg ? { kg: round2(g.kg), reps } : null;
}

/** Normalisiert users.lift_goals: nur gültige Ziele, höchstens 200 Übungen. */
export function validLiftGoals(v) {
	const src = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	const out = {};
	for (const [key, g] of Object.entries(src)) {
		if (Object.keys(out).length >= MAX_EX) break;
		const ok = key && validGoal(g);
		if (ok) out[key] = ok;
	}
	return out;
}

export const liftGoals = userField('lift_goals', {}, validLiftGoals, { merge: mergeKeys });

/** Ziel setzen, mit null entfernen. */
export function setLiftGoal(key, goal) {
	const v = { ...liftGoals.get() };
	if (goal) v[key] = goal;
	else delete v[key];
	return liftGoals.set(v);
}
