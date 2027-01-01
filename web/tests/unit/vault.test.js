import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pbkdf2Sync, hkdfSync, createCipheriv } from 'node:crypto';
import * as v from '../../src/lib/vault.js';

// Ende-zu-Ende-Verschlüsselung Stufe 1, Schnitt F-E1 (Konzept freunde-e2e.md 5 und 12).
const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const SRC = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
const bytes = (h) => new Uint8Array(Buffer.from(h, 'hex'));
const UID = 'abc123def456ghi';
const OTHER = 'zzz999yyy888xxx';
const PASS = 'vier zufällige wörter hier';
const NOW = '2026-12-05T12:00:00.000Z';
const FIXED = {
	kid: VEC.kid,
	dekRaw: bytes(VEC.hex.dek),
	codeBytes: bytes(VEC.hex.codeBytes),
	saltP: bytes(VEC.hex.saltP),
	ivP: bytes(VEC.hex.ivP),
	saltR: bytes(VEC.hex.saltR),
	ivR: bytes(VEC.hex.ivR)
};
const code = async (p, c) => {
	try {
		await p;
	} catch (e) {
		assert.ok(e instanceof v.VaultError, `kein VaultError: ${e}`);
		assert.equal(e.code, c);
		return;
	}
	assert.fail(`kein Fehler, erwartet ${c}`);
};
// Ein Tresor für mehrere Tests (PBKDF2 mit 600 000 Runden kostet je Aufruf etwas Zeit).
const shared = v.createVault({ uid: UID, passphrase: PASS, now: NOW });

test('Testvektoren: unabhängig mit node:crypto nachgerechnet', () => {
	const gcm = (key, iv, aad, plain) => {
		const c = createCipheriv('aes-256-gcm', key, iv);
		c.setAAD(Buffer.from(aad));
		return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]).toString('base64url');
	};
	const kekP = pbkdf2Sync(Buffer.from(VEC.passphrase.normalize('NFC')), bytes(VEC.hex.saltP), VEC.iter, 32, 'sha256');
	const kekR = Buffer.from(hkdfSync('sha256', bytes(VEC.hex.codeBytes), bytes(VEC.hex.saltR), Buffer.from('tl-recovery-v1'), 32));
	assert.equal(kekP.toString('hex'), VEC.kekP);
	assert.equal(kekR.toString('hex'), VEC.kekR);
	const aad = `tl|${VEC.uid}|dek|${VEC.kid}`;
	assert.equal(gcm(kekP, bytes(VEC.hex.ivP), aad, bytes(VEC.hex.dek)), VEC.crypt.wp.ct);
	assert.equal(gcm(kekR, bytes(VEC.hex.ivR), aad, bytes(VEC.hex.dek)), VEC.crypt.wr.ct);
	for (const f of VEC.fields) {
		assert.equal(gcm(bytes(VEC.hex.dek), bytes(f.ivHex), `tl|${VEC.uid}|${f.field}|1`, Buffer.from(JSON.stringify(f.value))), f.blob.ct);
	}
	assert.deepEqual(VEC.fields.map((f) => f.field), v.SECRET_FIELDS);
	assert.equal(VEC.iter, v.KDF_ITER);
});

test('Testvektoren: vault.js erzeugt genau dieselben Werte', async () => {
	const r = await v.createVault({ uid: VEC.uid, passphrase: VEC.passphrase, now: NOW, fixed: FIXED });
	assert.deepEqual(r.crypt, VEC.crypt);
	assert.equal(r.code, VEC.code);
	assert.equal(r.key.extractable, false);
	assert.ok(v.validCrypt(r.crypt));
	const dek = await v.importDek(bytes(VEC.hex.dek));
	for (const f of VEC.fields) {
		assert.deepEqual(await v.encryptField(dek, VEC.kid, VEC.uid, f.field, f.value, { iv: bytes(f.ivHex) }), f.blob);
		assert.deepEqual(await v.decryptField(r.key, VEC.kid, VEC.uid, f.field, f.blob), f.value);
	}
	assert.equal(v.formatCode(v.encodeCode(bytes(VEC.hex.codeBytes))), VEC.code);
	assert.deepEqual(v.parseCode(VEC.code), bytes(VEC.hex.codeBytes));
});

test('Testvektoren: entsperren mit Passphrase (auch zerlegtes ü, NFC) und mit Code', async () => {
	const blob = VEC.fields[0].blob;
	const decomposed = VEC.passphrase.normalize('NFD');
	assert.notEqual(decomposed, VEC.passphrase);
	for (const p of [VEC.passphrase, decomposed]) {
		const { key, crypt } = await v.unlockWithPassphrase(VEC.crypt, VEC.uid, p);
		assert.equal(crypt, null, 'aktuelle Runden: nicht neu eingepackt');
		assert.equal(key.extractable, false);
		assert.deepEqual(await v.decryptField(key, VEC.kid, VEC.uid, 'coach', blob), VEC.fields[0].value);
	}
	const { key } = await v.unlockWithCode(VEC.crypt, VEC.uid, VEC.code.toLowerCase().replace(/-/g, ' '));
	assert.deepEqual(await v.decryptField(key, VEC.kid, VEC.uid, 'coach', blob), VEC.fields[0].value);
});

test('Rundlauf: einrichten, verschlüsseln, entsperren mit Passphrase und Code', async () => {
	const r = await shared;
	assert.ok(v.validCrypt(r.crypt));
	assert.equal(r.crypt.kdf.iter, 600000);
	assert.equal(r.crypt.created, NOW);
	assert.match(r.code, /^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/);
	const value = { restrictions: [{ area: 'knie', avoid: ['impact'] }], note: 'Umlaute äöü und Emoji 💪' };
	const blob = await v.encryptField(r.key, r.crypt.kid, UID, 'coach', value);
	assert.ok(v.validBlob(blob, r.crypt.kid));
	assert.equal(blob.iv.length, 16);
	assert.ok(!JSON.stringify(blob).includes('knie'), 'kein Klartext im Blob');
	const again = await v.encryptField(r.key, r.crypt.kid, UID, 'coach', value);
	assert.notEqual(again.iv, blob.iv, 'je Schreiben ein neuer IV');
	assert.notEqual(again.ct, blob.ct);
	const viaPass = await v.unlockWithPassphrase(r.crypt, UID, PASS);
	const viaCode = await v.unlockWithCode(r.crypt, UID, r.code);
	for (const k of [r.key, viaPass.key, viaCode.key]) assert.deepEqual(await v.decryptField(k, r.crypt.kid, UID, 'coach', blob), value);
	// null und leere Werte
	assert.equal(await v.decryptField(r.key, r.crypt.kid, UID, 'tips', await v.encryptField(r.key, r.crypt.kid, UID, 'tips', null)), null);
	assert.deepEqual(await v.decryptField(r.key, r.crypt.kid, UID, 'body_log', await v.encryptField(r.key, r.crypt.kid, UID, 'body_log', [])), []);
});

test('falsche Passphrase, falscher Code, kein Code', async () => {
	const r = await shared;
	await code(v.unlockWithPassphrase(r.crypt, UID, 'vier zufällige wörter hiex'), 'wrong_passphrase');
	await code(v.unlockWithPassphrase(r.crypt, UID, ''), 'wrong_passphrase');
	const other = v.formatCode(v.encodeCode(v.newCodeBytes()));
	await code(v.unlockWithCode(r.crypt, UID, other), 'wrong_code');
	await code(v.unlockWithCode(r.crypt, UID, 'K7M2-9QXD'), 'bad_code');
	await code(v.unlockWithCode(r.crypt, UID, r.code.replace(/.$/, 'U')), 'bad_code');
	assert.equal(v.vaultErrorText({ code: 'wrong_passphrase' }), 'Passphrase stimmt nicht.');
	assert.equal(v.vaultErrorText({ code: 'wrong_code' }), 'Code stimmt nicht.');
	assert.equal(v.vaultErrorText(new Error('x')), v.vaultErrorText({ code: 'corrupt' }));
});

test('AAD: vertauschte Felder, anderes Konto oder veränderte Daten scheitern', async () => {
	const r = await shared;
	const kid = r.crypt.kid;
	const blob = await v.encryptField(r.key, kid, UID, 'coach', { a: 1 });
	await code(v.decryptField(r.key, kid, UID, 'profile', blob), 'corrupt');
	await code(v.decryptField(r.key, kid, OTHER, 'coach', blob), 'corrupt');
	const flipped = { ...blob, ct: (blob.ct[0] === 'A' ? 'B' : 'A') + blob.ct.slice(1) };
	await code(v.decryptField(r.key, kid, UID, 'coach', flipped), 'corrupt');
	const otherIv = { ...blob, iv: 'AAAAAAAAAAAAAAAA' };
	await code(v.decryptField(r.key, kid, UID, 'coach', otherIv), 'corrupt');
	// eingepackter Schlüssel ist an das Konto gebunden: ein Datensatz eines anderen Kontos lässt sich hier nicht entsperren
	await code(v.unlockWithPassphrase(r.crypt, OTHER, PASS), 'wrong_passphrase');
	await code(v.unlockWithCode(r.crypt, OTHER, r.code), 'wrong_code');
	// ungültige uid bzw. Feldnamen (Trennzeichen in der AAD) werden gar nicht erst verwendet
	assert.throws(() => v.aadField('ABC', 'coach'), { code: 'form' });
	assert.throws(() => v.aadField(UID, 'co|ach'), { code: 'form' });
	assert.throws(() => v.aadDek(UID, 'xyz'), { code: 'form' });
	assert.equal(new TextDecoder().decode(v.aadField(UID, 'coach')), `tl|${UID}|coach|1`);
	assert.equal(new TextDecoder().decode(v.aadDek(UID, kid)), `tl|${UID}|dek|${kid}`);
});

test('kid-Wechsel: neuer Schlüssel macht alte Blobs bzw. alte Geräte erkennbar', async () => {
	const r = await shared;
	const blob = await v.encryptField(r.key, r.crypt.kid, UID, 'profile', { height_cm: 170 });
	// Schlüssel neu erzeugen (7.7 b): neues kid
	const fresh = await v.createVault({ uid: UID, passphrase: 'ganz neue passphrase 2026', now: NOW });
	assert.notEqual(fresh.crypt.kid, r.crypt.kid);
	await code(v.decryptField(fresh.key, fresh.crypt.kid, UID, 'profile', blob), 'kid');
	const newBlob = await v.encryptField(fresh.key, fresh.crypt.kid, UID, 'profile', { height_cm: 170 });
	// Gerät mit altem Schlüssel: Kennung passt nicht → neu entsperren
	await code(v.decryptField(r.key, r.crypt.kid, UID, 'profile', newBlob), 'kid');
	// selbst mit gefälschter Kennung scheitert der alte Schlüssel am Tag
	await code(v.decryptField(r.key, r.crypt.kid, UID, 'profile', { ...newBlob, kid: r.crypt.kid }), 'corrupt');
	assert.equal(v.vaultErrorText({ code: 'kid' }), 'Auf diesem Gerät ist ein älterer Schlüssel. Bitte neu entsperren.');
});

test('Parameter am Datensatz: ältere Runden werden beim Entsperren neu eingepackt', async () => {
	const old = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN, now: NOW });
	assert.equal(old.crypt.kdf.iter, 100000);
	assert.ok(v.validCrypt(old.crypt));
	assert.ok(v.needsRehash(old.crypt));
	const blob = await v.encryptField(old.key, old.crypt.kid, UID, 'ex_notes', { bp: 'Sitz 4' });
	const later = '2026-12-06T08:00:00.000Z';
	const { key, crypt } = await v.unlockWithPassphrase(old.crypt, UID, PASS, { now: later });
	assert.equal(key.extractable, false, 'Ablage bleibt nicht extrahierbar');
	assert.equal(crypt.kdf.iter, v.KDF_ITER);
	assert.notEqual(crypt.kdf.salt, old.crypt.kdf.salt, 'neuer Salt');
	assert.deepEqual(crypt.wr, old.crypt.wr, 'Code unverändert');
	assert.equal(crypt.kid, old.crypt.kid);
	assert.equal(crypt.created, NOW);
	assert.equal(crypt.changed, later);
	assert.ok(!v.needsRehash(crypt));
	assert.deepEqual(await v.decryptField(key, crypt.kid, UID, 'ex_notes', blob), { bp: 'Sitz 4' });
	assert.equal((await v.unlockWithPassphrase(crypt, UID, PASS)).crypt, null);
	const viaCode = await v.unlockWithCode(crypt, UID, old.code);
	assert.deepEqual(await v.decryptField(viaCode.key, crypt.kid, UID, 'ex_notes', blob), { bp: 'Sitz 4' }, 'Code gilt weiter');
});

test('Datensatz mit absurden Runden oder fremdem Aufbau wird gar nicht erst verwendet', async () => {
	const r = await shared;
	const huge = { ...r.crypt, kdf: { ...r.crypt.kdf, iter: 1e10 } };
	const tiny = { ...r.crypt, kdf: { ...r.crypt.kdf, iter: 1000 } };
	for (const c of [huge, tiny, { ...r.crypt, v: 2 }, { ...r.crypt, alg: 'A128GCM' }, { ...r.crypt, kid: 'XYZ' }, { ...r.crypt, wp: { iv: 'kurz', ct: r.crypt.wp.ct } }, { ...r.crypt, kdf: { ...r.crypt.kdf, hash: 'SHA-1' } }, null, 'text']) {
		assert.equal(v.validCrypt(c), false, JSON.stringify(c));
		await code(v.unlockWithPassphrase(c, UID, PASS), 'form');
	}
	assert.ok(JSON.stringify(r.crypt).length < v.CRYPT_LIMIT);
});

test('Passphrase ändern: neues wp, alte Passphrase gilt nicht mehr, Code bleibt', async () => {
	const r = await shared;
	await code(v.rewrapPassphrase(r.crypt, UID, r.key, 'neue passphrase hier'), 'form'); // nicht extrahierbar
	const { key: dek } = await v.unlockWithPassphrase(r.crypt, UID, PASS, { extractable: true });
	assert.equal(dek.extractable, true);
	await code(v.rewrapPassphrase(r.crypt, UID, dek, 'zu kurz'), 'weak');
	const next = await v.rewrapPassphrase(r.crypt, UID, dek, 'neue passphrase hier', { now: '2026-12-07T00:00:00.000Z' });
	assert.ok(v.validCrypt(next));
	assert.notEqual(next.wp.ct, r.crypt.wp.ct);
	assert.deepEqual(next.wr, r.crypt.wr);
	assert.equal(next.changed, '2026-12-07T00:00:00.000Z');
	await code(v.unlockWithPassphrase(next, UID, PASS), 'wrong_passphrase');
	const blob = await v.encryptField(r.key, r.crypt.kid, UID, 'coach', { x: 1 });
	const a = await v.unlockWithPassphrase(next, UID, 'neue passphrase hier');
	const b = await v.unlockWithCode(next, UID, r.code);
	for (const k of [a.key, b.key]) assert.deepEqual(await v.decryptField(k, next.kid, UID, 'coach', blob), { x: 1 });
	// Bekannte Grenze (KRYPT-05): Der Schlüssel selbst bleibt. Alte Passphrase bzw. alter Code öffnen mit dem alten `crypt`
	// aus einer Sicherung auch später Geschriebenes; der Text in der App verweist deshalb auf „Schlüssel neu erzeugen“.
	assert.equal(next.kid, r.crypt.kid);
	const old = await v.unlockWithPassphrase(r.crypt, UID, PASS);
	assert.deepEqual(await v.decryptField(old.key, next.kid, UID, 'coach', blob), { x: 1 });
});

test('neuer Wiederherstellungscode: alter Code gilt nicht mehr, Passphrase bleibt', async () => {
	const r = await shared;
	const { key: dek } = await v.unlockWithCode(r.crypt, UID, r.code, { extractable: true });
	const { crypt, code: newCode } = await v.newRecoveryCode(r.crypt, UID, dek);
	assert.notEqual(newCode, r.code);
	assert.deepEqual(crypt.wp, r.crypt.wp);
	assert.deepEqual(crypt.kdf, r.crypt.kdf);
	await code(v.unlockWithCode(crypt, UID, r.code), 'wrong_code');
	assert.ok((await v.unlockWithCode(crypt, UID, newCode)).key);
	assert.ok((await v.unlockWithPassphrase(crypt, UID, PASS)).key);
});

test('Code-Format: Crockford-Base32, 6 × 4 Zeichen, tolerante Eingabe', () => {
	assert.equal(v.CROCKFORD.length, 32);
	for (const ch of 'ILOU') assert.ok(!v.CROCKFORD.includes(ch), ch);
	for (let i = 0; i < 50; i++) {
		const b = v.newCodeBytes();
		const c = v.formatCode(v.encodeCode(b));
		assert.match(c, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){5}$/);
		assert.deepEqual(v.parseCode(c), b);
	}
	const c = VEC.code; // M2GT-58X4-MPKA-FA59-NANT-SBDE
	const want = bytes(VEC.hex.codeBytes);
	assert.deepEqual(v.parseCode(c.toLowerCase()), want);
	assert.deepEqual(v.parseCode(c.replace(/-/g, '  ')), want);
	assert.deepEqual(v.parseCode(c.replace(/-/g, '')), want);
	assert.deepEqual(v.parseCode(` ${c}\n`), want);
	// O → 0, I und L → 1
	assert.equal(v.normalizeCode('0000-1111-0000-1111-0000-1111'), v.normalizeCode('oOoO-iIlL-0o0O-1i1L-OOOO-llll'));
	assert.equal(v.parseCode('U000-0000-0000-0000-0000-0000'), null);
	assert.equal(v.parseCode(c.slice(0, -1)), null);
	assert.equal(v.parseCode(c + 'A'), null);
	assert.equal(v.parseCode(''), null);
	assert.equal(v.parseCode(null), null);
	assert.throws(() => v.encodeCode(new Uint8Array(14)), { code: 'bad_code' });
	// alle Bits: 0x00… und 0xff…
	assert.equal(v.encodeCode(new Uint8Array(15)), '0'.repeat(24));
	assert.equal(v.encodeCode(new Uint8Array(15).fill(255)), 'Z'.repeat(24));
});

test('Code bestätigen: Block abtippen', () => {
	const c = VEC.code;
	assert.equal(v.CODE_BLOCKS, 6);
	assert.equal(v.codeBlock(c, 0), 'M2GT');
	assert.equal(v.codeBlock(c, 5), 'SBDE');
	assert.equal(v.codeBlock(c, 6), null);
	assert.ok(v.checkBlock(c, 2, 'mpka'));
	assert.ok(v.checkBlock(c, 3, 'FA59 '));
	assert.ok(!v.checkBlock(c, 3, 'FA58'));
	assert.ok(!v.checkBlock(c, 3, ''));
	assert.ok(v.checkBlock('0000-1111-2222-3333-4444-5555', 1, 'iIlL'));
	const seen = new Set();
	for (let i = 0; i < 200; i++) seen.add(v.pickBlock());
	assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5]);
	assert.equal(v.pickBlock(() => 0.9999), 5);
	assert.equal(v.pickBlock(() => 0), 0);
});

test('Stärke der Passphrase (Heuristik, G)', () => {
	const s = (p) => v.passphraseStrength(p);
	assert.deepEqual(s(''), { bars: 0, word: '', ok: false });
	assert.deepEqual(s('kurz123'), { bars: 1, word: 'zu kurz', ok: false });
	assert.equal(s('abcdefghijk').ok, false, '11 Zeichen');
	assert.equal(s('abcdefghijkm').word, 'schwach', '12 Zeichen, eine Klasse');
	assert.equal(s('aaaaaaaaaaaaaaaaaaaa').word, 'schwach', 'Wiederholung');
	assert.equal(s('abababababababababab').word, 'schwach', 'wenige verschiedene Zeichen');
	assert.equal(s('Hantel Bank 12').word, 'mittel');
	assert.equal(s('hantelbankrudern!').word, 'gut', '17 Zeichen, zwei Klassen');
	assert.equal(s('Hantel-Bank-2026').word, 'stark', '16 Zeichen, drei Klassen');
	assert.equal(s('vier zufällige wörter hier').word, 'stark', 'vier Wörter');
	assert.equal(s('vier zufällige wörter hier').bars, 4);
	// NFC: ein zerlegtes ü zählt als ein Zeichen
	assert.equal(v.validPassphrase('grüngrüngrü'), false);
	assert.equal(v.validPassphrase('grüngrüngrü'.normalize('NFD')), false);
	assert.equal(v.validPassphrase('grüngrüngrün'), true);
	assert.equal(v.validPassphrase(null), false);
	assert.equal(v.vaultErrorText({ code: 'weak' }), 'Die Passphrase braucht mindestens 12 Zeichen.');
});

test('Einrichten verlangt mindestens 12 Zeichen', async () => {
	await code(v.createVault({ uid: UID, passphrase: 'elf Zeichen' }), 'weak');
	await code(v.createVault({ uid: 'kein-uid', passphrase: PASS }), 'form');
});

test('Formprüfung der Blobs und Größen je Feld (Konzept 6.1)', async () => {
	const r = await shared;
	const kid = r.crypt.kid;
	const ok = { v: 1, kid, iv: 'AAAAAAAAAAAAAAAA', ct: 'A'.repeat(22) };
	assert.ok(v.validBlob(ok));
	assert.ok(v.validBlob(ok, kid));
	assert.ok(!v.validBlob(ok, '0000000000000000'));
	for (const bad of [null, {}, { ...ok, v: 2 }, { ...ok, iv: 'AAAA' }, { ...ok, iv: 'AAAAAAAAAAAAAAA=' }, { ...ok, ct: '' }, { ...ok, ct: 'A+B/' + 'A'.repeat(20) }, { ...ok, kid: 'X' }, { coach: 1 }]) {
		assert.equal(v.validBlob(bad), false, JSON.stringify(bad));
	}
	await code(v.decryptField(r.key, kid, UID, 'coach', { coach: 'klartext' }), 'form');
	assert.deepEqual(v.ENC_LIMITS, { coach: 30000, profile: 4000, body_log: 1500000, ex_notes: 30000, tips: 30000, body_more: 1500000, break_notes: 8000 });
	assert.deepEqual(v.SECRET_FIELDS.map(v.encField), ['enc_coach', 'enc_profile', 'enc_body_log', 'enc_ex_notes', 'enc_tips', 'enc_body_more', 'enc_break_notes']);
	await code(v.encryptField(r.key, kid, UID, 'profile', { note: 'x'.repeat(4000) }), 'too_large');
	// Kontodaten-Grenze body_log: 1 MB Klartext passt verschlüsselt (Base64 + GCM ≈ × 1,34)
	const log = Array.from({ length: 14000 }, (_, i) => ({ date: `20${String(10 + (i % 80)).padStart(2, '0')}-01-01`, kg: 80.5, fat: 20.1, waist: 90.5, chest: 100.5 }));
	const json = JSON.stringify(log);
	assert.ok(json.length > 900_000 && json.length <= 1_000_000, String(json.length));
	const big = await v.encryptField(r.key, kid, UID, 'body_log', log);
	assert.ok(JSON.stringify(big).length <= v.ENC_LIMITS.body_log);
	assert.deepEqual(await v.decryptField(r.key, kid, UID, 'body_log', big), log);
	// Stufe 2 (Einheiten) hat hier noch keine Grenze
	assert.ok(v.fitsLimit('session', { ct: 'x'.repeat(5_000_000) }));
});

test('Base64url ohne Auffüllung', () => {
	for (let n = 0; n < 40; n++) {
		const b = v.randomBytes(n);
		const s = v.b64u(b);
		assert.ok(!/[=+/]/.test(s));
		assert.deepEqual(v.fromB64u(s || 'AA').length, n ? n : 1);
		if (n) assert.deepEqual(v.fromB64u(s), b);
	}
	assert.equal(v.b64u(new Uint8Array(12)).length, 16);
	for (const bad of ['', 'A', 'a=b', 'ab+/', null, 3]) assert.throws(() => v.fromB64u(bad), { code: 'form' });
});

test('WebCrypto verfügbar nur im sicheren Kontext', () => {
	assert.equal(v.available(), true, 'Node');
	assert.equal(v.available({ crypto: globalThis.crypto, isSecureContext: true }), true);
	assert.equal(v.available({ crypto: globalThis.crypto, isSecureContext: false }), false);
	assert.equal(v.available({ crypto: { getRandomValues: () => 0 }, isSecureContext: true }), false);
	assert.equal(v.available({}), false);
	assert.equal(v.available(null), false);
	assert.equal(v.vaultErrorText({ code: 'unavailable' }), 'Verschlüsselung ist in diesem Browser nicht verfügbar.');
});

// Kleine IndexedDB im Speicher (nur das, was keyStore nutzt). `clone: false` wirft wie Safari, falls ein CryptoKey nicht
// ablegbar wäre (DataCloneError, synchron aus put). Verbindungen wie im Browser: `deleteDatabase` schickt jeder offenen
// Verbindung `versionchange`, bleibt eine offen, kommt `blocked` und das Löschen wartet, bis die letzte zu ist; eine
// geschlossene Verbindung wirft bei `transaction` einen InvalidStateError.
function fakeIdb({ clone = true, openFails = false } = {}) {
	const dbs = new Map();
	const conns = new Map(); // Name → Set offener Verbindungen
	const waiting = new Map(); // Name → [Lösch-Anfragen]
	const queued = new Map(); // Name → [Öffnen, das hinter einem Löschen wartet]
	const later = (fn) => setTimeout(fn, 0);
	const named = (n) => Object.assign(new Error(n), { name: n });
	const request = (fn) => {
		const r = {};
		later(() => {
			try {
				r.result = fn();
				r.onsuccess?.();
			} catch (e) {
				r.error = e;
				r.onerror?.();
			}
		});
		return r;
	};
	const open = (name) => conns.get(name) || conns.set(name, new Set()).get(name);
	const finishDelete = (name) => {
		const list = waiting.get(name) || [];
		if (!list.length || open(name).size) return;
		waiting.delete(name);
		dbs.delete(name);
		for (const r of list) later(() => r.onsuccess?.());
		for (const run of queued.get(name) || []) later(run);
		queued.delete(name);
	};
	const idb = {
		opened: 0,
		deleted: 0,
		open(name) {
			const r = {};
			const run = () => {
				if (waiting.has(name)) return queued.set(name, [...(queued.get(name) || []), run]);
				if (openFails) {
					r.error = named('InvalidStateError');
					return r.onerror?.();
				}
				idb.opened++;
				const isNew = !dbs.has(name);
				if (isNew) dbs.set(name, { stores: new Map() });
				const data = dbs.get(name);
				const conn = {
					closed: false,
					objectStoreNames: { contains: (n) => data.stores.has(n) },
					createObjectStore: (n) => data.stores.set(n, new Map()),
					close() {
						if (conn.closed) return;
						conn.closed = true;
						open(name).delete(conn);
						finishDelete(name);
					},
					transaction(store, mode) {
						if (conn.closed) throw named('InvalidStateError');
						const map = data.stores.get(store);
						const t = {};
						const done = () => later(() => t.oncomplete?.());
						t.objectStore = () => ({
							get: (k) => {
								done();
								return request(() => map.get(k));
							},
							put: (val, k) => {
								assert.equal(mode, 'readwrite');
								if (!clone) {
									const e = named('DataCloneError');
									later(() => {
										t.error = e;
										t.onabort?.();
									});
									throw e;
								}
								done();
								return request(() => map.set(k, val) && k);
							},
							delete: (k) => {
								done();
								return request(() => map.delete(k) && undefined);
							},
							clear: () => {
								assert.equal(mode, 'readwrite');
								done();
								return request(() => map.clear());
							}
						});
						return t;
					}
				};
				open(name).add(conn);
				r.result = conn;
				if (isNew) r.onupgradeneeded?.();
				r.onsuccess?.();
			};
			later(run);
			return r;
		},
		deleteDatabase(name) {
			idb.deleted++;
			const r = {};
			later(() => {
				if (!dbs.has(name)) return r.onsuccess?.();
				waiting.set(name, [...(waiting.get(name) || []), r]);
				for (const c of [...open(name)]) c.onversionchange?.({});
				if (open(name).size) r.onblocked?.();
				finishDelete(name);
			});
			return r;
		},
		has: (name) => dbs.has(name),
		keys: (name) => [...(dbs.get(name)?.stores.get(VAULT_STORE_NAME)?.keys() || [])],
		// Browser schließt die Verbindungen ohne Ereignis (z. B. nach einem Fehler im Speicher)
		dropAll: (name) => {
			for (const c of open(name)) c.closed = true;
			open(name).clear();
		}
	};
	return idb;
}
const VAULT_STORE_NAME = 'keys';

test('Ablage am Gerät: IndexedDB tl-vault, Store keys, Schlüssel = uid', async () => {
	const r = await shared;
	const idb = fakeIdb();
	const store = v.keyStore({ idb });
	assert.equal(store.persistent, true);
	assert.equal(await store.get(UID), null);
	assert.equal(await store.put(UID, { kid: r.crypt.kid, key: r.key }), true);
	assert.ok(idb.has('tl-vault'));
	// neues Modul-Objekt (Neustart): Schlüssel kommt aus der Datenbank
	const again = v.keyStore({ idb });
	const got = await again.get(UID);
	assert.equal(got.kid, r.crypt.kid);
	assert.equal(got.key, r.key);
	assert.equal(await again.get(OTHER), null);
	await again.remove(UID);
	assert.equal(await v.keyStore({ idb }).get(UID), null);
	// nur nicht extrahierbare Schlüssel
	const { key: ex } = await v.unlockWithPassphrase(r.crypt, UID, PASS, { extractable: true });
	await code(store.put(UID, { kid: r.crypt.kid, key: ex }), 'form');
	await code(store.put('x', { kid: r.crypt.kid, key: r.key }), 'form');
	// Abmelden/Kontowechsel: alles weg
	await store.put(UID, { kid: r.crypt.kid, key: r.key });
	await store.clear();
	assert.equal(idb.deleted, 1);
	assert.ok(!idb.has('tl-vault'));
	assert.equal(await v.keyStore({ idb }).get(UID), null);
	assert.equal(v.VAULT_DB, 'tl-vault');
	assert.equal(v.VAULT_STORE, 'keys');
});

test('Ablage am Gerät: Rückfall in den Speicher ohne IndexedDB bzw. ohne ablegbaren CryptoKey', async () => {
	const r = await shared;
	// ohne IndexedDB (Node, gesperrter Speicher)
	const mem = v.keyStore({ idb: undefined });
	assert.equal(mem.persistent, false);
	assert.equal(await mem.put(UID, { kid: r.crypt.kid, key: r.key }), false);
	assert.equal((await mem.get(UID)).key, r.key);
	await mem.clear();
	assert.equal(await mem.get(UID), null);
	// CryptoKey nicht ablegbar: hält im Speicher, persistent = false (App fragt nach dem Kaltstart neu)
	const idb = fakeIdb({ clone: false });
	const s = v.keyStore({ idb });
	assert.equal(await s.put(UID, { kid: r.crypt.kid, key: r.key }), false);
	assert.equal(s.persistent, false);
	assert.equal((await s.get(UID)).kid, r.crypt.kid);
	assert.equal(await v.keyStore({ idb }).get(UID), null, 'nach dem Neustart weg');
	// Datenbank lässt sich nicht öffnen
	const broken = v.keyStore({ idb: fakeIdb({ openFails: true }) });
	assert.equal(await broken.get(UID), null);
	assert.equal(await broken.put(UID, { kid: r.crypt.kid, key: r.key }), false);
	assert.equal((await broken.get(UID)).key, r.key);
});

test('Ablage am Gerät: clear endet trotz offener Verbindungen anderer Instanzen und Tabs', async () => {
	const r = await shared;
	const entry = { kid: r.crypt.kid, key: r.key };
	const idb = fakeIdb();
	// zweite Modul-Instanz = zweiter Tab derselben Web-App mit eigener offener Verbindung
	const tab2 = await import('../../src/lib/vault.js?tab2');
	const a = v.keyStore({ idb });
	const b = v.keyStore({ idb }); // gleiche Seite: teilt die Verbindung
	const c = tab2.keyStore({ idb });
	assert.equal(await a.put(UID, entry), true);
	assert.equal((await b.get(UID)).kid, r.crypt.kid);
	assert.equal((await c.get(UID)).kid, r.crypt.kid);
	const t0 = Date.now();
	assert.equal(await a.clear(), true, 'die anderen Verbindungen schließen sich bei versionchange');
	assert.ok(Date.now() - t0 < 1000);
	assert.ok(!idb.has('tl-vault'));
	// die anderen Instanzen öffnen danach neu statt mit der geschlossenen Verbindung still null zu liefern
	assert.equal(await b.get(UID), null);
	assert.equal(await c.get(UID), null);
	assert.equal(await c.put(UID, entry), true);
	assert.equal(c.persistent, true);
	assert.equal((await b.get(UID)).kid, r.crypt.kid);
	assert.equal(await c.clear(), true);
	assert.ok(!idb.has('tl-vault'));
});

test('Ablage am Gerät: fremde Verbindung blockiert – clear endet nach der Zeitgrenze, Schlüssel sind schon weg', async () => {
	const r = await shared;
	const idb = fakeIdb();
	const s = v.keyStore({ idb, wait: 30 });
	assert.equal(await s.put(UID, { kid: r.crypt.kid, key: r.key }), true);
	// Verbindung ohne versionchange-Handler (fremder Code, ältere Seite)
	const raw = await new Promise((resolve) => {
		const q = idb.open('tl-vault', 1);
		q.onsuccess = () => resolve(q.result);
	});
	assert.equal(await s.clear(), false);
	assert.deepEqual(idb.keys('tl-vault'), [], 'Inhalt vor dem Löschen geleert');
	assert.ok(idb.has('tl-vault'), 'noch blockiert');
	const later = s.get(UID); // wartet wie im Browser hinter dem angeforderten Löschen
	raw.close();
	await new Promise((res) => setTimeout(res, 5));
	assert.equal(idb.deleted, 1);
	assert.equal(await later, null);
	assert.deepEqual(idb.keys('tl-vault'), [], 'danach leer neu angelegt');
	assert.equal(v.CLEAR_WAIT_MS, 2000);
});

test('Ablage am Gerät: vom Browser geschlossene Verbindung wird ersetzt', async () => {
	const r = await shared;
	const idb = fakeIdb();
	const s = v.keyStore({ idb });
	assert.equal(await s.put(UID, { kid: r.crypt.kid, key: r.key }), true);
	idb.dropAll('tl-vault');
	assert.equal((await s.get(UID)).kid, r.crypt.kid, 'nicht still null');
	idb.dropAll('tl-vault');
	assert.equal(await s.put(OTHER, { kid: r.crypt.kid, key: r.key }), true, 'kein Rückfall in den Speicher');
	assert.equal(s.persistent, true);
	assert.equal(await s.clear(), true);
});

test('Datenexport öffnen: enc_* entschlüsselt in die Klartextfelder, auch body_more (P4-3)', async () => {
	const r = await shared;
	const kid = r.crypt.kid;
	const more = { v: 1, defs: [{ key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 }], hide: [], log: [{ date: '2026-12-01', v: { uwade01: 38 } }] };
	const account = {
		id: UID, e2e_on: true, crypt: r.crypt, body_more: null, body_log: null, coach: null,
		enc_body_more: await v.encryptField(r.key, kid, UID, 'body_more', more),
		enc_body_log: await v.encryptField(r.key, kid, UID, 'body_log', [{ date: '2026-12-01', kg: 80 }]),
		enc_coach: null
	};
	const open = await v.openAccount(account, { key: r.key, kid });
	assert.deepEqual(open.body_more, more);
	assert.deepEqual(open.body_log, [{ date: '2026-12-01', kg: 80 }]);
	assert.equal(open.coach, null);
	assert.equal(Object.keys(open).some((k) => k.startsWith('enc_')), false);
	assert.ok(account.enc_body_more, 'Eingabe unverändert');
	const plainAccount = { id: UID, e2e_on: false, body_more: more };
	assert.equal(await v.openAccount(plainAccount, { key: r.key, kid }), plainAccount);
	// anderes Konto bzw. vertauschtes Feld: nicht still unvollständig
	await code(v.openAccount({ ...account, id: OTHER }, { key: r.key, kid }), 'corrupt');
	await code(v.openAccount({ ...account, enc_body_more: account.enc_body_log }, { key: r.key, kid }), 'corrupt');
});

test('Modul ohne Importe, ohne Netz und ohne Klartext-Ablage', () => {
	assert.ok(!/^\s*import\s/m.test(SRC), 'keine Importe (Browser-Prüfung lädt die Datei direkt)');
	assert.ok(!/fetch\(|XMLHttpRequest|pb\.|localStorage|sessionStorage|console\./.test(SRC), 'kein Netz, kein localStorage, keine Logs');
	assert.ok(!/exportKey\('raw'[^)]*\)[^;]*(localStorage|indexedDB)/.test(SRC));
	// PBKDF2 nur über WebCrypto, Argon2 gibt es dort nicht; keine eigene Kryptografie
	assert.match(SRC, /name: 'PBKDF2', hash: 'SHA-256'/);
	assert.match(SRC, /name: 'HKDF', hash: 'SHA-256'/);
	// Schlüssel mit extractable true nur vorübergehend: generateDek und importDek(…, true)
	assert.equal((SRC.match(/generateKey\(/g) || []).length, 1);
});

test('vaultKey: gelöscht, während er noch geladen wird, taucht er nicht wieder auf (das Gerät bliebe scheinbar entsperrt)', async () => {
	const before = globalThis.indexedDB;
	const { key, crypt } = await v.createVault({ uid: UID, passphrase: PASS, iter: v.KDF_ITER_MIN });
	try {
		for (let steps = 0; steps < 12; steps++) { // so viele Schritte beginnt das Laden nach dem Löschen
			globalThis.indexedDB = fakeIdb();
			await v.keyStore().put(UID, { kid: crypt.kid, key });
			const m = await import(`../../src/lib/vaultKey.js?lauf=${steps}`);
			const dropped = m.dropVaultKey(UID, crypt.kid);
			for (let i = 0; i < steps; i++) await new Promise((r) => setImmediate(r));
			await Promise.all([m.loadVaultKey(UID), dropped]);
			assert.equal(m.vaultKey(UID), null, `${steps} Schritte`);
		}
	} finally {
		globalThis.indexedDB = before;
	}
});
