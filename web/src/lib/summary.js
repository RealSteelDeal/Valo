// Zusammenfassung der zuletzt gespeicherten Einheit für die Seite /fertig (lokal, auch offline).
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

/** Kurztext des Werts: „62,5 kg × 12“, „16 Wdh“, „50 s mit 5 kg“. */
export function recordValue(r) {
	const kg = (v) => `${String(v).replace('.', ',')} kg`;
	if (r.type === 'time' || (r.seconds && !r.reps)) return `${r.seconds} s${r.kg ? ` mit ${kg(r.kg)}` : ''}`;
	return r.kg ? `${kg(r.kg)} × ${r.reps}` : `${r.reps} Wdh`;
}
