import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHOTOS } from '../../src/lib/stockPhotos.data.js';
import { PHOTO_CREDITS, PHOTO_LICENSE } from '../../src/lib/stockPhotos.credits.js';
import { heroPhoto, heroSet, heroSrcs, routinePhoto, placePhoto, pausePhoto, pauseSrcs, siblingSrcs, photoGroup, photoSrc } from '../../src/lib/stockPhotos.js';
import { photoDevice, plannedDevice } from '../../src/lib/photoTurn.js';
import { ACTIVITIES } from '../../src/lib/cardio.js';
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
		assert.ok(p.bytes < 120_000, `${key}: ${p.bytes} Byte, zu groß (in selection.json "quality" senken)`);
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

// Lukas 31. 12. 2026: dunkle Fotos lassen auf der Heute-Karte kaum erkennen, wer trainiert. `light` misst das Skript.
test('Stockfotos: Ausdauer-Fotos der Heute-Karte sind hell genug', () => {
	for (const [key, s] of Object.entries(SUMS)) {
		assert.ok(Number.isFinite(s.light), key);
		if (key.startsWith('hero_ausdauer_')) assert.ok(s.light >= 60, `${key}: Helligkeit ${s.light}, mindestens 60`);
	}
});

const keyOf = (p) => Object.keys(PHOTOS).find((k) => PHOTOS[k] === p);
const poolOf = (kind, sex) => Object.keys(PHOTOS).filter((k) => k.startsWith(`hero_${kind}_${sex}_`));

test('Stockfotos: je Art und Geschlecht mindestens zehn Fotos für den Wechsel (Lukas 19. 12. 2026), je Routinen-Art ein festes', () => {
	for (const kind of ['kraft', 'ausdauer']) {
		for (const sex of ['f', 'm']) assert.ok(poolOf(kind, sex).length >= 10, `${kind}/${sex}: ${poolOf(kind, sex).length}`);
		for (const sex of ['f', 'm', '']) assert.ok(routinePhoto(kind, sex), `Routine ${kind}/${sex}`);
	}
	for (const key of ['login', 'willkommen', 'verlauf_leer']) assert.ok(placePhoto(key), key);
});

test('Stockfotos: jedes Ausdauer-Foto nennt sein Gerät, Kraft-Fotos keins', () => {
	const devices = new Set(ACTIVITIES.map((a) => photoDevice(a.key)));
	for (const p of SEL.photos.filter((x) => x.key.startsWith('hero_'))) {
		if (p.key.startsWith('hero_ausdauer_')) {
			assert.ok(devices.has(p.device), `${p.key}: Gerät ${p.device}`);
			assert.equal(PHOTOS[p.key].device, p.device, p.key);
		} else assert.equal(p.device, undefined, p.key);
	}
});

test('Heute-Karte, Schritt 1, Zusammenfassung: nach jeder Einheit das nächste Foto, passend zu Art und Geschlecht', () => {
	assert.equal(heroPhoto('kraft', 'f', { turn: 3 }), heroPhoto('kraft', 'f', { turn: 3 }));
	assert.notEqual(heroPhoto('kraft', 'f', { turn: 3 }), heroPhoto('kraft', 'f', { turn: 4 }));
	assert.match(keyOf(heroPhoto('kraft', 'f', { turn: 0 })), /^hero_kraft_f_/);
	assert.match(keyOf(heroPhoto('ausdauer', 'm', { turn: 0 })), /^hero_ausdauer_m_/);
	// Ein ganzer Durchlauf zeigt jedes Foto des Pools genau einmal
	for (const [kind, sex] of [['kraft', 'f'], ['kraft', 'm'], ['ausdauer', 'f'], ['ausdauer', 'm']]) {
		const n = poolOf(kind, sex).length;
		const seen = new Set(Array.from({ length: n }, (_, t) => heroPhoto(kind, sex, { turn: t })));
		assert.equal(seen.size, n, `${kind}/${sex}`);
	}
	// Ohne Angabe: Frau und Mann wechseln sich ab, und über zwei Durchläufe kommt jedes Foto beider Pools vor (auch bei
	// gerader Poolgröße); unbekannte Art zählt als Kraft; ohne Zähler das erste Foto
	assert.deepEqual([0, 1].map((t) => keyOf(heroPhoto('kraft', '', { turn: t })).split('_')[2]).sort(), ['f', 'm']);
	for (const device of ['', 'rad', 'laufen']) {
		const want = new Set(['f', 'm'].flatMap((x) => poolOf('ausdauer', x).filter((k) => !device || PHOTOS[k].device === device)));
		const seen = new Set(Array.from({ length: 2 * want.size }, (_, t) => keyOf(heroPhoto('ausdauer', '', { turn: t, device }))));
		assert.deepEqual([...seen].sort(), [...want].sort(), `ohne Angabe, ${device || 'alle'}`);
	}
	assert.match(keyOf(heroPhoto('egal', 'm')), /^hero_kraft_m_1$/);
});

test('Ausdauer-Foto passt zum Gerät, ohne passendes Foto aus dem ganzen Pool', () => {
	for (const sex of ['f', 'm']) {
		for (const device of ['laufband', 'crosstrainer', 'rad', 'rudern', 'stepper', 'gehen', 'laufen']) {
			const fit = poolOf('ausdauer', sex).filter((k) => PHOTOS[k].device === device);
			assert.ok(fit.length, `${sex}: kein Foto für ${device}`);
			const shown = new Set(Array.from({ length: 6 }, (_, t) => keyOf(heroPhoto('ausdauer', sex, { turn: t, device }))));
			for (const k of shown) assert.equal(PHOTOS[k].device, device, `${sex}/${device}: ${k}`);
			assert.equal(shown.size, Math.min(6, fit.length), `${sex}/${device}: wechselt`);
		}
		assert.match(keyOf(heroPhoto('ausdauer', sex, { turn: 0, device: 'schwimmen' })), /^hero_ausdauer_/);
		// Kraft kennt kein Gerät
		assert.equal(heroPhoto('kraft', sex, { turn: 2, device: 'rad' }), heroPhoto('kraft', sex, { turn: 2 }));
	}
});

test('Zähler: ungültige Werte zählen als 0, nach dem Speichern eins weiter', async () => {
	const store = new Map();
	globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
	try {
		const { photoTurn, nextPhotoTurn, PHOTO_TURN } = await import('../../src/lib/photoTurn.js');
		assert.equal(photoTurn(), 0);
		for (const bad of ['-1', 'abc', '1.5', '']) {
			store.set(PHOTO_TURN, bad);
			assert.equal(photoTurn(), 0, bad);
		}
		store.set(PHOTO_TURN, '4');
		nextPhotoTurn();
		assert.equal(photoTurn(), 5);
	} finally {
		delete globalThis.localStorage;
	}
});

test('Gerät für das Foto: Laufband gehen und laufen gleich, geplant aus dem ersten Ausdauer-Hauptteil', () => {
	assert.equal(photoDevice('laufband_gehen'), 'laufband');
	assert.equal(photoDevice('laufband_laufen'), 'laufband');
	assert.equal(photoDevice('rad'), 'rad');
	assert.equal(photoDevice(undefined), '');
	const blocks = [
		{ id: 'warm', type: 'cardio', cardio: { role: 'warm', activity: 'rad' } },
		{ id: 'kraft', type: 'sets' },
		{ id: 'cardio', type: 'cardio', cardio: { role: 'main', activity: 'laufband_laufen' } }
	];
	assert.equal(plannedDevice(blocks), 'laufband');
	assert.equal(plannedDevice(blocks.slice(0, 2)), 'rad');
	assert.equal(plannedDevice([{ id: 'kraft', type: 'sets' }]), '');
	assert.equal(plannedDevice(undefined), '');
});

test('Stockfotos: nicht im Vorab-Cache, sondern wie Übungsbilder beim ersten Ansehen', () => {
	assert.ok(isMediaPath('/fotos/login.webp'));
	assert.deepEqual(precacheFiles(['/fotos/login.webp', '/icon.svg']), ['/icon.svg']);
});

test('Datenschutz: zu jedem Foto nach Geschlecht lädt die App dieselbe Wahl für die anderen Geschlechter mit', () => {
	for (const kind of ['kraft', 'ausdauer']) {
		for (const opts of [{ turn: 0 }, { turn: 7 }, { turn: 3, device: 'crosstrainer' }, { turn: 5, device: 'laufband' }]) {
			const set = heroSet(kind, opts);
			const srcs = heroSrcs(kind, opts);
			assert.ok(srcs.includes(set.f.src) && srcs.includes(set.m.src));
			assert.ok(srcs.length <= 4);
			// Wer auch immer schaut (Frau, Mann, ohne Angabe): das gezeigte Foto steckt in denselben Anfragen
			for (const sex of ['f', 'm', '']) assert.ok(srcs.includes(heroPhoto(kind, sex, opts).src), `${kind}/${sex}`);
		}
		const all = ['f', 'm', ''].map((s) => routinePhoto(kind, s).src);
		for (const s of ['f', 'm', '']) {
			const own = routinePhoto(kind, s);
			assert.deepEqual([own.src, ...siblingSrcs(own)].sort(), [...all].sort());
		}
	}
	assert.deepEqual(siblingSrcs(placePhoto('login')), []);
	assert.deepEqual(siblingSrcs(null), []);
});

test('Pausen-Karte: Foto je Geschlecht, beide Adressen gehen immer mit', () => {
	assert.equal(keyOf(pausePhoto('f')), 'pause_f');
	assert.equal(keyOf(pausePhoto('m', { turn: 3 })), 'pause_m');
	assert.deepEqual([0, 1].map((turn) => keyOf(pausePhoto('', { turn }))).sort(), ['pause_f', 'pause_m']);
	for (const sex of ['f', 'm', '']) assert.deepEqual(photoGroup(pausePhoto(sex), pauseSrcs()), [...pauseSrcs()].sort());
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

test('photoGroup und photoSrc: alle Varianten in fester Reihenfolge, erst dann das sichtbare Foto (KRYPT-03)', () => {
	const groups = ['f', 'm', ''].map((sex) => photoGroup(routinePhoto('kraft', sex)));
	assert.equal(groups[0].length, 3);
	assert.deepEqual(groups[1], groups[0]);
	assert.deepEqual(groups[2], groups[0]);
	assert.deepEqual(photoGroup(null), []);
	const asked = [];
	const had = globalThis.Image;
	globalThis.Image = class { set src(v) { asked.push(v); } };
	try {
		const attrs = {};
		const node = { getAttribute: (k) => attrs[k] ?? null, removeAttribute: (k) => delete attrs[k], set src(v) { asked.push('node:' + v); attrs.src = v; } };
		const own = routinePhoto('kraft', 'f');
		const act = photoSrc(node, { photo: own });
		assert.deepEqual(asked, [...groups[0], 'node:' + own.src]);
		act.update({ photo: own });
		assert.equal(asked.length, 4, 'gleiches Foto: nichts neu');
		act.update({ photo: null });
		assert.equal(attrs.src, undefined);
	} finally {
		globalThis.Image = had;
	}
});
