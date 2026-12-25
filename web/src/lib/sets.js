// Satztypen und Reserve je Satz (set_logs.type, failure, rpe). Rein, einzige Abhängigkeit ist der Zahlen-Helfer `num.js`.
// type: '' = Arbeitssatz, 'warmup' = Aufwärmsatz (zählt nirgends mit), 'drop' = Drop-Satz (gehört zum
// vorherigen Arbeitssatz, zählt nur zum Volumen). Alte Sätze ohne Felder sind Arbeitssätze ohne Angabe.

import { numDe } from './num.js';

export const SET_TYPES = ['', 'warmup', 'drop'];
export const isWork = (s) => !s?.type;
export const isWarmup = (s) => s?.type === 'warmup';
export const isDrop = (s) => s?.type === 'drop';
/** Zählt als erledigter Satz (Sätze x/y): nur Arbeitssätze. */
export const countsAsSet = isWork;
/** Zählt zum Volumen: Arbeits- und Drop-Sätze, nie Aufwärmsätze. */
export const countsToVolume = (s) => !isWarmup(s);

/** type/failure/rpe bereinigen: unbekannter Typ → '', Aufwärmsatz nie Versagen und ohne RIR, rpe 0–10 sonst 0. */
export function normalizeSet(s) {
	const type = SET_TYPES.includes(s?.type) ? s.type : '';
	const rpe = Number(s?.rpe);
	const warm = type === 'warmup';
	return { ...s, type, failure: !warm && !!s?.failure, rpe: !warm && rpe >= 0 && rpe <= 10 ? rpe : 0 };
}

// RIR ↔ rpe (Feld set_logs.rpe): rpe = 10 − RIR, „4+“ = 6, 0 = keine Angabe.
export const RIR_OPTIONS = [0, 1, 2, 3, 4]; // 4 bedeutet „4+“
export const rirToRpe = (rir) => (rir == null ? 0 : 10 - Math.min(4, Math.max(0, rir)));
export const rpeToRir = (rpe) => (!(rpe > 0) ? null : rpe >= 10 ? 0 : rpe <= 6 ? 4 : Math.round(10 - rpe));
export const rirLabel = (rpe) => {
	const r = rpeToRir(rpe);
	return r == null ? '' : r >= 4 ? '4+' : String(r);
};
/** Kurztext der Satzangaben im Alltagswort: „2 in Reserve“, „4+ in Reserve“, „Versagen“ oder ''. Die CSV-Spalte „RIR“ nutzt rirLabel. */
export const effortText = (s) => (s?.failure ? 'Versagen' : rirLabel(s?.rpe) ? `${rirLabel(s.rpe)} in Reserve` : '');

/**
 * Vorschlag für die Anstrengung der Einheit (Abschluss, 19. 12. 2026, Variante B): Mittel der Reserve-Angaben aller
 * Arbeitssätze (rpe = 10 − RIR, Versagen = 10), gerundet, ab zwei Sätzen mit Angabe, sonst 0. (F) Faustregel: Die
 * Satz-Anstrengung ist nicht dasselbe wie die Anstrengung der ganzen Einheit; der Regler zeigt den Wert als Vorschlag.
 * `byItem`: { [itemId]: Satzliste } wie `live.s.sets`.
 */
export function effortSuggestion(byItem) {
	const vals = [];
	for (const list of Object.values(byItem || {})) for (const x of list || []) {
		if (!isWork(x)) continue;
		const v = x.failure ? 10 : Number(x.rpe);
		if (v >= 1 && v <= 10) vals.push(v);
	}
	if (vals.length < 2) return 0;
	return Math.min(10, Math.max(1, Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)));
}

const fmtKg = numDe;
/**
 * Satz gegen denselben Arbeitssatz vom letzten Mal (UX-Prüfung E14): nur eine Verbesserung oder Gleichstand, sonst
 * '' (kein Vergleich ist besser als ein entmutigender). `assisted`: weniger Gegengewicht ist mehr.
 */
export function setVsLast(rec, prev, tracking = 'weight_reps') {
	if (!rec || !prev) return '';
	const n = (v) => Number(v) || 0;
	if (tracking === 'time') {
		const d = n(rec.seconds) - n(prev.seconds);
		return d > 0 ? `${d} s länger als letztes Mal` : d === 0 && n(rec.kg) >= n(prev.kg) ? 'wie letztes Mal' : '';
	}
	const dr = n(rec.reps) - n(prev.reps);
	const dk = tracking === 'bodyweight' ? 0 : Math.round((tracking === 'assisted' ? n(prev.kg) - n(rec.kg) : n(rec.kg) - n(prev.kg)) * 100) / 100;
	if (dk > 0 && dr >= 0) return tracking === 'assisted' ? `${fmtKg(dk)} kg weniger Gegengewicht als letztes Mal` : `${fmtKg(dk)} kg mehr als letztes Mal`;
	if (dk === 0 && dr > 0) return `${dr} Wdh mehr als letztes Mal`;
	if (dk === 0 && dr === 0) return 'wie letztes Mal';
	return '';
}
