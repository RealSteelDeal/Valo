import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutPlan, changeText, planSeconds, BUDGET_CHOICES, MIN_ZONE2_SEC } from '../../src/lib/budget.js';
import { sessionPlan } from '../../src/lib/data.js';
import { blockSeconds, estimateMinutes } from '../../src/lib/routine.js';
import { loadSeed } from '../helpers/seed.js';

const { exercises, templates } = loadSeed();
const plan = (key, phase = 'a') => sessionPlan(templates.find((t) => t.key === key), exercises, phase).blocks;
const kraft = () => plan('gk', 'b'); // Krafttag – Aufbau (3 Sätze, Zone 2 20 min)
const ausdauer = () => plan('mi');
const texts = (r) => r.changes.map(changeText);
const block = (r, id) => r.blocks.find((b) => b.id === id);
const sets = (r) => block(r, 'kraft').items.map((it) => it.sets);

test('Schätzung der Standardvorlagen: Krafttag Aufbau 61 min, Ausdauertag 57 min', () => {
	assert.deepEqual(BUDGET_CHOICES, [30, 45, 60]);
	assert.equal(planSeconds(kraft()), 3675);
	assert.deepEqual(kraft().map(blockSeconds), [600, 120, 1755, 1200]);
	assert.equal(planSeconds(ausdauer()), 3420);
	assert.equal(planSeconds(ausdauer(), { warm: true }), 2820);
});

test('Krafttag Aufbau → 45 min: Aufwärmen 5, je Supersatz ein Satz weniger, Zone 2 18 min', () => {
	const r = cutPlan(kraft(), 45);
	assert.equal(r.before, 3675);
	assert.equal(r.after, 2670);
	assert.equal(r.fits, true);
	assert.equal(r.warn, false);
	assert.deepEqual(r.skip, {});
	assert.deepEqual(texts(r), [
		'Kürzer: Aufwärmen 10 → 5 min',
		'Weniger Sätze: Supersatz D (Hyperextension) 3 → 2',
		'Weniger Sätze: Supersatz C (Bizeps-Curls am Kabel + Trizeps-Pushdown am Kabel) 3 → 2',
		'Weniger Sätze: Supersatz B (Brustpresse Maschine, neutraler Griff + Rudern am Kabel, neutral) 3 → 2',
		'Weniger Sätze: Supersatz A (Beinpresse + Latzug, enger neutraler Griff) 3 → 2',
		'Kürzer: Ausdauer 20 → 18 min'
	]);
	assert.deepEqual(r.changes.map((c) => c.kind), ['warm', 'sets', 'sets', 'sets', 'sets', 'zone2']);
	assert.deepEqual(sets(r), [2, 2, 2, 2, 2, 2, 2]);
	assert.equal(block(r, 'warm').items[0].seconds, 300);
	assert.equal(block(r, 'cardio').items[0].seconds, 1080);
	assert.equal(block(r, 'cardio').minutes, 18);
	assert.equal(block(r, 'warm').minutes, 5);
	assert.equal(Math.round(r.after / 60), 45);
});

test('Krafttag Aufbau → 30 min: nicht erreichbar, Minimum ca. 42 min, Vorbereitung bleibt', () => {
	const r = cutPlan(kraft(), 30);
	assert.equal(r.fits, false);
	assert.equal(r.after, 300 + 120 + 1170 + 900);
	assert.equal(Math.round(r.after / 60), 42);
	assert.equal(block(r, 'prep').items.length, 3);
	assert.ok(!r.skip.prep);
	assert.equal(r.warn, false);
	assert.equal(block(r, 'cardio').items[0].seconds, MIN_ZONE2_SEC);
});

test('Ausdauertag 57 → 30 min: Aufwärmen weg, Zone 2 45 → 28 min, Vorbereitung bleibt', () => {
	const r = cutPlan(ausdauer(), 30);
	assert.deepEqual(r.skip, { warm: true });
	assert.deepEqual(texts(r), ['Weggelassen: Aufwärmen (weglassbar)', 'Kürzer: Ausdauer 45 → 28 min']);
	assert.equal(r.after, 1800);
	assert.equal(r.fits, true);
	assert.equal(r.warn, false);
});

test('Ausdauertag → 15 min: Aufwärmen weg, Zone 2 15 min, Vorbereitung weg mit Warnung', () => {
	const r = cutPlan(ausdauer(), 15);
	assert.deepEqual(r.skip, { warm: true, prep: true });
	assert.deepEqual(r.changes.map((c) => c.kind), ['skip', 'zone2', 'prep']);
	assert.equal(changeText(r.changes[2]), 'Schulter-Vorbereitung fällt weg – nur, weil es sonst nicht reicht.');
	assert.equal(r.after, 900);
	assert.equal(r.warn, true);
	assert.equal(r.fits, true);
});

const cardio = (id, role, zone2, min, optional = false) => ({ id, type: 'cardio', name: id, optional, cardio: { role, zone2 }, minutes: min, items: [{ id: `${id}-i`, type: 'timer', seconds: min * 60 }] });
const stretch = (id, optional) => ({ id, type: 'stretch', name: 'Dehnen', optional, minutes: 2, items: [{ id: `${id}-1`, type: 'check', name: 'Waden', sets: 2, hold: 30, side: true }] });
const check = (id, optional) => ({ id, type: 'check', name: 'Mobilität', optional, minutes: 2, items: [{ id: `${id}-1`, type: 'check', sets: 1 }, { id: `${id}-2`, type: 'check', sets: 1 }] });
const setsBlock = (id, items) => ({ id, type: 'sets', name: 'Kraft', optional: false, minutes: 10, items });
const item = (id, group, n, rest) => ({ id, type: 'sets', name: id, group, sets: n, rest, reps: '12' });

test('Reihenfolge: weglassbarer Dehnblock fällt vor dem Kürzen des Aufwärmens weg', () => {
	const blocks = [cardio('warm', 'warm', false, 10), stretch('st', true), cardio('z', 'main', true, 20)];
	const total = planSeconds(blocks); // 600 + 120 + 1200
	const r = cutPlan(blocks, Math.floor((total - 60) / 60));
	assert.deepEqual(r.changes.map((c) => c.kind), ['skip']);
	assert.deepEqual(r.skip, { st: true });
	assert.equal(block(r, 'warm').items[0].seconds, 600);
});

test('Nicht weglassbare Checkliste bleibt immer, Zone 2 nie unter 15 min, Dehnen auf 1 Satz', () => {
	const blocks = [check('prep', false), stretch('st', false), cardio('z', 'main', true, 30), cardio('cool', 'cool', false, 10)];
	const r = cutPlan(blocks, 1);
	assert.deepEqual(r.skip, {});
	assert.equal(block(r, 'prep').items.length, 2);
	assert.equal(block(r, 'z').items[0].seconds, 900);
	assert.equal(block(r, 'cool').items[0].seconds, 300);
	assert.equal(block(r, 'st').items[0].sets, 1);
	assert.equal(block(r, 'st').items[0].hold, 30);
	assert.deepEqual(r.changes.map((c) => c.kind), ['cool', 'stretch', 'zone2']);
	assert.equal(r.fits, false);
	assert.equal(r.warn, false);
});

test('Supersatz wird gemeinsam gekürzt, Pausen bleiben, je Übung höchstens ein Satz weniger', () => {
	const blocks = [setsBlock('kraft', [item('a1', 'A', 3, 0), item('a2', 'A', 3, 90), item('b', '', 4, 60)])];
	const before = planSeconds(blocks);
	const r = cutPlan(blocks, 1);
	assert.deepEqual(block(r, 'kraft').items.map((it) => [it.sets, it.rest]), [[2, 0], [2, 90], [3, 60]]);
	assert.deepEqual(r.changes.map((c) => [c.label, c.from, c.to]), [['b', 4, 3], ['Supersatz A (a1 + a2)', 3, 2]]);
	assert.equal(before - r.after, 45 + 60 + 2 * 45 + 90);
	assert.equal(blocks[0].items[0].sets, 3, 'Eingabe bleibt unverändert');
});

test('Nichts Kürzbares: keine Änderungen, aber passt nicht (das Sheet startet dann ungekürzt)', () => {
	// Aufwärmen schon auf 5 min, Hauptteil ohne Zone 2 wird nie gekürzt, nichts weglassbar
	const blocks = [cardio('warm', 'warm', false, 5), cardio('m', 'main', false, 40)];
	const r = cutPlan(blocks, 30);
	assert.deepEqual(r.changes, []);
	assert.equal(r.fits, false);
	assert.equal(r.after, 2700);
});

test('Budget ≥ Plan: keine Änderungen, passt; gleiches Ergebnis bei gleichem Aufruf', () => {
	const r = cutPlan(kraft(), 90);
	assert.deepEqual(r.changes, []);
	assert.equal(r.fits, true);
	assert.equal(r.after, r.before);
	assert.deepEqual(cutPlan(kraft(), 45), cutPlan(kraft(), 45));
	assert.deepEqual(cutPlan(ausdauer(), 15), cutPlan(ausdauer(), 15));
});

test('Regression: blockSeconds und estimateMinutes der Standardvorlagen unverändert', () => {
	assert.deepEqual(plan('gk', 'a').map(estimateMinutes), [10, 2, 20, 28]);
	assert.deepEqual(kraft().map(estimateMinutes), [10, 2, 29, 20]);
	assert.deepEqual(ausdauer().map(estimateMinutes), [10, 2, 45]);
	assert.equal(estimateMinutes({ type: 'check', items: [] }), 1);
});

test('Planvorschlag-Optionen: minSets hält die Untergrenze, later kürzt markierte Supersätze erst zuletzt', () => {
	const two = () => kraft().map((b) => (b.id === 'kraft' ? { ...b, items: b.items.map((it) => ({ ...it, sets: 2 })) } : b));
	const plain = cutPlan(two(), 40);
	assert.deepEqual(sets(plain), [2, 2, 1, 1, 1, 1, 1], 'ohne Option bis 1 Satz');
	const kept = cutPlan(two(), 40, { minSets: 2 });
	assert.deepEqual(sets(kept), [2, 2, 2, 2, 2, 2, 2], 'nie unter 2 Sätze');
	assert.equal(kept.fits, false);
	assert.deepEqual(kept.changes.map((c) => c.kind), ['warm', 'zone2']);

	assert.deepEqual(texts(cutPlan(kraft(), 52)).slice(1), [
		'Weniger Sätze: Supersatz D (Hyperextension) 3 → 2',
		'Weniger Sätze: Supersatz C (Bizeps-Curls am Kabel + Trizeps-Pushdown am Kabel) 3 → 2'
	]);
	const focus = cutPlan(kraft(), 52, { later: (it) => it.key === 'hy' });
	assert.deepEqual(texts(focus).slice(1), [
		'Weniger Sätze: Supersatz C (Bizeps-Curls am Kabel + Trizeps-Pushdown am Kabel) 3 → 2',
		'Weniger Sätze: Supersatz B (Brustpresse Maschine, neutraler Griff + Rudern am Kabel, neutral) 3 → 2'
	], 'Supersatz D (Schwerpunkt) bleibt bei 3 Sätzen');
	assert.deepEqual(sets(focus), [3, 3, 2, 2, 2, 2, 3]);
	assert.deepEqual(cutPlan(kraft(), 45, { later: () => true }).after, cutPlan(kraft(), 45).after, 'alle markiert = wie ohne Option');
});
