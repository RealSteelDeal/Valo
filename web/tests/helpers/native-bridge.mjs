// Ruft alle nativen Module über das echte Capacitor-Paket auf, mit nachgestellter nativer Brücke wie in der iPhone-App.
// Welche Methoden es gibt, steht im Swift-Code: Ein Aufruf ohne Gegenstück dort scheitert hier. Läuft als eigener
// Prozess (platform.test.js), weil das Paket window.Capacitor dauerhaft ersetzt. Letzte Zeile: { calls, results }.
import './env.js';
import { readFileSync, readdirSync } from 'node:fs';

const web = new URL('../../', import.meta.url);
const swift = [
	...readdirSync(new URL('ios/App/App/', web)).filter((f) => f.endsWith('Plugin.swift')).map((f) => `ios/App/App/${f}`),
	'node_modules/@capacitor/local-notifications/ios/Sources/LocalNotificationsPlugin/LocalNotificationsPlugin.swift',
	'node_modules/@capacitor/push-notifications/ios/Sources/PushNotificationsPlugin/PushNotificationsPlugin.swift'
];
const listener = ['addListener', 'removeListener', 'removeAllListeners', 'checkPermissions', 'requestPermissions'].map((name) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' }));
const PluginHeaders = swift.map((path) => {
	const src = readFileSync(new URL(path, web), 'utf8');
	const methods = [...src.matchAll(/CAPPluginMethod\(name: "(\w+)"/g)].map((m) => ({ name: m[1], rtype: 'promise' }));
	return { name: src.match(/jsName = "(\w+)"/)[1], methods: [...listener, ...methods.filter((m) => !listener.some((l) => l.name === m.name))] };
});

const calls = [];
const listeners = {};
const ANSWERS = {
	'LocalNotifications.requestPermissions': { display: 'granted' },
	'LocalNotifications.getPending': { notifications: [] },
	'System.pushKey': { key: 'a2V5' },
	'Health.isAvailable': { available: true },
	'Health.requestAuthorization': { canWrite: true },
	'Health.pulseAccess': { ask: false },
	'Health.pulseByMinute': { minutes: [{ minute: 2, bpm: 120 }, { minute: 14, bpm: 130 }] },
	'HeartRate.scan': { devices: [] },
	'HeartRate.status': { state: 'idle', recording: false, count: 0 },
	'Place.status': { auth: 'whenInUse', precise: true },
	'Calendar.status': { auth: 'granted' },
	'Calendar.request': { auth: 'granted' },
	'Calendar.busy': { busy: [{ start: 1, end: 2 }] },
	'LiveActivity.status': { state: 'on' },
	'Passkey.get': { credential: { id: 'x' } }
};
globalThis.window = globalThis;
globalThis.addEventListener ??= () => {};
globalThis.webkit = { messageHandlers: { bridge: {} } };
globalThis.Capacitor = {
	PluginHeaders,
	isNativePlatform: () => true,
	isPluginAvailable: (name) => PluginHeaders.some((h) => h.name === name),
	nativePromise: async (plugin, method) => {
		calls.push(`${plugin}.${method}`);
		if (plugin === 'PushNotifications' && method === 'register') setTimeout(() => listeners.registration({ value: 'AB12' }));
		return ANSWERS[`${plugin}.${method}`] ?? {};
	},
	nativeCallback: (plugin, method, options, callback) => {
		calls.push(`${plugin}.${method}`);
		listeners[options.eventName] = callback;
		return 'id';
	}
};
globalThis.fetch = async (url) => {
	const path = new URL(String(url), 'https://test.invalid').pathname;
	const body = { '/api/push/key': { apns: true }, '/api/push/apns': { endpoint: 'apns:geraet' } }[path];
	return new Response(JSON.stringify(body ?? { items: [], page: 1, perPage: 500, totalItems: 0, totalPages: 0 }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

const { pb } = await import('../../src/lib/pb.js');
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
pb.authStore.save(`${part({})}.${part({ id: 'u1', exp: 4e9 })}.x`, { id: 'u1', collectionName: 'users' });

const [local, apns, health, hr, place, calendar, live, widget, passkey, appearance, platform] = await Promise.all(
	['localNotify', 'apnsPush', 'health', 'hr', 'place', 'calendar', 'liveActivity', 'widgetData', 'passkey', 'appearance', 'platform'].map((f) => import(`../../src/lib/${f}.js`))
);
const steps = {
	mitteilungen: async () => {
		await local.enableLocal();
		await new Promise((done) => setTimeout(done, 50));
		if (!local.localEnabled() || !apns.remoteActive()) throw new Error('nicht eingeschaltet oder nicht am Server angemeldet');
	},
	antippen: async () => { await local.onLocalTap(() => {}); await apns.onRemoteTap(() => {}); },
	ausschalten: async () => { await local.disableLocal(); if (apns.remoteActive()) throw new Error('noch angemeldet'); },
	health: async () => {
		await health.enableHealth();
		if ((await health.pulseNeedsConsent()) || (await health.averagePulse(0, 20 * 60000)) !== 125) throw new Error('kein Ø Puls');
	},
	pulsgurt: async () => { await hr.scan(1); await hr.status(); await hr.listen({ onHr() {}, onStatus() {} }); },
	studio: () => place.placeAuth(),
	kalender: async () => { await calendar.requestCalendar(); if ((await calendar.calendarAuth()) !== 'granted' || (await calendar.busyTimes(0, 9))?.length !== 1) throw new Error('nicht gelesen'); },
	liveAktivitaet: async () => { if ((await live.liveActivityStatus()) !== 'on') throw new Error('kein Stand'); await live.endLiveActivity(); },
	widget: async () => { await widget.pushWidget({}); await widget.clearWidget(); },
	passkey: () => passkey.passkeyAuth({ client: { send: async () => ({ options: { publicKey: { challenge: 'YQ', rpId: 'x' } }, publicKey: { challenge: 'YQ', rpId: 'x' } }) } }),
	darstellung: async () => { if (!(await appearance.applyNative())) throw new Error('nicht gesetzt'); },
	system: async () => { await (await platform.systemPlugin()).openSettings(); }
};
const results = {};
for (const [name, run] of Object.entries(steps)) {
	let timer;
	results[name] = await Promise.race([
		Promise.resolve().then(run).then(() => 'ok', (e) => `Fehler: ${e.message}`),
		new Promise((done) => { timer = setTimeout(() => done('hängt'), 1500); })
	]);
	clearTimeout(timer);
}
console.log(JSON.stringify({ calls, results }));
process.exit(0);
