// Auffällige Sätze (Muster M-12, L-E07 mit L-E41): werden erfasst, aber nicht gefeiert und nicht als Bestwert oder
// „Zum ersten Mal“ gewertet, bis die Person „Stimmt“ oder „Ändern“ wählt. Schwellen (G, von der App festgelegt):
// Gewicht ≥ 1,6× oder ≤ 0,6× des letzten Arbeitsgewichts; mehr als doppelt so viele Wdh wie der bisherige Höchstwert,
// bei einer neuen Übung mehr als die obere Grenze der Wdh-Spanne plus 10; 0 kg an einer Übung mit Gewichtsbezug
// (nicht bei „kg extra“ und ohne Gewicht).

export const JUMP_UP = 1.6; // (G)
export const JUMP_DOWN = 0.6; // (G)
export const REPS_FACTOR = 2; // (G)
export const REPS_NEW_PLUS = 10; // (G)

const upper = (reps) => {
	const parts = String(reps ?? '').split(/[–-]/).map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x > 0);
	return parts.length ? parts.at(-1) : 0;
};

/**
 * Grund, warum ein Satz geprüft werden soll, oder null.
 * set: { kg, reps }; ctx: { lastKg (letztes Arbeitsgewicht der Übung, 0/null = keins), maxReps (bisheriger
 * Höchstwert, 0/null = neue Übung), range (Wdh-Vorgabe der Routine, z. B. '12–15'), loadRef (Bezug nach M-08,
 * 'added' bzw. 'plain' ohne Gewichtspflicht), tracking }.
 * Rückgabe: { kind: 'up' | 'down' | 'reps' | 'nokg', factor? } – der Text kommt aus checkText().
 */
export function suspiciousSet(set, { lastKg = 0, maxReps = 0, range = '', loadRef = 'plain', tracking = 'weight_reps' } = {}) {
	const kg = Number(set?.kg) || 0;
	const reps = Number(set?.reps) || 0;
	const weighted = tracking === 'weight_reps' || tracking === 'assisted';
	if (weighted && kg === 0 && loadRef !== 'added') return { kind: 'nokg' };
	const last = Number(lastKg) || 0;
	if (weighted && last > 0 && kg > 0) {
		const f = kg / last;
		if (f >= JUMP_UP) return { kind: 'up', factor: f };
		if (f <= JUMP_DOWN) return { kind: 'down', factor: f };
	}
	const max = Number(maxReps) || 0;
	if (max > 0 ? reps > REPS_FACTOR * max : upper(range) > 0 && reps > upper(range) + REPS_NEW_PLUS) return { kind: 'reps' };
	return null;
}

/** Zeile „… prüfen“ (Satzkachel bzw. Abschluss); unit = Bezug nach M-08 („kg je Hantel“). */
export function checkText(why, { kg = 0, reps = 0, unit = 'kg' } = {}) {
	if (!why) return '';
	const k = String(kg).replace('.', ',');
	if (why.kind === 'nokg') return 'ohne Gewicht · prüfen';
	if (why.kind === 'reps') return `${reps} Wdh prüfen`;
	return `${k} ${unit.replace(/ /g, ' ')} prüfen`;
}
