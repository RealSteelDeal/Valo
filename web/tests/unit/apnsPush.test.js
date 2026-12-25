import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { DEVICE, remoteActive, syncRemote, dropRemote, onRemoteTap, onRemoteChange, forgetSync } from '../../src/lib/apnsPush.js';
import { enableLocal, disableLocal, refreshLocalPlan } from '../../src/lib/localNotify.js';
import { refreshPush, releaseDevice, schedulePush } from '../../src/lib/push.js';

const TOKEN = 'ab'.repeat(32);
const ENDPOINT = `https://api.push.apple.com/3/device/${TOKEN}`;
const KEY = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';

let pending, sent, server, apple;
// Das Modul hängt seinen Empfänger einmal an (wie in der App): Die Liste bleibt über die Tests bestehen.
const handlers = {};
function fakeNative({ key = KEY, token = TOKEN.toUpperCase() } = {}) {
	globalThis.Capacitor = { isNativePlatform: () => true };
	pending = new Map();
	globalThis.__tlLocalNotify = {
		requestPermissions: async () => ({ display: 'granted' }),
		checkPermissions: async () => ({ display: 'granted' }),
		schedule: async ({ notifications }) => { for (const n of notifications) pending.set(n.id, n); },
		cancel: async ({ notifications }) => { for (const n of notifications) pending.delete(n.id); },
		getPending: async () => ({ notifications: [...pending.values()].map((n) => ({ id: n.id })) }),
		addListener: async () => ({ remove() {} })
	};
	// ältere App: das Modul „System“ kennt `pushKey` noch nicht
	apple = { handlers, registered: 0, unregistered: 0, keyDropped: 0 };
	globalThis.__tlSystem = key === null ? {} : { pushKey: async () => ({ key }), dropPushKey: async () => { apple.keyDropped++; } };
	globalThis.__tlPushNotifications = {
		addListener: async (name, fn) => { apple.handlers[name] = fn; return { remove() { delete apple.handlers[name]; } }; },
		register: async () => { apple.registered++; await apple.handlers.registration?.({ value: token }); },
		unregister: async () => { apple.unregistered++; }
	};
}
const refs = () => [...pending.values()].map((n) => n.extra.ref);

// neuer Tag bzw. Neustart der App: der nächste Abgleich fragt den Server wieder
const nextDay = async () => { forgetSync(); await refreshPush(); };

beforeEach(() => {
	localStorage.clear();
	forgetSync();
	for (const k of ['__tlLocalNotify', '__tlSystem', '__tlPushNotifications', 'Capacitor']) delete globalThis[k];
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', notify: null });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	pb.collection = () => ({ getFullList: async () => [] });
	sent = [];
	server = { apns: true, status: 200 };
	pb.send = async (path, opts = {}) => {
		sent.push({ path, body: opts.body });
		if (path === '/api/push/key') return { publicKey: 'k', apns: server.apns };
		if (path === '/api/push/apns') {
			if (server.status === 0) throw Object.assign(new Error('Failed to fetch'), { status: 0 });
			if (server.status !== 200) throw Object.assign(new Error('abgelehnt'), { status: server.status });
			return { ok: true, endpoint: `https://api.push.apple.com/3/device/${opts.body.token}` };
		}
		return { ok: true };
	};
});

test('Einschalten meldet das Gerät am Server an: Token klein geschrieben, Schlüssel des Geräts dabei', async () => {
	fakeNative();
	assert.equal(remoteActive(), false);
	await enableLocal();
	assert.deepEqual(sent.find((s) => s.path === '/api/push/apns').body, { token: TOKEN, key: KEY });
	assert.equal(localStorage.getItem(DEVICE), ENDPOINT);
	assert.equal(remoteActive(), true);
});

test('Am Server angemeldet plant die App Erinnerung und Rückblick nicht selbst, das Wiegen schon', async () => {
	fakeNative();
	localStorage.setItem('tl-weigh-remind', JSON.stringify({ on: true, days: [1, 4], time: '07:00' }));
	server.apns = false;
	await enableLocal();
	assert.ok(refs().some((r) => r.startsWith('reminder|')), 'ohne Server-Push wie bisher lokal');
	assert.ok(refs().some((r) => r.startsWith('weekly|')));
	const weigh = refs().filter((r) => r.startsWith('weigh|'));

	server.apns = true;
	await nextDay();
	assert.equal(remoteActive(), true);
	assert.deepEqual(refs().filter((r) => !r.startsWith('weigh|')), [], 'alles, was der Server schickt, ist storniert');
	assert.deepEqual(refs().filter((r) => r.startsWith('weigh|')).sort(), weigh.sort());

	// Pause und Timer bleiben am Gerät, auch mit Server-Push
	const before = sent.length;
	await schedulePush('rest', 'rest|1', Date.now() + 60000, { title: 'Pause vorbei', url: '/einheit' });
	assert.ok(refs().includes('rest|1'));
	assert.equal(sent.length, before, 'kein Auftrag an den Server');
});

test('Server ohne Schlüssel von Apple, ältere App oder Ablehnung: zurück zum Plan am Gerät', async () => {
	fakeNative();
	await enableLocal();
	assert.equal(remoteActive(), true);
	server.apns = false;
	sent = [];
	await nextDay();
	assert.equal(remoteActive(), false);
	assert.ok(refs().some((r) => r.startsWith('reminder|')));
	assert.deepEqual(sent.at(-1), { path: '/api/push/unsubscribe', body: { endpoint: ENDPOINT } }, 'kein Doppel, wenn der Schlüssel zurückkommt');

	server.apns = true;
	await nextDay();
	assert.equal(remoteActive(), true);
	for (const status of [403, 409]) { // Einwilligung fehlt bzw. Schlüssel von Apple am Server entfernt
		server.status = 200;
		await nextDay();
		assert.equal(remoteActive(), true);
		server.status = status;
		sent = [];
		await nextDay();
		assert.equal(remoteActive(), false, String(status));
		assert.ok(refs().some((r) => r.startsWith('reminder|')));
		// das ältere Abo am Server endet mit, sonst käme die Erinnerung von dort und vom Gerät
		assert.deepEqual(sent.at(-1), { path: '/api/push/unsubscribe', body: { endpoint: ENDPOINT } });
	}

	fakeNative({ key: null });
	server.status = 200;
	sent = [];
	await nextDay();
	assert.equal(remoteActive(), false);
	assert.deepEqual(sent.filter((s) => s.path.startsWith('/api/push/')), [], 'ohne Schlüssel am Gerät fragt die App den Server nicht');
	assert.equal(apple.registered, 0);
});

test('Ohne Netz bleibt der Stand, wie er war', async () => {
	fakeNative();
	await enableLocal();
	// auch „zu viele Anfragen“ und ein Fehler des Servers sagen nichts darüber, ob er liefert: sonst plante die App
	// zusätzlich selbst und die Erinnerung käme doppelt
	for (const status of [0, 429, 500, 503]) {
		server.status = status;
		await nextDay();
		assert.equal(remoteActive(), true, String(status));
		assert.deepEqual(refs().filter((r) => r.startsWith('reminder|')), []);
	}
	forgetSync();
	pb.send = async () => { throw Object.assign(new Error('Failed to fetch'), { status: 0 }); };
	await syncRemote();
	assert.equal(remoteActive(), true);
});

test('Ausschalten meldet am Server und bei Apple ab', async () => {
	fakeNative();
	await enableLocal();
	await disableLocal();
	assert.deepEqual(sent.at(-1), { path: '/api/push/unsubscribe', body: { endpoint: ENDPOINT } });
	assert.equal(apple.unregistered, 1);
	assert.equal(apple.keyDropped, 1, 'der Schlüssel des Geräts ist verworfen');
	assert.equal(remoteActive(), false);
	assert.equal(pending.size, 0);
	// ausgeschaltet meldet der Start nicht wieder an
	sent = [];
	await refreshPush();
	assert.deepEqual(sent, []);
});

test('Kontowechsel ohne Abmelden: bei Apple abmelden, Gerät gilt nicht mehr als angemeldet', async () => {
	fakeNative();
	await enableLocal();
	Object.defineProperty(pb.authStore, 'isValid', { get: () => false, configurable: true });
	sent = [];
	await releaseDevice();
	assert.deepEqual(sent, [], 'ohne gültige Anmeldung keine Anfrage');
	assert.equal(apple.unregistered, 1);
	// das Abo des alten Kontos bleibt am Server, kann hier aber nichts Lesbares mehr zeigen
	assert.equal(apple.keyDropped, 1);
	assert.equal(remoteActive(), false);
});

test('Wechsel der Quelle wird gemeldet, gleiche Quelle nicht', async () => {
	fakeNative();
	let n = 0;
	const off = onRemoteChange(() => n++);
	await syncRemote();
	await syncRemote();
	assert.equal(n, 1);
	assert.equal(sent.filter((x) => x.path === '/api/push/apns').length, 1, 'am selben Tag meldet die App nur einmal an');
	forgetSync();
	await syncRemote();
	assert.equal(sent.filter((x) => x.path === '/api/push/apns').length, 2, 'am nächsten Tag wieder: holt ein am Server gelöschtes Abo zurück');
	assert.equal(n, 1);
	await dropRemote();
	assert.equal(n, 2);
	off();
	await syncRemote();
	assert.equal(n, 2);
});

test('Antippen öffnet das entschlüsselte Ziel, sonst die Startseite', async () => {
	fakeNative();
	const opened = [];
	const off = await onRemoteTap((url) => opened.push(url));
	const tap = apple.handlers.pushNotificationActionPerformed;
	tap({ notification: { data: { url: '/auswertung', aps: {} } } });
	tap({ notification: { data: { aps: {} } } });
	tap({ notification: { data: { url: 'https://boese.example/' } } });
	assert.deepEqual(opened, ['/auswertung', '/', '/']);
	off();
	assert.equal(apple.handlers.pushNotificationActionPerformed, undefined);
});

test('Im Browser bleibt alles aus', async () => {
	await syncRemote();
	await refreshLocalPlan();
	assert.equal(remoteActive(), false);
	assert.deepEqual(sent, []);
	localStorage.setItem(DEVICE, 'https://fcm.googleapis.com/x');
	assert.equal(remoteActive(), false, 'das Abo der Web-App zählt nicht');
});

test('Anmeldung abgelaufen: lokale und Server-Mitteilungen enden, ohne Anfrage an den Server', async () => {
	const { onAuthLost } = await import('../../src/lib/accountApi.js');
	fakeNative();
	await enableLocal();
	sent = [];
	Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.token, configurable: true });
	const r = await onAuthLost(pb.authStore.token, { exists: async () => true });
	assert.equal(r, 'expired');
	assert.equal(apple.unregistered, 1);
	assert.equal(apple.keyDropped, 1);
	assert.equal(remoteActive(), false);
	assert.deepEqual(sent.filter((x) => x.path.startsWith('/api/push/')), []);
});
