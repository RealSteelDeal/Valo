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

test('strengthJourney: erster Arbeitssatz gegen den besten der letzten 4 Wochen, häufigste zuerst', async () => {
	const { strengthJourney, JOURNEY_MAX } = await import('../../src/lib/strengthTrend.js');
	const list = [
		e(2, [{ key: 'bp', kg: 62.5, reps: 8 }, { key: 'row', kg: 30, reps: 13 }]),
		e(20, [{ key: 'bp', kg: 65, reps: 6 }, { key: 'bp', kg: 80, reps: 2, type: 'warmup' }]),
		e(40, [{ key: 'bp', kg: 50, reps: 8 }, { key: 'row', kg: 30, reps: 10 }]),
		e(90, [{ key: 'bp', kg: 40, reps: 8 }, { key: 'bp', kg: 42.5, reps: 5 }, { key: 'rad', kg: 0, reps: 1 }])
	];
	const j = strengthJourney(list, ex, { now });
	assert.equal(JOURNEY_MAX, 4);
	assert.deepEqual(j.rows.map((r) => r.key), ['bp', 'row']);
	const bp = j.rows[0];
	assert.deepEqual(bp.first, { kg: 42.5, reps: 5 });
	assert.deepEqual(bp.now, { kg: 65, reps: 6 });
	assert.equal(bp.gain, '+22,5\u00a0kg');
	assert.equal(j.rows[1].gain, '+3\u00a0Wdh');
	assert.equal(j.up, 2);
	assert.equal(+j.since, now - 90 * DAY);
});

test('strengthJourney: erst wenn der Anfang vor den letzten 4 Wochen liegt; Rückschritt ohne Hervorhebung; Gegengewicht sinkt', async () => {
	const { strengthJourney } = await import('../../src/lib/strengthTrend.js');
	assert.deepEqual(strengthJourney([e(2, [{ key: 'bp', kg: 50, reps: 8 }]), e(20, [{ key: 'bp', kg: 40, reps: 8 }])], ex, { now }).rows, []);
	assert.deepEqual(strengthJourney([e(60, [{ key: 'bp', kg: 50, reps: 8 }]), e(40, [{ key: 'bp', kg: 55, reps: 8 }])], ex, { now }).rows, [], 'nichts in den letzten 4 Wochen');
	const down = strengthJourney([e(2, [{ key: 'bp', kg: 40, reps: 8 }]), e(60, [{ key: 'bp', kg: 50, reps: 8 }])], ex, { now });
	assert.equal(down.rows[0].dir, -1);
	assert.equal(down.rows[0].gain, '');
	assert.equal(down.up, 0);
	const assisted = [{ key: 'kz', name: 'Klimmzug', kind: 'kraft', tracking: 'assisted' }];
	const a = strengthJourney([e(2, [{ key: 'kz', kg: 20, reps: 8 }]), e(60, [{ key: 'kz', kg: 30, reps: 8 }])], assisted, { now });
	assert.equal(a.rows[0].dir, 1);
	assert.equal(a.rows[0].gain, '−10\u00a0kg');
	assert.equal(strengthJourney([], ex, { now }).since, null);
	assert.equal(strengthJourney(list0(), ex, { now, damped: true }).damped, true);
});
const list0 = () => [e(2, [{ key: 'bp', kg: 62.5, reps: 8 }]), e(90, [{ key: 'bp', kg: 40, reps: 8 }])];

test('journeyLine: nur mit Zuwachs und wenn der Trainer sprechen darf, je Monat fest', async () => {
	const { journeyLine, JOURNEY } = await import('../../src/lib/momentLines.js');
	const a = journeyLine({ key: '2026-12', up: 2 });
	assert.ok(JOURNEY.includes(a));
	assert.equal(journeyLine({ key: '2026-12', up: 2 }), a);
	assert.equal(journeyLine({ key: '2026-12', up: 0 }), '');
	assert.equal(journeyLine({ key: '2026-12', up: 2, show: false }), '');
	for (const s of JOURNEY) { assert.ok(!/[!–—]/.test(s)); assert.ok(s.split(/\s+/).length <= 12, s); }
});

test('strengthJourney: Übungen mit unklarem alten Gewichtsbezug fehlen, bis „Alte Einträge prüfen“ sie abgehakt hat', async () => {
	const { strengthJourney } = await import('../../src/lib/strengthTrend.js');
	const { REVIEW_BEFORE } = await import('../../src/lib/loadRefReview.js');
	const kh = [{ key: 'kh', name: 'Kurzhantel-Drücken', kind: 'kraft', load_ref: 'per_dumbbell' }, { key: 'ma', name: 'Maschine', kind: 'kraft', load_ref: 'stack' }];
	const t = REVIEW_BEFORE + 40 * DAY;
	const at = (ms, sets) => ({ started: new Date(ms).toISOString(), sets: sets.map((s) => ({ type: '', ...s })) });
	const list = [at(REVIEW_BEFORE - 5 * DAY, [{ key: 'kh', kg: 32, reps: 8 }, { key: 'ma', kg: 40, reps: 8 }]), at(t - DAY, [{ key: 'kh', kg: 18, reps: 8 }, { key: 'ma', kg: 50, reps: 8 }])];
	assert.deepEqual(strengthJourney(list, kh, { now: t }).rows.map((r) => r.key), ['ma']);
	assert.deepEqual(strengthJourney(list, kh, { now: t, checked: { kh: '2026-12-20' } }).rows.map((r) => r.key).sort(), ['kh', 'ma']);
	const later = [at(REVIEW_BEFORE + DAY, [{ key: 'kh', kg: 16, reps: 8 }]), at(t - DAY, [{ key: 'kh', kg: 18, reps: 8 }])];
	assert.deepEqual(strengthJourney(later, kh, { now: t }).rows.map((r) => r.key), ['kh'], 'Anfang nach dem Stichtag: Bezug klar');
});
