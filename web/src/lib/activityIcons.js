// Piktogramme der Cardio-Aktivitäten (Aktivitätswahl auf der Timer-Karte, im Abschluss, beim Bearbeiten/Nachtragen und
// im Cardio-Block-Sheet; Rückfall des Vorschaubilds auf der Timer-Karte). Rein, ohne Svelte.
// Stil wie Lucide: 24er-Raster, Linien 2 px, runde Enden, `currentColor`, keine Flächen.
// Eigene Zeichnungen für Valo (G): Lucide 1.74.0 hat weder Laufband noch Crosstrainer, Rudergerät, Treppensteiger
// oder eine laufende Figur. Rad nimmt Lucide `person-cycling` (bis 1.74 `bike`) (passt in Stil und Gegenstand), die Altwerte und „Keine Vorgabe“
// ebenfalls Lucide-Icons. Lizenz der eigenen Zeichnungen: wie der Code der App (eigene Zeichnung, keine fremde Vorlage).
import { ACTIVITIES } from './cardio.js';

/** Eigene Zeichnungen: Name → Knoten [tag, attrs] wie bei Lucide (nur circle und path). */
export const PICTOGRAMS = {
	// Figuren (gehen, laufen) 20 px hoch wie die übrigen Zeichen und die Lucide-Icons daneben (Korrektur B2, B29)
	gehen: [['circle', { cx: 12, cy: 3.18, r: 1 }], ['path', { d: 'M12 6.71v7.06' }], ['path', { d: 'M8.47 12 12 8.47l3.53 3.53' }], ['path', { d: 'm12 13.76-3.53 8.24' }], ['path', { d: 'm12 13.76 2.94 3.53v4.71' }]],
	laufen: [['circle', { cx: 16.57, cy: 3.14, r: 1 }], ['path', { d: 'm15.43 6.57-2.29 6.86' }], ['path', { d: 'M10.86 10.57 14.86 8.29l2.86 4' }], ['path', { d: 'm13.14 13.43-2.86 4H6.29' }], ['path', { d: 'm13.14 13.43 4 2.86-1.71 5.71' }]],
	laufband_gehen: [['circle', { cx: 9, cy: 3, r: 1 }], ['path', { d: 'M9 6v6' }], ['path', { d: 'M6.5 10.5 9 8l4 2.5' }], ['path', { d: 'm9 12-2.5 6' }], ['path', { d: 'm9 12 2 2.5V18' }], ['path', { d: 'M2 21h16l3-11h-3' }]],
	laufband_laufen: [['circle', { cx: 10, cy: 3, r: 1 }], ['path', { d: 'm9.5 6-1.5 5.5' }], ['path', { d: 'M6 9l3-1.5L12 10' }], ['path', { d: 'M8 11.5 6 14H3' }], ['path', { d: 'm8 11.5 3.5 2.5-1 4' }], ['path', { d: 'M2 21h16l3-11h-3' }]],
	crosstrainer: [['circle', { cx: 7, cy: 3, r: 1 }], ['path', { d: 'M7 6v5' }], ['path', { d: 'm7 7.5 4 1.5' }], ['path', { d: 'm7 11-2 5' }], ['path', { d: 'm7 11 2.5 4' }], ['path', { d: 'm13 4-1.5 7' }], ['path', { d: 'M4 17.5 12 15' }], ['circle', { cx: 17.5, cy: 16.5, r: 2.5 }], ['path', { d: 'M3 21h18' }]],
	rudern: [['circle', { cx: 5, cy: 7, r: 1 }], ['path', { d: 'm6 10 2 6' }], ['path', { d: 'm6.5 11.5 4 1' }], ['path', { d: 'M10.5 12.5H17' }], ['path', { d: 'M8 16h9' }], ['circle', { cx: 19.5, cy: 12.5, r: 2 }], ['path', { d: 'M2 19h20' }]],
	stepper: [['circle', { cx: 13, cy: 3, r: 1 }], ['path', { d: 'm13 6-1 4' }], ['path', { d: 'm12.6 7.5 2.9 1.5' }], ['path', { d: 'm12 10-2 3v4' }], ['path', { d: 'm12 10 3 1.5V13' }], ['path', { d: 'M3 21h5v-4h5v-4h5v-4' }]]
};

/** Lucide-Icons (Dateiname unter @lucide/svelte/icons/); `ActivityIcon.svelte` importiert genau diese. */
export const LUCIDE_ICONS = ['person-cycling', 'heart-pulse', 'rotate-ccw'];

/**
 * Aktivität (cardio_logs.device bzw. Vorgabe des Blocks) → Icon: eigene Zeichnung (Name in PICTOGRAMS) oder
 * `lucide:<name>`. Altwerte: „laufband“ (ohne gehen/laufen) wie Laufband gehen, „gemischt“ allgemein Cardio;
 * '' = keine Vorgabe (zuletzt gewählt).
 */
export const ACTIVITY_ICONS = {
	rad: 'lucide:person-cycling',
	crosstrainer: 'crosstrainer',
	laufband_gehen: 'laufband_gehen',
	laufband_laufen: 'laufband_laufen',
	rudern: 'rudern',
	stepper: 'stepper',
	gehen: 'gehen',
	laufen: 'laufen',
	laufband: 'laufband_gehen',
	gemischt: 'lucide:heart-pulse',
	'': 'lucide:rotate-ccw'
};

/** Icon einer Aktivität; unbekannte Werte (künftige Aktivitäten eines neueren Stands) zeigen das allgemeine Cardio-Icon. */
export const iconOf = (key) => ACTIVITY_ICONS[key ?? ''] ?? 'lucide:heart-pulse';

/** Alle Werte, für die es ein Icon geben muss: Aktivitäten aus cardio.js, Altwerte und „keine Vorgabe“. */
export const ICON_KEYS = [...ACTIVITIES.map((a) => a.key), 'laufband', 'gemischt', ''];
