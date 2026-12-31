import { serverDate } from './dates.js';
import { breakGoal, pausedDays, progress as progressField } from './progressField.js';
import { pb } from './pb.js';
import { userField } from './userField.js';
import { isWork } from './sets.js';
import { findRecords } from './records.js';
import { regressionHint, fromLegacy, cachedCatalog, routines } from './data.js';
import { loadStep } from './loadsteps.js';
import { defaultStepFor } from './loadRef.js';
import { knownEntries, cachedStatsData, shoulderEntries, weekStart, countsFor } from './stats.js';
import { planVolume, entriesVolume, fmtSets } from './volume.js';
import { planOn, routineFor } from './schedule.js';
import { trackingOf, stressOf, patternOf, MULTI_JOINT } from './exercises.js';
import { MED_QUESTION, ageOf, asksShoulder, coach as coachField, parsePbDate } from './coach.js';
import { goalAt, goalLog as goalLogField, lastPlanGoal } from './goal.js';
import { readNotify } from './notify.js';
import { readProfile } from './profile.js';
import { cachedPhaseLog, phaseAt, dayKey } from './phase.js';
import { routineFingerprint } from './plantrace.js';
import { planEntry, isOwnRoutine } from './planentry.js';
import { activityLabel, mainFields, detailLabel } from './cardio.js';
import { BRISK_MEASURE } from './brisk.js';
import { cardioParts, devicesWithoutValues } from './cardioStats.js';

// Tipps (Bericht 7.5): wenige Regeln mit geprüften Quellen, Mindestdaten und Cooldown, höchstens ein Tipp je
// Fläche. Nie in Push, lokalen Mitteilungen, CSV oder Apple Health. Zustand am Konto (users.tips):
// { v: 1, on, cats: { … }, seen: { '<tipId>' | '<tipId>:<arg>' | 'plan:<key>': { first, state, until? } } }
// Schwellen ohne Beleg sind mit (G) = Gestaltungsentscheidung bzw. (F) = Faustregel markiert.

export const TIP_CATS = [ // Reihenfolge = Priorität (G)
	{ key: 'sicherheit', label: 'Sicherheit' },
	{ key: 'plan', label: 'Plan' },
	{ key: 'leistung', label: 'Leistung' },
	{ key: 'alltag', label: 'Alltag' },
	{ key: 'motivation', label: 'Motivation' } // ohne Regel seit EF-2 (Serie → Meilensteine); bleibt für gespeicherte `cats`
];
export const COOLDOWN_DAYS = 14; // (G)
export const ACK_DAYS = 30; // (G)

const CAT_KEYS = TIP_CATS.map((c) => c.key);
const DAY = 864e5;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const STATES = ['shown', 'ok', 'never'];
const RANK = { shown: 0, ok: 1, never: 2 };
const MAX_SEEN = 300;
const fmt1 = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const dateOnly = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (a, b) => Math.round((dateOnly(b) - dateOnly(a)) / DAY);
const parseDay = (s) => {
	if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
	const [y, m, d] = s.split('-').map(Number);
	return new Date(y, m - 1, d);
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const listNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`);

// ---------- Zustand ----------

export function validTips(v) {
	const o = isObj(v) ? { ...v } : {};
	if ('on' in o && typeof o.on !== 'boolean') delete o.on;
	if ('cats' in o) {
		const cats = {};
		for (const [k, on] of Object.entries(isObj(o.cats) ? o.cats : {})) if (CAT_KEYS.includes(k) && typeof on === 'boolean') cats[k] = on;
		o.cats = cats;
	}
	const seen = {};
	for (const [k, e] of Object.entries(isObj(o.seen) ? o.seen : {})) {
		if (!isObj(e) || !STATES.includes(e.state)) continue;
		const x = { state: e.state };
		if (typeof e.first === 'string' && !Number.isNaN(Date.parse(e.first))) x.first = e.first;
		if (typeof e.until === 'string' && !Number.isNaN(Date.parse(e.until))) x.until = e.until;
		seen[k] = x;
	}
	const keys = Object.keys(seen);
	if (keys.length > MAX_SEEN) {
		// älteste „shown“ zuerst entfernen
		const drop = keys.filter((k) => seen[k].state === 'shown').sort((a, b) => String(seen[a].first).localeCompare(String(seen[b].first)));
		for (const k of drop.slice(0, keys.length - MAX_SEEN)) delete seen[k];
	}
	o.seen = seen;
	return o;
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const later = (a, b) => String(b.until || b.first || '') > String(a.until || a.first || '');

/**
 * Zwei Geräte: Schalter vom geänderten Stand (lokal gewinnt, wenn lokal ≠ base), `seen` je Schlüssel mit Vorrang
 * never > ok > shown, bei gleichem Zustand die spätere Zeit. Lokal oder am Server gelöschte Einträge
 * (zurückgesetzt) bleiben gelöscht, solange die andere Seite sie unverändert hat.
 */
export function mergeTips(base, local, server) {
	base = validTips(base);
	local = validTips(local);
	server = validTips(server);
	const pick = (k) => (!same(local[k], base[k]) ? local[k] : server[k]);
	const out = { ...server, ...local, v: 1 };
	const on = pick('on');
	if (on === undefined) delete out.on; else out.on = on;
	const cats = {};
	for (const c of CAT_KEYS) {
		const v = local.cats?.[c] !== base.cats?.[c] ? local.cats?.[c] : server.cats?.[c];
		if (typeof v === 'boolean') cats[c] = v;
	}
	out.cats = cats;
	const seen = {};
	for (const k of new Set([...Object.keys(local.seen), ...Object.keys(server.seen)])) {
		const l = local.seen[k];
		const s = server.seen[k];
		const b = base.seen[k];
		if (!l && b && same(s, b)) continue;
		if (!s && b && same(l, b)) continue;
		if (!l || !s) { seen[k] = l || s; continue; }
		seen[k] = RANK[l.state] !== RANK[s.state] ? (RANK[l.state] > RANK[s.state] ? l : s) : later(l, s) ? s : l;
	}
	out.seen = seen;
	return validTips(out);
}

export const tipsState = userField('tips', {}, validTips, { merge: mergeTips, secret: true });

const update = (f) => {
	const st = tipsState.get();
	const seen = { ...st.seen };
	f(seen, st);
	return tipsState.set({ ...st, v: 1, seen });
};

/** Plan-Check-Hinweise ausblenden (Schlüssel aus plancheck.hideKeysOf). */
export const hide = (keys, now = new Date()) =>
	update((seen) => { for (const k of [].concat(keys)) seen[`plan:${k}`] = { first: now.toISOString(), state: 'never' }; });

/** Ausblenden zurücknehmen (Rückgängig im Hinweis, L-S15). */
export const unhide = (keys) =>
	update((seen) => { for (const k of [].concat(keys)) delete seen[`plan:${k}`]; });

/** Ausgeblendete Plan-Check-Schlüssel als neues Set (nicht als $state halten). */
export const hiddenOf = (state = tipsState.get()) =>
	new Set(Object.entries(state?.seen || {}).filter(([k, e]) => k.startsWith('plan:') && e.state === 'never').map(([k]) => k.slice(5)));

/**
 * Beim ersten Anzeigen (nur aus onMount/$effect): `first` setzen; am selben Tag bleibt der Stand. Gesperrt
 * (verschlüsselt, auf diesem Gerät noch nicht entschlüsselt): nichts schreiben, statt im Effect zu werfen.
 */
export function markShown(key, now = new Date()) {
	if (tipsState.locked()) return tipsState.get();
	const e = tipsState.get().seen?.[key];
	if (e?.state === 'never' || (e?.state === 'shown' && e.first && daysBetween(new Date(e.first), now) === 0)) return tipsState.get();
	return update((seen) => { seen[key] = { first: now.toISOString(), state: 'shown' }; });
}
/** „Verstanden“: 30 Tage Ruhe. */
export const acknowledge = (key, now = new Date()) =>
	update((seen) => { seen[key] = { first: seen[key]?.first || now.toISOString(), state: 'ok', until: addDays(now, ACK_DAYS).toISOString() }; });
/** „Nicht mehr zeigen“. */
export const never = (key, now = new Date()) =>
	update((seen) => { seen[key] = { first: seen[key]?.first || now.toISOString(), state: 'never' }; });
/** Ausgeblendete und bestätigte Tipps (auch Plan-Check-Hinweise) wieder zeigen. */
export const resetHidden = () =>
	update((seen) => { for (const [k, e] of Object.entries(seen)) if (e.state !== 'shown') delete seen[k]; });
// ---------- „Plan aktualisieren“: Vorschläge ablehnen ----------
// Gleicher Speicher wie die Tipps (users.tips.seen), Schlüssel `upd:<Signal>:<Routine>:<Item|Block>` ohne Werte,
// damit ein neuer Vorher/Nachher-Wert die Sperre nicht aufhebt. Ohne `first` und höchstens UPD_MAX Einträge (G):
// users.tips hat maxSize 20 000 Byte, 300 volle Einträge wären etwa 37 kB.
export const UPD_MAX = 60;
export const UPD_REST_DAYS = 56; // „Nicht jetzt“ ruht 8 Wochen wie plan_review (G)
const UPD = 'upd:';

/**
 * `upd:`-Einträge aufräumen (rein, ändert `seen`): abgelaufene „Nicht jetzt“, Schlüssel, die `valid(key)` nicht mehr
 * kennt (archivierte Routine, entferntes Item), dann höchstens UPD_MAX (älteste „ok“ zuerst, dann die ältesten „never“).
 */
export function pruneUpd(seen, { now = new Date(), valid = () => true } = {}) {
	for (const [k, e] of Object.entries(seen)) {
		if (!k.startsWith(UPD)) continue;
		if (!valid(k.slice(UPD.length)) || (e.state === 'ok' && (!e.until || new Date(e.until) <= now)) || e.state === 'shown') delete seen[k];
	}
	const keys = Object.keys(seen).filter((k) => k.startsWith(UPD));
	if (keys.length <= UPD_MAX) return seen;
	const ok = keys.filter((k) => seen[k].state === 'ok').sort((a, b) => String(seen[a].until).localeCompare(String(seen[b].until)));
	const nev = keys.filter((k) => seen[k].state === 'never');
	for (const k of [...ok, ...nev].slice(0, keys.length - UPD_MAX)) delete seen[k];
	return seen;
}

/** „Nicht jetzt“ (`ok`, 8 Wochen) bzw. „Nicht mehr vorschlagen“ (`never`) für Vorschläge (Schlüssel ohne `upd:`). */
export const dismissChange = (keys, state, now = new Date(), { valid } = {}) =>
	update((seen) => {
		for (const k of [].concat(keys)) seen[UPD + k] = state === 'never' ? { state: 'never' } : { state: 'ok', until: addDays(now, UPD_REST_DAYS).toISOString() };
		pruneUpd(seen, { now, valid });
	});

/** Stand der `upd:`-Einträge zu `keys` (null = keiner), für Rückgängig über restoreChanges. */
export const changeEntries = (keys, state = tipsState.get()) =>
	Object.fromEntries([].concat(keys).map((k) => [k, state?.seen?.[UPD + k] ? { ...state.seen[UPD + k] } : null]));

/** Rückgängig zu dismissChange bzw. den Ruhe-Marken nach dem Übernehmen: alten Stand je Schlüssel wiederherstellen. */
export const restoreChanges = (entries) =>
	update((seen) => {
		for (const [k, e] of Object.entries(entries || {})) {
			if (e) seen[UPD + k] = e;
			else delete seen[UPD + k];
		}
	});

/** Vorschlag ruht (abgelehnt oder „Nicht jetzt“ noch nicht abgelaufen). */
export function changeResting(key, state, now = new Date()) {
	const e = state?.seen?.[UPD + key];
	return !!e && (e.state === 'never' || (e.state === 'ok' && !!e.until && new Date(e.until) > now));
}

export const setTipsOn = (on) => tipsState.set({ ...tipsState.get(), v: 1, on: !!on });
export const setCat = (cat, on) => { const st = tipsState.get(); return tipsState.set({ ...st, v: 1, cats: { ...st.cats, [cat]: !!on } }); };
export const tipsOn = (state) => state?.on !== false;
export const catOn = (state, cat) => tipsOn(state) && state?.cats?.[cat] !== false;
export const hiddenCount = (state) => Object.values(state?.seen || {}).filter((e) => e.state !== 'shown').length;

// ---------- Hilfsrechnungen (rein) ----------

/** Median (gerade Anzahl: Mittel der beiden mittleren). */
export function median(vals) {
	const v = [...vals].map(Number).sort((a, b) => a - b);
	if (!v.length) return null;
	const m = v.length >> 1;
	return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Einheiten einer Übung bis `now` (älteste zuerst): [{ started, sets }] mit Arbeitssätzen dieser Übung. */
export function exerciseSessions(entries, key, now = new Date()) {
	return (entries || [])
		.filter((e) => serverDate(e.started) <= now)
		.map((e) => ({ started: serverDate(e.started), sets: (e.sets || []).filter((s) => s.key === key && isWork(s)) }))
		.filter((x) => x.sets.length);
}

const n0 = (v) => Number(v) || 0;
/** Bester Arbeitssatz wie records.js (Gewicht, Wdh beim Bestgewicht; Gegengewicht: geringstes). */
export function bestSet(sets, tracking) {
	if (tracking === 'time') {
		const top = sets.reduce((a, s) => (n0(s.seconds) > n0(a.seconds) || (n0(s.seconds) === n0(a.seconds) && n0(s.kg) > n0(a.kg)) ? s : a));
		return { kg: n0(top.kg), reps: 0, seconds: n0(top.seconds) };
	}
	if (tracking === 'bodyweight') return { kg: 0, reps: Math.max(...sets.map((s) => n0(s.reps))), seconds: 0 };
	const loaded = sets.filter((s) => n0(s.kg) > 0);
	if (!loaded.length) return { kg: 0, reps: Math.max(...sets.map((s) => n0(s.reps))), seconds: 0 };
	const kg = (tracking === 'assisted' ? Math.min : Math.max)(...loaded.map((s) => n0(s.kg)));
	return { kg, reps: Math.max(...loaded.filter((s) => n0(s.kg) === kg).map((s) => n0(s.reps))), seconds: 0 };
}

/** Rückgang der neueren gegen die ältere Einheit (G, ohne 1RM-Schätzung), je Erfassungsart wie „besser“ in records.js. */
export function declined(newer, older, tracking) {
	const n = bestSet(newer, tracking);
	const o = bestSet(older, tracking);
	if (tracking === 'time') return n.seconds < o.seconds && n.kg <= o.kg;
	if (tracking === 'bodyweight') return n.reps < o.reps;
	if (tracking === 'assisted') return n.kg > o.kg || (n.kg === o.kg && n.reps < o.reps);
	return n.kg < o.kg || (n.kg === o.kg && n.reps < o.reps);
}

/**
 * Übungen mit Rückgang: neueste Einheit in den letzten 14 Tagen, schlechter als die vorletzte. Kein Rückgang, wenn
 * für die neueste Einheit eine Rückstufung vorgeschlagen war (regressionHint über vorletzte und vorvorletzte,
 * rein nachgerechnet, weil das Übernehmen nirgends gespeichert wird). repsOf(key): Wdh-Vorgabe der Routine;
 * stepOf(key): kleinster Gewichtsschritt wie in der Einheit, sonst rechnet die Nachprüfung anders als der Hinweis.
 */
export function declines(entries, { exercises = [], now = new Date(), repsOf = () => '', stepOf } = {}) {
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	// Ohne eigenen Schritt der Standard der Übung (Kurzhantel 2 kg, Kettlebell 4 kg), wie in der Einheit (LOG1-01)
	stepOf ||= (key) => loadStep(key, { def: defaultStepFor(byKey[key]) });
	const from = new Date(now - 14 * DAY);
	const keys = new Set();
	for (const e of entries || []) {
		const d = serverDate(e.started);
		if (d > from && d <= now) for (const s of e.sets || []) if (isWork(s)) keys.add(s.key);
	}
	const out = [];
	for (const key of keys) {
		const list = exerciseSessions(entries, key, now);
		if (list.length < 2) continue;
		const [older, newer] = list.slice(-2);
		const tracking = trackingOf(byKey[key]);
		if (!declined(newer.sets, older.sets, tracking)) continue;
		const reps = repsOf(key);
		if (reps && regressionHint([older.sets, list.at(-3)?.sets || []], reps, { tracking, step: stepOf(key) })) continue;
		out.push(key);
	}
	return out;
}

/** Bestwert unverändert: Einheiten seit dem letzten Bestwert (auch dem ersten) und dessen Datum. */
export function sinceBest(entries, key, tracking, now = new Date()) {
	const list = exerciseSessions(entries, key, now);
	let at = -1;
	const history = [];
	list.forEach((x, i) => {
		if (findRecords(x.sets, history, () => tracking).length) at = i;
		history.push(...x.sets);
	});
	return at < 0 ? { sessions: list.length, n: 0, since: null } : { sessions: list.length, n: list.length - 1 - at, since: list[at].started };
}

/** Abgeschlossene Wochen vor der laufenden (Montage, neueste zuerst), frühestens ab der Woche der ersten Einheit. */
export function completedWeeks(entries, now, n) {
	const times = (entries || []).map((e) => serverDate(e.started).getTime()).filter((t) => !Number.isNaN(t));
	if (!times.length) return [];
	const first = weekStart(new Date(Math.min(...times)));
	const out = [];
	for (let i = 1; i <= n; i++) {
		const w = addDays(weekStart(now), -7 * i);
		if (w < first) break;
		out.push(w);
	}
	return out;
}

/** Belastungen, nach denen Tipp und „Plan aktualisieren“ bei steigendem Schulterwert schauen (Abd./Außenrotation, hinter dem Nacken, über Kopf). */
export const SHOULDER_TAGS = ['abd_er', 'behind_neck', 'overhead'];

/**
 * Schulterwert steigt (Einheiten älteste zuerst, mindestens 9 mit Wert; 0 zählt als Wert, „nicht angegeben“ nicht): letzter Wert ≥ 3 und ≥ Median
 * der 8 davor + 2, oder drei Werte in Folge steigend bis ≥ 3 (beides G). → null | { list, vals, last, med }
 */
export function shoulderRise(entries) {
	const rated = (entries || []).filter((e) => e.shoulder != null);
	if (rated.length < 9) return null;
	const list = rated.slice(-9);
	const vals = list.map((e) => Number(e.shoulder) || 0);
	const last = vals.at(-1);
	const med = median(vals.slice(0, 8));
	const [a, b] = vals.slice(-3);
	const jump = last >= 3 && last >= med + 2; // (G)
	const rising = a < b && b < last && last >= 3; // (G)
	return jump || rising ? { list, vals, last, med } : null;
}

/** Mittel der Anstrengung (nur rpe > 0) im Zeitraum (from, to]. */
export function avgEffort(entries, from, to) {
	const rated = (entries || []).filter((e) => { const d = serverDate(e.started); return e.rpe > 0 && d > from && d <= to; });
	return { n: rated.length, avg: rated.length ? rated.reduce((a, e) => a + e.rpe, 0) / rated.length : null };
}

export const REVIEW_DAYS = 56; // „Plan prüfen“ nach 8 Wochen ohne erkennbare Änderung (G)
export const REVIEW_MIN_ENTRIES = 3; // ohne „Übernehmen“ nur mit mindestens 3 Einheiten in diesen 8 Wochen (G)

/**
 * Letzte erkennbare Planänderung (Tipp plan_review, Konzept #29 U5): „Übernehmen“ (coach.plan_applied), der letzte
 * Eintrag im Soll-Verlauf (goal_log, Wochenplan bzw. Soll) oder eine inhaltliche Routinenänderung. Letztere ist an
 * den Einheiten erkennbar (plan_trace.rv = Fingerabdruck der Blöcke): gezählt wird die erste Einheit mit dem aktuellen
 * Stand nach einer mit anderem. Das nur für Routinen im Wochenplan oder mit einer Einheit in den letzten REVIEW_DAYS;
 * eine abgelegte Routine hält den Tipp sonst für immer auf.
 * Untere Schranke (G): das späteste Speichern einer eigenen aktiven Routine (templates.updated). Es ändert sich auch
 * beim Umbenennen oder Sortieren und verzögert den Tipp dann nur; dafür sieht der Tipp Änderungen vor plan_trace und
 * noch nicht trainierte. Ohne `updated` gilt eine noch nicht trainierte Änderung als frisch (now).
 * Der Soll-Verlauf zählt frühestens ab der ersten bekannten Einheit (G): Konten aus der Migration und neue Konten
 * starten mit `from` 2000-01-03, das sagt nichts über das Alter des Plans.
 * entries älteste zuerst (tipContext). → null | { at: Date, by: 'applied' | 'goal' | 'start' | 'routine' | 'saved' }
 */
export function lastPlanChange({ coach = {}, goalLog = [], list = [], entries = [], plan = [], now = new Date() } = {}) {
	const found = [];
	const applied = parseDay(coach?.plan_applied);
	if (applied) found.push({ at: applied, by: 'applied' });
	const goal = parseDay(lastPlanGoal(goalLog)?.from);
	const first = (entries || []).reduce((a, e) => { const d = serverDate(e.started); return !Number.isNaN(+d) && (!a || d < a) ? d : a; }, null);
	if (goal) found.push(first && first > goal ? { at: first, by: 'start' } : { at: goal, by: 'goal' });
	const own = (list || []).filter(isOwnRoutine);
	const planned = new Set((plan || []).map((e) => routineFor(e, own)?.id).filter(Boolean));
	const recent = (r) => (entries || []).some((e) => e.template === r.id && daysBetween(serverDate(e.started), now) < REVIEW_DAYS);
	for (const r of own) {
		const saved = parsePbDate(r.updated);
		if (Number.isFinite(saved) && saved <= +now) found.push({ at: new Date(saved), by: 'saved' });
		if (!planned.has(r.id) && !recent(r)) continue;
		const fp = routineFingerprint(r);
		const mine = (entries || []).filter((e) => e.template === r.id && e.planTrace?.rv);
		const lastOld = mine.findLastIndex((e) => e.planTrace.rv !== fp);
		if (lastOld < 0) continue;
		const firstNew = mine.slice(lastOld + 1).find((e) => e.planTrace.rv === fp);
		if (firstNew) found.push({ at: serverDate(firstNew.started), by: 'routine' });
		else if (!Number.isFinite(saved)) found.push({ at: now, by: 'routine' });
	}
	return found.reduce((a, x) => (!a || x.at > a.at ? x : a), null);
}

// ---------- Kontext ----------

/**
 * Alles, was die Regeln brauchen, einmal berechnet. entries aus knownEntries (Server + Outbox + eben hochgeladene), list = Routinen,
 * plan = users.notify.plan, goalLog = users.goal_log, phaseKey = phaseAt(cachedPhaseLog(), now), now Pflicht.
 * running: laufende Einheit hat heute begonnen. stepOf(key): kleinster Gewichtsschritt (Vorgabe loadStep).
 */
export function tipContext({ entries = [], catalog = { exercises: [], templates: [] }, coach = {}, profile = {}, plan = [], list = [], now, goalLog = [], phaseKey, running = false, goal, stepOf, progress: prog } = {}) {
	const exercises = catalog.exercises || [];
	const past = shoulderEntries(entries, asksShoulder(coach || {})).filter((e) => serverDate(e.started) <= now).sort((a, b) => serverDate(a.started) - serverDate(b.started));
	const c = isObj(coach) && !coach.cleared ? coach : {};
	const repsBy = {};
	for (const r of list) {
		const rr = fromLegacy(r, phaseKey, exercises);
		for (const b of rr?.blocks || []) if (b?.type === 'sets') for (const it of b.items || []) repsBy[it.exercise] ??= it.reps;
	}
	// Pausen (20. 12. 2026): pausierte Termine zählen nicht zum Soll (`soll_missed` u. a.); ein übergebenes `goal` hat
	// die Pausen schon (`breakGoal` an der Aufrufstelle)
	const goalOfWeek = goal || breakGoal((d) => goalAt(goalLog, d, { templates: catalog.templates || [] }), prog ?? progressField.get());
	return {
		entries: past,
		exercises,
		byKey: Object.fromEntries(exercises.map((e) => [e.key, e])),
		coach: c,
		profile: profile || {},
		pausedToday: pausedDays(prog ?? progressField.get())(now),
		plan: plan || [],
		list,
		now,
		goalLog: goalLog || [],
		phaseKey,
		running,
		goal: goalOfWeek,
		repsOf: (key) => repsBy[key] || '',
		stepOf: stepOf || ((key) => loadStep(key, { def: defaultStepFor(exercises.find((e) => e.key === key)) })),
		kraft: past.filter((e) => e.kind === 'kraft')
	};
}

/** Kontext aus den lokalen Caches (Startseite, Zusammenfassung, Einheit, Auswertung). */
export function readTipContext(now = new Date(), extra = {}) {
	const catalog = cachedCatalog();
	return tipContext({
		entries: knownEntries(cachedStatsData(), catalog),
		catalog,
		coach: coachField.get(),
		profile: readProfile(),
		plan: readNotify(pb.authStore.record?.notify).plan,
		list: routines(catalog.templates),
		now,
		goalLog: goalLogField.get(),
		phaseKey: phaseAt(cachedPhaseLog(), now),
		...extra
	});
}

// ---------- Regeln ----------

const linkOf = (entry) => ({ href: entry.href, label: entry.label });
const lastKraftSets = (ctx) => ctx.kraft.slice(-3).flatMap((e) => (e.sets || []).filter(isWork));

/** Regel: { id, cat, surfaces, cooldownDays, sources, once?, minData(ctx, arg), when(ctx, arg) → null | { title, text, data, arg?, link? } } */
// P56-1 (X6a): [59] „consecutive nights of sleep restriction could reduce the force output of multi-joint, but not
// single-joint movements“ – nur im „Warum?“, nur bei Mehrgelenksübungen (`MULTI_JOINT`, Setzung G).
const upperReps = (reps) => {
	const parts = String(reps ?? '').split(/[–-]/).map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x > 0);
	return parts.length ? parts.at(-1) : 0;
};
export const SLEEP_NOTE = 'Was die App nicht sieht: Kurze Nächte senken die Kraft auch.'; // L-T10
const multiJoint = (ex) => !!ex && MULTI_JOINT.includes(patternOf(ex));
const withSleep = (note, on) => (on ? `${note} ${SLEEP_NOTE}` : note);

export const TIPS = [
	{
		id: 'shoulder_rise', cat: 'sicherheit', surfaces: ['start', 'summary', 'auswertung'], cooldownDays: 7, // (G) Sicherheit öfter
		sources: [49, 45, 46, 'F'],
		// Der Schulterwert 0 zählt als Wert (G): der Regler startet bei 0.
		minData: (ctx) => ctx.entries.length >= 9,
		when(ctx) {
			const rise = shoulderRise(ctx.entries);
			if (!rise) return null;
			const { list, vals, last, med } = rise;
			const tagged = (e) => new Set((e.sets || []).filter((s) => isWork(s) && stressOf(ctx.byKey[s.key]).some((t) => SHOULDER_TAGS.includes(t))).map((s) => s.key));
			const before = new Set(list.slice(0, 8).flatMap((e) => [...tagged(e)]));
			const fresh = [...tagged(list.at(-1))].filter((k) => !before.has(k)).map((k) => ctx.byKey[k]?.name || k);
			return {
				title: `Schulter: zuletzt ${last}`,
				text: `Sonst meist um ${fmt1(med)}. Was war anders? ${fresh.length ? `Neu dabei: ${listNames(fresh)}. ` : ''}Zieht eine Übung, gegen ihre Alternative tauschen statt die Last zu erhöhen (Faustregel). Bei anhaltenden Beschwerden mit dem Behandlungsteam klären.`,
				data: { lines: [`Schulterwert der letzten Einheiten: ${vals.join(', ')}`, `Median der 8 Einheiten davor: ${fmt1(med)}`] }
			};
		}
	},
	{
		id: 'clearance', cat: 'sicherheit', surfaces: ['start'], cooldownDays: 14, sources: [4, 5],
		minData: () => true,
		when: (ctx) => (ctx.coach.medical_clearance === 'ja'
			? {
				title: 'Vor anstrengenden Einheiten ärztlich klären',
				text: 'Das hast du im Trainingsprofil so angegeben.',
				data: { lines: [`Trainingsprofil: „${MED_QUESTION}“ – Ja`] }
			}
			: null)
	},
	{
		id: 'age65', cat: 'sicherheit', surfaces: ['start'], cooldownDays: 30, sources: [6, 52],
		minData: () => true,
		when(ctx) {
			const age = ageOf(ctx.profile, ctx.now);
			return age != null && age >= 65
				? {
					// Die Empfehlung selbst steht im Plan-Check (dort passt sie zum Plan); hier nur der Verweis, keine Dublette (S10)
					title: 'Ab 65: Gleichgewicht dazunehmen',
					text: `Mit ${age} beugen vor allem Gleichgewichtsübungen Stürzen vor. Was die WHO dazu empfiehlt, steht im Plan-Check.`,
					link: { href: '/plan#plan-check', label: 'Plan-Check ansehen' },
					data: { lines: [`Alter laut Körperprofil: ${age}`] }
				}
				: null;
		}
	},
	{
		// L-T32: ohne Quellenzeile „Von der App festgelegt“ – die Notiz sagt es schon (70 % von der App festgelegt)
		id: 'soll_missed', cat: 'plan', surfaces: ['auswertung'], cooldownDays: 14, sources: [35],
		// Die 3 Wochen liegen nach der letzten Planänderung (goal_log, plan_applied) und haben Kraft-Soll > 0.
		// Routinenänderungen ohne neuen goal_log-Eintrag erkennt die Regel nicht (G, bewusst hingenommen).
		minData(ctx) {
			const weeks = completedWeeks(ctx.entries, ctx.now, 3);
			if (weeks.length < 3) return false;
			const changes = [lastPlanGoal(ctx.goalLog)?.from, ctx.coach.plan_applied].map(parseDay).filter(Boolean);
			const change = changes.length ? new Date(Math.max(...changes)) : null;
			return weeks.every((w) => (!change || w > change) && ctx.goal(w)?.kraft > 0);
		},
		when(ctx) {
			const soll = planVolume(ctx.plan, ctx.list, ctx.exercises, { phaseKey: ctx.phaseKey }).total * 3;
			if (!(soll > 0)) return null;
			const to = weekStart(ctx.now);
			const ist = entriesVolume(ctx.entries, ctx.exercises, { from: addDays(to, -21), to }).total;
			if (!(ist < 0.7 * soll)) return null; // 70 % (G)
			// Waren alle Kraft-Einheiten da, fehlen Sätze in den Einheiten selbst; der Tipp sagt das, statt neben „Serie“
			// und „Kraft-Soll erreicht“ von „weniger geschafft“ zu sprechen (Prüfung 14. 12. 2026, V4/G-W4).
			const weeks = completedWeeks(ctx.entries, ctx.now, 3);
			const allThere = weeks.every((w) => ctx.entries.filter((e) => countsFor(e) === 'kraft' && serverDate(e.started) >= w && serverDate(e.started) < addDays(w, 7)).length >= (ctx.goal(w)?.kraft || 0));
			const sets = `${fmtSets(ist)} von ${fmtSets(soll)} geplanten Sätzen`;
			return {
				title: 'Weniger Sätze als geplant', // wie der Kopf der Zielseite; der Text unterscheidet die Lage
				text: allThere
					? `Du warst jede Woche da, hast in 3 Wochen aber ${sets} gemacht. Passt der Plan noch zu deiner Zeit?`
					: `In 3 Wochen ${sets}. Ist die Zeit knapp, kürzt „Kürzer“ beim Start die Routine.`,
				data: { lines: [`Arbeitssätze der letzten 3 abgeschlossenen Wochen: ${fmtSets(ist)}`, `Geplant laut Wochenplan: 3 × ${fmtSets(soll / 3)} = ${fmtSets(soll)}`, 'Zum Erhalten der Kraft reicht Jüngeren meist eine Einheit pro Woche, Ältere brauchen eher zwei.'], note: 'Die Grenze von 70\u00a0% hat die App festgelegt.' },
				// Verzweigung wie auf /plan; die Seite zeigt beim Einstieg über diesen Tipp zuerst die Sätze je Gruppe (S14)
				link: linkOf(planEntry(ctx.list, { from: 'soll' }))
			};
		}
	},
	{
		id: 'plan_review', cat: 'plan', surfaces: ['start'], cooldownDays: 30, sources: ['G'],
		// Auch ohne „Übernehmen“ (U5): ab der letzten erkennbaren Planänderung; dann nur, wenn auch trainiert wird.
		minData(ctx) {
			const change = lastPlanChange(ctx);
			if (!change) return false;
			if (change.by === 'applied') return true;
			return ctx.entries.filter((e) => daysBetween(serverDate(e.started), ctx.now) < REVIEW_DAYS).length >= REVIEW_MIN_ENTRIES;
		},
		when(ctx) {
			const change = lastPlanChange(ctx);
			const days = daysBetween(change.at, ctx.now);
			if (days < REVIEW_DAYS) return null;
			const entry = planEntry(ctx.list);
			// vorsichtig wie im Warum-Sheet: erkannt werden nur Soll-, Routinen- und Speicher-Änderungen (lastPlanChange)
			const since = change.by === 'applied' ? 'Dein Plan läuft seit 8 Wochen.' : 'Seit mindestens 8 Wochen ist keine Planänderung erkennbar.';
			const next = entry.mode === 'update' ? '„Plan aktualisieren“ gleicht deine Routinen mit deinen Einheiten ab.' : 'Ein neuer Vorschlag aus deinem Trainingsprofil kann sich lohnen.';
			const ago = days > 365 ? 'mehr als einem Jahr' : `${days} Tagen`;
			const line = change.by === 'applied' ? `Plan übernommen vor ${days} Tagen`
				: change.by === 'start' ? `Keine Planänderung erkennbar seit der ersten Einheit vor ${ago}`
				: change.by === 'saved' ? `Zuletzt eine Routine gespeichert vor ${ago}`
				: `Letzte erkennbare Planänderung vor ${ago}`;
			return {
				title: 'Plan prüfen',
				text: `${since} ${next}`,
				data: { lines: [line], note: 'Die 8 Wochen sind von der App festgelegt.' },
				link: linkOf(entry)
			};
		}
	},
	{
		id: 'fatigue', cat: 'leistung', surfaces: ['start', 'auswertung'], cooldownDays: 14, sources: [14],
		minData(ctx) {
			const now = ctx.now;
			return avgEffort(ctx.entries, new Date(now - 14 * DAY), now).n >= 2 && avgEffort(ctx.entries, new Date(now - 42 * DAY), new Date(now - 14 * DAY)).n >= 2;
		},
		when(ctx) {
			const now = ctx.now;
			const a = avgEffort(ctx.entries, new Date(now - 14 * DAY), now);
			const b = avgEffort(ctx.entries, new Date(now - 42 * DAY), new Date(now - 14 * DAY));
			if (!(a.avg >= b.avg + 2)) return null; // (G)
			const keys = declines(ctx.entries, { exercises: ctx.exercises, now, repsOf: ctx.repsOf, stepOf: ctx.stepOf });
			if (keys.length < 2) return null; // (G)
			return {
				title: 'Leichtere Woche erwägen?',
				text: `Bei ${keys.length} Übungen ging es zuletzt zurück, und die Einheiten fühlten sich schwerer an (Ø ${fmt1(a.avg)} statt ${fmt1(b.avg)}). Eine Woche mit weniger Sätzen oder Gewicht kann helfen – geplant oder nach Bedarf.`,
				data: {
					lines: [
						`Rückgang bei: ${listNames(keys.map((k) => ctx.byKey[k]?.name || k))}`,
						`Ø Anstrengung letzte 14 Tage: ${fmt1(a.avg)} (${a.n} Einheiten)`,
						`Ø Anstrengung 28 Tage davor: ${fmt1(b.avg)} (${b.n} Einheiten)`
					],
					note: withSleep('Die Schwellen (2 Übungen, 2 Punkte mehr Anstrengung) sind von der App festgelegt.', keys.some((k) => multiJoint(ctx.byKey[k])))
				},
				...(keys.some((k) => multiJoint(ctx.byKey[k])) ? { sources: [59] } : {})
			};
		}
	},
	{
		id: 'stagnation', cat: 'leistung', surfaces: ['einheit', 'auswertung'], cooldownDays: 14, sources: [2, 12],
		minData: (ctx, key) => !!key && exerciseSessions(ctx.entries, key, ctx.now).length >= 4,
		when(ctx, key) {
			const tracking = trackingOf(ctx.byKey[key]);
			if (tracking !== 'weight_reps') return null; // Text spricht von Gewicht
			const r = sinceBest(ctx.entries, key, tracking, ctx.now);
			if (!r.since || r.n < 4 || daysBetween(r.since, ctx.now) < 21) return null;
			// L-T10: Steigerungskriterium wie in Plan aktualisieren (obere Grenze + 1, bei 12–15 also 16); der Text nennt die
			// obere Grenze aus der Routine („mehr als 15“), sonst wirkt die 16 neben 12–15 wie ein Fehler (A8). Die Zeile
			// in der Einheit zeigt nur den ersten Satz (short), das Warum-Sheet den ganzen Text.
			const top = upperReps(ctx.repsOf(key));
			const first = top > 0 ? `Erst in allen Sätzen mehr als ${top}\u00a0Wdh schaffen, dann 2–10\u00a0% mehr Gewicht.` : 'Erst in allen Sätzen über die obere Grenze kommen, dann 2–10\u00a0% mehr Gewicht.';
			const sinceDay = `${r.since.getDate()}.${r.since.getMonth() + 1}.${r.since.getFullYear() !== ctx.now.getFullYear() ? r.since.getFullYear() : ''}`;
			return {
				arg: key,
				title: `Seit ${r.n}\u00a0Einheiten gleich`,
				text: `${first} Die Übung nicht vorschnell wechseln.`,
				short: top > 0 ? `Erst ${top + 1}\u00a0Wdh in allen Sätzen, dann mehr Gewicht.` : 'Erst in allen Sätzen über die obere Grenze, dann mehr Gewicht.',
				data: {
					lines: [`${ctx.byKey[key]?.name || key}: letzter Bestwert am ${sinceDay}`, `Einheiten seitdem ohne neuen Bestwert: ${r.n}`],
					...(multiJoint(ctx.byKey[key]) ? { note: SLEEP_NOTE } : {})
				},
				...(multiJoint(ctx.byKey[key]) ? { sources: [59] } : {})
			};
		}
	},
	{
		id: 'far_from_failure', cat: 'leistung', surfaces: ['start', 'summary'], cooldownDays: 14, sources: [56, 13],
		minData: (ctx) => ['6m_2y', 'gt2y'].includes(ctx.coach.experience) && (ctx.coach.goals || []).some((g) => g.key === 'muskel') && lastKraftSets(ctx).filter((s) => s.rpe > 0).length >= 12,
		when(ctx) {
			const rated = lastKraftSets(ctx).filter((s) => s.rpe > 0);
			const far = rated.filter((s) => s.rpe <= 6).length; // RIR 4+
			if (3 * far < 2 * rated.length) return null;
			const p = Math.round((100 * far) / rated.length);
			return {
				title: 'Mehr Reserve als nötig?',
				text: `${p}\u00a0% deiner Sätze endeten mit 4 oder mehr in Reserve. Für Muskelaufbau eher näher ans Versagen gehen – bis dahin muss es nicht.`,
				data: { lines: [`Letzte 3 Kraft-Einheiten: ${rated.length} Arbeitssätze mit Reserve, davon ${far} mit 4 oder mehr`] }
			};
		}
	},
	{
		id: 'often_failure', cat: 'leistung', surfaces: ['start', 'summary'], cooldownDays: 14, sources: [1, 15],
		minData: (ctx) => lastKraftSets(ctx).length >= 12,
		when(ctx) {
			const work = lastKraftSets(ctx);
			const fail = work.filter((s) => s.failure).length;
			if (2 * fail < work.length) return null;
			const p = Math.round((100 * fail) / work.length);
			return {
				title: 'Oft bis zum Versagen',
				text: `${p}\u00a0% deiner Sätze gingen bis zum Versagen. Das ist nicht nötig, der Vorteil von Versagen ist sehr klein. Mit etwas Reserve aufhören reicht.`,
				data: { lines: [`Letzte 3 Kraft-Einheiten: ${work.length} Arbeitssätze, davon ${fail} bis zum Versagen`] }
			};
		}
	},
	{
		id: 'rir_practice', cat: 'leistung', surfaces: ['summary'], cooldownDays: 30, sources: [13],
		minData: (ctx) => ['none', 'lt6m'].includes(ctx.coach.experience) && ctx.kraft.length >= 1,
		when(ctx) {
			// Reserve gibt es nicht bei Zeit-Sätzen
			const work = lastKraftSets(ctx).filter((s) => !(n0(s.seconds) > 0 && !n0(s.reps)));
			if (!work.length) return null;
			const rated = work.filter((s) => s.rpe > 0).length;
			if (!(rated < 0.3 * work.length)) return null; // 30 % (G)
			return {
				title: 'Reserve notieren',
				text: 'Notiere nach dem Satz, wie viele Wdh noch gegangen wären. Am Anfang schätzt man das ungenau – Gewicht und Steigerung richten sich vorerst nach den Wdh.',
				data: { lines: [`Letzte 3 Kraft-Einheiten: ${rated} von ${work.length} Arbeitssätzen mit Reserve`] }
			};
		}
	},
	{
		// Cardio-Werte (9. 12. 2026): ohne Watt, Stufe, Tempo oder Distanz bleibt die Ausdauer-Auswertung leer. Schwellen (G).
		id: 'cardio_values', cat: 'leistung', surfaces: ['start', 'auswertung'], cooldownDays: 30, sources: ['G'],
		minData: (ctx) => cardioParts(ctx.entries).length >= 3,
		when(ctx) {
			const devices = devicesWithoutValues(cardioParts(ctx.entries), { now: ctx.now });
			if (!devices.length) return null;
			const names = devices.map((d) => activityLabel(d));
			return {
				title: 'Werte am Gerät eintragen',
				text: `Trag bei ${names.join(' und ')} Werte wie ${detailsHint(devices[0])} ein. Dann siehst du im Verlauf unter „Ausdauer“ deinen Fortschritt und deine Bestwerte, und zügige Minuten zählen doppelt.`,
				// L-S05: während einer laufenden Einheit führt der Tipp in die Einheit (dort trägt man die Werte ein)
				link: ctx.running ? { href: '/einheit', label: 'Zur Einheit' } : { href: '/verlauf?tab=ausdauer', label: 'Ausdauer ansehen' },
				data: { lines: [`${names.join(', ')}: in den letzten 4 Wochen mindestens 3 Ausdauer-Teile ohne Werte`, 'Die Werte sind freiwillig; die App schlägt beim nächsten Mal die vom letzten Mal vor.'] }
			};
		}
	},
	{
		id: 'sitting', cat: 'alltag', surfaces: ['start'], cooldownDays: 14, sources: [6, 3],
		minData: (ctx) => ctx.coach.work === 'sitzend',
		when(ctx) {
			const today = dayKey(ctx.now);
			// in einer Pause (krank, Urlaub) schweigt der Tipp
			if (ctx.running || ctx.pausedToday || ctx.entries.some((e) => dayKey(serverDate(e.started)) === today) || planOn(ctx.plan, ctx.now).length) return null;
			return {
				title: 'Sitzen unterbrechen',
				text: 'Du arbeitest im Sitzen und hast heute keine Einheit. Steh zwischendurch auf und geh ein paar Schritte.',
				data: { lines: ['Arbeit laut Trainingsprofil: sitzend', 'Heute keine Einheit und kein Trainingstag im Wochenplan'] }
			};
		}
	}
];

// Genannt werden die Werte, an denen zügige Minuten erkannt werden (brisk.js), sonst die zwei Hauptwerte der Karte
const detailsHint = (device) => (BRISK_MEASURE[device] || mainFields(device)).map((f) => detailLabel(f, device)).join(' oder ');

/** Kategorien mit mindestens einer Regel (Einstellungen → Tipps zeigt nur diese). */
export const ACTIVE_TIP_CATS = TIP_CATS.filter((c) => TIPS.some((t) => t.cat === c.key));

const ORDERED = TIPS.map((t, i) => ({ t, i })).sort((a, b) => CAT_KEYS.indexOf(a.t.cat) - CAT_KEYS.indexOf(b.t.cat) || a.i - b.i).map((x) => x.t);
const TIP = Object.fromEntries(TIPS.map((t) => [t.id, t]));

/** Zustand eines Schlüssels erlaubt die Anzeige (Cooldown, Bestätigung, ausgeblendet). */
export function seenAllows(entry, tip, now) {
	if (!entry) return true;
	if (entry.state === 'never') return false;
	if (entry.state === 'ok') return !entry.until || now >= new Date(entry.until);
	const first = entry.first ? new Date(entry.first) : null;
	if (!first || Number.isNaN(first.getTime())) return true;
	const days = daysBetween(first, now);
	if (days === 0) return true; // bleibt den Tag über stehen
	if (tip?.once) return false;
	return days >= (tip?.cooldownDays ?? COOLDOWN_DAYS);
}

/** Ein schon gewählter Tipp darf (noch) stehen: Schalter, Kategorie, Zustand – ohne die Bedingung neu zu prüfen. */
export function stillShown(tip, state, now = new Date()) {
	return !!tip && catOn(state, tip.cat) && seenAllows(state?.seen?.[tip.key], TIP[tip.id], now);
}

/**
 * Sichtbare Tipps einer Fläche, nach Priorität (Kategorie, dann Reihenfolge in TIPS), höchstens `limit`.
 * arg = z. B. Übungs-Key; only = nur diese Tipp-IDs (Abschnitte der Auswertung).
 */
export function pickTips(ctx, surface, { state = tipsState.get(), now = ctx?.now || new Date(), limit = 1, arg, only } = {}) {
	// Gesperrt: Gesehen/Ausgeblendet ist unbekannt, also keine Tipps (sonst kämen bestätigte wieder).
	if (!tipsOn(state) || tipsState.locked()) return [];
	const out = [];
	for (const tip of ORDERED) {
		if (out.length >= limit) break;
		if (!tip.surfaces.includes(surface) || (only && !only.includes(tip.id)) || !catOn(state, tip.cat)) continue;
		if (!tip.minData(ctx, arg)) continue;
		const r = tip.when(ctx, arg);
		if (!r) continue;
		const a = r.arg ?? arg;
		const key = a != null && a !== '' ? `${tip.id}:${a}` : tip.id;
		if (!seenAllows(state.seen?.[key], tip, now)) continue;
		out.push({ id: tip.id, key, cat: tip.cat, title: r.title, text: r.text, ...(r.short ? { short: r.short } : {}), data: r.data || {}, sources: [...new Set([...tip.sources, ...(r.sources || [])])], link: r.link || null, tip: true });
	}
	return out;
}
