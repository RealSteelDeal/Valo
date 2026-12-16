import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCompare, strengthTrend, setShort } from '../../src/lib/strengthTrend.js';

const DAY = 864e5;
const now = Date.UTC(2026, 11, 15, 12);
const ex = [{ key: 'bp', name: 'Bankdrücken', kind: 'kraft' }, { key: 'row', name: 'Rudern', kind: 'kraft' }, { key: 'rad', name: 'Rad', kind: 'cardio' }];
const e = (daysAgo, sets) => ({ started: new Date(now - daysAgo * DAY).toISOString(), sets });

test('loadCompare: ±15 % gilt als etwa wie sonst (G)', () => {
	assert.equal(loadCompare(100, 100), 'etwa wie sonst');
	assert.equal(loadCompare(114, 100), 'etwa wie sonst');
	assert.equal(loadCompare(120, 100), 'mehr als sonst ↑');
	assert.equal(loadCompare(80, 100), 'weniger als sonst ↓');
	assert.equal(loadCompare(50, 0), '');
});

test('strengthTrend: bester Arbeitssatz der letzten 4 Wochen gegen die 4 davor (L-V01)', () => {
	const list = [
		e(3, [{ key: 'bp', kg: 42.5, reps: 8 }, { key: 'bp', kg: 50, reps: 3, type: 'warmup' }, { key: 'row', kg: 30, reps: 10 }]),
		e(35, [{ key: 'bp', kg: 40, reps: 8 }, { key: 'row', kg: 30, reps: 10 }]),
		e(70, [{ key: 'bp', kg: 20, reps: 8 }])
	];
	const t = strengthTrend(list, ex, { now });
	assert.equal(t.rows.length, 2);
	const bp = t.rows.find((r) => r.key === 'bp');
	assert.deepEqual(bp.now, { kg: 42.5, reps: 8 });
	assert.deepEqual(bp.then, { kg: 40, reps: 8 });
	assert.equal(bp.dir, 1);
	assert.equal(t.rows.find((r) => r.key === 'row').dir, 0);
	assert.equal(t.headline, '1 von 2 Übungen stärker');
	assert.equal(setShort(bp.now), '42,5 kg × 8');
	assert.equal(bp.unit, 'kg');
});

test('strengthTrend: Gewichtsbezug je Übung (M-08, load_ref aus B1)', () => {
	const db = [{ key: 'kh', name: 'Kurzhantel-Bankdrücken', kind: 'kraft', gear: ['kurzhantel'] }, { key: 'lh', name: 'Kniebeuge', kind: 'kraft', load_ref: 'total' }];
	const list = [e(3, [{ key: 'kh', kg: 22, reps: 10 }, { key: 'lh', kg: 60, reps: 5 }]), e(35, [{ key: 'kh', kg: 20, reps: 10 }, { key: 'lh', kg: 60, reps: 5 }])];
	const rows = strengthTrend(list, db, { now }).rows;
	const kh = rows.find((r) => r.key === 'kh');
	assert.equal(kh.unit, 'kg je Hantel');
	assert.equal(setShort(kh.now, kh.unit), '22\u00a0kg je Hantel\u00a0×\u00a010');
	assert.equal(rows.find((r) => r.key === 'lh').unit, 'kg mit Stange');
});

test('strengthTrend: gedämpft neutral, ohne Vergleichsfenster leer, höchstens 4', () => {
	const list = [e(2, [{ key: 'bp', kg: 45, reps: 8 }]), e(40, [{ key: 'bp', kg: 40, reps: 8 }])];
	assert.equal(strengthTrend(list, ex, { now, damped: true }).headline, 'Verlauf deiner Hauptübungen');
	assert.equal(strengthTrend([list[0]], ex, { now }).rows.length, 0);
	const many = Array.from({ length: 6 }, (_, i) => ({ key: 'k' + i, name: 'Ü' + i, kind: 'kraft' }));
	const sets = many.map((m) => ({ key: m.key, kg: 10, reps: 5 }));
	assert.equal(strengthTrend([e(1, sets), e(30, sets)], many, { now }).rows.length, 4);
	assert.equal(strengthTrend([e(1, sets), e(30, sets)], many, { now }).headline, 'Gehalten – das zählt auch');
});

test('recentRecords: neue Bestwerte über alle Übungen, neueste zuerst, ohne „zum ersten Mal“ (L-W02)', async () => {
	const { recentRecords } = await import('../../src/lib/records.js');
	const tr = () => 'weight_reps';
	const list = [
		{ started: '2026-12-01T10:00:00', sets: [{ key: 'bp', kg: 40, reps: 8 }] },
		{ started: '2026-12-08T10:00:00', sets: [{ key: 'bp', kg: 42.5, reps: 8 }, { key: 'row', kg: 30, reps: 10 }] },
		{ started: '2026-12-03T10:00:00', sets: [{ key: 'bp', kg: 40, reps: 10 }] }
	];
	const r = recentRecords(list, tr);
	assert.deepEqual(r.map((x) => [x.key, x.kg, x.reps]), [['bp', 42.5, 8], ['bp', 40, 10]]);
	assert.equal(r[0].date.getDate(), 8);
});
