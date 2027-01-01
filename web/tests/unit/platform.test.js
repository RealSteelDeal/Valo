import '../helpers/env.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { isNative, hasPlugin, apiBase, SERVER } from '../../src/lib/platform.js';
import { pushSupport } from '../../src/lib/push.js';

afterEach(() => { delete globalThis.Capacitor; });

test('Browser: Backend über die gleiche Origin', () => {
	assert.equal(isNative(), false);
	assert.equal(apiBase(), '/');
});

test('iPhone-App: Backend ist der Server, kein Web Push', () => {
	globalThis.Capacitor = { isNativePlatform: () => true };
	assert.equal(isNative(), true);
	assert.equal(apiBase(), SERVER);
	assert.equal(new URL(SERVER).protocol, 'https:');
	if (typeof window !== 'undefined') assert.equal(pushSupport(), 'native');
});

test('Capacitor im Browser (Web-Plattform) zählt nicht als App', () => {
	globalThis.Capacitor = { isNativePlatform: () => false };
	assert.equal(isNative(), false);
});

test('hasPlugin: nur in der App und nur, wenn sie das Plugin mitbringt', () => {
	const on = { isNativePlatform: () => true };
	assert.equal(hasPlugin('Place', {}), false);
	assert.equal(hasPlugin('Place', { Capacitor: on }), false);
	assert.equal(hasPlugin('Place', { Capacitor: { ...on, PluginHeaders: [{ name: 'Widget' }] } }), false);
	assert.equal(hasPlugin('Place', { Capacitor: { ...on, PluginHeaders: [{ name: 'Place' }] } }), true);
	assert.equal(hasPlugin('Place', { Capacitor: { ...on, isPluginAvailable: (n) => n === 'Place' } }), true);
	assert.equal(hasPlugin('Place', { Capacitor: { isNativePlatform: () => false, isPluginAvailable: () => true } }), false);
});

test('native Module kommen nur über nativePlugin bzw. awaitable, die neuen nur hinter hasPlugin', () => {
	const lib = new URL('../../src/lib/', import.meta.url);
	const files = readdirSync(lib).filter((f) => /\.(js|svelte)$/.test(f)).map((f) => [f, readFileSync(new URL(f, lib), 'utf8')]);
	assert.deepEqual(files.filter(([, src]) => src.includes('registerPlugin(')).map(([f]) => f), ['platform.js']);
	for (const [f, src] of files) {
		for (const m of src.matchAll(/^.*import\('@capacitor\/(?!core|haptics)[^']+'\).*$/gm)) assert.match(m[0], /awaitable\(/, f);
	}
	for (const [f, n] of [['place.js', 'Place'], ['liveActivity.js', 'LiveActivity'], ['widgetData.js', 'Widget'], ['passkey.js', 'Passkey']]) {
		const src = files.find(([name]) => name === f)[1];
		assert.ok(src.includes(`if (!hasPlugin('${n}')) return null;\n\treturn nativePlugin('${n}');`), f);
	}
});

// Das echte Capacitor-Paket mit nachgestellter nativer Brücke: Attrappen (`__tl…`) haben die Falle verdeckt, dass ein
// Modul-Objekt aus einer async-Funktion nie ankommt (Build 303: „Mitteilungen einschalten“ hing ohne iOS-Abfrage).
test('echtes Capacitor: jedes native Modul antwortet, Mitteilungen lassen sich einschalten', () => {
	const r = spawnSync(process.execPath, [new URL('../helpers/native-bridge.mjs', import.meta.url).pathname], { encoding: 'utf8', timeout: 20000 });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	const { calls, results } = JSON.parse(r.stdout.trim().split('\n').at(-1));
	assert.deepEqual(Object.entries(results).filter(([, v]) => v !== 'ok'), []);
	for (const c of ['LocalNotifications.requestPermissions', 'PushNotifications.register', 'System.pushKey', 'Appearance.set', 'Health.requestAuthorization', 'Health.pulseAccess', 'Health.pulseByMinute', 'HeartRate.scan', 'Place.status', 'LiveActivity.status', 'Widget.set', 'Passkey.get']) assert.ok(calls.includes(c), `${c} fehlt in ${calls}`);
});
