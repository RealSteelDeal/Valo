// Trainersätze der nachgeladenen Seiten (Konzept docs/konzepte/wording.md, WK4): Monatsaufgabe, „Dein Jahr“,
// sonstige Aktivität, Körper-Ziel. Getrennt von `trainerLines.js`, damit sie nicht im Erstaufruf von Start liegen.
// Regeln wie dort: kein Ausrufezeichen, kein Emoji, keine Gedankenstriche, höchstens 12 Wörter.

import { pick } from './trainerLines.js';

const NB = '\u00a0';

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

/**
 * Karte „Kraft · von Anfang bis heute“ im Verlauf (Tonkarte, 23. 12. 2026): je Monat fest, nur wenn mindestens eine
 * Übung über dem Anfang liegt; schweigt der Trainer (E3) oder ist „Erfolge zeigen“ aus, steht kein Satz.
 */
export const JOURNEY = [
	'Das hast du dir Satz für Satz geholt.',
	'Schau, wo du angefangen hast. Der Abstand ist deine Arbeit.',
	'So sieht Dranbleiben aus.'
];
export const journeyLine = ({ key = '', up = 0, show = true } = {}) => (show && up > 0 ? pick(JOURNEY, `kraftweg:${key}`) : '');
