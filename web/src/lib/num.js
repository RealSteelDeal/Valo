// Zahlen-Helfer (rein, ohne Importe): eine Stelle für das Runden auf zwei Nachkommastellen, die deutsche Schreibweise
// und das Gewichts-Raster. Vorher je Datei neu geschrieben (Code-Review 23. 12. 2026, LOG1-05, TEST-12).

/** Auf zwei Nachkommastellen runden (2,675 → 2,68 wie bisher über `Math.round`). */
export const round2 = (v) => Math.round(v * 100) / 100;

/** Zahl mit Komma statt Punkt, vorher auf zwei Stellen gerundet: 62.5 → „62,5“, 80 → „80“. */
export const numDe = (v) => String(round2(Number(v))).replace('.', ',');

/** Raster from + k × step (k ≥ 1) mit Ergebnis ≥ min. */
export function gridNext(from, min, step) {
	const k = Math.max(1, Math.ceil((min - from) / step - 1e-9));
	return round2(from + k * step);
}
