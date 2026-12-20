import { dayKey } from './phase.js';

// Gesetzliche Feiertage in Österreich (Arbeitsruhegesetz § 7 Abs. 2; W2, Wochenplanung neu 20. 12. 2026). Valo rechnet
// sie selbst aus, ohne externe Anfrage; Ostern nach der Gaußschen Osterformel (Ergänzung von Lichtenberg). Regionale
// Landesfeiertage fehlen bewusst (G): Die App kennt das Bundesland nicht.

/** Ostersonntag (gregorianisch) als Date (Ortszeit, 0:00). */
export function easter(year) {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return new Date(year, month - 1, day);
}

const FIXED = [
	[1, 1, 'Neujahr'],
	[1, 6, 'Heilige Drei Könige'],
	[5, 1, 'Staatsfeiertag'],
	[8, 15, 'Mariä Himmelfahrt'],
	[10, 26, 'Nationalfeiertag'],
	[11, 1, 'Allerheiligen'],
	[12, 8, 'Mariä Empfängnis'],
	[12, 25, 'Christtag'],
	[12, 26, 'Stefanitag']
];
const MOVING = [
	[1, 'Ostermontag'],
	[39, 'Christi Himmelfahrt'],
	[50, 'Pfingstmontag'],
	[60, 'Fronleichnam']
];

const cache = new Map();
/** Feiertage eines Jahres: Map YYYY-MM-DD → Name. */
export function holidaysOf(year) {
	if (cache.has(year)) return cache.get(year);
	const out = new Map();
	for (const [m, d, name] of FIXED) out.set(dayKey(new Date(year, m - 1, d)), name);
	const e = easter(year);
	for (const [n, name] of MOVING) out.set(dayKey(new Date(e.getFullYear(), e.getMonth(), e.getDate() + n)), name);
	cache.set(year, out);
	return out;
}

/** Name des Feiertags am Tag `key` (YYYY-MM-DD oder Date), sonst ''. */
export function holidayOn(key) {
	const k = typeof key === 'string' ? key : dayKey(key);
	return holidaysOf(Number(k.slice(0, 4))).get(k) || '';
}

/**
 * Feiertagszeit um Weihnachten (G): vom 15. 12. bis 6. 1. bietet die Pause „Über die Feiertage“ an, bis zum Sonntag
 * nach dem 6. 1.
 */
export function holidaySeason(now = new Date()) {
	const m = now.getMonth(), d = now.getDate();
	if (!((m === 11 && d >= 15) || (m === 0 && d <= 6))) return null;
	const year = m === 11 ? now.getFullYear() + 1 : now.getFullYear();
	const end = new Date(year, 0, 6);
	end.setDate(end.getDate() + ((7 - end.getDay()) % 7));
	return { to: dayKey(end) };
}
