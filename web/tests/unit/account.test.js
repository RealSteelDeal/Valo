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

// Freunde-Paket F4 (Konzept freunde.md 3.3, 3.4, 3.9, D24): Anmelden über eine Hilfsinstanz, Konto weg, Rückfrage.
const { switchDecision, deviceOwner } = await import('../../src/lib/account.js');
const { signIn, onAuthLost, deleteLines, accountError, hasPending, deleteAccount, leaveIfGone } = await import('../../src/lib/accountApi.js');
const { onAuthRejected } = await import('../../src/lib/pb.js');
const fakeClient = (id, calls = []) => ({
	collection: () => ({ authWithPassword: async (email, pw) => { calls.push(['auth', email, pw]); return { token: `tok-${id}`, record: { id, email } }; } })
});
const noPending = async () => ({ waiting: 0, activities: 0, photos: 0, running: false, unsent: false });
const outboxPending = async () => ({ waiting: 1, activities: 0, photos: 0, running: false, unsent: false });

test('switchDecision: gleiches Konto, Wechsel ohne Wartendes, Rückfrage, gelöschtes Vorgängerkonto', () => {
	assert.equal(switchDecision({ owner: null, uid: 'u1' }), 'same');
	assert.equal(switchDecision({ owner: 'u1', uid: 'u1', waiting: true }), 'same');
	assert.equal(switchDecision({ owner: 'u0', uid: 'u1', waiting: false }), 'switch');
	assert.equal(switchDecision({ owner: 'u0', uid: 'u1', waiting: true, gone: null }), 'ask');
	assert.equal(switchDecision({ owner: 'u0', uid: 'u1', waiting: true, gone: false }), 'ask');
	assert.equal(switchDecision({ owner: 'u0', uid: 'u1', waiting: true, gone: true }), 'discard');
});

test('Anmelden: die Anmeldung kommt erst mit commit() in pb.authStore (Hilfsinstanz, D24)', async () => {
	localStorage.setItem('tl-owner', 'u0');
	localStorage.setItem('tl-outbox', '[{"client_id":"c1"}]');
	const calls = [];
	const r = await signIn('neu@example.at', 'geheim', { client: fakeClient('u1', calls), pending: outboxPending, exists: async () => true });
	assert.equal(r.decision, 'ask');
	assert.equal(pb.authStore.token, '');
	assert.equal(localStorage.getItem('tl-outbox'), '[{"client_id":"c1"}]');
	assert.equal(deviceOwner(), 'u0');
	assert.deepEqual(calls, [['auth', 'neu@example.at', 'geheim']]);
	assert.equal(await r.commit(), true);
	assert.equal(localStorage.getItem('tl-outbox'), null);
	assert.equal(deviceOwner(), 'u1');
	assert.equal(pb.authStore.token, 'tok-u1');
	pb.authStore.clear();
});

test('Anmelden: ohne Wartendes Wechsel ohne Rückfrage; gelöschtes Vorgängerkonto wird ohne Rückfrage verworfen', async () => {
	localStorage.setItem('tl-owner', 'u0');
	let asked = 0;
	const exists = async () => { asked++; return false; };
	assert.equal((await signIn('a@example.at', 'x', { client: fakeClient('u1'), pending: noPending, exists })).decision, 'switch');
	assert.equal(asked, 0); // ohne Wartendes kein Aufruf
	assert.equal((await signIn('a@example.at', 'x', { client: fakeClient('u1'), pending: outboxPending, exists })).decision, 'discard');
	assert.equal(asked, 1);
	const same = await signIn('a@example.at', 'x', { client: fakeClient('u0'), pending: outboxPending, exists });
	assert.equal(same.decision, 'same');
	assert.equal(await same.commit(), false);
	assert.equal(pb.authStore.token, 'tok-u0');
	pb.authStore.clear();
});

test('Anmeldung verloren (401): geändertes Token bleibt, Konto da → Daten bleiben, Konto gelöscht → Gerät leer', async () => {
	pb.authStore.save('t1', { id: 'u1' });
	assert.equal(await onAuthLost('anders', { exists: async () => false }), 'skip');
	assert.equal(pb.authStore.token, 't1');

	localStorage.setItem('tl-owner', 'u1');
	localStorage.setItem('tl-outbox', '[1]');
	assert.equal(await onAuthLost('t1', { exists: async () => true }), 'expired');
	assert.equal(pb.authStore.token, '');
	assert.equal(localStorage.getItem('tl-outbox'), '[1]');

	pb.authStore.save('t2', { id: 'u1' });
	assert.equal(await onAuthLost('t2', { exists: async () => null }), 'expired'); // unbekannt (offline): nichts löschen
	assert.equal(localStorage.getItem('tl-outbox'), '[1]');

	pb.authStore.save('t3', { id: 'u1' });
	assert.equal(await onAuthLost('t3', { exists: async () => false }), 'deleted');
	assert.equal(localStorage.getItem('tl-outbox'), null);
	assert.equal(localStorage.getItem('tl-owner'), 'u1'); // bleibt: spät Zurückgeschriebenes löscht die nächste Anmeldung
	assert.equal(pb.authStore.token, '');
});

test('Konto löschen: Rückfrage konkret mit Zahlen, Unbekanntes ohne Zahl, Nullen fallen weg', () => {
	assert.deepEqual(deleteLines({ sessions: 47, routines: 3, exercises: 1, activities: 0, body: 120, photos: 12, coach: true }), [
		'47 Einheiten', '3 Routinen', '1 eigene Übung', 'Körperdaten (120 Einträge)', '12 Fortschrittsfotos', 'Trainingsprofil', 'Einstellungen und Einwilligungen am Konto'
	]);
	assert.deepEqual(deleteLines({ sessions: null, body: null }), ['alle Einheiten', 'Körperdaten', 'Einstellungen und Einwilligungen am Konto']);
	assert.deepEqual(deleteLines({ sessions: 1, activities: 1, body: 1, photos: 1 }), ['1 Einheit', '1 sonstige Aktivität', 'Körperdaten (1 Eintrag)', '1 Fortschrittsfoto', 'Einstellungen und Einwilligungen am Konto']);
	// Abfrage gescheitert bzw. Gerät gesperrt (null): Zeile ohne Zahl statt weglassen
	assert.deepEqual(deleteLines({ sessions: 2, activities: null, photos: null, coach: null }), ['2 Einheiten', 'sonstige Aktivitäten', 'Fortschrittsfotos', 'Trainingsprofil', 'Einstellungen und Einwilligungen am Konto']);
	assert.deepEqual(deleteLines({ sessions: 0, coach: false }), ['Einstellungen und Einwilligungen am Konto']);
});

test('Wieder mit demselben Konto angemeldet (z. B. nach abgelaufener Anmeldung): Mitteilungen werden neu geplant, beim Wechsel nicht', async () => {
	localStorage.setItem('tl-owner', 'u0');
	let planned = 0;
	const replan = async () => { planned++; };
	const same = await signIn('a@example.at', 'x', { client: fakeClient('u0'), pending: noPending, replan });
	assert.equal(await same.commit(), false);
	await new Promise((r) => setTimeout(r, 0));
	assert.equal(planned, 1);
	const other = await signIn('b@example.at', 'x', { client: fakeClient('u1'), pending: noPending, replan });
	assert.equal(await other.commit(), true); // lädt neu, plant dann beim Start
	await new Promise((r) => setTimeout(r, 0));
	assert.equal(planned, 1);
	pb.authStore.clear();
});

// Antworten für pb.send über globalThis.fetch (guardSend liest den Körper ganz)
const answer = (status, body) => async () => ({ status, headers: new Headers(), text: async () => JSON.stringify(body ?? {}) });
const cutAnswer = async () => ({ status: 200, headers: new Headers(), text: () => Promise.reject(new TypeError('network error')) });

test('Konto löschen: Antwort abgerissen bzw. 401 beim zweiten Versuch → exists entscheidet, gelöscht leert das Gerät', async (t) => {
	const base = globalThis.fetch;
	t.after(() => { globalThis.fetch = base; pb.authStore.clear(); });
	const setup = (tok) => {
		pb.authStore.save(tok, { id: 'u1' });
		localStorage.setItem('tl-owner', 'u1');
		localStorage.setItem('tl-outbox', '[1]');
	};
	let asked = [];
	const gone = async (id) => { asked.push(id); return false; };

	setup('t1');
	globalThis.fetch = cutAnswer;
	await deleteAccount('pw', { exists: gone });
	assert.deepEqual(asked, ['u1']);
	assert.equal(localStorage.getItem('tl-outbox'), null);
	assert.equal(pb.authStore.token, '');

	setup('t2');
	globalThis.fetch = answer(401, { message: 'unauthorized' });
	await deleteAccount('pw', { exists: gone });
	assert.equal(localStorage.getItem('tl-outbox'), null);

	// Konto besteht noch (Anmeldung abgelaufen): Fehler, abgemeldet, Daten bleiben für den Upload
	setup('t3');
	await assert.rejects(deleteAccount('pw', { exists: async () => true }), (e) => e.status === 401);
	assert.equal(pb.authStore.token, '');
	assert.equal(localStorage.getItem('tl-outbox'), '[1]');

	// Falsches Passwort: kein exists, nichts gelöscht
	setup('t4');
	asked = [];
	globalThis.fetch = answer(400, { message: 'x', data: { password: { code: 'account_password' } } });
	await assert.rejects(deleteAccount('pw', { exists: gone }), (e) => e.status === 400);
	assert.deepEqual(asked, []);
	assert.equal(pb.authStore.token, 't4');
	assert.equal(localStorage.getItem('tl-outbox'), '[1]');

	// Erfolg
	globalThis.fetch = answer(200, { ok: true });
	await deleteAccount('pw', { exists: gone });
	assert.equal(localStorage.getItem('tl-outbox'), null);
	assert.equal(localStorage.getItem('tl-owner'), 'u1');
});

test('401 einer beliebigen Anfrage: nicht das SDK leert die Anmeldung, sondern der Empfänger (onAuthLost im Layout)', async (t) => {
	const base = globalThis.fetch;
	const got = [];
	onAuthRejected((token) => got.push(token));
	t.after(() => {
		globalThis.fetch = base;
		onAuthRejected((token) => { if (pb.authStore.token === token) pb.authStore.clear(); });
		pb.authStore.clear();
	});
	pb.authStore.save('t9', { id: 'u1' });
	globalThis.fetch = answer(401, { message: 'unauthorized' });
	await assert.rejects(pb.send('/api/hr/key', {}), (e) => e.status === 401);
	assert.deepEqual(got, ['t9']);
	assert.equal(pb.authStore.token, 't9'); // das SDK hat nicht selbst geleert
	pb.authStore.clear();
	await assert.rejects(pb.send('/api/about', {}), (e) => e.status === 401); // ohne Anmeldung kein Empfänger-Aufruf
	assert.deepEqual(got, ['t9']);
});

test('Start ohne Anmeldung mit Kontodaten: anderswo gelöschtes Konto wird nachträglich vom Gerät entfernt', async () => {
	pb.authStore.clear();
	let asked = 0;
	assert.equal(await leaveIfGone({ exists: async () => { asked++; return false; } }), 'none'); // nichts da: keine Anfrage
	assert.equal(asked, 0);
	localStorage.setItem('tl-owner', 'u1');
	localStorage.setItem('tl-hr-device', '{}');
	assert.equal(await leaveIfGone({ exists: async () => { asked++; return false; } }), 'none'); // nur Gerätedaten
	localStorage.setItem('tl-outbox', '[1]');
	assert.equal(await leaveIfGone({ exists: async () => null }), 'kept'); // unbekannt (offline, Limit)
	assert.equal(await leaveIfGone({ exists: async () => true }), 'kept');
	assert.equal(localStorage.getItem('tl-outbox'), '[1]');
	assert.equal(await leaveIfGone({ exists: async () => false }), 'deleted');
	assert.equal(localStorage.getItem('tl-outbox'), null);
	assert.equal(localStorage.getItem('tl-hr-device'), '{}');
	assert.equal(localStorage.getItem('tl-owner'), 'u1');
	const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
	pb.authStore.save(`${b64({ alg: 'HS256' })}.${b64({ id: 'u1', type: 'auth', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`, { id: 'u1' });
	localStorage.setItem('tl-outbox', '[1]');
	assert.equal(await leaveIfGone({ exists: async () => false }), 'none'); // angemeldet: Sache von refreshAuth
	pb.authStore.clear();
});

test('Fehlertexte für Passwort ändern und Konto löschen: am Feld bzw. allgemein, deutsch', () => {
	assert.deepEqual(accountError({ status: 400, response: { data: { oldPassword: { code: 'validation_invalid_old_password' } } } }), { field: 'old', text: 'Das Passwort stimmt nicht.' });
	assert.deepEqual(accountError({ status: 400, response: { data: { password: { code: 'account_password' } } } }), { field: 'old', text: 'Das Passwort stimmt nicht.' });
	assert.deepEqual(accountError({ status: 400, response: { data: { password: { code: 'validation_length_out_of_range' } } } }), { field: 'new', text: 'Mindestens 10 Zeichen.' });
	// zu lang: über 71 Zeichen bzw. über die 72 Bytes von bcrypt (A24)
	assert.deepEqual(accountError({ status: 400, response: { data: { password: { code: 'validation_max_text_constraint' } } } }), { field: 'new', text: 'Höchstens 71 Zeichen.' });
	assert.deepEqual(accountError({ status: 400, response: { data: { password: { code: 'validation_invalid_value' } } } }), { field: 'new', text: 'Zu lang – Umlaute und Sonderzeichen zählen dabei mehrfach.' });
	assert.deepEqual(accountError({ status: 400, response: { data: { password: { code: 'validation_min_text_constraint' } } } }), { field: 'new', text: 'Mindestens 10 Zeichen.' });
	assert.equal(accountError({ status: 0 }).field, null);
	assert.match(accountError({ status: 0 }).text, /Keine Verbindung/);
	assert.match(accountError({ status: 429, response: {} }).text, /Zu viele Versuche/);
	assert.match(accountError({ status: 500, response: {} }).text, /in ein paar Minuten/);
	assert.equal(hasPending({ waiting: 0, activities: 0, photos: 0, running: false, unsent: true }), true);
	assert.equal(hasPending(null), false);
});

test('Auffrischen über eine Hilfsinstanz: 401 erreicht onAuthLost mit dem Konto, eine späte Antwort überschreibt keine neue Anmeldung', async () => {
	const { refreshAuth } = await import('../../src/lib/accountApi.js');
	const { BaseAuthStore } = await import('pocketbase');
	const fake = (fn) => ({ authStore: new BaseAuthStore(), collection: () => ({ authRefresh: fn }) });
	localStorage.setItem('tl-owner', 'u1');
	localStorage.setItem('tl-outbox', '[1]');

	pb.authStore.save('alt', { id: 'u1' });
	assert.equal(await refreshAuth({ client: fake(async () => ({ token: 'neu', record: { id: 'u1' } })) }), 'ok');
	assert.equal(pb.authStore.token, 'neu');

	// Während der Anfrage hat sich die Anmeldung geändert (z. B. Passwort hier geändert): nichts übernehmen, nichts löschen
	const late = fake(async () => { pb.authStore.save('neuer', { id: 'u1' }); throw Object.assign(new Error('401'), { status: 401 }); });
	assert.equal(await refreshAuth({ client: late, exists: async () => false }), 'skip');
	assert.equal(pb.authStore.token, 'neuer');
	assert.equal(localStorage.getItem('tl-outbox'), '[1]');

	assert.equal(await refreshAuth({ client: fake(async () => { throw Object.assign(new Error('offline'), { status: 0 }); }) }), 'offline');
	assert.equal(pb.authStore.token, 'neuer');

	let asked;
	const gone = fake(async () => { throw Object.assign(new Error('401'), { status: 401 }); });
	assert.equal(await refreshAuth({ client: gone, exists: async (id) => { asked = id; return false; } }), 'deleted');
	assert.equal(asked, 'u1');
	assert.equal(localStorage.getItem('tl-outbox'), null);
	assert.equal(pb.authStore.token, '');
});

test('Abmelden (SYNC-04): vorgemerkte Löschen laufen vor dem Hochladen, ohne Netz zählen sie als wartend', async () => {
	const { uploadAll, devicePending } = await import('../../src/lib/accountApi.js');
	const { scheduleDelete } = await import('../../src/lib/deleteWait.js');
	const { readWait } = await import('../../src/lib/deleteHidden.js');
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	const deleted = [];
	let down = true;
	const offline = Object.assign(new Error('offline'), { status: 0 });
	const rest = { getOne: async () => { throw offline; }, update: async () => { throw offline; }, create: async () => { throw offline; }, getFullList: async () => [], getList: async () => ({ items: [], totalItems: 0 }) };
	pb.collection = (name) => ({ ...rest, delete: async (id) => { if (down) throw offline; deleted.push([name, id]); } });
	const undo = scheduleDelete('session', 's1', 60_000);
	await uploadAll({ leaving: true });
	assert.deepEqual(deleted, [], 'ohne Netz bleibt das Löschen stehen');
	const p = await devicePending();
	assert.equal(p.deletes, 1);
	assert.equal(hasPending(p), true, 'Abmelden fragt nach');
	down = false;
	await uploadAll();
	assert.deepEqual(deleted, [], 'Export und Passwort ändern lassen die Rückgängig-Frist stehen');
	await uploadAll({ leaving: true });
	assert.deepEqual(deleted, [['sessions', 's1']], 'Abmelden: auch innerhalb der Rückgängig-Frist');
	assert.equal(readWait().wait.length, 0);
	assert.equal((await devicePending()).deletes, 0);
	assert.equal(undo(), false);
	pb.authStore.clear();
});

// Code-Review 23. 12. 2026, KRYPT-04
test('Foto-Warteschlange nicht lesbar: gilt als wartend, Abmelden fragt nach', async () => {
	const { devicePending, hasPending } = await import('../../src/lib/accountApi.js');
	const { setPhotoStore } = await import('../../src/lib/photoQueue.js');
	setPhotoStore({ exists: async () => { throw new Error('IndexedDB gesperrt'); }, all: async () => [] });
	const p = await devicePending();
	assert.equal(p.photosUnknown, true);
	assert.equal(hasPending({ ...p, waiting: 0, activities: 0, running: false, unsent: false, deletes: 0, localOnly: false }), true);
	setPhotoStore({ exists: async () => false, all: async () => [] });
	assert.equal((await devicePending()).photosUnknown, false);
	setPhotoStore(null);
});

test('Abmelden: Widget „Valo heute“ wird geleert und eine Live-Aktivität beendet (iPhone-App)', async () => {
	const { clearNative, accountCleared } = await import('../../src/lib/account.js');
	const calls = [];
	globalThis.__tlWidget = { set: async () => {}, clear: async () => calls.push('widget') };
	globalThis.__tlLiveActivity = { end: async () => calls.push('live'), update: async () => {}, status: async () => ({ state: 'on' }) };
	try {
		clearAccountData();
		assert.equal(await accountCleared(), true); // wartet auch auf die nativen Aufrufe
		assert.deepEqual(calls.sort(), ['live', 'widget']);
		delete globalThis.__tlWidget;
		delete globalThis.__tlLiveActivity;
		assert.equal(await clearNative(), true); // im Browser ohne Wirkung
		assert.equal(calls.length, 2);
	} finally {
		delete globalThis.__tlWidget;
		delete globalThis.__tlLiveActivity;
	}
});
