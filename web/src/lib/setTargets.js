// Sollwerte je Satz (Lukas 18. 12. 2026, „Neu“): jeder offene Satz zeigt, was letztes Mal in diesem Satz stand.
// Weicht ein erfasster Satz im Gewicht davon ab, rücken die restlichen Sätze um dieselbe Differenz mit (G).
// Wdh bleiben die vom letzten Mal. Rein (nur `sets.js` und `num.js`); Zeit-Übungen haben keine Sollwerte.
import { isWork } from './sets.js';
import { round2 } from './num.js';

const round = round2;

/** Arbeitssätze vom letzten Mal als Grundlage; ohne Verlauf oder bei Zeit-Übungen leer. */
export function baseOf(lastSets, tracking) {
	if (tracking === 'time') return [];
	return (lastSets || []).filter((x) => x && isWork(x)).map((x) => ({ kg: Number(x.kg) || 0, reps: Number(x.reps) || 0 }));
}

/** Satz i vom letzten Mal; weitere Sätze über die damalige Zahl hinaus wie der letzte. */
export const baseAt = (base, i) => (base.length ? base[Math.min(i, base.length - 1)] : null);

/** Gewichtsdifferenz des zuletzt erfassten Satzes zu seinem Sollwert (0 ohne Grundlage). */
export function shiftOf(base, done, tracking) {
	if (tracking === 'bodyweight' || !base.length) return 0;
	for (let j = done.length - 1; j >= 0; j--) {
		const x = done[j];
		if (!x || !isWork(x) || x.check) continue; // auffälliger Satz (Tippfehler?) verschiebt nichts
		return round((Number(x.kg) || 0) - baseAt(base, j).kg);
	}
	return 0;
}

/** Sollwert für Satz i nach den erfassten Sätzen `done`; null ohne Grundlage. */
export function targetAt(base, done, i, tracking) {
	const b = baseAt(base, i);
	if (!b) return null;
	if (tracking === 'bodyweight') return { kg: 0, reps: b.reps };
	return { kg: Math.max(0, round(b.kg + shiftOf(base, done, tracking))), reps: b.reps };
}

/** Unterscheiden sich die Gewichte vom letzten Mal (Pyramide)? */
export function variesKg(base) {
	return base.some((b) => b.kg !== base[0].kg);
}

/** Unterscheiden sich die Wdh vom letzten Mal? */
export function variesReps(base) {
	return base.some((b) => b.reps !== base[0].reps);
}

/**
 * Steigerungs-/Rückstufungshinweis bei einer Pyramide: die Hinweise rechnen vom schwersten (bzw. bei Gegengewicht
 * leichtesten) Satz; der Regler zeigt Satz 1. Die Differenz gilt dann für Satz 1 und rückt mit (`per`).
 */
export function hintForBase(h, base) {
	if (!h || !base.length || !variesKg(base) || h.type === 'time') return h;
	if (h.type === 'reps') return { ...h, kg: base[0].kg }; // „Erst mehr Wdh“: Gewicht bleibt das von Satz 1
	if (h.from == null) return h;
	const per = round(h.kg - h.from);
	return { ...h, kg: Math.max(0, round(base[0].kg + per)), per };
}

/** Unterscheiden sich die Sätze vom letzten Mal (Pyramide o. Ä.)? Nur dann braucht es die Rückfrage mit Liste. */
export function varies(base, from, to) {
	if (!base.length) return false;
	const a = baseAt(base, from);
	for (let i = from + 1; i <= to; i++) {
		const b = baseAt(base, i);
		if (b.kg !== a.kg || b.reps !== a.reps) return true;
	}
	return false;
}

/**
 * Mehrere Sätze auf einmal (Satz 3 direkt angetippt): der erste mit dem Regler `first`, die weiteren mit ihrem
 * Sollwert, verschoben um die Differenz des Reglers zum Sollwert des ersten.
 */
export function planRun(base, from, to, first, tracking) {
	const out = [first];
	const b0 = baseAt(base, from);
	const shift = b0 && tracking !== 'bodyweight' ? round(first.kg - b0.kg) : 0;
	// Gleiche Gewichte bzw. Wdh vom letzten Mal: wie der Regler (wie bisher „alle gleich“)
	const kgs = variesKg(base);
	const reps = variesReps(base);
	for (let i = from + 1; i <= to; i++) {
		const b = baseAt(base, i);
		out.push(b ? { ...first, kg: tracking === 'bodyweight' || !kgs ? first.kg : Math.max(0, round(b.kg + shift)), reps: reps ? b.reps : first.reps } : { ...first });
	}
	return out;
}
