// Zeile „Letztes Mal: … · Bestwert …“ zu einer Übung (L-N01, Paket C3) für die Liste Verlauf ▸ Übungen und das
// Sheet einer Übungszeile im Routinen-Editor (ItemSheet). Daten aus dem Auswertungs-Cache plus Outbox
// (knownEntries), also auch ohne Netz. Nur Arbeitssätze; auffällige Sätze ohne „Stimmt“ (unsure) zählen nicht.

import { serverDate } from './dates.js';
import { formatSet } from './exercises.js';
import { isWork } from './sets.js';

const dm = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;

/** Rangfolge eines Satzes je Erfassungsart (größer = besser); mit Gegengewicht ist weniger Gewicht besser. */
function score(s, tracking) {
	const kg = Number(s.kg) || 0;
	const reps = Number(s.reps) || 0;
	const sec = Number(s.seconds) || 0;
	if (tracking === 'time') return [sec, kg];
	if (tracking === 'bodyweight') return [reps, 0];
	if (tracking === 'assisted') return [-kg, reps];
	return [kg, reps];
}
const better = (a, b, tracking) => {
	const x = score(a, tracking);
	const y = score(b, tracking);
	return x[0] !== y[0] ? x[0] > y[0] : x[1] > y[1];
};
const top = (sets, tracking) => sets.reduce((best, s) => (!best || better(s, best, tracking) ? s : best), null);
const valid = (s, tracking) => (tracking === 'time' ? Number(s.seconds) > 0 : tracking === 'bodyweight' ? Number(s.reps) > 0 : Number(s.reps) > 0);

/**
 * { last: { text, date }, best: { text } | null } bzw. null, wenn es zur Übung noch keinen Arbeitssatz gibt.
 * `last` = bester Satz der letzten Einheit, `best` = bester Satz überhaupt (nur, wenn er sich vom letzten unterscheidet).
 */
export function exerciseLast(entries = [], key, tracking = 'weight_reps') {
	const t = tracking || 'weight_reps';
	const runs = entries
		.map((e) => ({ date: serverDate(e.started), sets: (e.sets || []).filter((s) => s.key === key && isWork(s) && !s.unsure && valid(s, t)) }))
		.filter((r) => r.sets.length && !Number.isNaN(r.date.getTime()))
		.sort((a, b) => b.date - a.date);
	if (!runs.length) return null;
	const lastSet = top(runs[0].sets, t);
	const bestSet = top(runs.flatMap((r) => r.sets), t);
	const last = { text: formatSet(lastSet, t), date: runs[0].date };
	const best = better(bestSet, lastSet, t) ? { text: formatSet(bestSet, t) } : null;
	return { last, best };
}

/** Text der Zeile: „Letztes Mal: 40 kg × 10 am 12.12. · Bestwert 45 kg × 8“ bzw. „Noch nicht gemacht.“ */
export function lastLineText(info) {
	if (!info) return 'Noch nicht gemacht.';
	return `Letztes Mal: ${info.last.text} am ${dm(info.last.date)}${info.best ? ` · Bestwert ${info.best.text}` : ''}`;
}

/** Ziel von „Dein Verlauf ›“: Tab „Übung“ im Verlauf mit vorgewählter Übung. */
export const historyHref = (key) => `/verlauf?tab=uebung&u=${encodeURIComponent(key)}`;
