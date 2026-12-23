import { userField, mergeKeys } from './userField.js';
import { gearKeys } from './gear.js';

// Scheibenrechner (users.plates, am Konto, offline nachgereicht): verfügbare Scheiben und je Übung
// Leergewicht (Stange/Schlitten) und ob beidseitig beladen wird. Nur für Gewicht × Wdh.
// Gerechnet wird in Einheiten zu 0,25 kg (Ganzzahlen); je Scheibe unbegrenzt viele (ein Studio hat genug Paare).

export const PLATE_CHOICES = [50, 25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5];
export const DEFAULT_AVAIL = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DEFAULT_SETUP = { base: 20, sides: 2 };

/**
 * Vorbelegung beim Einschalten von „Mit Scheiben beladen“ nach der Ausrüstung der Übung (G): Langhantel 20 kg,
 * SZ-Stange 10 kg, Kurzhantel 2 kg (Griff einer verstellbaren Hantel), Landmine nur die Scheiben (eine Seite).
 */
export function plateDefault(ex) {
	if (ex?.key === 'lh_landmine') return { base: 0, sides: 1 };
	const keys = gearKeys(ex);
	if (keys.includes('langhantel')) return { ...DEFAULT_SETUP };
	if (keys.includes('sz')) return { base: 10, sides: 2 };
	if (keys.includes('kurzhantel') && !keys.includes('kettlebell')) return { base: 2, sides: 2 };
	// (F) Faustregel, fachlich nicht geprüft (L-Z01): Maschine bzw. Schlitten ohne Leergewicht; der Nutzer ändert es
	if (keys.includes('maschine')) return { base: 0, sides: 2 };
	return { ...DEFAULT_SETUP };
}
const MAX_EX = 200;
const MAX_BASE = 300;
const MAX_SIDE_UNITS = 300 * 4; // höchstens 300 kg je Seite

const units = (kg) => Math.round(Number(kg) * 4);
const kgOf = (u) => u / 4;
const round2 = (v) => Math.round(v * 100) / 100;

/** Normalisiert users.plates: unbekannte Scheiben weg, absteigend, mindestens eine; ≤ 200 Übungen, base 0–300, sides 1|2. */
export function validPlates(v) {
	const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	const avail = [...new Set((Array.isArray(o.avail) ? o.avail : []).map(Number).filter((p) => PLATE_CHOICES.includes(p)))].sort((a, b) => b - a);
	const ex = {};
	const src = o.ex && typeof o.ex === 'object' && !Array.isArray(o.ex) ? o.ex : {};
	for (const [key, s] of Object.entries(src)) {
		if (Object.keys(ex).length >= MAX_EX) break;
		const base = Number(s?.base);
		if (!key || !s || typeof s !== 'object' || !Number.isFinite(base) || base < 0 || base > MAX_BASE) continue;
		ex[key] = { base: units(base) / 4, sides: Number(s.sides) === 1 ? 1 : 2 };
	}
	return { avail: avail.length ? avail : [...DEFAULT_AVAIL], ex };
}

export const plates = userField('plates', { avail: DEFAULT_AVAIL, ex: {} }, validPlates, { merge: (b, l, s) => mergeKeys(b, l, s, ['ex']) });
export const plateSetup = (key, v = plates.get()) => v.ex[key] || null;

/** Übung einrichten (setup { base, sides }) oder mit null entfernen. */
export function setPlateSetup(key, setup) {
	const v = plates.get();
	const ex = { ...v.ex };
	if (setup) ex[key] = { base: Number(setup.base) || 0, sides: setup.sides === 1 ? 1 : 2 };
	else delete ex[key];
	return plates.set({ ...v, ex });
}

export const setAvailable = (list) => plates.set({ ...plates.get(), avail: list });

/**
 * Wenigste Scheiben je erreichbarer Summe (0,25-kg-Einheiten) bis `max`; bei Gleichstand die Liste
 * mit den größeren Scheiben zuerst (30 → 25 + 5, nicht 20 + 10). Nicht gierig: Bei {15, 10} geht 20 = 10 + 10.
 */
function table(avail, max) {
	const ps = [...new Set(avail.map(units).filter((u) => u > 0))].sort((a, b) => b - a);
	const best = new Array(max + 1).fill(null);
	best[0] = [];
	const better = (a, b) => {
		if (a.length !== b.length) return a.length < b.length;
		for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
		return false;
	};
	for (let s = 1; s <= max; s++) {
		for (const p of ps) {
			const prev = p <= s ? best[s - p] : null;
			if (!prev) continue;
			const cand = [...prev, p].sort((a, b) => b - a);
			if (!best[s] || better(cand, best[s])) best[s] = cand;
		}
	}
	return best;
}

const result = (sum, list, { base, sides }) => ({ kg: round2(base + (sides * sum) / 4), perSide: list.map(kgOf) });

/**
 * Scheiben für `target` kg: { exact: true, kg, perSide } oder { exact: false, below, above } (je { kg, perSide }
 * oder null). Unter dem Leergewicht: below null, above = Leergewicht ohne Scheiben.
 */
export function loadFor(target, setup, avail = DEFAULT_AVAIL) {
	const base = Number(setup?.base) || 0;
	const sides = setup?.sides === 1 ? 1 : 2;
	const cfg = { base, sides };
	const t = Number(target);
	if (!Number.isFinite(t) || t < base) return { exact: false, below: null, above: result(0, [], cfg) };
	const want = ((t - base) * 4) / sides; // Einheiten je Seite, evtl. nicht ganzzahlig
	const max = Math.min(MAX_SIDE_UNITS, Math.ceil(want) + Math.max(0, ...avail.map(units)));
	const best = table(avail, max);
	const whole = Math.abs(want - Math.round(want)) < 1e-9 ? Math.round(want) : null;
	if (whole != null && whole <= max && best[whole]) return { exact: true, ...result(whole, best[whole], cfg) };
	let below = null;
	for (let s = Math.min(max, Math.ceil(want) - 1); s >= 0; s--) if (s < want && best[s]) { below = result(s, best[s], cfg); break; }
	let above = null;
	for (let s = Math.floor(want) + 1; s <= max; s++) if (s > want && best[s]) { above = result(s, best[s], cfg); break; }
	return { exact: false, below, above };
}

/** Nächstes erreichbares Gewicht ≤ kg (für den Aufwärm-Vorschlag), mindestens das Leergewicht. */
export function snapDown(kg, setup, avail = DEFAULT_AVAIL) {
	const base = Number(setup?.base) || 0;
	if (!(Number(kg) > base)) return base;
	const r = loadFor(kg, setup, avail);
	return r.exact ? r.kg : r.below?.kg ?? base;
}

const fmtKg = (v) => String(round2(v)).replace('.', ',');
/** „20 + 1,25“ */
export const perSideText = (perSide) => perSide.map(fmtKg).join(' + ');
