import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Ende-zu-Ende-Verschlüsselung F-E1 (Konzept freunde-e2e.md 5.5, 5.6, 12): vault.js im echten Browser.
// Statt des Gerätetests F-E0 (vorerst entfallen, Web zuerst) prüft diese Spec im sicheren Kontext der Vorschau
// (127.0.0.1): WebCrypto vorhanden, gleiche Testvektoren wie in Node, ein nicht extrahierbarer CryptoKey übersteht
// in IndexedDB ein Neuladen, Abmelden löscht die Datenbank. Die Seite ist eine leere Hülle auf demselben Ursprung,
// vault.js kommt unverändert aus src/ (das Modul hat keine Importe).
const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));

test.beforeEach(async ({ page }) => {
	await page.route('**/__vault/page.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>vault</title>' }));
	await page.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await page.goto('/__vault/page.html');
});

test('sicherer Kontext, Testvektoren wie in Node', async ({ page }) => {
	const out = await page.evaluate(async (vec) => {
		const v = await import('/__vault/vault.js');
		const hex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
		const fixed = { kid: vec.kid, dekRaw: hex(vec.hex.dek), codeBytes: hex(vec.hex.codeBytes), saltP: hex(vec.hex.saltP), ivP: hex(vec.hex.ivP), saltR: hex(vec.hex.saltR), ivR: hex(vec.hex.ivR) };
		const t0 = performance.now();
		const r = await v.createVault({ uid: vec.uid, passphrase: vec.passphrase, now: vec.crypt.created, fixed });
		const ms = performance.now() - t0;
		const dek = await v.importDek(hex(vec.hex.dek));
		const blobs = [];
		for (const f of vec.fields) blobs.push(await v.encryptField(dek, vec.kid, vec.uid, f.field, f.value, { iv: hex(f.ivHex) }));
		const { key } = await v.unlockWithPassphrase(vec.crypt, vec.uid, vec.passphrase.normalize('NFD'));
		const viaCode = await v.unlockWithCode(vec.crypt, vec.uid, vec.code.toLowerCase());
		let wrong = '';
		try {
			await v.unlockWithPassphrase(vec.crypt, vec.uid, 'falsche passphrase 1');
		} catch (e) {
			wrong = e.code;
		}
		return {
			secure: isSecureContext,
			available: v.available(),
			crypt: r.crypt,
			code: r.code,
			blobs,
			plain: await v.decryptField(key, vec.kid, vec.uid, 'coach', vec.fields[0].blob),
			plainCode: await v.decryptField(viaCode.key, vec.kid, vec.uid, 'tips', vec.fields[4].blob),
			extractable: key.extractable,
			wrong,
			ms
		};
	}, VEC);
	expect(out.secure).toBe(true);
	expect(out.available).toBe(true);
	expect(out.crypt).toEqual(VEC.crypt);
	expect(out.code).toBe(VEC.code);
	expect(out.blobs).toEqual(VEC.fields.map((f) => f.blob));
	expect(out.plain).toEqual(VEC.fields[0].value);
	expect(out.plainCode).toEqual(VEC.fields[4].value);
	expect(out.extractable).toBe(false);
	expect(out.wrong).toBe('wrong_passphrase');
	// Messwert für das Protokoll (eine PBKDF2-Ableitung mit 600 000 Runden plus HKDF); Ziel am Gerät < 1,5 s (G)
	test.info().annotations.push({ type: 'pbkdf2', description: `${Math.round(out.ms)} ms für createVault` });
	expect(out.ms).toBeLessThan(15_000);
});

test('nicht extrahierbarer Schlüssel übersteht in IndexedDB ein Neuladen; clear löscht die Datenbank', async ({ page }) => {
	const first = await page.evaluate(async () => {
		const v = await import('/__vault/vault.js');
		const r = await v.createVault({ uid: 'abc123def456ghi', passphrase: 'vier zufällige wörter hier' });
		const store = v.keyStore();
		const saved = await store.put('abc123def456ghi', { kid: r.crypt.kid, key: r.key });
		const blob = await v.encryptField(r.key, r.crypt.kid, 'abc123def456ghi', 'profile', { height_cm: 180 });
		return { saved, persistent: store.persistent, kid: r.crypt.kid, blob };
	});
	expect(first.saved).toBe(true);
	expect(first.persistent).toBe(true);

	await page.reload();
	const second = await page.evaluate(async ({ kid, blob }) => {
		const v = await import('/__vault/vault.js');
		const store = v.keyStore();
		const got = await store.get('abc123def456ghi');
		const value = await v.decryptField(got.key, kid, 'abc123def456ghi', 'profile', blob);
		let exported = 'ja';
		try {
			await crypto.subtle.exportKey('raw', got.key);
		} catch {
			exported = 'nein';
		}
		const before = (await indexedDB.databases()).map((d) => d.name);
		await store.clear();
		const after = (await indexedDB.databases()).map((d) => d.name);
		const gone = await v.keyStore().get('abc123def456ghi');
		return { kid: got.kid, value, exported, extractable: got.key.extractable, before, after, gone };
	}, first);
	expect(second.kid).toBe(first.kid);
	expect(second.value).toEqual({ height_cm: 180 });
	expect(second.extractable).toBe(false);
	expect(second.exported).toBe('nein');
	expect(second.before).toContain('tl-vault');
	expect(second.after).not.toContain('tl-vault');
	expect(second.gone).toBeNull();
});
