import '../helpers/env.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { isNative, apiBase, SERVER } from '../../src/lib/platform.js';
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
