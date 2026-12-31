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
	vaultStatus, vaultNote, prepareSetup, commitSetup, unlockVault, unlockPausedUntil, resetTries, MAX_TRIES, PAUSE_MS,
	setupErrorText, recoveryFileText, RECOVERY_FILE, prepareCryptChange, commitCryptChange, prepareKeyChange, commitKeyChange,
	resetVault, resetLostText, passphraseErrors, codeErrors, resetPhotoCount
} from '../../src/lib/vaultSetup.js';
import { setVaultKey, dropVaultKey, pauseVault, vaultPaused } from '../../src/lib/vaultKey.js';
import { consentPolicy, POLICY_VERSION } from '../../src/lib/consent.js';

// Neue Konten hier mit Einwilligung A (Registrierung); die Sperre ohne A (Freunde F6) prüft consent.test.js.
consentPolicy.holdWithoutA = false;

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
			if (server.offline || (server.getFails > 0 && server.getFails--)) throw Object.assign(new Error('offline'), { status: 0 });
			const out = {};
			for (const f of fields.split(',')) out[f] = server[f] ?? (f === 'e2e_on' ? false : null);
			return structuredClone(out);
		},
		async update(id, data) {
			calls.push(['update', Object.keys(data).sort().join(',')]);
			if (server.failUpdate) throw Object.assign(new Error('server'), { status: 500 });
			const on = data.e2e_on ?? server.e2e_on;
			if (on && Object.entries(data).some(([k, x]) => SECRET.has(k) && !empty(x))) throw Object.assign(new Error('vault_plain'), { status: 400 });
			// Endzustand wie der Hook: alle enc_* mit der kid von crypt (Schlüssel neu nur mit allen Feldern, F-E5)
			const after = { ...server, ...data };
			if (after.e2e_on && after.crypt && v.SECRET_FIELDS.some((f) => after[v.encField(f)] && after[v.encField(f)].kid !== after.crypt.kid)) throw Object.assign(new Error('vault_form'), { status: 400 });
			Object.assign(server, structuredClone(data));
			// Am Server gespeichert, nur die Antwort reißt ab (wie `wholeBody` in safeSend.js) bzw. der Proxy meldet 502
			if (server.cut) server.getFails = server.hideAfterCut || 0;
			if (server.cut === 'body') { server.cut = null; throw Object.assign(new Error('cut'), { status: 0, originalError: { bodyLost: true, status: 200 } }); }
			if (server.cut === 502) { server.cut = null; throw Object.assign(new Error('bad gateway'), { status: 502 }); }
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

test('Stand und Hinweis: Bestandskonto freiwillig, neues Konto „noch nicht eingerichtet“, gesperrt, entsperrt', () => {
	login({});
	assert.equal(vaultStatus(), 'off');
	assert.equal(vaultNote('off', 0), 'Freiwillig.');
	assert.equal(vaultNote('off', 1, true), 'Pausengründe sind nur auf diesem Gerät.');
	login({ created: NEW });
	assert.equal(vaultStatus(), 'needed');
	assert.equal(vaultNote('needed', 0), '');
	assert.equal(vaultNote('needed', 2), 'Angaben zu Körper und Gesundheit sind nur auf diesem Gerät.');
	login({ created: NEW, e2e_on: true, crypt: { kid: '0011223344556677' } });
	assert.equal(vaultStatus(), 'locked');
	assert.equal(vaultNote('locked'), 'Eingerichtet, auf diesem Gerät gesperrt.');
	assert.equal(vaultNote('open'), 'Auf diesem Gerät entsperrt.');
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

test('Einrichten nach Widerruf B (Review F6): lokal geänderter coach geht ohne Einschränkungen verschlüsselt hoch; Stand unbekannt → nichts', async () => {
	const SHOULDER = { area: 'schulter', side: '', kind: 'op', avoid: ['dips'], ask: [], note: '' };
	const entry = (o) => ({ given: true, text: 'a1', policy: POLICY_VERSION, source: 'settings', at: '2026-12-05T10:00:00Z', ...o });
	const send0 = pb.send;
	try {
		// Stand unbekannt (Anfrage scheitert): Einrichten bricht ab, am Server bleibt alles
		login({});
		fakeServer({ offline: true });
		coach.set({ v: 1, experience: 'gt2y', restrictions: [SHOULDER], medical_clearance: 'ja' });
		await coach.sync();
		server.offline = false;
		assert.equal(coach.pending(), true);
		pb.send = async () => { throw Object.assign(new Error('offline'), { status: 0 }); };
		await assert.rejects(commitSetup(await prepareSetup(PASS)), (e) => e.code === 'offline' || e.code === 'server');
		assert.equal(calls.filter((c) => c[0] === 'update').length, 0, 'nichts geändert');
		assert.equal(server.e2e_on, false);
		assert.equal(coach.pending(), true, 'bleibt „dirty“');
		// anderes Gerät hat B widerrufen: verschlüsselt ohne Einschränkungen und Klärung
		pb.send = async () => ({ policy: POLICY_VERSION, a: entry(), b: entry({ text: 'b1', given: false }) });
		await commitSetup(await prepareSetup(PASS));
		const enc = await dec(vaultKey(UID), 'coach');
		assert.deepEqual(enc, { v: 1, experience: 'gt2y', restrictions: [] });
		assert.equal(coach.pending(), false);
		assert.deepEqual(coach.get().restrictions, [], 'lokal ebenso ohne');
	} finally {
		pb.send = send0;
	}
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
	await assert.rejects(commitSetup(await prepareSetup(PASS)), (e) => e.code === 'offline' && setupErrorText(e) === 'Speichern geht nur mit Netz.');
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
	assert.match(txt, /6\.12\.2026/);
	assert.match(txt, /verloren – auch für den Betreiber/);
	assert.doesNotMatch(txt, /@|abc123def456ghi/);
	assert.match(RECOVERY_FILE, /^valo-wiederherstellung\.txt$/);
});

// ——— F-E5 (Konzept 7.7): Passphrase ändern, neuer Code, Schlüssel neu, Zurücksetzen ———

const PASS2 = 'neue lange passphrase zwei';
/** Konto mit eingerichteter Verschlüsselung (schnelle Runden) und den gegebenen Feldern verschlüsselt am Server. */
async function vaultAccount(values = {}, record = {}) {
	const made = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	const init = { e2e_on: true, crypt: made.crypt };
	for (const [f, x] of Object.entries(values)) init[v.encField(f)] = await v.encryptField(made.key, made.crypt.kid, UID, f, x);
	login({ created: NEW, email: 'test@example.at', e2e_on: true, crypt: made.crypt, ...record });
	fakeServer(init);
	return made;
}
const unlockWith = async (crypt, passphrase) => v.unlockWithPassphrase(crypt, UID, passphrase).then(() => true, () => false);

test('Passphrase ändern: nur `crypt` (neues wp), kid und Daten bleiben, alte Passphrase gilt nicht mehr, Code bleibt', async () => {
	const made = await vaultAccount({ coach: { v: 1, experience: 'gt2y' } });
	const blob = server.enc_coach;
	await assert.rejects(prepareCryptChange({ current: { passphrase: PASS }, passphrase: 'zu kurz' }), (e) => e.code === 'weak');
	await assert.rejects(prepareCryptChange({ current: { passphrase: 'falsche passphrase x' }, passphrase: PASS2 }), (e) => e.code === 'wrong_passphrase');
	const prep = await prepareCryptChange({ current: { passphrase: PASS }, passphrase: PASS2 });
	assert.equal(prep.code, '', 'ohne neuen Code');
	assert.equal(server.crypt.kid, made.crypt.kid, 'vorbereiten ändert nichts am Server');
	await commitCryptChange(prep);
	const ups = calls.filter((c) => c[0] === 'update');
	assert.deepEqual(ups.map((c) => c[1]), ['crypt'], 'nur crypt');
	assert.equal(server.crypt.kid, made.crypt.kid);
	assert.deepEqual(server.crypt.wr, made.crypt.wr, 'Code unverändert');
	assert.notDeepEqual(server.crypt.wp, made.crypt.wp);
	assert.deepEqual(server.enc_coach, blob, 'Daten unverändert');
	assert.equal(await unlockWith(server.crypt, PASS), false, 'alte Passphrase gilt nicht mehr');
	assert.equal(await unlockWith(server.crypt, PASS2), true);
	assert.equal((await v.unlockWithCode(server.crypt, UID, made.code)).key.type, 'secret', 'Code gilt weiter');
	assert.equal(pb.authStore.record.crypt.changed, server.crypt.changed, 'Stand übernommen');

	// Ein anderes Gerät hat inzwischen geändert: nichts speichern
	const stale = await prepareCryptChange({ current: { passphrase: PASS2 }, passphrase: PASS });
	server.crypt = { ...server.crypt, changed: '2099-01-01T00:00:00.000Z' };
	calls = [];
	await assert.rejects(commitCryptChange(stale), (e) => e.code === 'changed' && /anderen Gerät geändert/.test(setupErrorText(e)));
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0);
});

test('Neuer Code bzw. Passphrase mit dem Code: wr neu (alter Code ungültig); mit dem Code auch eine neue Passphrase', async () => {
	const made = await vaultAccount();
	const prep = await prepareCryptChange({ current: { passphrase: PASS }, newCode: true });
	assert.match(prep.code, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){5}$/);
	await commitCryptChange(prep);
	await assert.rejects(v.unlockWithCode(server.crypt, UID, made.code), (e) => e.code === 'wrong_code', 'alter Code gilt nicht mehr');
	assert.ok(await v.unlockWithCode(server.crypt, UID, prep.code));
	assert.equal(await unlockWith(server.crypt, PASS), true, 'Passphrase bleibt');

	// Passphrase vergessen, Code da (7.7 a): neue Passphrase und neuer Code in einem Schritt
	const viaCode = await prepareCryptChange({ current: { code: prep.code.toLowerCase() }, passphrase: PASS2, newCode: true });
	await commitCryptChange(viaCode);
	assert.equal(await unlockWith(server.crypt, PASS2), true);
	await assert.rejects(v.unlockWithCode(server.crypt, UID, prep.code), (e) => e.code === 'wrong_code');
	assert.ok(await v.unlockWithCode(server.crypt, UID, viaCode.code));
	assert.equal(server.crypt.kid, made.crypt.kid);
});

test('Entsperren mit dem Code: Schlüssel abgelegt, `recover` erlaubt neue Passphrase und neuen Code ohne zweite Eingabe', async () => {
	const made = await vaultAccount({ profile: { sex: 'f', birth_year: 1990 } });
	const res = await unlockVault({ code: made.code });
	assert.equal(vaultKey(UID).kid, made.crypt.kid);
	assert.equal(vaultKey(UID).key.extractable, false, 'abgelegt nicht extrahierbar');
	assert.ok(res.recover?.dek.extractable, 'nur im Speicher der Seite extrahierbar');
	const prep = await prepareCryptChange({ current: res.recover, passphrase: PASS2, newCode: true });
	await commitCryptChange(prep);
	assert.equal(await unlockWith(server.crypt, PASS2), true);
	assert.ok(await v.unlockWithCode(server.crypt, UID, prep.code));
	// mit der Passphrase kein `recover`
	await forgetVaultKey();
	assert.equal((await unlockVault({ passphrase: PASS2 })).recover, undefined);
});

test('Schlüssel neu erzeugen: neue kid, alle enc_* neu (mit lokalem Stand), Fotos vorher mit `next`, danach übernommen', async () => {
	const made = await vaultAccount({ coach: { v: 1, experience: 'gt2y' }, body_log: [{ date: '2026-12-01', kg: 80 }] });
	// gesperrt: kein neuer Schlüssel
	await assert.rejects(prepareKeyChange(PASS2), (e) => e.code === 'locked' && setupErrorText(e) === 'Erst auf diesem Gerät entsperren.');
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	await bodyLog.sync();
	server.offline = true;
	bodyLog.set([...bodyLog.get(), { date: '2026-12-02', kg: 79.5 }]); // offline geändert: zählt mit
	await bodyLog.sync();
	server.offline = false;
	const prep = await prepareKeyChange(PASS2);
	assert.notEqual(prep.crypt.kid, made.crypt.kid);
	const order = [];
	const photos = {
		prepare: async (a) => { order.push(['prepare', server.crypt.kid, a.kid, a.nextKid]); return 3; },
		// nach dem Update (A7): Fotos, die ein anderes Gerät inzwischen mit der alten `kid` hochgeladen hat, direkt umpacken
		rewrap: async (a) => { order.push(['rewrap', server.crypt.kid, a.kid, a.nextKid]); return 1; },
		finish: async (kid) => { order.push(['finish', server.crypt.kid, kid]); return 3; }
	};
	calls = [];
	const res = await commitKeyChange(prep, { photos });
	assert.deepEqual(order, [['prepare', made.crypt.kid, made.crypt.kid, prep.crypt.kid], ['rewrap', prep.crypt.kid, made.crypt.kid, prep.crypt.kid], ['finish', prep.crypt.kid, prep.crypt.kid]], 'Fotos vor dem Update vorbereitet, nach dem Update umgepackt (A7), danach übernommen');
	assert.equal(res.photos, 4);
	const ups = calls.filter((c) => c[0] === 'update');
	assert.equal(ups.length, 1, 'ein Update');
	assert.ok(['crypt', ...v.SECRET_FIELDS.map(v.encField)].every((f) => ups[0][1].split(',').includes(f)));
	assert.equal(server.crypt.kid, prep.crypt.kid);
	assert.equal(server.crypt.created, made.crypt.created, '„Seit“ bleibt');
	assert.equal(vaultKey(UID).kid, prep.crypt.kid, 'Gerät bleibt entsperrt');
	assert.deepEqual((await dec(vaultKey(UID), 'body_log')).map((e) => e.date), ['2026-12-01', '2026-12-02']);
	assert.equal((await dec(vaultKey(UID), 'coach')).experience, 'gt2y');
	assert.equal(bodyLog.pending(), false);
	assert.equal(await unlockWith(server.crypt, PASS), false);
	assert.ok(await v.unlockWithCode(server.crypt, UID, prep.code));

	// Fotos scheitern: Konto unverändert
	const again = await prepareKeyChange(PASS);
	const kid = server.crypt.kid;
	calls = [];
	await assert.rejects(commitKeyChange(again, { photos: { prepare: async () => { throw Object.assign(new Error('x'), { status: 500 }); }, finish: async () => 0 } }), (e) => e.code === 'server');
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0);
	assert.equal(server.crypt.kid, kid);
	assert.equal(vaultKey(UID).kid, kid);

	// ein anderes Gerät hat den Schlüssel schon neu erzeugt: nichts speichern, dieses Gerät ist gesperrt
	const other = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	server.crypt = other.crypt;
	await assert.rejects(commitKeyChange(again, { photos }), (e) => e.code === 'changed');
	assert.equal(server.crypt.kid, other.crypt.kid);
	assert.equal(vaultKey(UID), null);
	assert.equal(vaultStatus(), 'locked');
});

// Korrektur A7: Ein anderes Gerät schreibt während des Schlüsselwechsels (hier: zwischen Lesen und Update) ein `enc_*`.
// Der Wechsel liest unmittelbar vor dem Update neu und führt dessen Stand mit zusammen; nichts geht verloren.
test('Schlüssel neu erzeugen: Änderung eines anderen Geräts mitten im Wechsel bleibt erhalten', async () => {
	const made = await vaultAccount({ body_log: [{ date: '2026-12-01', kg: 80 }] });
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	await bodyLog.sync();
	const prep = await prepareKeyChange(PASS2);
	let first = true;
	const photos = {
		prepare: async () => {
			if (first) server[v.encField('body_log')] = await v.encryptField(made.key, made.crypt.kid, UID, 'body_log', [{ date: '2026-12-01', kg: 80 }, { date: '2026-12-03', kg: 79 }]);
			first = false;
			return 0;
		},
		finish: async () => 0,
		...quiet
	};
	await commitKeyChange(prep, { photos });
	assert.equal(server.crypt.kid, prep.crypt.kid);
	assert.deepEqual((await dec(vaultKey(UID), 'body_log')).map((e) => e.date), ['2026-12-01', '2026-12-03'], 'Eintrag des anderen Geräts bleibt');
	// Wechselt ein anderes Gerät in dieser Zeit selbst den Schlüssel: nichts schreiben, 'changed'
	const next = await prepareKeyChange(PASS);
	const other = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	calls = [];
	await assert.rejects(commitKeyChange(next, { photos: { prepare: async () => { server.crypt = other.crypt; return 0; }, finish: async () => 0, ...quiet } }), (e) => e.code === 'changed');
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0);
	assert.equal(server.crypt.kid, other.crypt.kid);
});

test('Zurücksetzen: Passwort prüfen, erst Fotos, dann ein Update ohne Schlüssel und Blobs; lokal leer, kein Klartext', async () => {
	const made = await vaultAccount({ coach: { v: 1, experience: 'gt2y' } });
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	await coach.sync();
	assert.equal(coach.get().experience, 'gt2y');
	let deleted = 0;
	const photos = async () => { deleted++; return { deleted: 2, failed: 0 }; };
	const wrong = async () => { throw Object.assign(new Error('Failed to authenticate.'), { status: 400 }); };
	await assert.rejects(resetVault('falsch', { verify: wrong, photos }), (e) => e.code === 'password' && setupErrorText(e) === 'Das Passwort stimmt nicht.');
	await assert.rejects(resetVault('x', { verify: async () => { throw Object.assign(new Error('x'), { status: 429 }); }, photos }), (e) => e.code === 'limit');
	assert.equal(deleted, 0, 'ohne richtiges Passwort nichts gelöscht');
	calls = [];
	await assert.rejects(resetVault('richtig', { verify: async () => true, photos: async () => ({ deleted: 1, failed: 1 }) }), (e) => e.code === 'photos' && /übrigen verschlüsselten Angaben sind noch da/.test(setupErrorText(e)));
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0, 'Fotos nicht alle gelöscht: Konto bleibt');
	assert.equal(server.e2e_on, true);

	// KRYPT-01: Fotos schon gelöscht, das Update scheitert → nicht „Es wurde nichts geändert“
	server.failUpdate = true;
	await assert.rejects(resetVault('richtig', { verify: async () => true, photos }), (e) => e.code === 'photos_gone' && /Fortschrittsfotos sind gelöscht/.test(setupErrorText(e)) && !/nichts geändert/.test(setupErrorText(e)));
	server.failUpdate = false;
	calls = [];
	deleted = 0;

	let seen = null;
	const res = await resetVault('richtig', { verify: async (email, pw) => { seen = [email, pw]; return true; }, photos });
	assert.deepEqual(seen, ['test@example.at', 'richtig']);
	assert.equal(res.photos, 2);
	const ups = calls.filter((c) => c[0] === 'update');
	assert.equal(ups.length, 1);
	assert.equal(server.e2e_on, false);
	assert.equal(server.crypt, null);
	for (const f of v.SECRET_FIELDS) {
		assert.equal(server[v.encField(f)], null);
		assert.equal(server[f] ?? null, null, `kein Klartext in ${f}`);
	}
	assert.equal(vaultKey(UID), null, 'Schlüssel vergessen');
	assert.equal(pb.authStore.record.e2e_on, false);
	assert.equal(coach.get().experience, undefined, 'lokal ohne die Angaben');
	assert.equal(coach.locked(), false);
	assert.equal(vaultStatus(), 'needed', 'neues Konto: danach neu einrichten');
	await coach.sync();
	assert.equal(calls.filter((c) => c[0] === 'update').length, 1, 'danach kein Klartext-Upload');

	// Bestandskonto: danach „Aus“
	await vaultAccount({}, { created: LEGACY });
	await resetVault('richtig', { verify: async () => true, photos });
	assert.equal(vaultStatus(), 'off');
	// nicht (mehr) eingerichtet
	await assert.rejects(resetVault('richtig', { verify: async () => true, photos }), (e) => e.code === 'not_on');
});

// ——— Review F-E5: Antwort kommt nicht an, gleichzeitige Abgleiche, wartende Fotos ———

const quiet = { idle: async () => {} };

test('Antwort reißt ab: Passphrase ändern gilt als gespeichert; ohne Stand „unklar“, der zweite Tipp erkennt es', async () => {
	await vaultAccount();
	// Abriss nach 2xx: der Stand am Server entscheidet, kein „nichts geändert“
	const prep = await prepareCryptChange({ current: { passphrase: PASS }, passphrase: PASS2 });
	server.cut = 'body';
	await commitCryptChange(prep);
	assert.equal(await unlockWith(server.crypt, PASS2), true);
	assert.equal(pb.authStore.record.crypt.wp.ct, server.crypt.wp.ct, 'Stand übernommen');

	// 502 vom Proxy nach dem Speichern und der Stand ist gerade nicht abrufbar: unklar statt „nichts geändert“
	const again = await prepareCryptChange({ current: { passphrase: PASS2 }, passphrase: PASS });
	server.cut = 502;
	server.hideAfterCut = 1;
	await assert.rejects(commitCryptChange(again), (e) => e.code === 'unsure' && /unklar/.test(setupErrorText(e)) && !/nichts/.test(setupErrorText(e)));
	assert.equal(await unlockWith(server.crypt, PASS), true, 'am Server gespeichert');
	calls = [];
	await commitCryptChange(again); // zweiter Tipp mit demselben Stand: kein „anderes Gerät“
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0, 'nicht noch einmal geschrieben');
	assert.equal(pb.authStore.record.crypt.wp.ct, server.crypt.wp.ct);

	// Ausdrücklich abgewiesen (4xx) und nicht gespeichert: weiter „nichts geändert“
	const third = await prepareCryptChange({ current: { passphrase: PASS }, passphrase: PASS2 });
	server.failUpdate = true;
	await assert.rejects(commitCryptChange(third), (e) => e.code === 'server' && /nichts geändert/.test(setupErrorText(e)));
	server.failUpdate = false;
	assert.equal(await unlockWith(server.crypt, PASS), true);
});

test('Antwort reißt ab: Schlüssel neu erzeugen gilt als gespeichert; zweiter Tipp entsperrt mit dem neuen Schlüssel', async () => {
	const made = await vaultAccount({ coach: { v: 1, experience: 'gt2y' } });
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	const photos = { prepare: async () => 2, rewrap: async () => 0, finish: async () => 2, ...quiet };
	const prep = await prepareKeyChange(PASS2);
	server.cut = 'body';
	const res = await commitKeyChange(prep, { photos });
	assert.equal(res.photos, 2);
	assert.equal(server.crypt.kid, prep.crypt.kid);
	assert.equal(vaultKey(UID).kid, prep.crypt.kid, 'neuer Schlüssel abgelegt');

	// Stand nicht abrufbar: unklar; inzwischen verwirft ein Abgleich den alten Schlüssel – der zweite Tipp entsperrt trotzdem
	const next = await prepareKeyChange(PASS);
	server.cut = 502;
	server.hideAfterCut = 1;
	await assert.rejects(commitKeyChange(next, { photos }), (e) => e.code === 'unsure');
	assert.equal(server.crypt.kid, next.crypt.kid, 'am Server gespeichert');
	await coach.sync(); // sieht die neue kid mit dem alten Schlüssel
	assert.equal(vaultKey(UID), null, 'Gerät vorübergehend gesperrt');
	calls = [];
	const res2 = await commitKeyChange(next, { photos });
	assert.equal(calls.filter((c) => c[0] === 'update').length, 0, 'nicht noch einmal geschrieben');
	assert.equal(res2.photos, 2, 'Fotos übernommen (`next` → `kid`)');
	assert.equal(vaultKey(UID).kid, next.crypt.kid);
	await coach.sync();
	assert.equal((await dec(vaultKey(UID), 'coach')).experience, 'gt2y');
});

test('Antwort reißt ab: Zurücksetzen räumt das Gerät trotzdem auf; zweiter Versuch nach „unklar“ ebenso', async () => {
	const made = await vaultAccount({ coach: { v: 1, experience: 'gt2y' } }, { created: LEGACY });
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	await coach.sync();
	let cleared = 0;
	const opts = { verify: async () => true, photos: async () => ({ deleted: 1, failed: 0 }), idle: async () => {}, queue: async () => ++cleared };
	server.cut = 'body';
	assert.deepEqual(await resetVault('richtig', opts), { photos: 1 });
	assert.equal(server.e2e_on, false);
	assert.equal(vaultKey(UID), null);
	assert.equal(coach.get().experience, undefined, 'lokal ohne die Angaben');
	assert.equal(cleared, 1, 'wartende Fotos weg');
	calls = [];
	await coach.sync();
	assert.ok(!calls.some((c) => c[0] === 'update' && c[1].includes('coach')), 'kein Klartext-Upload (Bestandskonto)');

	const again = await vaultAccount({ coach: { v: 1, experience: 'gt2y' } }, { created: LEGACY });
	await setVaultKey(UID, { kid: again.crypt.kid, key: again.key });
	await coach.sync();
	server.cut = 502;
	server.hideAfterCut = 1; // Prüfung nach dem Update scheitert
	await assert.rejects(resetVault('richtig', opts), (e) => e.code === 'unsure');
	assert.equal(server.e2e_on, false, 'am Server zurückgesetzt');
	assert.equal(vaultKey(UID)?.kid, again.crypt.kid, 'noch nicht aufgeräumt');
	await resetVault('richtig', opts); // zweiter Versuch: nicht „nicht eingerichtet“, sondern aufräumen
	assert.equal(vaultKey(UID), null);
	assert.equal(coach.get().experience, undefined);
	assert.equal(cleared, 2);
	assert.equal(pb.authStore.record.e2e_on, false);
	// danach wirklich nicht eingerichtet
	await assert.rejects(resetVault('richtig', opts), (e) => e.code === 'not_on');
});

test('Zurücksetzen hält Abgleiche und Foto-Uploads an, wartet laufende ab und zählt wartende Fotos mit', async () => {
	const made = await vaultAccount();
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	const order = [];
	await resetVault('richtig', {
		verify: async () => true,
		idle: async () => { order.push(['idle', vaultPaused()]); },
		photos: async () => { order.push(['photos', vaultPaused()]); return { deleted: 0, failed: 0 }; },
		queue: async () => { order.push(['queue', vaultPaused()]); return 3; }
	});
	assert.deepEqual(order, [['idle', true], ['photos', true], ['queue', true]]);
	assert.equal(vaultPaused(), false, 'danach freigegeben');
	assert.equal(await resetPhotoCount({ count: async () => 4, pending: async () => 2 }), 6);
	assert.equal(await resetPhotoCount({ count: async () => { throw new Error('offline'); }, pending: async () => 2 }), null, 'unbekannt: Fotos allgemein');
});

test('Schlüssel neu erzeugen hält Abgleiche an; ein Abgleich mit der alten Kennung löscht den neuen Schlüssel nicht', async () => {
	const made = await vaultAccount({ coach: { v: 1, experience: 'lt6m' } });
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	const prep = await prepareKeyChange(PASS2);
	let during = null;
	const photos = {
		idle: async () => {},
		prepare: async () => {
			// Ein Abgleich startet mitten im Wechsel: er wartet, statt mit dem alten Schlüssel zu lesen
			during = coach.sync();
			await new Promise((r) => setTimeout(r, 5));
			assert.equal(calls.filter((c) => c[0] === 'get' && c[1] === 'e2e_on,crypt,enc_coach').length, 0, 'wartet');
			return 0;
		},
		finish: async () => 0
	};
	calls = [];
	await commitKeyChange(prep, { photos });
	await during;
	assert.equal(vaultKey(UID).kid, prep.crypt.kid, 'Gerät bleibt entsperrt');
	assert.equal(vaultPaused(), false);

	// Veraltete Kennung: nur löschen, wenn es noch der Schlüssel dieses Geräts ist – auch während er abgelegt wird
	await dropVaultKey(UID, made.crypt.kid);
	assert.equal(vaultKey(UID).kid, prep.crypt.kid);
	const other = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	const setting = setVaultKey(UID, { kid: other.crypt.kid, key: other.key });
	await dropVaultKey(UID, prep.crypt.kid);
	await setting;
	assert.equal(vaultKey(UID).kid, other.crypt.kid, 'neuer Schlüssel bleibt');
	await dropVaultKey(UID, other.crypt.kid);
	assert.equal(vaultKey(UID), null, 'passende Kennung: gelöscht');

	// Freigeben mehrfach aufrufbar, verschachtelt erst beim letzten
	const a = pauseVault();
	const b = pauseVault();
	a(); a();
	assert.equal(vaultPaused(), true);
	b();
	assert.equal(vaultPaused(), false);
});

test('Texte und Prüfungen der Abläufe: was Zurücksetzen löscht, Passphrase- und Code-Fehler', () => {
	assert.equal(resetLostText(0), 'Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten mit eigenen Messwerten, Notizen zu Übungen, Tipp-Einstellungen und Pausengründe');
	assert.equal(resetLostText(1), 'Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten mit eigenen Messwerten, Notizen zu Übungen, Tipp-Einstellungen, Pausengründe und ein Fortschrittsfoto');
	assert.match(resetLostText(12), /Pausengründe und 12 Fortschrittsfotos$/);
	assert.match(resetLostText(null), /und alle verschlüsselten Fortschrittsfotos$/);
	assert.deepEqual(passphraseErrors('kurz', 'kurz'), { first: 'Mindestens 12 Zeichen.', second: '' });
	assert.deepEqual(passphraseErrors(PASS, `${PASS}x`), { first: '', second: 'Die beiden Eingaben sind nicht gleich.' });
	assert.deepEqual(passphraseErrors(PASS, PASS), { first: '', second: '' });
	const code = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01';
	assert.deepEqual(codeErrors({ code, block: 1, noted: false, typed: '' }), { noted: 'Bitte bestätigen, dass du den Code notiert hast.', block: 'Bitte Block 2 vom notierten Code abtippen.' });
	assert.equal(codeErrors({ code, block: 1, noted: true, typed: '0000' }).block, 'Block 2 stimmt nicht – bitte vom notierten Code abtippen.');
	assert.deepEqual(codeErrors({ code, block: 1, noted: true, typed: 'efgh' }), { noted: '', block: '' });
});

test('Einrichten: abgerissene Antwort nach dem Speichern gilt als gespeichert, ein zweiter Versuch meldet kein „anderes Gerät“ (A15)', async () => {
	login({ created: NEW });
	fakeServer({ cut: 'body' });
	coach.set({ v: 1, experience: 'lt6m', restrictions: [] });
	const prep = await prepareSetup(PASS);
	const res = await commitSetup(prep);
	assert.equal(typeof res.persistent, 'boolean');
	assert.equal(server.e2e_on, true);
	assert.equal(vaultKey(UID)?.kid, prep.crypt.kid, 'Schlüssel abgelegt');
	assert.equal((await dec(vaultKey(UID), 'coach')).experience, 'lt6m');

	// Stand nicht abrufbar: „unklar“; der nächste Tipp mit demselben Ablauf erkennt den eigenen Stand
	await forgetVaultKey();
	login({ created: NEW });
	fakeServer({ cut: 'body', hideAfterCut: 1 });
	const prep2 = await prepareSetup(PASS);
	await assert.rejects(commitSetup(prep2), (e) => e.code === 'unsure');
	assert.equal(vaultKey(UID), null);
	const again = await commitSetup(prep2);
	assert.equal(typeof again.persistent, 'boolean');
	assert.equal(vaultKey(UID)?.kid, prep2.crypt.kid);
	assert.equal(calls.filter((c) => c[0] === 'update').length, 1, 'kein zweites Update');
});

test('Schlüssel neu erzeugen: scheitert das Umpacken der Fotos, bleibt der alte Schlüssel bis zum Nachholen (KRYPT-09)', async () => {
	const { oldVaultKeys, keepOldVaultKey, dropOldVaultKey } = await import('../../src/lib/vaultKey.js');
	const { retryPhotoRewrap } = await import('../../src/lib/vaultSetup.js');
	const made = await vaultAccount({ coach: { v: 1, experience: 'gt2y' } });
	await setVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	const prep = await prepareKeyChange(PASS2);
	const photos = { prepare: async () => 0, rewrap: async () => { throw new Error('kein Netz'); }, finish: async () => 0, ...quiet };
	await commitKeyChange(prep, { photos });
	assert.equal(vaultKey(UID).kid, prep.crypt.kid);
	assert.equal((await oldVaultKeys(UID))[0]?.kid, made.crypt.kid, 'alter Schlüssel liegt noch');
	// Nachholen scheitert noch einmal: bleibt liegen
	assert.equal(await retryPhotoRewrap(UID, { photos }), 0);
	assert.equal((await oldVaultKeys(UID))[0]?.kid, made.crypt.kid);
	const seen = [];
	assert.equal(await retryPhotoRewrap(UID, { photos: { rewrap: async (a) => { seen.push([a.kid, a.nextKid]); return 2; } } }), 2);
	assert.deepEqual(seen, [[made.crypt.kid, prep.crypt.kid]]);
	assert.equal((await oldVaultKeys(UID)).length, 0, 'nach dem Umpacken gelöscht');
	assert.equal(await retryPhotoRewrap(UID, { photos }), 0, 'nichts mehr nachzuholen');
	// zweimal gescheitert: beide alten Schlüssel bleiben, jeder wird für sich nachgeholt
	const kid2 = `${made.crypt.kid.slice(0, -1)}${made.crypt.kid.endsWith('a') ? 'b' : 'a'}`;
	await keepOldVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	await keepOldVaultKey(UID, { kid: kid2, key: made.key });
	await keepOldVaultKey(UID, { kid: kid2, key: made.key });
	assert.deepEqual((await oldVaultKeys(UID)).map((k) => k.kid), [made.crypt.kid, kid2]);
	assert.equal(await retryPhotoRewrap(UID, { photos: { rewrap: async (a) => { if (a.kid === kid2) throw new Error('kein Netz'); return 1; } } }), 1);
	assert.deepEqual((await oldVaultKeys(UID)).map((k) => k.kid), [kid2]);
	// zurückgesetzt (`clearLocal`): ohne Kennung alle Plätze
	await keepOldVaultKey(UID, { kid: made.crypt.kid, key: made.key });
	await dropOldVaultKey(UID);
	assert.equal((await oldVaultKeys(UID)).length, 0);
});
