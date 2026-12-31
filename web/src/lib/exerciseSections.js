// Abschnitte des Übungskatalogs (18. 12. 2026): Eigene, die sieben Muskelgruppen, Mobilität & Dehnen, Cardio.
// Eine Übung steht genau einmal, bei der Muskelgruppe ihres ersten Muskels (wie `muscleSummary`).
// `rep` = Übung, deren Bild die Kachel zeigt (G).
import { MUSCLE_GROUPS } from './muscles.js';
import { isOwn } from './exercises.js';

const REP = { brust: 'kh_bank', ruecken: 'lz', schultern: 'kh_seit', arme: 'kc', beine: 'gs', rumpf: 'plk', ganzkoerper: 'eg_burpee', mobil: 'dh_hb', cardio: 'warm' };

// zweites Bild der Folge, wo die erste Haltung gleich aussieht (Schultern und Arme: beide stehend mit Hanteln, S-040)
const REP_FRAME = { schultern: 1, arme: 1 };

export const EX_SECTIONS = [
	{ key: 'eigene', label: 'Eigene Übungen' },
	...MUSCLE_GROUPS.map((g) => ({ key: g.key, label: g.label, rep: REP[g.key], frame: REP_FRAME[g.key] || 0 })),
	{ key: 'mobil', label: 'Mobilität & Dehnen', rep: REP.mobil },
	{ key: 'cardio', label: 'Ausdauer', rep: REP.cardio }
];

/** Abschnitt einer Übung (Key aus EX_SECTIONS). */
export function exerciseSection(e, uid = '') {
	if (e.user && isOwn(e, uid)) return 'eigene';
	if (e.kind === 'cardio') return 'cardio';
	if (e.kind === 'dehnen' || e.kind === 'schulter') return 'mobil';
	const first = (e.muscles || [])[0];
	return MUSCLE_GROUPS.find((g) => g.muscles.includes(first))?.key || 'ganzkoerper';
}

export const EX_VIEW_KEY = 'tl-ex-view';
const VIEWS = ['liste', 'gruppen'];
/** Ansicht des Katalogs auf diesem Gerät: „liste“ (Vorgabe) oder „gruppen“. */
export function readExView() {
	try {
		const v = globalThis.localStorage?.getItem(EX_VIEW_KEY);
		return VIEWS.includes(v) ? v : 'liste';
	} catch {
		return 'liste';
	}
}
export function writeExView(v) {
	try {
		if (VIEWS.includes(v)) globalThis.localStorage?.setItem(EX_VIEW_KEY, v);
	} catch { /* privater Modus: Wahl gilt nur bis zum Neuladen */ }
}
