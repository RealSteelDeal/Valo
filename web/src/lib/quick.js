// Schnellzugriff der Startseite (Variante C, Entscheidung 7. 12. 2026): höchstens drei Zeilen aus Messwerten
// (Gewicht, Taille, Körperfett, eigene aus „Körper“), „Andere Routine starten“, „Aktivität eintragen“ und „Intervall-Timer“.
// Gespeichert nur auf dem Gerät als Kontodaten `tl-quick` (ein Kontowechsel leert es), nie am Server.

import { MEASURE } from './body.js';
import { ownDefs } from './bodyMore.js';

export const QUICK_KEY = 'tl-quick';
export const QUICK_MAX = 3; // (G)
export const QUICK_DEFAULT = ['kg', 'routine'];
// Standardwerte im Schnellzugriff (G): die drei, die man am ehesten regelmäßig misst
const STD = ['kg', 'waist', 'fat'];

/**
 * Wählbare Zeilen in fester Reihenfolge: Gewicht, Taille, Körperfett, aktive eigene Messwerte, Routine, Aktivität, Intervall-Timer.
 * Messwerte: `{ key, kind: 'measure', label, unit, min, max, own }`; sonst `{ key, kind: 'routine'|'activity'|'interval', label, hint }`.
 */
export function quickOptions(more = null) {
	const std = STD.map((k) => ({ key: k, kind: 'measure', label: MEASURE[k].label, unit: MEASURE[k].unit, min: MEASURE[k].min, max: MEASURE[k].max, own: false }));
	const own = more ? ownDefs(more).filter((d) => !d.off).map((d) => ({ key: d.key, kind: 'measure', label: d.label, unit: d.unit, min: d.min, max: d.max, own: true })) : [];
	return [
		...std,
		...own,
		{ key: 'routine', kind: 'routine', label: 'Andere Routine starten', hint: 'Einheit außerhalb deines Wochenplans' },
		{ key: 'activity', kind: 'activity', label: 'Aktivität eintragen', hint: 'Spaziergang, Radtour, Schwimmen\u00a0…' },
		{ key: 'interval', kind: 'interval', label: 'Intervall-Timer', hint: 'Belastung und Pause im Wechsel' }
	];
}

/** Gültige Auswahl: nur Zeichenketten, ohne Dubletten, höchstens drei; unbekannte Schlüssel bleiben (eigene Messwerte laden später). */
export function validQuick(items) {
	if (!Array.isArray(items)) return null;
	const out = [];
	for (const k of items) if (typeof k === 'string' && /^[a-z0-9]{1,20}$/.test(k) && !out.includes(k)) out.push(k);
	return out.slice(0, QUICK_MAX);
}

export function readQuick(storage = globalThis.localStorage) {
	try {
		const v = JSON.parse(storage?.getItem(QUICK_KEY) || 'null');
		const items = v?.v === 1 ? validQuick(v.items) : null;
		return items ?? [...QUICK_DEFAULT];
	} catch {
		return [...QUICK_DEFAULT];
	}
}

export function writeQuick(items, storage = globalThis.localStorage) {
	const next = validQuick(items) ?? [];
	try { storage?.setItem(QUICK_KEY, JSON.stringify({ v: 1, items: next })); } catch { /* voller Speicher: nur für diese Seite */ }
	return next;
}

/** Schalter umlegen: an nur unter drei (sonst unverändert), aus jederzeit. */
export function toggleQuick(items, key, on) {
	if (!on) return items.filter((k) => k !== key);
	if (items.includes(key) || items.length >= QUICK_MAX) return items;
	return [...items, key];
}

/** Zeilen der Startseite in der Reihenfolge der Optionen; unbekannte (gelöschte eigene Messwerte) fallen weg. */
export const quickRows = (items, options) => options.filter((o) => items.includes(o.key));

const DAY = 86400000;
const WD_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const num = (v) => String(v).replace('.', ',');
const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * Unterzeile eines Messwerts: „zuletzt 82,4 kg · Fr“ (Startseite) bzw. „zuletzt 82,4 kg am Freitag“ (`long`, Sheet);
 * „heute“, „gestern“, bis 6 Tage der Wochentag, dann „vor n Wochen“, ab 8 Wochen das Datum; ohne Wert „neu“ (kurz, bricht bei 360 px nicht um, S43).
 * `point` = { date: 'YYYY-MM-DD', value }.
 */
export function lastText(point, unit, now = new Date(), { long = false } = {}) {
	if (!point) return 'neu';
	const [y, m, d] = point.date.split('-').map(Number);
	const day = new Date(y, m - 1, d);
	const diff = Math.round((startOf(now) - day) / DAY);
	const val = `${num(point.value)}${unit ? ` ${unit}` : ''}`;
	let when;
	if (diff <= 0) when = long ? 'heute' : '· heute';
	else if (diff === 1) when = long ? 'gestern' : '· gestern';
	else if (diff < 7) when = long ? `am ${WD_LONG[day.getDay()]}` : `· ${WD_SHORT[day.getDay()]}`;
	else if (diff < 56) {
		const w = Math.floor(diff / 7);
		when = `vor ${w} ${w === 1 ? 'Woche' : 'Wochen'}`;
	} else when = `am ${d}.${m}.${y === now.getFullYear() ? '' : y}`;
	return `zuletzt ${val} ${when}`;
}
