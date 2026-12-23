// Code-Review 23. 12. 2026, GEGEN-06: Zeitzone des Kontos folgt dem Gerät, ohne die übrigen Einstellungen anzufassen.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import '../helpers/env.js';
import { pb } from '../../src/lib/pb.js';
import { syncNotifyZone } from '../../src/lib/notify.js';

Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.record, configurable: true });
let sent;
const login = (notify) => pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', notify });
beforeEach(() => {
	localStorage.clear();
	localStorage.setItem('tl-zone', 'Europe/Vienna');
	pb.authStore.clear();
	sent = [];
	pb.collection = () => ({ async update(id, data) { sent.push([id, data]); return {}; } });
});

test('andere Zeitzone: nur tz wird geändert, Zusatzfelder des Plans bleiben', async () => {
	const notify = { tz: 'Europe/Vienna', rest: false, plan: [{ day: 1, time: '16:00', kind: 'kraft', routine: 'r1', once: { w: 1 } }], neu: 7 };
	login(notify);
	assert.equal(await syncNotifyZone({ zone: 'Europe/Lisbon' }), true);
	assert.deepEqual(sent, [['u1', { notify: { ...notify, tz: 'Europe/Lisbon' } }]]);
});

test('gleiche Zone, nie gespeicherte Einstellungen, ohne Einwilligung oder abgemeldet: nichts', async () => {
	login({ tz: 'Europe/Vienna', plan: [] });
	assert.equal(await syncNotifyZone({ zone: 'Europe/Vienna' }), false);
	assert.equal(await syncNotifyZone({ zone: 'Europe/Lisbon', held: true }), false);
	login(null);
	assert.equal(await syncNotifyZone({ zone: 'Europe/Lisbon' }), false);
	login({ plan: [] });
	assert.equal(await syncNotifyZone({ zone: 'Europe/Lisbon' }), false);
	pb.authStore.clear();
	assert.equal(await syncNotifyZone({ zone: 'Europe/Lisbon' }), false);
	assert.deepEqual(sent, []);
});

test('Fehler beim Schreiben bleibt still', async () => {
	login({ tz: 'Europe/Vienna', plan: [] });
	pb.collection = () => ({ async update() { throw new Error('offline'); } });
	assert.equal(await syncNotifyZone({ zone: 'Europe/Lisbon' }), false);
	pb.authStore.clear();
});

test('zwei Geräte in verschiedenen Zonen schreiben nicht abwechselnd: nur wer selbst gewechselt hat', async () => {
	login({ tz: 'Europe/Vienna', plan: [] });
	localStorage.removeItem('tl-zone'); // erster Start mit diesem Stand: nur merken
	assert.equal(await syncNotifyZone({ zone: 'UTC' }), false);
	assert.equal(localStorage.getItem('tl-zone'), 'UTC');
	assert.equal(await syncNotifyZone({ zone: 'UTC' }), false);
	assert.deepEqual(sent, []);
	assert.equal(await syncNotifyZone({ zone: 'Europe/Lisbon' }), true); // dieses Gerät ist gereist
	assert.equal(localStorage.getItem('tl-zone'), 'Europe/Lisbon');
	pb.authStore.clear();
});
