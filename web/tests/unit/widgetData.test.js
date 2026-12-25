import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { widgetPayload, pushWidget, clearWidget, widgetSupported, WIDGET_DAYS } from '../../src/lib/widgetData.js';

const list = [
	{ id: 'gk', name: 'Ganzkörper · Krafttag', kind: 'kraft' },
	{ id: 'mi', name: 'Mittwoch · Ausdauertag', kind: 'ausdauer' },
	{ id: 'alt', name: 'Alt', kind: 'kraft', archived: true }
];
// Freitag, 25. 12. 2026
const now = new Date(2026, 11, 25, 9, 30);
const plan = [
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'gk' },
	{ day: 1, time: '07:30', kind: 'kraft', routine: 'gk', optional: false },
	{ day: 3, time: '18:00', kind: 'ausdauer', routine: 'mi' }
];

test('Tage ab heute mit Uhrzeit, Anzeigename und Art; höchstens acht Tage', () => {
	const p = widgetPayload({ plan, list, now });
	assert.equal(p.v, 1);
	assert.deepEqual(p.days, [
		{ date: '2026-12-25', time: '16:00', title: 'Ganzkörper · Kraft', kind: 'kraft', bonus: false },
		{ date: '2026-12-28', time: '07:30', title: 'Ganzkörper · Kraft', kind: 'kraft', bonus: false },
		{ date: '2026-12-30', time: '18:00', title: 'Mittwoch · Ausdauer', kind: 'ausdauer', bonus: true },
		{ date: '2027-01-01', time: '16:00', title: 'Ganzkörper · Kraft', kind: 'kraft', bonus: false }
	]);
	assert.equal(WIDGET_DAYS, 8);
	assert.equal(p.done, '');
	assert.equal('week' in p, false);
});

test('Pausentage und Einträge ohne Routine fehlen, erledigt nennt den heutigen Tag', () => {
	const p = widgetPayload({ plan, list: [list[1]], now, paused: (k) => k === '2026-12-30', doneToday: true });
	assert.deepEqual(p.days, []);
	assert.equal(p.done, '2026-12-25');
});

test('Stand zum Soll: Woche ab Montag, ganze Zahlen, ohne Soll kein Stand', () => {
	const p = widgetPayload({ plan, list, now, week: { kraft: 1, kraftSoll: 2, zone2: 44.6, soll: 90, kcal: 900, avgHr: 131 } });
	assert.deepEqual(p.week, { start: '2026-12-21', end: '2026-12-27', kraft: 1, kraftSoll: 2, min: 45, minSoll: 90 });
	assert.equal('week' in widgetPayload({ plan, list, now, week: { kraft: 1, kraftSoll: 0, zone2: 20, soll: 0 } }), false);
});

test('Sehr lange Routinennamen werden gekürzt', () => {
	const long = [{ id: 'x', name: 'A'.repeat(80), kind: 'kraft' }];
	const p = widgetPayload({ plan: [{ day: 5, time: '16:00', kind: 'kraft', routine: 'x' }], list: long, now });
	assert.equal(p.days[0].title.length, 40);
	assert.ok(p.days[0].title.endsWith('…'));
});

test('Nur erlaubte Schlüssel, nichts zu Gesundheit oder Körper', () => {
	const p = widgetPayload({ plan, list, now, week: { kraft: 1, kraftSoll: 2, zone2: 45, soll: 90 }, doneToday: true });
	assert.deepEqual(Object.keys(p).sort(), ['at', 'days', 'done', 'v', 'week']);
	assert.deepEqual(Object.keys(p.days[0]).sort(), ['bonus', 'date', 'kind', 'time', 'title']);
	assert.deepEqual(Object.keys(p.week).sort(), ['end', 'kraft', 'kraftSoll', 'min', 'minSoll', 'start']);
	const src = readFileSync(new URL('../../src/lib/widgetData.js', import.meta.url), 'utf8');
	for (const banned of ['coach', 'profile', 'body', 'tips', 'vault', 'userField', 'hr.js', 'breakNotes', 'pb.js']) {
		assert.doesNotMatch(src, new RegExp(`from '\\./${banned.replace('.', '\\.')}`), `kein Import von ${banned}`);
	}
});

test('Ablegen nur bei Änderung, Abmelden leert', async () => {
	const calls = [];
	globalThis.__tlWidget = { set: async (o) => calls.push(['set', JSON.parse(o.json)]), clear: async () => calls.push(['clear']) };
	try {
		assert.equal(widgetSupported(), true);
		assert.equal(await pushWidget({ plan, list, now }), true);
		assert.equal(await pushWidget({ plan, list, now: new Date(2026, 11, 25, 9, 31) }), false);
		assert.equal(await pushWidget({ plan, list, now, doneToday: true }), true);
		await clearWidget();
		assert.equal(await pushWidget({ plan, list, now, doneToday: true }), true);
		assert.deepEqual(calls.map((c) => c[0]), ['set', 'set', 'clear', 'set']);
		assert.equal(calls[1][1].done, '2026-12-25');
	} finally {
		delete globalThis.__tlWidget;
	}
	assert.equal(await pushWidget({ plan, list, now }), false);
});
