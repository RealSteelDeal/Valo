import '../helpers/env.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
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

test('native Module laden @capacitor/core nur hinter hasPlugin', async () => {
	const { readFileSync } = await import('node:fs');
	for (const [f, n] of [['place', 'Place'], ['liveActivity', 'LiveActivity'], ['widgetData', 'Widget'], ['passkey', 'Passkey']]) {
		const src = readFileSync(new URL(`../../src/lib/${f}.js`, import.meta.url), 'utf8');
		const at = src.indexOf("import('@capacitor/core')");
		assert.ok(at > 0, f);
		assert.ok(src.slice(0, at).includes(`if (!hasPlugin('${n}')) return null;`), f);
	}
});
