// Muskelgruppen der Übungen (exercises.muscles) und ihre Zusammenfassung für Filter und Kurztexte.

export const MUSCLES = [
	{ key: 'brust', label: 'Brust' },
	{ key: 'ruecken_lat', label: 'Latissimus' },
	{ key: 'ruecken_oben', label: 'oberer Rücken' },
	{ key: 'ruecken_unten', label: 'unterer Rücken' },
	{ key: 'schultern', label: 'Schultern' },
	{ key: 'rotatoren', label: 'Rotatorenmanschette' },
	{ key: 'bizeps', label: 'Bizeps' },
	{ key: 'trizeps', label: 'Trizeps' },
	{ key: 'bauch', label: 'Bauch' },
	{ key: 'gesaess', label: 'Gesäß' },
	{ key: 'hueftbeuger', label: 'Hüftbeuger' },
	{ key: 'quadrizeps', label: 'Oberschenkel vorne' },
	{ key: 'beinbeuger', label: 'Oberschenkel hinten' },
	{ key: 'waden', label: 'Waden' },
	{ key: 'ganzkoerper', label: 'Ganzkörper' }
];

export const MUSCLE_KEYS = MUSCLES.map((m) => m.key);
const LABEL = Object.fromEntries(MUSCLES.map((m) => [m.key, m.label]));
export const muscleLabel = (key) => LABEL[key] || '';

// Filtergruppen; der untere Rücken gehört zu Rücken und Rumpf.
export const MUSCLE_GROUPS = [
	{ key: 'brust', label: 'Brust', muscles: ['brust'] },
	{ key: 'ruecken', label: 'Rücken', muscles: ['ruecken_lat', 'ruecken_oben', 'ruecken_unten'] },
	{ key: 'schultern', label: 'Schultern', muscles: ['schultern', 'rotatoren'] },
	{ key: 'arme', label: 'Arme', muscles: ['bizeps', 'trizeps'] },
	{ key: 'beine', label: 'Beine & Gesäß', muscles: ['gesaess', 'hueftbeuger', 'quadrizeps', 'beinbeuger', 'waden'] },
	{ key: 'rumpf', label: 'Rumpf', muscles: ['bauch', 'ruecken_unten'] },
	{ key: 'ganzkoerper', label: 'Ganzkörper', muscles: ['ganzkoerper'] }
];

/** Gehört eine der Muskelgruppen-Angaben zur Filtergruppe? Leere Gruppe = alles. */
export function inGroup(muscles, group) {
	if (!group) return true;
	const g = MUSCLE_GROUPS.find((x) => x.key === group);
	return !!g && (muscles || []).some((m) => g.muscles.includes(m));
}

/** Kurzname der ersten Muskelgruppe für Listenzeilen, z. B. „Beine“. */
export function muscleSummary(muscles) {
	const first = (muscles || []).find((m) => LABEL[m]);
	if (!first) return '';
	const g = MUSCLE_GROUPS.find((x) => x.muscles.includes(first));
	return g ? g.label.split(' ')[0] : LABEL[first];
}
