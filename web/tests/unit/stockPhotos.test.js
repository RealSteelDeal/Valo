import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHOTOS } from '../../src/lib/stockPhotos.data.js';
import { PHOTO_CREDITS, PHOTO_LICENSE } from '../../src/lib/stockPhotos.credits.js';
import { heroPhoto, routinePhoto, placePhoto, siblingSrcs, weekIndex } from '../../src/lib/stockPhotos.js';
import { isMediaPath, precacheFiles } from '../../src/lib/swCache.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const DIR = join(root, 'static/fotos');
const SEL = JSON.parse(readFileSync(join(root, 'scripts/stockphotos/selection.json'), 'utf8'));
const LIC = readFileSync(join(DIR, 'LICENSES.md'), 'utf8');
const SUMS = JSON.parse(readFileSync(join(root, 'scripts/stockphotos/checksums.json'), 'utf8'));

test('Stockfotos: jede Datei existiert, Prüfsumme passt, keine Datei ohne Eintrag', () => {
	assert.deepEqual(Object.keys(PHOTOS).sort(), SEL.photos.map((p) => p.key).sort());
	assert.deepEqual(Object.keys(PHOTO_CREDITS).sort(), Object.keys(PHOTOS).sort());
	for (const [key, photo] of Object.entries(PHOTOS)) {
		const p = { ...photo, ...PHOTO_CREDITS[key], ...SUMS[key] };
		const file = join(DIR, `${key}.webp`);
		assert.ok(existsSync(file), key);
		const buf = readFileSync(file);
		assert.equal(createHash('sha256').update(buf).digest('hex'), p.sha256, `${key}: neu erzeugen (node scripts/stockphotos.mjs)`);
		assert.equal(p.src, `/fotos/${key}.webp?v=${p.sha256.slice(0, 10)}`);
		assert.ok(p.bytes < 120_000, `${key}: ${p.bytes} Byte, zu groß`);
	}
	const files = readdirSync(DIR).filter((f) => f !== 'LICENSES.md');
	assert.deepEqual(files.sort(), Object.keys(PHOTOS).map((k) => `${k}.webp`).sort());
});

test('Stockfotos: nur Unsplash-Lizenz, jeder Nachweis mit Fotograf und Seite in LICENSES.md', () => {
	assert.equal(PHOTO_LICENSE.url, 'https://unsplash.com/license');
	for (const p of SEL.photos) {
		assert.match(p.page, /^https:\/\/unsplash\.com\/photos\//, p.key);
		assert.ok(p.creator && p.title, p.key);
		assert.ok(!/plus\.unsplash/.test(p.page), `${p.key}: Unsplash+ ist nicht frei`);
		assert.ok(LIC.includes(`\`${p.key}.webp\``) && LIC.includes(p.creator) && LIC.includes(p.page), p.key);
		assert.deepEqual([PHOTO_CREDITS[p.key].creator, PHOTO_CREDITS[p.key].page], [p.creator, p.page], p.key);
	}
});

test('Stockfotos: je Art und Geschlecht mindestens vier Fotos für den Wochenwechsel, je Routinen-Art ein festes', () => {
	for (const kind of ['kraft', 'ausdauer']) {
		for (const sex of ['f', 'm']) {
			assert.ok(Object.keys(PHOTOS).filter((k) => k.startsWith(`hero_${kind}_${sex}_`)).length >= 4, `${kind}/${sex}`);
		}
		for (const sex of ['f', 'm', '']) assert.ok(routinePhoto(kind, sex), `Routine ${kind}/${sex}`);
	}
	for (const key of ['login', 'willkommen', 'verlauf_leer']) assert.ok(placePhoto(key), key);
});

test('Heute-Karte: gleiche Woche gleiches Foto, nächste Woche ein anderes, passend zu Art und Geschlecht', () => {
	const mo = new Date(2026, 11, 14, 8), so = new Date(2026, 11, 20, 22), next = new Date(2026, 11, 21, 8);
	assert.equal(weekIndex(mo), weekIndex(so));
	assert.equal(weekIndex(next), weekIndex(mo) + 1);
	assert.equal(heroPhoto('kraft', 'f', mo), heroPhoto('kraft', 'f', so));
	assert.notEqual(heroPhoto('kraft', 'f', mo), heroPhoto('kraft', 'f', next));
	const key = (p) => Object.keys(PHOTOS).find((k) => PHOTOS[k] === p);
	assert.match(key(heroPhoto('kraft', 'f', mo)), /^hero_kraft_f_/);
	assert.match(key(heroPhoto('ausdauer', 'm', mo)), /^hero_ausdauer_m_/);
	// Vier Wochen hintereinander: vier verschiedene Fotos
	const four = new Set([0, 1, 2, 3].map((i) => heroPhoto('ausdauer', 'f', new Date(2026, 11, 14 + 7 * i))));
	assert.equal(four.size, 4);
	// Ohne Angabe: Frau und Mann wechseln sich wöchentlich ab; unbekannte Art zählt als Kraft
	const sexes = new Set([0, 1].map((i) => key(heroPhoto('kraft', '', new Date(2026, 11, 14 + 7 * i))).split('_')[2]));
	assert.deepEqual([...sexes].sort(), ['f', 'm']);
	assert.match(key(heroPhoto('egal', 'm', mo)), /^hero_kraft_m_/);
});

test('Stockfotos: nicht im Vorab-Cache, sondern wie Übungsbilder beim ersten Ansehen', () => {
	assert.ok(isMediaPath('/fotos/login.webp'));
	assert.deepEqual(precacheFiles(['/fotos/login.webp', '/icon.svg']), ['/icon.svg']);
});

test('Heute-Karte ohne Geschlecht: über acht Wochen kommen alle acht Fotos von Kraft vor', () => {
	const seen = new Set();
	const start = new Date(2026, 11, 14);
	for (let i = 0; i < 8; i++) seen.add(heroPhoto('kraft', '', new Date(start.getTime() + i * 7 * 86400000)).src);
	assert.equal(seen.size, 8);
});

test('Datenschutz: zu jedem Foto nach Geschlecht lädt die App dasselbe Foto der anderen Geschlechter mit', () => {
	const now = new Date(2026, 11, 18);
	for (const kind of ['kraft', 'ausdauer']) {
		const f = heroPhoto(kind, 'f', now);
		const m = heroPhoto(kind, 'm', now);
		assert.deepEqual(siblingSrcs(f), [m.src]);
		assert.deepEqual(siblingSrcs(m), [f.src]);
		const all = ['f', 'm', ''].map((s) => routinePhoto(kind, s).src);
		for (const s of ['f', 'm', '']) {
			const own = routinePhoto(kind, s);
			assert.deepEqual([own.src, ...siblingSrcs(own)].sort(), [...all].sort());
		}
	}
	assert.deepEqual(siblingSrcs(placePhoto('login')), []);
	assert.deepEqual(siblingSrcs(null), []);
});

test('Anmeldefoto: app.html lädt genau die aktuelle Datei früh (LCP), sonst lädt der Browser sie doppelt', () => {
	const html = readFileSync(join(root, 'src/app.html'), 'utf8');
	const urls = [...html.matchAll(/'(\/fotos\/[^']+)'/g)].map((m) => m[1]);
	assert.deepEqual(urls, [PHOTOS.login.src]);
});

test('Anmeldefoto: eigenes kleines Modul stimmt mit den Fotodaten überein', async () => {
	const { LOGIN_PHOTO } = await import('../../src/lib/stockPhotos.login.js');
	assert.deepEqual(LOGIN_PHOTO, PHOTOS.login);
});
