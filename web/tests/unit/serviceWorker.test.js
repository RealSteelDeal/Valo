// Verhalten des Service Workers (Test-Lücke SW-21): Der echte Quelltext läuft hier mit einer Attrappe von `self`,
// `caches` und `fetch`; die übrigen Tests lesen ihn nur bzw. brauchen einen Browser (`offline-sw.spec.js`).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as swCache from '../../src/lib/swCache.js';

const SRC = readFileSync(new URL('../../src/service-worker.js', import.meta.url), 'utf8')
	.replace(/import \{ [^}]+ \} from '\$app\/(env|manifest|paths)';\n/g, '')
	.replace(/import (\{[^}]+\}) from '\$lib\/swCache\.js';/, 'const $1 = swCache;');
const ORIGIN = 'https://valo.example';

function worker({ shell = null, fetch, clients = [] } = {}) {
	assert.doesNotMatch(SRC, /^import /m, 'neue Importe des Service Workers hier einreihen');
	const on = {};
	const shown = [];
	const opened = [];
	const store = shell ? { '/': shell } : {};
	const caches = {
		open: async () => ({ match: async (k) => store[typeof k === 'string' ? k : new URL(k.url).pathname], addAll: async () => {}, put: async () => {} }),
		match: async () => undefined, keys: async () => [], delete: async () => true
	};
	const self = {
		addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {},
		registration: { showNotification: async (title, o) => { await new Promise(setImmediate); shown.push({ title, ...o }); } }, // braucht Zeit: nur mit waitUntil kommt sie an
		clients: { claim: async () => {}, matchAll: async () => clients, openWindow: async (u) => { opened.push(u); } }
	};
	new Function('self', 'caches', 'fetch', 'location', 'swCache', 'immutable', 'assets', 'asset', 'version', SRC)(
		self, caches, fetch, { origin: ORIGIN }, swCache, [{ path: '_app/immutable/a.js' }], [{ path: 'icon-192.png' }, { path: 'robots.txt' }], (p) => `/${p}`, 'v1'
	);
	/** Ereignis auslösen und auf alles warten, was es offen hält. */
	const fire = async (type, e = {}) => {
		const waits = [];
		on[type]({ waitUntil: (p) => waits.push(p), ...e });
		await Promise.all(waits);
	};
	const nav = (path, over = {}) => {
		let answer;
		on.fetch({ request: { method: 'GET', url: ORIGIN + path, mode: 'navigate', ...over }, respondWith: (p) => { answer = p; } });
		return answer;
	};
	return { fire, nav, shown, opened, store };
}

test('Seite: Start-Seite aus dem Cache, ohne das Netz zu fragen', async () => {
	const w = worker({ shell: 'shell', fetch: () => assert.fail('kein Abruf') });
	assert.equal(await w.nav('/verlauf'), 'shell');
});

test('Seite ohne Start-Seite im Cache: Antwort des Netzes, auch ein Serverfehler; ohne Netz ein Netzfehler statt Absturz', async () => {
	const page = { status: 200 };
	assert.equal(await worker({ fetch: async () => page }).nav('/'), page);
	const down = { status: 502 };
	assert.equal(await worker({ fetch: async () => down }).nav('/'), down);
	const res = await worker({ fetch: async () => { throw new TypeError('offline'); } }).nav('/');
	assert.equal(res.type, 'error');
});

test('Seite ohne Start-Seite: hängt das Netz, gilt nach 4 s die inzwischen geladene Start-Seite, sonst die späte Antwort', async () => {
	mock.timers.enable({ apis: ['setTimeout'] });
	try {
		// Der Service Worker holt die Start-Seite gerade erst, während die Seitenanfrage hängt
		const w = worker({ fetch: () => new Promise(() => {}) });
		const waiting = w.nav('/');
		await new Promise(setImmediate);
		w.store['/'] = 'shell';
		mock.timers.tick(3999);
		assert.equal(await Promise.race([waiting, new Promise((r) => setImmediate(() => r('wartet')))]), 'wartet');
		mock.timers.tick(1);
		assert.equal(await waiting, 'shell');

		let answer;
		const late = { status: 200 };
		const p = worker({ fetch: () => new Promise((r) => { answer = r; }) }).nav('/');
		await new Promise(setImmediate);
		mock.timers.tick(4000);
		await new Promise(setImmediate);
		answer(late);
		assert.equal(await p, late);
	} finally { mock.timers.reset(); }
});

test('API, Dashboard, Versionsdatei, fremde Server und Schreibzugriffe: der Service Worker fasst sie nicht an', () => {
	const w = worker({ shell: 'shell', fetch: () => assert.fail('kein Abruf') });
	for (const path of ['/api/health', '/_/', '/_app/version.json', '/version.json', '/service-worker.js']) assert.equal(w.nav(path), undefined, path);
	assert.equal(w.nav('/verlauf', { method: 'POST' }), undefined);
	assert.equal(w.nav('/', { url: 'https://anders.example/' }), undefined);
});

test('Mitteilung: Titel, Text, Ziel und Kennung; dieselbe Kennung meldet sich erneut', async () => {
	const w = worker();
	await w.fire('push', { data: { json: () => ({ notification: { title: 'Pause vorbei', body: 'Weiter mit Latzug.', tag: 'S|rest', navigate: '/einheit' } }) } });
	const [n] = w.shown;
	assert.deepEqual([n.title, n.body, n.tag, n.renotify, n.data.url], ['Pause vorbei', 'Weiter mit Latzug.', 'S|rest', true, '/einheit']);
});

test('Mitteilung ohne oder mit unlesbarem Inhalt wird trotzdem gezeigt (Safari entzieht sonst die Erlaubnis)', async () => {
	for (const data of [undefined, null, { json: () => { throw new SyntaxError('kein JSON'); } }, { json: () => null }, { json: () => ({}) }]) {
		const w = worker();
		await w.fire('push', { data });
		assert.deepEqual(w.shown.map((n) => [n.title, n.body, n.renotify, n.data.url]), [['Valo', '', false, '/']]);
	}
});

test('Tipp auf eine Mitteilung: offenes Fenster der App nach vorn und zum Ziel, sonst neu öffnen', async () => {
	const tap = (url) => { const n = { closed: 0, close() { this.closed++; }, data: url ? { url } : null }; return n; };
	const moves = [];
	const win = { url: `${ORIGIN}/plan`, focus: async () => ({ navigate: async (u) => { moves.push(u); } }) };
	const other = { url: 'https://anders.example/', focus: () => assert.fail('fremdes Fenster') };
	let n = tap('/einheit');
	let w = worker({ clients: [other, win] });
	await w.fire('notificationclick', { notification: n });
	assert.deepEqual([n.closed, moves, w.opened], [1, ['/einheit'], []]);
	w = worker({ clients: [other] });
	await w.fire('notificationclick', { notification: tap('/einheit') });
	assert.deepEqual(w.opened, ['/einheit']);
	w = worker();
	n = tap(null);
	await w.fire('notificationclick', { notification: n });
	assert.deepEqual([n.closed, w.opened], [1, ['/']]);
	// Browser verweigert das Umleiten: kein unbehandelter Fehler
	w = worker({ clients: [{ url: `${ORIGIN}/`, focus: async () => { throw new Error('InvalidAccessError'); } }] });
	await w.fire('notificationclick', { notification: tap('/plan') });
});
