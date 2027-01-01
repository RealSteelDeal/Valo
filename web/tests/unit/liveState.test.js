// Code-Review 23. 12. 2026 (TEST-08): `live.svelte.js` (Kern von „Offline zuerst“) hatte keinen Unit-Test, weil Runes
// in node:test nicht direkt laden. Hier über den Svelte-Compiler geladen (tests/helpers/svelteModule.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSvelteModule } from '../helpers/svelteModule.js';
import { loadSeed } from '../helpers/seed.js';

const mem = new Map();
let full = false;
globalThis.localStorage = {
	getItem: (k) => (mem.has(k) ? mem.get(k) : null),
	setItem: (k, v) => { if (full) throw new DOMException('voll', 'QuotaExceededError'); mem.set(k, String(v)); },
	removeItem: (k) => mem.delete(k),
	clear: () => mem.clear()
};
const url = new URL('../../src/lib/live.svelte.js', import.meta.url);
let n = 0;
const fresh = () => loadSvelteModule(url, `t=${++n}`);
const catalog = loadSeed();
const gk = catalog.templates.find((t) => t.key === 'gk');

test('Start legt die Einheit mit Kennung und Plan-Kopie in tl-live ab; Neuladen liest sie wieder', async () => {
	mem.clear();
	const m = await fresh();
	assert.equal(m.live.s, null);
	m.startSession(gk, catalog, 'a');
	const stored = JSON.parse(mem.get('tl-live'));
	assert.match(stored.sid, /^\d{14}-[a-z0-9]{1,4}$/);
	assert.equal(stored.tplKey, 'gk');
	assert.ok(stored.plan.blocks.length > 0);
	assert.ok(stored.touched > 0);
	const again = await fresh();
	assert.equal(again.live.s.sid, stored.sid, 'nach dem Neuladen dieselbe Einheit');
});

test('persist: meldet Änderungen, `touch: false` lässt die Zeit der letzten Eingabe stehen, alte Einheit bekommt eine Kennung', async () => {
	mem.clear();
	mem.set('tl-live', JSON.stringify({ tplKey: 'gk', startedAt: '2026-12-01T10:00:00.000Z', touched: 5, sets: {} }));
	const m = await fresh();
	let changes = 0;
	m.onLive({ change: () => changes++ });
	m.persist({ touch: false });
	assert.equal(m.live.s.touched, 5);
	assert.match(m.live.s.sid, /^20261201100000-/);
	const sid = m.live.s.sid;
	m.live.s.sets.bp = [{ kg: 60, reps: 12 }];
	m.persist();
	assert.equal(m.live.s.sid, sid, 'Kennung bleibt');
	assert.ok(m.live.s.touched > 5);
	assert.equal(changes, 2);
	assert.deepEqual(JSON.parse(mem.get('tl-live')).sets.bp, [{ kg: 60, reps: 12 }]);
});

test('kaputtes JSON in tl-live: keine Einheit statt Absturz', async () => {
	mem.clear();
	mem.set('tl-live', '{"tplKey":');
	const m = await fresh();
	assert.equal(m.live.s, null);
});

test('voller Speicher: persist wirft nicht, die Einheit bleibt im Speicher der Seite und meldet sich weiter', async () => {
	mem.clear();
	const m = await fresh();
	m.startSession(gk, catalog, 'a');
	let changes = 0;
	m.onLive({ change: () => changes++ });
	const before = mem.get('tl-live');
	full = true;
	try {
		m.live.s.fin.note = 'x';
		assert.doesNotThrow(() => m.persist());
	} finally {
		full = false;
	}
	assert.equal(m.live.s.fin.note, 'x');
	assert.equal(changes, 1);
	assert.equal(mem.get('tl-live'), before, 'auf dem Gerät steht noch der alte Stand (BACKLOG: voller Speicher, SYNC-06)');
});

test('replaceLive übernimmt einen fremden Stand ohne Meldung; discardSession leert und meldet das Ende mit Kennung', async () => {
	mem.clear();
	const m = await fresh();
	const calls = [];
	m.onLive({ change: () => calls.push('change'), end: (sid, o) => calls.push(['end', sid, o.saved, typeof o.at]) });
	m.replaceLive({ sid: 'abc', tplKey: 'gk', startedAt: '2026-12-01T10:00:00.000Z' });
	assert.deepEqual(calls, []);
	assert.equal(JSON.parse(mem.get('tl-live')).sid, 'abc');
	m.discardSession({ saved: true });
	assert.equal(m.live.s, null);
	assert.equal(mem.has('tl-live'), false);
	assert.deepEqual(calls, [['end', 'abc', true, 'string']]);
	m.replaceLive(null);
	assert.equal(mem.has('tl-live'), false);
});

test('Zeiten aus Zeitstempeln: elapsedSec und timerLeft laufen im Hintergrund weiter', async () => {
	const m = await fresh();
	assert.equal(m.elapsedSec({ acc: 30, since: 1000 }, 11000), 40);
	assert.equal(m.elapsedSec({ acc: 30, since: 0 }, 11000), 30);
	assert.equal(m.timerLeft({ left: 60, since: 1000 }, 31000), 30);
	assert.equal(m.timerLeft({ left: 60, since: 1000 }, 99000), 0);
	// Uhr zurückgestellt: nie mehr Rest als Vorgabe, nie negative Zeit
	assert.equal(m.timerLeft({ left: 60, since: 99000 }, 1000), 60);
	assert.equal(m.elapsedSec({ acc: 30, since: 99000 }, 1000), 30);
});
