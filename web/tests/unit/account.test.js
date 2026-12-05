import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { claimDevice, clearAccountData, leaveOldAccount } from '../../src/lib/account.js';
import { stopRecording } from '../../src/lib/hr.js';
import { pb } from '../../src/lib/pb.js';
import { pendingUserFields } from '../../src/lib/userField.js';
import { coach, saveCoach, toCoachForm } from '../../src/lib/coach.js';
import { tipsState, hide } from '../../src/lib/tips.js';
import { loadSteps, setLoadStep } from '../../src/lib/loadsteps.js';

const fill = () => {
	for (const k of ['tl-outbox', 'tl-body_log', 'tl-profile', 'tl-live', 'tl-stats', 'tl-catalog', 'tl-push-device', 'tl-hr-device', 'tl-health', 'tl-local-notify']) localStorage.setItem(k, '1');
	localStorage.setItem('pocketbase_auth', 'x');
};
const left = () => ['tl-outbox', 'tl-body_log', 'tl-profile', 'tl-live', 'tl-stats', 'tl-catalog', 'tl-push-device', 'tl-hr-device', 'tl-health', 'tl-local-notify', 'pocketbase_auth', 'tl-owner'].filter((k) => localStorage.getItem(k) !== null);

beforeEach(() => localStorage.clear());

test('Erste Anmeldung auf dem Gerät: nichts wird gelöscht, Besitzer gemerkt', () => {
	fill();
	assert.equal(claimDevice('u1'), false);
	assert.equal(localStorage.getItem('tl-owner'), 'u1');
	assert.equal(localStorage.getItem('tl-outbox'), '1');
});

test('Gleiches Konto wieder angemeldet: Daten (z. B. wartende Einheiten) bleiben', () => {
	fill();
	localStorage.setItem('tl-owner', 'u1');
	assert.equal(claimDevice('u1'), false);
	assert.equal(localStorage.getItem('tl-outbox'), '1');
});

test('Anderes Konto: Kontodaten weg, Geräte-Einstellungen bleiben', () => {
	fill();
	localStorage.setItem('tl-owner', 'u1');
	assert.equal(claimDevice('u2'), true);
	assert.deepEqual(left(), ['tl-hr-device', 'tl-health', 'tl-local-notify', 'pocketbase_auth', 'tl-owner']);
	assert.equal(localStorage.getItem('tl-owner'), 'u2');
});

test('Abmelden löscht alle Kontodaten samt Besitzer', () => {
	fill();
	localStorage.setItem('tl-owner', 'u1');
	assert.equal(clearAccountData(), 7);
	assert.deepEqual(left(), ['tl-hr-device', 'tl-health', 'tl-local-notify', 'pocketbase_auth']);
});

test('Abmelden behält den Besitzer: spät zurückgeschriebene Daten löscht die Anmeldung eines anderen Kontos', () => {
	fill();
	localStorage.setItem('tl-owner', 'u1');
	clearAccountData({ keepOwner: true });
	assert.equal(localStorage.getItem('tl-owner'), 'u1');
	localStorage.setItem('tl-body_log', 'spät'); // z. B. ein Upload, der nach dem Abmelden fertig wird
	assert.equal(claimDevice('u2'), true);
	assert.equal(localStorage.getItem('tl-body_log'), null);
});

test('Ton-Schalter sind Gerätedaten und überstehen Kontowechsel und Abmelden', () => {
	localStorage.setItem('tl-sound', 'false');
	localStorage.setItem('tl-sound-warn', 'true');
	localStorage.setItem('tl-plates', '{}');
	localStorage.setItem('tl-owner', 'u1');
	claimDevice('u2');
	assert.equal(localStorage.getItem('tl-sound'), 'false');
	assert.equal(localStorage.getItem('tl-sound-warn'), 'true');
	assert.equal(localStorage.getItem('tl-plates'), null, 'Scheiben gehören zum Konto');
	clearAccountData();
	assert.equal(localStorage.getItem('tl-sound'), 'false');
	assert.equal(localStorage.getItem('tl-sound-warn'), 'true');
});

test('Trainingsprofil und Tipps sind Kontodaten: beim Kontowechsel und Abmelden gelöscht', () => {
	localStorage.setItem('tl-coach', JSON.stringify({ value: { v: 1, restrictions: [] }, dirty: false }));
	localStorage.setItem('tl-tips', JSON.stringify({ value: {}, dirty: false }));
	localStorage.setItem('tl-owner', 'u1');
	claimDevice('u2');
	assert.equal(localStorage.getItem('tl-coach'), null);
	assert.equal(localStorage.getItem('tl-tips'), null);
	localStorage.setItem('tl-coach', '{}');
	clearAccountData({ keepOwner: true });
	assert.equal(localStorage.getItem('tl-coach'), null);
});

test('Offline geändertes Trainingsprofil zählt als noch nicht hochgeladen', async () => {
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	pb.collection = () => ({ getOne: async () => { throw new Error('offline'); }, update: async () => { throw new Error('offline'); } });
	assert.equal(pendingUserFields(), 0);
	saveCoach({ ...toCoachForm({}), experience: 'lt6m' });
	await coach.sync();
	assert.equal(coach.pending(), true);
	assert.equal(pendingUserFields(), 1);
	assert.equal(coach.get().experience, 'lt6m');
	pb.authStore.clear();
});

test('Offline ausgeblendeter Plan-Check-Hinweis (users.tips) zählt als noch nicht hochgeladen', async () => {
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	pb.collection = () => ({ getOne: async () => { throw new Error('offline'); }, update: async () => { throw new Error('offline'); } });
	assert.equal(pendingUserFields(), 0);
	hide(['push_pull']);
	await tipsState.sync();
	assert.equal(tipsState.pending(), true);
	assert.equal(pendingUserFields(), 1);
	pb.authStore.clear();
});

test('Gewichtsschritte (users.load_steps) sind Kontodaten; offline geändert zählen sie als nicht hochgeladen', async () => {
	localStorage.setItem('tl-load_steps', JSON.stringify({ value: { bi: 1.25 }, dirty: false }));
	localStorage.setItem('tl-owner', 'u1');
	claimDevice('u2');
	assert.equal(localStorage.getItem('tl-load_steps'), null);

	pb.authStore.save('token', { id: 'u2', collectionId: '_pb_users_auth_', collectionName: 'users' });
	pb.collection = () => ({ getOne: async () => { throw new Error('offline'); }, update: async () => { throw new Error('offline'); } });
	assert.equal(pendingUserFields(), 0);
	setLoadStep('bi', 1.25);
	await loadSteps.sync();
	assert.equal(loadSteps.pending(), true);
	assert.equal(pendingUserFields(), 1);
	assert.deepEqual(loadSteps.get(), { bi: 1.25 });
	pb.authStore.clear();
});

test('Kontowechsel ohne Abmelden: erst Puls-Aufzeichnung des alten Kontos beenden, dann Gerät abmelden', async () => {
	const calls = [];
	globalThis.__tlHeartRate = {
		stopRecording: async () => { calls.push('stopRecording'); return { t: [1], bpm: [90] }; },
		disconnect: async () => calls.push('disconnect')
	};
	try {
		localStorage.setItem('tl-owner', 'u1');
		localStorage.setItem('tl-live', '{"hr":{"on":true}}');
		assert.equal(claimDevice('u2'), true);
		assert.equal(localStorage.getItem('tl-live'), null);
		await leaveOldAccount({ stopHr: stopRecording, release: async () => calls.push('release') });
		assert.deepEqual(calls, ['stopRecording', 'disconnect', 'release']);
	} finally {
		delete globalThis.__tlHeartRate;
	}
});

test('Kontowechsel: ein Fehler beim Beenden der Aufzeichnung hält das Abmelden des Geräts nicht auf', async () => {
	const calls = [];
	await leaveOldAccount({
		stopHr: () => { calls.push('stop'); throw new Error('Plugin weg'); },
		release: async () => { calls.push('release'); throw new Error('offline'); }
	});
	assert.deepEqual(calls, ['stop', 'release']);
});

test('Warteschlange der Aktivitäten außerhalb (tl-activity-outbox) ist Kontodaten: beim Kontowechsel und Abmelden gelöscht', () => {
	const q = JSON.stringify([{ client_id: 'a1', started: '2026-12-01T08:00:00.000Z', duration_min: 30, type: 'gehen', intensity: 'mittel', km: 0, note: '' }]);
	localStorage.setItem('tl-owner', 'u1');
	localStorage.setItem('tl-activity-outbox', q);
	assert.equal(claimDevice('u1'), false);
	assert.equal(localStorage.getItem('tl-activity-outbox'), q);
	assert.equal(claimDevice('u2'), true);
	assert.equal(localStorage.getItem('tl-activity-outbox'), null);
	localStorage.setItem('tl-activity-outbox', q);
	clearAccountData();
	assert.equal(localStorage.getItem('tl-activity-outbox'), null);
});
