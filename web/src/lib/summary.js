// Zusammenfassung der zuletzt gespeicherten Einheit für die Seite /fertig (lokal, auch offline).
const KEY = 'tl-last-summary';

export function saveSummary(sum) {
	try { localStorage.setItem(KEY, JSON.stringify({ ...sum, at: new Date().toISOString() })); } catch { /* voll */ }
}
export function readSummary() {
	try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}

/** Satz für einen Rekord, z. B. „62,5 kg (vorher 60 kg)“. */
export function recordText(r) {
	const kg = (v) => `${String(v).replace('.', ',')} kg`;
	if (r.type === 'kg') return r.prevKg ? `${kg(r.kg)} × ${r.reps} – vorher ${kg(r.prevKg)}` : `${kg(r.kg)} × ${r.reps}`;
	if (r.type === 'reps') return `${r.reps} Wdh${r.kg ? ` mit ${kg(r.kg)}` : ''} – vorher ${r.prevReps}`;
	return r.kg ? `${kg(r.kg)} × ${r.reps}` : `${r.reps} Wdh`;
}
