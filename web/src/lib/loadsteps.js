import { userField, mergeKeys } from './userField.js';
import { plates as platesField, plateSetup, loadFor } from './plates.js';

// Kleinster Gewichtsschritt je Übung (users.load_steps, am Konto, offline nachgereicht) für Geräte ohne
// Scheiben: Steckgewicht der Maschine, Hantelsprung. Danach richten sich Steigerung, Rückstufung,
// kg-Stepper und das Raster der Aufwärmsätze. Scheiben-Übungen rechnen mit dem Scheibenrechner.

export const STEP_CHOICES = [0.5, 1, 1.25, 2, 2.5, 4, 5, 7, 10]; // 4: Kettlebell-Stufen; 7/10: Steckgewichte mancher Maschinen (G)
export const DEFAULT_STEP = 2.5;
const MAX_EX = 200;

/** Normalisiert users.load_steps: nur Werte aus STEP_CHOICES, höchstens 200 Übungen. */
export function validSteps(v) {
	const src = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	const out = {};
	for (const [key, kg] of Object.entries(src)) {
		if (Object.keys(out).length >= MAX_EX) break;
		if (key && STEP_CHOICES.includes(Number(kg))) out[key] = Number(kg);
	}
	return out;
}

export const loadSteps = userField('load_steps', {}, validSteps, { merge: mergeKeys });

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Kleinster Schritt: Scheiben-Übung → Seiten × kleinste verfügbare Scheibe; sonst Eintrag der Übung; sonst `def`, der
 * Standard der Übung (`defaultStepFor`: Kurzhantel 2 kg, Kettlebell 4 kg), ohne Angabe 2,5.
 */
export function loadStep(key, { plates = platesField.get(), steps = loadSteps.get(), def = DEFAULT_STEP } = {}) {
	const setup = plateSetup(key, plates);
	if (setup) return round2(setup.sides * Math.min(...plates.avail));
	return steps?.[key] || def || DEFAULT_STEP;
}

/** Schritt setzen (kg aus STEP_CHOICES) oder mit null auf den Standard zurück; `def` = Standard der Übung (M-08, defaultStepFor). */
export function setLoadStep(key, kg, def = DEFAULT_STEP) {
	const v = { ...loadSteps.get() };
	if (kg == null || Number(kg) === def) delete v[key];
	else v[key] = Number(kg);
	return loadSteps.set(v);
}

/**
 * Kleinstes erreichbares Gewicht L > from mit L ≥ min: Scheiben-Übung über loadFor (genau, sonst das
 * nächste darüber), sonst im Raster from + k × Schritt (k ≥ 1). Nichts erreichbar → null.
 */
export function nextLoad(from, min, { key, plates = platesField.get(), steps = loadSteps.get(), def = DEFAULT_STEP } = {}) {
	const f = Number(from);
	const target = Math.max(Number(min), f);
	const setup = plateSetup(key, plates);
	if (setup) {
		const r = loadFor(target, setup, plates.avail);
		const kg = r.exact ? r.kg : r.above?.kg;
		if (kg != null && kg > f) return kg;
		// genau `from` getroffen (min = from): eine Stufe darüber
		const up = loadFor(target + 0.25, setup, plates.avail);
		return (up.exact ? up.kg : up.above?.kg) ?? null;
	}
	return gridNext(f, target, loadStep(key, { plates, steps, def }));
}

/** Raster from + k × step (k ≥ 1) mit Ergebnis ≥ min. */
export function gridNext(from, min, step) {
	const k = Math.max(1, Math.ceil((min - from) / step - 1e-9));
	return round2(from + k * step);
}
