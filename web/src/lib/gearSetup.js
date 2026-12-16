// Scheiben und Gewichtsschritt je Übung (L-Z01, Muster M-08): reine Texte und Listen für das Sheet „Gewicht: <Übung>“
// (GearSheet) und das Akkordeon „Scheiben und Gewichte“ der Einstellungen. Daten bleiben, wo sie waren:
// users.plates (Scheiben, Leergewicht, Seiten) und users.load_steps (fester Schritt), kein neuer tl-Schlüssel.
import { DEFAULT_STEP } from './loadsteps.js';

const fmtKg = (v) => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
const NB = ' ';

/**
 * Kurzfassung einer Einrichtung: „Scheiben, Leergewicht 20 kg“ (eine Seite angehängt) bzw. „Schritt 2 kg je Hantel“
 * (Bezug M-08 als `unit`, Vorgabe „kg“); null = Standard.
 */
export function gearLine(key, { plates, steps }, unit = 'kg') {
	const setup = plates?.ex?.[key];
	if (setup) return `Scheiben, Leergewicht ${fmtKg(setup.base)}${NB}kg${setup.sides === 1 ? ', eine Seite' : ''}`;
	if (steps && key in steps) return `Schritt ${fmtKg(steps[key])}${NB}${unit}`;
	return null;
}

/** Zeile über dem Sheet: wie die Liste, ohne Einrichtung „Standard: Schritt 2,5 kg“ bzw. der Standard je Bezug (`def`). */
export const gearSummary = (key, cfg, { unit = 'kg', def = DEFAULT_STEP } = {}) => gearLine(key, cfg, unit) || `Standard: Schritt ${fmtKg(def)}${NB}${unit}`;

/** Eingerichtete Übungen, nach Namen sortiert: [{ key, name, line }]. */
export function gearRows({ plates, steps }, nameOf = (k) => k) {
	const keys = new Set([...Object.keys(plates?.ex || {}), ...Object.keys(steps || {})]);
	return [...keys]
		.map((key) => ({ key, name: nameOf(key), line: gearLine(key, { plates, steps }) }))
		.filter((r) => r.line)
		.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Teaser des Akkordeons: „7 Scheiben · 3 Übungen eingerichtet“ bzw. „… · noch keine Übung eingerichtet“. */
export function gearTeaser(cfg) {
	const n = cfg?.plates?.avail?.length || 0;
	const rows = gearRows(cfg).length;
	return `${n}${NB}${n === 1 ? 'Scheibe' : 'Scheiben'} · ${rows ? `${rows}${NB}${rows === 1 ? 'Übung' : 'Übungen'} eingerichtet` : 'noch keine Übung eingerichtet'}`;
}
