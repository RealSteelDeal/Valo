import { serverDate } from './dates.js';
import { userField, mergeKeys } from './userField.js';
import { formatSet } from './exercises.js';
import { isWarmup, isDrop, isWork, effortText } from './sets.js';

// Notiz je Übung (z. B. Geräteeinstellung), am Konto: users.ex_notes { key: text }.
const valid = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => k && typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.slice(0, 300)])) : {});

export const exNotes = userField('ex_notes', {}, valid, { merge: mergeKeys, secret: true });
export const noteFor = (key) => exNotes.get()[key] || '';
export function setNote(key, text) {
	const all = { ...exNotes.get() };
	if (text.trim()) all[key] = text.trim(); else delete all[key];
	return exNotes.set(all);
}

// Satz im Verlauf: nur gesetzte Angaben (Sekunden, Satzart, Reserve, Versagen), damit Altdaten gleich aussehen.
function historySet(s) {
	const o = { kg: s.kg, reps: s.reps };
	if (Number(s.seconds) > 0) o.seconds = Number(s.seconds);
	if (s.type) o.type = s.type;
	if (Number(s.rpe) > 0) o.rpe = Number(s.rpe);
	if (s.failure) o.failure = true;
	return o;
}

/** Letzte Einheiten einer Übung (neueste zuerst): [{ date, sets: [{ kg, reps, seconds?, type?, rpe?, failure? }], pending }]. */
export function exerciseHistory(entries, key, limit = 5) {
	return entries
		.filter((e) => e.sets.some((s) => s.key === key))
		.sort((a, b) => serverDate(b.started) - serverDate(a.started))
		.slice(0, limit)
		.map((e) => ({ date: serverDate(e.started), pending: e.pending, sets: e.sets.filter((s) => s.key === key).sort((a, b) => a.set_no - b.set_no).map(historySet) }));
}

/** Arbeitssätze der letzten Einheiten einer Übung (neueste zuerst); Einheiten nur mit Aufwärmsätzen zählen nicht. */
export function recentWorkSets(entries, key, limit = 2) {
	return exerciseHistory(entries, key, Infinity).map((h) => h.sets.filter(isWork)).filter((l) => l.length).slice(0, limit);
}

/**
 * Zeile im Übungsverlauf: Arbeitssätze mit Reserve bzw. Versagen, Drop-Sätze als „+ Drop 45 × 8“,
 * Aufwärmsätze nur als Anzahl am Ende („· 2 Aufwärmsätze“).
 */
export function historyLine(sets, tracking = 'weight_reps') {
	const parts = [];
	for (const s of sets) {
		if (isWarmup(s)) continue;
		if (isDrop(s)) {
			parts.push(`+ Drop ${formatSet(s, tracking).replace(/\u00a0kg(?=\u00a0×)/, '')}${s.failure ? ' (Versagen)' : ''}`);
			continue;
		}
		const effort = effortText(s);
		parts.push(`${formatSet(s, tracking)}${effort ? ` (${effort})` : ''}`);
	}
	const warm = sets.filter(isWarmup).length;
	let line = parts.join(' · ');
	if (warm) line += `${line ? ' · ' : ''}${warm} ${warm === 1 ? 'Aufwärmsatz' : 'Aufwärmsätze'}`;
	return line;
}
