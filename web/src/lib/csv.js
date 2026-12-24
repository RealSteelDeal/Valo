/**
 * Eine CSV-Zelle (Semikolon als Trenner): Text mit `;`, `"` oder Zeilenumbruch in Anführungszeichen, `"` verdoppelt.
 * Gemeinsam für Einheiten- und Körper-CSV, weil beide Freitext (Namen) enthalten.
 */
export const csvCell = (v) => {
	let s = String(v ?? '');
	// Tabellenprogramme rechnen Zellen, die mit = + - @ beginnen, als Formel: Freitext bekommt ein Hochkomma davor.
	// Zahlen (auch negative, „-0,5“) bleiben, wie sie sind.
	if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+(?:[.,]\d+)?$/.test(s)) s = `'${s}`;
	return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
