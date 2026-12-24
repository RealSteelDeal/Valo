import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepAwake } from '../../src/lib/wakeLock.js';

function setup() {
	const asked = [];
	const listeners = [];
	const doc = { visibilityState: 'visible', addEventListener: (_, f) => listeners.push(f), removeEventListener: () => {} };
	const nav = { wakeLock: { request: () => new Promise((res) => asked.push(res)) } };
	const lockOf = () => { const l = { released: false, n: 0, release: async () => { l.released = true; l.n++; } }; return l; };
	return { asked, doc, nav, lockOf, fire: () => listeners.forEach((f) => f()) };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test('keepAwake: Vordergrund-Wechsel vor der ersten Antwort fordert nicht doppelt an (SW-10)', async () => {
	const t = setup();
	const stop = keepAwake(t.nav, t.doc);
	t.fire();
	t.fire();
	assert.equal(t.asked.length, 1);
	const a = t.lockOf();
	t.asked[0](a);
	await tick();
	t.fire();
	assert.equal(t.asked.length, 1, 'gehaltene Sperre: keine neue Anforderung');
	stop();
	assert.equal(a.n, 1);
});

test('keepAwake: nach der Freigabe durch den Browser wird neu angefordert, nach stop nicht mehr', async () => {
	const t = setup();
	const stop = keepAwake(t.nav, t.doc);
	const a = t.lockOf();
	t.asked[0](a);
	await tick();
	a.released = true;
	t.fire();
	assert.equal(t.asked.length, 2);
	stop();
	const b = t.lockOf();
	t.asked[1](b);
	await tick();
	assert.equal(b.n, 1, 'späte Antwort nach stop wird sofort freigegeben');
	t.fire();
	assert.equal(t.asked.length, 2);
});
