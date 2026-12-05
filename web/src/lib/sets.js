// Satztypen und Reserve je Satz (set_logs.type, failure, rpe). Rein, ohne Abhängigkeiten.
// type: '' = Arbeitssatz, 'warmup' = Aufwärmsatz (zählt nirgends mit), 'drop' = Drop-Satz (gehört zum
// vorherigen Arbeitssatz, zählt nur zum Volumen). Alte Sätze ohne Felder sind Arbeitssätze ohne Angabe.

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
