import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { readNotify, saveNotify, adoptSaved, sortPlan, planEntry, DEFAULT_NOTIFY } from '../../src/lib/notify.js';
import { schedulePush, cancelPush, scheduleUploadCheck, flushPushQueue, PUSH_QUEUE, refreshPush, enablePush, disablePush, releaseDevice, forgetReport, pushLost, REPORT_EVERY_MS } from '../../src/lib/push.js';

let calls;
beforeEach(() => {
	localStorage.clear();
	calls = [];
	pb.send = async (path, opts) => { calls.push({ path, body: opts.body }); return {}; };
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', notify: null });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
});

test('Einstellungen: Standard Mo 16:00 Kraft, Mi 08:00 Ausdauer, Fr 16:00 Kraft', () => {
	const n = readNotify(null);
	assert.deepEqual(n.plan, DEFAULT_NOTIFY.plan);
	assert.equal(n.rest && n.reminder && n.upload && n.weekly, true);
});

test('Einstellungen: gespeicherte Werte, ungültige Einträge verworfen, Montag zuerst sortiert', () => {
	const n = readNotify({ weekly: false, plan: [
		{ day: 0, time: '10:00', kind: 'ausdauer' },
		{ day: 2, time: '18:30', kind: 'kraft' },
		{ day: 2, time: '07:00', kind: 'kraft' },
		{ day: 8, time: '10:00', kind: 'kraft' },
		{ day: 4, time: '9:00', kind: 'kraft' },
		{ day: 5, time: '10:00', kind: 'yoga' }
	] });
	assert.equal(n.weekly, false);
	assert.equal(n.rest, true);
	assert.deepEqual(n.plan.map((d) => `${d.day} ${d.time}`), ['2 07:00', '2 18:30', '0 10:00']);
	assert.deepEqual(readNotify({ plan: [] }).plan, []);
	assert.deepEqual(sortPlan([{ day: 0, time: '08:00', kind: 'kraft' }, { day: 1, time: '08:00', kind: 'kraft' }]).map((d) => d.day), [1, 0]);
});

test('Planen nur, wenn dieses Gerät angemeldet ist und die Art eingeschaltet ist', async () => {
	await schedulePush('rest', 'r', Date.now(), { title: 'Pause vorbei' });
	assert.equal(calls.length, 0);
	localStorage.setItem('tl-push-device', 'https://push.example/a');
	await schedulePush('rest', 'r', Date.UTC(2026, 10, 30, 16), { title: 'Pause vorbei', url: '/einheit' });
	await cancelPush('S|', true);
	assert.deepEqual(calls, [
		{ path: '/api/push/schedule', body: { kind: 'rest', ref: 'r', fireAt: '2026-11-30T16:00:00.000Z', title: 'Pause vorbei', body: '', url: '/einheit' } },
		{ path: '/api/push/cancel', body: { ref: 'S|', prefix: true } }
	]);
	calls = [];
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', notify: { rest: false } });
	await schedulePush('timer', 't', Date.now(), { title: 'x' });
	await scheduleUploadCheck('2026-11-30T16:00:00.000Z', Date.UTC(2026, 10, 30, 17));
	assert.deepEqual(calls.map((c) => c.body.kind), ['upload']);
});

test('Upload-Hinweis: 12 h nach Start, mindestens 3 h nach jetzt', async () => {
	localStorage.setItem('tl-push-device', 'x');
	await scheduleUploadCheck('2026-11-30T16:00:00.000Z', Date.UTC(2026, 10, 30, 17));
	await scheduleUploadCheck('2026-11-30T16:00:00.000Z', Date.UTC(2026, 11, 1, 3));
	assert.deepEqual(calls.map((c) => [c.body.ref, c.body.fireAt]), [
		['upload|2026-11-30T16:00:00.000Z', '2026-12-01T04:00:00.000Z'],
		['upload|2026-11-30T16:00:00.000Z', '2026-12-01T06:00:00.000Z']
	]);
});

test('Wochenplan: Routine und Bonus bleiben unverändert erhalten, falsche Typen werden verworfen', () => {
	const kept = { day: 1, time: '16:00', kind: 'kraft', routine: 'abc123', optional: false };
	const n = readNotify({ plan: [
		kept,
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'def456', optional: true },
		{ day: 2, time: '08:00', kind: 'toString' },
		{ day: 4, time: '08:00', kind: 'kraft', routine: 5 },
		{ day: 5, time: '08:00', kind: 'kraft', optional: 'ja' },
		{ day: 6, time: '08:00', kind: 'kraft', routine: 'x'.repeat(41) },
		null
	] });
	assert.deepEqual(n.plan, [kept, { day: 3, time: '08:00', kind: 'ausdauer', routine: 'def456', optional: true }]);
	assert.equal(n.plan[0], kept, 'nicht umkopiert');
	assert.deepEqual(planEntry(5, '17:30', { id: 'r1', kind: 'kraft' }), { day: 5, time: '17:30', kind: 'kraft', routine: 'r1', optional: false });
	assert.deepEqual(planEntry(3, '08:00', { id: 'r2', kind: 'ausdauer' }), { day: 3, time: '08:00', kind: 'ausdauer', routine: 'r2', optional: true });
	assert.deepEqual(planEntry(3, '08:00', { id: 'r2', kind: 'ausdauer' }, false).optional, false);
});

test('Wochenplan speichern: Zusatzfelder gehen ans Konto', async () => {
	let sent = null;
	let server = {};
	pb.collection = () => ({ getOne: async () => ({ notify: server }), update: async (_id, d) => { sent = d; return d; } });
	const plan = [{ day: 5, time: '16:00', kind: 'kraft', routine: 'r1', optional: false }, { day: 1, time: '16:00', kind: 'kraft', routine: 'r2', optional: true }];
	await saveNotify({ rest: true, reminder: true, upload: true, weekly: false, plan });
	assert.deepEqual(sent.notify.plan, [plan[1], plan[0]]);
	// anderes Gerät hat inzwischen den Plan geändert: ein Schalter hier lässt ihn stehen, und umgekehrt
	const base = { rest: true, reminder: true, upload: true, weekly: true, catchup: false, plan };
	server = { ...base, plan: [plan[0]] };
	await saveNotify({ ...base, weekly: false }, { base });
	assert.deepEqual([sent.notify.weekly, sent.notify.plan], [false, [plan[0]]]);
	server = { ...base, weekly: false };
	await saveNotify({ ...base, plan: [plan[1]] }, { base });
	assert.deepEqual([sent.notify.weekly, sent.notify.plan], [false, [plan[1]]]);
	// zwei Schalter nacheinander: der übernommene Plan des anderen Geräts bleibt auch beim zweiten
	server = { ...base, plan: [plan[0]] };
	const first = { ...base, weekly: false };
	const saved1 = await saveNotify(first, { base });
	const page = adoptSaved({ ...first, rest: false }, first, saved1); // Pausenende während des Speicherns umgelegt
	assert.deepEqual([page.rest, page.weekly, page.plan], [false, false, [plan[0]]]);
	server = sent.notify;
	await saveNotify(page, { base: saved1 });
	assert.deepEqual([sent.notify.rest, sent.notify.weekly, sent.notify.plan], [false, false, [plan[0]]]);
	// beim Verlassen ohne Holen: wie hier eingestellt
	await saveNotify({ ...base, rest: false }, { base, keepalive: true });
	assert.deepEqual([sent.notify.weekly, sent.notify.rest], [true, false]);
});

test('Mitteilungen: push.js und localNotify.js lesen Trainingsprofil und Tipps nicht', async () => {
	const { readFileSync } = await import('node:fs');
	for (const f of ['push.js', 'localNotify.js']) {
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8');
		assert.ok(!/from '\.\/(coach|tips|plancheck)\.js'/.test(src), f);
		assert.ok(!/\bcoach\b|\btips\b/.test(src), f);
		// E6: BMI-Automatik und „Was fällt schwer?“ nie in Mitteilungen
		assert.ok(!/from '\.\/(ease|body|coachGoals)\.js'|\bbmi\b|easeOf|prefs\.(floor|impact)/i.test(src), f);
	}
});

test('Mitteilungen: push.js und localNotify.js lesen plan_trace nicht', async () => {
	const { readFileSync } = await import('node:fs');
	for (const f of ['push.js', 'localNotify.js']) {
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8');
		assert.ok(!/plan_trace|plantrace|planTrace/.test(src), f);
	}
});

test('Mitteilungen: push.js liest Aktivitäten außerhalb nicht; localNotify.js nur für den Wochenrückblick ohne Notiz (P4-2)', async () => {
	const { readFileSync } = await import('node:fs');
	const push = readFileSync(new URL('../../src/lib/push.js', import.meta.url), 'utf8');
	assert.ok(!/activit|tl-activity/i.test(push), 'push.js');
	const ln = readFileSync(new URL('../../src/lib/localNotify.js', import.meta.url), 'utf8');
	// genau ein Abruf, immer mit der Feldliste ohne Notiz; die Aktivitäten gehen nur in currentWeek (Wochenrückblick)
	assert.equal(ln.match(/collection\('activities'\)/g)?.length, 1);
	assert.ok(/fields: ACTIVITY_FIELDS/.test(ln));
	assert.ok(!/\bnote\b|\.km\b|intensityOf|activityLabel/.test(ln), 'keine Notiz, Art oder Strecke in Mitteilungen');
	assert.ok(ln.includes('phaseLog: cachedPhaseLog() }, activities);'));
});

test('Mitteilungen: push.js und localNotify.js lesen weder Schlüsseldaten noch verschlüsselte Felder (F-E5)', async () => {
	const { readFileSync } = await import('node:fs');
	for (const f of ['push.js', 'localNotify.js']) {
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8');
		assert.ok(!/\benc_|\bcrypt\b|e2e_on|from '\.\/(vault|vaultKey|vaultSetup|photoCrypt)\.js'/.test(src), f);
	}
});

test('Push-Abo schickt keinen User-Agent mit (A38)', async () => {
	const { readFileSync } = await import('node:fs');
	const src = readFileSync(new URL('../../src/lib/push.js', import.meta.url), 'utf8');
	const body = src.slice(src.indexOf('async function register'), src.indexOf('/** Muss aus einem Tipp'));
	assert.ok(body.includes('/api/push/subscribe'));
	assert.equal(/userAgent|\bua\s*:/.test(body), false);
});

test('Ohne Netz: Pausen-Mitteilung wartet, ein Abbruch storniert, bei Netz nur noch Kommendes (L-E02)', async () => {
	localStorage.setItem('tl-push-device', 'x');
	const now = Date.UTC(2026, 11, 15, 16);
	pb.send = async () => { throw Object.assign(new Error('fetch'), { status: 0 }); };
	await schedulePush('rest', 'S|rest', now + 60000, { title: 'Pause vorbei', body: 'Weiter mit Latzug.' });
	await schedulePush('timer', 'S|timer|w', now - 1000, { title: 'Zeit um' });
	await schedulePush('upload', 'upload|S', now + 3600000, { title: 'Hochladen' });
	let q = JSON.parse(localStorage.getItem(PUSH_QUEUE));
	assert.deepEqual(Object.keys(q).sort(), ['S|rest', 'S|timer|w'], 'Hochladen-Hinweis plant der nächste Start neu');
	await schedulePush('rest', 'S|rest', now + 90000, { title: 'Pause vorbei', body: 'Weiter mit Brustpresse.' });
	q = JSON.parse(localStorage.getItem(PUSH_QUEUE));
	assert.equal(q['S|rest'].body, 'Weiter mit Brustpresse.', 'neuer Auftrag ersetzt den alten');
	pb.send = async (path, opts) => { calls.push({ path, body: opts.body }); return {}; };
	await flushPushQueue(now);
	assert.deepEqual(calls.map((c) => [c.path, c.body.ref]), [['/api/push/schedule', 'S|rest']], 'abgelaufener Timer verworfen');
	assert.equal(localStorage.getItem(PUSH_QUEUE), null);
	pb.send = async () => { throw Object.assign(new Error('fetch'), { status: 0 }); };
	await schedulePush('rest', 'S|rest', now + 60000, { title: 'Pause vorbei' });
	await cancelPush('S|', true);
	q = JSON.parse(localStorage.getItem(PUSH_QUEUE));
	assert.deepEqual(Object.values(q).map((j) => j.op), ['cancel']);
});

test('Abo beim Öffnen der App und danach höchstens einmal am Tag melden, auch bei gleicher Adresse', async () => {
	const raw = Buffer.alloc(65, 7);
	const key = raw.toString('base64url');
	let same = raw, down = false, unsubscribed = 0;
	const sub = () => ({
		endpoint: 'https://push.example/a', options: { applicationServerKey: new Uint8Array(same).buffer },
		unsubscribe: async () => { unsubscribed++; current = null; },
		toJSON: () => ({ endpoint: 'https://push.example/a', keys: { p256dh: 'p', auth: 'a' } })
	});
	let current = sub();
	const reg = { pushManager: { getSubscription: async () => current, subscribe: async () => { same = raw; return (current = sub()); } } };
	const had = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
	const NAMES = ['PushManager', 'Notification', 'window', 'location'];
	const g = Object.fromEntries(NAMES.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
	globalThis.window = globalThis;
	globalThis.location = { origin: 'https://valo.example' };
	Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => reg, ready: Promise.resolve(reg) }, configurable: true });
	globalThis.PushManager = class {};
	globalThis.Notification = { permission: 'granted' };
	pb.send = async (path) => { calls.push(path); if (down) throw new Error('Failed to fetch'); return path === '/api/push/key' ? { publicKey: key } : {}; };
	const told = () => calls.filter((p) => p === '/api/push/subscribe').length;
	const realNow = Date.now;
	try {
		localStorage.setItem('tl-push-device', 'https://push.example/a');
		forgetReport();
		await refreshPush();
		await refreshPush();
		assert.equal(told(), 1, 'einmal nach dem Start');
		const at = realNow();
		Date.now = () => at + REPORT_EVERY_MS + 60_000;
		down = true;
		await refreshPush();
		assert.equal(told(), 1);
		down = false;
		await refreshPush();
		assert.equal(told(), 2, 'nach einem Fehlschlag beim nächsten Mal');
		// während des Meldens ausgeschaltet: nicht still wieder anmelden
		forgetReport();
		const send = pb.send;
		pb.send = async (path, o) => { if (path === '/api/push/key') localStorage.removeItem('tl-push-device'); return send(path, o); };
		await refreshPush();
		assert.equal(told(), 2);
		assert.equal(localStorage.getItem('tl-push-device'), null);
		pb.send = send;
		localStorage.setItem('tl-push-device', 'https://push.example/a');
		forgetReport();
		same = Buffer.alloc(raw.length, 1); // Server hat einen neuen Schlüssel
		current = sub();
		await refreshPush();
		assert.equal(unsubscribed, 1);
		assert.equal(told(), 3);
	} finally {
		Date.now = realNow;
		if (had) Object.defineProperty(navigator, 'serviceWorker', had); else delete navigator.serviceWorker;
		for (const k of NAMES) if (g[k]) Object.defineProperty(globalThis, k, g[k]); else delete globalThis[k];
	}
});

// Test-Lücke SW-21: Ein- und Ausschalten am Gerät
/** Browser mit Web Push; `stored` ist das vorhandene Abo mit seinem Server-Schlüssel. */
async function withPush({ perm = 'granted', stored = null }, fn) {
	const key = Buffer.alloc(65, 7);
	const log = [];
	const sub = (endpoint, k) => ({
		endpoint, options: { applicationServerKey: new Uint8Array(k).buffer },
		unsubscribe: async () => { log.push(`weg ${endpoint}`); current = null; },
		toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } })
	});
	let current = stored === 'same' ? sub('alt', key) : stored === 'other' ? sub('alt', Buffer.alloc(65, 1)) : null;
	const reg = { pushManager: { getSubscription: async () => current, subscribe: async (o) => { assert.equal(o.userVisibleOnly, true); assert.deepEqual(Buffer.from(o.applicationServerKey), key); return (current = sub('neu', key)); } } };
	const NAMES = ['Notification', 'location'];
	const g = Object.fromEntries(NAMES.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
	const had = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
	globalThis.location = { origin: 'https://valo.example' };
	globalThis.Notification = { requestPermission: async () => perm };
	Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => reg, ready: Promise.resolve(reg) }, configurable: true });
	const ok = async (path, opts) => { calls.push({ path, body: opts.body }); return path === '/api/push/key' ? { publicKey: key.toString('base64url') } : {}; };
	pb.send = ok;
	try { await fn({ log, current: () => current }); } finally {
		if (had) Object.defineProperty(navigator, 'serviceWorker', had); else delete navigator.serviceWorker;
		for (const k of NAMES) if (g[k]) Object.defineProperty(globalThis, k, g[k]); else delete globalThis[k];
	}
}
const device = () => localStorage.getItem('tl-push-device');

test('Einschalten: ohne Erlaubnis kein Abo und keine Anfrage, „abgelehnt“ und „weggetippt“ unterschieden', async () => {
	for (const [perm, message] of [['denied', 'denied'], ['default', 'dismissed']]) {
		await withPush({ perm }, async ({ current }) => {
			await assert.rejects(enablePush(), { message });
			assert.equal(current(), null);
		});
	}
	assert.deepEqual(calls, []);
	assert.equal(device(), null);
});

test('Einschalten: neues Abo, vorhandenes mit gleichem Schlüssel bleibt, mit fremdem Schlüssel wird ersetzt', async () => {
	for (const [stored, endpoint, gone] of [[null, 'neu', []], ['same', 'alt', []], ['other', 'neu', ['weg alt']]]) {
		calls = [];
		await withPush({ stored }, async ({ log }) => {
			await enablePush();
			assert.deepEqual(log, gone, String(stored));
			assert.deepEqual(calls.at(-1), { path: '/api/push/subscribe', body: { endpoint, keys: { p256dh: 'p', auth: 'a' }, origin: 'https://valo.example' } });
			assert.equal(device(), endpoint);
		});
	}
});

test('Einschalten: nimmt der Server das Abo nicht an, gilt das Gerät nicht als angemeldet', async () => {
	await withPush({}, async () => {
		const send = pb.send;
		pb.send = async (path, o) => { if (path === '/api/push/subscribe') throw Object.assign(new Error('x'), { status: 403 }); return send(path, o); };
		await assert.rejects(enablePush());
		assert.equal(device(), null);
	});
});

test('Ausschalten: Server und Browser abmelden, ohne Netz trotzdem am Gerät aus', async () => {
	for (const offline of [false, true]) {
		calls = [];
		await withPush({ stored: 'same' }, async ({ log, current }) => {
			const reg = await navigator.serviceWorker.getRegistration();
			let shut = 0;
			reg.getNotifications = async () => [{ close: () => shut++ }, { close: () => shut++ }];
			localStorage.setItem('tl-push-device', 'alt');
			if (offline) pb.send = async () => { throw Object.assign(new Error('fetch'), { status: 0 }); };
			await disablePush();
			assert.deepEqual(calls, offline ? [] : [{ path: '/api/push/unsubscribe', body: { endpoint: 'alt' } }]);
			assert.deepEqual(log, ['weg alt']);
			assert.equal(shut, 2, 'Zugestelltes des Kontos verschwindet (GEGEN-10)');
			assert.equal(current(), null);
			assert.equal(device(), null);
		});
	}
});

test('Kontowechsel ohne Abmelden: Abo im Browser beendet, keine Anfrage unter dem neuen Konto', async () => {
	await withPush({ stored: 'same' }, async ({ log }) => {
		localStorage.setItem('tl-push-device', 'alt');
		await releaseDevice();
		assert.deepEqual(log, ['weg alt']);
		assert.deepEqual(calls, []);
		assert.equal(device(), null);
	});
});

// 29. 12. 2026: Das Gerät ging vorher still aus, auch bei einem kurzen Ausfall des Servers
test('Abo verworfen, neues geht nicht: „ausgegangen“ nur bei einer endgültigen Absage, sonst später noch einmal', async () => {
	const had = ['window', 'PushManager'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
	try {
		await withPush({}, async () => {
			globalThis.window = globalThis;
			globalThis.PushManager = class {};
			globalThis.Notification.permission = 'granted';
			const ok = pb.send;
			for (const [status, lost] of [[0, false], [401, false], [429, false], [500, false], [403, true]]) {
				localStorage.clear();
				localStorage.setItem('tl-push-device', 'alt');
				pb.send = async () => { throw Object.assign(new Error('x'), { status }); };
				await refreshPush();
				assert.equal(device(), lost ? null : 'alt', String(status));
				assert.equal(pushLost(), lost, String(status));
			}
			// offene Einwilligung ist keine Absage
			localStorage.clear();
			localStorage.setItem('tl-push-device', 'alt');
			pb.send = async () => { throw Object.assign(new Error('x'), { status: 403, response: { data: { consent: { code: 'consent_required' } } } }); };
			await refreshPush();
			assert.equal(device(), 'alt');
			// erst Störung nach dem neuen Abo im Browser, beim nächsten Start endgültige Absage
			let status = 500;
			pb.send = async (path, o) => { if (path === '/api/push/subscribe') throw Object.assign(new Error('x'), { status }); return ok(path, o); };
			forgetReport();
			await refreshPush();
			assert.equal(device(), 'alt');
			status = 403;
			await refreshPush();
			assert.equal(pushLost(), true, 'Absage beim zweiten Versuch');
			pb.send = ok;
			await enablePush();
			assert.equal(localStorage.getItem('tl-push-lost'), null, 'wieder eingeschaltet');
			localStorage.setItem('tl-push-lost', '1');
			assert.equal(pushLost(), false, 'angemeldet schlägt die alte Marke');
			await disablePush();
			assert.equal(localStorage.getItem('tl-push-lost'), null, 'bewusst ausgeschaltet');
		});
	} finally {
		for (const [k, d] of had) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
	}
});
