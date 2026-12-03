import { userField } from './userField.js';

// Notiz je Übung (z. B. Geräteeinstellung), am Konto: users.ex_notes { key: text }.
const valid = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => k && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.slice(0, 300)])) : {});

export const exNotes = userField('ex_notes', {}, valid);
export const noteFor = (key) => exNotes.get()[key] || '';
export function setNote(key, text) {
	const all = { ...exNotes.get() };
	if (text.trim()) all[key] = text.trim(); else delete all[key];
	return exNotes.set(all);
}

/** Letzte Einheiten einer Übung (neueste zuerst): [{ date, sets: [{kg, reps, seconds?}], pending }]. */
export function exerciseHistory(entries, key, limit = 5) {
	return entries
		.filter((e) => e.sets.some((s) => s.key === key))
		.sort((a, b) => new Date(b.started) - new Date(a.started))
		.slice(0, limit)
		.map((e) => ({ date: new Date(e.started), pending: e.pending, sets: e.sets.filter((s) => s.key === key).sort((a, b) => a.set_no - b.set_no).map(({ kg, reps, seconds }) => (Number(seconds) > 0 ? { kg, reps, seconds: Number(seconds) } : { kg, reps })) }));
}
