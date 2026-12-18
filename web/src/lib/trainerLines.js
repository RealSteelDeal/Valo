// Trainersätze außerhalb der laufenden Einheit (Konzept docs/konzepte/wording.md, Paket WK4; entschieden 18. 12. 2026).
// Wechselregel 8: fest je Zeitraum statt je Öffnen. „Woche geschafft“ wählt je Kalenderwoche, Meilensteine je
// Meilenstein, „Dein Jahr“ je Jahr; so steht in Zusammenfassung und auf Start derselbe Satz. Die Sätze in der Einheit
// (Countdown, Bereich, Einheit fertig) wählt `voice.js` über `sid` ohne Wiederholung. Kein Ausrufezeichen, kein Emoji,
// keine Gedankenstriche (sprechbar), höchstens 12 Wörter; schweigt der Trainer (E3), gilt die sachliche Fassung.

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

/** Monatsaufgabe geschafft, je Art ein Satz (wording.md „Start, Woche, Erfolge“). */
const MONTH = {
	kraft: 'jede Woche das Kraft-Soll, den ganzen Monat lang.',
	ausdauer: 'jede Woche das Ausdauer-Soll, den ganzen Monat lang.',
	anstrengung: 'bei jeder Einheit die Anstrengung eingetragen, keine ausgelassen.',
	reserve: 'bei jedem Arbeitssatz die Reserve notiert, keinen ausgelassen.',
	neu: 'eine neue Übung ausprobiert.'
};
export const monthDoneLine = (mt) => `Monatsaufgabe geschafft: ${MONTH[mt?.task] || `${mt?.title ?? ''}.`}`;
/** Derselbe Satz ohne Vorspann, groß beginnend: unter der Überschrift „Monatsaufgabe geschafft.“ (Titel höchstens 5 Wörter). */
export const monthDoneSentence = (mt) => {
	const s = MONTH[mt?.task] || `${mt?.title ?? ''}.`;
	return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Letzte Karte von „Dein Jahr“: ein Satz zu den Zahlen (ohne Zahl, die stehen auf den Karten darüber). */
export const yearLine = (year) => `Das alles hast du ${year} selbst geschafft.`;

/** Sonstige Aktivität gespeichert: Minuten nennen, wenn sie zum Soll zählen; „anstrengend“ zählt doppelt (brisk.js). */
export const activitySavedLine = (min, double = false) =>
	min > 0 ? `Aktivität gespeichert, ${min}${NB}Minuten zählen${double ? ' doppelt' : ''} zum Soll.` : 'Aktivität gespeichert.';

/** Körper: eigenes Ziel erreicht. Lob fürs Dranbleiben, nie für den Körper (Regel 4). */
export const bodyGoalLine = (value, show = true) => (show ? `Ziel ${value} erreicht, du bist drangeblieben.` : `Ziel ${value} erreicht.`);
