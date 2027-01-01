import { serverDate } from './dates.js';
import { isNative, awaitable } from './platform.js';
import { pb } from './pb.js';
import { readNotify } from './notify.js';
import { readOutbox } from './outbox.js';
import { cachedCatalog, routines } from './data.js';
import { cachedPhaseLog, dayKey } from './phase.js';
import { knownEntries, buildActivities, weekSummary, weekStart, isoWeek, countsFor, ACTIVITY_FIELDS } from './stats.js';
import { readActivityQueue, readUploadedActivities, recentActivityUploads } from './activityOutbox.js';
import { goalLog, goalAt } from './goal.js';
import { routineFor, isOptional, planOn } from './schedule.js';
import { isLegacyAccount, parsePbDate } from './legacy.js';
import { catchUp, weekSlots } from './today.js';
import { progress, pausedDays, pausedWeek, breakGoal, offOf } from './progressField.js';
import { planRemind, planDue, planWeek, weekAheadText, pauseEndsToday } from './planRemind.js';
import { reminderMessage, weeklyMessage, catchUpMessage, testMessage, withPlanTime, weighMessage, planMessage, withWeekAhead, withPlanAppend, pauseEndMessage } from './notifyText.js';
import { remindLead, validLead } from './remindLead.js';
import { weighRemind, weighNotifications, weighedDays, onWeighChange } from './weighRemind.js';
import { remoteActive, syncRemote, dropRemote, onRemoteChange } from './apnsPush.js';

// Lokale Mitteilungen der iPhone-App. Pausen-, Timer- und Upload-Meldungen plant die Einheit direkt (über push.js),
// das Wiegen plant die App hier (sie kennt die Einträge). Trainingserinnerungen, Umplanen, „Woche planen“, Pausenende
// und den Wochenrückblick plant sie für die nächsten 14 Tage im Voraus und rechnet sie bei jedem Start und jeder
// Änderung neu, solange das Gerät nicht am Server angemeldet ist; sonst kommen genau diese vom Server über Apples
// Push-Dienst (apnsPush.js, 25. 12. 2026) und die App plant sie nicht, damit keine doppelt kommt.

const ENABLED = 'tl-local-notify';
const REGISTRY = 'tl-local-refs';
const DAYS_AHEAD = 14;
const WEEKLY = { day: 0, hour: 19 };
const WEEKLY_TIME = '19:00';
/** „Morgen geht’s weiter“ am letzten Pausentag um 18:00 (PauseEndTime in Go, G). */
const PAUSE_END_TIME = [18, 0];
/** Ausgefallenes nachholen per Mitteilung (Variante C): am Morgen nach dem ausgefallenen Krafttag (G), wie CatchUpTime in Go. */
export const CATCHUP_TIME = '07:30';

let mod = null;
async function api() {
	if (globalThis.__tlLocalNotify) return globalThis.__tlLocalNotify;
	if (!isNative()) return null;
	mod ||= awaitable((await import('@capacitor/local-notifications')).LocalNotifications);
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
	await syncRemote({ force: true });
	await refreshLocalPlan();
}

export async function disableLocal() {
	store.set(ENABLED, false);
	await Promise.all([cancelAllLocal(), dropRemote()]);
}

/** Alle geplanten Mitteilungen löschen; der Schalter bleibt (Kontowechsel). */
export async function cancelAllLocal() {
	const p = await api();
	const { notifications = [] } = (await p?.getPending()) || {};
	if (notifications.length) await p.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
	store.set(REGISTRY, {});
	await p?.removeAllDeliveredNotifications?.()?.catch?.(() => {}); // Zugestelltes gehört dem bisherigen Konto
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
	// Neu lesen: Während des Wartens kann die Einheit etwas geplant haben, die alte Kopie überschriebe es (SW-08)
	const after = store.get(REGISTRY, {});
	for (const r of refs) delete after[r];
	store.set(REGISTRY, after);
}

/**
 * Mehrere Mitteilungen in einem Aufruf planen (SW-09): Eine gleiche ID ersetzt die bisherige, ein Storno davor ist
 * nicht nötig. Das Register folgt erst nach dem Erfolg.
 */
export async function localScheduleMany(list) {
	const p = await api();
	const due = list.filter((n) => n.at > Date.now());
	if (!p || !localEnabled() || !due.length) return;
	// Register zuerst: Das Modul legt die Mitteilungen einzeln an und bricht bei einem Fehler mittendrin ab. Was dann
	// schon geplant ist, muss das Register kennen, sonst findet es kein Storno mehr (eine nicht geplante ID zu stornieren schadet nicht).
	const reg = store.get(REGISTRY, {});
	for (const n of due) reg[n.ref] = n.at;
	store.set(REGISTRY, reg);
	await p.schedule({ notifications: due.map((n) => ({ id: idOf(n.ref), title: n.title, body: n.body || '', schedule: { at: new Date(n.at), allowWhileIdle: true }, extra: { url: n.url || '/', ref: n.ref } })) });
	// Währenddessen ausgeschaltet oder abgemeldet (`cancelAllLocal` sah den Stapel noch nicht): gleich wieder stornieren
	if (!localEnabled() || !pb.authStore.isValid) await cancelAllLocal();
}

/** Geplantes unter den Präfixen stornieren, das nicht mehr in `keep` steht (ein Aufruf). */
async function cancelStale(prefixes, keep) {
	const p = await api();
	// Nie eine ID stornieren, die eine gewünschte Mitteilung trägt (zwei refs mit gleichem Hash)
	const keepIds = new Set([...keep].map(idOf));
	const stale = Object.keys(store.get(REGISTRY, {})).filter((r) => prefixes.some((x) => r.startsWith(x)) && !keep.has(r) && !keepIds.has(idOf(r)));
	if (!p || !stale.length) return;
	await p.cancel({ notifications: stale.map((r) => ({ id: idOf(r) })) }).catch(() => {});
	const after = store.get(REGISTRY, {});
	for (const r of stale) delete after[r];
	store.set(REGISTRY, after);
}

export const localTest = () => localSchedule(`test|${Date.now()}`, Date.now() + 3000, testMessage());

/** Antippen einer Mitteilung öffnet deren Seite. */
export async function onLocalTap(open) {
	const p = await api();
	if (!p) return () => {};
	const sub = await p.addListener('localNotificationActionPerformed', (e) => open(e?.notification?.extra?.url || '/'));
	return () => sub.remove();
}

/** Konten ab dem Stichtag ohne Schulterwert im Rückblick (Freunde-Paket 5.5, D22; wie `NoShoulder` in scheduled.go). */
export const weekForAccount = (week, record) => ({ ...week, noShoulder: !!week.noShoulder || !isLegacyAccount(record) });
// Texte in notifyText.js (gleich dem Go-Backend, damit Web und App gleich klingen).
export { reminderMessage, weeklyMessage, catchUpMessage };

/**
 * Mitteilungen „Ausgefallenes nachholen“ der nächsten Tage: je ausgefallenem Krafttag höchstens eine, am Morgen danach um
 * `CATCHUP_TIME`, nur wenn `catchUp` an diesem Morgen einen freien Tag findet. Künftige Einheiten kennt das Gerät
 * nicht: Wird der Tag doch trainiert, plant die Outbox-Änderung neu und die Mitteilung fällt weg.
 */
function catchUpNotifications({ notify, entries, routines: list, now, since, today, paused }) {
	const out = [];
	const [h, m] = CATCHUP_TIME.split(':').map(Number);
	for (let d = 0; d < DAYS_AHEAD; d++) {
		const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d, h, m);
		if (at <= now || paused(dayKey(at))) continue;
		const yesterday = new Date(at.getFullYear(), at.getMonth(), at.getDate() - 1);
		const c = catchUp({ entries, plan: notify.plan, list, now: at, since, paused });
		if (!c || !c.missed.includes(dayKey(yesterday))) continue;
		out.push({ ref: `catchup|${dayKey(yesterday)}`, at: at.getTime(), ...catchUpMessage(c, at) });
	}
	return out;
}

/**
 * Plan der nächsten 14 Tage: Erinnerungen laut Trainingsplan (nicht an Tagen mit Einheit, Titel mit
 * dem Namen der Routine aus `routines`; mit Vorlauf `lead` Minuten früher und mit Uhrzeit im Text, L-N04) und der
 * nächste Wochenrückblick (So 19:00).
 * Liefert [{ ref, at, title, body, url }].
 */
export function planNotifications({ notify, sessionDays, week, routines: list = [], now = new Date(), entries = [], since = null, paused = () => false, liveDay = '', lead = 0, activities = [], plan: pr = null }) {
	const early = validLead(lead);
	const out = [];
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	if (notify.reminder) {
		// Termin-Modell (L-S02/L-T46): in dieser Woche nur offene Termine (auch nachgeholt oder vorgezogen erledigt zählt),
		// an pausierten Tagen (L-S07, seit 20. 12. 2026 tagesgenau) keine; wie `slotOpen` in Go. Ohne `entries` (ältere Aufrufer) gilt der Tag mit Einheit.
		// Eine zählende sonstige Aktivität erledigt einen Ausdauer-Termin am selben Tag (weekSlots, 18. 12. 2026).
		const slots = entries.length || activities.length ? weekSlots({ entries, plan: notify.plan, list, now, since, activities, paused }) : null;
		const thisWeek = dayKey(weekStart(now));
		for (let d = 0; d < DAYS_AHEAD; d++) {
			const day = new Date(today);
			day.setDate(day.getDate() + d);
			if (paused(dayKey(day))) continue;
			const inWeek = slots && dayKey(weekStart(day)) === thisWeek ? slots.find((x) => x.key === dayKey(day)) : null;
			for (const p of planOn(notify.plan, day)) {
				const [h, m] = p.time.split(':').map(Number);
				const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m - early);
				if (at <= now) continue;
				if (liveDay === dayKey(day) || (inWeek ? inWeek.slots.some((x) => x.entry.time === p.time && x.done) : !slots && sessionDays.has(dayKey(day)))) continue;
				const msg = reminderMessage(p.kind, routineFor(p, list)?.name || '', isOptional(p), day);
				out.push({ ref: `reminder|${dayKey(day)}|${p.time}`, at: at.getTime(), ...(early ? withPlanTime(msg, p.time) : msg) });
			}
		}
	}
	if (notify.weekly && week) {
		const sunday = new Date(weekStart(now));
		sunday.setDate(sunday.getDate() + 6);
		const at = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate(), WEEKLY.hour);
		// „Woche planen“ mit dem Rückblick (Vorgabe, D4): ein Satz am Ende, Tipp ins Ritual
		const due = pr && pr.mode === 'review' ? planDue(pr, notify.plan, planWeek(at), paused) : null;
		const msg = withWeekAhead(weeklyMessage(week), weekAheadText(notify.plan, planWeek(at), paused));
		if (at > now) out.push({ ref: `weekly|${week.key}`, at: at.getTime(), ...(due ? withPlanAppend(msg, due.kw) : msg) });
	}
	// „Woche planen“ allein: am eigenen Tag bzw. ohne Rückblick So 19:00 (wie planRemind in Go, höchstens einmal pro Woche)
	if (pr?.on) {
		for (let d = 0; d < DAYS_AHEAD; d++) {
			const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
			const [h, m] = (pr.mode === 'day' ? pr.time : WEEKLY_TIME).split(':').map(Number);
			const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
			const fits = pr.mode === 'day' ? day.getDay() === pr.day : !(notify.weekly && week) && day.getDay() === 0;
			if (!fits || at <= now) continue;
			const monday = planWeek(at);
			const due = planDue(pr, notify.plan, monday, paused);
			if (due) out.push({ ref: `plan|${dayKey(monday)}`, at: at.getTime(), ...planMessage(due.text, due.n, due.kw, at) });
		}
	}
	// „Morgen geht’s weiter“ am letzten Pausentag (W4), wie pauseEnd in Go: nur mit Pflicht-Termin morgen
	if (notify.reminder) {
		for (let d = 0; d < DAYS_AHEAD; d++) {
			const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
			const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), ...PAUSE_END_TIME);
			if (at <= now || !pauseEndsToday(paused, day)) continue;
			const p = planOn(notify.plan, new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)).find((e) => !isOptional(e));
			if (p) out.push({ ref: `pauseend|${dayKey(day)}`, at: at.getTime(), ...pauseEndMessage(p.kind, routineFor(p, list)?.name || '', p.time) });
		}
	}
	if (notify.catchup) out.push(...catchUpNotifications({ notify, entries, routines: list, now, since, today, paused }));
	return out;
}

// Hat eine Pause in dieser Woche Termine vom Soll abgezogen? (teilweise pausiert, wie applyPause in Go)
const offCut = (prog, start) => {
	const o = offOf(prog, start);
	return !!(o.kraft || o.zone2);
};

/**
 * Wochenzahlen wie im Rückblick des Servers (inkl. wartender Einheiten), Soll aus `goal_log`.
 * `fallback` ({ templates, phaseLog }) gilt für Konten ohne goal_log. `activities` (aus `buildActivities`, P4-2):
 * Die zählenden Minuten gehen wie im Go-Rückblick in die Ausdauer; „keine Einheit“ und der Schulterwert
 * richten sich weiter nur nach den Einheiten.
 */
export function currentWeek(entries, log, now = new Date(), fallback = {}, activities = []) {
	const start = weekStart(now);
	const [w] = weekSummary(entries, { goal: breakGoal((s) => goalAt(log, s, fallback), progress.get()), now, weeks: 1, activities });
	// eine leer gestartete Einheit (`countsFor`) zählt nirgends, auch nicht für „keine Einheit“ und den Schulterwert
	const inWeek = entries.filter((e) => serverDate(e.started) >= start && countsFor(e));
	const rated = inWeek.filter((e) => e.shoulder != null);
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
		...(pausedWeek(progress.get(), start) || (offCut(progress.get(), start) && !w.kraftSoll && !w.soll) ? { paused: true } : {}),
		shoulder: rated.length ? rated.reduce((a, e) => a + e.shoulder, 0) / rated.length : 0,
		...(inWeek.length && !rated.length ? { noShoulder: true } : {})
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
		const [sessions, cardio, sets, fetched] = await Promise.all([
			pb.collection('sessions').getFullList({ filter: pb.filter('started >= {:d}', { d: since }), fields: 'id,template,title,kind,phase,started,duration_min,shoulder,shoulder_none,rpe,client_id' }),
			pb.collection('cardio_logs').getFullList({ filter: pb.filter('session.started >= {:d}', { d: since }), fields: 'session,phase,role,device,minutes,speed_kmh,incline_pct,watts,spm' }),
			// nur Arbeitssätze und nur ihre Einheit: ob eine kurze Einheit zählt (`countsFor`), keine Gewichte oder Übungen
			pb.collection('set_logs').getFullList({ filter: pb.filter("session.started >= {:d} && type = ''", { d: since }), fields: 'session' }),
			// Scheitert nur dieser Abruf, bleibt der zuletzt bekannte Stand derselben Woche (wie in `loadStatsData`).
			pb.collection('activities').getFullList({ filter: pb.filter('started >= {:d}', { d: since }), fields: ACTIVITY_FIELDS }).catch(() => undefined)
		]);
		const activities = Array.isArray(fetched) ? fetched : cached()?.activities || [];
		const data = { at, sessions, sets, cardio, activities };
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

const PLAN_PREFIXES = ['reminder|', 'weekly|', 'catchup|', 'weigh|', 'plan|', 'pauseend|'];
let plannedDay = '';
let plannedOffset = null;
/**
 * Zurück im Vordergrund (Korrektur A31): Bleibt die App tagelang im Speicher, läuft der Plan aus (14 Tage,
 * Rückblick nur für die laufende Woche). An einem neuen Kalendertag deshalb neu planen, sonst nicht (gedrosselt).
 */
export function refreshIfNewDay(now = new Date()) {
	// Auch nach einem Wechsel der Zeitzone (Reise, Sommerzeit): Die Uhrzeiten des Plans gelten in der Ortszeit (GEGEN-06).
	if (plannedDay === dayKey(now) && plannedOffset === now.getTimezoneOffset()) return Promise.resolve();
	// neuer Tag: das Gerät auch am Server nachmelden (holt ein dort gelöschtes Abo zurück), dann planen
	return (localEnabled() ? syncRemote() : Promise.resolve()).then(() => refreshLocalPlan(now));
}

const sinceOf = (record) => { const t = parsePbDate(record?.created); return Number.isFinite(t) ? new Date(t) : null; };

async function doRefresh(now) {
	if (!(await api()) || !localEnabled() || !pb.authStore.isValid) return;
	const catalog = cachedCatalog();
	const monday = weekStart(now);
	const data = await weekData(monday);
	// Outbox erst nach dem Abruf lesen: Ein währenddessen fertiger Upload storniert seinen Hinweis gleich (A17)
	const outbox = readOutbox();
	const live = store.get('tl-live', null);
	const waiting = new Set(outbox.filter((o) => o?.session).map((o) => `upload|${o.session.started}`));
	if (live?.startedAt) waiting.add(`upload|${live.startedAt}`); // laufende Einheit: Hinweis bleibt
	const reg = store.get(REGISTRY, {});
	for (const r of Object.keys(reg).filter((r) => r.startsWith('upload|') && !waiting.has(r))) await localCancel(r);

	const entries = knownEntries(data, catalog, { outbox });
	// Aktivitäten zählen im Rückblick (Ausdauer) und erledigen einen Ausdauer-Termin am selben Tag (keine Erinnerung mehr).
	const activities = buildActivities(data, readActivityQueue(), recentActivityUploads(readUploadedActivities(), data.at));
	const days = new Set(entries.map((e) => dayKey(serverDate(e.started))));
	if (live?.startedAt) days.add(dayKey(new Date(live.startedAt)));

	const week = currentWeek(entries, goalLog.get(), now, { templates: catalog.templates, phaseLog: cachedPhaseLog() }, activities);
	const list = routines(catalog.templates);
	// Erst die neue Liste rechnen und in einem Aufruf setzen, dann nur stornieren, was nicht mehr vorkommt (SW-09):
	// Wird die App dazwischen angehalten, bleibt der alte Plan stehen statt einer Lücke.
	// Am Server angemeldet: Erinnerungen und Rückblick kommen von dort, hier bleibt nur das Wiegen (und was schon
	// geplant war, storniert `cancelStale` unten).
	const wanted = [
		...(remoteActive() ? [] : planNotifications({ notify: readNotify(), sessionDays: days, week: weekForAccount(week, pb.authStore.record), routines: list, now, entries, since: sinceOf(pb.authStore.record), paused: pausedDays(progress.get()), liveDay: live?.startedAt ? dayKey(new Date(live.startedAt)) : '', lead: remindLead.get(), activities, plan: planRemind.get() })),
		// Wiegen (L-W04): an Tagen mit Eintrag nicht; die Körperdaten bleiben auf dem Gerät. Gesperrt (verschlüsselt, ohne
		// Schlüssel) zählt als „kein Eintrag“: dann kommt die Erinnerung wie im Web.
		...weighNotifications(weighRemind.get(), { now, days: DAYS_AHEAD, weighed: weighedDays(), message: weighMessage })
	];
	await localScheduleMany(wanted);
	await cancelStale(PLAN_PREFIXES, new Set(wanted.filter((n) => n.at > Date.now()).map((n) => n.ref)));
	// Erst nach dem Erfolg: Scheitert ein Schritt, versucht es die nächste Rückkehr am selben Tag noch einmal
	plannedDay = dayKey(now);
	plannedOffset = now.getTimezoneOffset();
}

onWeighChange(() => { if (localEnabled()) refreshLocalPlan(); });
planRemind.on(() => { if (localEnabled()) refreshLocalPlan(); });
progress.on(() => { if (localEnabled()) refreshLocalPlan(); });
onRemoteChange(() => { if (localEnabled()) refreshLocalPlan(); });
