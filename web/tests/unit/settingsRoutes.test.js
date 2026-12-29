import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { SETTINGS_PAGES, settingsTarget } from '../../src/lib/settingsRoutes.js';
import { switchWord, pulseState, notifyState, NOTIFY_WORD, MODE_WORD } from '../../src/lib/settingsRows.js';
import { DEPTH_PATHS } from '../../src/lib/depth.js';

const SRC = new URL('../../src/', import.meta.url);
const read = (f) => readFileSync(new URL(f, SRC), 'utf8');
const walk = (dir) => readdirSync(new URL(dir, SRC), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}${e.name}/`) : [`${dir}${e.name}`]));

test('Einstellungen: jede Seite gibt es, sie hat Titel und Zurück, und alle bis auf „Farben“ stehen in der Liste', () => {
	const list = read('routes/einstellungen/+page.svelte');
	for (const p of SETTINGS_PAGES) {
		const f = `routes${p}/+page.svelte`;
		assert.ok(existsSync(new URL(f, SRC)), p);
		assert.match(read(f), /<PageHeader title=[^>]*back="\/einstellungen/, p);
		assert.ok(DEPTH_PATHS.includes(p), `${p} in depth.js`);
		if (p !== '/einstellungen/darstellung/farben') assert.ok(list.includes(`href="${p}"`), `${p} in der Liste`);
	}
});

test('Einstellungen: alle Anker der früheren Seite führen auf eine Seite, die es gibt; fremde Anker nicht', () => {
	const old = ['koerperprofil', 'scheiben', 'studio', 'puls', 'pulsgurt', 'health-puls', 'mitteilungen', 'darstellung', 'tipps', 'erfolge', 'anmeldung', 'verschluesselung', 'konto-loeschen', 'datenschutz', 'daten', 'freunde'];
	for (const id of old) {
		const [path, anchor] = settingsTarget(`#${id}`).split('#');
		assert.ok(SETTINGS_PAGES.includes(path), id);
		if (anchor) assert.match(walk(`routes${path}/`).concat(['lib/HrImportSettings.svelte', 'lib/JsonExport.svelte']).map(read).join('\n'), new RegExp(`id="${anchor}"`), id);
	}
	for (const x of ['', '#', '#gibt-es-nicht', '#constructor', null, undefined]) assert.equal(settingsTarget(x), null);
});

test('Einstellungen: kein Link in der App zeigt noch auf einen Anker der früheren Seite', () => {
	for (const f of [...walk('lib/'), ...walk('routes/')].filter((f) => /\.(js|svelte)$/.test(f) && f !== 'lib/settingsRoutes.js')) assert.doesNotMatch(read(f), /\/einstellungen#/, f);
});

test('Stand je Zeile: ein Wort', () => {
	assert.deepEqual([switchWord(true, true), switchWord(true, false), switchWord(false, true), switchWord(false, false)], ['An', 'Teils an', 'Teils an', 'Aus']);
	assert.deepEqual([pulseState({ belt: true, health: true }), pulseState({ belt: true }), pulseState({ health: true }), pulseState({})], ['An', 'Gurt an', 'Health an', 'Aus']);
	assert.equal(MODE_WORD.auto, 'Automatisch');
	const on = { support: 'ok', perm: 'granted', enabled: true, fresh: false };
	assert.equal(notifyState(on), 'on');
	assert.equal(notifyState({ ...on, enabled: false, fresh: true }), 'fresh');
	assert.equal(notifyState({ ...on, enabled: false }), 'off');
	assert.equal(notifyState({ ...on, enabled: false, fresh: true, lost: true }), 'lost');
	assert.equal(notifyState({ ...on, lost: true }), 'on');
	assert.equal(notifyState({ ...on, perm: 'denied', lost: true }), 'blocked');
	assert.equal(notifyState({ ...on, perm: 'denied' }), 'blocked');
	assert.equal(notifyState({ ...on, support: 'install' }), 'install');
	assert.equal(notifyState({ ...on, support: 'none' }), 'none');
	for (const k of ['on', 'fresh', 'lost', 'off', 'blocked', 'install', 'none']) assert.ok(NOTIFY_WORD[k]);
});
