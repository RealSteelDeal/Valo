// Zahl und Einheit bleiben zusammen (L-V21 mit L-S21 und L-Z14, Gruppe G27): geschütztes Leerzeichen zwischen Zahl und
// Einheit, nach „ca.“ und nach „n×“. Ein Helfer für alle Bereiche; Zahlen kommen schon formatiert oder als Zahl
// (dann de-AT mit Komma, höchstens eine Nachkommastelle).
export const NBSP = ' ';

const num = (n) => (typeof n === 'number' ? n.toLocaleString('de-AT', { maximumFractionDigits: 1 }) : String(n));

/** „76 min“, „ca. 308 kcal“ (approx), „115 kg × 12“ (Einheit mit Leerzeichen bleibt als Ganzes zusammen). */
export function unit(n, einheit, { approx = false } = {}) {
	const body = `${num(n)}${NBSP}${String(einheit).replace(/ /g, NBSP)}`;
	return approx ? `ca.${NBSP}${body}` : body;
}

/** „2× Kraft“: Anzahl mit „×“ und geschütztem Leerzeichen zum Wort danach. */
export const times = (n, wort) => `${num(n)}×${NBSP}${wort}`;

/**
 * Geschätzte Minuten („ca. … min“) in 5er-Schritten (Lukas 20. 12. 2026: keine „71 min“, sondern „70 min“): auf das
 * nächste Vielfache von 5 gerundet, mindestens 5; 0 bzw. keine Angabe bleibt 0. Nur für Schätzungen, nie für
 * gemessene oder eingegebene Dauern und nicht für Rechnungen (Soll, Budget), nur für die Anzeige.
 */
export const approxMin = (m) => {
	const n = Number(m) || 0;
	return n > 0 ? Math.max(5, Math.round(n / 5) * 5) : 0;
};

/**
 * Spanne geschätzter Minuten für eine Kopfzeile: „je ca. 60 min“ bei gleichen Werten, sonst „ca. 45–60 min“;
 * ohne Werte leer (statt „Infinity–-Infinity“).
 */
export const minutesSpan = (list) => {
	const l = (list || []).filter((n) => n > 0);
	if (!l.length) return '';
	const lo = Math.min(...l);
	const hi = Math.max(...l);
	return lo === hi ? `je ca.\u00a0${lo}\u00a0min` : `ca.\u00a0${lo}–${hi}\u00a0min`;
};

/** Wie `approxMin`, aber aufgerundet: für Untergrenzen („Kürzer als ca. … geht nicht“), damit sie nie auf dem Budget landen. */
export const approxMinUp = (m) => {
	const n = Number(m) || 0;
	return n > 0 ? Math.max(5, Math.ceil(n / 5) * 5) : 0;
};

/**
 * Dauer einer gekürzten Einheit gegen die Wunschzeit: gerundet wie überall; reicht die Kürzung nicht und landete die
 * Rundung auf oder unter der Wunschzeit (42 bei 40 gewählt), aufgerundet („ca. 45“). Eine Zahl für Untergrenze,
 * Fußzeile und Knopf im Zeitbudget-Sheet, Übersicht und Abschluss (Prüfung 23. 12. 2026, E-004).
 */
/** Spanne „12–15“ zusammenhalten: Wortverbinder (U+2060) nach dem Strich, damit keine Zeile mit „12–“ endet (E-045). */
export const keepRange = (text) => String(text ?? '').replace(/(\d)–(?=\d)/g, '$1–\u2060');

export const cutMin = (to, wanted) => (Number(to) > Number(wanted) && approxMin(to) <= Number(wanted) ? approxMinUp(to) : approxMin(to));
