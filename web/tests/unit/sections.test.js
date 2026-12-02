import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withExtras, cardioSections, nextExtraId, clampSeconds, migrateParts, skippable, MAX_SECONDS } from '../../src/lib/sections.js';

const timer = (id, block) => ({ id, block, type: 'timer', seconds: 600 });
const blocks = [
	{ id: 'warm', items: [timer('warm-warm-0', 'warm')] },
	{ id: 'prep', items: [{ id: 'prep-ar-0', block: 'prep', type: 'check' }] },
	{ id: 'cardio', items: [timer('cardio-z2-0', 'cardio')] }
];

test('weitere Geräte hängen am Ausdauer-Block und bekommen fortlaufende Namen', () => {
	const out = withExtras(blocks, ['cardio-x-1', 'cardio-x-2']);
	const items = out.flatMap((b) => b.items);
	assert.deepEqual(cardioSections(items).map((x) => [x.id, x.phase, x.label, x.extra]), [
		['warm-warm-0', 'aufwaermen', 'Aufwärmen', false],
		['cardio-z2-0', 'ausdauer', 'Zone 2', false],
		['cardio-x-1', 'ausdauer', 'Zone 2 · 2', true],
		['cardio-x-2', 'ausdauer', 'Zone 2 · 3', true]
	]);
	assert.equal(withExtras(blocks, []), blocks);
});

test('ohne Ausdauer-Block entsteht einer', () => {
	const out = withExtras([blocks[0]], ['cardio-x-1']);
	assert.equal(out.at(-1).id, 'cardio');
	assert.equal(out.at(-1).items[0].type, 'timer');
});

test('IDs, Dauer-Grenzen, Weglassen nur am Ausdauertag', () => {
	assert.equal(nextExtraId([]), 'cardio-x-1');
	assert.equal(nextExtraId(['cardio-x-1', 'cardio-x-3']), 'cardio-x-4');
	assert.equal(clampSeconds(0), 60);
	assert.equal(clampSeconds(10 ** 6), MAX_SECONDS);
	assert.equal(skippable('ausdauer', 'warm'), true);
	assert.equal(skippable('ausdauer', 'prep'), true);
	assert.equal(skippable('ausdauer', 'cardio'), false);
	assert.equal(skippable('kraft', 'warm'), false);
});

test('alte Teile je Block werden auf den ersten Teil der Phase übertragen', () => {
	const sections = cardioSections(withExtras(blocks, ['cardio-x-1']).flatMap((b) => b.items));
	const warm = { device: 'rad' }, cardio = { device: 'crosstrainer' };
	assert.deepEqual(migrateParts({ warm, cardio }, sections), { 'warm-warm-0': warm, 'cardio-z2-0': cardio });
	const fresh = { 'warm-warm-0': warm };
	assert.equal(migrateParts(fresh, sections), fresh);
});
