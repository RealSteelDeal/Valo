/**
 * Eine CSV-Zelle (Semikolon als Trenner): Text mit `;`, `"` oder Zeilenumbruch in Anführungszeichen, `"` verdoppelt.
 * Gemeinsam für Einheiten- und Körper-CSV, weil beide Freitext (Namen) enthalten.
 */
export const csvCell = (v) => {
	const s = String(v ?? '');
	return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
