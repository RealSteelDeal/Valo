import { pb } from './pb.js';
import { isLegacyAccount } from './legacy.js';

// Einstellungen für Benachrichtigungen und Trainingsplan (users.notify).
// Gleiche Standardwerte wie DefaultSettings im Go-Backend (backend/push/settings.go).

export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const KINDS = { kraft: 'Kraft', ausdauer: 'Ausdauer' };
/** Beschreibung des Schalters „Wochenrückblick“: Schulterwert nur bei Bestandskonten (5.5, D22; wie `weekForAccount`) mit Schulter-Einschränkung (`shoulder` aus `asksShoulder`). */
export const weeklyHint = (record, shoulder = true) => `Sonntag um 19:00: ${shoulder && isLegacyAccount(record) ? 'Kraft, Ausdauer und Schulter' : 'Kraft und Ausdauer'} der Woche.`;

export const DEFAULT_NOTIFY = Object.freeze({
	rest: true,
	reminder: true,
	upload: true,
	weekly: true,
	// Ausgefallenes nachholen per Mitteilung (Variante C, 8. 12. 2026): Vorgabe aus, nur auf eigenen Wunsch (G)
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

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Vienna';

/** Zeitzone, in der dieses Gerät zuletzt war (Gerätedaten). */
export const ZONE_KEY = 'tl-zone';

/**
 * Zeitzone des Kontos still nachziehen (Code-Review 23. 12. 2026, GEGEN-06): Sie stand bisher nur beim Speichern der
 * Mitteilungen, nach einer Reise kamen Erinnerungen zur alten Ortszeit. Geschrieben wird nur, wenn dieses Gerät selbst
 * die Zone gewechselt hat (gegen `tl-zone`), sonst schrieben zwei Geräte in verschiedenen Zonen abwechselnd ihre.
 * Nur direkt nach `refreshAuth` aufrufen (der Datensatz ist dann frisch), nur wenn schon Einstellungen gespeichert
 * sind; geändert wird allein `tz`.
 */
export async function syncNotifyZone({ zone = deviceZone(), held = false } = {}) {
	const rec = pb.authStore.record;
	const raw = rec?.notify;
	if (!pb.authStore.isValid || !rec?.id || held) return false;
	let last;
	try { last = localStorage.getItem(ZONE_KEY) || ''; } catch { return false; }
	if (last === zone) return false;
	const remember = () => { try { localStorage.setItem(ZONE_KEY, zone); } catch { /* voll oder gesperrt */ } };
	const saved = raw && typeof raw === 'object' && !Array.isArray(raw) && typeof raw.tz === 'string' && raw.tz;
	// erster Start mit diesem Stand, nichts gespeichert oder schon richtig: nur merken
	if (!last || !saved || raw.tz === zone) { remember(); return false; }
	try {
		await pb.collection('users').update(rec.id, { notify: { ...raw, tz: zone } });
		remember();
		return true;
	} catch { return false; /* beim nächsten Start bzw. Vordergrund */ }
}

/**
 * Einstellungen speichern. `base` = Stand, von dem die Änderung ausging: Was sich dagegen nicht geändert hat, kommt vom
 * Server, damit ein Schalter an einem Gerät nicht den Wochenplan eines anderen überschreibt (31. 12. 2026).
 * `keepalive`: beim Verlassen der Seite, damit die Anfrage das Schließen übersteht (ohne vorheriges Holen).
 */
export async function saveNotify(n, { keepalive = false, base = readNotify() } = {}) {
	const uid = pb.authStore.record?.id;
	if (!uid) throw new Error('Nicht angemeldet');
	if (!keepalive) {
		const server = readNotify((await pb.collection('users').getOne(uid, { fields: 'notify' })).notify);
		n = Object.fromEntries(Object.keys(server).map((k) => [k, n[k] === undefined || JSON.stringify(n[k]) === JSON.stringify(base[k]) ? server[k] : n[k]]));
	}
	const notify = { tz: deviceZone(), rest: n.rest, reminder: n.reminder, upload: n.upload, weekly: n.weekly, catchup: !!n.catchup, plan: sortPlan(n.plan.filter(validDay)) };
	await pb.collection('users').update(uid, { notify }, keepalive ? { keepalive: true } : undefined);
	try { localStorage.setItem(ZONE_KEY, notify.tz); } catch { /* voll oder gesperrt */ }
	return notify;
}

/** Gespeicherter Stand für die Seite (rein): `saved` überall, wo sich `now` seit dem Senden (`sent`) nicht geändert hat. */
export const adoptSaved = (now, sent, saved) => Object.fromEntries(Object.keys(now).map((k) => [k, k in saved && JSON.stringify(now[k]) === JSON.stringify(sent[k]) ? saved[k] : now[k]]));

/**
 * Plan-Eintrag für eine Routine; `kind` folgt der Routine (Go-Backend und alte Clients brauchen es). Ohne auflösbare
 * Routine (Eintrag nur mit `kind`, globale Vorlage) behält er Art und Verweis des bisherigen Eintrags `fallback`,
 * sonst würde ein Ausdauertag beim Ändern von Uhrzeit oder Soll still zum Krafttag (Korrektur A9).
 */
export function planEntry(day, time, routine, optional, fallback = null) {
	const kind = (routine ? routine.kind : fallback?.kind) === 'ausdauer' ? 'ausdauer' : 'kraft';
	return { day, time, kind, routine: routine?.id || (routine ? '' : fallback?.routine) || '', optional: typeof optional === 'boolean' ? optional : kind === 'ausdauer' };
}

