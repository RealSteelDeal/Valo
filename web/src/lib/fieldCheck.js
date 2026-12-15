// Eingaben prüfen und fehlende Angaben zeigen (Gruppe G08, Leitentscheidung C „Mischregel“; L-V19 mit L-E04, L-V16).
// - Prüfen beim Verlassen des Felds und beim Absenden, nie während des Tippens rot.
// - Fehler am Feld mit Feldname und Bereich („Körpergewicht 30–250 kg“, „Satzgewicht 0–1000 kg“).
// - Hauptknopf: in Formularen mit mehreren Feldern tippbar, ein Tipp springt zum ersten Fehler (revealFirst) und
//   nennt „2 Angaben fehlen“; fehlt nur eine einzige Wahl, ist er gesperrt und der Grund steht direkt darüber.
// - Ungültige Werte bleiben sichtbar zum Korrigieren, werden nicht still gelöscht; Speichern nimmt sie nicht und sagt es.
const NB = ' ';

/** Bereiche mit Feldnamen (L-E04, L-V19). Einheit '' = ohne Einheit. */
export const RANGES = {
	setKg: { label: 'Satzgewicht', min: 0, max: 1000, unit: 'kg' },
	bodyKg: { label: 'Körpergewicht', min: 30, max: 250, unit: 'kg' },
	reps: { label: 'Wdh', min: 0, max: 200, unit: '' },
	minutes: { label: 'Minuten', min: 1, max: 180, unit: '' },
	pulse: { label: 'Puls', min: 30, max: 230, unit: '/min' }
};

/** „Körpergewicht 30–250 kg“ bzw. „Minuten 1–180“. */
export function rangeText(r) {
	return `${r.label} ${r.min}–${r.max}${r.unit ? `${NB}${r.unit}` : ''}`;
}

/** Zahl aus einer Eingabe (Komma oder Punkt); '' bzw. Unsinn → null. */
export function parseNum(v) {
	const s = String(v ?? '').trim().replace(',', '.');
	if (!s) return null;
	const n = Number(s);
	return Number.isFinite(n) ? n : NaN;
}

/** Fehlertext für ein Feld ('' = gültig oder leer und optional). range: Schlüssel aus RANGES oder eigener Bereich. */
export function rangeError(value, range, { required = false } = {}) {
	const r = typeof range === 'string' ? RANGES[range] : range;
	const n = parseNum(value);
	if (n === null) return required ? rangeText(r) : '';
	return Number.isNaN(n) || n < r.min || n > r.max ? rangeText(r) : '';
}

/** „Puls nicht gespeichert: außerhalb 30–230 /min“. */
export function notSaved(range) {
	const r = typeof range === 'string' ? RANGES[range] : range;
	return `${r.label} nicht gespeichert: außerhalb ${r.min}–${r.max}${r.unit ? `${NB}${r.unit}` : ''}`;
}

/** „1 Angabe fehlt“ / „2 Angaben fehlen“ ('' bei 0). */
export const missingText = (n) => (n > 0 ? (n === 1 ? '1 Angabe fehlt' : `${n} Angaben fehlen`) : '');

/**
 * Mischregel C: Knopf gesperrt nur, wenn genau eine Wahl fehlt (der Grund steht darüber); sonst tippbar.
 * → { disabled, reason }.
 */
export function submitState({ missing = 0, singleChoice = false, reason = '' } = {}) {
	if (missing > 0 && singleChoice) return { disabled: true, reason };
	return { disabled: false, reason: '' };
}

/**
 * Zum ersten ungültigen bzw. fehlenden Feld im Container springen und es fokussieren
 * ([aria-invalid="true"], dann [data-missing]). Rückgabe: das Feld oder null.
 */
export function revealFirst(root, { smooth = true } = {}) {
	const el = root?.querySelector?.('[aria-invalid="true"], [data-missing]');
	if (!el) return null;
	el.scrollIntoView?.({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
	el.focus?.({ preventScroll: true });
	return el;
}
