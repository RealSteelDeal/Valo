import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entriesOn, dayKind, weekDays, weekSlots, todayPlan, doneParts, entryHref, activitiesOn, outsideText, weekLine, plannedLine, nextPlanned, shortName, lateToday, countsFor, headLine, slotText, moveChoices, skipText, stripState, weekSentence } from '../../src/lib/today.js';
import { buildEntries, weekSummary } from '../../src/lib/stats.js';
import { recentUploads } from '../../src/lib/outbox.js';

// Donnerstag, 3. 12. 2026, 18 Uhr in Wien (Tests laufen in Europe/Vienna, helpers/tz.js)
const NOW = new Date(2026, 11, 3, 18, 0);
const gk = { id: 'r_gk', key: 'gk.u.u1', name: 'Ganzkörper A', kind: 'kraft' };
const gkB = { id: 'r_gkb', key: 'gkb.u.u1', name: 'Ganzkörper B', kind: 'kraft' };
const aus = { id: 'r_aus', key: 'mi.u.u1', name: 'Ausdauer', kind: 'ausdauer' };
const list = [gk, gkB, aus];
const plan = [{ day: 4, time: '16:00', kind: 'kraft', routine: 'r_gk', optional: false }];
const entry = (started, extra = {}) => ({ id: `s_${started}`, started, kind: 'kraft', template: '', name: 'Ganzkörper A', duration: 62, setsPlanned: 21, pending: false, sets: [], cardio: [], ...extra });

test('heute erledigt: Einheit der geplanten Routine am selben Kalendertag', () => {
	const e = entry(new Date(2026, 11, 3, 16, 5).toISOString(), { template: 'r_gk' });
	const t = todayPlan({ entries: [e], plan, list, now: NOW });
	assert.equal(t.next, null);
	assert.equal(t.done.length, 1);
	assert.equal(t.done[0].done, e);
	assert.equal(t.done[0].routine, gk);
});

test('Termin-Modell (L-S02): gestern ohne Termin trainiert = heute vorgezogen erledigt, nicht „heute erledigt“', () => {
	const e = entry(new Date(2026, 11, 2, 16, 5).toISOString(), { template: 'r_gk' });
	const t = todayPlan({ entries: [e], plan, list, now: NOW });
	assert.equal(t.done.length, 0);
	assert.equal(t.next, null);
	assert.equal(t.early[0].done, e);
	assert.equal(t.early[0].doneOn, 2, 'Mittwoch');
	// mit eigenem Termin am Vortag erledigt sie den, heute bleibt offen
	const both = [{ day: 3, time: '16:00', kind: 'kraft', routine: 'r_gk' }, ...plan];
	assert.equal(todayPlan({ entries: [e], plan: both, list, now: NOW }).next.routine, gk);
});

test('Termin-Modell: die Einheit von heute belegt den Termin von heute, auch wenn gestern eine vorziehen könnte', () => {
	const yesterday = entry(new Date(2026, 11, 2, 16, 5).toISOString(), { template: 'r_gk' });
	const today = entry(new Date(2026, 11, 3, 16, 5).toISOString(), { template: 'r_gk' });
	const t = todayPlan({ entries: [yesterday, today], plan, list, now: NOW });
	assert.equal(t.done.length, 1);
	assert.equal(t.done[0].done, today);
	assert.equal(t.early.length, 0);
});

test('Termin-Modell: nachgeholt vor vorgezogen; leere Einheit erledigt nichts; Bonus nur am Tag selbst', () => {
	const mo = { day: 1, time: '16:00', kind: 'kraft', routine: 'r_gk', optional: false };
	const fr = { day: 5, time: '16:00', kind: 'kraft', routine: 'r_gkb', optional: false };
	const sa = { day: 6, time: '10:00', kind: 'ausdauer', routine: 'r_aus', optional: true };
	const p = [mo, fr, sa];
	// Montag ausgefallen, Mittwoch trainiert: holt Montag nach, Freitag bleibt offen
	const wed = entry(new Date(2026, 11, 2, 17).toISOString());
	const d = weekSlots({ entries: [wed], plan: p, list, now: NOW });
	assert.equal(d[0].slots[0].done, wed);
	assert.equal(d[4].slots[0].done, null);
	// zwei Einheiten: die zweite zieht den Freitag vor
	const thu = entry(new Date(2026, 11, 3, 9).toISOString());
	const d2 = weekSlots({ entries: [wed, thu], plan: p, list, now: NOW });
	assert.equal(d2[4].slots[0].done, thu);
	assert.equal(d2[4].slots[0].doneOn, 3);
	// Ausdauer-Einheit zieht den Bonus-Samstag nicht vor
	const aus2 = entry(new Date(2026, 11, 3, 8).toISOString(), { kind: 'ausdauer', cardio: [{ minutes: 30 }] });
	assert.equal(weekSlots({ entries: [aus2], plan: p, list, now: NOW })[5].slots[0].done, null);
	// versehentlich gestartet: unter 10 min, kein Satz, keine Ausdauer → zählt nicht, auch nicht im Kalender
	const empty = entry(new Date(2026, 11, 3, 9).toISOString(), { duration: 3 });
	assert.equal(countsFor(empty), null);
	assert.equal(countsFor({ ...empty, sets: [{ type: '' }] }), 'kraft');
	assert.equal(countsFor({ ...empty, kind: 'ausdauer', cardio: [{ minutes: 10 }] }), 'ausdauer');
	assert.equal(countsFor({ ...empty, duration: undefined }), 'kraft', 'ohne Dauer (Altdaten) nach Art');
	assert.equal(countsFor({ ...empty, duration: 0 }), 'kraft', '0 = Dauer unbekannt (Outbox ohne Ende)');
	assert.equal(weekDays({ entries: [empty], plan, list, now: NOW })[3].kind, '');
	assert.equal(todayPlan({ entries: [empty], plan, list, now: NOW }).next.routine, gk);
});

test('Kalender zeigt den Haken am Trainingstag und am Termin-Tag „early“ (L-S02 Punkt 3)', () => {
	const fr = [{ day: 5, time: '16:00', kind: 'kraft', routine: 'r_gk', optional: false }];
	const thu = entry(new Date(2026, 11, 3, 9).toISOString());
	const days = weekDays({ entries: [thu], plan: fr, list, now: NOW });
	assert.equal(days[3].kind, 'kraft');
	assert.equal(days[4].kind, '');
	assert.equal(days[4].early, 'Do');
	assert.equal(days[4].planned, 'kraft');
});

test('andere Routine gleicher Art erledigt den Tag, andere Art nicht', () => {
	const b = entry(new Date(2026, 11, 3, 9).toISOString(), { template: 'r_gkb', name: 'Ganzkörper B' });
	assert.equal(todayPlan({ entries: [b], plan, list, now: NOW }).done[0].done, b);
	const a = entry(new Date(2026, 11, 3, 9).toISOString(), { template: 'r_aus', kind: 'ausdauer', name: 'Ausdauer' });
	const t = todayPlan({ entries: [a], plan, list, now: NOW });
	assert.equal(t.done.length, 0);
	assert.equal(t.next.routine, gk);
});

test('nur in der Outbox (wartend, offline): zählt wie eine Server-Einheit, Link auf den wartenden Eintrag', () => {
	const outbox = [{ client_id: '20261203160500-ab12', tplId: 'r_gk', tplKey: 'gk.u.u1', session: { started: new Date(2026, 11, 3, 16, 5).toISOString(), kind: 'kraft', title: 'Ganzkörper A', duration_min: 58, sets_planned: 21, phase: '' }, sets: [{ key: 'bp', set_no: 1, kg: 40, reps: 12 }, { key: 'bp', set_no: 2, kg: 20, reps: 10, type: 'warmup' }], cardio: [{ phase: 'ausdauer', role: 'main', minutes: 20 }] }];
	const entries = buildEntries({ sessions: [], sets: [], cardio: [] }, outbox, { exercises: [], templates: list });
	const t = todayPlan({ entries, plan, list, now: NOW });
	assert.equal(t.next, null);
	const e = t.done[0].done;
	assert.equal(e.pending, true);
	assert.equal(entryHref(e), '/einheiten/bearbeiten?pending=20261203160500-ab12');
	// Aufwärmsätze zählen nicht zu den Sätzen
	assert.equal(doneParts(e).join(' · '), '58\u00a0min · Sätze 1/21 · Ausdauer\u00a020\u00a0min');
});

test('laufende Einheit ist nicht gespeichert und erledigt nichts', () => {
	// live.s steht nie in den Einträgen: ohne gespeicherte Einheit bleibt der Tag offen
	const t = todayPlan({ entries: [], plan, list, now: NOW });
	assert.equal(t.done.length, 0);
	assert.equal(t.next.entry, plan[0]);
});

test('Zeitzone Europe/Vienna: 23:30 UTC am Vortag ist heute 0:30 Uhr', () => {
	const e = entry('2026-12-02T23:30:00.000Z', { template: 'r_gk' });
	assert.equal(todayPlan({ entries: [e], plan, list, now: NOW }).done.length, 1);
	// PocketBase-Format mit Leerzeichen
	const pb = entry('2026-12-02 23:30:00.000Z', { template: 'r_gk' });
	assert.equal(todayPlan({ entries: [pb], plan, list, now: NOW }).done.length, 1);
	// 22:59 UTC = 23:59 Uhr am Vortag
	const late = entry('2026-12-02T22:59:00.000Z', { template: 'r_gk' });
	assert.equal(todayPlan({ entries: [late], plan, list, now: NOW }).done.length, 0);
});

test('Mitternacht: gilt für den Kalendertag des Starts, nach Mitternacht ist der neue Tag wieder offen', () => {
	const before = entry(new Date(2026, 11, 2, 23, 59, 59).toISOString(), { template: 'r_gk' });
	const after = entry(new Date(2026, 11, 3, 0, 0, 0).toISOString(), { template: 'r_gk' });
	assert.equal(todayPlan({ entries: [before], plan, list, now: new Date(2026, 11, 3, 0, 1) }).done.length, 0);
	assert.equal(todayPlan({ entries: [after], plan, list, now: new Date(2026, 11, 3, 0, 1) }).done.length, 1);
	// Am Mittwoch um 23:59 gestartet und über Mitternacht trainiert: erledigt den Mittwoch, nicht den Donnerstag
	const wed = [{ day: 3, time: '20:00', kind: 'kraft', routine: 'r_gk' }];
	assert.equal(todayPlan({ entries: [before], plan: wed, list, now: new Date(2026, 11, 2, 23, 59, 59) }).done.length, 1);
});

test('mehrere Einträge an einem Tag: je Einheit ein Eintrag, Routine vor Art, Bonus wie Soll', () => {
	const two = [
		{ day: 4, time: '18:00', kind: 'ausdauer', routine: 'r_aus', optional: true },
		{ day: 4, time: '07:00', kind: 'kraft', routine: 'r_gk', optional: false }
	];
	const k = entry(new Date(2026, 11, 3, 7, 10).toISOString(), { template: 'r_gk' });
	let t = todayPlan({ entries: [k], plan: two, list, now: NOW });
	assert.deepEqual(t.slots.map((s) => s.entry.time), ['07:00', '18:00']);
	assert.equal(t.done.length, 1);
	assert.equal(t.next.routine, aus); // Bonus-Ausdauer bleibt offen
	const a = entry(new Date(2026, 11, 3, 18, 10).toISOString(), { template: 'r_aus', kind: 'ausdauer' });
	t = todayPlan({ entries: [k, a], plan: two, list, now: NOW });
	assert.equal(t.next, null);
	assert.deepEqual(t.done.map((s) => s.done), [k, a]);
	// Zwei Krafttage geplant, eine Kraft-Einheit: nur einer erledigt
	const kk = [{ day: 4, time: '07:00', kind: 'kraft', routine: 'r_gk' }, { day: 4, time: '17:00', kind: 'kraft', routine: 'r_gkb' }];
	const b = entry(new Date(2026, 11, 3, 17, 5).toISOString(), { template: 'r_gkb' });
	t = todayPlan({ entries: [b], plan: kk, list, now: NOW });
	// Die Einheit von B gehört zum B-Eintrag, A bleibt offen
	assert.equal(t.next.routine, gk);
	assert.equal(t.done[0].routine, gkB);
});

test('Eintrag ohne Routine: Art des Eintrags entscheidet; ohne Plan kein Heute', () => {
	const t = todayPlan({ entries: [entry(new Date(2026, 11, 3, 9).toISOString())], plan: [{ day: 4, time: '16:00', kind: 'kraft' }], list: [], now: NOW });
	assert.equal(t.done.length, 1);
	assert.equal(t.done[0].routine, null);
	const none = todayPlan({ entries: [entry(new Date(2026, 11, 3, 9).toISOString())], plan: [], list, now: NOW });
	assert.deepEqual([none.slots, none.next, none.done], [[], null, []]);
});

test('Kalender und Heute-Karte aus derselben Quelle: Tagesart, Plan-Titel, heute', () => {
	const e = entry(new Date(2026, 11, 3, 16, 5).toISOString(), { template: 'r_gk' });
	const days = weekDays({ entries: [e], plan, list, now: NOW });
	assert.deepEqual(days.map((d) => d.label), ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);
	assert.deepEqual(days.map((d) => d.date), [30, 1, 2, 3, 4, 5, 6]);
	const thu = days[3];
	const { slot, ...rest } = thu;
	assert.deepEqual(rest, { label: 'Do', key: '2026-12-03', date: 3, today: true, before: false, kind: 'kraft', outside: 0, planned: 'kraft', bonus: false, plan: 'Do: Ganzkörper A, 16:00', early: '', moved: '', paused: false, holiday: '' });
	assert.equal(slot.done, e);
	assert.equal(days.filter((d) => d.today).length, 1);
	assert.equal(dayKind(entriesOn([e], NOW)), 'kraft');
	assert.equal(dayKind([entry(NOW.toISOString(), { kind: 'ausdauer' })]), 'ausdauer');
	assert.equal(dayKind([]), '');
	assert.equal(todayPlan({ entries: [e], plan, list, now: NOW }).done.length === 1, thu.kind !== '');
});

test('Kurzzeile und Link: Dauer, Sätze x/y, Ausdauer (alle Cardio-Teile); unter einer Minute „< 1 min“', () => {
	const e = entry(NOW.toISOString(), { id: 'abc', sets: [{ type: '' }, { type: 'drop' }, { type: 'warmup' }, { type: '' }], cardio: [{ phase: 'aufwaermen', minutes: 10 }, { phase: 'ausdauer', minutes: 20 }] });
	assert.equal(doneParts(e).join(' · '), '62\u00a0min · Sätze 2/21 · Ausdauer\u00a030\u00a0min');
	assert.equal(doneParts({ ...e, duration: 0, kind: 'ausdauer', sets: [], setsPlanned: 0 }).join(' · '), '< 1\u00a0min · Ausdauer\u00a030\u00a0min');
	assert.equal(entryHref(e), '/einheiten/bearbeiten?id=abc');
});

test('Gerade hochgeladen: zählt bis zum nächsten Auswertungsstand, danach gilt der Server allein', () => {
	const up = { client_id: 'c1', sessionId: 'srv1', uploadedAt: '2026-12-03T16:00:00.000Z', tplId: 'r_gk', session: { started: '2026-12-03T15:00:00.000Z', kind: 'kraft', title: 'Ganzkörper A', duration_min: 60, sets_planned: 21 }, sets: [], cardio: [] };
	const now = Date.parse('2026-12-03T17:00:00.000Z');
	assert.deepEqual(recentUploads([up], '2026-12-03T15:59:00.000Z', now), [up]);
	assert.deepEqual(recentUploads([up], '', now), [up]); // noch nie geladen
	assert.deepEqual(recentUploads([up], '2026-12-03T16:00:01.000Z', now), []); // Stand kennt sie schon (oder ihre Löschung)
	assert.deepEqual(recentUploads([up], '', now + 2 * 86400000), []); // höchstens 2 Tage
	assert.deepEqual(recentUploads([{ ...up, sessionId: null }], '', now), []);
	// Abruf begann vor dem Upload-Ende und kam erst danach zurück: `at` ist der Beginn, die Brücke bleibt
	assert.deepEqual(recentUploads([up], '2026-12-03T15:59:59.000Z', now), [up]);
	// Als Einträge: wie eine Server-Einheit (Link auf die Server-ID, ohne „wartet“), gewinnt gegen den älteren Stand
	const stale = { client_id: 'c1', id: 'srv1', started: up.session.started, kind: 'kraft', title: 'Ganzkörper A', duration_min: 0 };
	const [e] = buildEntries({ sessions: [stale], sets: [], cardio: [] }, [up], { exercises: [], templates: list });
	assert.equal(e.pending, false);
	assert.equal(e.id, 'srv1');
	assert.equal(e.duration, 60);
	assert.equal(entryHref(e), '/einheiten/bearbeiten?id=srv1');
});

test('P4-2: Sonstige Aktivitäten als Art-Punkt – erledigen keinen Kraft-Termin, ändern die Art nicht', () => {
	const act = (d, h, extra = {}) => ({ id: `a${d}${h}`, started: new Date(2026, 11, d, h, 0).toISOString(), duration: 40, type: 'rad', intensity: 'mittel', counts: true, ...extra });
	// Do (geplanter Krafttag) nur mit Aktivität, Di mit zwei, Mo mit Einheit und Aktivität
	const acts = [act(3, 7), act(1, 9), act(1, 20, { type: 'gehen', intensity: 'leicht', counts: false }), { ...act(30, 12), started: new Date(2026, 10, 30, 12, 0).toISOString() }];
	const mon = entry(new Date(2026, 10, 30, 17, 0).toISOString(), { kind: 'ausdauer' });
	const days = weekDays({ entries: [mon], plan, list, now: NOW, activities: acts });
	assert.deepEqual(days.map((d) => d.outside), [1, 2, 0, 1, 0, 0, 0]);
	assert.equal(days[3].kind, '', 'Aktivität erledigt den geplanten Krafttag nicht');
	assert.equal(days[3].planned, 'kraft');
	assert.equal(days[1].kind, '', 'Tag nur mit Aktivitäten bleibt ohne Art');
	assert.equal(days[0].kind, 'ausdauer');
	// ohne Aktivitäten im Aufruf bleibt alles offen
	assert.equal(todayPlan({ entries: [], plan, list, now: NOW }).done.length, 0);
	// Ohne Option wie bisher: outside 0
	assert.deepEqual(weekDays({ entries: [mon], plan, list, now: NOW }).map((d) => d.outside), [0, 0, 0, 0, 0, 0, 0]);
	// Kalendertag in Ortszeit, PocketBase-Datum mit Leerzeichen
	assert.equal(activitiesOn([{ started: '2026-12-02 23:30:00.000Z' }], new Date(2026, 11, 3, 10)).length, 1, '00:30 Wien = Donnerstag');
	assert.equal(activitiesOn([{ started: '2026-12-02 22:30:00.000Z' }], new Date(2026, 11, 3, 10)).length, 0);
	assert.equal(outsideText(0), '');
	assert.equal(outsideText(1), '1 sonstige Aktivität');
	assert.equal(outsideText(3), '3 sonstige Aktivitäten');
});

test('weekDays mit since: Tage vor der Kontoerstellung neutral, ohne Plan; Schlüssel je Tag', () => {
	const p = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'r_gk' }, { day: 3, time: '08:00', kind: 'ausdauer', routine: 'r_aus', optional: true }, { day: 5, time: '16:00', kind: 'kraft', routine: 'r_gkb' }];
	// Konto am Mittwoch 2. 12. angelegt: Montag liegt davor, Mittwoch und Freitag nicht
	const days = weekDays({ plan: p, list, now: NOW, since: new Date(2026, 11, 2, 9, 30) });
	assert.deepEqual(days.map((d) => d.key), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
	assert.deepEqual(days.map((d) => d.before), [true, true, false, false, false, false, false]);
	assert.deepEqual(days.map((d) => d.planned), ['', '', 'ausdauer', '', 'kraft', '', '']);
	assert.equal(days[0].plan, '');
	// ohne since (älterer Datensatz ohne created) wie bisher
	assert.equal(weekDays({ plan: p, list, now: NOW })[0].planned, 'kraft');
	assert.equal(weekDays({ plan: p, list, now: NOW, since: new Date(NaN) })[0].planned, 'kraft');
	// eine nachgetragene Einheit vor der Kontoerstellung zählt trotzdem als erledigt
	const e = entry(new Date(2026, 10, 30, 16, 0).toISOString());
	assert.equal(weekDays({ entries: [e], plan: p, list, now: NOW, since: new Date(2026, 11, 2) })[0].kind, 'kraft');
	// Bonus zählt wie im Soll nicht als Ausdauer (UX-Prüfung S12)
	assert.equal(plannedLine(days), 'Diese Woche geplant: 1× Kraft · 1× Bonus');
	assert.equal(plannedLine(weekDays({ plan: p, list, now: NOW })), 'Diese Woche geplant: 2× Kraft · 1× Bonus');
	assert.equal(plannedLine(weekDays({ plan: [], list, now: NOW })), '');
	// S-004: pausierte Termine zählen nicht zum Soll
	const off = weekDays({ plan: p, list, now: NOW, paused: () => true });
	assert.equal(plannedLine(off), 'Diese Woche geplant: 2 Termine pausiert');
});

test('weekLine: Satzzeile statt Kacheln, ohne Nullen ohne Soll, nur Kraft und Ausdauer (seit 7. 12. 2026)', () => {
	assert.deepEqual(weekLine({ kraft: 1, kraftSoll: 2, zone2: 20.4, soll: 40, bonus: 1, outsideCount: 0 }), ['Kraft 1/2', 'Ausdauer 20/40\u00a0min']);
	assert.deepEqual(weekLine({ kraft: 0, kraftSoll: 2, zone2: 0, soll: 40, bonus: 0 }), ['Kraft 0/2', 'Ausdauer 0/40\u00a0min']);
	assert.deepEqual(weekLine({ kraft: 2, kraftSoll: 0, zone2: 0, soll: 0, bonus: 3, outsideCount: 2 }), ['Kraft 2']);
	// ohne Kraft-Soll keine nackte Null (Ebene 1, Regel 4): Kraft nur mit Einheit
	assert.deepEqual(weekLine({ kraft: 0, kraftSoll: 0, zone2: 15, soll: 0, bonus: 0 }), ['Ausdauer 15\u00a0min']);
	assert.deepEqual(weekLine({ kraft: 0, kraftSoll: 0, zone2: 0, soll: 0, bonus: 0 }), []);
	assert.deepEqual(weekLine(null), []);
});

// Startseite, Satz unter dem Kopf und Karte „Als Nächstes“ (Refresh 7. 12. 2026)
const beine = { id: 'r_b', key: 'b.u.u1', name: 'Ganzkörper · Beine', kind: 'kraft' };
const ruecken = { id: 'r_r', key: 'r.u.u1', name: 'Ganzkörper · Rücken', kind: 'kraft' };
const ausd = { id: 'r_a', key: 'a.u.u1', name: 'Mittwoch · Ausdauer', kind: 'ausdauer' };
const rlist = [beine, ruecken, ausd];
const week = [
	{ day: 2, time: '16:00', kind: 'kraft', routine: 'r_b', optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'r_a', optional: true },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'r_r', optional: false }
];
const MON = new Date(2026, 11, 7, 9, 0);

test('Kurzname und Termin im gemeinsamen Format „<Tag> <Uhrzeit> · <Routine> · <Art>“ (L-T18, M-13)', () => {
	assert.equal(shortName('Ganzkörper · Beine'), 'Beine');
	assert.equal(shortName('Push'), 'Push');
	const fr = new Date(2026, 11, 11);
	assert.equal(slotText({ entry: week[2], routine: ruecken, kind: 'kraft' }, fr), 'Fr 16:00 · Ganzkörper · Rücken · Kraft');
	assert.equal(slotText({ entry: week[2], routine: { name: 'Ganzkörper · Krafttag' }, kind: 'kraft' }, fr), 'Fr 16:00 · Ganzkörper · Kraft');
	assert.equal(slotText({ entry: week[2], routine: null, kind: 'kraft' }, fr), 'Fr 16:00 · Kraft');
	assert.equal(slotText({ entry: week[1], routine: { name: 'Ausdauer' }, kind: 'ausdauer' }, new Date(2026, 11, 9)), 'Mi 08:00 · Ausdauer');
	assert.equal(slotText({ entry: week[1], routine: { name: 'Mittwoch · Ausdauer' }, kind: 'ausdauer' }, new Date(2026, 11, 9)), 'Mi 08:00 · Ausdauer');
});

test('Kopf auf Start: nächster Termin ohne Zahlen, „alles erledigt“ nur mit erfülltem Soll (L-T18, L-S02)', () => {
	const TUE = new Date(2026, 11, 8, 9);
	const open = { kraft: 0, kraftSoll: 2, zone2: 0, soll: 40 };
	assert.equal(headLine({ plan: week, list: rlist, now: TUE, week: open }), 'Danach: Fr 16:00 · Ganzkörper · Rücken · Kraft');
	assert.equal(headLine({ plan: week, list: rlist, now: MON, week: open, lead: 'Als Nächstes' }), 'Als Nächstes: Di 16:00 · Ganzkörper · Beine · Kraft');
	assert.equal(headLine({ plan: week, list: rlist, now: MON, week: open, skip: 1 }), 'Danach: Fr 16:00 · Ganzkörper · Rücken · Kraft');
	// ohne weiteren Termin diese Woche keine Zeile
	assert.equal(headLine({ plan: week, list: rlist, now: new Date(2026, 11, 11, 9), week: open }), '');
	// Kraft erfüllt, Ausdauer offen: nicht „alles erledigt“
	const k = [{ kind: 'kraft', started: '2026-12-08 16:00:00.000Z' }, { kind: 'kraft', started: '2026-12-11 16:00:00.000Z' }];
	assert.equal(headLine({ entries: k, plan: week, list: rlist, now: new Date(2026, 11, 12, 9), week: { kraft: 2, kraftSoll: 2, zone2: 10, soll: 40 } }), '');
	assert.equal(headLine({ entries: k, plan: week, list: rlist, now: new Date(2026, 11, 12, 9), week: { kraft: 2, kraftSoll: 2, zone2: 40, soll: 40 } }), 'Diese Woche ist alles erledigt.');
	assert.equal(headLine({ plan: [], list: rlist, now: MON, week: open }), '');
});

test('Tag-Sheet: Zieltage mit Grund, Vorschlag und Folge des Auslassens (L-S01)', () => {
	const days = weekSlots({ plan: week, list: rlist, now: new Date(2026, 11, 8, 9) });
	const ch = moveChoices(days, days[4].slots[0], new Date(2026, 11, 8, 9));
	assert.deepEqual(ch.map((c) => c.ok ? c.short : `${c.short}:${c.why}`), ['Mo:vorbei', 'Di:heute Kraft', 'Mi:schon Ausdauer', 'Do', 'Fr:hier geplant', 'Sa', 'So']);
	assert.deepEqual(ch.filter((c) => c.pick).map((c) => c.short), ['Do']);
	assert.equal(ch[3].text, 'Nach Kraft am Dienstag bleibt ein Tag Erholung.');
	// pausierter Tag ist kein Ziel (20. 12. 2026)
	const pd = weekSlots({ plan: week, list: rlist, now: new Date(2026, 11, 8, 9), paused: (k) => k === '2026-12-10' });
	const cp = moveChoices(pd, pd[4].slots[0], new Date(2026, 11, 8, 9));
	assert.equal(cp[3].why, 'pausiert');
	assert.deepEqual(cp.filter((c) => c.pick).map((c) => c.short), ['Sa']);
	assert.equal(skipText(days, days[4].slots[0]), 'Diese Woche dann 1× Kraft statt 2×.');
	assert.equal(skipText(days, days[2].slots[0]), 'Der Bonus-Tag zählt nicht zum Soll.');
});

test('Als Nächstes: nächster Eintrag nach heute, auch Bonus und in der nächsten Woche', () => {
	assert.deepEqual(nextPlanned({ plan: week, list: rlist, now: MON }), { entry: week[0], routine: beine, key: '2026-12-08', label: 'Morgen 16:00' });
	assert.equal(nextPlanned({ plan: week, list: rlist, now: new Date(2026, 11, 8, 9) }).label, 'Morgen 08:00');
	assert.equal(nextPlanned({ plan: week, list: rlist, now: new Date(2026, 11, 9, 9) }).label, 'Fr 16:00');
	assert.equal(nextPlanned({ plan: week, list: rlist, now: new Date(2026, 11, 12, 9) }).label, 'Di 16:00');
	assert.equal(nextPlanned({ plan: [], list: rlist, now: MON }), null);
	// nach einer Pause weiter voraus als eine Woche
	const off = (k) => k < '2026-12-21';
	assert.equal(nextPlanned({ plan: week, list: rlist, now: MON, paused: off }), null);
	assert.equal(nextPlanned({ plan: week, list: rlist, now: MON, paused: off, days: 56 }).key, '2026-12-22');
});

test('lateToday: erst 2 h nach der Planzeit, dann „Heute nicht mehr?“ (Knopf „Termin verschieben“, L-S01)', () => {
	const e = plan[0];
	assert.equal(lateToday({ entry: e, now: new Date(2026, 11, 3, 17, 59) }), null);
	assert.deepEqual(lateToday({ entry: e, now: NOW }), { eyebrow: 'Heute · geplant 16:00', note: 'Heute nicht mehr?' });
	assert.equal(lateToday({ entry: { time: '' }, now: NOW }), null);
});

test('Lauf draußen erledigt den Ausdauer-Termin am selben Tag (18. 12. 2026), nie Kraft und nie nachgeholt', () => {
	const act = (d, h, extra = {}) => ({ id: `a${d}${h}`, started: new Date(2026, 11, d, h, 0).toISOString(), duration: 30, type: 'laufen', intensity: 'mittel', counts: true, pending: false, ...extra });
	const pl = [
		{ day: 2, time: '18:00', kind: 'ausdauer', routine: 'r_aus', optional: false },
		{ day: 4, time: '18:00', kind: 'ausdauer', routine: 'r_aus', optional: false },
		{ day: 4, time: '16:00', kind: 'kraft', routine: 'r_gk', optional: false }
	];
	// Do 7 Uhr gelaufen: erledigt den Ausdauer-Termin am Do, nicht den Kraft-Termin; Di bleibt verpasst
	const t = todayPlan({ entries: [], plan: pl, list, now: NOW, activities: [act(3, 7)] });
	const ausSlot = t.slots.find((x) => x.kind === 'ausdauer');
	assert.equal(ausSlot.act, true);
	assert.equal(ausSlot.done.type, 'laufen');
	assert.equal(t.slots.find((x) => x.kind === 'kraft').done, null);
	const days = weekSlots({ entries: [], plan: pl, list, now: NOW, activities: [act(3, 7)] });
	assert.equal(days[1].slots[0].done, null, 'Di wird nicht nachgeholt');
	// leichte Aktivität zählt nicht
	assert.equal(todayPlan({ entries: [], plan: pl, list, now: NOW, activities: [act(3, 7, { intensity: 'leicht', counts: false })] }).done.length, 0);
	// Studio-Ausdauer am selben Tag geht vor; die Aktivität bleibt dann ohne Termin
	const studio = entry(new Date(2026, 11, 3, 17, 0).toISOString(), { kind: 'ausdauer', template: 'r_aus', cardio: [{ minutes: 30, phase: 'ausdauer', role: 'main' }] });
	const both = todayPlan({ entries: [studio], plan: pl, list, now: NOW, activities: [act(3, 7)] }).slots.find((x) => x.kind === 'ausdauer');
	assert.equal(both.done, studio);
	assert.equal(both.act, false);
	// Kalender: am Do steht der Kraft-Termin (16:00) zuerst und bleibt offen
	assert.equal(weekDays({ entries: [], plan: pl, list, now: NOW, activities: [act(3, 7)] })[3].slot.done, null);
	// Kopfzeile: mit erledigtem Ausdauer-Termin ist am Do nur noch Kraft offen
	assert.match(headLine({ entries: [], plan: [{ ...pl[1] }, { day: 5, time: '16:00', kind: 'ausdauer', optional: false }], list, now: new Date(2026, 11, 3, 6), activities: [act(3, 7)] }), /Fr 16:00/);
	// unter 10 min zählt nicht (wie eine kurze Einheit); fester Termin vor Bonus am selben Tag
	assert.equal(todayPlan({ entries: [], plan: pl, list, now: NOW, activities: [act(3, 7, { duration: 5 })] }).slots.find((x) => x.kind === 'ausdauer').done, null);
	const withBonus = [{ day: 4, time: '07:00', kind: 'ausdauer', optional: true }, pl[1]];
	const ws = weekSlots({ entries: [], plan: withBonus, list, now: NOW, activities: [act(3, 7)] })[3].slots;
	assert.equal(ws.find((x) => x.bonus).done, null);
	assert.equal(ws.find((x) => !x.bonus).act, true);
});

test('stripState: mit Termin zählt der Termin, ohne Termin was gemacht wurde (Wochenleiste 18. 12. 2026)', () => {
	const slot = (kind, done = null) => ({ kind, done, entry: { time: '16:00' } });
	assert.deepEqual(stripState({ kind: '', slot: null }), { state: 'free', tone: '', also: '' });
	assert.deepEqual(stripState({ kind: 'kraft', slot: null }), { state: 'done', tone: 'kraft', also: '' });
	assert.deepEqual(stripState({ kind: 'kraft', slot: slot('kraft', {}) }), { state: 'done', tone: 'kraft', also: '' });
	// durch eine sonstige Aktivität erledigt: kein d.kind, trotzdem erledigt
	assert.deepEqual(stripState({ kind: '', slot: slot('ausdauer', {}) }), { state: 'done', tone: 'ausdauer', also: '' });
	// Einheit der anderen Art am Tag mit offenem Termin: Termin bleibt offen, Marke daneben
	assert.deepEqual(stripState({ kind: 'ausdauer', slot: slot('kraft') }), { state: 'planned', tone: 'kraft', also: 'ausdauer' });
	// schon an einem anderen Tag erledigt, hier eine Einheit
	assert.deepEqual(stripState({ kind: 'ausdauer', early: 'Di', slot: slot('kraft', {}) }), { state: 'early', tone: 'kraft', also: 'ausdauer' });
});

test('weekSentence: Kopfsatz der Woche im Verlauf, Wortlaut wie die Statuszeile auf Start (V17 b)', () => {
	const w = (kraft, kraftSoll, zone2, soll) => ({ kraft, kraftSoll, zone2, soll });
	assert.equal(weekSentence(w(2, 2, 75, 40)), 'Kraft-Soll geschafft, Ausdauer auch.');
	assert.equal(weekSentence(w(2, 2, 20, 40)), 'Kraft-Soll geschafft, noch 20\u00a0min Ausdauer.');
	assert.equal(weekSentence(w(1, 2, 40, 40)), 'Ausdauer-Soll geschafft, noch 1×\u00a0Kraft.');
	assert.equal(weekSentence(w(0, 2, 0, 40)), 'Noch offen: 2×\u00a0Kraft und 40\u00a0min Ausdauer.');
	assert.equal(weekSentence(w(3, 2, 0, 0)), 'Kraft-Soll geschafft.'); // mehr als das Soll: kein Lob, nur geschafft
	assert.equal(weekSentence(w(1, 3, 0, 0)), 'Noch offen: 2×\u00a0Kraft.');
	// gerundet wie Ring und Kacheln: 39,6 von 40 zeigt „40/40“, also geschafft; 19,4 von 20 zeigt 19
	assert.equal(weekSentence(w(2, 2, 39.6, 40)), 'Kraft-Soll geschafft, Ausdauer auch.');
	assert.equal(weekSentence(w(0, 0, 19.4, 20)), 'Noch offen: 1\u00a0min Ausdauer.');
	// zügig doppelt steht hinter dem Info-Knopf, nie im Satz
	assert.equal(weekSentence({ ...w(2, 2, 20, 40), extra: 10 }), 'Kraft-Soll geschafft, noch 20\u00a0min Ausdauer.');
	assert.equal(weekSentence({ ...w(0, 2, 0, 40), extra: 5 }), 'Noch offen: 2×\u00a0Kraft und 40\u00a0min Ausdauer.');
	assert.equal(weekSentence({ ...w(2, 2, 40, 40), extra: 10 }), 'Kraft-Soll geschafft, Ausdauer auch.');
	assert.equal(weekSentence(w(0, 0, 25, 20)), 'Ausdauer-Soll geschafft.');
	assert.equal(weekSentence(w(1, 0, 10, 0)), 'Für diese Woche ist kein Soll geplant.');
	assert.equal(weekSentence(null), '');
	// aus weekSummary: dieselben Felder
	const [now] = weekSummary([], { goal: { kraft: 2, zone2: 40 }, weeks: 1 });
	assert.equal(weekSentence(now), 'Noch offen: 2×\u00a0Kraft und 40\u00a0min Ausdauer.');
	// keine Wertung über das Soll hinaus, keine Ampelwörter, kein Zusatz zu zügig
	for (const t of [weekSentence(w(5, 2, 200, 40)), weekSentence({ ...w(0, 2, 0, 40), extra: 9 })]) assert.doesNotMatch(t, /super|toll|gut|schlecht|rot|grün|zügig|!/i);
});

test('dayLabel: ein Name je Tag der Wochenleiste auf Start, im Plan und im Abschluss (S14/C5)', async () => {
	const { dayLabel, WEEK_STRIP_LABEL } = await import('../../src/lib/today.js');
	assert.equal(WEEK_STRIP_LABEL, 'Diese Woche');
	const slot = (kind, extra = {}) => ({ kind, done: false, entry: { time: '17:30' }, routine: { name: 'Push' }, ...extra });
	// mit Termin: Name der Routine, Uhrzeit, Art, Soll, Zustand, sonstige Aktivität
	assert.equal(dayLabel({ label: 'Mo', date: 14, kind: 'kraft', outside: 1, slot: slot('kraft', { done: true }) }, 0), 'Mo 14, Push 17:30 – Montag: Kraft, zählt zum Soll, erledigt, 1 sonstige Aktivität');
	assert.equal(dayLabel({ label: 'Mi', date: 16, kind: '', bonus: true, moved: 'Di', slot: slot('ausdauer', { routine: null }) }, 2), 'Mi 16, Ausdauer 17:30 – Mittwoch: Ausdauer, Bonus, verschoben von Di');
	assert.equal(dayLabel({ label: 'Do', date: 17, kind: '', early: 'Di', slot: slot('kraft', { done: true }) }, 3), 'Do 17, Push 17:30 – Donnerstag: Kraft, zählt zum Soll, schon am Di erledigt');
	assert.equal(dayLabel({ label: 'Fr', date: 18, kind: 'ausdauer', slot: slot('kraft') }, 4), 'Fr 18, Push 17:30 – Freitag: Kraft, zählt zum Soll, Ausdauer erledigt');
	// ohne Termin
	assert.equal(dayLabel({ label: 'Di', date: 1, kind: 'kraft', slot: null }, 1), 'Di 1 – Dienstag: Kraft erledigt');
	assert.equal(dayLabel({ label: 'So', date: 6, kind: '', outside: 2, slot: null }, 6), 'So 6 – Sonntag: frei, 2 sonstige Aktivitäten');
	// beginnt mit dem sichtbaren Text (WCAG 2.5.3) – auch für echte Tage aus weekDays
	const days = weekDays({ entries: [], plan, list, now: NOW });
	days.forEach((d, i) => assert.ok(dayLabel(d, i).startsWith(`${d.label} ${d.date}`), dayLabel(d, i)));
	assert.equal(dayLabel(days[3], 3), 'Do 3, Ganzkörper A 16:00 – Donnerstag: Kraft, zählt zum Soll');
});
