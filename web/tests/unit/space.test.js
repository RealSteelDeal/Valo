import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepPlace, rollPairs, tiltOf, iconKind, OPENING, OPENING_END, ICONS_MAX, RECEDE_MS, TURN_MS, ROLL_MS, recede, turn, shine } from '../../src/lib/space.js';
import { FLIP_MS, COIN_MS } from '../../src/lib/fx.js';

test('b1: feste Leisten bleiben trotz verschobenem Bezug an ihrem Platz, eigene Verschiebung bleibt erhalten', () => {
	assert.equal(keepPlace('none', { left: 0, top: 700 }, { left: 0, top: 1900 }), '0.00px -1200.00px');
	assert.equal(keepPlace('10px -20px', { left: 5, top: 0 }, { left: 0, top: 0 }), '15.00px -20.00px');
	assert.equal(keepPlace('4px', { left: 0, top: 1 }, { left: 0, top: 0 }), '4.00px 1.00px');
});

test('b2: Neigung zum Finger, breite Karten 4°, kleine 9°, außerhalb begrenzt', () => {
	assert.equal(tiltOf(0, 0, 300), 'perspective(800px) rotateX(0.00deg) rotateY(0.00deg)');
	assert.equal(tiltOf(0.5, -0.5, 358), 'perspective(800px) rotateX(4.00deg) rotateY(4.00deg)');
	assert.equal(tiltOf(3, -3, 110), 'perspective(800px) rotateX(9.00deg) rotateY(9.00deg)');
});

test('b4: nur geänderte Stellen rollen, rechtsbündig verglichen; ohne Zahl oder ohne Änderung nichts', () => {
	assert.deepEqual(rollPairs('98', '102'), [['1', ' '], ['0', '9'], ['2', '8']]);
	assert.deepEqual(rollPairs('1.200', '1.250').filter(([a, b]) => a !== b), [['5', '0']]);
	assert.equal(rollPairs('12', '12'), null);
	assert.equal(rollPairs('12', '–'), null);
});

test('Stufe 3: alles beginnt und endet innerhalb von rund 5 s, höchstens 6 Symbole', () => {
	const last = OPENING.icons + (ICONS_MAX - 1) * 90 + 1100;
	assert.ok(last <= OPENING_END, `letztes Symbol steht nach ${last} ms`);
	assert.ok(OPENING.today + 700 + 1300 <= OPENING_END);
	assert.deepEqual(['lucide lucide-dumbbell', 'lucide-heart-pulse', 'lucide-flame', 'lucide-x'].map(iconKind), ['dumb', 'heart', 'flame', 'hop']);
});

test('Dauern im Rahmen: Rückmeldungen unter 400 ms, Seite hinter dem Sheet unter 500 ms', () => {
	for (const ms of [TURN_MS, ROLL_MS, FLIP_MS]) assert.ok(ms < 400);
	assert.ok(RECEDE_MS < 500);
	assert.equal(COIN_MS, 1300);
});

test('Reduzierte Bewegung: Seite, Umblättern und Licht bleiben aus', () => {
	globalThis.matchMedia = () => ({ matches: true });
	try {
		const el = { animate: () => assert.fail('bewegt sich') };
		assert.equal(turn(el), null);
		assert.equal(shine(el), 0);
		recede({ defaultView: { innerWidth: 390 }, body: el })();
	} finally {
		delete globalThis.matchMedia;
	}
});
