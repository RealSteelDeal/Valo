import { kcalRange } from './format.js';
import { countsAsSet } from './sets.js';

// Kennzahlen einer Einheit: erledigte/geplante Sätze, Ausdauer-Minuten (alle Cardio-Teile, seit 7. 12. 2026), Anstrengung
// (Session-RPE nach Foster 2001) und Trainingslast = Anstrengung × Dauer in Minuten.

// Foster nennt die 1 „very, very easy“; in der App „sehr leicht“ (Lukas 31. 12. 2026)
export const RPE_ANCHORS = { 1: 'sehr leicht', 2: 'leicht', 3: 'moderat', 4: 'etwas schwer', 5: 'schwer', 7: 'sehr schwer', 10: 'maximal' };
// (G) Die Skala hat zu 6, 8 und 9 kein Wort; eigene Zwischenworte, damit jeder Wert anders heißt (Lukas 31. 12. 2026)
const RPE_BETWEEN = { 6: 'schwer bis sehr schwer', 8: 'mehr als sehr schwer', 9: 'fast maximal' };

/** Beschreibung zum Wert; '' ohne gültigen Wert. */
export const rpeLabel = (v) => RPE_ANCHORS[v] || RPE_BETWEEN[v] || '';

/** Ausdauer-Minuten: alle Cardio-Teile zählen (ein Topf, 7. 12. 2026; vorher nur `phase` „ausdauer“). */
export const cardioMinutes = (list = []) => (list || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0);

export const sessionLoad = (rpe, minutes) => (rpe >= 1 && minutes > 0 ? Math.round(rpe * minutes) : 0);

/** Kennzahlen eines wartenden Outbox-Eintrags. */
export const pendingStats = (o) => ({
	sets: o.sets.filter(countsAsSet).length,
	cardio: o.cardio,
	zone2: cardioMinutes(o.cardio)
});

/** Kurzzeile für Listen, z. B. „Sätze 14/14 · Ausdauer 38 min“ (geschützte Leerzeichen: „Ausdauer 38 min“ bricht nie um). */
export function summaryParts({ kind, sets, setsPlanned, zone2, kcal }) {
	const parts = [];
	// sets undefined = noch nicht geladen bzw. offline: Strich statt falscher 0
	if (sets == null) { if (kind === 'kraft') parts.push(`Sätze –${setsPlanned ? `/${setsPlanned}` : ''}`); }
	else if (kind === 'kraft' || sets) parts.push(`Sätze ${sets}${setsPlanned ? `/${setsPlanned}` : ''}`);
	if (zone2) parts.push(`Ausdauer\u00a0${Math.round(zone2)}\u00a0min`);
	if (kcal?.high) parts.push(kcalRange(kcal, 'kcal aktiv'));
	return parts;
}
