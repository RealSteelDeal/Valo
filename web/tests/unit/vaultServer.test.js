import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as v from '../../src/lib/vault.js';

// Client (vault.js, F-E1) und Server (Migration *_user_vault.js und Hook backend/vault, F-E2) müssen dieselben
// Felder, Größen und Grenzen kennen, sonst weist der Server ab, was der Client schreibt (oder umgekehrt).
const root = new URL('../../../backend/', import.meta.url);
const migDir = new URL('pb_migrations/', root);
const migFile = readdirSync(migDir).filter((f) => f.endsWith('_user_vault.js'));
const MIG = readFileSync(new URL(migFile[0], migDir), 'utf8');
const GO = readFileSync(new URL('vault/vault.go', root), 'utf8');
const NOTES_MIG = readFileSync(new URL(readdirSync(migDir).find((f) => f.endsWith('_user_break_notes.js')), migDir), 'utf8');

const goConst = (name) => {
	const m = GO.match(new RegExp(`\\b${name}\\s*=\\s*([0-9_]+)`));
	assert.ok(m, `Go-Konstante ${name} fehlt`);
	return Number(m[1].replaceAll('_', ''));
};

test('genau eine Migration *_user_vault.js', () => {
	assert.equal(migFile.length, 1);
});

test('Migration: Größe je enc_* und crypt wie ENC_LIMITS/CRYPT_LIMIT', () => {
	const sizes = Object.fromEntries([...MIG.matchAll(/\["(\w+)",\s*(\d+)\]/g)].map((m) => [m[1], Number(m[2])]));
	// break_notes kam später mit eigener Migration (Pausengrund, 22. 12. 2026)
	for (const m of NOTES_MIG.matchAll(/name: "(enc_\w+)", maxSize: (\d+)/g)) sizes[m[1]] = Number(m[2]);
	assert.equal(sizes.crypt, v.CRYPT_LIMIT);
	for (const f of v.SECRET_FIELDS) assert.equal(sizes[v.encField(f)], v.ENC_LIMITS[f], f);
	// body_more ist seit F-E3 auch in vault.js das sechste geheime Feld (koerper-p4.md 3.2.2), gleiche Grenze wie body_log
	assert.ok(v.SECRET_FIELDS.includes('body_more'));
	assert.equal(sizes.enc_body_more, v.ENC_LIMITS.body_log);
	assert.deepEqual(Object.keys(sizes).filter((k) => k.startsWith('enc_')).sort(), v.SECRET_FIELDS.map(v.encField).sort());
	assert.match(MIG, /BoolField\(\{ name: "e2e_on" \}\)/);
});

test('Hook: break_notes nie als Klartext, auch ohne e2e_on (encryptedOnly)', () => {
	assert.match(GO, /var encryptedOnly = \[\]string\{"break_notes"\}/);
	assert.match(NOTES_MIG, /name: "break_notes", maxSize: 4000/);
});

test('Hook: geheime Felder = SECRET_FIELDS (seit F-E3 mit body_more)', () => {
	const m = GO.match(/var PlainFields = \[\]string\{([^}]*)\}/);
	assert.ok(m, 'PlainFields fehlt');
	const go = [...m[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
	assert.deepEqual([...go].sort(), [...v.SECRET_FIELDS].sort());
});

test('Hook: Grenzen wie vault.js', () => {
	assert.equal(goConst('IterMin'), v.KDF_ITER_MIN);
	assert.equal(goConst('IterMax'), v.KDF_ITER_MAX);
	assert.ok(v.KDF_ITER >= v.KDF_ITER_MIN && v.KDF_ITER <= v.KDF_ITER_MAX);
	assert.equal(goConst('SaltBytes'), v.SALT_BYTES);
	assert.equal(goConst('IVBytes'), v.IV_BYTES);
	assert.match(GO, new RegExp(`Alg\\s*=\\s*"${v.ALG}"`));
	// IV-Text: 12 Byte als Base64url ohne Auffüllung
	assert.equal(goConst('ivChars'), Math.ceil((v.IV_BYTES * 4) / 3));
});
