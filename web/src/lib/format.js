// Zahl und Einheit bleiben zusammen (L-V21 mit L-S21 und L-Z14, Gruppe G27): geschütztes Leerzeichen zwischen Zahl und
// Einheit, nach „≈“ und nach „n×“. Ein Helfer für alle Bereiche; Zahlen kommen schon formatiert oder als Zahl
// (dann de-AT mit Komma, höchstens eine Nachkommastelle).
export const NBSP = ' ';

const num = (n) => (typeof n === 'number' ? n.toLocaleString('de-AT', { maximumFractionDigits: 1 }) : String(n));

/** „76 min“, „≈ 308 kcal“ (approx), „115 kg × 12“ (Einheit mit Leerzeichen bleibt als Ganzes zusammen). */
export function unit(n, einheit, { approx = false } = {}) {
	const body = `${num(n)}${NBSP}${String(einheit).replace(/ /g, NBSP)}`;
	return approx ? `≈${NBSP}${body}` : body;
}

/** „2× Kraft“: Anzahl mit „×“ und geschütztem Leerzeichen zum Wort danach. */
export const times = (n, wort) => `${num(n)}×${NBSP}${wort}`;
