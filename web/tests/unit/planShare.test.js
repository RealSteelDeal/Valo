import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routineShare, weekShare, shareText, planLayout, planFileName } from '../../src/lib/planShare.js';

// Gesundheitsangaben stehen absichtlich überall im Eingang: nichts davon darf im geteilten Inhalt landen (L-S22)
const SECRET = 'GEHEIM-Schulter-OP';
const routine = {
	id: 'r1', name: 'Ganzkörper', kind: 'kraft', coach: { limits: [SECRET] }, profile: { weight: 92 },
	blocks: [
		{ id: 'warm', name: 'Aufwärmen', type: 'cardio', hint: SECRET, cardio: { activity: 'rad', role: 'warm' }, items: [{ seconds: 600, hint: SECRET }] },
		{ id: 'kraft', name: 'Kraft', type: 'sets', hint: SECRET, items: [
			{ name: 'Beinpresse', sets: 3, reps: '10–12', tracking: 'weight_reps', hint: SECRET, flag: { tone: 'avoid', text: SECRET } },
			{ name: 'Unterarmstütz', sets: 2, reps: '30–45', tracking: 'time', hint: SECRET }
		] },
		{ id: 'd', name: 'Dehnen', type: 'stretch', items: [{ name: 'Brustdehnung', sets: 1, hold: 30, side: true }] }
	]
};
const user = { coach: { limits: [SECRET] }, body_more: { goal: SECRET }, body_log: [{ kg: 92 }] };

test('Routine: Blöcke mit Übungen und Vorgabe, ohne Hinweise und Profil', () => {
	const c = routineShare(routine, 71);
	assert.equal(c.title, 'Ganzkörper');
	assert.equal(c.eyebrow, 'Kraft · ca. 70 min');
	assert.equal(shareText(c), [
		'Ganzkörper',
		'Kraft · ca. 70 min',
		'Aufwärmen: Rad 10 min',
		'Kraft: Beinpresse 3 × 10–12, Unterarmstütz 2 × 30–45 s',
		'Dehnen: Brustdehnung 1 × 30 s je Seite'
	].join('\n'));
	assert.ok(!JSON.stringify(c).includes(SECRET));
});

test('Woche: „Mo 16:00 Ganzkörper: …“, Ruhetage in einer Zeile, Soll; nie Gesundheitsangaben', () => {
	const plan = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'r1', optional: false }, { day: 3, time: '7:30', kind: 'ausdauer', routine: 'x', optional: true }];
	const c = weekShare({ plan, list: [routine], goal: { kraft: 2, zone2: 150, ...user }, resolve: (r) => r, minutes: () => 71, ...user });
	const text = shareText(c);
	assert.match(text, /^Mein Wochenplan\nSoll: 2× Kraft · Ausdauer 150 min\nMo 16:00 Ganzkörper: .*Beinpresse 3 × 10–12/);
	assert.match(text, /\nMi 07:30 Ausdauer \(Bonus\)\n/); // Routine fehlt: nur die Art; Uhrzeit zweistellig
	assert.match(text, /Ruhetage: Di · Do · Fr · Sa · So$/);
	assert.ok(!JSON.stringify(c).includes(SECRET));
	assert.ok(!text.includes(SECRET));
	assert.ok(!text.includes('92'));
	const ops = planLayout(c, (s) => s.length * 20, { heading: 'x', sans: 'y' });
	assert.ok(ops.length > 3);
	assert.ok(!JSON.stringify(ops).includes(SECRET));
	assert.equal(planFileName(c, new Date('2026-12-16T10:00:00Z')), 'valo-wochenplan-2026-12-16.png');
});

test('planFileName: Datum des Geräts, nicht UTC (LOG2-03)', () => {
	// kurz nach Mitternacht Ortszeit: UTC wäre in Wien noch der Vortag
	assert.equal(planFileName({ kind: 'routine' }, new Date(2026, 11, 16, 0, 5)), 'valo-routine-2026-12-16.png');
	assert.equal(planFileName({ kind: 'week' }, new Date(2026, 11, 16, 23, 55)), 'valo-wochenplan-2026-12-16.png');
});

test('Teilen-Bild der Routine: je Übung eine Zeile, zu viele enden mit „+ n weitere“ (S-021)', () => {
	const items = (n) => Array.from({ length: n }, (_, i) => ({ name: `Übung ${i + 1}`, sets: 3, reps: '8–12' }));
	const layout = (n) => planLayout(routineShare({ name: 'Ganzkörper · Krafttag', kind: 'kraft', blocks: [{ name: 'Kraft', type: 'strength', items: items(n) }] }), (s) => s.length * 14, { heading: 'x', sans: 'y' }).map((o) => o.text);
	const few = layout(7);
	assert.ok(few.includes('Ganzkörper · Kraft'), 'Anzeigename statt Krafttag');
	assert.equal(few.filter((t) => t.startsWith('Übung ')).length, 7);
	const many = layout(60);
	const shown = many.filter((t) => t.startsWith('Übung ')).length;
	assert.ok(shown > 10 && shown < 60);
	assert.equal(many.at(-1), `+ ${60 - shown} weitere`);
});
