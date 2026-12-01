import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { exitEnd, startPrompt, dismissPrompt, saveGymHere } from '../../src/lib/gym.js';

beforeEach(() => { localStorage.clear(); delete globalThis.__tlGym; });

const T = Date.parse('2026-12-01T16:00:00Z');
const ev = (kind, min) => ({ kind, t: T + min * 60000 });
const live = { startedAt: new Date(T + 5 * 60000).toISOString() };

test('Verlassen nach dem Start beendet die Einheit zum Zeitpunkt des Verlassens', () => {
	assert.equal(exitEnd([ev('enter', 0), ev('exit', 70)], live), T + 70 * 60000);
	assert.equal(exitEnd([ev('enter', 0), ev('exit', 70), ev('enter', 72)], live), null, 'wieder drin');
	assert.equal(exitEnd([ev('exit', 2)], live), null, 'vor dem Start');
	assert.equal(exitEnd([ev('exit', 70)], { ...live, ended: 'x' }), null);
	assert.equal(exitEnd([ev('exit', 70)], { ...live, autoEndDismissed: T + 70 * 60000 }), null, 'Weitermachen gewählt');
	assert.equal(exitEnd([ev('exit', 70)], null), null);
});

test('Startvorschlag nur kurz nach dem Ankommen, ohne laufende Einheit, nicht weggeklickt', () => {
	const now = T + 10 * 60000;
	assert.deepEqual(startPrompt([ev('enter', 0)], null, now), ev('enter', 0));
	assert.equal(startPrompt([ev('enter', 0)], live, now), null);
	assert.equal(startPrompt([ev('enter', 0), ev('exit', 5)], null, now), null);
	assert.equal(startPrompt([ev('enter', 0)], null, T + 4 * 3600000), null);
	dismissPrompt(T);
	assert.equal(startPrompt([ev('enter', 0)], null, now), null);
	assert.ok(startPrompt([ev('enter', 0), ev('exit', 1), ev('enter', 3)], null, now));
});

test('Standort merken: zu ungenau wird abgelehnt, sonst Studio setzen und „Immer“ anfragen', async () => {
	const calls = [];
	let accuracy = 400;
	globalThis.__tlGym = {
		locate: async () => ({ lat: 47.38, lon: 13.45, accuracy }),
		setGym: async (g) => calls.push(['set', g]),
		requestAlways: async () => calls.push(['always'])
	};
	await assert.rejects(saveGymHere(), /zu ungenau/);
	accuracy = 20;
	await saveGymHere({ radius: 150 });
	assert.deepEqual(calls, [['set', { lat: 47.38, lon: 13.45, radius: 150, name: 'MyGym Radstadt' }], ['always']]);
});
