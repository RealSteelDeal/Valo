// Abschlussbildschirm der Einheit (SessionSummary): zuletzt gespeicherte Einheit (lokal, auch offline).
import { shortDay as dayShort } from './progressField.js';
import { dayKey } from './phase.js';

const KEY = 'tl-last-summary';

export function saveSummary(sum) {
	try { localStorage.setItem(KEY, JSON.stringify({ ...sum, at: new Date().toISOString() })); } catch { /* voll */ }
}
export function readSummary() {
	try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}

/** Satz für einen Rekord, z. B. „62,5 kg (vorher 60 kg)“ oder „50 s – vorher 45 s“. */
export function recordText(r) {
	const kg = (v) => `${String(v).replace('.', ',')} kg`;
	const plus = r.kg ? ` mit ${kg(r.kg)}` : '';
	if (r.type === 'time') return `${r.seconds} s${plus} – vorher ${r.prevSeconds} s`;
	if (r.type === 'kg') return r.prevKg ? `${kg(r.kg)} × ${r.reps} – vorher ${kg(r.prevKg)}` : `${kg(r.kg)} × ${r.reps}`;
	if (r.type === 'reps') return `${r.reps} Wdh${plus} – vorher ${r.prevReps}`;
	if (r.seconds) return `${r.seconds} s${plus}`;
	return r.kg ? `${kg(r.kg)} × ${r.reps}` : `${r.reps} Wdh`;
}

/** „3.12.“ wie die übrigen Kurzdaten (`shortDay` in progressField.js), aus einem anderen Jahr „3.12.2025“ (Ortszeit; A46). */
export function shortDay(iso, now = new Date()) {
	const d = new Date(String(iso || '').replace(' ', 'T'));
	if (!iso || Number.isNaN(d.getTime())) return '';
	const day = dayShort(dayKey(d));
	return d.getFullYear() === now.getFullYear() ? day : `${day}${d.getFullYear()}`;
}

/**
 * Vorher/Nachher eines Bestwerts (Erfolge D2, Animationen M2): „vorher 60 kg (3. 12.) → heute 62,5 kg × 12“. Ohne
 * Datum (ältere gespeicherte Zusammenfassung ohne `prevDate`) ohne Klammer; „Zum ersten Mal“ nur der Wert.
 */
export function recordCompare(r, now = new Date()) {
	const kg = (v) => `${String(v).replace('.', ',')} kg`;
	const plus = r.kg ? ` mit ${kg(r.kg)}` : '';
	const day = shortDay(r.prevDate, now);
	const when = day ? ` (${day})` : '';
	if (r.type === 'time') return `vorher ${r.prevSeconds} s${when} → heute ${r.seconds} s${plus}`;
	if (r.type === 'kg' && r.prevKg) return `vorher ${kg(r.prevKg)}${when} → heute ${kg(r.kg)} × ${r.reps}`;
	if (r.type === 'reps') return `vorher ${r.prevReps} Wdh${when} → heute ${r.reps} Wdh${plus}`;
	return recordValue(r);
}

/** Kurztext des Werts: „62,5 kg × 12“, „16 Wdh“, „50 s mit 5 kg“. */
export function recordValue(r) {
	const kg = (v) => `${String(v).replace('.', ',')} kg`;
	if (r.type === 'time' || (r.seconds && !r.reps)) return `${r.seconds} s${r.kg ? ` mit ${kg(r.kg)}` : ''}`;
	return r.kg ? `${kg(r.kg)} × ${r.reps}` : `${r.reps} Wdh`;
}
