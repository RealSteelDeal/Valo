// „Einheiten übernehmen“: Exportdateien von Strong und Hevy lesen, zuordnen, aufbereiten (appImport.js, appImportNames.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, csvNum, parseDate, parseDuration, readExport, importNames, suggestTargets, importIds, buildRecords, importedGroups, perDumbbell } from '../../src/lib/appImport.js';
import { ALIASES, nameKey } from '../../src/lib/appImportNames.js';
import { EXERCISE_NAMES } from '../../src/lib/exerciseNames.js';
import { ACTIVITIES } from '../../src/lib/cardio.js';
import { isImported, appOf } from '../../src/lib/importMark.js';

const EX = [
	{ id: 'e1', key: 'lh_bank', name: 'Bankdrücken (Langhantel)', kind: 'kraft', tracking: 'weight_reps', load_ref: 'total' },
	{ id: 'e2', key: 'kc', name: 'Kurzhantel-Curls', kind: 'kraft', tracking: 'weight_reps', load_ref: 'per_dumbbell' },
	{ id: 'e3', key: 'plk', name: 'Unterarmstütz (Plank)', kind: 'kraft', tracking: 'time' },
	{ id: 'e4', key: 'eg_klimmzug', name: 'Klimmzüge', kind: 'kraft', tracking: 'bodyweight' },
	{ id: 'e5', key: 'kz', name: 'Unterstützte Klimmzüge', kind: 'kraft', tracking: 'assisted' },
	{ id: 'e6', key: 'ru', name: 'Rudern am Kabel, neutral', kind: 'kraft', tracking: 'weight_reps' },
	{ id: 'e7', key: 'bp', name: 'Beinpresse', kind: 'kraft', tracking: 'weight_reps', archived: true },
	{ id: 'e8', key: 'own1', name: 'Zercher Squat', kind: 'kraft', tracking: 'weight_reps', user: 'u1' }
];
const auto = (file) => Object.fromEntries(importNames(file, EX).map((r) => [r.name, r.target]));
const build = (file, opts = {}) => buildRecords(file, { exercises: EX, targets: auto(file), now: new Date(2027, 0, 1), ...opts });

const STRONG_OLD = `Date,Workout Name,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE,Workout Duration
2026-03-02 07:05:00,"Upper A","Bench Press (Barbell)",W,40,10,,,,"Gut, locker",,1h 5m
2026-03-02 07:05:00,"Upper A","Bench Press (Barbell)",1,80,5,,,"Griff enger",,8,1h 5m
2026-03-02 07:05:00,"Upper A","Bench Press (Barbell)",Rest Timer,,,,120,,,,1h 5m
2026-03-02 07:05:00,"Upper A","Bench Press (Barbell)",F,82.5,4,,,,,9.5,1h 5m
2026-03-02 07:05:00,"Upper A","Bench Press (Barbell)",D,60,8,,,,,,1h 5m
2026-03-02 07:05:00,"Upper A","Plank",1,0,0,,45,,,,1h 5m
2026-03-02 07:05:00,"Upper A","Treadmill",1,0,0,2,1200,,,,1h 5m
2026-03-04 18:30:00,"Legs","Leg Press",1,120,10,,,,,,45m`;
const STRONG_624 = `"Workout #";"Date";"Workout Name";"Duration (sec)";"Exercise Name";"Set Order";"Weight (kg)";"Reps";"RPE";"Distance (meters)";"Seconds";"Notes";"Workout Notes"
"1";"2026-03-02 07:05:00";"Upper A";"3900";"Bench Press (Barbell)";"1";"61.23492";"5";"";"";"";"";""
"1";"2026-03-02 07:05:00";"Upper A";"3900";"Running (Treadmill)";"1";"0";"0";"";"3000";"1200";"";""`;
const STRONG_UNIT = `Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps;RPE;Distance;Distance Unit;Seconds;Notes;Workout Notes;Workout Duration
2026-03-02 07:05:00;Upper;Bicep Curl (Dumbbell);1;40;lbs;12;;;;;;;58m
2026-03-02 07:05:00;Upper;Running;1;;;;;1;mi;600;;;58m`;
const HEVY = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Push","6 Sep 2026, 18:00","6 Sep 2026, 19:05","","Bench Press (Barbell)",,"",0,"warmup",95,10,,,
"Push","6 Sep 2026, 18:00","6 Sep 2026, 19:05","","Bench Press (Barbell)",,"",1,"failure",100,3,,,10
"Push","6 Sep 2026, 18:00","6 Sep 2026, 19:05","","Pull Up (Assisted)",,"",0,"normal",20,8,,,
"Push","6 Sep 2026, 18:00","6 Sep 2026, 19:05","","Treadmill",,"",0,"normal",,,1,600,`;

test('CSV: Trennzeichen, Anführungszeichen, Umbruch im Feld, BOM und CRLF', () => {
	assert.deepEqual(parseCsv('\uFEFFa;b\r\n"x;1";"sagt ""ja""\nzweite Zeile"\r\n\r\n'), [['a', 'b'], ['x;1', 'sagt "ja"\nzweite Zeile']]);
	assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
	assert.deepEqual(parseCsv('"a, b",c\n1,2'), [['a, b', 'c'], ['1', '2']]);
});

test('Zahlen mit Punkt und Komma', () => {
	for (const [v, n] of [['82,5', 82.5], ['82.5', 82.5], ['1,234.5', 1234.5], ['1.234,5', 1234.5], ['', 0], ['x', 0], ['-20', -20]]) assert.equal(csvNum(v), n, v);
});

test('Datum beider Apps als Ortszeit, auch mit deutschen Monaten und AM/PM', () => {
	const is = (v, ...p) => assert.equal(+parseDate(v), +new Date(...p), v);
	is('2026-03-02 07:05:09', 2026, 2, 2, 7, 5, 9);
	is('6 Sep 2026, 18:00', 2026, 8, 6, 18, 0);
	is('6 Sept. 2026, 18:00', 2026, 8, 6, 18, 0);
	is('6. März 2026, 08:00', 2026, 2, 6, 8, 0);
	is('1 Okt. 2026, 08:00', 2026, 9, 1, 8, 0);
	is('Dec 24, 2026, 6:05 PM', 2026, 11, 24, 18, 5);
	is('24 Dec 2026, 12:05\u202fAM', 2026, 11, 24, 0, 5);
	for (const v of ['', 'gestern', '2026-02-31 10:00:00', '6 Xyz 2026, 18:00', '2026-03-02 27:00:00']) assert.equal(parseDate(v), null, v);
});

test('Dauer von Strong', () => {
	for (const [v, n] of [['3900', 65], ['1h 5m', 65], ['58m', 58], ['0h 45m', 45], ['45s', 1], ['1:05:00', 65], ['', 0], ['2h', 120]]) assert.equal(parseDuration(v), n, v);
});

test('Strong ohne Einheit: Sätze, Arten, Pausenzeilen und Nachfrage nach kg oder lb', () => {
	const f = readExport(STRONG_OLD);
	assert.equal(f.app, 'strong');
	assert.equal(f.needsUnit, true);
	assert.deepEqual(f.workouts.map((w) => [w.title, w.minutes, w.sets.length]), [['Upper A', 65, 6], ['Legs', 45, 1]]);
	assert.deepEqual(f.workouts[0].sets.slice(0, 4).map((s) => [s.type, s.failure, s.kg, s.reps, s.rpe]), [['warmup', false, 40, 10, 0], ['', false, 80, 5, 8], ['', true, 82.5, 4, 9.5], ['drop', false, 60, 8, 0]]);
});

test('Strong 6.2.4 und mit Einheit je Zeile: keine Nachfrage, Meter und Meilen', () => {
	const f = readExport(STRONG_624);
	assert.equal(f.needsUnit, false);
	const r = build(f).records[0];
	assert.equal(r.session.duration_min, 65);
	assert.equal(r.sets[0].kg, 61.23);
	assert.deepEqual(r.cardio, [{ phase: 'ausdauer', role: 'main', device: 'laufband_laufen', minutes: 20, distance_km: 3 }]);
	const u = readExport(STRONG_UNIT);
	assert.equal(u.needsUnit, false);
	const x = build(u).records[0];
	assert.equal(x.sets[0].kg, 18.14);
	assert.equal(x.cardio[0].distance_km, 1.61);
});

test('Hevy: Arten, Gegengewicht, Ausdauer, Dauer aus Anfang und Ende', () => {
	const f = readExport(HEVY);
	assert.equal(f.app, 'hevy');
	const r = build(f).records[0];
	assert.deepEqual(r.sets.map((s) => [s.key, s.set_no, s.kg, s.reps, s.type, s.failure, s.rpe]), [['lh_bank', 1, 95, 10, 'warmup', false, 0], ['lh_bank', 2, 100, 3, '', true, 10], ['kz', 1, 20, 8, '', false, 0]]);
	assert.equal(r.session.duration_min, 65);
	assert.equal(r.session.client_id, 'imp-hevy-20260906180000');
	// 1 km in 10 min = 6 km/h: gegangen
	assert.equal(r.cardio[0].device, 'laufband_gehen');
});

test('Fremde und leere Dateien: deutscher Grund', () => {
	for (const t of ['', 'Name;Alter\nA;3', '{"a":1}', 'Datum,Übung\n1,2']) assert.throws(() => readExport(t), (e) => e.code === 'import_file' && /Strong oder Hevy/.test(e.message));
	assert.throws(() => readExport(STRONG_OLD.split('\n')[0]), /keine Einheit/);
	assert.throws(() => readExport(STRONG_OLD.split('\n')[0] + '\nmorgen,A,Plank,1,0,0,,45,,,,5m'), /kein Datum/);
	assert.equal(readExport(STRONG_OLD + '\nmorgen,A,Plank,1,0,0,,45,,,,5m').badRows, 1);
});

test('Namensliste: jedes Ziel gibt es, kein Name zeigt auf zwei Ziele', () => {
	const seen = {};
	for (const a of ALIASES) {
		if (a.target.startsWith('c:')) assert.ok(ACTIVITIES.some((x) => x.key === a.target.slice(2)), a.target);
		else assert.ok(EXERCISE_NAMES[a.target], a.target);
		assert.ok(!seen[a.key] || seen[a.key] === a.target, `${a.name}: ${seen[a.key]} und ${a.target}`);
		seen[a.key] = a.target;
	}
	assert.equal(nameKey('Bench Press - Close Grip (Barbell)'), nameKey('bench press close-grip barbell'));
});

test('Zuordnen: Namensliste, eigener Name, Archiviertes bleibt offen, häufigster Satz', () => {
	const file = readExport(STRONG_OLD.replace('Plank",1,0,0', 'Zercher Squat",1,60,8'));
	const names = importNames(file, EX);
	const by = Object.fromEntries(names.map((n) => [n.name, n]));
	assert.equal(by['Bench Press (Barbell)'].target, 'lh_bank');
	assert.equal(by['Zercher Squat'].target, 'own1');
	assert.equal(by['Leg Press'].target, '', 'archivierte Übung');
	assert.deepEqual(by['Leg Press'].usual, { kg: 120, unit: '', reps: 10, seconds: 0 });
	assert.equal(names[0].name, 'Bench Press (Barbell)');
	assert.ok(suggestTargets('Seated Row Wide Grip (Cable)', EX).includes('ru'));
	assert.ok(suggestTargets('Outdoor Running', EX, true).some((t) => t.startsWith('c:')));
	assert.ok(!suggestTargets('Running Row', EX).some((t) => t.startsWith('c:')), 'mit Wiederholungen kein Ausdauer-Gerät');
	assert.deepEqual(suggestTargets('Xyz', EX), []);
});

test('Einheit: wie nachgetragen, Sätze fortlaufend, Notizen mit Übung, nicht Zugeordnetes fehlt', () => {
	const out = build(readExport(STRONG_OLD));
	assert.equal(out.records.length, 1, 'Legs hat nur die archivierte Beinpresse');
	assert.equal(out.empty, 1);
	const { session, sets, cardio } = out.records[0];
	assert.deepEqual(sets.map((s) => [s.key, s.set_no, s.seconds]), [['lh_bank', 1, 0], ['lh_bank', 2, 0], ['lh_bank', 3, 0], ['lh_bank', 4, 0], ['plk', 1, 45]]);
	assert.equal(session.kind, 'kraft');
	assert.equal(session.title, 'Upper A');
	assert.equal(session.note, 'Gut, locker\nBankdrücken (Langhantel): Griff enger');
	assert.equal(session.shoulder_none, true);
	assert.equal(session.started, new Date(2026, 2, 2, 7, 5).toISOString());
	assert.equal(new Date(session.ended) - new Date(session.started), 65 * 60000);
	assert.equal(session.volume_kg, 80 * 5 + 82.5 * 4 + 60 * 8);
	assert.equal(cardio[0].distance_km, 2);
	assert.equal(out.sets, 5);
	assert.equal(build(readExport(STRONG_OLD), { unit: 'lb' }).records[0].cardio[0].distance_km, 3.22);
});

test('Kurzhanteln: beide zusammen wird halbiert, Langhantel bleibt', () => {
	const f = readExport(STRONG_UNIT.replace('lbs', 'kg') + '\n2026-03-02 07:05:00;Upper;Bench Press (Barbell);1;80;kg;5;;;;;;;58m');
	assert.deepEqual(build(f).records[0].sets.map((s) => s.kg), [40, 80]);
	const both = build(f, { bothDumbbells: true }).records[0];
	assert.deepEqual(both.sets.map((s) => s.kg), [20, 80]);
	assert.equal(both.session.volume_kg, 20 * 12 * 2 + 400);
});

test('Noch einmal dieselbe Datei: bekannt; zeitgleiche Einheiten in Valo bleiben stehen', () => {
	const f = readExport(HEVY);
	const [r] = build(f).records;
	const known = build(f, { existing: [{ id: 's', client_id: r.session.client_id, started: r.session.started, duration_min: 65 }] });
	assert.deepEqual([known.records.length, known.known, known.overlap], [0, 1, 0]);
	const at = (min, client_id = '') => build(f, { existing: [{ id: 's', client_id, started: new Date(+new Date(r.session.started) + min * 60000).toISOString(), duration_min: 30 }] });
	assert.equal(at(30).overlap, 1);
	assert.equal(at(-60).overlap, 0);
	assert.equal(at(0, r.session.client_id + '-teil').records.length, 1, 'angefangene Einheit zählt nicht als vorhanden');
});

test('Grenzen: unbrauchbare Sätze zählen als verloren, vergessener Timer und Zukunft', () => {
	const line = (rest, d = '2026-03-02 07:05:00') => `\n${d},X,${rest}`;
	const head = STRONG_OLD.split('\n')[0];
	const f = readExport(head + line('Bench Press (Barbell),1,80,5,,,,,,14h') + line('Bench Press (Barbell),2,80,0,,,,,,14h') + line('Bench Press (Barbell),3,5000,5,,,,,,14h') + line('Plank,1,0,10,,,,,,14h') + line('Bench Press (Barbell),1,80,5,,,,,,10m', '2030-01-01 10:00:00'));
	assert.equal(auto(f).Plank, '', 'Plank nur mit Wiederholungen: nicht von selbst');
	const out = build(f, { targets: { ...auto(f), Plank: 'plk' } });
	assert.equal(out.lostSets, 3);
	assert.deepEqual(out.lostBy, { 'Bench Press (Barbell)': 2, Plank: 1 });
	assert.equal(out.records.length, 1);
	assert.deepEqual([out.empty, out.future], [0, 1]);
	assert.equal(out.records[0].session.duration_min, 0);
});

test('Nur Ausdauer wird eine Ausdauer-Einheit; gleiche Startzeit bekommt eigene Kennung', () => {
	const f = readExport(STRONG_UNIT.split('\n').filter((l) => !l.includes('Curl')).join('\n'));
	assert.equal(build(f).records[0].session.kind, 'ausdauer');
	const d = new Date(2026, 0, 1, 8);
	assert.deepEqual(importIds('strong', [{ start: d }, { start: d }]), ['imp-strong-20260101080000', 'imp-strong-20260101080000-2']);
});

test('Übernommene Einheiten erkennen und je App zusammenfassen', () => {
	assert.equal(isImported('imp-hevy-1'), true);
	for (const v of ['', null, '20260101080000-abcd', 'imp-x-1']) assert.equal(isImported(v), false);
	assert.equal(appOf('imp-strong-1'), 'strong');
	const g = importedGroups([{ id: 'a', client_id: 'imp-strong-1', started: '2026-03-02 06:05:00.000Z' }, { id: 'b', client_id: 'x', started: '2026-03-02 06:05:00.000Z' }, { id: 'c', client_id: 'imp-strong-2', started: '2026-01-02 06:05:00.000Z' }]);
	assert.equal(g.length, 1);
	assert.deepEqual(g[0].ids, ['a', 'c']);
	assert.equal(g[0].from.getMonth(), 0);
});

test('Verwandtes nur als Vorschlag; Laufband ohne Einheit rechnet mit der Wahl; Notizzeile bleibt als Notiz', () => {
	const head = STRONG_OLD.split('\n')[0];
	const row = (rest) => `\n2026-03-02 07:05:00,X,${rest}`;
	const f = readExport(head + row('Chin Up,1,0,8,,,,,,30m') + row('Treadmill,1,0,0,2,1440,,,,30m') + row('Bench Press (Barbell),1,80,5,,,,,,30m') + row('Bench Press (Barbell),Note,,,,,Griff enger,,,30m'));
	assert.equal(auto(f)['Chin Up'], '');
	assert.equal(suggestTargets('Chin Up', EX)[0], 'eg_klimmzug');
	assert.equal(auto(f).Treadmill, 'c:laufband_gehen');
	assert.equal(importNames(f, EX, 'lb').find((n) => n.name === 'Treadmill').target, 'c:laufband_laufen');
	const [r] = build(f).records;
	assert.equal(r.sets.length, 1);
	assert.match(r.session.note, /Griff enger/);
	assert.equal(perDumbbell({ key: 'kh_konz', tracking: 'weight_reps', load_ref: 'per_dumbbell' }), false);
	assert.equal(perDumbbell(EX[1]), true);
});
