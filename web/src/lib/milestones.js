// Meilensteine (Erfolge EF-2 = Paket 3 P3-5, Konzept docs/konzepte/erfolge.md C1 und auswertung-p3.md 3.7): rein bis
// auf die Importe. 25 Meilensteine in 5 Reihen, belohnt wird Dranbleiben nach Plan, nie Belastung (keine Meilensteine
// für Gewicht, Volumen, Versagen, Anstrengung, Tagesserien, Körperdaten; P3-A13, G). Die Bedingung wird immer neu aus
// Server-Daten + Outbox gerechnet (P3-A14: nach dem Löschen einer Einheit kann ein Meilenstein wieder offen sein);
// `users.progress.celebrated` merkt nur, welche Feier schon gezeigt wurde. Sonstige Aktivitäten zählen nicht (P3-A19).
// Nie in Mitteilungen, CSV, Health oder Push (Tests).

import { serverDate } from './dates.js';
import { weekSummary, streakSpan, weekMet, countsFor } from './stats.js';
import { findRecords } from './records.js';
import { isWork } from './sets.js';
import { dayKey } from './phase.js';
import { CELEBRATED_MAX } from './progressField.js';
import { briskExtra } from './brisk.js';

/** Reihen und Schwellen (G, P3 3.7); die Serie wie zuvor der Tipp `streak` (4/8/12/26/52). */
export const MILESTONES = [
	{ series: 'serie', label: 'Serie', steps: [4, 8, 12, 26, 52] },
	{ series: 'soll', label: 'Wochen mit erfülltem Soll', steps: [10, 25, 50, 100] },
	{ series: 'einheiten', label: 'Einheiten', steps: [10, 25, 50, 100, 200, 300, 500] },
	{ series: 'bestwerte', label: 'Bestwerte', steps: [10, 25, 50, 100] },
	{ series: 'zone2', label: 'Ausdauer', steps: [500, 1000, 2500, 5000, 10000] }
];
export const MILESTONE_IDS = MILESTONES.flatMap((r) => r.steps.map((n) => `${r.series}-${n}`));

/** Begründung fürs „Warum?“ (P3 3.7, A18; Klammerzitate über CiteText): wie zuvor der Tipp `streak`. */
export const MILESTONE_WHY = 'Sichtbarer Fortschritt und Rückmeldung helfen beim Dranbleiben [55][84]. Untersucht an chronisch Kranken und Älteren; dass es für dich genauso gilt, ist eine Annahme. Die Stufen sind von der App festgelegt.';

const parse = (v) => serverDate(v);
const fmt = (n) => Number(n).toLocaleString('de-AT', { maximumFractionDigits: 0 });
const weeks = (n) => `${fmt(n)}\u00a0${n === 1 ? 'Woche' : 'Wochen'}`;

/** Kurzname auf dem Abzeichen: „12 Wochen“, „50 Einheiten“, „10 Bestwerte“, „1 000 min“. */
export function milestoneTitle(m) {
	const n = m.threshold;
	if (m.series === 'serie' || m.series === 'soll') return weeks(n);
	if (m.series === 'einheiten') return `${fmt(n)}\u00a0Einheiten`;
	if (m.series === 'bestwerte') return `${fmt(n)}\u00a0Bestwerte`;
	return `${fmt(n)}\u00a0min`;
}

/** Ganzer Name ohne Raster: „12 Wochen in Folge“, „25 Wochen mit erfülltem Soll“, „1 000 min Ausdauer“. */
export function milestoneName(m) {
	if (m.series === 'serie') return `${weeks(m.threshold)} in Folge`;
	if (m.series === 'soll') return `${weeks(m.threshold)} mit erfülltem Soll`;
	if (m.series === 'zone2') return `${fmt(m.threshold)}\u00a0min Ausdauer`;
	return milestoneTitle(m);
}

/** Rest bis zum Meilenstein als Zahl. */
export const remaining = (m) => Math.max(0, Math.ceil(m.threshold - m.value));

/** Rest als Text: „noch 3 Wochen“, „noch 14“, „noch 120 min“ (Zahl mit geschütztem Tausender-Leerzeichen). */
export function restText(m) {
	const r = remaining(m);
	if (m.series === 'serie' || m.series === 'soll') return `noch\u00a0${weeks(r)}`;
	if (m.series === 'zone2') return `noch\u00a0${fmt(r)}\u00a0min`;
	return `noch\u00a0${fmt(r)}`;
}

const zone2Of = (e) => (e.cardio || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0); // Ausdauer: alle Cardio-Teile

/**
 * Bestwerte je Einheit, chronologisch gegen alle früheren nachgerechnet (`findRecords` je Übung, ohne „Zum ersten
 * Mal“, nur Arbeitssätze). → [{ entry, count, keys }] in zeitlicher Reihenfolge (`keys` = Übungen mit Bestwert, für
 * „Dein Jahr“). Je Übung nur ihr eigener Verlauf: gleiche
 * Ergebnisse wie mit dem ganzen Verlauf, aber ohne quadratische Laufzeit.
 */
export function recordTimeline(entries, tracking) {
	const list = [...(entries || [])].filter((e) => !Number.isNaN(parse(e.started).getTime())).sort((a, b) => parse(a.started) - parse(b.started));
	const hist = new Map();
	return list.map((entry) => {
		const work = (entry.sets || []).filter(isWork);
		const byKey = new Map();
		for (const s of work) {
			if (!byKey.has(s.key)) byKey.set(s.key, []);
			byKey.get(s.key).push(s);
		}
		let count = 0;
		const keys = [];
		for (const [key, sets] of byKey) {
			const n = findRecords(sets, hist.get(key) || [], tracking).filter((r) => r.type !== 'first').length;
			count += n;
			if (n) keys.push(key);
		}
		for (const [key, sets] of byKey) hist.set(key, [...(hist.get(key) || []), ...sets]);
		return { entry, count, keys };
	});
}

/**
 * Bestwerte ab `from` (Date; ohne: alle), gegen den ganzen früheren Verlauf gerechnet. Eine Zählung für die
 * Meilensteine und die Kopfzeile S22 in „Plan aktualisieren“ (P3 B12: dieselbe Zahl).
 */
export function countRecords(entries, tracking, { from } = {}) {
	return recordTimeline(entries, tracking).reduce((a, { entry, count }) => a + (!from || parse(entry.started) >= from ? count : 0), 0);
}

/**
 * Wochen seit der ersten Einheit mit dem Tag, an dem das Kraft-Soll (`kraftAt`) bzw. das ganze Soll (`metAt`,
 * `weekMet`) erreicht wurde: der Tag der Einheit, mit der es reichte (nicht der Wochenschluss).
 */
function weekRows(entries, { goal, now, activities = [] }) {
	const all = weekSummary(entries, { goal, now, weeks: Math.max(2, streakSpan(entries, now)), activities });
	const events = [
		// Soll-Erfüllung mit gezählten Minuten (zügig doppelt) wie `weekSummary`; die Reihe „min Ausdauer“ bleibt echt
		...entries.map((e) => ({ started: e.started, kraft: e.kind === 'kraft', minutes: zone2Of(e) + (e.cardio || []).reduce((a, c) => a + briskExtra(c), 0) })),
		...activities.filter((a) => a.counts).map((a) => ({ started: a.started, kraft: false, minutes: (Number(a.duration) || 0) * (a.brisk ? 2 : 1) }))
	].sort((a, b) => parse(a.started) - parse(b.started));
	let i = 0;
	return all.map((w, idx) => {
		const end = new Date(w.start);
		end.setDate(end.getDate() + 7);
		while (i < events.length && parse(events[i].started) < w.start) i++;
		let kraft = 0;
		let zone2 = 0;
		let kraftAt = null;
		let metAt = null;
		for (let j = i; j < events.length && parse(events[j].started) < end; j++) {
			const e = events[j];
			if (e.kraft) kraft++;
			zone2 += e.minutes;
			const day = dayKey(parse(e.started));
			if (!kraftAt && w.kraftSoll > 0 && kraft >= w.kraftSoll) kraftAt = day;
			if (!metAt && weekMet({ ...w, kraft, zone2 })) metAt = day;
		}
		return { week: w, kraftAt, metAt, last: idx === all.length - 1 };
	});
}

/**
 * Stand aller 25 Meilensteine (rein). entries: aus `buildEntries` (Server + Outbox), künftige zählen nicht;
 * goal: Wochen-Soll wie `weekSummary` (Funktion Montag → { kraft, zone2 } oder Objekt); paused: Woche → pausiert
 * (`pausedOf`); tracking: Übungs-Key → Erfassungsart; progress: Kontofeld (für `celebrated`); activities: aus
 * `buildActivities` – zählende sonstige Aktivitäten gehen in die Ausdauer-Minuten und ins Soll (ein Topf).
 * Serie wie `weekStreak` mit Pausen, aber über die ganze Zeit: erreicht, sobald sie einmal so lang war; `value` ist die
 * laufende Serie (für „noch n“). → [{ id, series, threshold, value, reached, reachedAt ('YYYY-MM-DD' | null), celebrated }]
 */
export function milestoneState(entries, opts = {}) {
	const { now = new Date(), progress } = opts;
	const all = [...(entries || [])]
		.filter((e) => { const d = parse(e.started); return !Number.isNaN(d.getTime()) && d <= now; })
		.sort((a, b) => parse(a.started) - parse(b.started));
	// Eine leer gestartete Einheit (`countsFor`) zählt nirgends, seit 19. 12. 2026 auch nicht für Meilensteine
	const list = all.filter((e) => countsFor(e));
	// fehlt `celebrated` (erster Start, noch nicht still eingetragen), gilt alles als gefeiert: nie „Neu“ für Bestand
	const celebrated = progress?.celebrated && typeof progress.celebrated === 'object' ? progress.celebrated : null;
	const state = rawState(list, opts, celebrated);
	if (list.length === all.length || !celebrated) return state;
	// Schon gefeierte Meilensteine, die nur mit leeren Einheiten erreicht waren (Zählung vor dem 19. 12. 2026), bleiben
	// erreicht: Die neue Regel nimmt nichts zurück und feiert nichts doppelt. Gelöschte Einheiten öffnen sie wie bisher.
	const before = rawState(all, opts, celebrated);
	return state.map((m, i) => (!m.reached && before[i].reached && celebrated[m.id] ? { ...m, reached: true, reachedAt: before[i].reachedAt } : m));
}

function rawState(list, { goal, now = new Date(), paused, tracking, activities } = {}, celebrated) {
	const at = { serie: {}, soll: {}, einheiten: {}, bestwerte: {}, zone2: {} };
	const value = { serie: 0, soll: 0, einheiten: list.length, bestwerte: 0, zone2: 0 };
	const stepsOf = (s) => MILESTONES.find((r) => r.series === s).steps;
	const reach = (s, v, day) => { for (const n of stepsOf(s)) if (v >= n && !at[s][n]) at[s][n] = day; };

	list.forEach((e, i) => reach('einheiten', i + 1, dayKey(parse(e.started))));
	const acts = (activities || []).filter((a) => { const d = parse(a.started); return !Number.isNaN(d.getTime()) && d <= now; });
	const minutes = [
		...list.map((e) => ({ started: e.started, minutes: zone2Of(e) })),
		...acts.filter((a) => a.counts).map((a) => ({ started: a.started, minutes: Number(a.duration) || 0 }))
	].sort((a, b) => parse(a.started) - parse(b.started));
	for (const m of minutes) {
		value.zone2 += m.minutes;
		reach('zone2', value.zone2, dayKey(parse(m.started)));
	}
	for (const { entry, count } of recordTimeline(list, tracking)) {
		value.bestwerte += count;
		if (count) reach('bestwerte', value.bestwerte, dayKey(parse(entry.started)));
	}
	if (list.length) {
		let run = 0;
		for (const { week: w, kraftAt, metAt, last } of weekRows(list, { goal, now, activities: acts })) {
			if (metAt) reach('soll', ++value.soll, metAt);
			if (!(w.kraftSoll > 0)) continue;
			if (kraftAt) reach('serie', ++run, kraftAt);
			else if (!paused?.(w) && !last) run = 0; // pausierte und die laufende Woche unterbrechen nicht
		}
		value.serie = run;
	}
	return MILESTONES.flatMap((r) => r.steps.map((n) => {
		const id = `${r.series}-${n}`;
		const reachedAt = at[r.series][n] || null;
		return { id, series: r.series, threshold: n, value: value[r.series], reached: !!reachedAt, reachedAt, celebrated: celebrated ? !!celebrated[id] : true };
	}));
}

/**
 * Durch die neue Einheit erreicht und noch nicht gefeiert (rein): in `after` erreicht, in `before` nicht, nicht in
 * `celebrated`. → Meilensteine aus `after`, in der Reihenfolge von MILESTONES.
 */
export function newlyReached(before, after, celebrated = {}) {
	const was = new Set((before || []).filter((m) => m.reached).map((m) => m.id));
	return (after || []).filter((m) => m.reached && !was.has(m.id) && !celebrated?.[m.id]);
}

/** Erreicht, aber nie gefeiert (z. B. nachgetragen, gedämpft oder auf dem Weg zum ersten Abgleich): Raster „Neu“. */
export const freshOf = (state) => (state || []).filter((m) => m.reached && !m.celebrated);

/**
 * Raster (P3 3.7, C1): je Reihe die erreichten und das nächste offene (kein Raster voller Schlösser, Einfach-Leitlinie 6).
 * Reihen ohne Erreichtes zeigen nur das erste Ziel. → [{ series, label, items }]
 */
export function milestoneGrid(state) {
	return MILESTONES.map((r) => {
		const row = (state || []).filter((m) => m.series === r.series);
		const next = row.find((m) => !m.reached);
		return { series: r.series, label: r.label, items: [...row.filter((m) => m.reached), ...(next ? [next] : [])] };
	});
}

/**
 * Zeile in Auswertung → Woche: Anzahl erreicht, neue (ungefeierte) und das nächste Ziel mit dem kleinsten Rest
 * im Verhältnis zur Schwelle (G). Ohne Erreichtes null (Zeile erst ab dem ersten Meilenstein, Einfach-Leitlinie 6).
 */
export function milestoneSummary(state) {
	const reached = (state || []).filter((m) => m.reached);
	if (!reached.length) return null;
	const next = MILESTONES.map((r) => state.find((m) => m.series === r.series && !m.reached)).filter(Boolean)
		.sort((a, b) => remaining(a) / a.threshold - remaining(b) / b.threshold)[0] || null;
	return { reached: reached.length, fresh: freshOf(state), next };
}

/** Tag der Auslieferung von „zügig zählt doppelt“; davor erreichte Soll-Meilensteine gelten als gesehen. */
export const BRISK_SINCE = '2026-12-16';

/**
 * Erster Start (P3-A22) und Übernahme gezeigter Serien-Tipps (P3-A12), rein: Fehlt `celebrated`, gelten alle schon
 * erreichten Meilensteine still als gefeiert (mit ihrem Datum) – kein „Neu“ für Bestandsdaten. Jeder Schlüssel
 * `streak:<n>` in `users.tips.seen` → `serie-<n>` (Datum des ersten Zeigens); die `seen`-Einträge bleiben für alte
 * Clients. Ist `tips` gesperrt (`seen` null), wartet nur die Übernahme. → neuer Stand oder null (nichts zu tun).
 */
export function syncCelebrated(prog, state, { seen = null, today = new Date() } = {}) {
	const has = prog && typeof prog.celebrated === 'object' && prog.celebrated !== null && !Array.isArray(prog.celebrated);
	const cur = has ? prog.celebrated : {};
	const next = { ...cur };
	if (!has) for (const m of state || []) if (m.reached && !next[m.id]) next[m.id] = m.reachedAt;
	// Seit „zügig zählt doppelt“ (15. 12. 2026, rückwirkend) können alte Wochen das Soll nachträglich erfüllen: still
	// eintragen, kein „Neu“ für Altes (Konzept ausdauer-anstrengend, E4)
	for (const m of state || []) if (m.series === 'soll' && m.reached && !next[m.id] && m.reachedAt < BRISK_SINCE) next[m.id] = m.reachedAt;
	for (const [k, e] of Object.entries(seen || {})) {
		const n = /^streak:(\d+)$/.exec(k)?.[1];
		const id = `serie-${n}`;
		if (!n || !MILESTONE_IDS.includes(id) || next[id]) continue;
		const first = new Date(e?.first);
		next[id] = dayKey(Number.isNaN(first.getTime()) ? today : first);
	}
	if (has && Object.keys(next).length === Object.keys(cur).length) return null;
	return { ...(prog || {}), celebrated: next };
}

/** Feier gezeigt (rein): Meilensteine mit dem heutigen Tag als gefeiert eintragen; null, wenn schon alle drin sind. */
export function markCelebrated(prog, ids, today = new Date()) {
	const cur = prog?.celebrated && typeof prog.celebrated === 'object' ? prog.celebrated : {};
	const add = (ids || []).filter((id) => !cur[id]);
	if (!add.length) return null;
	const day = dayKey(today);
	return { ...(prog || {}), celebrated: { ...cur, ...Object.fromEntries(add.map((id) => [id, day])) } };
}

export { CELEBRATED_MAX };

/**
 * Beim Speichern einer Einheit (rein): `before`/`after` = `milestoneState` ohne bzw. mit der neuen Einheit. Fehlt
 * `celebrated` noch, feiert und schreibt es nichts: Der erste Start (P3-A22) gehört allein der Auswertung mit frischem
 * Serverstand, denn `before` kommt hier aus dem Auswertungs-Cache, der veraltet sein kann – ein Gerät mit altem Stand
 * hielte sonst Meilensteine aus inzwischen anderswo gespeicherten Einheiten dauerhaft für „Neu“. Sonst übernimmt
 * `progress` (neuer Stand fürs Konto, sonst null) nur gezeigte Serien-Tipps; `fresh` = durch diese Einheit erreicht und
 * noch nicht gefeiert, in MILESTONES-Reihenfolge.
 */
export function summaryCelebration({ before, after, prog, seen = null, today = new Date() }) {
	const has = prog && typeof prog.celebrated === 'object' && prog.celebrated !== null && !Array.isArray(prog.celebrated);
	if (!has) return { progress: null, fresh: [] };
	const seeded = syncCelebrated(prog, before, { seen, today });
	const fresh = newlyReached(before, after, (seeded || prog || {}).celebrated);
	return { progress: seeded, fresh };
}

/** Zeile der Feier: „Neuer Meilenstein: 10 Einheiten“; weitere als „+ 1 weiterer: 4 Wochen in Folge“. */
export function celebrationText(list) {
	if (!list?.length) return null;
	const [first, ...rest] = list;
	return {
		title: `Neuer Meilenstein: ${first.name}`,
		more: rest.length ? `+ ${rest.length} ${rest.length === 1 ? 'weiterer' : 'weitere'}: ${rest.map((m) => m.name).join(' · ')}` : ''
	};
}
