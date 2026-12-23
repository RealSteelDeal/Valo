// Abschlussbildschirm der Einheit (SessionSummary): zuletzt gespeicherte Einheit (lokal, auch offline).
import { shortDay as dayShort } from './progressField.js';
import { dayKey } from './phase.js';
import { metricText } from './cardioStats.js';

const KEY = 'tl-last-summary';

/** Legt die Zusammenfassung ab und gibt sie zurück, wie `readSummary` sie läse: auch bei vollem Speicher (EINHEIT-03). */
export function saveSummary(sum) {
	const json = JSON.stringify({ ...sum, at: new Date().toISOString() });
	try { localStorage.setItem(KEY, json); } catch { /* voll: die Seite zeigt den Rückgabewert */ }
	return JSON.parse(json);
}
export function readSummary() {
	try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}

// Zahl und Einheit bzw. „62,5 kg × 12“ brechen nie auseinander (geschütztes Leerzeichen, Korrektur B2, B20)
const NB = '\u00a0';

/** Satz für einen Rekord, z. B. „62,5 kg (vorher 60 kg)“ oder „50 s – vorher 45 s“. */
export function recordText(r) {
	const kg = (v) => `${String(v).replace('.', ',')}${NB}kg`;
	const plus = r.kg ? ` mit ${kg(r.kg)}` : '';
	if (r.type === 'time') return `${r.seconds}${NB}s${plus} – vorher ${r.prevSeconds}${NB}s`;
	if (r.type === 'kg') return r.prevKg ? `${kg(r.kg)}${NB}×${NB}${r.reps} – vorher ${kg(r.prevKg)}` : `${kg(r.kg)}${NB}×${NB}${r.reps}`;
	if (r.type === 'reps') return `${r.reps}${NB}Wdh${plus} – vorher ${r.prevReps}`;
	if (r.seconds) return `${r.seconds}${NB}s${plus}`;
	return r.kg ? `${kg(r.kg)}${NB}×${NB}${r.reps}` : `${r.reps}${NB}Wdh`;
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
	const kg = (v) => `${String(v).replace('.', ',')}${NB}kg`;
	const plus = r.kg ? ` mit ${kg(r.kg)}` : '';
	const day = shortDay(r.prevDate, now);
	const when = day ? ` (${day})` : '';
	// Erst der neue Wert, dann der alte – ohne Pfeil (UX-Prüfung E30)
	if (r.type === 'cardio') return `${metricText(r.metric, r.value)} – vorher ${metricText(r.metric, r.prev)}${when}`;
	if (r.type === 'time') return `${r.seconds}${NB}s${plus} – vorher ${r.prevSeconds}${NB}s${when}`;
	if (r.type === 'kg' && r.prevKg) return `${kg(r.kg)}${NB}×${NB}${r.reps} – vorher ${kg(r.prevKg)}${r.prevReps ? `${NB}×${NB}${r.prevReps}` : ''}${when}`;
	if (r.type === 'reps') return `${r.reps}${NB}Wdh${plus} – vorher ${r.prevReps}${NB}Wdh${when}`;
	return recordValue(r);
}

/** Kurztext des Werts: „62,5 kg × 12“, „16 Wdh“, „50 s mit 5 kg“. */
export function recordValue(r) {
	const kg = (v) => `${String(v).replace('.', ',')}${NB}kg`;
	if (r.type === 'time' || (r.seconds && !r.reps)) return `${r.seconds}${NB}s${r.kg ? ` mit ${kg(r.kg)}` : ''}`;
	return r.kg ? `${kg(r.kg)}${NB}×${NB}${r.reps}` : `${r.reps}${NB}Wdh`;
}

/**
 * Kennzahlen der Zusammenfassung (Ebene 1 (3): höchstens 4): Dauer, Sätze, Ausdauer, aktive kcal, Puls. Sind schon vier
 * belegt, steht der Puls als Zeile darunter (`hrLine`; Korrektur B2, B24). Ausdauer nur ab mehr als 0 min.
 */
export function summaryKpis(sum) {
	const tiles = ['dauer', (sum.kind === 'kraft' || sum.sets) && 'saetze', sum.zone2 && 'zone2', sum.kcal && 'kcal'].filter(Boolean);
	const hrLine = !!sum.hr && tiles.length >= 4;
	if (sum.hr && !hrLine) tiles.push('puls');
	return { tiles, hrLine };
}
