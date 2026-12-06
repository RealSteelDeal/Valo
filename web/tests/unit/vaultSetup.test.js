import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import * as v from '../../src/lib/vault.js';
import { vaultPolicy, pendingUserFields } from '../../src/lib/userField.js';
import { vaultKey, forgetVaultKey } from '../../src/lib/vaultKey.js';
import { coach } from '../../src/lib/coach.js';
import { bodyLog } from '../../src/lib/body.js';
import '../../src/lib/profile.js';
import '../../src/lib/tips.js';
import '../../src/lib/exNotes.js';
import '../../src/lib/bodyMore.js';
import {
	vaultStatus, vaultSummary, prepareSetup, commitSetup, unlockVault, unlockPausedUntil, resetTries, MAX_TRIES, PAUSE_MS,
	setupErrorText, recoveryFileText, RECOVERY_FILE
} from '../../src/lib/vaultSetup.js';

// Freunde F-E4 (Konzept freunde-e2e.md 7.2, 7.3): Einrichten und Entsperren gegen einen Fake-Server mit dem Hook aus
// backend/vault (Klartext bei e2e_on → 400). Prüft, dass nur `crypt`, `e2e_on` und `enc_*` zum Server gehen.
const UID = 'abc123def456ghi';
const LEGACY = '2026-11-01 08:00:00.000Z';
const NEW = '2026-12-05 08:00:00.000Z';
const PASS = 'vier zufällige wörter hier';
const empty = (x) => x == null || x === '' || (typeof x === 'object' && Object.keys(x).length === 0);
const SECRET = new Set(v.SECRET_FIELDS);

let server;
let calls;
function fakeServer(init = {}) {
	server = { id: UID, e2e_on: false, crypt: null, ...init };
	calls = [];
	pb.collection = () => ({
		async getOne(id, { fields } = {}) {
			calls.push(['get', fields]);
			if (server.offline) throw Object.assign(new Error('offline'), { status: 0 });
			const out = {};
			for (const f of fields.split(',')) out[f] = server[f] ?? (f === 'e2e_on' ? false : null);
			return structuredClone(out);
		},
		async update(id, data) {
			calls.push(['update', Object.keys(data).sort().join(',')]);
			if (server.failUpdate) throw Object.assign(new Error('server'), { status: 500 });
			const on = data.e2e_on ?? server.e2e_on;
			if (on && Object.entries(data).some(([k, x]) => SECRET.has(k) && !empty(x))) throw Object.assign(new Error('vault_plain'), { status: 400 });
			Object.assign(server, structuredClone(data));
			return structuredClone(server);
		}
	});
}
function login(record) {
	pb.authStore.save('t', { id: UID, collectionId: '_pb_users_auth_', collectionName: 'users', created: LEGACY, ...record });
}
Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.record, configurable: true });
const dec = (key, field) => v.decryptField(key.key, key.kid, UID, field, server[v.encField(field)]);

beforeEach(async () => {
	localStorage.clear();
	vaultPolicy.requireNewAccounts = true;
	resetTries();
	await forgetVaultKey();
	pb.authStore.clear();
});

test('Stand und Kurzfassung: Bestandskonto freiwillig, neues Konto „noch nicht eingerichtet“, gesperrt, entsperrt', () => {
	login({});
	assert.equal(vaultStatus(), 'off');
	assert.equal(vaultSummary('off', 0), 'Aus · freiwillig');
	login({ created: NEW });
	assert.equal(vaultStatus(), 'needed');
	assert.equal(vaultSummary('needed', 0), 'Noch nicht eingerichtet');
	assert.equal(vaultSummary('needed', 2), 'Noch nicht eingerichtet · Angaben nur auf diesem Gerät');
	login({ created: NEW, e2e_on: true, crypt: { kid: '0011223344556677' } });
	assert.equal(vaultStatus(), 'locked');
	assert.equal(vaultSummary('locked'), 'Eingerichtet · auf diesem Gerät gesperrt');
	assert.equal(vaultSummary('open'), 'Eingerichtet · auf diesem Gerät entsperrt');
	assert.equal(vaultStatus(null), 'off');
});

test('Neues Konto: lokale Angaben gehen beim Einrichten nur verschlüsselt in einem Update zum Server', async () => {
	login({ created: NEW });
	fakeServer();
	coach.set({ v: 1, experience: 'lt6m', restrictions: [] });
	await coach.sync();
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0, 'ohne Verschlüsselung nichts hoch (F-E4)');
	assert.ok(pendingUserFields() >= 1);
	const prep = await prepareSetup(PASS);
	assert.ok(prep.crypt?.kid && prep.code && prep.key);
	assert.equal(server.crypt, null, 'Vorbereiten ändert am Server nichts');
	const res = await commitSetup(prep);
	assert.equal(typeof res.persistent, 'boolean');
	const ups = calls.filter((c) => c[0] === 'update');
	assert.equal(ups.length, 1, 'genau ein Update');
	for (const f of v.SECRET_FIELDS) {
		assert.ok(ups[0][1].split(',').includes(f) && ups[0][1].split(',').includes(v.encField(f)));
		assert.equal(server[f], null, `kein Klartext in ${f}`);
	}
	assert.equal(server.e2e_on, true);
	assert.equal(server.crypt.kid, prep.crypt.kid);
	const key = vaultKey(UID);
	assert.equal(key.kid, prep.crypt.kid);
	assert.equal((await dec(key, 'coach')).experience, 'lt6m');
	assert.equal(server.enc_profile, null, 'leere Felder bleiben leer');
	assert.equal(coach.pending(), false, 'abgeglichen');
	assert.equal(coach.get().experience, 'lt6m');
});

test('Bestandskonto: Klartext am Server und lokale Änderung werden zusammengeführt und verschlüsselt', async () => {
	login({});
	fakeServer({ body_log: [{ date: '2026-12-01', kg: 80 }], offline: true });
	bodyLog.set([{ date: '2026-12-02', kg: 79.5 }]);
	await bodyLog.sync();
	server.offline = false;
	assert.equal(bodyLog.pending(), true);
	const prep = await prepareSetup(PASS);
	await commitSetup(prep);
	assert.equal(server.body_log, null);
	const merged = await dec(vaultKey(UID), 'body_log');
	assert.deepEqual(merged.map((e) => e.date), ['2026-12-01', '2026-12-02']);
	assert.equal(bodyLog.pending(), false);
});

test('Einrichten: schon auf einem anderen Gerät eingerichtet bzw. Serverfehler ändern nichts', async () => {
	login({ created: NEW });
	const other = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	fakeServer({ e2e_on: true, crypt: other.crypt });
	const prep = await prepareSetup(PASS);
	await assert.rejects(commitSetup(prep), (e) => e.code === 'already' && /anderen Gerät/.test(setupErrorText(e)));
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0);
	assert.equal(server.crypt.kid, other.crypt.kid);
	assert.equal(pb.authStore.record.e2e_on, true, 'Stand übernommen: Seite zeigt Entsperren');
	assert.equal(vaultKey(UID), null);

	login({ created: NEW });
	fakeServer({ failUpdate: true });
	await assert.rejects(commitSetup(await prepareSetup(PASS)), (e) => e.code === 'server' && /nichts geändert/.test(setupErrorText(e)));
	assert.equal(server.e2e_on, false);
	assert.equal(vaultKey(UID), null, 'kein Schlüssel ohne Server-Stand');

	fakeServer({ offline: true });
	await assert.rejects(commitSetup(await prepareSetup(PASS)), (e) => e.code === 'offline' && setupErrorText(e) === 'Nur mit Netz.');
});

test('Entsperren: Passphrase bzw. Code, Fehlversuche mit Pause, ältere Runden neu eingepackt', async () => {
	const made = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	login({ created: NEW });
	fakeServer({ e2e_on: true, crypt: made.crypt });
	await assert.rejects(unlockVault({ passphrase: 'falsch falsch falsch' }), (e) => e.code === 'wrong_passphrase' && setupErrorText(e) === 'Passphrase stimmt nicht.');
	assert.equal(vaultKey(UID), null);
	await unlockVault({ passphrase: PASS });
	assert.equal(vaultKey(UID).kid, made.crypt.kid);
	// ältere Runden: neues `crypt` am Server, gleicher Schlüssel
	assert.ok(server.crypt.kdf.iter > v.KDF_ITER_MIN);
	assert.equal(server.crypt.kid, made.crypt.kid);

	await forgetVaultKey();
	await unlockVault({ code: made.code.toLowerCase() });
	assert.equal(vaultKey(UID).kid, made.crypt.kid, 'Code tolerant in Kleinbuchstaben');

	await forgetVaultKey();
	const t0 = Date.now();
	for (let i = 0; i < MAX_TRIES; i++) await assert.rejects(unlockVault({ code: '0'.repeat(24) }, t0), (e) => e.code === 'wrong_code');
	assert.equal(unlockPausedUntil(t0), t0 + PAUSE_MS);
	await assert.rejects(unlockVault({ passphrase: PASS }, t0 + 1000), (e) => e.code === 'pause' && /5 Minuten/.test(setupErrorText(e)));
	assert.equal(vaultKey(UID), null);
	await unlockVault({ passphrase: PASS }, t0 + PAUSE_MS + 1);
	assert.ok(vaultKey(UID));

	// nicht eingerichtet
	await forgetVaultKey();
	resetTries();
	fakeServer({ e2e_on: false });
	login({ created: NEW });
	await assert.rejects(unlockVault({ passphrase: PASS }), (e) => e.code === 'not_on');
});

test('Code als Datei: formatiert, ohne Konto-ID und E-Mail', () => {
	const code = 'abcdefghjkmnpqrstvwxyz01';
	const txt = recoveryFileText(code, new Date(2026, 11, 6));
	assert.ok(txt.includes(v.formatCode(v.normalizeCode(code))));
	assert.match(txt, /6\. 12\. 2026/);
	assert.match(txt, /verloren – auch für den Betreiber/);
	assert.doesNotMatch(txt, /@|abc123def456ghi/);
	assert.match(RECOVERY_FILE, /^trainingslog-wiederherstellung\.txt$/);
});
