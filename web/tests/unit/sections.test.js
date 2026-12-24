import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withExtras, cardioSections, nextExtraId, clampSeconds, migrateParts, skippable, phaseOf, roleOf, extraItem, partPrefill, partWindows, MAX_SECONDS } from '../../src/lib/sections.js';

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
		['cardio-z2-0', 'ausdauer', 'Ausdauer', false],
		['cardio-x-1', 'ausdauer', 'Ausdauer · 2', true],
		['cardio-x-2', 'ausdauer', 'Ausdauer · 3', true]
	]);
	assert.equal(withExtras(blocks, []), blocks);
});

test('ohne Ausdauer-Block entsteht einer', () => {
	const out = withExtras([blocks[0]], ['cardio-x-1']);
	assert.equal(out.at(-1).id, 'cardio');
	assert.equal(out.at(-1).items[0].type, 'timer');
});

test('IDs, Dauer-Grenzen, Weglassen nur am Ausdauertag', () => {
	assert.equal(nextExtraId([], undefined, ''), 'cardio-x-1');
	assert.match(nextExtraId([]), /^cardio-x-1[a-z]{3}$/, 'eindeutig über drei Zeichen');
	assert.equal(nextExtraId(['cardio-x-2abc', 'cardio-x-1'], undefined, 'zzz'), 'cardio-x-3zzz', 'Nummer aus IDs mit Zeichen');
	assert.equal(nextExtraId(['cardio-x-1', 'cardio-x-3'], undefined, ''), 'cardio-x-4');
	assert.equal(clampSeconds(0), 60);
	assert.equal(clampSeconds(10 ** 6), MAX_SECONDS);
	// Blöcke ohne `optional` (alte Daten): Regel über Art und Block-ID.
	assert.equal(skippable({ id: 'warm' }, 'ausdauer'), true);
	assert.equal(skippable({ id: 'prep' }, 'ausdauer'), true);
	assert.equal(skippable({ id: 'cardio' }, 'ausdauer'), false);
	assert.equal(skippable({ id: 'warm' }, 'kraft'), false);
	assert.equal(skippable(undefined, 'ausdauer'), false);
});

test('alte Teile je Block werden auf den ersten Teil der Phase übertragen', () => {
	const sections = cardioSections(withExtras(blocks, ['cardio-x-1']).flatMap((b) => b.items));
	const warm = { device: 'rad' }, cardio = { device: 'crosstrainer' };
	assert.deepEqual(migrateParts({ warm, cardio }, sections), { 'warm-warm-0': warm, 'cardio-z2-0': cardio });
	const fresh = { 'warm-warm-0': warm };
	assert.equal(migrateParts(fresh, sections), fresh);
});

// Format 2: Rolle und Zone 2 stehen am Block bzw. am aufgelösten Item.
const meta = (role, zone2, activity = '') => ({ role, zone2, activity, watts: 0, speed_kmh: 0, incline_pct: 0 });
const cblock = (id, name, cardio) => ({ id, name, type: 'cardio', optional: false, cardio, items: [{ id: `${id}-i`, block: id, type: 'timer', seconds: 600, cardio }] });
const routine = [
	cblock('warm', 'Aufwärmen', meta('warm', false)),
	{ id: 'kraft', name: 'Kraft', type: 'sets', optional: false, items: [{ id: 'k1', block: 'kraft', type: 'sets' }] },
	cblock('cardio', 'Zone 2', meta('main', true, 'rad')),
	cblock('b1a2b', 'Zone 2', meta('main', true)),
	cblock('b3c4d', 'Cardio', meta('main', false)),
	cblock('b5e6f', 'Cool-down', meta('cool', false))
];

test('phaseOf/roleOf aus den Cardio-Vorgaben, ohne sie über die Block-ID', () => {
	const items = routine.flatMap((b) => b.items).filter((it) => it.type === 'timer');
	assert.deepEqual(items.map((it) => [phaseOf(it), roleOf(it)]), [['aufwaermen', 'warm'], ['ausdauer', 'main'], ['ausdauer', 'main'], ['aufwaermen', 'main'], ['aufwaermen', 'cool']]);
	assert.deepEqual([phaseOf(timer('w', 'warm')), roleOf(timer('w', 'warm'))], ['aufwaermen', 'warm']);
	assert.deepEqual([phaseOf(timer('c', 'cardio')), roleOf(timer('c', 'cardio'))], ['ausdauer', 'main']);
});

test('skippable(block) folgt optional, auch gegen die alte Regel', () => {
	assert.equal(skippable({ id: 'warm', optional: false }, 'ausdauer'), false);
	assert.equal(skippable({ id: 'b1a2b', optional: true }, 'kraft'), true);
});

test('Extras je Block: Hauptteil mit den Vorgaben des Blocks, Namen aus dem Block', () => {
	const out = withExtras(routine, ['b1a2b-x-1', 'cardio-x-1', 'cardio-x-2']);
	const zone2 = out.find((b) => b.id === 'cardio');
	assert.deepEqual(zone2.items.map((it) => it.id), ['cardio-i', 'cardio-x-1', 'cardio-x-2']);
	assert.deepEqual(zone2.items[1].cardio, meta('main', true, 'rad'));
	assert.equal(out.find((b) => b.id === 'b1a2b').items[1].id, 'b1a2b-x-1');
	const items = out.flatMap((b) => b.items);
	assert.deepEqual(cardioSections(items, out).map((x) => [x.id, x.label, x.phase, x.role]), [
		['warm-i', 'Aufwärmen', 'aufwaermen', 'warm'],
		['cardio-i', 'Zone 2', 'ausdauer', 'main'],
		['cardio-x-1', 'Zone 2 · 2', 'ausdauer', 'main'],
		['cardio-x-2', 'Zone 2 · 3', 'ausdauer', 'main'],
		['b1a2b-i', 'Zone 2 · 4', 'ausdauer', 'main'],
		['b1a2b-x-1', 'Zone 2 · 5', 'ausdauer', 'main'],
		['b3c4d-i', 'Cardio', 'aufwaermen', 'main'],
		['b5e6f-i', 'Cool-down', 'aufwaermen', 'cool']
	]);
	// Ohne Blöcke nach Rolle: jeder Hauptteil heißt „Ausdauer“ (ein Topf seit 7. 12. 2026), fortlaufend nummeriert.
	assert.deepEqual(cardioSections(items).map((x) => x.label).slice(-2), ['Ausdauer · 6', 'Cool-down']);
	assert.equal(nextExtraId(['cardio-x-1', 'b1a2b-x-4'], 'b1a2b', ''), 'b1a2b-x-5');
	assert.equal(nextExtraId(['b1a2b-x-4'], undefined, ''), 'cardio-x-1');
});

test('alte cardio-x-n ohne Block „cardio“ landen am letzten Zone-2-Block', () => {
	const blocks = [cblock('warm', 'Aufwärmen', meta('warm', false)), cblock('b1', 'Rad', meta('main', true)), cblock('b2', 'Laufband', meta('main', true)), cblock('b3', 'Cool-down', meta('cool', false))];
	const out = withExtras(blocks, ['cardio-x-1']);
	assert.deepEqual(out.map((b) => b.items.length), [1, 1, 2, 1]);
	assert.equal(out[2].items[1].block, 'b2');
	assert.equal(phaseOf(out[2].items[1]), 'ausdauer');
	// Ohne Zone-2-Block entsteht einer, das Gerät zählt weiter als Zone 2.
	const only = withExtras([blocks[0], blocks[3]], ['cardio-x-1']);
	assert.equal(only.length, 3);
	assert.equal(phaseOf(only[2].items[0]), 'ausdauer');
});

test('extraItem übernimmt Vorgaben und weglassbar vom Block', () => {
	const it = extraItem('b1-x-1', { id: 'b1', optional: true, cardio: meta('warm', true, 'rudern') }, 300);
	assert.deepEqual([it.block, it.seconds, it.optional, it.extra, it.cardio.role, it.cardio.activity], ['b1', 300, true, true, 'main', 'rudern']);
});

test('Vorbelegung: Vorgabe des Blocks vor zuletzt gewählt, Cool-down nutzt Aufwärmen', () => {
	const last = { warm: 'rad', cardio: 'crosstrainer' };
	const lb = { ...meta('main', true, 'laufband_gehen'), speed_kmh: 5.5, incline_pct: 8, watts: 120 };
	assert.deepEqual(partPrefill({ cardio: lb }, last), { device: 'laufband_gehen', speed_kmh: '5,5', incline_pct: '8', watts: '' });
	assert.deepEqual(partPrefill({ cardio: meta('main', true) }, last), { device: 'crosstrainer', speed_kmh: '', incline_pct: '', watts: '' });
	assert.equal(partPrefill({ cardio: meta('cool', false) }, last).device, 'rad');
	assert.equal(partPrefill({ block: 'warm' }, last).device, 'rad');
	assert.equal(partPrefill({ block: 'cardio' }, {}).device, '');
});

test('Pulsfenster ohne Timer nach der Rolle: Aufwärmen vorn, Cool-down hinten, Hauptteile nacheinander davor', () => {
	const total = 3600;
	assert.deepEqual(partWindows([
		{ id: 'warm', role: 'warm', minutes: 10 },
		{ id: 'z2', role: 'main', minutes: 20 },
		{ id: 'cool', role: 'cool', minutes: 5 }
	], total), { warm: [0, 600], z2: [2100, 3300], cool: [3300, 3600] });
	// Zwei Zone-2-Blöcke bekommen nicht dasselbe Fenster; Teile ohne Minuten keins.
	assert.deepEqual(partWindows([
		{ id: 'rad', role: 'main', minutes: 20 },
		{ id: 'rad-x-1', role: 'main', minutes: 10 },
		{ id: 'band', role: 'main', minutes: 20 },
		{ id: 'leer', role: 'warm', minutes: 0 }
	], total), { rad: [600, 1800], 'rad-x-1': [1800, 2400], band: [2400, 3600] });
	assert.deepEqual(partWindows([{ id: 'z2', role: 'main', minutes: 90 }], total), { z2: [0, 3600] }, 'nicht vor den Start');
});

test('Teile heißen mit Blöcken wie ihr Block, weitere Geräte „<Block> · 2“', () => {
	const blocks = withExtras([
		{ id: 'b1', name: 'Rad', type: 'cardio', cardio: { role: 'main', zone2: true }, items: [{ id: 'i1', block: 'b1', type: 'timer', cardio: { role: 'main', zone2: true } }] },
		{ id: 'b2', name: 'Laufband', type: 'cardio', cardio: { role: 'main', zone2: true }, items: [{ id: 'i2', block: 'b2', type: 'timer', cardio: { role: 'main', zone2: true } }] }
	], ['b1-x-1']);
	const items = blocks.flatMap((b) => b.items);
	assert.deepEqual(cardioSections(items, blocks).map((x) => x.label), ['Rad', 'Rad · 2', 'Laufband']);
});

test('Überzeit: timerRan zählt über die Sollzeit, höchstens 180 min; Rückfrage erst ab einer Minute mehr', async () => {
	const { timerRan, timerOver, overQuestion, MAX_SECONDS } = await import('../../src/lib/sections.js');
	const now = 1_000_000;
	assert.equal(timerRan(null, 900, now), 0);
	assert.equal(timerRan({ left: 900, since: null }, 900, now), 0);
	assert.equal(timerRan({ left: 900, since: now - 300_000 }, 900, now), 300); // läuft, 5 von 15 min
	assert.equal(timerOver({ left: 900, since: now - 300_000 }, 900, now), 0);
	assert.equal(timerRan({ left: 900, since: now - 1_212_000 }, 900, now), 1212); // 20:12 von 15 min
	assert.equal(timerOver({ left: 900, since: now - 1_212_000 }, 900, now), 312);
	assert.equal(timerRan({ left: -312, since: null }, 900, now), 1212); // in der Überzeit angehalten
	assert.equal(timerRan({ left: 0, since: null }, 900, now), 900); // Stand eines älteren App-Stands: bei 0 beendet
	assert.equal(timerRan({ left: 900, since: now - 5 * 3600_000 }, 900, now), MAX_SECONDS);
	assert.deepEqual(overQuestion({ left: -312, since: null }, 900, now), { ran: 20, plan: 15 });
	assert.equal(overQuestion({ left: -45, since: null }, 900, now), null); // unter einer Minute mehr keine Rückfrage
	assert.deepEqual(overQuestion({ left: -60, since: null }, 900, now), { ran: 16, plan: 15 });
	assert.equal(overQuestion({ left: 100, since: null }, 900, now), null);
	assert.equal(overQuestion(null, 900, now), null);
});
