// Trainersätze außerhalb der laufenden Einheit (Konzept docs/konzepte/wording.md, Paket WK4; entschieden 18. 12. 2026).
// Wechselregel 8: fest je Zeitraum statt je Öffnen. „Woche geschafft“ wählt je Kalenderwoche, Meilensteine je
// Meilenstein, „Dein Jahr“ je Jahr; so steht in Zusammenfassung und auf Start derselbe Satz. Die Sätze in der Einheit
// (Countdown, Bereich, Einheit fertig) wählt `voice.js` über `sid` ohne Wiederholung. Kein Ausrufezeichen, kein Emoji,
// keine Gedankenstriche (sprechbar), höchstens 12 Wörter; schweigt der Trainer (E3), gilt die sachliche Fassung.
// Hier nur, was Start beim Erstaufruf braucht; Monat, Jahr, Aktivität und Körper stehen in `momentLines.js`
// (nachgeladene Seiten, Budget Erstaufruf).

const NB = '\u00a0';
const weeks = (n) => `${n}${NB}${n === 1 ? 'Woche' : 'Wochen'}`;

/** Fester Index aus einem Schlüssel (FNV-1a), gleich auf jedem Gerät. */
export function pickIndex(key, n) {
	let h = 0x811c9dc5;
	for (const ch of String(key)) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0;
	return n > 0 ? h % n : 0;
}

/**
 * Ein Satz aus `pool` (Funktionen mit Werten oder Texte) für `key`. Der Index hängt nur am Schlüssel; fehlt dem
 * gewählten Satz ein Wert (`null`, Regel 3), gilt der erste Satz. So wählen Start und Zusammenfassung denselben Satz,
 * auch wenn dort ein Wert fehlt.
 */
export function pick(pool, key, vals = {}) {
	const line = (p) => (typeof p === 'function' ? p(vals) : p);
	return line(pool[pickIndex(key, pool.length)]) || line(pool[0]) || '';
}

/**
 * „Woche geschafft“ (alle Teil-Soll erfüllt), je Kalenderwoche fest. `streak` = Wochen mit Kraft-Soll in Folge;
 * `both` = Kraft- und Ausdauer-Soll sind beide gesetzt (sonst nennt kein Satz den fehlenden Teil).
 */
export const WEEK_DONE = [
	({ both }) => (both ? 'Woche geschafft, Kraft und Ausdauer erfüllt.' : null),
	({ streak, kraftSoll }) => (kraftSoll && streak > 1 ? `Woche geschafft. Seit ${weeks(streak)} erfüllst du dein Kraft-Soll.` : null),
	({ both, kraft, minutes }) => (both && kraft > 0 && minutes > 0 ? `Soll erfüllt, ${kraft}-mal Kraft und ${minutes}${NB}Minuten Ausdauer.` : null)
];

/** Satz „Woche geschafft“; `calm` (E3) bzw. „Erfolge zeigen“ aus → sachlich ohne Wertung. */
export function weekDoneLine({ key = '', streak = 0, kraft = 0, minutes = 0, kraftSoll = 1, soll = 1, calm = false } = {}) {
	if (calm) return 'Woche geschafft.';
	const vals = { streak, kraft: Math.round(kraft), minutes: Math.round(minutes), kraftSoll: kraftSoll > 0, both: kraftSoll > 0 && soll > 0 };
	return pick(WEEK_DONE, `woche:${key}`, vals) || 'Woche geschafft.';
}

/** „Wieder da“ (wording.md, Start): nach einer Pause, ohne Vorwurf; je Kalenderwoche fest. Ohne Routine heute nur der erste Teil. */
const BACK = [
	['Schön, dass du zurück bist.', (r) => `Heute ${r}.`],
	['Neuer Anlauf.', (r) => `${r} ist dran.`]
];
export function backLine({ key = '', routine = '', calm = false } = {}) {
	if (calm) return { title: 'Willkommen zurück', sub: 'Die Pause ist vorbei.' };
	const [title, sub] = BACK[pickIndex(`zurueck:${key}`, BACK.length)];
	return { title, sub: routine ? sub(routine) : '' };
}

/** Wieder da ohne geplante Pause: die letzte Einheit liegt mehr als 14 Tage zurück (wording.md, Lage „wieder da“, G). */
export const BACK_DAYS = 14;
