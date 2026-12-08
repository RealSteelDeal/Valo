import { isNative } from './platform.js';
import { pb } from './pb.js';
import { readNotify } from './notify.js';
import { readOutbox } from './outbox.js';
import { cachedCatalog, routines } from './data.js';
import { cachedPhaseLog, dayKey } from './phase.js';
import { knownEntries, buildActivities, weekSummary, weekStart, isoWeek, ACTIVITY_FIELDS } from './stats.js';
import { readActivityQueue, readUploadedActivities, recentActivityUploads } from './activityOutbox.js';
import { goalLog, goalAt } from './goal.js';
import { routineFor, isOptional, planOn } from './schedule.js';
import { isLegacyAccount, parsePbDate } from './legacy.js';
import { catchUp } from './today.js';

// Lokale Mitteilungen der iPhone-App: kein Server, kein Apple-Push. Pausen-, Timer- und
// Upload-Meldungen plant die Einheit direkt (über push.js). Trainingserinnerungen und den
// Wochenrückblick plant die App für die nächsten 14 Tage im Voraus und rechnet sie bei jedem
// Start und jeder Änderung neu: Einheiten entstehen in der App, daher stimmen Inhalt und
// „heute schon trainiert“ nach dem letzten Speichern.

const ENABLED = 'tl-local-notify';
const REGISTRY = 'tl-local-refs';
const DAYS_AHEAD = 14;
const WEEKLY = { day: 0, hour: 19 };
/** Woche umplanen per Mitteilung (Variante C): am Morgen nach dem ausgefallenen Krafttag (G), wie CatchUpTime in Go. */
export const CATCHUP_TIME = '07:30';

let mod = null;
async function api() {
	if (globalThis.__tlLocalNotify) return globalThis.__tlLocalNotify;
	if (!isNative()) return null;
	mod ||= (await import('@capacitor/local-notifications')).LocalNotifications;
	return mod;
}

const store = {
	get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
	set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll */ } }
};

/** Stabile, positive 31-Bit-ID je Referenz (iOS ersetzt Meldungen mit gleicher ID). */
export function idOf(ref) {
	let h = 2166136261;
	for (let i = 0; i < ref.length; i++) { h ^= ref.charCodeAt(i); h = Math.imul(h, 16777619); }
	return (h >>> 1) || 1;
}

export const localEnabled = () => store.get(ENABLED, false) === true;

/** 'granted' | 'denied' | 'prompt' */
export async function localPermission() {
	const p = await api();
	if (!p) return 'denied';
	const { display } = await p.checkPermissions();
	return display === 'granted' || display === 'denied' ? display : 'prompt';
}

export async function enableLocal() {
	const p = await api();
	const { display } = await p.requestPermissions();
	if (display !== 'granted') throw new Error(display === 'denied' ? 'denied' : 'dismissed');
	store.set(ENABLED, true);
	await refreshLocalPlan();
}

export async function disableLocal() {
	store.set(ENABLED, false);
	await cancelAllLocal();
}

/** Alle geplanten Mitteilungen löschen; der Schalter bleibt (Kontowechsel). */
export async function cancelAllLocal() {
	const p = await api();
	const { notifications = [] } = (await p?.getPending()) || {};
	if (notifications.length) await p.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
	store.set(REGISTRY, {});
}

export async function localSchedule(ref, at, { title, body = '', url = '/' }) {
	const p = await api();
	if (!p || !localEnabled() || !(at > Date.now())) return;
	const id = idOf(ref);
	await p.cancel({ notifications: [{ id }] }).catch(() => {});
	await p.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(at), allowWhileIdle: true }, extra: { url, ref } }] });
	const reg = store.get(REGISTRY, {});
	reg[ref] = at;
	store.set(REGISTRY, reg);
}

export async function localCancel(ref, prefix = false) {
	const p = await api();
	if (!p) return;
	const reg = store.get(REGISTRY, {});
	const refs = prefix ? Object.keys(reg).filter((r) => r.startsWith(ref)) : [ref];
	if (!refs.length) return;
	await p.cancel({ notifications: refs.map((r) => ({ id: idOf(r) })) }).catch(() => {});
	for (const r of refs) delete reg[r];
	store.set(REGISTRY, reg);
}

export const localTest = () => localSchedule(`test|${Date.now()}`, Date.now() + 3000, { title: 'Mitteilungen funktionieren', body: 'So meldet sich Valo.' });

/** Antippen einer Mitteilung öffnet deren Seite. */
export async function onLocalTap(open) {
	const p = await api();
	if (!p) return () => {};
	const sub = await p.addListener('localNotificationActionPerformed', (e) => open(e?.notification?.extra?.url || '/'));
	return () => sub.remove();
}

const fmtNum = (v, digits = 0) => String(Math.round(v * 10 ** digits) / 10 ** digits).replace('.', ',');

/**
 * Texte wie im Go-Backend (push/scheduled.go), damit Web und App gleich klingen. Mit Routinenname „Heute: <Name>“.
 * „Optional:“ nur an einem Ausdauertag, der als Bonus nicht zum Soll zählt (`isOptional`, Korrektur A30).
 */
export function reminderMessage(kind, name = '', optional = true) {
	const m = kind === 'ausdauer'
		? { title: 'Heute: Ausdauer', body: `${optional ? 'Optional: ' : ''}Nach Plan, locker im Sprechtempo. Tippen, um die Einheit zu starten.`, url: '/' }
		: { title: 'Heute: Kraft', body: 'Noch keine Einheit erfasst. Tippen, um zu starten.', url: '/' };
	return name ? { ...m, title: `Heute: ${name}` } : m;
}
/** Konten ab dem Stichtag ohne Schulterwert im Rückblick (Freunde-Paket 5.5, D22; wie `NoShoulder` in scheduled.go). */
export const weekForAccount = (week, record) => ({ ...week, noShoulder: !isLegacyAccount(record) });
export function weeklyMessage(w) {
	const title = `Wochenrückblick KW ${w.week}`;
	if (!w.sessions) return { title, body: 'Diese Woche keine Einheit erfasst. Neue Woche, neuer Anlauf.', url: '/auswertung' };
	const kraft = w.kraftSoll ? `Kraft ${w.kraft}/${w.kraftSoll}` : `Kraft ${w.kraft}`;
	const zone2 = w.soll ? `Ausdauer ${fmtNum(w.zone2)}/${w.soll} min` : `Ausdauer ${fmtNum(w.zone2)} min`;
	// Konten ab dem Stichtag ohne Schulterwert (Freunde-Paket 5.5, D22; wie WeeklyMessage im Go-Backend).
	const shoulder = w.noShoulder ? '' : ` · Schulter Ø ${fmtNum(w.shoulder, 1)}`;
	return { title, body: `${kraft} · ${zone2}${shoulder}`, url: '/auswertung' };
}

/**
 * Mitteilung „Woche umplanen“ (Variante C, 8. 12. 2026; Text wie CatchUpMessage in scheduled.go): Name der Routine
 * (sonst „Kraft“), ausgefallener Tag und der Vorschlag aus `catchUp`; Antippen öffnet das Sheet auf Start.
 */
export function catchUpMessage(c) {
	return { title: `${c.miss.name} von ${c.miss.label} nachholen?`, body: `Vorschlag: ${c.options[c.pick].when}. Tippen, um die Woche umzuplanen.`, url: '/?umplanen' };
}

/**
 * Mitteilungen „Woche umplanen“ der nächsten Tage: je ausgefallenem Krafttag höchstens eine, am Morgen danach um
 * `CATCHUP_TIME`, nur wenn `catchUp` an diesem Morgen einen freien Tag findet. Künftige Einheiten kennt das Gerät
 * nicht: Wird der Tag doch trainiert, plant die Outbox-Änderung neu und die Mitteilung fällt weg.
 */
function catchUpNotifications({ notify, entries, routines: list, now, since, today }) {
	const out = [];
	const [h, m] = CATCHUP_TIME.split(':').map(Number);
	for (let d = 0; d < DAYS_AHEAD; d++) {
		const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d, h, m);
		if (at <= now) continue;
		const yesterday = new Date(at.getFullYear(), at.getMonth(), at.getDate() - 1);
		const c = catchUp({ entries, plan: notify.plan, list, now: at, since });
		if (!c || !c.missed.includes(dayKey(yesterday))) continue;
		out.push({ ref: `catchup|${dayKey(yesterday)}`, at: at.getTime(), ...catchUpMessage(c) });
	}
	return out;
}

/**
 * Plan der nächsten 14 Tage: Erinnerungen laut Trainingsplan (nicht an Tagen mit Einheit, Titel mit
 * dem Namen der Routine aus `routines`) und der nächste Wochenrückblick (So 19:00).
 * Liefert [{ ref, at, title, body, url }].
 */
export function planNotifications({ notify, sessionDays, week, routines: list = [], now = new Date(), entries = [], since = null }) {
	const out = [];
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	if (notify.reminder) {
		for (let d = 0; d < DAYS_AHEAD; d++) {
			const day = new Date(today);
			day.setDate(day.getDate() + d);
			for (const p of planOn(notify.plan, day)) {
				const [h, m] = p.time.split(':').map(Number);
				const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
				if (at <= now || sessionDays.has(dayKey(day))) continue;
				out.push({ ref: `reminder|${dayKey(day)}|${p.time}`, at: at.getTime(), ...reminderMessage(p.kind, routineFor(p, list)?.name || '', isOptional(p)) });
			}
		}
	}
	if (notify.weekly && week) {
		const sunday = new Date(weekStart(now));
		sunday.setDate(sunday.getDate() + 6);
		const at = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate(), WEEKLY.hour);
		if (at > now) out.push({ ref: `weekly|${week.key}`, at: at.getTime(), ...weeklyMessage(week) });
	}
	if (notify.catchup) out.push(...catchUpNotifications({ notify, entries, routines: list, now, since, today }));
	return out;
}

/**
 * Wochenzahlen wie im Rückblick des Servers (inkl. wartender Einheiten), Soll aus `goal_log`.
 * `fallback` ({ templates, phaseLog }) gilt für Konten ohne goal_log. `activities` (aus `buildActivities`, P4-2):
 * Die zählenden Minuten gehen wie im Go-Rückblick in die Ausdauer; „keine Einheit“ und der Schulterwert
 * richten sich weiter nur nach den Einheiten.
 */
export function currentWeek(entries, log, now = new Date(), fallback = {}, activities = []) {
	const start = weekStart(now);
	const [w] = weekSummary(entries, { goal: goalAt(log, start, fallback), now, weeks: 1, activities });
	const inWeek = entries.filter((e) => new Date(e.started) >= start);
	const { year, week } = isoWeek(start);
	return {
		key: `${year}-W${String(week).padStart(2, '0')}`,
		week,
		sessions: inWeek.length,
		kraft: w.kraft,
		kraftSoll: w.kraftSoll,
		zone2: w.zone2,
		warm: w.warm,
		soll: w.soll,
		shoulder: inWeek.length ? inWeek.reduce((a, e) => a + e.shoulder, 0) / inWeek.length : 0
	};
}

async function weekData(monday) {
	const since = monday.toISOString().replace('T', ' ');
	const at = new Date().toISOString(); // Beginn des Abrufs, wie `tl-stats.at` (für eben hochgeladene Aktivitäten)
	const cached = () => {
		const c = store.get('tl-local-week', null);
		return c?.monday === dayKey(monday) ? c.data : null;
	};
	try {
		const [sessions, cardio, fetched] = await Promise.all([
			pb.collection('sessions').getFullList({ filter: pb.filter('started >= {:d}', { d: since }), fields: 'id,template,title,kind,phase,started,duration_min,shoulder,rpe,client_id' }),
			pb.collection('cardio_logs').getFullList({ filter: pb.filter('session.started >= {:d}', { d: since }), fields: 'session,phase,role,device,minutes' }),
			// Scheitert nur dieser Abruf, bleibt der zuletzt bekannte Stand derselben Woche (wie in `loadStatsData`).
			pb.collection('activities').getFullList({ filter: pb.filter('started >= {:d}', { d: since }), fields: ACTIVITY_FIELDS }).catch(() => undefined)
		]);
		const activities = Array.isArray(fetched) ? fetched : cached()?.activities || [];
		const data = { at, sessions, sets: [], cardio, activities };
		store.set('tl-local-week', { monday: dayKey(monday), data });
		return data;
	} catch {
		return cached() || { sessions: [], sets: [], cardio: [], activities: [] };
	}
}

let refreshing = null;
let again = false;
/**
 * Erinnerungen und Wochenrückblick neu planen; erledigte Upload-Hinweise entfernen (`now` nur für Tests). Ein Aufruf
 * während eines Durchgangs rechnet danach noch einmal (Korrektur A17), sonst ginge eine Änderung dazwischen verloren.
 */
export function refreshLocalPlan(now = new Date()) {
	if (refreshing) {
		again = true;
		return refreshing;
	}
	refreshing = (async () => {
		do {
			again = false;
			await doRefresh(now).catch(() => {});
		} while (again);
	})().finally(() => (refreshing = null));
	return refreshing;
}

let plannedDay = '';
/**
 * Zurück im Vordergrund (Korrektur A31): Bleibt die App tagelang im Speicher, läuft der Plan aus (14 Tage,
 * Rückblick nur für die laufende Woche). An einem neuen Kalendertag deshalb neu planen, sonst nicht (gedrosselt).
 */
export function refreshIfNewDay(now = new Date()) {
	return plannedDay === dayKey(now) ? Promise.resolve() : refreshLocalPlan(now);
}

const sinceOf = (record) => { const t = parsePbDate(record?.created); return Number.isFinite(t) ? new Date(t) : null; };

async function doRefresh(now) {
	if (!(await api()) || !localEnabled() || !pb.authStore.isValid) return;
	plannedDay = dayKey(now);
	const catalog = cachedCatalog();
	const monday = weekStart(now);
	const data = await weekData(monday);
	// Outbox erst nach dem Abruf lesen: Ein währenddessen fertiger Upload storniert seinen Hinweis gleich (A17)
	const outbox = readOutbox();
	const live = store.get('tl-live', null);
	const waiting = new Set(outbox.map((o) => `upload|${o.session.started}`));
	if (live?.startedAt) waiting.add(`upload|${live.startedAt}`); // laufende Einheit: Hinweis bleibt
	const reg = store.get(REGISTRY, {});
	for (const r of Object.keys(reg).filter((r) => r.startsWith('upload|') && !waiting.has(r))) await localCancel(r);

	const entries = knownEntries(data, catalog, { outbox });
	// Aktivitäten zählen nur im Rückblick (Ausdauer), nie als Einheit des Tags: die Erinnerung bleibt (G).
	const activities = buildActivities(data, readActivityQueue(), recentActivityUploads(readUploadedActivities(), data.at));
	const days = new Set(entries.map((e) => dayKey(new Date(e.started))));
	if (live?.startedAt) days.add(dayKey(new Date(live.startedAt)));

	await localCancel('reminder|', true);
	await localCancel('weekly|', true);
	await localCancel('catchup|', true);
	const week = currentWeek(entries, goalLog.get(), now, { templates: catalog.templates, phaseLog: cachedPhaseLog() }, activities);
	const list = routines(catalog.templates);
	for (const n of planNotifications({ notify: readNotify(), sessionDays: days, week: weekForAccount(week, pb.authStore.record), routines: list, now, entries, since: sinceOf(pb.authStore.record) })) await localSchedule(n.ref, n.at, n);
}
