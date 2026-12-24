// Getippter Wert im Stepper (Code-Review Rest zu Paket E, rein): Ein leeres Feld ist kein Wert (vorher 0, „−“ war
// dann gesperrt und „+“ sprang auf 1 statt auf den kleinsten Wert), eine Kommazahl bleibt, wie sie getippt ist.

/** Zahl aus dem Feld; leer oder kein Zahlwort → NaN. Komma wie Punkt. */
export function stepValue(value) {
	const text = String(value ?? '').trim().replace(',', '.');
	return text === '' ? NaN : Number(text);
}

/** Ausgangswert für einen Schritt: von „2,5“ führt +1 zu 3 und −1 zu 2 (nicht zu 4 bzw. 2 über das Runden). */
export const stepBase = (n, d) => (Number.isInteger(n) ? n : d > 0 ? Math.floor(n) : Math.ceil(n));
