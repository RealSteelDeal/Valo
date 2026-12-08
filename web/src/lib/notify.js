import { pb } from './pb.js';
import { isLegacyAccount } from './legacy.js';

// Einstellungen für Benachrichtigungen und Trainingsplan (users.notify).
// Gleiche Standardwerte wie DefaultSettings im Go-Backend (backend/push/settings.go).

export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const KINDS = { kraft: 'Kraft', ausdauer: 'Ausdauer' };
/** Beschreibung des Schalters „Wochenrückblick“: Schulterwert nur bei Bestandskonten (5.5, D22; wie `weekForAccount`). */
export const weeklyHint = (record) => `Sonntag um 19:00: ${isLegacyAccount(record) ? 'Kraft, Ausdauer und Schulter' : 'Kraft und Ausdauer'} der Woche.`;

export const DEFAULT_NOTIFY = Object.freeze({
	rest: true,
	reminder: true,
	upload: true,
	weekly: true,
	// Woche umplanen per Mitteilung (Variante C, 8. 12. 2026): Vorgabe aus, nur auf eigenen Wunsch (G)
	catchup: false,
	plan: [
		{ day: 1, time: '16:00', kind: 'kraft' },
		{ day: 3, time: '08:00', kind: 'ausdauer' },
		{ day: 5, time: '16:00', kind: 'kraft' }
	]
});

// Einträge tragen seit den Routinen zusätzlich `routine` (ID) und `optional` (Bonus). Sie werden nur
// gefiltert, nie umkopiert, damit auch alte Clients die Zusatzfelder unverändert zurückschreiben.
// Ein falscher Typ würde im Go-Backend den ganzen Plan auf die Standardwerte zurücksetzen.
const validDay = (d) =>
	!!d && typeof d === 'object' &&
	Number.isInteger(d.day) && d.day >= 0 && d.day <= 6 &&
	typeof d.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) &&
	Object.hasOwn(KINDS, d.kind) &&
	(d.routine === undefined || (typeof d.routine === 'string' && d.routine.length <= 40)) &&
	(d.optional === undefined || typeof d.optional === 'boolean');
// Montag zuerst, wie im Wochenplan üblich.
const order = (d) => ((d.day + 6) % 7) * 1440 + Number(d.time.slice(0, 2)) * 60 + Number(d.time.slice(3));
export const sortPlan = (plan) => [...plan].sort((a, b) => order(a) - order(b));

/** Gespeicherte Einstellungen, fehlende Werte aus den Standardwerten. */
export function readNotify(raw = pb.authStore.record?.notify) {
	const n = raw && typeof raw === 'object' ? raw : {};
	const flag = (k) => (typeof n[k] === 'boolean' ? n[k] : DEFAULT_NOTIFY[k]);
	return {
		rest: flag('rest'),
		reminder: flag('reminder'),
		upload: flag('upload'),
		weekly: flag('weekly'),
		catchup: flag('catchup'),
		plan: sortPlan(Array.isArray(n.plan) ? n.plan.filter(validDay) : DEFAULT_NOTIFY.plan)
	};
}

export async function saveNotify(n) {
	const uid = pb.authStore.record?.id;
	if (!uid) throw new Error('Nicht angemeldet');
	const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Vienna';
	const notify = { tz, rest: n.rest, reminder: n.reminder, upload: n.upload, weekly: n.weekly, catchup: !!n.catchup, plan: sortPlan(n.plan.filter(validDay)) };
	await pb.collection('users').update(uid, { notify });
	return notify;
}

/**
 * Plan-Eintrag für eine Routine; `kind` folgt der Routine (Go-Backend und alte Clients brauchen es). Ohne auflösbare
 * Routine (Eintrag nur mit `kind`, globale Vorlage) behält er Art und Verweis des bisherigen Eintrags `fallback`,
 * sonst würde ein Ausdauertag beim Ändern von Uhrzeit oder Soll still zum Krafttag (Korrektur A9).
 */
export function planEntry(day, time, routine, optional, fallback = null) {
	const kind = (routine ? routine.kind : fallback?.kind) === 'ausdauer' ? 'ausdauer' : 'kraft';
	return { day, time, kind, routine: routine?.id || (routine ? '' : fallback?.routine) || '', optional: typeof optional === 'boolean' ? optional : kind === 'ausdauer' };
}

/** Nächster freier Wochentag für einen neuen Planeintrag. */
export function nextFreeDay(plan) {
	const used = new Set(plan.map((d) => d.day));
	return [1, 2, 3, 4, 5, 6, 0].find((d) => !used.has(d)) ?? 1;
}
