import { userField, mergeKeys } from './userField.js';
import { dayKey } from './phase.js';
import { bodyLog } from './body.js';

// Erinnerung ans Wiegen (users.weigh_remind, L-W04): { on, days, time }, Tage 0 = Sonntag wie im Wochenplan.
// Eigenes Kontofeld, weil saveNotify unbekannte Schlüssel in `notify` verwirft (wie remind_lead). Hält nur die
// Einstellung, nie einen Körperwert und keinen Merker „heute gewogen“ (Einzelfrage G39, Empfehlung B).

/** Vorgabe (G), von der App festgelegt: aus; beim Einschalten Mo · Mi · Fr um 07:00. */
export const WEIGH_DEFAULT = Object.freeze({ on: false, days: [1, 3, 5], time: '07:00' });
/** Reihenfolge der Chips: Montag zuerst. */
export const WEIGH_DAYS = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Tolerant wie ParseWeigh in Go: falscher Typ = Vorgabe, ungültige Tage fallen weg, doppelte zählen einmal. */
export function validWeigh(v) {
	const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	const days = Array.isArray(o.days) ? [...new Set(o.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [...WEIGH_DEFAULT.days];
	return { on: o.on === true, days, time: typeof o.time === 'string' && HHMM.test(o.time) ? o.time : WEIGH_DEFAULT.time };
}

export const weighRemind = userField('weigh_remind', { ...WEIGH_DEFAULT }, validWeigh, { merge: mergeKeys });

/** Kurzfassung der Tage für die Beschreibung: „Mo · Mi · Fr“, „Jeden Tag“ oder „Keine Tage gewählt“. */
export function weighDaysText(days) {
	if (days.length === 7) return 'Jeden Tag';
	const set = new Set(days);
	const names = WEIGH_DAYS.filter(([d]) => set.has(d)).map(([, n]) => n);
	return names.length ? names.join(' · ') : 'Keine Tage gewählt';
}

/** Beschreibung des Schalters; ohne Wert, ohne Ziel (wie der Text der Mitteilung). */
export function weighHint(w) {
	const v = validWeigh(w);
	if (!v.on) return 'Erinnert an festen Tagen ans Eintragen. Vorgabe: aus.';
	if (!v.days.length) return 'Keine Tage gewählt: Es kommt keine Erinnerung.';
	return `${weighDaysText(v.days)} um ${v.time}. Die App fragt nur, ob du dich wiegen willst.`;
}

/**
 * Lokale Erinnerungen der iPhone-App für die nächsten `days` Tage ab `now`; ausgelassen an Tagen mit Eintrag
 * (`weighed`: Set von YYYY-MM-DD aus den eigenen Körperdaten, die das Gerät ohnehin kennt; nichts davon geht an den Server).
 */
export function weighNotifications(w, { now = new Date(), days = 14, weighed = new Set(), message }) {
	const v = validWeigh(w);
	if (!v.on || !v.days.length) return [];
	const [h, m] = v.time.split(':').map(Number);
	const out = [];
	for (let d = 0; d < days; d++) {
		const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, m);
		const key = dayKey(at);
		if (at <= now || !v.days.includes(at.getDay()) || weighed.has(key)) continue;
		out.push({ ref: `weigh|${key}`, at: at.getTime(), ...message() });
	}
	return out;
}

/** Tage mit eingetragenem Gewicht (nur die Daten, keine Werte) für die lokale Planung der iPhone-App. */
export const weighedDays = () => new Set(bodyLog.get().filter((e) => e?.kg != null).map((e) => e.date));

/** Bei Änderung der Erinnerung oder eines Eintrags neu planen (Eintrag heute: die Erinnerung fällt weg). */
export function onWeighChange(fn) {
	const a = weighRemind.on(() => fn());
	const b = bodyLog.on(() => fn());
	return () => { a(); b(); };
}
