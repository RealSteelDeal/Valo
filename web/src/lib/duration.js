// „Dauer lernt mit“ (Lukas 23. 12. 2026): Die angezeigte Dauer einer Routine („ca. 80 min“) kommt aus den eigenen
// letzten Einheiten, sobald es genug davon gibt; sonst gilt die Schätzung aus dem Rechenmodell. Gleiche Auswahl wie
// S7 in „Plan aktualisieren“ (`sampleDurations`): nur Einheiten mit dem heutigen Stand der Routine (`plan_trace.rv`),
// ohne Zeitbudget, nicht über dem Doppelten der Schätzung (vergessen zu beenden). Alle Regeln (G). Rein.
// Gerechnet wird weiter mit dem Modell, wo gekürzt oder verglichen wird („Kürzer“, Zeitbudget, Wochenart „Wenig Zeit“).
import { approxMin } from './format.js';
import { routineFingerprint } from './plantrace.js';

/** Fenster: die letzten 4 passenden Einheiten (G, wie `WINDOW` in planupdate.js). */
export const DURATION_WINDOW = 4;
/** Ab 3 passenden Einheiten gilt der eigene Wert (G, wie `MIN_SESSIONS`). */
export const DURATION_MIN = 3;
/** Über 2 × Schätzung: vergessen zu beenden (G). */
export const FORGOT_FACTOR = 2;

export function median(values) {
	const v = [...values].sort((a, b) => a - b);
	const m = Math.floor(v.length / 2);
	return v.length ? (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) : 0;
}

/**
 * Stichprobe aus Einheiten einer Routine mit passender Spur (`traced`, alt nach neu), `est` = Schätzung in Minuten.
 * → { list (höchstens 4), med (Median in Minuten oder null bei weniger als 3) }
 */
export function sampleDurations(traced = [], est = 0) {
	const list = traced.filter((e) => !e.planTrace?.budget && e.duration > 0 && e.duration <= FORGOT_FACTOR * est).slice(-DURATION_WINDOW);
	return { list, med: list.length >= DURATION_MIN ? median(list.map((e) => e.duration)) : null };
}

/**
 * Dauer zum Anzeigen. `routine` = eigene Routine (Format 2, mit id), `entries` wie aus `buildEntries` (beliebige
 * Reihenfolge), `est` = Schätzung des Modells in Minuten.
 * → { minutes (ungerundet, für `approxMin`), learned (bool), model, count }
 */
export function shownDuration(routine, entries = [], est = 0) {
	const model = Number(est) || 0;
	const none = { minutes: model, learned: false, model, count: 0 };
	if (!routine?.id || !Array.isArray(routine.blocks) || !(model > 0) || !entries?.length) return none;
	const fp = routineFingerprint(routine);
	const traced = entries
		.filter((e) => e.template === routine.id && e.planTrace?.rv === fp)
		.sort((a, b) => +new Date(a.started) - +new Date(b.started));
	const { list, med } = sampleDurations(traced, model);
	return med == null ? none : { minutes: med, learned: true, model, count: list.length };
}

const NB = '\u00a0';
/** Satz der Info-Blase an der Heute-Karte; '' wenn nichts gelernt ist oder beide Werte gerundet gleich sind. */
export function durationWhy(d) {
	if (!d?.learned || approxMin(d.minutes) === approxMin(d.model)) return '';
	return `So lange hast du die letzten ${d.count}${NB}Male meist gebraucht. Gerechnet wären es ca.${NB}${approxMin(d.model)}${NB}min.`;
}
