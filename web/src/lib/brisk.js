import { cardioMet } from './energy.js';
import { countsForWho } from './activity.js';

// Zügige Ausdauer zählt doppelt (Konzept docs/konzepte/ausdauer-anstrengend.md, entschieden 15. 12. 2026).
// [6] WHO 2020: anstrengend („vigorous“) ab 6 MET (absolute Skala) bzw. 7–8 von 10 (relative Skala); 150–300 min
// mittel oder 75–150 min anstrengend oder eine gleichwertige Mischung → eine zügige Minute zählt wie zwei.
// Welcher Messwert je Gerät gilt und dass Aufwärmen/Cool-down und Teile ohne Messwert einfach zählen, ist eine
// Setzung der App (G); die Schwelle je Gerät folgt aus `cardioMet` (Compendium-Zuordnung, dort selbst G).
// Gleiche Regel in Go (`push.BriskCardio`), gemeinsame Testtabelle backend/push/testdata/weekly_brisk.json.
export const BRISK_MET = 6;

// wie `cardioRole` in stats.js (Altzeilen ohne Rolle über `phase`); hier eigen, damit brisk.js ohne PocketBase lädt
const roleOf = (c) => (['warm', 'main', 'cool'].includes(c?.role) ? c.role : c?.phase === 'aufwaermen' ? 'warm' : 'main');

// Nur diese Felder gelten als eingetragener Messwert (Stepper, `gemischt` und unbekannte Geräte: keiner).
export const BRISK_MEASURE = {
	laufen: ['speed_kmh'],
	laufband_laufen: ['speed_kmh'],
	laufband_gehen: ['speed_kmh', 'incline_pct'],
	laufband: ['speed_kmh', 'incline_pct'],
	gehen: ['speed_kmh'],
	rad: ['watts'],
	rudern: ['watts'],
	crosstrainer: ['spm']
};

/** Zählt der Cardio-Teil doppelt? Nur Rolle Ausdauer mit eingetragenem Messwert, der `cardioMet` auf ≥ 6 MET bringt. */
export function isBriskCardio(c) {
	if (!c || roleOf(c) !== 'main') return false;
	const fields = BRISK_MEASURE[c.device];
	// gerundet wie `cardioMet` und Go: ein Wert, der auf 0 rundet, ist keiner
	const rounded = (f) => (f === 'speed_kmh' || f === 'incline_pct' ? Math.round(Number(c[f]) * 10) / 10 : Math.round(Number(c[f])));
	if (!fields?.some((f) => rounded(f) > 0)) return false;
	return cardioMet(c).low >= BRISK_MET;
}

/** Zuschlag in Minuten: die Minuten eines zügigen Teils zählen ein zweites Mal. */
export const briskExtra = (c) => (isBriskCardio(c) ? Number(c.minutes) || 0 : 0);

/** Sonstige Aktivität: zählt doppelt bei der Stufe „anstrengend“ (relative Skala der WHO), wenn sie überhaupt zählt. */
export const isBriskActivity = (a) => a?.intensity === 'anstrengend' && countsForWho(a);

/** Messwert, der bei einem Gerät fehlt, damit es doppelt zählen kann (für den Hinweis im Abschluss); null = keiner möglich. */
export const briskHintField = (device) => BRISK_MEASURE[device]?.[0] ?? null;
const HINT_WORD = { speed_kmh: 'Tempo', incline_pct: 'Steigung', watts: 'Watt', spm: 'Schritten/min' };
/** Hinweis an einem Teil ohne Wert, z. B. „Mit Tempo kann das doppelt zählen.“; leer, wenn das Gerät nie doppelt zählt. */
export const briskHint = (device) => (BRISK_MEASURE[device] ? `Mit ${BRISK_MEASURE[device].map((f) => HINT_WORD[f]).join(' oder ')} kann das doppelt zählen.` : '');

// Schwelle je Gerät als Text (aus `cardioMet`, siehe Konzept Abschnitt 3); Steigung am Laufband ab 1 % geht vor dem Tempo.
export const BRISK_FROM = {
	laufen: 'ab 6,4 km/h',
	laufband_laufen: 'ab 6,4 km/h',
	laufband_gehen: 'ab 7,2 km/h ohne Steigung, mit Steigung über 5 %',
	laufband: 'ab 7,2 km/h ohne Steigung, mit Steigung über 5 %',
	gehen: 'ab 7,2 km/h',
	rad: 'ab 90 W',
	rudern: 'ab 100 W',
	crosstrainer: 'ab 150\u00a0Schritten/min'
};

const num = (v) => String(Math.round(Number(v) * 10) / 10).replace('.', ',');

/** Der Wert, mit dem der Teil zügig ist, z. B. „9 km/h“ oder „8 % Steigung“; leer, wenn er nicht zügig ist. */
export function briskValue(c) {
	if (!isBriskCardio(c)) return '';
	if (['laufband_gehen', 'laufband'].includes(c.device) && Number(c.incline_pct) >= 1) return `${num(c.incline_pct)} % Steigung`;
	if (BRISK_MEASURE[c.device][0] === 'speed_kmh') return `${num(c.speed_kmh)} km/h`;
	if (c.device === 'crosstrainer') return `${Math.round(Number(c.spm))}\u00a0Schritte/min`;
	return `${Math.round(Number(c.watts))} W`;
}

export const BRISK_WHO = 'Nach der WHO entsprechen 75 min zügig 150 min in mittlerem Tempo. Deshalb zählen zügige Minuten doppelt zum Soll.';
export const BRISK_SIMPLE = 'Aufwärmen und Cool-down zählen einfach, ohne eingetragenen Wert am Gerät auch.';
export const BRISK_NOTE = 'Die Grenze je Gerät hat die App aus Tabellen zum Energieverbrauch festgelegt.';

/**
 * Inhalt des Info-Blatts „Zügig zählt doppelt“ (WhySheet). parts: [{ label, minutes, value, from }] der zügigen Teile
 * (höchstens 3 werden genannt), acts: [{ label, minutes }] anstrengender Aktivitäten.
 */
export function briskWhy({ parts = [], acts = [], extra = 0, outside = 0 } = {}) {
	const split = [extra > 0 && `${num(extra)}\u00a0min zügig ×2`, outside > 0 && `${num(outside)}\u00a0min sonstige Aktivitäten`].filter(Boolean);
	const lines = [
		...(split.length ? [`Davon ${split.join(' und ')}.`] : []),
		...parts.slice(0, 3).map((p) => `${p.label}, ${num(p.minutes)} min mit ${p.value}. Zügig ${p.from}.`),
		...acts.slice(0, 3).map((a) => `${a.label}, ${num(a.minutes)} min „anstrengend“.`),
		BRISK_WHO,
		BRISK_SIMPLE
	];
	return { title: extra > 0 || parts.length || acts.length ? 'Zügig zählt doppelt' : 'Ausdauer der Woche', data: { lines, note: BRISK_NOTE }, sources: [6, 'G'] };
}
