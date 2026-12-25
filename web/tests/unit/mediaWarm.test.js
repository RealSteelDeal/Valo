import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routineMediaUrls, missingMedia, warmMedia, saveData, missingTitle, WARM_PARALLEL } from '../../src/lib/mediaWarm.js';
import { MEDIA_BY_KEY, MEDIA_BY_ACTIVITY, MEDIA_ITEMS, mediaUrl } from '../../src/lib/media.js';
import { MEDIA_CACHE } from '../../src/lib/swCache.js';

const [keyA, keyB] = Object.keys(MEDIA_BY_KEY);
const activity = Object.keys(MEDIA_BY_ACTIVITY)[0];
const frames = (ref) => MEDIA_ITEMS[ref.dir].frames.map(mediaUrl);

/** Cache-Speicher wie im Browser, nur mit Adressen. */
function storage(have = []) {
	const set = new Set(have);
	return { set, open: async (name) => { assert.equal(name, MEDIA_CACHE); return { match: async (u) => (set.has(u) ? {} : undefined) }; } };
}

test('routineMediaUrls: ganze Folge je Übung der Routine, ohne Dubletten, nichts aus dem übrigen Katalog', () => {
	const blocks = [{ items: [{ key: keyA }, { key: keyA }, { key: 'gibt_es_nicht' }] }];
	const urls = routineMediaUrls(blocks);
	assert.deepEqual(urls, [...new Set(frames(MEDIA_BY_KEY[keyA]))]);
	assert.ok(urls.every((u) => u.startsWith('/media/') && u.includes('?v=')));
	assert.ok(!urls.some((u) => frames(MEDIA_BY_KEY[keyB]).includes(u)) || MEDIA_BY_KEY[keyA].dir === MEDIA_BY_KEY[keyB].dir);
	assert.deepEqual(routineMediaUrls([]), []);
	assert.deepEqual(routineMediaUrls(null), []);
});

test('routineMediaUrls: Ausdauer-Block mit geplantem Gerät, bei „Gerät nach Wahl“ das zuletzt genutzte', () => {
	const want = frames(MEDIA_BY_ACTIVITY[activity]);
	assert.deepEqual(routineMediaUrls([{ cardio: { role: 'main', activity }, items: [] }]), want);
	assert.deepEqual(routineMediaUrls([{ cardio: { role: 'main', activity: '' }, items: [] }], { cardio: activity }), want);
	assert.deepEqual(routineMediaUrls([{ cardio: { role: 'warm', activity: '' }, items: [] }], { warm: activity }), want);
	assert.deepEqual(routineMediaUrls([{ cardio: { role: 'warm', activity: '' }, items: [] }], { cardio: activity }), []);
	assert.deepEqual(routineMediaUrls([{ cardio: { role: 'main', activity: 'gehen' }, items: [] }]), [], 'draußen hat kein Bild');
});

test('missingMedia: nur was im Bilder-Cache fehlt; ohne Cache-Speicher fehlt nichts', async () => {
	assert.deepEqual(await missingMedia(['/media/a.svg?v=1', '/media/b.svg?v=1'], storage(['/media/a.svg?v=1'])), ['/media/b.svg?v=1']);
	assert.deepEqual(await missingMedia(['/media/a.svg?v=1'], undefined), []);
	assert.deepEqual(await missingMedia(['/media/a.svg?v=1'], { open: async () => { throw new Error('gesperrt'); } }), []);
});

test('warmMedia: holt nur Fehlendes, höchstens drei zugleich, zählt Fehler ohne abzubrechen', async () => {
	const urls = Array.from({ length: 8 }, (_, i) => `/media/x${i}.svg?v=1`);
	const seen = [];
	let running = 0;
	let peak = 0;
	const fetcher = async (u) => {
		seen.push(u);
		peak = Math.max(peak, ++running);
		await new Promise((r) => setTimeout(r, 1));
		running--;
		if (u.includes('x3')) throw new TypeError('Failed to fetch');
		return { ok: !u.includes('x5') };
	};
	const left = await warmMedia(urls, { storage: storage([urls[0], urls[1]]), fetcher });
	assert.deepEqual(seen.sort(), urls.slice(2));
	assert.equal(left, 2);
	assert.ok(peak <= WARM_PARALLEL, `gleichzeitig ${peak}`);
	assert.equal(await warmMedia(urls, { storage: storage(urls), fetcher: () => assert.fail('nichts zu holen') }), 0);
});

test('Datensparmodus und Text der Hinweiszeile', () => {
	assert.equal(saveData({ connection: { saveData: true } }), true);
	assert.equal(saveData({ connection: {} }), false);
	assert.equal(saveData({}), false);
	assert.equal(missingTitle(1), '1 Bild für heute fehlt noch');
	assert.equal(missingTitle(4), '4 Bilder für heute fehlen noch');
});

test('routineMediaUrls: in der Einheit gewählte Geräte kommen dazu (25. 12. 2026), ohne Dubletten', () => {
	const want = frames(MEDIA_BY_ACTIVITY[activity]);
	assert.deepEqual(routineMediaUrls([], {}, [activity, '', undefined, activity]), want);
	assert.deepEqual(routineMediaUrls([{ cardio: { role: 'main', activity }, items: [] }], {}, [activity]), want);
	assert.deepEqual(routineMediaUrls([{ items: [{ key: keyA }] }], {}, ['gehen']), [...new Set(frames(MEDIA_BY_KEY[keyA]))]);
});
