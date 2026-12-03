import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { withWeight, trend, bodyLog, logWeight, withEntry, withoutEntry, validLog, series, movingAverage, weeklyRate, goalForecast, bmi, bmiClass, waistToHeight, whtrClass, bodyCsv, profileFromLog } from '../../src/lib/body.js';
import { readProfile, profileField } from '../../src/lib/profile.js';
import { exNotes, noteFor, setNote, exerciseHistory } from '../../src/lib/exNotes.js';

beforeEach(() => {
	localStorage.clear();
	pb.collection = () => ({ update: async () => { throw new Error('offline'); }, getOne: async () => { throw new Error('offline'); } });
});

test('Gewicht: ein Eintrag je Tag, sortiert, Plausibilität, gerundet', () => {
	let log = withWeight([], 90.04, new Date(2026, 10, 2));
	log = withWeight(log, 89.5, new Date(2026, 10, 30));
	log = withWeight(log, 89.2, new Date(2026, 10, 30));
	log = withWeight(log, 15, new Date(2026, 11, 1));
	assert.deepEqual(log, [{ date: '2026-11-02', kg: 90 }, { date: '2026-11-30', kg: 89.2 }]);
});

test('Trend gegenüber vor 30 Tagen', () => {
	const log = [{ date: '2026-10-20', kg: 91 }, { date: '2026-11-01', kg: 90 }, { date: '2026-11-30', kg: 88.6 }];
	assert.deepEqual(trend(log, 30, new Date(2026, 10, 30)), { from: log[0], to: log[2], diff: -2.4 });
	assert.equal(trend(log.slice(0, 1)), null);
});

test('Offline gespeichert bleibt lokal und „dirty“', async () => {
	logWeight(88, new Date(2026, 11, 1));
	assert.deepEqual(bodyLog.get(), [{ date: '2026-12-01', kg: 88 }]);
	assert.equal(JSON.parse(localStorage.getItem('tl-body_log')).dirty, true);
	const sent = [];
	pb.collection = () => ({ update: async (id, d) => sent.push(d), getOne: async () => ({}) });
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	await bodyLog.sync(); // wartet ggf. den laufenden (offline gescheiterten) Versuch ab
	await bodyLog.sync();
	assert.deepEqual(sent, [{ body_log: [{ date: '2026-12-01', kg: 88 }] }]);
	assert.equal(JSON.parse(localStorage.getItem('tl-body_log')).dirty, false);
});

test('Notizen je Übung: setzen, leeren, gekürzt', () => {
	setNote('bp', '  Sitz Stufe 4  ');
	assert.equal(noteFor('bp'), 'Sitz Stufe 4');
	setNote('bp', ' ');
	assert.equal(noteFor('bp'), '');
	setNote('lz', 'x'.repeat(400));
	assert.equal(noteFor('lz').length, 300);
	assert.deepEqual(Object.keys(exNotes.get()), ['lz']);
});

test('Übungsverlauf: neueste zuerst, nur die Übung, Sätze sortiert', () => {
	const e = (started, sets, pending = false) => ({ started, pending, sets });
	const h = exerciseHistory([
		e('2026-11-20T16:00:00Z', [{ key: 'bp', set_no: 2, kg: 60, reps: 14 }, { key: 'bp', set_no: 1, kg: 60, reps: 15 }]),
		e('2026-11-27T16:00:00Z', [{ key: 'lz', set_no: 1, kg: 35, reps: 13 }]),
		e('2026-11-30T16:00:00Z', [{ key: 'bp', set_no: 1, kg: 62.5, reps: 12 }], true)
	], 'bp');
	assert.equal(h.length, 2);
	assert.equal(h[0].pending, true);
	assert.deepEqual(h[1].sets, [{ kg: 60, reps: 15 }, { kg: 60, reps: 14 }]);
});

test('Während des Hochladens geändert: die neue Fassung geht gleich hinterher', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	const sent = [];
	let release;
	const gate = new Promise((r) => (release = r));
	pb.collection = () => ({ update: async (id, d) => { sent.push(d.body_log.map((e) => e.kg)); if (sent.length === 1) await gate; }, getOne: async () => ({}) });
	logWeight(88, new Date(2026, 11, 1));
	logWeight(87, new Date(2026, 11, 2)); // läuft in den ersten, noch offenen Upload
	release();
	await bodyLog.sync();
	await bodyLog.sync();
	assert.deepEqual(sent.at(-1), [88, 87]);
	assert.equal(bodyLog.pending(), false);
});

test('Abgleich, der nach dem Abmelden fertig wird, schreibt nichts mehr zurück', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	let valid = true;
	Object.defineProperty(pb.authStore, 'isValid', { get: () => valid, configurable: true });
	let answer;
	pb.collection = () => ({ update: async () => {}, getOne: () => new Promise((r) => (answer = r)) });
	const run = bodyLog.sync();
	await new Promise((r) => setTimeout(r, 0));
	localStorage.clear();
	valid = false; // abgemeldet, bevor die Antwort da ist
	answer({ body_log: [{ date: '2026-12-01', kg: 99 }] });
	await run;
	assert.equal(localStorage.getItem('tl-body_log'), null);
});

test('Körperwerte je Tag: zusammenführen, einzeln löschen, ungültige Eingaben ändern nichts', () => {
	let log = withEntry([], '2026-12-01', { kg: '88,6', waist: 94 });
	log = withEntry(log, '2026-12-01', { arm: '36,5' });
	assert.deepEqual(log, [{ date: '2026-12-01', kg: 88.6, waist: 94, arm: 36.5 }]);
	assert.equal(withEntry(log, '2026-12-01', { waist: 900 }), log); // außerhalb des Bereichs
	log = withEntry(log, '2026-12-01', { waist: '' });
	assert.deepEqual(log, [{ date: '2026-12-01', kg: 88.6, arm: 36.5 }]);
	log = withEntry(log, '2026-11-20', { fat: 19 }); // nachtragen
	assert.deepEqual(log.map((e) => e.date), ['2026-11-20', '2026-12-01']);
	assert.deepEqual(withEntry(log, '2026-11-20', { fat: null }), [{ date: '2026-12-01', kg: 88.6, arm: 36.5 }]); // leerer Tag entfällt
	assert.deepEqual(withoutEntry(log, '2026-12-01'), [{ date: '2026-11-20', fat: 19 }]);
	// Alte Einträge (nur Gewicht) bleiben gültig, Unsinn fällt raus, doppelte Tage: der letzte gilt
	assert.deepEqual(validLog([{ date: '2026-10-01', kg: 91 }, { date: 'x', kg: 90 }, { date: '2026-10-02' }, { date: '2026-10-01', kg: 90.5 }]), [{ date: '2026-10-01', kg: 90.5 }]);
	assert.deepEqual(series(log, 'kg'), [{ date: '2026-12-01', value: 88.6 }]);
});

test('7-Tage-Mittel über Lücken, Tempo erst ab 14 Tagen', () => {
	const pts = [['2026-11-01', 90], ['2026-11-02', 91], ['2026-11-05', 89], ['2026-11-10', 88]].map(([date, value]) => ({ date, value }));
	assert.deepEqual(movingAverage(pts).map((p) => p.value), [90, 90.5, 90, 88.5]); // 11-10: 11-04…11-10 → 89, 88
	const now = new Date(2026, 10, 12);
	assert.equal(weeklyRate(pts, now), null); // nur 9 Tage Abstand
	const steady = Array.from({ length: 22 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, value: 90 - i * 0.1 }));
	assert.equal(weeklyRate(steady, new Date(2026, 10, 22)), -0.7); // 0,1 kg/Tag
});

test('Ziel: Rest, Prognose nur bei passender Richtung, erreicht innerhalb ±0,3 kg', () => {
	const now = new Date(2026, 11, 1);
	const f = goalForecast(88, 85, -0.5, now);
	assert.equal(f.rest, -3);
	assert.equal(f.date.toDateString(), new Date(2026, 11, 43).toDateString()); // 6 Wochen
	assert.equal(goalForecast(88, 85, 0.2, now).date, null); // Tempo in die falsche Richtung
	assert.equal(goalForecast(88, 85, -0.01, now).date, null); // zu langsam für eine Aussage
	assert.equal(goalForecast(85.2, 85, -0.5, now).reached, true);
	assert.equal(goalForecast(88, null, -0.5, now), null);
});

test('BMI und Taille/Größe mit Einordnung nach NICE NG246', () => {
	assert.equal(bmi(88.6, 182), 26.7);
	assert.equal(bmi(88, null), null);
	assert.deepEqual([18.4, 18.5, 24.9, 25, 29.9, 30, 35, 40].map(bmiClass), ['unter dem gesunden Bereich', 'gesundes Gewicht', 'gesundes Gewicht', 'Übergewicht', 'Übergewicht', 'Adipositas Grad 1', 'Adipositas Grad 2', 'Adipositas Grad 3']);
	assert.equal(waistToHeight(96.5, 170), 0.57); // Beispiel aus NICE NG246, Box 1
	assert.deepEqual([0.39, 0.4, 0.49, 0.5, 0.59, 0.6].map(whtrClass), [null, 'gesund', 'gesund', 'erhöht', 'erhöht', 'hoch']);
});

test('CSV der Körperdaten mit Dezimalkomma', () => {
	assert.equal(bodyCsv([{ date: '2026-12-01', kg: 88.6, waist: 94 }]), 'Datum;Gewicht (kg);Körperfett (%);Taille (cm);Brust (cm);Oberarm (cm);Hüfte (cm);Oberschenkel (cm)\r\n2026-12-01;88,6;;94;;;;\r\n');
});

test('Profil folgt dem neuesten Gewicht und Körperfett, nachgetragene ältere Tage ändern es nicht', () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', profile: { sex: 'm', birth_year: 1985, weight_kg: 90 } });
	profileFromLog([{ date: '2026-11-01', kg: 91 }, { date: '2026-12-01', kg: 88.6, fat: 19.5 }]);
	assert.equal(readProfile().weight_kg, '88.6');
	assert.equal(readProfile().body_fat_pct, '19.5');
	profileFromLog([{ date: '2026-11-01', kg: 91 }]);
	assert.equal(readProfile().weight_kg, '91');
	assert.equal(profileField.pending(), true); // offline: lokal gespeichert, wird nachgereicht
});
