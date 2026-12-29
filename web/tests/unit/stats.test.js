import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEntries, knownEntries, buildActivities, exerciseSeries, shoulderSeries, weekSummary, weekStart, isoWeek, legacyZone2Soll, cardioType, toCsv, CSV_HEADER, fmtDate, cachedStatsData, loadStatsData, loadAverage, weekMet, streakFor, streakSpan } from '../../src/lib/stats.js';
import { pb } from '../../src/lib/pb.js';
import { loadSeed } from '../helpers/seed.js';
import { weekStreak } from '../../src/lib/records.js';
import { einheitSource } from '../helpers/einheitSource.js';
import { pageSource } from '../helpers/pageSource.js';

const catalog = loadSeed();
const exId = (key) => catalog.exercises.find((e) => e.key === key).id;
const gk = catalog.templates.find((t) => t.key === 'gk');

const data = {
	sessions: [
		{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-16T17:00:00Z', shoulder: 2, client_id: 'c1' },
		{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-19T17:00:00Z', shoulder: 1, client_id: 'c2' },
		{ id: 's3', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-23T17:00:00Z', shoulder: 3, client_id: 'c3' }
	],
	sets: [
		{ session: 's1', exercise: exId('bp'), set_no: 2, kg: 60, reps: 13 },
		{ session: 's1', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 },
		{ session: 's2', exercise: exId('bp'), set_no: 1, kg: 62.5, reps: 15 },
		{ session: 's2', exercise: exId('bp'), set_no: 2, kg: 65, reps: 12 },
		{ session: 's3', exercise: exId('bp'), set_no: 1, kg: 1, reps: 1 }
	],
	cardio: [
		{ session: 's1', phase: 'aufwaermen', minutes: 10 },
		{ session: 's1', phase: 'ausdauer', device: 'rad', minutes: 28 },
		{ session: 's2', phase: 'ausdauer', device: 'rad', minutes: 25 },
		{ session: 's3', phase: 'ausdauer', device: 'rad', minutes: 5 }
	]
};
// c3 ist auf dem Server nur teilweise angekommen; die Outbox hat die vollständige Fassung.
const outbox = [
	{ client_id: 'c3', tplKey: 'gk', session: { kind: 'kraft', phase: 'a', started: '2026-11-23T17:00:00Z', shoulder: 4 },
		sets: [{ key: 'bp', set_no: 1, kg: 67.5, reps: 14 }], cardio: [{ phase: 'aufwaermen', minutes: 10 }, { phase: 'ausdauer', device: 'rad', minutes: 28 }] },
	{ client_id: 'c4', tplKey: 'mi', session: { kind: 'ausdauer', phase: '', started: '2026-11-25T08:00:00Z', shoulder: 0 },
		sets: [], cardio: [{ phase: 'aufwaermen', minutes: 10 }, { phase: 'ausdauer', device: 'crosstrainer', minutes: 45 }] }
];
const entries = buildEntries(data, outbox, catalog);

test('Outbox-Einträge fließen ein und ersetzen unvollständige Server-Einheiten', () => {
	assert.deepEqual(entries.map((e) => [e.id, e.pending]), [['s1', false], ['s2', false], ['c3', true], ['c4', true]]);
	assert.equal(entries[2].shoulder, 4);
	assert.deepEqual(entries[2].sets, [{ key: 'bp', set_no: 1, kg: 67.5, reps: 14, seconds: 0, type: '', failure: false, rpe: 0 }]);
	assert.equal(entries[0].name, 'Ganzkörper · Kraft');
	assert.equal(entries[3].name, 'Ausdauer');
	assert.deepEqual(entries[0].sets.map((s) => s.set_no), [1, 2]);
});

test('Name: Titel der Einheit vor dem heutigen Vorlagennamen, Cardio mit Rolle', () => {
	const own = { id: 'own1', key: 'r12345678.u.u1', name: 'Kraft A', kind: 'kraft', user: 'u1' };
	const cat = { exercises: catalog.exercises, templates: [...catalog.templates, own] };
	const d = {
		sessions: [
			{ id: 'a', template: own.id, title: 'Kraft A (damals)', kind: 'kraft', started: '2026-11-30T17:00:00Z' },
			{ id: 'b', template: own.id, kind: 'kraft', started: '2026-12-01T17:00:00Z' },
			{ id: 'c', template: 'weg', kind: 'ausdauer', started: '2026-12-02T17:00:00Z' }
		],
		sets: [{ session: 'a', exercise: exId('plk'), set_no: 1, kg: 0, reps: 0, seconds: 45 }],
		cardio: [
			{ session: 'a', phase: 'aufwaermen', role: 'cool', minutes: 5 },
			{ session: 'b', phase: 'aufwaermen', minutes: 10 },
			{ session: 'b', phase: 'ausdauer', minutes: 20 }
		]
	};
	const ob = [
		{ client_id: 'x1', tplId: own.id, tplKey: 'gk', session: { kind: 'kraft', started: '2026-12-03T17:00:00Z', title: 'Titel' }, sets: [], cardio: [{ phase: 'aufwaermen', role: 'main', minutes: 15 }] },
		{ client_id: 'x2', tplId: own.id, tplKey: 'gk', session: { kind: 'kraft', started: '2026-12-04T17:00:00Z' }, sets: [], cardio: [] },
		{ client_id: 'x3', tplKey: 'gk', session: { kind: 'kraft', started: '2026-12-05T17:00:00Z' }, sets: [], cardio: [] }
	];
	const e = buildEntries(d, ob, cat);
	assert.deepEqual(e.map((x) => x.name), ['Kraft A (damals)', 'Kraft A', 'Ausdauer', 'Titel', 'Kraft A', 'Ganzkörper · Kraft']);
	assert.deepEqual(e[0].sets, [{ key: 'plk', set_no: 1, kg: 0, reps: 0, seconds: 45, type: '', failure: false, rpe: 0 }]);
	assert.deepEqual(e[0].cardio.map((c) => c.role), ['cool']);
	assert.deepEqual(e[1].cardio.map((c) => c.role), ['warm', 'main']); // Altzeilen: aus der Phase
	assert.deepEqual(e[3].cardio.map((c) => [c.role, c.phase]), [['main', 'aufwaermen']]);
	assert.equal(exerciseSeries(e, 'plk')[0].seconds, 45);
});

test('Verlauf pro Übung: schwerster Satz, Ø Wdh, Volumen', () => {
	const s = exerciseSeries(entries, 'bp');
	assert.deepEqual(s.map(({ kg, reps, maxReps, volume, sets, pending }) => ({ kg, reps, maxReps, volume, sets, pending })), [
		{ kg: 60, reps: 14, maxReps: 15, volume: 60 * 15 + 60 * 13, sets: 2, pending: false },
		{ kg: 65, reps: 13.5, maxReps: 15, volume: Math.round(62.5 * 15 + 65 * 12), sets: 2, pending: false },
		{ kg: 67.5, reps: 14, maxReps: 14, volume: 945, sets: 1, pending: true }
	]);
	assert.deepEqual(exerciseSeries(entries, 'lz'), []);
});

test('Verlauf pro Übung mit Gegengewicht: je Einheit das geringste Gegengewicht', () => {
	const e = [{ started: '2026-11-16T17:00:00Z', pending: false, sets: [30, 25, 20].map((kg) => ({ key: 'kz', kg, reps: 10, seconds: 0 })) }];
	assert.equal(exerciseSeries(e, 'kz', 'assisted')[0].kg, 20);
	assert.equal(exerciseSeries(e, 'kz', 'weight_reps')[0].kg, 30);
	assert.equal(exerciseSeries(e, 'kz')[0].kg, 30);
});

test('Schulterwert je Einheit', () => {
	assert.deepEqual(shoulderSeries(entries).map((p) => p.value), [2, 1, 4, 0]);
});

test('Rückfall-Soll (ohne goal_log) aus der Phase, nicht aus absolvierten Einheiten', () => {
	assert.equal(legacyZone2Soll(catalog.templates, 'a'), 80);
	assert.equal(legacyZone2Soll(catalog.templates, 'b'), 60);
	assert.equal(legacyZone2Soll(catalog.templates, 'x'), 80);
	assert.equal(legacyZone2Soll([], 'a'), 0);
});

test('Wochenübersicht: Soll/Ist, weitere Einheiten, Ausdauer aus allen Cardio-Teilen (ein Topf seit 7. 12. 2026)', () => {
	const w = weekSummary(entries, { goal: { kraft: 2, zone2: 56 }, now: new Date('2026-11-27T12:00:00Z'), weeks: 3 });
	assert.deepEqual(w.map((k) => k.key), ['2026-W46', '2026-W47', '2026-W48']);
	assert.deepEqual(w.map(({ kraft, kraftSoll, bonus, zone2, warm, total, soll, pending }) => ({ kraft, kraftSoll, bonus, zone2, warm, total, soll, pending })), [
		{ kraft: 0, kraftSoll: 2, bonus: 0, zone2: 0, warm: 0, total: 0, soll: 56, pending: false },
		{ kraft: 2, kraftSoll: 2, bonus: 0, zone2: 63, warm: 0, total: 63, soll: 56, pending: false },
		{ kraft: 1, kraftSoll: 2, bonus: 1, zone2: 93, warm: 0, total: 93, soll: 56, pending: true }
	]);
});

test('Wochenübersicht: Soll pro Woche, wie es damals galt', () => {
	const goal = (start) => (start >= new Date(2026, 10, 23) ? { kraft: 3, zone2: 50 } : { kraft: 2, zone2: 56 });
	const w = weekSummary(entries, { goal, now: new Date('2026-11-27T12:00:00Z'), weeks: 3 });
	assert.deepEqual(w.map((k) => [k.kraftSoll, k.soll]), [[2, 56], [2, 56], [3, 50]]);
	assert.deepEqual(weekSummary([], { goal: { kraft: 0, zone2: 0 }, weeks: 1 }).map((k) => [k.kraftSoll, k.soll]), [[0, 0]]);
});

test('Wochengrenze nach Ortszeit, auch bei der Zeitumstellung', () => {
	// 25.10.2026: Ende der Sommerzeit. Sonntag 23:30 gehört noch zur alten Woche.
	const sun = new Date(2026, 9, 25, 23, 30);
	const mon = new Date(2026, 9, 26, 0, 30);
	assert.equal(weekStart(sun).getDate(), 19);
	assert.equal(weekStart(mon).getDate(), 26);
	assert.equal(weekStart(mon).getHours(), 0);
	assert.deepEqual(isoWeek(sun), { year: 2026, week: 43 });
	assert.deepEqual(isoWeek(mon), { year: 2026, week: 44 });
	assert.deepEqual(isoWeek(new Date(2027, 0, 1)), { year: 2026, week: 53 });
	assert.deepEqual(isoWeek(new Date(2026, 0, 1)), { year: 2026, week: 1 });
});

test('CSV: Langformat, Semikolon, Dezimalkomma, Escaping', () => {
	const e = [...entries.slice(1, 3), { ...entries[3], name: 'Mittwoch; "lang"' }];
	const lines = toCsv(e, catalog.exercises).split('\r\n');
	assert.equal(lines[0], CSV_HEADER.join(';'));
	assert.equal(lines[1], '19.11.2026;Ganzkörper · Kraft;a;Satz;Beinpresse;1;62,5;15;;1;;;;;;;;;;Arbeitssatz;;;;;;;;;kg;;;');
	assert.equal(lines[3], '19.11.2026;Ganzkörper · Kraft;a;Ausdauer;Rad;;;;25;1;;;;;;;;;;;;;;;;;;;;;;');
	assert.equal(lines[4], '23.11.2026;Ganzkörper · Kraft;a;Satz;Beinpresse;1;67,5;14;;4;nicht hochgeladen;;;;;;;;;Arbeitssatz;;;;;;;;;kg;;;');
	assert.equal(lines[5], '23.11.2026;Ganzkörper · Kraft;a;Aufwärmen;;;;;10;4;nicht hochgeladen;;;;;;;;;;;;;;;;;;;;;');
	assert.equal(lines[7], '25.11.2026;"Mittwoch; ""lang""";;Aufwärmen;;;;;10;0;nicht hochgeladen;;;;;;;;;;;;;;;;;;;;;');
	assert.equal(lines.length, 10); // Kopf + 8 Zeilen + abschließendes CRLF
});

test('CSV: Aktivität als Name, Intensität und Puls in eigenen Spalten', () => {
	const e = [{ started: '2026-11-25T08:00:00Z', name: 'Ausdauer', phase: '', shoulder: 0, pending: false, sets: [],
		cardio: [{ phase: 'ausdauer', device: 'laufband_gehen', minutes: 45, speed_kmh: 5.5, incline_pct: 8, watts: 0, avg_hr: 122 }] }];
	assert.equal(toCsv(e, catalog.exercises).split('\r\n')[1], '25.11.2026;Ausdauer;;Ausdauer;Laufband gehen;;;;45;0;;5,5;8;;122;;;;;;;;;;;;;;;;;');
	e[0].hrAvg = 131;
	e[0].hrMax = 168;
	assert.ok(toCsv(e, catalog.exercises).split('\r\n')[1].endsWith(';122;;131;168;;;;;;;;;;;;;;'));
});

test('CSV (18. 12. 2026): kcal, Höhenmeter und Stockwerke als letzte Spalten', () => {
	const e = [{ started: '2026-12-18T08:00:00Z', name: 'Ausdauer', phase: '', shoulder: 0, pending: false, sets: [],
		cardio: [{ phase: 'ausdauer', role: 'main', device: 'laufband_gehen', minutes: 30, kcal: 280, elev_m: 210, floors: 0 }] }];
	assert.deepEqual(toCsv(e, catalog.exercises).split('\r\n')[1].split(';').slice(-3), ['280', '210', '']);
});

test('CSV: Sekunden bei Halteübungen, Cardio-Art aus der Rolle', () => {
	assert.deepEqual(CSV_HEADER.slice(-14, -10), ['Sekunden', 'Satzart', 'RIR', 'Versagen']);
	assert.deepEqual(
		[{ role: 'warm', phase: 'aufwaermen' }, { role: 'main', phase: 'ausdauer' }, { role: 'main', phase: 'aufwaermen' }, { role: 'cool', phase: 'aufwaermen' }, { phase: 'aufwaermen' }, { phase: 'ausdauer' }].map(cardioType),
		['Aufwärmen', 'Ausdauer', 'Ausdauer', 'Cool-down', 'Aufwärmen', 'Ausdauer']
	);
	const e = [{ started: '2026-12-01T17:00:00Z', name: 'Kraft A', phase: '', shoulder: 0, pending: false,
		sets: [{ key: 'plk', set_no: 1, kg: 0, reps: 0, seconds: 45 }], cardio: [{ phase: 'aufwaermen', role: 'cool', device: '', minutes: 5 }] }];
	const lines = toCsv(e, catalog.exercises).split('\r\n');
	assert.equal(lines[1], '01.12.2026;Kraft A;;Satz;Unterarmstütz (Plank);1;0;0;;0;;;;;;;;;45;Arbeitssatz;;;;;;;;;kg extra;;;');
	assert.equal(lines[2], '01.12.2026;Kraft A;;Cool-down;;;;;5;0;;;;;;;;;;;;;;;;;;;;;;');
});

test('CSV: unverändert bei gesetztem Trainingsprofil und Tipp-Zustand (keine Profilangaben)', async () => {
	const before = toCsv(entries, catalog.exercises);
	const { coach } = await import('../../src/lib/coach.js');
	const { tipsState } = await import('../../src/lib/tips.js');
	coach.set({ v: 1, experience: 'gt2y', work: 'sitzend', equipment: 'zuhause', gear: ['kettlebell'], goals: [{ key: 'muskel', weight: 3 }], restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['dips'], ask: [], note: 'Notiz-Probe' }], medical_clearance: 'ja', prefs: { floor: true, impact: false } });
	tipsState.set({ v: 1, on: true, seen: { shoulder_rise: { state: 'ok', first: '2026-12-01T00:00:00.000Z' } } });
	const after = toCsv(entries, catalog.exercises);
	assert.equal(after, before);
	assert.equal(after.split('\r\n')[0], CSV_HEADER.join(';'));
	assert.ok(!/Notiz-Probe|sitzend|Muskelaufbau|coach|tips/i.test(after.split('\r\n')[0]));
	assert.ok(!/Notiz-Probe|sitzend|gt2y|zuhause|kettlebell/i.test(after));
	assert.ok(!/BMI|Boden|floor|impact|Stoßbelastung/i.test(after), 'E6: ohne BMI und „Was fällt schwer?“');
	const { readFileSync } = await import('node:fs');
	assert.ok(!/ease\.js|\bbmi\b|easeOf/i.test(readFileSync(new URL('../../src/lib/stats.js', import.meta.url), 'utf8')));
	localStorage.clear();
});

test('Auswertungs-Cache gehört zum Konto, das ihn geladen hat', async () => {
	const login = (id) => pb.authStore.save('t', { id, collectionId: '_pb_users_auth_', collectionName: 'users' });
	const rows = { sessions: [{ id: 's1' }], set_logs: [], cardio_logs: [] };
	pb.collection = (c) => ({ getFullList: async () => rows[c] });
	login('u1');
	assert.equal((await loadStatsData()).sessions.length, 1);
	assert.equal(cachedStatsData().sessions.length, 1);
	pb.collection = () => ({ getFullList: async () => { throw new Error('offline'); } });
	assert.equal((await loadStatsData()).sessions.length, 1);
	login('u2');
	assert.deepEqual(cachedStatsData().sessions, []);
	assert.deepEqual((await loadStatsData()).sessions, []);
	pb.authStore.clear();
	assert.deepEqual(cachedStatsData().sessions, []);
	localStorage.clear();
});

test('Auswertungs-Cache: `at` = Beginn des Abrufs; eine später ankommende ältere Antwort überschreibt den neueren Stand nicht', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	const gates = [];
	let rows = { sessions: [], set_logs: [], cardio_logs: [] };
	pb.collection = (c) => ({ getFullList: async () => { const r = rows[c]; if (c === 'sessions') await new Promise((ok) => gates.push(ok)); return r; } });
	const first = loadStatsData(); // Abruf mitten im Upload: Einheit fehlt noch
	await new Promise((r) => setTimeout(r, 5));
	rows = { sessions: [{ id: 's1' }], set_logs: [], cardio_logs: [] };
	const t1 = Date.now();
	const second = loadStatsData(); // nach dem Upload
	await new Promise((r) => setTimeout(r, 0));
	gates[1](); // die neuere Antwort kommt zuerst
	const b = await second;
	assert.equal(b.sessions.length, 1);
	// `at` ist der Beginn dieses Abrufs: nicht vor seinem Start, nicht nach der Antwort (gleiche Millisekunde möglich)
	assert.ok(Date.parse(b.at) >= t1 && Date.parse(b.at) <= Date.now());
	gates[0]();
	const a = await first;
	assert.equal(a.sessions.length, 1, 'die ältere Antwort liefert den neueren Stand');
	assert.equal(cachedStatsData().sessions.length, 1);
	assert.equal(cachedStatsData().at, b.at);
	localStorage.clear();
	pb.authStore.clear();
});

test('Satzarten: Verlauf ohne Aufwärmsätze, Volumen mit Drop; nur Aufwärmen erscheint nicht', () => {
	const e = [
		{ started: '2026-11-20T17:00:00Z', pending: false, sets: [
			{ key: 'bp', kg: 30, reps: 10, type: 'warmup' },
			{ key: 'bp', kg: 60, reps: 14 },
			{ key: 'bp', kg: 60, reps: 12 },
			{ key: 'bp', kg: 45, reps: 8, type: 'drop' }
		] },
		{ started: '2026-11-22T17:00:00Z', pending: false, sets: [{ key: 'bp', kg: 30, reps: 10, type: 'warmup' }] }
	];
	assert.deepEqual(exerciseSeries(e, 'bp').map(({ kg, reps, maxReps, volume, sets }) => ({ kg, reps, maxReps, volume, sets })), [
		{ kg: 60, reps: 13, maxReps: 14, volume: 60 * 14 + 60 * 12 + 45 * 8, sets: 2 }
	]);
});

test('Satzarten vom Server und aus der Outbox: Felder je Satz, Altdaten als Arbeitssatz', () => {
	const data = { sessions: [{ id: 'a', kind: 'kraft', started: '2026-11-20T17:00:00Z' }], sets: [
		{ session: 'a', exercise: catalog.exercises.find((x) => x.key === 'bp').id, set_no: 1, kg: 30, reps: 10, type: 'warmup', failure: false, rpe: 0 },
		{ session: 'a', exercise: catalog.exercises.find((x) => x.key === 'bp').id, set_no: 2, kg: 60, reps: 12, type: '', failure: true, rpe: 10 }
	], cardio: [] };
	const outbox = [{ client_id: 'o', tplKey: 'gk', session: { kind: 'kraft', started: '2026-11-21T17:00:00Z' }, sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 12 }], cardio: [] }];
	const e = buildEntries(data, outbox, catalog);
	assert.deepEqual(e[0].sets.map((x) => [x.type, x.failure, x.rpe]), [['warmup', false, 0], ['', true, 10]]);
	assert.deepEqual(e[1].sets.map((x) => [x.type, x.failure, x.rpe]), [['', false, 0]]);
});

test('CSV: Satzart, RIR und Versagen hinten; Cardio-Zeilen leer', () => {
	const e = [{ started: '2026-12-01T17:00:00Z', name: 'Kraft A', phase: '', shoulder: 0, pending: false,
		sets: [
			{ key: 'bp', set_no: 1, kg: 30, reps: 10, seconds: 0, type: 'warmup', failure: false, rpe: 0 },
			{ key: 'bp', set_no: 2, kg: 60, reps: 12, seconds: 0, type: '', failure: false, rpe: 6 },
			{ key: 'bp', set_no: 3, kg: 45, reps: 8, seconds: 0, type: 'drop', failure: true, rpe: 10 },
			{ key: 'bp', set_no: 4, kg: 60, reps: 11, seconds: 0, type: '', failure: false, rpe: 9 }
		], cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20 }] }];
	const lines = toCsv(e, catalog.exercises).split('\r\n');
	assert.deepEqual(lines.slice(1, 6).map((l) => l.split(';').slice(-13, -10)), [['Aufwärmen', '', ''], ['Arbeitssatz', '4+', ''], ['Drop', '0', 'ja'], ['Arbeitssatz', '1', ''], ['', '', '']]);
	assert.ok(lines.slice(1, 6).every((l) => l.split(';').slice(-10, -4).every((x) => x === '')), 'Strecke, Intensität und Cardio-Werte leer');
	// L-E06: letzte Spalte „Bezug“ der kg je Satz (hier nur „kg“), bei Cardio leer
	assert.deepEqual(lines.slice(1, 6).map((l) => l.split(';').at(-4)), ['kg', 'kg', 'kg', 'kg', '']);
	assert.ok(lines.slice(1, 6).every((l) => l.split(';').length === CSV_HEADER.length));
});

test('buildEntries: Routine, geplante Sätze, Vorbereitung und plan_trace für „Plan aktualisieren“', () => {
	const own = { id: 'own_gk', key: 'gk.u.u1', name: 'Ganzkörper · Kraft', kind: 'kraft', user: 'u1' };
	const cat = { exercises: catalog.exercises, templates: [...catalog.templates, own] };
	const trace = { v: 1, rv: '2026-11-30 10:00:00.000Z', skip: ['prep'], swaps: [{ item: 'kraft-bp-0', from: 'bp', to: 'gs' }] };
	const d = {
		sessions: [
			{ id: 'a', template: own.id, kind: 'kraft', started: '2026-11-30T17:00:00Z', sets_planned: 14, prep_done: ['ar', 'pa'], plan_trace: trace },
			{ id: 'b', template: '', kind: 'kraft', started: '2026-12-01T17:00:00Z', plan_trace: null }
		],
		sets: [],
		cardio: []
	};
	const pend = [
		{ client_id: 'p1', tplId: own.id, tplKey: own.key, session: { kind: 'kraft', started: '2026-12-02T17:00:00Z', sets_planned: 12, prep_done: [], plan_trace: { v: 1, budget: { minutes: 45, from: 61, to: 45 } } }, sets: [], cardio: [] },
		{ client_id: 'p2', tplKey: 'gk', session: { kind: 'kraft', started: '2026-12-03T17:00:00Z' }, sets: [], cardio: [] }
	];
	const e = buildEntries(d, pend, cat);
	assert.deepEqual(e.map((x) => [x.id, x.template, x.setsPlanned, x.prepDone, x.planTrace]), [
		['a', own.id, 14, ['ar', 'pa'], trace],
		['b', '', 0, [], null],
		['p1', own.id, 12, [], { v: 1, budget: { minutes: 45, from: 61, to: 45 } }],
		['p2', gk.id, 0, [], null] // alter Eintrag: Vorlage über den Schlüssel, Spur unbekannt
	]);
	// nie im CSV
	const csv = toCsv(e, catalog.exercises);
	assert.ok(!/plan_trace|planTrace|2026-11-30 10:00|kraft-bp-0|prep/.test(csv));
	assert.ok(!CSV_HEADER.some((h) => /plan|trace|tausch|budget/i.test(h)));
});

test('Auswertungs-Daten laden plan_trace, template, sets_planned und prep_done mit', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	const asked = {};
	pb.collection = (c) => ({ getFullList: async (o) => { asked[c] = o.fields.split(','); return []; } });
	await loadStatsData();
	for (const f of ['template', 'sets_planned', 'prep_done', 'plan_trace']) assert.ok(asked.sessions.includes(f), f);
	pb.authStore.clear();
	localStorage.clear();
});

test('P4-2: buildActivities – Server, Warteschlange, eben hochgeladen; wartende gewinnen; alter Cache ohne Feld', () => {
	const srv = [
		{ id: 'r1', client_id: 'a1', started: '2026-11-24 17:00:00.000Z', duration_min: 45, type: 'rad', intensity: 'mittel', km: 14.5 },
		{ id: 'r2', client_id: 'a2', started: '2026-11-25 07:00:00.000Z', duration_min: 30, type: 'gehen', intensity: 'leicht', km: 0 }
	];
	const queue = [
		{ client_id: 'a2', started: '2026-11-25T07:00:00.000Z', duration_min: 40, type: 'gehen', intensity: 'mittel', km: 0, note: 'Notiz-Probe', error: '' },
		{ client_id: 'a3', started: '2026-11-23T12:00:00.000Z', duration_min: 20, type: 'sonstiges', intensity: 'leicht', km: 0, note: '', error: '' }
	];
	const up = [{ id: 'r4', client_id: 'a4', started: '2026-11-26 18:00:00.000Z', duration_min: 60, type: 'laufen', intensity: 'anstrengend', km: 10 }, srv[0]];
	const a = buildActivities({ activities: srv }, queue, up);
	assert.deepEqual(a.map((x) => [x.id, x.duration, x.counts, x.pending]), [
		['a3', 20, false, true], ['r1', 45, true, false], ['a2', 40, true, true], ['r4', 60, true, false]
	]);
	assert.ok(!JSON.stringify(a).includes('Notiz-Probe'), 'keine Notiz');
	assert.deepEqual(buildActivities({ sessions: [] }), []);
	assert.deepEqual(buildActivities(undefined, undefined), []);
	assert.deepEqual(buildActivities({ activities: [{ id: 'x', started: 'kaputt', duration_min: 5, type: 'rad', intensity: 'mittel' }] }), []);
});

test('P4-2: Wochenübersicht mit Aktivitäten – zählende Minuten gehen in die Ausdauer (seit 7. 12. 2026); ohne Option gleich wie vorher', () => {
	const now = new Date('2026-11-27T12:00:00Z');
	const goal = { kraft: 2, zone2: 56 };
	const before = weekSummary(entries, { goal, now, weeks: 3 });
	assert.equal(JSON.stringify(weekSummary(entries, { goal, now, weeks: 3, activities: undefined })), JSON.stringify(before));
	assert.ok(!('outside' in before[2]) && !('outsideCount' in before[2]));
	const acts = buildActivities({ activities: [
		{ id: 'r1', client_id: 'a1', started: '2026-11-24T17:00:00Z', duration_min: 45, type: 'rad', intensity: 'mittel' },
		{ id: 'r2', client_id: 'a2', started: '2026-11-25T07:00:00Z', duration_min: 30, type: 'gehen', intensity: 'leicht' }, // zählt nicht
		{ id: 'r3', client_id: 'a3', started: '2026-11-05T07:00:00Z', duration_min: 90, type: 'wandern', intensity: 'mittel' } // vor dem Fenster
	] }, [{ client_id: 'a9', started: '2026-11-18T07:00:00Z', duration_min: 25, type: 'laufen', intensity: 'mittel' }]);
	const w = weekSummary(entries, { goal, now, weeks: 3, activities: acts });
	assert.deepEqual(w.map(({ kraft, bonus, zone2, warm, total, load, soll, kraftSoll, pending, outside, outsideCount }) => ({ kraft, bonus, zone2, warm, total, load, soll, kraftSoll, pending, outside, outsideCount })), [
		{ kraft: 0, bonus: 0, zone2: 0, warm: 0, total: 0, load: 0, soll: 56, kraftSoll: 2, pending: false, outside: 0, outsideCount: 0 },
		{ kraft: 2, bonus: 1, zone2: 88, warm: 0, total: 88, load: 0, soll: 56, kraftSoll: 2, pending: true, outside: 25, outsideCount: 1 },
		{ kraft: 1, bonus: 3, zone2: 138, warm: 0, total: 138, load: 0, soll: 56, kraftSoll: 2, pending: true, outside: 45, outsideCount: 2 }
	]);
	// Kraft, Soll und Trainingslast bleiben ohne Aktivitäten; die Ausdauer wächst genau um die zählenden Minuten
	assert.deepEqual(w.map((k) => [k.kraft, k.soll, k.load, k.rated]), before.map((k) => [k.kraft, k.soll, k.load, k.rated]));
	assert.deepEqual(w.map((k) => k.zone2 - k.outside), before.map((k) => k.zone2));
});

test('P4-2: CSV – Aktivität als Zeile „Sonstige Aktivität“, Strecke und Intensität hinten, ohne Notiz', () => {
	assert.deepEqual(CSV_HEADER.slice(-10), ['Strecke km', 'Intensität', 'Stufe', 'U/min', 'Schritte/min', 'Schritte', 'Bezug', 'kcal', 'Höhenmeter', 'Stockwerke']);
	assert.deepEqual(CSV_HEADER.slice(0, 22), ['Datum', 'Einheit', 'Phase', 'Typ', 'Übung / Gerät', 'Satz', 'kg', 'Wdh', 'Minuten', 'Schulter', 'Status', 'km/h', 'Steigung %', 'Watt', 'Ø Puls', 'Anstrengung', 'Puls Ø Einheit', 'Puls max Einheit', 'Sekunden', 'Satzart', 'RIR', 'Versagen']);
	const acts = buildActivities({ activities: [{ id: 'r1', client_id: 'a1', started: '2026-11-24T17:00:00Z', duration_min: 45, type: 'rad', intensity: 'mittel', km: 14.5, avg_hr: 142, note: 'Notiz-Probe' }] },
		[{ client_id: 'a2', started: '2026-11-30T07:00:00Z', duration_min: 30, type: 'schwimmen', intensity: 'leicht', km: 0.75, note: 'Notiz-Probe' }]);
	const lines = toCsv(entries.slice(1, 3), catalog.exercises, acts).split('\r\n');
	assert.equal(lines[0], CSV_HEADER.join(';'));
	assert.ok(lines.slice(1, -1).every((l) => l.split(';').length === CSV_HEADER.length));
	const out = lines.filter((l) => l.includes(';Sonstige Aktivität;'));
	assert.deepEqual(out, [
		'24.11.2026;;;Sonstige Aktivität;Radfahren;;;;45;;;;;;142;;;;;;;;14,5;mittel;;;;;;;;',
		'30.11.2026;;;Sonstige Aktivität;Schwimmen;;;;30;;nicht hochgeladen;;;;;;;;;;;;0,75;leicht;;;;;;;;'
	]);
	// chronologisch zwischen den Einheiten (19.11., 23.11., dann 24.11., 30.11.)
	assert.deepEqual(lines.slice(1, -1).map((l) => l.slice(0, 10)), ['19.11.2026', '19.11.2026', '19.11.2026', '23.11.2026', '23.11.2026', '23.11.2026', '24.11.2026', '30.11.2026']);
	assert.ok(!/Notiz-Probe/.test(lines.join('\n')));
	// ohne Aktivitäten: gleiche Zeilen wie mit leerer Liste
	assert.equal(toCsv(entries, catalog.exercises), toCsv(entries, catalog.exercises, []));
});

test('P4-2: Auswertungs-Daten laden Aktivitäten ohne Notiz; Fehler nur dort lässt den Rest online', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	const asked = {};
	pb.collection = (c) => ({ getFullList: async (o) => { asked[c] = o.fields.split(','); return c === 'activities' ? [{ id: 'r1', started: '2026-11-24T17:00:00Z', duration_min: 45, type: 'rad', intensity: 'mittel' }] : []; } });
	const d = await loadStatsData();
	assert.ok(!asked.activities.includes('note'));
	assert.deepEqual(asked.activities, ['id', 'started', 'duration_min', 'type', 'intensity', 'km', 'avg_hr', 'client_id']);
	assert.equal(d.activities.length, 1);
	assert.equal(cachedStatsData().activities.length, 1);
	pb.collection = (c) => ({ getFullList: async () => { if (c === 'activities') throw new Error('nur hier'); return []; } });
	const d2 = await loadStatsData();
	assert.equal(d2.offline, false);
	assert.equal(d2.activities.length, 1, 'letzter Stand bleibt');
	pb.authStore.clear();
	localStorage.clear();
});

test('loadAverage: Ø nur über abgeschlossene Wochen mit Anstrengung, Beschriftung aus der echten Anzahl', () => {
	const wk = (d, load, rated) => ({ start: new Date(2026, 10, d), load, rated });
	const now = wk(30, 500, 1); // laufende Woche zählt nie
	// erst eine abgeschlossene Woche seit der ersten Einheit: kein Schnitt
	assert.deepEqual(loadAverage([wk(16, 0, 0), wk(23, 840, 2), now], new Date(2026, 10, 23)), { avg: 0, n: 0 });
	// zwei Wochen: „Ø 2 Wochen“, nicht „Ø 4 Wochen“
	assert.deepEqual(loadAverage([wk(16, 600, 1), wk(23, 800, 2), now], new Date(2026, 10, 16)), { avg: 700, n: 2 });
	// Woche ohne Anstrengungsangabe drückt den Schnitt nicht
	assert.deepEqual(loadAverage([wk(2, 900, 1), wk(9, 0, 0), wk(16, 600, 1), wk(23, 900, 1), now]), { avg: 800, n: 3 });
	// höchstens die letzten 4 abgeschlossenen Wochen
	assert.equal(loadAverage([wk(26 - 35, 9999, 1), wk(2, 400, 1), wk(9, 400, 1), wk(16, 400, 1), wk(23, 400, 1), now]).avg, 400);
	assert.deepEqual(loadAverage([now]), { avg: 0, n: 0 });
});

test('CSV und Auswertung: ohne Schlüsseldaten und verschlüsselte Felder (F-E5)', async () => {
	const { pb } = await import('../../src/lib/pb.js');
	const before = toCsv(entries, catalog.exercises);
	pb.authStore.save('t', { id: 'u1', created: '2025-11-27 09:00:00.000Z', e2e_on: true, crypt: { v: 1, kid: '0011223344556677' }, enc_body_log: { v: 1, kid: '0011223344556677', iv: 'aaaaaaaaaaaaaaaa', ct: 'Geheim-Probe' } });
	const after = toCsv(entries, catalog.exercises);
	assert.equal(after, before);
	assert.ok(!/enc_|crypt|e2e_on|Geheim-Probe/.test(after));
	pb.authStore.clear();
	const { readFileSync } = await import('node:fs');
	for (const f of ['stats.js', 'csv.js', 'body.js']) {
		assert.ok(!/\benc_|\bcrypt\b|e2e_on|from '\.\/(vault|vaultKey|vaultSetup)\.js'/.test(readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8')), f);
	}
	localStorage.clear();
});

test('weekMet: jeder Teil mit Soll erreicht, ohne Soll nie (Paket 3 A20, Erfolge EF-1)', () => {
	const w = (kraft, kraftSoll, zone2, soll) => ({ kraft, kraftSoll, zone2, soll });
	assert.equal(weekMet(w(2, 2, 40, 40)), true);
	assert.equal(weekMet(w(3, 2, 55, 40)), true);
	assert.equal(weekMet(w(2, 2, 39, 40)), false, 'Zone 2 fehlt');
	assert.equal(weekMet(w(1, 2, 40, 40)), false, 'Kraft fehlt');
	assert.equal(weekMet(w(2, 2, 0, 0)), true, 'nur Kraft-Soll');
	assert.equal(weekMet(w(0, 0, 20, 20)), true, 'nur Zone-2-Soll');
	assert.equal(weekMet(w(2, 0, 30, 0)), false, 'ohne Soll gibt es nichts zu erfüllen');
	assert.equal(weekMet(null), false);
	assert.equal(weekMet(undefined), false);
});

test('streakFor: Serie über alle Wochen seit der ersten Einheit, nicht nur die 8 der Wochentabelle (Erfolge EF-1)', () => {
	const now = new Date(2026, 11, 9, 12); // Mittwoch
	const mon = weekStart(now);
	const day = (weeksBack, d) => { const x = new Date(mon); x.setDate(x.getDate() - weeksBack * 7 + d); x.setHours(17); return x.toISOString(); };
	// 12 Wochen mit je 2 Krafteinheiten (Soll 2), die laufende Woche noch offen
	const entries = [];
	for (let i = 12; i >= 1; i--) entries.push({ started: day(i, 0), kind: 'kraft', cardio: [] }, { started: day(i, 2), kind: 'kraft', cardio: [] });
	const goal = { kraft: 2, zone2: 0 };
	assert.equal(streakSpan(entries, now), 13);
	assert.equal(streakSpan([], now), 1);
	assert.equal(weekStreak(weekSummary(entries, { goal, now })), 7, 'das Fenster von 8 Wochen (inkl. der laufenden) allein kappt die Serie');
	assert.equal(streakFor(entries, { goal, now }), 12);
	// eine pausierte, verfehlte Woche in der Mitte bricht sie nicht
	const gap = entries.filter((e) => !(e.started === day(5, 0) || e.started === day(5, 2)));
	assert.equal(streakFor(gap, { goal, now }), 4);
	const key = weekStart(new Date(day(5, 0))).getTime();
	assert.equal(streakFor(gap, { goal, now, paused: (w) => w.start.getTime() === key }), 11);
	assert.equal(streakFor([], { goal, now }), 0);
});

test('knownEntries: eben hochgeladene Einheit zählt, solange der Stand sie nicht kennen kann (A18)', async () => {
	const { readFileSync } = await import('node:fs');
	const catalog = { exercises: [{ id: 'e1', key: 'bp' }], templates: [] };
	const up = { client_id: 'c1', sessionId: 's1', uploadedAt: '2026-03-03T11:00:00.000Z', tplKey: 'x', session: { kind: 'kraft', started: '2026-03-03T10:00:00.000Z' }, sets: [{ key: 'bp', kg: 60, reps: 10, set_no: 1 }], cardio: [] };
	const old = { at: '2026-03-03T09:00:00.000Z', sessions: [], sets: [], cardio: [] };
	const now = Date.parse('2026-03-03T12:00:00.000Z');
	const list = knownEntries(old, catalog, { outbox: [], uploaded: [up], now });
	assert.equal(list.length, 1);
	assert.equal(list[0].id, 's1');
	assert.equal(list[0].pending, false);
	// neuerer Stand kennt sie selbst
	assert.equal(knownEntries({ ...old, at: '2026-03-03T11:30:00.000Z' }, catalog, { outbox: [], uploaded: [up], now }).length, 0);
	// alle Stellen, die Einheiten für Bestwert, Verlauf, Mitteilungen, Tipps, „Letztes Mal“ beim Nachtragen, Plan
	// aktualisieren, Planvorschlag, „Zuletzt genutzt“ und den CSV-Export bauen, nehmen sie mit
	const files = [
		'src/routes/einheit/+page.svelte', 'src/routes/verlauf/+page.svelte', 'src/lib/localNotify.js', 'src/lib/tips.js',
		'src/routes/einheiten/bearbeiten/+page.svelte', 'src/routes/plan/+page.svelte', 'src/routes/plan/aktualisieren/+page.svelte',
		'src/routes/plan/routine/+page.svelte', 'src/routes/willkommen/+page.svelte', 'src/lib/DataExport.svelte'
	];
	for (const f of files) {
		// Seiten samt ihren Teilen (der Abschluss der Einheit rechnet in FinishView)
		const dir = /^src\/routes\/(verlauf|plan|plan\/routine|willkommen)\/\+page/.exec(f)?.[1];
		const src = f === 'src/routes/einheit/+page.svelte' ? einheitSource() : dir ? pageSource(dir) : readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
		assert.ok(!/buildEntries\([^;]*readOutbox\(\)/.test(src) && !/buildEntries\(data, outbox, catalog\)/.test(src), f);
		assert.ok(src.includes('knownEntries('), f);
	}
});

test('Leere Einheit zählt in keiner Woche (weekSummary, Ringe, „Woche geschafft“, Serie), gleiche Fälle wie Go', async () => {
	const { countsFor } = await import('../../src/lib/stats.js');
	const { readFileSync } = await import('node:fs');
	const cases = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/session_counts.json', import.meta.url), 'utf8'));
	for (const c of cases) {
		const e = { kind: c.kind, duration: c.duration, sets: Array.from({ length: c.workSets }, () => ({ type: '' })), cardio: c.cardio ? [{ minutes: c.cardio }] : [] };
		assert.equal(!!countsFor(e), c.counts, c.note);
	}
	const now = new Date('2026-11-27T12:00:00Z');
	const full = { started: '2026-11-24T16:00:00Z', kind: 'kraft', duration: 60, rpe: 7, sets: [{ type: '' }], cardio: [{ minutes: 20, role: 'main' }] };
	const empty = { started: '2026-11-25T16:00:00Z', kind: 'kraft', duration: 3, rpe: 0, sets: [{ type: 'warmup' }], cardio: [{ minutes: 2, role: 'main' }] };
	const [w] = weekSummary([full, empty], { goal: { kraft: 2, zone2: 20 }, now, weeks: 1 });
	assert.equal(w.kraft, 1);
	assert.equal(w.zone2, 20);
	assert.equal(weekMet(w), false);
	const [b] = weekSummary([{ ...empty, kind: 'ausdauer' }], { goal: { kraft: 2, zone2: 20 }, now, weeks: 1 });
	assert.equal(b.bonus, 0);
});

test('fmtDate zeigt Tag und Monat ohne führende Null (das CSV prüft der Test oben)', () => {
	assert.equal(fmtDate(new Date(2026, 11, 1)), '1.12.2026');
	assert.equal(fmtDate(new Date(2026, 2, 7)), '7.3.2026');
});

test('enduranceMet: gerundet wie die Anzeige, eine Regel für Woche und Monatsaufgabe (LOG2-05)', async () => {
	const { enduranceMet } = await import('../../src/lib/stats.js');
	assert.equal(enduranceMet({ zone2: 59.6, soll: 60 }), true);
	assert.equal(enduranceMet({ zone2: 59.4, soll: 60 }), false);
	assert.equal(enduranceMet({ zone2: 60, soll: 60.4 }), true);
	assert.equal(enduranceMet(null), true, 'ohne Soll nichts zu erreichen; weekMet prüft das Soll selbst');
});
