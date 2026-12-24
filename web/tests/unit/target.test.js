import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeTarget, hashId } from '../../src/lib/target.js';

test('safeTarget: eigene Pfade bleiben, mit Suche und Anker', () => {
	assert.equal(safeTarget('/plan'), '/plan');
	assert.equal(safeTarget('/einstellungen?x=1#daten'), '/einstellungen?x=1#daten');
	assert.equal(safeTarget('/'), '/');
});

test('safeTarget: fremde Herkunft, Rückstrich und leere Angabe führen auf Start (GEGEN-08)', () => {
	for (const z of ['//fremd.example', '/\\fremd.example', '/\\/fremd.example', 'https://fremd.example/', 'javascript:alert(1)', 'plan', '', null, undefined, '/\t/fremd.example']) {
		assert.equal(safeTarget(z), '/', String(z));
	}
});

test('safeTarget: der Bildschirm selbst ist nie Ziel, auch nicht über Umwege im Pfad', () => {
	assert.equal(safeTarget('/einwilligung'), '/');
	assert.equal(safeTarget('/einwilligung?ziel=/'), '/');
	assert.equal(safeTarget('/plan/../einwilligung'), '/');
	assert.equal(safeTarget('/einwilligungen'), '/einwilligungen');
});

test('hashId: Anker lesen, kaputt kodiert ergibt leer (GEGEN-09)', () => {
	assert.equal(hashId('#daten'), 'daten');
	assert.equal(hashId('#konto-l%C3%B6schen'), 'konto-löschen');
	assert.equal(hashId('#%'), '');
	assert.equal(hashId(''), '');
});
