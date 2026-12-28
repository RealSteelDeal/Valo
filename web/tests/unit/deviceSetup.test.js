import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { markIfNewDevice, openAreas, doneArea, showStartHint, hideStartHint, dismissDeviceSetup, DEVICE_AREAS } from '../../src/lib/deviceSetup.js';
import { DEVICE_KEYS } from '../../src/lib/account.js';

beforeEach(() => localStorage.clear());

test('L-Z16: Gerät ohne Gerätedaten gilt nach der Anmeldung als neu, mit Gerätewert nicht', () => {
	assert.equal(markIfNewDevice(), true);
	assert.deepEqual(openAreas(), ['mitteilungen', 'studio', 'puls']);
	localStorage.clear();
	localStorage.setItem('tl-sound', '1');
	assert.equal(markIfNewDevice(), false);
	assert.deepEqual(openAreas(), []);
	localStorage.clear();
	assert.equal(markIfNewDevice({ pushOn: true }), false);
});

test('L-Z16: Bereich erledigt, sobald dort ein Gerätewert steht; Web Push erledigt Mitteilungen; Später beendet alles', () => {
	markIfNewDevice();
	localStorage.setItem('tl-hr-device', '{"id":"x"}');
	assert.deepEqual(openAreas(), ['mitteilungen', 'studio']);
	assert.equal(showStartHint(), true);
	hideStartHint();
	assert.equal(showStartHint(), false);
	assert.deepEqual(openAreas({ pushOn: true }), ['studio']);
	assert.deepEqual(openAreas(), ['studio']);
	doneArea('studio');
	assert.deepEqual(openAreas(), []);
	markIfNewDevice();
	doneArea('mitteilungen');
	assert.equal(showStartHint(), false, '„Einrichten“ führt zu den Mitteilungen; ohne sie kein Hinweis');
	dismissDeviceSetup();
	assert.deepEqual(openAreas(), []);
	assert.equal(localStorage.getItem('tl-device-setup'), null);
});

test('L-Z16: Merker und alle Gerätewerte sind Gerätedaten', () => {
	assert.ok(DEVICE_KEYS.has('tl-device-setup'));
	for (const k of Object.values(DEVICE_AREAS).flat()) assert.ok(DEVICE_KEYS.has(k), k);
});
