import { userField } from './userField.js';
import { dayKey } from './phase.js';

// Körpergewicht-Verlauf am Konto (users.body_log): ein Eintrag je Tag, neuester zuletzt.

const valid = (log) => (Array.isArray(log) ? log.filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e?.date) && e.kg >= 30 && e.kg <= 250) : [])
	.sort((a, b) => (a.date < b.date ? -1 : 1));

export const bodyLog = userField('body_log', [], valid);

/** Gewicht für einen Tag setzen (ersetzt den Eintrag desselben Tages). */
export function withWeight(log, kg, date = new Date()) {
	const d = dayKey(date);
	const w = Math.round(Number(kg) * 10) / 10;
	if (!(w >= 30 && w <= 250)) return log;
	return valid([...log.filter((e) => e.date !== d), { date: d, kg: w }]);
}

export const logWeight = (kg, date) => bodyLog.set(withWeight(bodyLog.get(), kg, date));

/** Veränderung gegenüber dem Eintrag von vor ~30 Tagen (nächstliegender älterer). */
export function trend(log, days = 30, now = new Date()) {
	if (log.length < 2) return null;
	const last = log.at(-1);
	const cut = new Date(now);
	cut.setDate(cut.getDate() - days);
	const ref = [...log].reverse().find((e) => e.date <= dayKey(cut)) || log[0];
	if (ref === last) return null;
	return { from: ref, to: last, diff: Math.round((last.kg - ref.kg) * 10) / 10 };
}
