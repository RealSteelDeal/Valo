import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRecords, weekStreak, liveRecord, recordSetIndex, repRecords, prevBestDate } from '../../src/lib/records.js';

const s = (key, kg, reps) => ({ key, kg, reps });

test('Rekorde: schwerer, mehr Wdh beim Bestgewicht, erstes Mal, nichts bei schwächer', () => {
	const history = [s('bp', 60, 15), s('bp', 60, 14), s('lz', 35, 13), s('rd', 30, 15)];
	const r = findRecords([s('bp', 62.5, 12), s('lz', 35, 15), s('lz', 35, 14), s('rd', 27.5, 15), s('cu', 10, 15)], history);
	assert.deepEqual(r, [
		{ key: 'bp', type: 'kg', kg: 62.5, reps: 12, prevKg: 60 },
		{ key: 'lz', type: 'reps', kg: 35, reps: 15, prevReps: 13 },
		{ key: 'cu', type: 'first', kg: 10, reps: 15 }
	]);
});

test('Rekorde: unterstützte Übung – weniger Gegengewicht ist besser; Eigengewicht über Wdh', () => {
	const r = findRecords([s('kz', 27.5, 10), s('hx', 0, 15)], [s('kz', 30, 15), s('hx', 0, 12)], new Set(['kz']));
	assert.deepEqual(r, [
		{ key: 'kz', type: 'kg', kg: 27.5, reps: 10, prevKg: 30 },
		{ key: 'hx', type: 'reps', kg: 0, reps: 15, prevReps: 12 }
	]);
	assert.deepEqual(findRecords([s('kz', 32.5, 15)], [s('kz', 30, 15)], new Set(['kz'])), []);
	assert.deepEqual(findRecords([s('bp', 0, 0)], []), []);
});

test('Serie: Wochen mit erfülltem Kraft-Soll, laufende Woche zählt erst bei Erfüllung', () => {
	const w = (kraft) => ({ kraft, kraftSoll: 2 });
	assert.equal(weekStreak([w(1), w(2), w(2), w(1)]), 2);
	assert.equal(weekStreak([w(2), w(2), w(2)]), 3);
	assert.equal(weekStreak([w(2), w(0), w(0)]), 0);
	assert.equal(weekStreak([]), 0);
});

test('Serie: Soll pro Woche aus dem Wochenplan; Wochen ohne Kraft-Soll zählen nicht und unterbrechen nicht', () => {
	const w = (kraft, kraftSoll) => ({ kraft, kraftSoll });
	assert.equal(weekStreak([w(3, 3), w(2, 3), w(2, 2), w(0, 2)]), 1);
	assert.equal(weekStreak([w(2, 2), w(0, 0), w(1, 1), w(0, 2)]), 2);
	assert.equal(weekStreak([w(2, 2), w(1, 0), w(0, 0)]), 1);
	assert.equal(weekStreak([w(0, 0), w(0, 0)]), 0);
});

test('Serie mit Pausen (Erfolge EF-1): pausiert und nicht erreicht übersprungen, pausiert und erreicht zählt', () => {
	const w = (kraft, kraftSoll, p = false) => ({ kraft, kraftSoll, p });
	const paused = (x) => x.p;
	const list = [w(2, 2), w(0, 2, true), w(2, 2), w(1, 2)];
	assert.equal(weekStreak(list), 1, 'ohne Option wie bisher');
	assert.equal(weekStreak(list, { paused }), 2, 'pausierte Woche bricht nicht');
	assert.equal(weekStreak([w(2, 2), w(2, 2, true), w(0, 2)], { paused }), 2, 'erfüllte pausierte Woche zählt mit');
	assert.equal(weekStreak([w(2, 2), w(0, 2), w(0, 2, true), w(0, 2)], { paused }), 0, 'Pause heilt keine frühere Lücke');
	assert.equal(weekStreak([w(2, 2), w(0, 2, true)], { paused }), 1, 'laufende pausierte Woche: offen, bricht nichts');
	// Byte-gleich ohne Option: dieselben Fälle wie oben ergeben mit leerer Option dasselbe
	const cases = [[w(1, 2), w(2, 2), w(2, 2), w(1, 2)], [w(3, 3), w(2, 3), w(2, 2), w(0, 2)], [w(2, 2), w(0, 0), w(1, 1), w(0, 2)], []];
	for (const c of cases) assert.equal(weekStreak(c, {}), weekStreak(c));
});

test('Rekorde je Erfassungsart: Zeit länger gehalten (bei gleichem oder mehr Zusatzgewicht), Eigengewicht mehr Wdh', () => {
	const t = (key, seconds, kg = 0) => ({ key, kg, reps: 0, seconds });
	const tracking = (key) => ({ plk: 'time', bw: 'bodyweight', neu: 'time' })[key] || 'weight_reps';
	const history = [t('plk', 45), t('plk', 60, 0), t('plk', 30, 10), s('bw', 0, 12), s('bw', 0, 10)];
	const r = findRecords([t('plk', 50, 10), t('plk', 40), s('bw', 0, 14), t('neu', 30)], history, tracking);
	assert.deepEqual(r, [
		{ key: 'plk', type: 'time', kg: 10, reps: 0, seconds: 50, prevSeconds: 30 },
		{ key: 'bw', type: 'reps', kg: 0, reps: 14, prevReps: 12 },
		{ key: 'neu', type: 'first', kg: 0, reps: 0, seconds: 30 }
	]);
	// ohne Zusatzgewicht zählt die längste Zeit überhaupt; kürzer → kein Bestwert
	assert.deepEqual(findRecords([t('plk', 55)], history, tracking), []);
	assert.deepEqual(findRecords([t('plk', 61)], history, tracking), [{ key: 'plk', type: 'time', kg: 0, reps: 0, seconds: 61, prevSeconds: 60 }]);
	assert.deepEqual(findRecords([s('bw', 0, 12)], history, tracking), []);
});

// ---------- Bestwert live ----------

const t = (map) => (key) => map[key] || 'weight_reps';
const hist = [s('bp', 60, 12), s('bp', 60, 11), s('kz', 30, 10), s('hx', 0, 14), { key: 'plk', kg: 0, reps: 0, seconds: 45 }];
const track = t({ kz: 'assisted', hx: 'bodyweight', plk: 'time' });

test('Bestwert live: schwerer, mehr Wdh beim Bestgewicht, Eigengewicht, Zeit; Gegengewicht weniger', () => {
	assert.deepEqual(liveRecord('bp', { kg: 62.5, reps: 12 }, [], hist, track), { key: 'bp', type: 'kg', kg: 62.5, reps: 12, prevKg: 60 });
	assert.deepEqual(liveRecord('bp', { kg: 60, reps: 13 }, [], hist, track), { key: 'bp', type: 'reps', kg: 60, reps: 13, prevReps: 12 });
	assert.equal(liveRecord('bp', { kg: 60, reps: 12 }, [], hist, track), null);
	assert.deepEqual(liveRecord('hx', { kg: 0, reps: 16 }, [], hist, track), { key: 'hx', type: 'reps', kg: 0, reps: 16, prevReps: 14 });
	assert.deepEqual(liveRecord('plk', { kg: 0, reps: 0, seconds: 50 }, [], hist, track), { key: 'plk', type: 'time', kg: 0, reps: 0, seconds: 50, prevSeconds: 45 });
	assert.equal(liveRecord('kz', { kg: 32.5, reps: 12 }, [], hist, track), null);
	assert.equal(liveRecord('kz', { kg: 27.5, reps: 8 }, [], hist, track).type, 'kg');
});

test('Bestwert live: kein „Zum ersten Mal“, gleicher Wert wie ein früherer Satz dieser Einheit löst nichts aus', () => {
	assert.equal(liveRecord('cu', { kg: 10, reps: 15 }, [], hist, track), null);
	assert.equal(liveRecord('cu', { kg: 12.5, reps: 15 }, [{ kg: 10, reps: 15 }], hist, track), null);
	assert.equal(liveRecord('bp', { kg: 62.5, reps: 12 }, [{ kg: 62.5, reps: 12 }], hist, track), null);
	assert.equal(liveRecord('bp', { kg: 62.5, reps: 13 }, [{ kg: 62.5, reps: 12 }], hist, track).type, 'reps');
});

test('Aufwärm- und Drop-Sätze sind weder Bestwert noch Vergleich', () => {
	const withDrop = [...hist, { key: 'bp', kg: 100, reps: 5, type: 'drop' }, { key: 'bp', kg: 80, reps: 12, type: 'warmup' }];
	assert.equal(liveRecord('bp', { kg: 62.5, reps: 12 }, [], withDrop, track).prevKg, 60);
	assert.equal(liveRecord('bp', { kg: 80, reps: 12, type: 'warmup' }, [], hist, track), null);
	assert.deepEqual(findRecords([{ key: 'bp', kg: 80, reps: 10, type: 'warmup' }, s('bp', 60, 12)], hist), []);
	assert.deepEqual(findRecords([{ key: 'bp', kg: 80, reps: 10, type: 'drop' }], hist), []);
});

test('Markierung: genau ein Satz je Übung, wandert auf den späteren, besseren Satz', () => {
	const sets = [{ kg: 62.5, reps: 12 }, { kg: 62.5, reps: 12 }];
	assert.equal(recordSetIndex('bp', sets, hist, track), 0);
	assert.equal(recordSetIndex('bp', [...sets, { kg: 62.5, reps: 13 }], hist, track), 2);
	assert.equal(recordSetIndex('bp', [{ kg: 60, reps: 12 }], hist, track), -1);
	assert.equal(recordSetIndex('cu', [{ kg: 10, reps: 12 }], hist, track), -1); // ohne Verlauf keine Markierung
	assert.equal(recordSetIndex('kz', [{ kg: 30, reps: 10 }, { kg: 27.5, reps: 9 }], hist, track), 1);
	assert.equal(recordSetIndex('plk', [{ kg: 0, reps: 0, seconds: 40 }, { kg: 0, reps: 0, seconds: 55 }], hist, track), 1);
});

// ---------- Meiste Wdh je Gewicht ----------

const ent = (started, sets, pending = false) => ({ started, pending, sets: sets.map(([key, kg, reps, type = '']) => ({ key, kg, reps, type })) });
const pick = (rows) => rows.map(({ kg, reps, beaten, trophy }) => [kg, reps, beaten, trophy]);

test('Wdh je Gewicht: meiste Wdh je Gewicht, absteigend, Datum des ersten Erreichens, übertroffen, Pokal', () => {
	const entries = [
		ent('2026-11-02T16:00:00Z', [['bp', 60, 12], ['bp', 60, 15], ['bp', 50, 15]]),
		ent('2026-11-09T16:00:00Z', [['bp', 60, 15], ['bp', 62.5, 12], ['lz', 80, 20]]),
		ent('2026-11-16T16:00:00Z', [['bp', 50, 14], ['bp', 55, 10]])
	];
	const rows = repRecords(entries, 'bp', 'weight_reps');
	assert.deepEqual(pick(rows), [
		[62.5, 12, false, true],
		[60, 15, false, false],
		[55, 10, true, false],
		[50, 15, true, false]
	]);
	// 60 × 15 zuerst am 2. 11., die Wiederholung am 9. 11. ändert das Datum nicht
	assert.equal(rows[1].date.toISOString(), '2026-11-02T16:00:00.000Z');
	// Pokal: nicht übertroffen und am jüngsten → 62,5 × 12 (9. 11.), nicht 55 × 10 (16. 11., übertroffen)
	assert.deepEqual(rows.filter((r) => r.trophy).map((r) => r.kg), [62.5]);
	// Reihenfolge der Einheiten egal
	assert.deepEqual(pick(repRecords([...entries].reverse(), 'bp', 'weight_reps')), pick(rows));
});

test('Wdh je Gewicht: mehr Wdh später verschiebt das Datum; Pokal wandert zur jüngsten nicht übertroffenen Zeile', () => {
	const rows = repRecords([
		ent('2026-11-02T16:00:00Z', [['bp', 60, 12], ['bp', 70, 8]]),
		ent('2026-11-20T16:00:00Z', [['bp', 60, 13]])
	], 'bp');
	assert.deepEqual(pick(rows), [[70, 8, false, false], [60, 13, false, true]]);
	assert.equal(rows[1].date.toISOString(), '2026-11-20T16:00:00.000Z');
	// gleiche Wdh bei schwererem Gewicht übertrifft
	assert.deepEqual(pick(repRecords([ent('2026-11-02T16:00:00Z', [['bp', 60, 12], ['bp', 65, 12]])], 'bp')), [[65, 12, false, true], [60, 12, true, false]]);
});

test('Wdh je Gewicht: Gegengewicht umgekehrt – weniger Unterstützung zuerst und übertrifft', () => {
	const rows = repRecords([
		ent('2026-11-02T16:00:00Z', [['kz', 30, 10], ['kz', 20, 6]]),
		ent('2026-11-09T16:00:00Z', [['kz', 25, 10]])
	], 'kz', 'assisted');
	assert.deepEqual(pick(rows), [[20, 6, false, false], [25, 10, false, true], [30, 10, true, false]]);
});

test('Wdh je Gewicht: nur Arbeitssätze, kg 0 und Wdh 0 nie, 0,25-kg-Raster, wartende Einheit', () => {
	const rows = repRecords([
		ent('2026-11-02T16:00:00Z', [['bp', 80, 10, 'warmup'], ['bp', 45, 20, 'drop'], ['bp', 0, 30], ['bp', 60, 0], ['bp', 60.1, 12], ['lz', 99, 9]]),
		ent('2026-11-09T16:00:00Z', [['bp', 59.9, 13]], true)
	], 'bp');
	assert.deepEqual(rows.map(({ kg, reps, pending }) => [kg, reps, pending]), [[60, 13, true]]);
	assert.deepEqual(repRecords([ent('2026-11-02T16:00:00Z', [['bp', 62.4, 8], ['bp', 62.6, 9]])], 'bp').map((r) => r.kg), [62.5]);
});

test('Wdh je Gewicht: Eigengewicht, Zeit, nur 0 kg, ohne Sätze → leer', () => {
	const e = [ent('2026-11-02T16:00:00Z', [['hx', 0, 15], ['plk', 10, 0], ['bp', 0, 12]])];
	assert.deepEqual(repRecords(e, 'hx', 'bodyweight'), []);
	assert.deepEqual(repRecords(e, 'plk', 'time'), []);
	assert.deepEqual(repRecords(e, 'bp', 'weight_reps'), []);
	assert.deepEqual(repRecords([], 'bp', 'weight_reps'), []);
	// leere Erfassungsart = Gewicht × Wdh
	assert.equal(repRecords([ent('2026-11-02T16:00:00Z', [['bp', 60, 12]])], 'bp', '').length, 1);
});

test('Vorher/Nachher (Erfolge D2, M2): Datum der frühesten Einheit, die den bisherigen Bestwert erreicht hat', () => {
	const e = (started, sets) => ({ started, sets });
	const entries = [
		e('2026-11-20T16:00:00Z', [s('bp', 60, 12), { ...s('bp', 70, 5), type: 'warmup' }]),
		e('2026-11-27T16:00:00Z', [s('bp', 60, 15)]),
		e('2026-12-03T16:00:00Z', [s('bp', 60, 15), s('lz', 40, 10)])
	];
	const [kg] = findRecords([s('bp', 62.5, 12)], entries.flatMap((x) => x.sets), () => 'weight_reps');
	assert.equal(prevBestDate(kg, entries), '2026-11-20T16:00:00Z', 'schwerer: erstes Mal 60 kg (Aufwärmsatz 70 kg zählt nicht)');
	const [reps] = findRecords([s('bp', 60, 16)], entries.flatMap((x) => x.sets), () => 'weight_reps');
	assert.equal(prevBestDate(reps, entries), '2026-11-27T16:00:00Z', 'mehr Wdh beim Bestgewicht: erstes Mal 60 × 15');
	const time = { key: 'pl', type: 'time', kg: 0, seconds: 50, prevSeconds: 45 };
	assert.equal(prevBestDate(time, [e('2026-12-01T08:00:00Z', [{ key: 'pl', kg: 0, reps: 0, seconds: 45 }])]), '2026-12-01T08:00:00Z');
	assert.equal(prevBestDate({ key: 'bp', type: 'first' }, entries), '');
	assert.equal(prevBestDate(kg, []), '', 'ohne Verlauf kein Datum');
	// Server (Leerzeichen) und Outbox (T) gemischt: nach der Zeit, nicht als Text (A35)
	const mixed = [e('2026-11-20 18:00:00.000Z', [s('bp', 60, 12)]), e('2026-11-20T09:00:00.000Z', [s('bp', 60, 12)])];
	assert.equal(prevBestDate(kg, mixed), '2026-11-20T09:00:00.000Z');
});

test('Vorher/Nachher: Zeit nur gegen Sätze mit mindestens dem Zusatzgewicht, Eigengewicht über alle Sätze (wie findRecords)', () => {
	const e = (started, sets) => ({ started, sets });
	const t = (kg, seconds) => ({ key: 'pl', kg, reps: 0, seconds });
	const plank = [e('2026-11-01T08:00:00Z', [t(0, 60)]), e('2026-12-03T08:00:00Z', [t(5, 60)])];
	const [time] = findRecords([t(5, 70)], plank.flatMap((x) => x.sets), () => 'time');
	assert.equal(time.prevSeconds, 60);
	assert.equal(prevBestDate(time, plank), '2026-12-03T08:00:00Z', '60 s mit 5 kg, nicht 60 s ohne Gewicht');
	// Kein früherer Satz mit dem Gewicht: findRecords vergleicht mit allen, das Datum ebenso
	const [heavy] = findRecords([t(10, 70)], plank.flatMap((x) => x.sets), () => 'time');
	assert.equal(prevBestDate(heavy, plank), '2026-11-01T08:00:00Z');
	// Eigengewicht: ältere Sätze mit Gewicht (vor einem Wechsel der Erfassungsart) zählen mit
	const pu = [e('2026-10-01T16:00:00Z', [s('pu', 10, 8)]), e('2026-11-01T16:00:00Z', [s('pu', 0, 6)])];
	const [reps] = findRecords([s('pu', 0, 9)], pu.flatMap((x) => x.sets), () => 'bodyweight');
	assert.deepEqual([reps.type, reps.prevReps], ['reps', 8]);
	assert.equal(prevBestDate(reps, pu), '2026-10-01T16:00:00Z');
});

test('Auffälliger Satz ohne „Stimmt“ ist kein Bestwert (L-E07, set_logs.unsure)', () => {
	const history = [{ key: 'bp', kg: 16, reps: 10 }];
	assert.equal(findRecords([{ key: 'bp', kg: 32, reps: 10, unsure: true }], history).length, 0);
	assert.ok(findRecords([{ key: 'bp', kg: 18, reps: 10 }], [...history, { key: 'bp', kg: 40, reps: 10, unsure: true }]).length > 0);
});

test('LOG1-02: Gegengewicht – 0 kg (ohne Unterstützung) ist der beste Wert und der Vergleich', () => {
	const assisted = () => 'assisted';
	assert.deepEqual(findRecords([s('kz', 0, 8)], [s('kz', 10, 8)], assisted), [{ key: 'kz', type: 'kg', kg: 0, reps: 8, prevKg: 10 }]);
	assert.deepEqual(findRecords([s('kz', 8, 8)], [s('kz', 0, 8), s('kz', 10, 8)], assisted), [], '8 kg ist kein Bestwert, wenn 0 kg schon da war');
	assert.deepEqual(findRecords([s('kz', 0, 9)], [s('kz', 0, 8)], assisted), [{ key: 'kz', type: 'reps', kg: 0, reps: 9, prevReps: 8 }]);
	const rows = repRecords([{ started: '2026-12-01T10:00:00Z', sets: [s('kz', 10, 8)] }, { started: '2026-12-08T10:00:00Z', sets: [s('kz', 0, 6)] }], 'kz', 'assisted');
	assert.deepEqual(rows.map((r) => [r.kg, r.reps]), [[0, 6], [10, 8]]);
	// Gewicht × Wdh unverändert: 0 kg zählt dort nicht
	assert.deepEqual(repRecords([{ started: '2026-12-01T10:00:00Z', sets: [s('bp', 0, 8)] }], 'bp', 'weight_reps'), []);
});
