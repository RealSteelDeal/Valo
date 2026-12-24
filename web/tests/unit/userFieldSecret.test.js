import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import * as v from '../../src/lib/vault.js';
import { userField, syncUserFields, pendingUserFields, secretUserFields, vaultState, vaultPolicy, LockedError } from '../../src/lib/userField.js';
import { setVaultKey, vaultKey, loadVaultKey, forgetVaultKey } from '../../src/lib/vaultKey.js';
import { claimDevice, clearAccountData, vaultCleared } from '../../src/lib/account.js';
import { coach } from '../../src/lib/coach.js';
import { bodyLog, validLog, mergeLog, profileFromLog } from '../../src/lib/body.js';
import { tipsState, validTips, mergeTips, markShown, pickTips } from '../../src/lib/tips.js';
import { profileField, saveProfile } from '../../src/lib/profile.js';
import '../../src/lib/exNotes.js';
import { breakNotes } from '../../src/lib/breakNotes.js';
import { bodyMore, syncGoalStart, markSeen, addDef, saveMoreEntry, deleteDay } from '../../src/lib/bodyMore.js';
import { consentPolicy } from '../../src/lib/consent.js';

// Neue Konten hier mit Einwilligung A (Registrierung); die Sperre ohne A (Freunde F6) prüft consent.test.js.
consentPolicy.holdWithoutA = false;

// Ende-zu-Ende-Verschlüsselung Stufe 1, Schnitt F-E3 (Konzept freunde-e2e.md 7.1, 7.4, 7.10): userField mit `secret`
// gegen einen Fake-Server, der sich wie PocketBase mit dem Hook aus backend/vault verhält (Klartext bei e2e_on → 400).
const UID = 'abc123def456ghi';
const OTHER = 'zzz999yyy888xxx';
const PASS = 'vier zufällige wörter hier';
const LEGACY = '2026-11-01 08:00:00.000Z';
const NEW = '2026-12-05 08:00:00.000Z';
// Weniger Runden als KDF_ITER (noch gültig am Datensatz), damit die Tests schnell bleiben.
const vault = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
const KEY = { kid: vault.crypt.kid, key: vault.key };

let server;
let calls;
const SECRET = new Set([...v.SECRET_FIELDS, 'x_note', 'x_log']);
const empty = (x) => x == null || x === '' || (typeof x === 'object' && Object.keys(x).length === 0);

function fakeServer(init = {}) {
	server = { id: UID, e2e_on: false, crypt: null, ...init };
	calls = [];
	pb.collection = () => ({
		async getOne(id, { fields } = {}) {
			calls.push(['get', fields]);
			if (server.gate) await server.gate;
			if (server.offline) throw Object.assign(new Error('offline'), { status: 0 });
			const out = {};
			for (const f of fields.split(',')) out[f] = server[f] ?? (f === 'e2e_on' ? false : null);
			return structuredClone(out);
		},
		async update(id, data) {
			calls.push(['update', Object.keys(data).sort().join(',')]);
			if (server.offline) throw Object.assign(new Error('offline'), { status: 0 });
			// Hook (backend/vault): bei e2e_on kein Klartext in den geheimen Feldern
			if (server.e2e_on && Object.entries(data).some(([k, x]) => SECRET.has(k) && !empty(x))) throw Object.assign(new Error('vault_plain'), { status: 400 });
			Object.assign(server, structuredClone(data));
			return structuredClone(server);
		}
	});
}

function login(record) {
	pb.authStore.save('t', { id: UID, collectionId: '_pb_users_auth_', collectionName: 'users', created: LEGACY, ...record });
}
Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.record, configurable: true });

const enc = (field, value, key = KEY) => v.encryptField(key.key, key.kid, UID, field, value);
const dec = (field, blob = server[v.encField(field)]) => v.decryptField(KEY.key, KEY.kid, UID, field, blob);
const updates = () => calls.filter((c) => c[0] === 'update');

const note = userField('x_note', {}, (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), { secret: true });
const log = userField('x_log', [], validLog, { merge: mergeLog, secret: true });
const plain = userField('x_plain', {}, (x) => x ?? {});
// Vorgabe des Moduls vor dem ersten beforeEach (die Tests unten schalten sie je nach Fall)
const REQUIRE_DEFAULT = vaultPolicy.requireNewAccounts;

beforeEach(async () => {
	localStorage.clear();
	vaultPolicy.requireNewAccounts = false;
	await forgetVaultKey();
	pb.authStore.clear();
});

test('F-E4: neue Konten speichern geheime Felder nur verschlüsselt (Vorgabe an, wie guardNewAccounts im Hook)', () => {
	assert.equal(REQUIRE_DEFAULT, true);
});

test('geheime Felder = SECRET_FIELDS aus vault.js (außer den Testfeldern dieser Datei)', () => {
	const names = secretUserFields().filter((f) => !f.startsWith('x_'));
	assert.deepEqual([...names].sort(), [...v.SECRET_FIELDS].sort());
	assert.equal(coach.secret, true);
	assert.equal(plain.secret, false);
});

test('ohne Verschlüsselung am Konto wie bisher: Klartext hoch, kein zusätzlicher Abruf, nicht gesperrt', async () => {
	login({});
	fakeServer();
	assert.equal(vaultState(), 'off');
	assert.equal(note.locked(), false);
	note.set({ bp: 'Sitz 4' });
	await note.sync();
	assert.deepEqual(calls, [['update', 'x_note']]);
	assert.deepEqual(server.x_note, { bp: 'Sitz 4' });
	assert.equal(server.enc_x_note, undefined);
	// mit merge: erst Klartext holen (geheimes Feld: mit e2e_on/crypt, siehe „veralteter Datensatz“), dann zusammenführen
	server.x_log = [{ date: '2026-12-01', kg: 80 }];
	calls = [];
	log.set([{ date: '2026-12-02', kg: 79.5 }]);
	await log.sync();
	assert.deepEqual(calls, [['get', 'e2e_on,crypt,x_log'], ['update', 'x_log']]);
	assert.deepEqual(server.x_log.map((e) => e.date), ['2026-12-01', '2026-12-02']);
	// Kontrolle: ein Feld ohne secret bleibt ohnehin unverändert
	plain.set({ a: 1 });
	await plain.sync();
	assert.deepEqual(server.x_plain, { a: 1 });
});

test('verschlüsselt und nicht entsperrt, ohne lokalen Stand: gesperrt ≠ leer, set wirft, Abgleich lädt nichts', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_note: await enc('x_note', { bp: 'Sitz 4' }) });
	assert.equal(vaultState(), 'locked');
	assert.equal(note.locked(), true);
	assert.deepEqual(note.state(), { value: {}, locked: true });
	assert.throws(() => note.set({ bp: 'neu' }), (e) => e instanceof LockedError && e.code === 'locked' && e.field === 'x_note');
	assert.equal(localStorage.getItem('tl-x_note'), null, 'nichts lokal geschrieben');
	await note.sync();
	assert.deepEqual(updates(), []);
	assert.equal(note.locked(), true);
	assert.equal(note.pending(), false);
	// Klartext am Datensatz (alter Stand) wird bei e2e_on nie als Wert genommen
	login({ e2e_on: true, crypt: vault.crypt, x_note: { alt: 1 } });
	assert.deepEqual(note.get(), {});
});

test('entsperren: Abgleich entschlüsselt herunter, Änderung geht nur verschlüsselt hoch', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_note: await enc('x_note', { bp: 'Sitz 4' }) });
	const seen = [];
	const off = note.on((value, st) => seen.push([value, st]));
	await setVaultKey(UID, KEY); // meldet sich bei userField: alle Felder gleichen ab
	await syncUserFields();
	off();
	assert.equal(vaultState(), 'open');
	assert.deepEqual(note.get(), { bp: 'Sitz 4' });
	assert.equal(note.locked(), false);
	assert.deepEqual(seen.at(-1), [{ bp: 'Sitz 4' }, { locked: false }]);
	calls = [];
	note.set({ bp: 'Sitz 5', lz: 'Polster 2' });
	await note.sync();
	assert.deepEqual(updates(), [['update', 'enc_x_note']], 'nur das verschlüsselte Feld');
	assert.equal(server.x_note, undefined);
	assert.deepEqual(await dec('x_note'), { bp: 'Sitz 5', lz: 'Polster 2' });
	assert.equal(note.pending(), false);
	// neuer IV je Schreiben
	const first = server.enc_x_note.iv;
	note.set({ bp: 'Sitz 6' });
	await note.sync();
	assert.notEqual(server.enc_x_note.iv, first);
});

test('gesperrt mit lokalem Stand: ändern geht, bleibt „dirty“ bis zum Entsperren; Abmelden zählt es', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_note: await enc('x_note', { bp: 'alt' }) });
	localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'alt' }, dirty: false }));
	assert.equal(note.locked(), false);
	note.set({ bp: 'neu' });
	await note.sync();
	assert.deepEqual(updates(), []);
	assert.equal(note.pending(), true);
	assert.ok(pendingUserFields() >= 1);
	// offline mit Schlüssel: ebenso nichts verloren
	server.offline = true;
	await setVaultKey(UID, KEY);
	await syncUserFields();
	assert.equal(note.pending(), true);
	server.offline = false;
	await note.sync();
	assert.equal(note.pending(), false);
	assert.deepEqual(await dec('x_note'), { bp: 'neu' });
});

test('mergeLog über verschlüsselte Stände: ein zweites Gerät überschreibt nichts', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	const base = validLog([{ date: '2026-12-01', kg: 80 }]);
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_log: await enc('x_log', [...base, { date: '2026-12-03', kg: 79 }]) });
	await setVaultKey(UID, KEY);
	await syncUserFields();
	calls = [];
	localStorage.setItem('tl-x_log', JSON.stringify({ value: base, dirty: false, base }));
	log.set([...base, { date: '2026-12-02', kg: 79.6, waist: 90 }]);
	await log.sync();
	assert.deepEqual(calls.filter((c) => c[1]?.includes('x_log')), [['get', 'e2e_on,crypt,enc_x_log'], ['update', 'enc_x_log']]);
	const out = await dec('x_log');
	assert.deepEqual(out.map((e) => e.date), ['2026-12-01', '2026-12-02', '2026-12-03']);
	assert.deepEqual(log.get(), out);
	// die echte Zusammenführung ist dieselbe wie ohne Verschlüsselung
	assert.deepEqual(out, mergeLog(base, [...base, { date: '2026-12-02', kg: 79.6, waist: 90 }], [...base, { date: '2026-12-03', kg: 79 }]));
});

test('echte Kontofelder: body_log und tips führen auf Klartext zusammen, coach ersetzt', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	const tipsServer = validTips({ v: 1, on: true, cats: {}, seen: { stagnation: { first: '2026-12-01', state: 'ok', until: '2027-01-01' } } });
	fakeServer({
		e2e_on: true,
		crypt: vault.crypt,
		enc_tips: await enc('tips', tipsServer),
		enc_body_log: await enc('body_log', [{ date: '2026-12-03', kg: 79 }]),
		enc_coach: await enc('coach', { v: 1, minutes: 60 })
	});
	await setVaultKey(UID, KEY);
	await syncUserFields();
	assert.deepEqual(bodyLog.get(), [{ date: '2026-12-03', kg: 79 }]);
	assert.equal(coach.get().minutes, 60);
	// zweites Gerät legt danach einen Tipp an; dieses Gerät einen anderen
	server.enc_tips = await enc('tips', validTips({ ...tipsServer, seen: { ...tipsServer.seen, fatigue: { first: '2026-12-04', state: 'shown' } } }));
	tipsState.set({ ...tipsState.get(), seen: { ...tipsState.get().seen, streak: { first: '2026-12-05', state: 'never' } } });
	bodyLog.set([...bodyLog.get(), { date: '2026-12-04', kg: 78.8 }]);
	coach.set({ ...coach.get(), minutes: 45 });
	await syncUserFields();
	const tips = await dec('tips');
	assert.deepEqual(Object.keys(tips.seen).sort(), ['fatigue', 'stagnation', 'streak']);
	assert.deepEqual(tips, mergeTips(tipsServer, tipsState.get(), tips));
	assert.deepEqual((await dec('body_log')).map((e) => e.date), ['2026-12-03', '2026-12-04']);
	assert.equal((await dec('coach')).minutes, 45);
	for (const f of ['tips', 'body_log', 'coach']) assert.equal(server[f], undefined, `${f} nie im Klartext`);
	assert.equal(pendingUserFields(), 0);
});

test('Schlüssel auf einem anderen Gerät neu erzeugt (kid): Gerät wieder gesperrt, nichts hoch, nichts herunter', async () => {
	const other = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: other.crypt, enc_x_note: await enc('x_note', { bp: 'fremd' }, { kid: other.crypt.kid, key: other.key }) });
	await setVaultKey(UID, KEY);
	localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'lokal' }, dirty: true }));
	await note.sync();
	assert.deepEqual(updates(), []);
	assert.equal(vaultKey(UID), null, 'veralteter Schlüssel vergessen');
	assert.equal(await loadVaultKey(UID), null, 'auch nicht mehr in tl-vault');
	assert.equal(pb.authStore.record.crypt.kid, other.crypt.kid, 'neuer Stand am angemeldeten Datensatz');
	assert.equal(vaultState(), 'locked');
	assert.equal(note.pending(), true);
	assert.deepEqual(note.get(), { bp: 'lokal' });
});

test('unlesbarer Blob: lokaler Stand bleibt, nichts wird überschrieben', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	const good = await enc('x_log', [{ date: '2026-12-01', kg: 80 }]);
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_log: { ...good, ct: good.ct.slice(0, -4) + 'AAAA' } });
	await setVaultKey(UID, KEY);
	localStorage.setItem('tl-x_log', JSON.stringify({ value: [{ date: '2026-12-02', kg: 79 }], dirty: false, base: [] }));
	await log.sync();
	assert.deepEqual(log.get(), [{ date: '2026-12-02', kg: 79 }]);
	log.set([{ date: '2026-12-02', kg: 79 }, { date: '2026-12-03', kg: 78 }]);
	await log.sync();
	assert.deepEqual(updates(), [], 'mit merge: unlesbarer Serverstand wird nicht ersetzt');
	assert.equal(log.pending(), true);
	// vertauschtes Feld (AAD) ist ebenso unlesbar
	server.enc_x_log = await enc('x_note', [{ date: '2026-12-01', kg: 80 }]);
	await log.sync();
	assert.deepEqual(updates(), []);
});

test('Klartext abgewiesen (auf einem anderen Gerät eingerichtet): Stand holen und verschlüsselt hochladen', async () => {
	login({}); // dieses Gerät kennt e2e_on noch nicht
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_note: await enc('x_note', { bp: 'Sitz 4' }) });
	await setVaultKey(UID, KEY);
	await syncUserFields();
	assert.equal(pb.authStore.record.e2e_on, true, 'schon der Abruf erkennt den neuen Stand');
	assert.deepEqual(note.get(), { bp: 'Sitz 4' });
	login({}); // wieder veraltet: der Upload eines nicht leeren Werts scheitert mit 400
	localStorage.removeItem('tl-x_note');
	calls = [];
	localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'Sitz 4', lz: 'neu' }, dirty: true }));
	await note.sync();
	assert.deepEqual(calls, [['update', 'x_note'], ['get', 'e2e_on,crypt'], ['get', 'e2e_on,crypt,enc_x_note'], ['update', 'enc_x_note']]);
	assert.equal(pb.authStore.record.e2e_on, true);
	assert.equal(server.x_note, undefined);
	assert.deepEqual(await dec('x_note'), { bp: 'Sitz 4', lz: 'neu' });
	assert.equal(note.pending(), false);
	// ohne Schlüssel bleibt es „dirty“, nichts im Klartext
	login({});
	await forgetVaultKey();
	note.set({ bp: 'x' });
	await note.sync();
	assert.equal(server.x_note, undefined);
	assert.equal(note.pending(), true);
});

test('zurückgesetzt (Bestandskonto, e2e_on wieder aus): Klartext wie vor dem Einschalten', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: false, crypt: null });
	await setVaultKey(UID, KEY);
	localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'lokal' }, dirty: true }));
	await note.sync();
	assert.equal(pb.authStore.record.e2e_on, false);
	assert.equal(vaultState(), 'off');
	assert.deepEqual(server.x_note, { bp: 'lokal' });
	assert.equal(note.pending(), false);
});

test('neues Konto ohne eingerichtete Verschlüsselung (Pflicht, ab F-E4): nur auf dem Gerät, nie Klartext', async () => {
	vaultPolicy.requireNewAccounts = true;
	login({ created: NEW });
	fakeServer();
	note.set({ bp: 'Sitz 4' });
	log.set([{ date: '2026-12-05', kg: 70 }]);
	await syncUserFields();
	assert.deepEqual(updates(), []);
	assert.equal(server.x_note, undefined);
	assert.equal(note.locked(), false, 'nur lokal, aber bekannt');
	assert.ok(pendingUserFields() >= 2, 'Abmelden warnt');
	// Bestandskonto mit derselben Einstellung: weiter Klartext wie heute
	localStorage.clear();
	login({ created: LEGACY });
	fakeServer();
	note.set({ bp: 'Sitz 4' });
	await note.sync();
	assert.deepEqual(server.x_note, { bp: 'Sitz 4' });
	// ausgeschaltet (Stand bis F-E4): neues Konto wie bisher
	vaultPolicy.requireNewAccounts = false;
	localStorage.clear();
	login({ created: NEW });
	fakeServer();
	note.set({ bp: 'Sitz 5' });
	await note.sync();
	assert.deepEqual(server.x_note, { bp: 'Sitz 5' });
});

test('während des Hochladens weiter geändert: neue Fassung geht verschlüsselt gleich hinterher', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt });
	await setVaultKey(UID, KEY);
	await syncUserFields();
	calls = [];
	const base = [{ date: '2026-12-01', kg: 80 }];
	localStorage.setItem('tl-x_log', JSON.stringify({ value: base, dirty: true, base: [] }));
	const update = pb.collection().update;
	let once = true;
	pb.collection = ((orig) => () => ({
		...orig(),
		async update(id, data) {
			const r = await update(id, data);
			if (once) {
				once = false;
				localStorage.setItem('tl-x_log', JSON.stringify({ value: [...base, { date: '2026-12-02', kg: 79 }], dirty: true, base: [] }));
			}
			return r;
		}
	}))(pb.collection);
	await log.sync();
	assert.equal(updates().length, 2);
	assert.deepEqual((await dec('x_log')).map((e) => e.date), ['2026-12-01', '2026-12-02']);
	assert.equal(log.pending(), false);
});

test('Abmelden und Kontowechsel löschen den Schlüssel (tl-vault); kein Schreiben für das alte Konto', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt });
	await setVaultKey(UID, KEY);
	assert.ok(vaultKey(UID));
	localStorage.setItem('tl-owner', UID);
	assert.equal(claimDevice(OTHER), true);
	assert.equal(await vaultCleared(), true);
	assert.equal(vaultKey(UID), null);
	assert.equal(await loadVaultKey(UID), null);
	// Abmelden
	await setVaultKey(UID, KEY);
	clearAccountData({ keepOwner: true });
	assert.equal(vaultKey(UID), null, 'sofort vergessen');
	assert.equal(await vaultCleared(), true);
	assert.equal(await loadVaultKey(UID), null);
	// Abmelden mitten im Abgleich: nichts mehr hochladen
	await setVaultKey(UID, KEY);
	localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'x' }, dirty: true }));
	calls = [];
	const p = note.sync();
	pb.authStore.clear();
	await p;
	assert.deepEqual(updates(), []);
});

test('Schlüssel ablegen: nur nicht extrahierbar; Laden nach „Neustart“ aus dem Speicher-Rückfall', async () => {
	const ext = await v.unlockWithPassphrase(vault.crypt, UID, PASS, { extractable: true });
	await assert.rejects(setVaultKey(UID, { kid: vault.crypt.kid, key: ext.key }), (e) => e.code === 'form');
	assert.equal(vaultKey(UID), null);
	assert.equal(await setVaultKey(UID, KEY), false, 'Node: ohne IndexedDB nur im Speicher');
	assert.equal(vaultKey(OTHER), null);
	assert.equal((await loadVaultKey(UID)).kid, KEY.kid);
});

test('Modul ohne Klartext-Lecks: userField schreibt bei e2e_on nie ein geheimes Klartextfeld', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt });
	await setVaultKey(UID, KEY);
	await syncUserFields(); // erst herunterladen, bis dahin sind die Felder gesperrt
	calls = [];
	// Entsperrt: jedes Feld nimmt den Wert an und geht hoch, aber nur als `enc_*`
	for (const f of [note, log, coach, bodyLog, tipsState]) {
		assert.equal(f.locked(), false);
		f.set(f.get());
	}
	await syncUserFields();
	// Code-Review 23. 12. 2026 (TEST-05): Ohne diese Zeile lief die Schleife darunter nie, der Test prüfte nichts.
	assert.ok(updates().length > 0, 'es wurde hochgeladen');
	for (const [, keys] of updates()) for (const k of keys.split(',')) assert.ok(k.startsWith('enc_'), k);
});

test('während des Herunterladens lokal geändert: im selben Abgleich verschlüsselt hoch, nichts überschrieben', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_note: await enc('x_note', { bp: 'Server' }) });
	await setVaultKey(UID, KEY);
	await syncUserFields();
	const getOne = pb.collection().getOne;
	const update = pb.collection().update;
	let once = true;
	pb.collection = () => ({
		update,
		async getOne(id, opts) {
			const r = await getOne(id, opts);
			if (once) {
				once = false;
				localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'Gerät' }, dirty: true }));
			}
			return r;
		}
	});
	calls = [];
	await note.sync();
	assert.deepEqual(note.get(), { bp: 'Gerät' });
	assert.deepEqual(await dec('x_note'), { bp: 'Gerät' });
	assert.equal(note.pending(), false);
});

test('veralteter Datensatz (e2e_on hier noch aus, am Server an): Abruf ersetzt den lokalen Stand nicht durch leeren Klartext', async () => {
	// Review F-E3: Gerät B kennt e2e_on noch nicht; am Server ist der Klartext nach dem Einrichten null.
	login({});
	fakeServer({ e2e_on: true, crypt: vault.crypt, x_note: null, x_log: null, enc_x_note: await enc('x_note', { bp: 'Server' }), enc_x_log: await enc('x_log', [{ date: '2026-12-01', kg: 80 }]) });
	localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'lokal' }, dirty: false }));
	const logLocal = [{ date: '2026-11-30', kg: 80.4 }];
	localStorage.setItem('tl-x_log', JSON.stringify({ value: logLocal, dirty: false, base: logLocal }));
	await note.sync();
	await log.sync();
	assert.deepEqual(note.get(), { bp: 'lokal' }, 'ohne Änderung: lokaler Stand bleibt');
	assert.deepEqual(log.get(), logLocal, 'mit merge ebenso');
	assert.deepEqual(updates(), []);
	assert.equal(pb.authStore.record.e2e_on, true, 'Stand übernommen');
	assert.equal(pb.authStore.record.crypt.kid, vault.crypt.kid);
	assert.equal(vaultState(), 'locked');
	// mit merge und lokaler Änderung: nichts im Klartext, bleibt „dirty“
	login({});
	log.set([...logLocal, { date: '2026-12-02', kg: 79.8 }]);
	await log.sync();
	assert.deepEqual(updates(), []);
	assert.equal(log.pending(), true);
	// nach dem Entsperren: Serverwert herunter bzw. zusammengeführt verschlüsselt hoch
	await setVaultKey(UID, KEY);
	await syncUserFields();
	assert.deepEqual(note.get(), { bp: 'Server' });
	// zusammengeführt wie ohne Verschlüsselung (der Server hat 30.11. inzwischen nicht mehr: gilt als gelöscht)
	assert.deepEqual(await dec('x_log'), mergeLog(logLocal, [...logLocal, { date: '2026-12-02', kg: 79.8 }], [{ date: '2026-12-01', kg: 80 }]));
	assert.deepEqual((await dec('x_log')).map((e) => e.date), ['2026-12-01', '2026-12-02']);
	assert.equal(server.x_note, null);
	assert.equal(server.x_log, null);
});

test('veralteter Datensatz: ein geleerter Wert gilt nicht als abgeglichen (der Hook ließe leeren Klartext durch)', async () => {
	login({});
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_note: await enc('x_note', { bp: 'Server' }) });
	localStorage.setItem('tl-x_note', JSON.stringify({ value: { bp: 'lokal' }, dirty: false }));
	note.set({});
	await note.sync();
	assert.deepEqual(updates(), [], 'kein Klartext-Upload, auch kein leerer');
	assert.equal(note.pending(), true);
	assert.equal(pb.authStore.record.e2e_on, true);
	await setVaultKey(UID, KEY);
	await syncUserFields();
	assert.deepEqual(await dec('x_note'), {}, 'das Leeren geht verschlüsselt hoch');
	assert.equal(note.pending(), false);
	// ohne Verschlüsselung am Konto: Leeren wie bisher im Klartext (ein Abruf mehr)
	await forgetVaultKey();
	localStorage.clear();
	login({});
	fakeServer({ x_note: { bp: 'alt' } });
	note.set({});
	await note.sync();
	assert.deepEqual(calls, [['get', 'e2e_on,crypt'], ['update', 'x_note']]);
	assert.deepEqual(server.x_note, {});
	assert.equal(note.pending(), false);
});

test('neuer Schlüssel während eines laufenden Abgleichs: danach folgt noch ein Abgleich', async () => {
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt, enc_x_note: await enc('x_note', { bp: 'Server' }) });
	let open;
	server.gate = new Promise((r) => (open = r));
	const p = note.sync();
	await new Promise((r) => setTimeout(r, 0));
	await setVaultKey(UID, KEY); // meldet sich: syncUserFields({ rerun: true }) trifft den laufenden Lauf
	server.gate = null;
	open();
	await p;
	const gets = calls.filter((c) => c[0] === 'get' && c[1] === 'e2e_on,crypt,enc_x_note');
	assert.equal(gets.length, 2, 'zweiter Lauf nach dem ersten');
	assert.deepEqual(note.get(), { bp: 'Server' });
	// ohne Anlass (normales sync während eines Laufs): kein zweiter Lauf
	calls = [];
	server.gate = new Promise((r) => (open = r));
	const q = note.sync();
	await new Promise((r) => setTimeout(r, 0));
	note.sync();
	server.gate = null;
	open();
	await q;
	assert.equal(calls.filter((c) => c[0] === 'get' && c[1] === 'e2e_on,crypt,enc_x_note').length, 1);
});

test('gesperrt: automatische Schreibzugriffe (Tipp gezeigt, Profil nachziehen, Zwischenziele) laufen ruhig ins Leere', async () => {
	// Review F-E3: Ein LockedError im $effect (TipCard/TipLine) bzw. in onMount bräche die Seite ab.
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({ e2e_on: true, crypt: vault.crypt });
	assert.equal(tipsState.locked(), true);
	assert.doesNotThrow(() => markShown('stagnation'));
	assert.equal(localStorage.getItem('tl-tips'), null, 'nichts geschrieben');
	assert.deepEqual(pickTips({ now: new Date() }, 'start'), [], 'gesperrt: keine Tipps (Gesehen ist unbekannt)');
	// Gewicht auf diesem Gerät eingetragen (body_log lokal), Profil noch gesperrt
	localStorage.setItem('tl-body_log', JSON.stringify({ value: [{ date: '2026-12-05', kg: 79 }], dirty: true, base: [] }));
	assert.equal(profileField.locked(), true);
	assert.doesNotThrow(() => profileFromLog(bodyLog.get(), ['kg']));
	assert.equal(localStorage.getItem('tl-profile'), null);
	// Zwischenziele: ohne Profil (Ziel) würde der Start sonst entfernt
	localStorage.setItem('tl-body_more', JSON.stringify({ value: { v: 1, defs: [], hide: [], log: [], goal: { kg: 75, start: 80, from: '2026-11-01', seen: [] } }, dirty: false, base: {} }));
	assert.equal(syncGoalStart({ goalKg: '', log: bodyLog.get(), profileKg: '' }), false);
	assert.equal(bodyMore.get().goal.kg, 75, 'Start bleibt');
	localStorage.removeItem('tl-body_more');
	assert.doesNotThrow(() => markSeen([78]));
	assert.equal(localStorage.getItem('tl-body_more'), null);
	// ausdrückliches Speichern bleibt gesperrt (die Oberfläche sperrt es vorher, F-E4)
	assert.throws(() => saveProfile({ weight_kg: '79' }), LockedError);
	await syncUserFields();
	assert.deepEqual(updates(), []);
	// Gegenprobe ohne Verschlüsselung: markShown und profileFromLog schreiben wie bisher
	localStorage.clear();
	login({});
	fakeServer();
	markShown('stagnation');
	assert.equal(tipsState.get().seen.stagnation.state, 'shown');
	profileFromLog([{ date: '2026-12-05', kg: 79 }], ['kg']);
	assert.equal(profileField.get().weight_kg, 79);
});

test('eigene Messwerte (body_more, P4-3): verschlüsselt herunter und hoch, gesperrt nichts lokal, Tag löschen leert beide verschlüsselt', async () => {
	const WADE = { key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 };
	login({ e2e_on: true, crypt: vault.crypt });
	fakeServer({
		e2e_on: true, crypt: vault.crypt,
		enc_body_more: await enc('body_more', { v: 1, defs: [WADE], hide: ['chest'], log: [{ date: '2026-12-01', v: { uwade01: 38 } }] }),
		enc_body_log: await enc('body_log', [{ date: '2026-12-01', kg: 80 }])
	});
	// gesperrt: Eintragen ist ein stilles Nichts, nichts landet lokal oder am Server
	assert.equal(bodyMore.locked(), true);
	saveMoreEntry('2026-12-02', { uwade01: '39' });
	assert.equal(localStorage.getItem('tl-body_more'), null);
	// Tag löschen gesperrt: wirft nicht, ändert nichts (die Oberfläche sagt, dass eigene Werte bleiben)
	assert.deepEqual(deleteDay('2026-12-01'), { log: [], more: { v: 1, defs: [], hide: [], log: [] } });
	assert.equal(localStorage.getItem('tl-body_log'), null);
	assert.equal(localStorage.getItem('tl-body_more'), null);
	await syncUserFields();
	assert.deepEqual(updates(), []);
	// entsperrt: Definitionen und Werte kommen entschlüsselt an
	await setVaultKey(UID, KEY);
	await syncUserFields();
	assert.deepEqual(bodyMore.get().defs, [WADE]);
	assert.deepEqual(bodyMore.get().hide, ['chest']);
	assert.deepEqual(bodyMore.get().log, [{ date: '2026-12-01', v: { uwade01: 38 } }]);
	calls = [];
	const r = addDef(bodyMore.get(), { label: 'Hals', unit: 'cm', min: '25', max: '60' });
	bodyMore.set(r.more);
	saveMoreEntry('2026-12-02', { uwade01: '39', [r.key]: '36,5' });
	await syncUserFields();
	assert.ok(updates().length >= 1);
	assert.ok(updates().every((c) => c[1] === 'enc_body_more'), 'nur verschlüsselt, nie body_more im Klartext');
	assert.equal(server.body_more, undefined);
	const up = await dec('body_more');
	assert.deepEqual(up.defs.map((d) => d.label), ['Wade', 'Hals']);
	assert.deepEqual(up.log.at(-1), { date: '2026-12-02', v: { uwade01: 39, [r.key]: 36.5 } });
	// Tag löschen: beide Felder, beide verschlüsselt
	calls = [];
	deleteDay('2026-12-01');
	await syncUserFields();
	assert.deepEqual([...new Set(updates().map((c) => c[1]))].sort(), ['enc_body_log', 'enc_body_more']);
	assert.deepEqual(await dec('body_log'), []);
	assert.deepEqual((await dec('body_more')).log.map((e) => e.date), ['2026-12-02']);
	assert.equal(server.body_log, undefined);
});

test('Pausengrund (break_notes, encryptedOnly): Bestandskonto ohne Verschlüsselung nur auf dem Gerät, mit Schlüssel verschlüsselt hoch', async () => {
	login({ created: LEGACY });
	fakeServer();
	breakNotes.set({ '2026-12-18': 'krank' });
	await syncUserFields();
	assert.deepEqual(updates().filter((u) => /break_notes/.test(u[1])), [], 'nie Klartext, auch beim Bestandskonto');
	assert.equal(server.break_notes, undefined);
	assert.equal(breakNotes.pending(), true, 'Abmelden warnt');
	assert.deepEqual(breakNotes.get(), { '2026-12-18': 'krank' });
	// eingerichtet und entsperrt: geht verschlüsselt hoch
	login({ created: LEGACY, e2e_on: true, crypt: vault.crypt });
	server.e2e_on = true;
	server.crypt = vault.crypt;
	await setVaultKey(UID, KEY);
	await breakNotes.sync();
	assert.equal(server.break_notes, undefined);
	assert.deepEqual(await dec('break_notes'), { '2026-12-18': 'krank' });
	assert.equal(breakNotes.pending(), false);
});
