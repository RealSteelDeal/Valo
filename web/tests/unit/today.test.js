import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entriesOn, dayKind, weekDays, todayPlan, doneLine, entryHref, activitiesOn, outsideText, weekLine, plannedLine, planSentence, weekOpenSentence, nextPlanned, shortName, lateToday } from '../../src/lib/today.js';
import { buildEntries } from '../../src/lib/stats.js';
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

test('gestern erledigt zählt heute nicht', () => {
	const e = entry(new Date(2026, 11, 2, 16, 5).toISOString(), { template: 'r_gk' });
	const t = todayPlan({ entries: [e], plan, list, now: NOW });
	assert.equal(t.done.length, 0);
	assert.equal(t.next.routine, gk);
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
	assert.equal(doneLine(e), '58 min · Sätze 1/21 · Ausdauer\u00a020\u00a0min');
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
	assert.deepEqual(thu, { label: 'Do', key: '2026-12-03', date: 3, today: true, before: false, kind: 'kraft', outside: 0, planned: 'kraft', bonus: false, plan: 'Do: Ganzkörper A, 16:00' });
	assert.equal(days.filter((d) => d.today).length, 1);
	assert.equal(dayKind(entriesOn([e], NOW)), 'kraft');
	assert.equal(dayKind([entry(NOW.toISOString(), { kind: 'ausdauer' })]), 'ausdauer');
	assert.equal(dayKind([]), '');
	assert.equal(todayPlan({ entries: [e], plan, list, now: NOW }).done.length === 1, thu.kind !== '');
});

test('Kurzzeile und Link: Dauer, Sätze x/y, Ausdauer (alle Cardio-Teile); unter einer Minute „< 1 min“', () => {
	const e = entry(NOW.toISOString(), { id: 'abc', sets: [{ type: '' }, { type: 'drop' }, { type: 'warmup' }, { type: '' }], cardio: [{ phase: 'aufwaermen', minutes: 10 }, { phase: 'ausdauer', minutes: 20 }] });
	assert.equal(doneLine(e), '62 min · Sätze 2/21 · Ausdauer\u00a030\u00a0min');
	assert.equal(doneLine({ ...e, duration: 0, kind: 'ausdauer', sets: [], setsPlanned: 0 }), '< 1\u00a0min · Ausdauer\u00a030\u00a0min');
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

test('P4-2: Sonstige Aktivitäten nur als Art-Punkt – erledigen keinen geplanten Tag, ändern die Art nicht', () => {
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
	// todayPlan kennt keine Aktivitäten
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
});

test('weekLine: Satzzeile statt Kacheln, ohne Nullen ohne Soll, nur Kraft und Ausdauer (seit 7. 12. 2026)', () => {
	assert.deepEqual(weekLine({ kraft: 1, kraftSoll: 2, zone2: 20.4, soll: 40, bonus: 1, outsideCount: 0 }), ['Kraft 1/2', 'Ausdauer 20/40 min']);
	assert.deepEqual(weekLine({ kraft: 0, kraftSoll: 2, zone2: 0, soll: 40, bonus: 0 }), ['Kraft 0/2', 'Ausdauer 0/40 min']);
	assert.deepEqual(weekLine({ kraft: 2, kraftSoll: 0, zone2: 0, soll: 0, bonus: 3, outsideCount: 2 }), ['Kraft 2']);
	// ohne Kraft-Soll keine nackte Null (Ebene 1, Regel 4): Kraft nur mit Einheit
	assert.deepEqual(weekLine({ kraft: 0, kraftSoll: 0, zone2: 15, soll: 0, bonus: 0 }), ['Ausdauer 15 min']);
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

test('Satz: Kurznamen der Trainingstage, ohne Bonus', () => {
	assert.equal(shortName('Ganzkörper · Beine'), 'Beine');
	assert.equal(shortName('Push'), 'Push');
	assert.equal(planSentence({ plan: week, list: rlist, now: MON }), 'Diese Woche: Beine am Dienstag, Rücken am Freitag.');
});

test('Satz: ohne Trainingstag leer, nur Bonus zählt nicht', () => {
	assert.equal(planSentence({ plan: [], list: rlist, now: MON }), '');
	assert.equal(planSentence({ plan: [week[1]], list: rlist, now: MON }), '');
	// Konto seit Mittwoch: Dienstag zählt nicht
	assert.equal(planSentence({ plan: week, list: rlist, now: new Date(2026, 11, 10, 9), since: new Date(2026, 11, 9, 12) }), 'Diese Woche: Rücken am Freitag.');
});

test('Satz: mehr als drei Tage bzw. langer Name → Anzahl und nächster Tag', () => {
	const many = [1, 2, 4, 5].map((day) => ({ day, time: '16:00', kind: 'kraft', routine: 'r_b', optional: false }));
	assert.equal(planSentence({ plan: many, list: rlist, now: MON }), 'Diese Woche: 4 Einheiten geplant, die nächste am Dienstag.');
	const long = [{ id: 'r_l', name: 'Oberkörper mit Schwerpunkt Rücken und Schultern', kind: 'kraft' }];
	const p = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'r_l', optional: false }];
	assert.equal(planSentence({ plan: p, list: long, now: new Date(2026, 11, 13, 9) }), 'Diese Woche: 1 Einheit geplant.');
});

test('Satz auf Start (mit Einheiten): Stand der Woche statt Wiederholung des Kalenders (S4)', () => {
	const TUE = new Date(2026, 11, 8, 9);
	assert.equal(planSentence({ plan: week, list: rlist, now: MON, entries: [] }), 'Als Nächstes: Beine morgen, danach noch 1 Einheit.');
	assert.equal(planSentence({ plan: week, list: rlist, now: TUE, entries: [] }), 'Heute ist Beine dran, danach noch 1 Einheit.');
	const done = [{ kind: 'kraft', date: new Date(2026, 11, 8, 17), started: '2026-12-08 16:00:00.000Z' }];
	assert.equal(planSentence({ plan: week, list: rlist, now: new Date(2026, 11, 8, 20), entries: done }), 'Als Nächstes: Rücken am Freitag.');
	const all = [...done, { kind: 'kraft', date: new Date(2026, 11, 11, 17), started: '2026-12-11 16:00:00.000Z' }];
	assert.equal(planSentence({ plan: week, list: rlist, now: new Date(2026, 11, 12, 9), entries: all }), 'Diese Woche ist alles erledigt.');
	assert.equal(planSentence({ plan: week, list: rlist, now: new Date(2026, 11, 12, 9), entries: done }), 'Als Nächstes: Beine am Dienstag.');
	assert.equal(planSentence({ plan: week, list: rlist, now: new Date(2026, 11, 13, 9), entries: done }), 'Als Nächstes: Beine am Dienstag.');
	// Vorlagenname „Ganzkörper · Krafttag“ heißt im Satz „Kraft“ (Wortliste)
	const tpl = [{ id: 'r_k', name: 'Ganzkörper · Krafttag', kind: 'kraft' }];
	assert.equal(planSentence({ plan: [{ day: 5, time: '16:00', kind: 'kraft', routine: 'r_k', optional: false }], list: tpl, now: MON }), 'Diese Woche: Kraft am Freitag.');
});

test('Als Nächstes: nächster Eintrag nach heute, auch Bonus und in der nächsten Woche', () => {
	assert.deepEqual(nextPlanned({ plan: week, list: rlist, now: MON }), { entry: week[0], routine: beine, label: 'Morgen 16:00' });
	assert.equal(nextPlanned({ plan: week, list: rlist, now: new Date(2026, 11, 8, 9) }).label, 'Morgen 08:00');
	assert.equal(nextPlanned({ plan: week, list: rlist, now: new Date(2026, 11, 9, 9) }).label, 'Fr 16:00');
	assert.equal(nextPlanned({ plan: week, list: rlist, now: new Date(2026, 11, 12, 9) }).label, 'Di 16:00');
	assert.equal(nextPlanned({ plan: [], list: rlist, now: MON }), null);
});

test('Kopf neben der Karte „Als Nächstes“: nur der Rest der Woche, kein zweites „Als Nächstes“', () => {
	assert.equal(weekOpenSentence({ plan: week, list: rlist, now: MON, entries: [] }), 'Diese Woche noch 2 Einheiten.');
	const done = [{ kind: 'kraft', date: new Date(2026, 11, 8, 17), started: '2026-12-08 16:00:00.000Z' }];
	assert.equal(weekOpenSentence({ plan: week, list: rlist, now: new Date(2026, 11, 9, 9), entries: done }), 'Diese Woche noch 1 Einheit.');
	// Rest der Woche verpasst: der nächste Termin liegt in der nächsten Woche, die Karte nennt ihn
	assert.equal(weekOpenSentence({ plan: week, list: rlist, now: new Date(2026, 11, 12, 9), entries: done }), '');
});

test('lateToday: erst 2 h nach der Planzeit, umplanen nur, wenn Start es morgen anbietet (G-W23)', () => {
	const e = plan[0];
	assert.equal(lateToday({ entry: e, plan, list, now: new Date(2026, 11, 3, 17, 59) }), null);
	assert.deepEqual(lateToday({ entry: e, plan, list, now: NOW }), {
		eyebrow: 'Heute · geplant 16:00',
		note: 'Schaffst du es heute noch? Sonst kannst du die Einheit morgen auf einen anderen Tag legen.'
	});
	// Ausdauer bietet Start nicht zum Umplanen an, Sonntag ist das Ende der Woche
	const ausPlan = [{ day: 4, time: '08:00', kind: 'ausdauer', routine: 'r_aus' }];
	assert.equal(lateToday({ entry: ausPlan[0], plan: ausPlan, list, now: NOW }).note, 'Schaffst du es heute noch? Sonst geht es beim nächsten Termin weiter.');
	const sunPlan = [{ day: 0, time: '10:00', kind: 'kraft', routine: 'r_gk' }];
	assert.equal(lateToday({ entry: sunPlan[0], plan: sunPlan, list, now: new Date(2026, 11, 6, 20, 30) }).note, 'Schaffst du es heute noch? Sonst geht es beim nächsten Termin weiter.');
	assert.equal(lateToday({ entry: { time: '' }, plan, list, now: NOW }), null);
});
