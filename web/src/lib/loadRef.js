// Gewichtsbezug einer Übung (Muster M-08, L-E05/L-E06): Worauf sich die eingetragenen kg beziehen.
// exercises.load_ref (total | per_dumbbell | added | assist | plain) ist additiv; fehlt es, leitet der Client ihn ab
// wie patternOf: Lang- und SZ-Stange gesamt, Kurzhantel und Kettlebell je Hantel, Zusatzgewicht bei Eigengewicht und
// Zeit-Übungen „extra“, unterstützte Übungen Gegengewicht, sonst nur „kg“. Rein, ohne Abhängigkeiten.
import { loadRefUnit } from './words.js';

export const LOAD_REFS = ['total', 'per_dumbbell', 'added', 'assist', 'plain'];

const flat = (gear) => (Array.isArray(gear) ? gear.flat() : []);

/** Bezug: gesetzter Wert zuerst, sonst aus Erfassungsart und Ausrüstung abgeleitet. */
export function loadRefOf(ex, tracking = ex?.tracking) {
	if (LOAD_REFS.includes(ex?.load_ref)) return ex.load_ref;
	if (tracking === 'assisted') return 'assist';
	if (tracking === 'bodyweight' || tracking === 'time') return 'added';
	const g = flat(ex?.gear);
	// Nur wenn die Übung genau eine Hantelart nennt; „eines davon“-Listen bleiben neutral
	const only = (k) => g.includes(k) && !g.some((x) => x !== k && ['langhantel', 'sz', 'kurzhantel', 'kettlebell', 'maschine', 'kabel'].includes(x));
	if (only('langhantel') || only('sz')) return 'total';
	if (only('kurzhantel')) return 'per_dumbbell';
	return 'plain';
}

/** Einheit am Feld und in Texten („kg je Hantel“). */
export const loadUnit = (ex, tracking) => loadRefUnit(loadRefOf(ex, tracking));

/** Beschriftung über der Gewichtszeile (Variante B, Gruppe G04); leer, wenn nur „kg“ gemeint ist. */
export function loadLabel(ex, tracking) {
	const ref = loadRefOf(ex, tracking);
	return { per_dumbbell: 'Gewicht je Hantel', total: 'Gewicht mit Stange', added: 'Zusatzgewicht', assist: 'Gegengewicht' }[ref] || '';
}

/** Beschriftung des Gewichtsfelds eines Drop-Satzes (DropForm): „Gewicht je Hantel (kg)“, „Gegengewicht (kg)“, sonst „Gewicht (kg)“. */
export const dropLabel = (ex, tracking) => `${loadLabel(ex, tracking) || 'Gewicht'} (kg)`;

/** Standardschritt je Bezug (G, von der App festgelegt): je Hantel 2 kg, Kettlebell 4 kg, sonst 2,5 kg. */
export function defaultStepFor(ex, tracking) {
	if (loadRefOf(ex, tracking) === 'per_dumbbell') return 2;
	const g = flat(ex?.gear);
	if (g.includes('kettlebell') && !g.includes('kurzhantel')) return 4;
	return 2.5;
}

/**
 * Volumen je Bezug (L-E06, (G) von der App festgelegt, fachlich nicht geprüft): bei „je Hantel“ zählen beide Hanteln,
 * also ×2; sonst die eingetragenen kg. Gilt überall, wo Volumen erscheint (Einheit, Bearbeiten, Verlauf je Übung).
 */
export const volumeFactor = (ref) => (ref === 'per_dumbbell' ? 2 : 1);

/** Volumen (Σ kg × Wdh × Faktor) einer schon gefilterten Satzliste; Sätze ohne Werte zählen nicht. */
export const setsVolume = (sets, factor = 1) => sets.reduce((a, s) => a + (Number.isFinite(s.kg * s.reps) ? s.kg * s.reps * factor : 0), 0);

/** Erklärung hinter dem Info-Knopf am Volumen (Verlauf je Übung, Einheit ansehen und bearbeiten). */
export const VOLUME_WHY = 'Bei Kurzhanteln zählen beide Hanteln: kg je Hantel × 2 × Wiederholungen, ohne Aufwärmsätze. Von der App festgelegt.';
