import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { STORAGE, FIXED_KEYS, SCOPES, STORES, entryFor, storageGroups } from '../../src/lib/storageInfo.js';
import { DEVICE_KEYS } from '../../src/lib/account.js';

// Freunde-Paket F3 (Konzept 3.7 Punkt 7, D21): Die Tabelle „Auf deinem Gerät“ auf /datenschutz kennt jeden Speicher.
const SRC = new URL('../../src/', import.meta.url).pathname;
function files(dir) {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		return statSync(p).isDirectory() ? files(p) : /\.(js|svelte|html)$/.test(f) ? [p] : [];
	});
}
const sources = files(SRC).map((p) => ({ p, src: readFileSync(p, 'utf8') }));
// Namen mit tl-, die kein Speicher sind: Ereignis der Darstellung (Startskript), HKDF-Kennung des Wiederherstellungscodes.
const NOT_STORAGE = new Set(['tl-mode', 'tl-recovery-v1']);

test('jeder tl-*-Schlüssel und jedes Präfix im Code steht in der Liste', () => {
	const found = new Map();
	for (const { p, src } of sources) {
		// Zeichenketten in ' bzw. ` (CSS-Klassen stehen in "…" und class=); ein Präfix endet mit ':' oder vor ${
		for (const m of src.matchAll(/['`](tl-[a-z0-9_:-]+)(?:['`]|\$\{)/g)) if (!NOT_STORAGE.has(m[1])) found.set(m[1], p);
		// Kontofelder: userField('<feld>') speichert unter tl-<feld>
		for (const m of src.matchAll(/userField\('([a-z_]+)'/g)) found.set(`tl-${m[1]}`, p);
	}
	assert.ok(found.size >= 30, `nur ${found.size} Schlüssel gefunden`);
	for (const [key, p] of found) assert.ok(entryFor(key), `${key} (${p.replace(SRC, '')}) fehlt in storageInfo.js`);
	// keine Leiche: jeder tl-Eintrag kommt im Code vor (Präfix als Anfang, tl-appearance-css über DEVICE_KEYS)
	for (const e of STORAGE.filter((x) => x.key.startsWith('tl-'))) {
		assert.ok([...found.keys()].some((k) => (e.prefix ? k.startsWith(e.key) : k === e.key)), `${e.key} kommt im Code nicht vor`);
	}
});

test('Gerätedaten stimmen mit DEVICE_KEYS überein, Kontodaten sind keine', () => {
	const device = STORAGE.filter((e) => e.key.startsWith('tl-') && e.scope === 'geraet' && e.store === 'local').map((e) => e.key).sort();
	assert.deepEqual(device, [...DEVICE_KEYS].sort());
	for (const e of STORAGE.filter((x) => x.scope === 'konto')) assert.ok(!DEVICE_KEYS.has(e.key), e.key);
	// sessionStorage überlebt das Abmelden nicht über den Tab hinaus und steht nicht in DEVICE_KEYS
	assert.equal(entryFor('tl-update-reload').store, 'session');
	const upd = readFileSync(join(SRC, 'lib/appUpdate.js'), 'utf8');
	assert.match(upd, /RELOAD_KEY = 'tl-update-reload'/);
	assert.match(upd, /storage = globalThis\.sessionStorage/);
});

test('feste Einträge: Anmeldung, Caches des Service Workers, Datei der Puls-Aufzeichnung', () => {
	for (const k of FIXED_KEYS) assert.ok(STORAGE.some((e) => e.key === k), k);
	assert.match(entryFor('pocketbase_auth').purpose, /E-Mail/);
	assert.equal(entryFor('pocketbase_auth').scope, 'konto');
	// Namen wie im Code
	assert.match(readFileSync(join(SRC, 'service-worker.js'), 'utf8'), /const CACHE = `\$\{PREFIX\}\$\{version\}`/);
	const swCache = readFileSync(join(SRC, 'lib/swCache.js'), 'utf8');
	assert.match(swCache, /PREFIX = 'shell-'/);
	assert.match(swCache, /MEDIA_CACHE = 'media'/);
	assert.ok(entryFor('shell-abc123'));
	const swift = readFileSync(new URL('../../ios/App/App/HeartRateRecorder.swift', import.meta.url), 'utf8');
	assert.ok(swift.includes('hr-recording.json'));
	assert.ok(readFileSync(new URL('../../node_modules/pocketbase/dist/pocketbase.es.mjs', import.meta.url), 'utf8').includes('pocketbase_auth'));
});

test('jeder Eintrag vollständig, Gruppen decken alles ab', () => {
	for (const e of STORAGE) {
		assert.ok(e.scope in SCOPES && e.store in STORES, e.key);
		assert.ok(e.purpose.length > 10 && e.until.length > 3, e.key);
		assert.ok(!/currentColor|localStorage|undefined/.test(e.purpose + e.until), e.key);
	}
	assert.equal(new Set(STORAGE.map((e) => e.key)).size, STORAGE.length);
	const groups = storageGroups();
	const shown = STORAGE.filter((e) => !e.planned);
	assert.equal(groups.reduce((n, g) => n + g.items.length, 0), shown.length);
});

test('vorbereitete Speicher erscheinen erst, wenn eine Funktion sie anlegt (F-E1, seit F-E4 keiner mehr)', () => {
	// tl-vault (IndexedDB, vault.js) legt seit F-E4 die Seite „Verschlüsselung“ an (Einrichten, Entsperren): auf /datenschutz.
	const planned = STORAGE.filter((e) => e.planned).map((e) => e.key);
	assert.deepEqual(planned, []);
	const vault = entryFor('tl-vault');
	assert.equal(vault.store, 'idb');
	assert.equal(vault.scope, 'konto');
	assert.ok(!DEVICE_KEYS.has('tl-vault'));
	assert.ok(storageGroups().some((g) => g.items.some((e) => e.key === 'tl-vault')));
	// Wer vault.js bzw. vaultKey.js importiert: Seit F-E3 lesen `userField` und `vaultKey` den Schlüssel und das Abmelden
	// löscht `tl-vault`; P4-7: photoCrypt.js (Umschlag je Foto) und photos.js (liest den Schlüssel); F4: exportData.js
	// (entschlüsselt den Datenexport über openAccount); F-E4/F-E5: vaultSetup.js (Einrichten, Entsperren, Passphrase und
	// Code ändern, Schlüssel neu, Zurücksetzen); die Seite /einstellungen/sicherheit und ihre Bausteine holen die reinen
	// Hilfen (Stärke, Code-Blöcke) seit F-E5 über vaultSetup.js.
	const users = sources.filter(({ src }) => /from '[^']*\/vault(Key)?(\.js)?'/.test(src)).map((u) => u.p.replace(SRC, ''));
	assert.deepEqual(users.sort(), ['lib/account.js', 'lib/exportData.js', 'lib/photoCrypt.js', 'lib/photos.js', 'lib/userField.js', 'lib/vaultKey.js', 'lib/vaultSetup.js']);
	// Schlüssel anlegen bzw. ablegen nur über vaultSetup.js (einziger Weg der Oberfläche)
	const writers = sources.filter(({ p, src }) => !/lib\/vault(Key)?\.js$/.test(p) && /\b(createVault|unlockWithPassphrase|unlockWithCode|setVaultKey|keyStore)\b/.test(src));
	assert.deepEqual(writers.map((u) => u.p.replace(SRC, '')), ['lib/vaultSetup.js']);
});
