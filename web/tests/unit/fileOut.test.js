import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { saveMode, saveFile, NO_FILE_WAY, fileOutMode } from '../../src/lib/fileOut.js';

const file = new File(['a;b'], 'valo.csv', { type: 'text/csv' });
const sharing = { canShare: () => true, share: async () => {} };

test('Sichern: im Browser Download, in der iPhone-App Teilen-Blatt bzw. kein Weg (SW-05)', () => {
	assert.equal(saveMode(file, { nav: {}, native: false }), 'download');
	assert.equal(saveMode(file, { nav: sharing, native: false }), 'download', 'im Browser bleibt „Herunterladen“ ein Download');
	assert.equal(saveMode(file, { nav: sharing, native: true }), 'share');
	assert.equal(saveMode(file, { nav: {}, native: true }), null);
	assert.equal(saveMode(file, { nav: { canShare: () => { throw new Error('alt'); } }, native: true }), null);
	assert.equal(fileOutMode(file, { nav: sharing, native: false }), 'share', 'Teilen-Einstiege unverändert');
});

test('saveFile: Blob wird zur Datei mit Namen; Ergebnis je Weg', async () => {
	const got = [];
	const download = (f, name) => got.push(['download', name, f instanceof File]);
	assert.equal(await saveFile(new Blob(['x'], { type: 'text/plain' }), 'code.txt', { nav: {}, native: false, download }), 'downloaded');
	assert.deepEqual(got, [['download', 'code.txt', true]]);
	let shared;
	const nav = { canShare: () => true, share: async ({ files }) => { shared = files[0]; } };
	assert.equal(await saveFile(new Blob(['x'], { type: 'text/plain' }), 'code.txt', { nav, native: true, download }), 'shared');
	assert.equal(shared.name, 'code.txt');
	assert.equal(shared.type, 'text/plain');
	assert.equal(got.length, 1, 'in der App kein Download');
	const abort = { canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } };
	assert.equal(await saveFile(file, 'valo.csv', { nav: abort, native: true, download }), 'aborted');
	assert.equal(await saveFile(file, 'valo.csv', { nav: {}, native: true, download }), 'none');
	// anderer Fehler als ein Abbruch: weiterwerfen, der Aufrufer zeigt SHARE_FAILED
	const broken = { canShare: () => true, share: async () => { throw new Error('NotAllowedError'); } };
	await assert.rejects(saveFile(file, 'valo.csv', { nav: broken, native: true, download }));
	assert.equal(got.length, 1);
	assert.match(NO_FILE_WAY, /training\.schuetters\.at/);
});

test('Kein Download an saveFile vorbei: Komponenten rufen downloadBlob/downloadCsv nicht direkt', () => {
	for (const name of ['DataExport', 'JsonExport', 'RecoveryCode']) {
		const src = readFileSync(new URL(`../../src/lib/${name}.svelte`, import.meta.url), 'utf8');
		assert.ok(!/downloadBlob|downloadCsv/.test(src), name);
		assert.match(src, /saveFile/, name);
		assert.match(src, /SHARE_FAILED/, `${name}: Fehler beim Teilen eigens`);
	}
	// Teilen-Sheet der Einheit: „Bild sichern“ (Download) nicht in der iPhone-App
	assert.match(readFileSync(new URL('../../src/lib/ShareSheet.svelte', import.meta.url), 'utf8'), /\{#if canDownload\}<button[^>]*onclick=\{save\}/);
});
