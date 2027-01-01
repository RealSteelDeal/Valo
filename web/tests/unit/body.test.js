import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { withWeight, trend, bodyLog, logWeight, withEntry, withoutEntry, validLog, series, movingAverage, weeklyRate, goalForecast, goalStand, bmi, bmiClass, waistToHeight, whtrClass, bodyCsv, profileFromLog, mergeLog, milestones, milestoneState, milestoneView, chartMilestones, weeksUntil, goalStartValue, GOAL_TOLERANCE_KG } from '../../src/lib/body.js';
import { readProfile, profileField } from '../../src/lib/profile.js';
import { exNotes, noteFor, setNote, exerciseHistory, recentWorkSets, historyLine } from '../../src/lib/exNotes.js';
import { regressionHint } from '../../src/lib/data.js';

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

test('Rückstufung: Einheiten nur mit Aufwärmsätzen zählen nicht zu den letzten zwei', () => {
	const e = (started, sets) => ({ started, pending: false, sets });
	const entries = [
		e('2026-11-13T16:00:00Z', [{ key: 'bp', set_no: 1, kg: 60, reps: 9 }, { key: 'bp', set_no: 2, kg: 60, reps: 10 }]),
		e('2026-11-20T16:00:00Z', [{ key: 'bp', set_no: 1, kg: 60, reps: 10 }, { key: 'bp', set_no: 2, kg: 60, reps: 9 }]),
		// Aufwärmen an bp, dann getauscht („Gerät besetzt?“)
		e('2026-11-27T16:00:00Z', [{ key: 'bp', set_no: 1, kg: 30, reps: 10, type: 'warmup' }])
	];
	const recent = recentWorkSets(entries, 'bp');
	assert.deepEqual(recent, [[{ kg: 60, reps: 10 }, { kg: 60, reps: 9 }], [{ kg: 60, reps: 9 }, { kg: 60, reps: 10 }]]);
	assert.equal(regressionHint(recent, '12–15').kg, 57.5);
	assert.deepEqual(recentWorkSets(entries.slice(2), 'bp'), []);
});

test('Übungsverlauf mit Satzart und Reserve: Zeile mit Reserve, Drops und Anzahl der Aufwärmsätze', () => {
	const [h] = exerciseHistory([{ started: '2026-11-20T16:00:00Z', pending: false, sets: [
		{ key: 'bp', set_no: 3, kg: 60, reps: 12, type: '', rpe: 10, failure: true },
		{ key: 'bp', set_no: 4, kg: 45, reps: 8, type: 'drop', rpe: 0, failure: false },
		{ key: 'bp', set_no: 2, kg: 60, reps: 14, type: '', rpe: 8, failure: false },
		{ key: 'bp', set_no: 1, kg: 30, reps: 10, type: 'warmup', rpe: 0, failure: false }
	] }], 'bp');
	assert.deepEqual(h.sets, [{ kg: 30, reps: 10, type: 'warmup' }, { kg: 60, reps: 14, rpe: 8 }, { kg: 60, reps: 12, rpe: 10, failure: true }, { kg: 45, reps: 8, type: 'drop' }]);
	assert.equal(historyLine(h.sets), '60\u00a0kg\u00a0×\u00a014 (2 in Reserve) · 60\u00a0kg\u00a0×\u00a012 (Versagen) · + Drop 45\u00a0×\u00a08 · 1 Aufwärmsatz');
	assert.equal(historyLine([{ kg: 60, reps: 12 }, { kg: 20, reps: 10, type: 'warmup' }, { kg: 30, reps: 10, type: 'warmup' }]), '60\u00a0kg\u00a0×\u00a012 · 2 Aufwärmsätze');
	assert.equal(historyLine([{ kg: 0, reps: 0, seconds: 45 }], 'time'), '45\u00a0s');
});

test('Während des Hochladens geändert: die neue Fassung geht gleich hinterher', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	const sent = [];
	let release;
	const gate = new Promise((r) => (release = r));
	let server = {};
	pb.collection = () => ({ update: async (id, d) => { sent.push(d.body_log.map((e) => e.kg)); if (sent.length === 1) await gate; server = { ...server, ...d }; }, getOne: async () => server });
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
	// Prüfung 23. 12. 2026 (V-002): über das Ziel hinaus ist erreicht, nicht „noch 0,4 kg“; ohne Start bleibt die Spanne
	const past = goalForecast(77.6, 78, -0.3, now, { start: 84 });
	assert.deepEqual([past.reached, past.rest, past.past], [true, 0.4, 0.4]);
	assert.equal(goalForecast(77.6, 78, -0.3, now).reached, false);
	assert.equal(goalForecast(78.4, 78, -0.3, now, { start: 84 }).reached, false, 'vor dem Ziel bleibt offen');
	assert.equal(goalForecast(64.5, 64, 0.2, now, { start: 60 }).reached, true, 'Zunehmen symmetrisch');
	assert.equal(goalForecast(78.2, 78, -0.3, now, { start: 84 }).past, undefined, 'innerhalb der Spanne ohne „darüber hinaus“');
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

test('Profil folgt dem neuesten Eintrag der geänderten Werte', () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', profile: { sex: 'm', birth_year: 1985, weight_kg: 90 } });
	let log = [{ date: '2026-11-01', kg: 91 }, { date: '2026-12-01', kg: 88.6, fat: 19.5 }];
	profileFromLog(log, ['kg', 'fat']);
	assert.equal(readProfile().weight_kg, '88.6');
	assert.equal(readProfile().body_fat_pct, '19.5');
	assert.equal(profileField.pending(), true); // offline: lokal gespeichert, wird nachgereicht
	profileFromLog([{ date: '2026-10-01', kg: 95 }, ...log], ['kg']); // älterer Tag nachgetragen
	assert.equal(readProfile().weight_kg, '88.6');
	profileFromLog([{ date: '2026-11-01', kg: 91 }], ['kg']); // neuester Tag gelöscht
	assert.equal(readProfile().weight_kg, '91');
	// Im Profil geleertes Körperfett kommt durch eine andere Eingabe nicht zurück
	profileField.set({ ...profileField.get(), body_fat_pct: null });
	log = [...log, { date: '2026-12-02', waist: 94 }];
	profileFromLog(log, ['waist']);
	assert.equal(readProfile().body_fat_pct, '');
	// Letzter Gewichtseintrag gelöscht: kein Gewicht mehr, statt eines falschen alten Werts
	profileFromLog([{ date: '2026-12-02', waist: 94 }], ['kg']);
	assert.equal(readProfile().weight_kg, '');
});

test('Zusammenführen je Tag: eigene Änderungen gewinnen, Änderungen anderer Geräte bleiben', () => {
	const base = [{ date: '2026-11-01', kg: 91 }, { date: '2026-11-20', kg: 90 }, { date: '2026-11-25', kg: 89.5 }];
	const local = [{ date: '2026-11-01', kg: 91 }, { date: '2026-11-25', kg: 89.5, waist: 94 }, { date: '2026-12-01', kg: 88.6 }]; // 11-20 gelöscht, 11-25 ergänzt, neu 12-01
	const server = [{ date: '2026-11-01', kg: 90.8 }, { date: '2026-11-20', kg: 90 }, { date: '2026-11-25', kg: 89.5 }, { date: '2026-11-30', kg: 89 }]; // anderes Gerät: 11-01 korrigiert, 11-30 neu
	assert.deepEqual(mergeLog(base, local, server), [
		{ date: '2026-11-01', kg: 90.8 },
		{ date: '2026-11-25', kg: 89.5, waist: 94 },
		{ date: '2026-11-30', kg: 89 },
		{ date: '2026-12-01', kg: 88.6 }
	]);
	// Am anderen Gerät gelöscht, hier unverändert: bleibt gelöscht
	assert.deepEqual(mergeLog(base, base, base.slice(1)), base.slice(1));
	// Am selben Tag hier die Taille, dort das Gewicht: beides bleibt
	assert.deepEqual(mergeLog([], [{ date: '2026-12-05', waist: 94 }], [{ date: '2026-12-05', kg: 88 }]), [{ date: '2026-12-05', kg: 88, waist: 94 }]);
	// Hier gelöscht, dort inzwischen ein anderer Wert ergänzt: nur der ergänzte Wert bleibt
	assert.deepEqual(mergeLog([{ date: '2026-12-05', kg: 88 }], [], [{ date: '2026-12-05', kg: 88, fat: 20 }]), [{ date: '2026-12-05', fat: 20 }]);
});

test('Während des Hochladens geändert: Einträge des anderen Geräts gehen nicht verloren', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', body_log: [{ date: '2026-11-01', kg: 91 }] });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	let server = { body_log: [{ date: '2026-11-01', kg: 91 }, { date: '2026-11-02', kg: 90.8 }] }; // 11-02 vom anderen Gerät
	let release;
	const gate = new Promise((r) => (release = r));
	let calls = 0;
	pb.collection = () => ({ update: async (id, d) => { if (++calls === 1) await gate; server = { ...server, ...d }; }, getOne: async () => server });
	logWeight(90.5, new Date(2026, 10, 3));
	await new Promise((r) => setTimeout(r, 0));
	logWeight(90.2, new Date(2026, 10, 4)); // während der erste Upload noch läuft
	release();
	await bodyLog.sync();
	await bodyLog.sync();
	assert.deepEqual(server.body_log.map((e) => e.date), ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04']);
	assert.deepEqual(bodyLog.get(), server.body_log);
	assert.equal(bodyLog.pending(), false);
});

test('Cache einer älteren Version ohne Abgleichstand: offline Eingetragenes ergänzt nur', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	localStorage.setItem('tl-body_log', JSON.stringify({ value: [{ date: '2026-11-01', kg: 91 }], dirty: false })); // ohne base
	logWeight(90, new Date(2026, 10, 3)); // offline
	assert.deepEqual(JSON.parse(localStorage.getItem('tl-body_log')).base, [{ date: '2026-11-01', kg: 91 }]);
	localStorage.setItem('tl-body_log', JSON.stringify({ value: [{ date: '2026-11-01', kg: 91 }, { date: '2026-11-03', kg: 90 }], dirty: true })); // auch dirty ohne base
	let server = { body_log: [{ date: '2026-11-01', kg: 91 }, { date: '2026-11-02', kg: 90.5 }] };
	pb.collection = () => ({ update: async (id, d) => { server = { ...server, ...d }; }, getOne: async () => server });
	await bodyLog.sync();
	await bodyLog.sync();
	assert.deepEqual(server.body_log.map((e) => e.date), ['2026-11-01', '2026-11-02', '2026-11-03']);
});

test('Abgleich führt mit dem Serverstand zusammen statt ihn zu überschreiben', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', body_log: [{ date: '2026-11-01', kg: 91 }] });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	// Offline am Handy eingetragen; inzwischen hat ein anderes Gerät den 01.11. gelöscht und den 30.11. eingetragen
	pb.collection = () => ({ update: async () => { throw new Error('offline'); }, getOne: async () => { throw new Error('offline'); } });
	logWeight(88.6, new Date(2026, 11, 1));
	await bodyLog.sync();
	let server = { body_log: [{ date: '2026-11-30', kg: 89 }] };
	pb.collection = () => ({ update: async (id, d) => { server = { ...server, ...d }; }, getOne: async () => server });
	await bodyLog.sync();
	assert.deepEqual(server.body_log, [{ date: '2026-11-30', kg: 89 }, { date: '2026-12-01', kg: 88.6 }]);
	assert.deepEqual(bodyLog.get(), server.body_log);
	assert.equal(bodyLog.pending(), false);
});

test('Tempo nur aus den letzten 4 Wochen; Veränderung auch für Körperfett', () => {
	const day = (i) => new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);
	// 60 Tage zunehmen, dann 21 Tage abnehmen: das Tempo zeigt nur die Abnahme
	const pts = Array.from({ length: 81 }, (_, i) => ({ date: day(i), value: Math.round((i < 60 ? 80 + 0.1 * i : 86 - 0.1 * (i - 60)) * 10) / 10 }));
	const now = new Date(2026, 8, 1 + 80);
	assert.equal(weeklyRate(pts.slice(0, 81), now, 21), -0.7);
	assert.ok(weeklyRate(pts, now) < 0);
	const log = [{ date: '2026-01-10', fat: 25 }, { date: '2026-11-28', kg: 88, fat: 21 }, { date: '2026-12-01', fat: 20 }];
	const t = trend(log, 30, new Date(2026, 11, 1), 'fat');
	assert.deepEqual([t.from.date, t.diff], ['2026-01-10', -5]);
});

// Zwischenziele (P4-4, Konzept koerper-p4.md 3.3)

test('Zwischenziele: alle 2 kg, ≥ 1 kg Abstand zu Start und Ziel, vom Start aus', () => {
	assert.deepEqual(milestones(82.4, 76), [80, 78]); // 82 liegt nur 0,4 vom Start entfernt
	assert.deepEqual(milestones(79.5, 76), [78]);
	assert.deepEqual(milestones(90, 80), [88, 86, 84, 82]);
	assert.deepEqual(milestones(77, 85), [78, 80, 82, 84], 'Zunehmen symmetrisch; genau 1 kg Abstand bleibt');
});

test('Zwischenziele: Grenzen bei Spanne und Abstand', () => {
	assert.deepEqual(milestones(77.9, 76), [], 'unter 2 kg Spanne keine');
	assert.deepEqual(milestones(76, 77.9), []);
	assert.deepEqual(milestones(79, 77), [78], 'genau 2 kg Spanne');
	assert.deepEqual(milestones(80, 76.9), [78]);
	assert.deepEqual(milestones(80, 77.1), [], '78 liegt 0,9 kg vom Ziel, 80 ist der Start');
	assert.deepEqual(milestones(80.9, 76), [78], '80 liegt 0,9 kg vom Start');
	assert.deepEqual(milestones(81, 76), [80, 78], '80 liegt genau 1 kg vom Start');
	assert.deepEqual(milestones(null, 76), []);
});

const day = (n) => `2026-11-${String(n).padStart(2, '0')}`;

test('Erreicht über Ø 7 Tage statt Einzelwert, erstes Datum ab dem Start, bleibt erreicht', () => {
	// Einzelwert 79,6 am 10. (Ø noch 80,6) reicht nicht; erst das Mittel unter 80 am 14. zählt.
	const raw = [[1, 81], [3, 81], [6, 80.8], [10, 79.6], [12, 80.2], [14, 79.5], [16, 79.4], [20, 80.6], [24, 81]].map(([d, v]) => ({ date: day(d), value: v }));
	const avg = movingAverage(raw);
	const goal = { kg: 76, start: 81, from: day(1), seen: [] };
	const st = milestoneState(avg, goal, { now: new Date(2026, 10, 24) });
	assert.equal(avg.find((p) => p.date === day(10)).value > 80, true);
	assert.deepEqual(st.list.map((x) => [x.kg, x.goal, x.reached]), [[80, false, day(14)], [78, false, null], [76, true, null]]);
	assert.equal(st.current > 80, true, 'Ø wieder über 80 – trotzdem bleibt 80 erreicht');
	assert.equal(st.next.kg, 78);
	assert.deepEqual(st.fresh, [80]);
	// vor dem Start Erreichtes zählt nicht
	assert.equal(milestoneState(avg, { ...goal, from: day(21) }, { now: new Date(2026, 10, 24) }).list[0].reached, null);
});

test('Zunehmen: erreicht bei ≥; Ziel innerhalb ±0,3 kg wie goalForecast', () => {
	const avg = [{ date: day(1), value: 60 }, { date: day(8), value: 62.1 }, { date: day(15), value: 63.75 }];
	const st = milestoneState(avg, { kg: 64, start: 60, from: day(1), seen: [62] }, { now: new Date(2026, 10, 15) });
	assert.deepEqual(st.list.map((x) => [x.kg, x.reached]), [[62, day(8)], [64, day(15)]]);
	assert.deepEqual(st.fresh, [64], '62 ist schon gesehen');
	assert.equal(st.next, null);
	assert.equal(goalForecast(63.75, 64, null).reached, true, 'gleiche Spanne wie die Prognose');
	assert.equal(GOAL_TOLERANCE_KG, 0.3);
});

test('Ziel schon beim Start erreicht meldet sich nicht; ohne Start kein Stand', () => {
	const avg = [{ date: day(1), value: 76.2 }];
	const st = milestoneState(avg, { kg: 76, start: 76.2, from: day(1), seen: [] });
	assert.deepEqual(st.list.map((x) => x.kg), [76]);
	assert.equal(st.list[0].reached, day(1));
	assert.deepEqual(st.fresh, []);
	assert.equal(milestoneState(avg, null), null);
	assert.equal(milestoneState(avg, { kg: 76, start: null, from: day(1), seen: [] }), null);
});

test('Prognose zum nächsten Zwischenziel aus goalForecast, in Wochen', () => {
	const now = new Date(2026, 10, 20, 12);
	const avg = [{ date: day(1), value: 82.4 }, { date: day(20), value: 81.5 }];
	const goal = { kg: 76, start: 82.4, from: day(1), seen: [] };
	const st = milestoneState(avg, goal, { now, rate: -0.5 });
	assert.equal(st.next.kg, 80);
	// 1,5 kg bei 0,5 kg/Woche = 3 Wochen, genau wie goalForecast(81,5; 80; −0,5)
	assert.deepEqual(st.next.date, goalForecast(81.5, 80, -0.5, now).date);
	assert.equal(weeksUntil(st.next.date, now), 'ca. 3\u00a0Wochen');
	assert.equal(weeksUntil(new Date(now.getTime() + 2 * 864e5), now), 'ca. 1\u00a0Woche');
	assert.equal(weeksUntil(null), '');
	// Tempo in die falsche Richtung oder fehlend: ohne Dauer
	assert.equal(milestoneState(avg, goal, { now, rate: 0.4 }).next.date, null);
	assert.equal(milestoneState(avg, goal, { now }).next.date, null);
});

test('Zwischenziel ohne Toleranz: knapp davor bekommt es eine Dauer, das Ziel behält ±0,3 kg', () => {
	// Zunehmen 63,4 → 72, Ø 65,9 bei +0,8 kg/Woche: 66 liegt 0,1 kg entfernt und ist noch nicht erreicht.
	const now = new Date(2026, 10, 20, 12);
	const avg = [{ date: day(1), value: 63.4 }, { date: day(20), value: 65.9 }];
	const st = milestoneState(avg, { kg: 72, start: 63.4, from: day(1), seen: [] }, { now, rate: 0.8 });
	assert.equal(st.next.kg, 66);
	assert.equal(st.next.reached, null);
	assert.ok(st.next.date instanceof Date, 'Dauer statt „erreicht“ innerhalb der Ziel-Toleranz');
	assert.equal(weeksUntil(st.next.date, now), 'ca. 1\u00a0Woche');
	assert.equal(goalForecast(65.9, 66, 0.8).reached, true, 'mit Toleranz gälte es schon als erreicht');
	assert.equal(goalForecast(65.9, 66, 0.8, now, { tolerance: 0 }).reached, false);
	assert.equal(goalForecast(66, 66, 0.8, now, { tolerance: 0 }).reached, true);
	// Abnehmen: 78,04 kg vor 78 ist rund 0,0 kg entfernt, aber nicht erreicht
	const f = goalForecast(78.04, 78, -0.5, now, { tolerance: 0 });
	assert.deepEqual([f.reached, f.date instanceof Date], [false, true]);
	// Das Ziel selbst rechnet wie die Ziel-Kachel (goalForecast mit Toleranz).
	const near = milestoneState([{ date: day(1), value: 70 }, { date: day(20), value: 75 }], { kg: 76, start: 70, from: day(1), seen: [] }, { now, rate: 0.5 });
	assert.equal(near.next.goal, true);
	assert.deepEqual(near.next.date, goalForecast(75, 76, 0.5, now).date);
});

test('Liste kurz: zuletzt erreichtes, nächstes und Ziel; ältere erreichte und weitere offene gesammelt', () => {
	const now = new Date(2026, 10, 24);
	const kinds = (v) => v.map((x) => (x.type === 'row' ? x.m.kg : `${x.type}:${x.items.map((m) => m.kg).join(',')}`));
	// 123,5 → 90: 16 Zwischenziele, Ø bei 115,5 (122 … 116 erreicht)
	const big = { kg: 90, start: 123.5, from: day(1), seen: [] };
	const st = milestoneState([{ date: day(1), value: 123.5 }, { date: day(20), value: 115.5 }], big, { now });
	assert.equal(st.list.length, 17);
	assert.deepEqual(kinds(milestoneView(st)), ['older:122,120,118', 116, 114, 'more:112,110,108,106,104,102,100,98,96,94,92', 90]);
	assert.deepEqual(chartMilestones(st).map((m) => m.kg), [114, 116], 'Diagramm: nächstes und zuletzt erreichtes');
	// einzelne bleiben Zeilen
	const small = milestoneState([{ date: day(1), value: 82.4 }, { date: day(20), value: 79.5 }], { kg: 76, start: 82.4, from: day(1), seen: [] }, { now });
	assert.deepEqual(kinds(milestoneView(small)), [80, 78, 76]);
	const fresh = milestoneState([{ date: day(1), value: 82.6 }], { kg: 70, start: 82.6, from: day(1), seen: [] }, { now });
	assert.deepEqual(kinds(milestoneView(fresh)), [80, 'more:78,76,74,72', 70]);
	assert.deepEqual(chartMilestones(fresh).map((m) => m.kg), [80]);
	const one = milestoneState([{ date: day(1), value: 79.5 }], { kg: 76, start: 79.5, from: day(1), seen: [] }, { now });
	assert.deepEqual(kinds(milestoneView(one)), [78, 76]);
	// Ziel erreicht: Sammelzeile der Zwischenziele und das Ziel; im Diagramm nur das letzte Zwischenziel
	const done = milestoneState([{ date: day(1), value: 86 }, { date: day(20), value: 79.8 }], { kg: 80, start: 86, from: day(1), seen: [] }, { now });
	assert.deepEqual(kinds(milestoneView(done)), ['older:84,82', 80]);
	assert.deepEqual(chartMilestones(done).map((m) => m.kg), [82]);
	assert.deepEqual(milestoneView(null), []);
	assert.deepEqual(chartMilestones(null), []);
});

test('Start: Ø 7 Tage des neuesten Eintrags, sonst Profilgewicht', () => {
	const log = [{ date: '2026-11-18', kg: 82 }, { date: '2026-11-20', kg: 81 }, { date: '2026-11-21', waist: 90 }];
	assert.equal(goalStartValue(log, 90), 81.5);
	assert.equal(goalStartValue([{ date: '2026-11-21', waist: 90 }], 90), 90);
	assert.equal(goalStartValue([], null), null);
});

test('goalForecast bleibt unverändert (Prognose der Ziel-Kachel)', () => {
	const now = new Date(2026, 10, 30);
	assert.deepEqual(goalForecast(88, 85, -0.5, now), { rest: -3, reached: false, date: new Date(2026, 11, 42) });
	assert.deepEqual(goalForecast(85.3, 85, -0.5, now), { rest: -0.3, reached: true, date: null });
});

test('goalStand (Lukas 31. 12. 2026): erreichtes Ziel bleibt bis 1 kg daneben gehalten, sonst wieder offen', () => {
	const log = (...kg) => kg.map((v, i) => ({ date: `2026-11-${String(i * 9 + 1).padStart(2, '0')}`, kg: v }));
	const goal = { kg: 78, start: 84, from: '2026-11-01', seen: [] };
	assert.equal(goalStand(log(80, 78.1), goal, 78), 'reached');
	assert.equal(goalStand(log(80, 77.9, 78.8), goal, 78), 'held');
	assert.equal(goalStand(log(80, 77.9, 79), goal, 78), 'held', 'genau 1 kg');
	assert.equal(goalStand(log(80, 77.9, 79.1), goal, 78), '');
	assert.equal(goalStand(log(80, 78.8), goal, 78), '', 'noch nie erreicht: weiter „noch 0,8 kg“');
	assert.equal(goalStand(log(80, 77), goal, 78), 'reached', 'darüber hinaus');
	assert.equal(goalStand(log(80, 77.9, 78.8), { ...goal, kg: 75 }, 78), '', 'Start gehört zu einem anderen Ziel');
	assert.equal(goalStand(log(80, 78.8), null, 78), '');
	assert.equal(goalStand([], goal, 78), '');
	assert.equal(goalStand(log(62, 64.1, 63.2), { kg: 64, start: 60, from: '2026-11-01', seen: [] }, 64), 'held', 'Zunehmen symmetrisch');
});

test('Tage, die es nicht gibt, gelten nicht (LOG2-17)', () => {
	assert.deepEqual(validLog([{ date: '2026-02-31', kg: 80 }, { date: '2026-13-01', kg: 80 }, { date: '2028-02-29', kg: 81 }]), [{ date: '2028-02-29', kg: 81 }]);
});
