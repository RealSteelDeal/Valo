import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restBlocks, restScale, cutRest, restOps, restSeconds, REST_CHOICES } from '../../src/lib/restCut.js';
import { changeText, planSeconds, blockScale } from '../../src/lib/budget.js';
import { sessionPlan } from '../../src/lib/data.js';
import { loadSeed } from '../helpers/seed.js';

const { exercises, templates } = loadSeed();
const kraft = () => sessionPlan(templates.find((t) => t.key === 'gk'), exercises, 'b').blocks;

/** Zustand der Einheit: `logged` { Item-ID: Sätze }, `checked` Set, `ran` { Item-ID: Sekunden }, `skip` Set. */
const state = ({ logged = {}, checked = new Set(), ran = {}, skip = new Set(), dropped = new Set() } = {}) => ({
	skipped: (id) => skip.has(id),
	dropped: (it) => dropped.has(it.id),
	logged: (it) => logged[it.id] || 0,
	checked: (it) => checked.has(it.id),
	seconds: (it) => it.seconds,
	ran: (it) => ran[it.id] || 0,
	begun: (id) => kraft().find((b) => b.id === id).items.some((it) => logged[it.id] || checked.has(it.id) || ran[it.id])
});

test('restBlocks: nur Offenes – Restzeit am Timer, offene Sätze, Erledigtes und Weggelassenes fehlen', () => {
	const blocks = kraft();
	const [warm, prep, sets, zone] = blocks;
	assert.deepEqual(REST_CHOICES, [10, 20, 30]);
	const logged = { [sets.items[0].id]: 3, [sets.items[1].id]: 1 };
	const rest = restBlocks(blocks, state({ logged, checked: new Set(prep.items.map((it) => it.id)), ran: { [warm.items[0].id]: 600 }, skip: new Set() }));
	assert.deepEqual(rest.map((b) => b.id), [sets.id, zone.id]);
	const restSets = rest[0].items;
	assert.equal(restSets.some((it) => it.id === sets.items[0].id), false, 'fertige Übung fehlt');
	const second = restSets.find((it) => it.id === sets.items[1].id);
	assert.equal(second.sets, sets.items[1].sets - 1);
	assert.equal(second.done, 1);
	assert.equal(rest[0].optional, false, 'begonnener Block ist nicht weglassbar');
	// halb gelaufener Timer: Restzeit, gelaufene Zeit dabei
	const half = restBlocks(blocks, state({ ran: { [warm.items[0].id]: 240 } }))[0];
	assert.equal(half.items[0].seconds, warm.items[0].seconds - 240);
	assert.equal(half.items[0].ran, 240);
	assert.equal(restBlocks(blocks, state({ skip: new Set(blocks.map((b) => b.id)) })).length, 0);
	assert.equal(restBlocks(blocks, state({ dropped: new Set(sets.items.map((it) => it.id)) })).some((b) => b.id === sets.id), false);
});

test('cutRest und restOps: Erfasstes bleibt, gekürzt werden offene Sätze und Restzeit; die Änderungen passen zur Vorschau', () => {
	const blocks = kraft();
	const [warm, prep, sets] = blocks;
	const logged = Object.fromEntries(sets.items.map((it) => [it.id, 1]));
	const rest = restBlocks(blocks, state({ logged, checked: new Set(prep.items.map((it) => it.id)), ran: { [warm.items[0].id]: 600 } }));
	const open = restSeconds(rest);
	assert.equal(open, planSeconds(rest));
	const cut = cutRest(rest, 30);
	assert.equal(cut.before, open);
	assert.ok(cut.after < cut.before);
	const ops = restOps(cut);
	assert.ok(Object.keys(ops.less).length > 0);
	for (const [id, n] of Object.entries(ops.less)) {
		const it = sets.items.find((x) => x.id === id);
		assert.ok(it.sets - n >= logged[id] + 1, 'mindestens ein offener Satz bleibt');
	}
	// die Zeilen nennen die Sätze der ganzen Übung („3 → 2“), nicht den Rest („2 → 1“)
	assert.ok(cut.changes.filter((c) => c.kind === 'sets').every((c) => c.from === 3 && c.to === 2), cut.changes.map(changeText).join(' | '));
	for (const d of ops.dur) assert.ok(d.by < 0 && d.by % 60 === 0);
	// nichts zu tun, wenn die Zeit reicht
	const fine = cutRest(rest, 200);
	assert.deepEqual(restOps(fine), { skip: [], dur: [], less: {} });
	assert.equal(fine.fits, true);
});

test('restScale: derselbe Faktor je Blockart wie beim Kürzen vor dem Start; ohne gelernte Dauer keiner', () => {
	const blocks = kraft();
	assert.equal(restScale(blocks, null), null);
	assert.equal(restScale([], 95), null);
	const scale = restScale(blocks, 95);
	const full = blockScale(blocks, 95);
	for (const b of blocks) assert.equal(scale(b), full(b));
	// hinzugefügter Block (nicht in der Routine): Faktor seiner Art
	assert.equal(scale({ id: 'neu', type: 'sets', items: [] }), full(blocks.find((b) => b.type === 'sets')));
	const rest = restBlocks(blocks, state());
	assert.equal(Math.round(restSeconds(rest, { scale })), 95 * 60);	// Ausdauer, die die Routine nicht hat (hinzugefügt): wie geplant, nicht der Faktor der Übungen
	const noCardio = blocks.filter((b) => b.type !== 'cardio');
	assert.equal(restScale(noCardio, 95)({ id: 'neu', type: 'cardio', items: [] }), 1);
});
