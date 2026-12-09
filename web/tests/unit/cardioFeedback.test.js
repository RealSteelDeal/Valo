import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardioParts, partsOf, cardioBests, findCardioRecords } from '../../src/lib/cardioStats.js';
import { cardioFeedback, partFeedback, nudgeAfter, todayNudge, FEEDBACK_LIMIT } from '../../src/lib/cardioFeedback.js';

const NB = ' ';
const day = (d) => `2026-11-${String(d).padStart(2, '0')}T17:00:00Z`;
const e = (d, cardio, kind = 'kraft') => ({ id: `s${d}`, started: day(d), kind, cardio });
const cross = (x) => ({ role: 'main', device: 'crosstrainer', minutes: 20, ...x });
const before = cardioParts([e(2, [cross({ level: 8, spm: 150 })])]);
const fresh = (cardio, kind = 'kraft') => partsOf(cardio, day(9), kind);

test('gleich geschafft: Lob „Wieder geschafft“ und Anstoß zur Dauer', () => {
	const [f] = cardioFeedback(fresh([cross({ level: 8, spm: 150 })]), before);
	assert.equal(f.state, 'held');
	assert.equal(f.name, 'Crosstrainer');
	assert.equal(f.text, `Wieder geschafft: 20${NB}min${NB}· Stufe${NB}8${NB}· 150${NB}Schritte/min wie zuletzt.`);
	assert.deepEqual(f.nudge, { field: 'minutes', value: 22, text: `22${NB}min statt 20` });
});

test('gehalten gilt bis 2 % darunter, mehr ist besser', () => {
	assert.equal(cardioFeedback(fresh([cross({ level: 8, spm: 147 })]), before)[0].state, 'held');
	assert.equal(cardioFeedback(fresh([cross({ level: 8, spm: 146 })]), before)[0].state, 'less');
	assert.equal(cardioFeedback(fresh([cross({ level: 7, spm: 150 })]), before)[0].state, 'less');
});

test('besser: nennt was besser war und was gehalten wurde; nach „länger“ kommt die Intensität', () => {
	const [f] = cardioFeedback(fresh([cross({ minutes: 22, level: 8, spm: 152 })]), before);
	assert.equal(f.state, 'better');
	assert.equal(f.text, `Besser als zuletzt: 2${NB}min länger und 152${NB}Schritte/min statt 150, Stufe${NB}8 gehalten.`);
	assert.deepEqual(f.nudge, { field: 'level', value: 9, text: `Stufe${NB}9 probieren` });
});

test('weniger: nur Gegenüberstellung ohne Wertung, Anstoß zurück zum letzten Stand', () => {
	const [f] = cardioFeedback(fresh([cross({ minutes: 15, level: 7 })]), before);
	assert.equal(f.state, 'less');
	assert.equal(f.text, `Heute 15${NB}min${NB}· Stufe${NB}7, zuletzt 20${NB}min${NB}· Stufe${NB}8.`);
	assert.equal(f.nudge.text, `wieder 20${NB}min${NB}· Stufe${NB}8`);
	assert.ok(!/schlecht|leider|nur|verfehlt/i.test(f.text + f.nudge.text));
});

test('kein Vergleich: erstes Mal am Gerät, Aufwärmen und Cool-down, andere Art der Einheit', () => {
	assert.deepEqual(cardioFeedback(fresh([{ role: 'main', device: 'rad', minutes: 20, watts: 120 }]), before), []);
	assert.deepEqual(cardioFeedback(fresh([{ role: 'warm', device: 'crosstrainer', minutes: 10, level: 8 }]), before), []);
	assert.deepEqual(cardioFeedback(fresh([{ role: 'cool', device: 'crosstrainer', minutes: 5 }]), before), []);
	// Ausdauertag (45 min) wird nicht mit der Ausdauer nach der Kraft (20 min) verglichen
	assert.deepEqual(cardioFeedback(fresh([cross({ minutes: 45, level: 8 })], 'ausdauer'), before), []);
	assert.equal(partFeedback(null, before), null);
});

test('je Gerät der längste Hauptteil, höchstens zwei Zeilen', () => {
	const past = cardioParts([e(2, [cross({}), { role: 'main', device: 'rad', minutes: 20 }, { role: 'main', device: 'rudern', minutes: 20 }])]);
	const list = cardioFeedback(fresh([cross({ minutes: 5 }), cross({}), { role: 'main', device: 'rad', minutes: 20 }, { role: 'main', device: 'rudern', minutes: 20 }]), past);
	assert.equal(list.length, FEEDBACK_LIMIT);
	assert.deepEqual(list.map((f) => [f.device, f.state]), [['crosstrainer', 'held'], ['rad', 'held']]);
});

test('gedämpft: Zeile bleibt, kein Anstoß zu mehr; „wieder …“ bleibt', () => {
	assert.equal(cardioFeedback(fresh([cross({ level: 8, spm: 150 })]), before, { quiet: true })[0].nudge, null);
	assert.ok(cardioFeedback(fresh([cross({ minutes: 10 })]), before, { quiet: true })[0].nudge);
});

test('Anstoß: je Gerät ein kleiner Schritt, ab 60 min nur Intensität, Stufe höchstens 30', () => {
	const longer = [{ key: 'minutes', state: 'better' }];
	assert.equal(nudgeAfter({ device: 'rad', minutes: 20, watts: 130, rpm: 85 }, longer).text, `135${NB}W statt 130`);
	assert.equal(nudgeAfter({ device: 'rad', minutes: 20, rpm: 85 }, longer).text, `22${NB}min statt 20`); // U/min ist nie Ziel
	assert.equal(nudgeAfter({ device: 'laufband_gehen', minutes: 20, speed_kmh: 5.5 }, longer).text, `5,7${NB}km/h statt 5,5`);
	assert.equal(nudgeAfter({ device: 'laufen', minutes: 30, distance_km: 5 }, longer).text, `5:55${NB}min/km probieren`);
	assert.equal(nudgeAfter({ device: 'stepper', minutes: 5 }, []).text, `6${NB}min statt 5`);
	assert.equal(nudgeAfter({ device: 'crosstrainer', minutes: 60, level: 8 }, []).text, `Stufe${NB}9 probieren`);
	assert.equal(nudgeAfter({ device: 'crosstrainer', minutes: 60, level: 30 }, []), null);
	assert.equal(nudgeAfter({ device: 'stepper', minutes: 60 }, []), null);
});

test('Ziel heute auf der Timer-Karte = Anstoß der letzten Zusammenfassung', () => {
	const past = cardioParts([e(2, [cross({ level: 8 })]), e(9, [cross({ level: 8 })])]);
	assert.equal(todayNudge(past, 'crosstrainer', 'kraft'), `22${NB}min statt 20`);
	const up = cardioParts([e(2, [cross({ level: 8 })]), e(9, [cross({ minutes: 22, level: 8 })])]);
	assert.equal(todayNudge(up, 'crosstrainer', 'kraft'), `Stufe${NB}9 probieren`);
	assert.equal(todayNudge(before, 'crosstrainer', 'kraft'), `22${NB}min statt 20`); // nur ein Mal: Dauer
	assert.equal(todayNudge(before, 'rad', 'kraft'), '');
	assert.equal(todayNudge(before, 'crosstrainer', 'ausdauer'), '');
});

test('U/min ist Bestwert am Rad (ab 10 min), nie „zum ersten Mal“', () => {
	const past = cardioParts([e(2, [{ role: 'main', device: 'rad', minutes: 20, rpm: 80 }])]);
	assert.ok(cardioBests(past, 'rad').some((b) => b.key === 'rpm' && b.value === 80));
	assert.deepEqual(findCardioRecords(fresh([{ role: 'main', device: 'rad', minutes: 20, rpm: 85 }]), past).map((r) => [r.metric, r.value, r.prev]), [['rpm', 85, 80]]);
	assert.deepEqual(findCardioRecords(fresh([{ role: 'main', device: 'rad', minutes: 5, rpm: 120 }]), past), []);
	assert.deepEqual(findCardioRecords(fresh([{ role: 'main', device: 'rad', minutes: 20, rpm: 85 }]), []), []);
});

test('Datenschutz: nie in Mitteilungen, CSV, Health, Push', () => {
	for (const f of ['push.js', 'localNotify.js', 'health.js', 'stats.js', 'csv.js', 'service-worker.js']) {
		const src = readFileSync(new URL(`../../src/${f === 'service-worker.js' ? '' : 'lib/'}${f}`, import.meta.url), 'utf8');
		assert.ok(!/cardioFeedback/.test(src), f);
	}
});
