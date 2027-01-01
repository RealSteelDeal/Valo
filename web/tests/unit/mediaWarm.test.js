import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routineMediaUrls, allMediaUrls, missingMedia, warmMedia, warmCatalog, CATALOG_MAX_FAILS, saveData, missingTitle, WARM_PARALLEL } from '../../src/lib/mediaWarm.js';
import { MEDIA_BY_KEY, MEDIA_BY_ACTIVITY, MEDIA_ITEMS, mediaUrl } from '../../src/lib/media.js';
import { MEDIA_CACHE } from '../../src/lib/swCache.js';

const [keyA, keyB] = Object.keys(MEDIA_BY_KEY);
const activity = Object.keys(MEDIA_BY_ACTIVITY)[0];
const frames = (ref) => MEDIA_ITEMS[ref.dir].frames.map(mediaUrl);

/** Cache-Speicher wie im Browser, nur mit Adressen. */
function storage(have = []) {
	const set = new Set(have);
	return { set, open: async (name) => { assert.equal(name, MEDIA_CACHE); return { keys: async () => [...set].map((u) => ({ url: `https://valo.test${u}` })) }; } };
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

test('missingMedia: eine ältere Fassung (anderes ?v=) gilt als fehlend', async () => {
	assert.deepEqual(await missingMedia(['/media/a.svg?v=2'], storage(['/media/a.svg?v=1'])), ['/media/a.svg?v=2']);
});

test('allMediaUrls: jedes Bild jeder Übung und jedes Geräts genau einmal, keine Fotos', () => {
	const all = allMediaUrls();
	assert.equal(new Set(all).size, all.length);
	assert.ok(all.every((u) => u.startsWith('/media/') && u.includes('?v=')));
	for (const ref of [...Object.values(MEDIA_BY_KEY), ...Object.values(MEDIA_BY_ACTIVITY)]) for (const u of frames(ref)) assert.ok(all.includes(u), u);
});

/** Holt wie der Service Worker: jede Antwort landet im Cache. */
const saving = (st, seen = []) => async (u) => { seen.push(u); st.set.add(u); return { ok: true }; };

test('warmCatalog: holt nur, was fehlt, und hält an, sobald go false liefert', async () => {
	const all = allMediaUrls();
	const seen = [];
	const rest = storage(all.slice(0, -5));
	await warmCatalog({ storage: rest, fetcher: saving(rest, seen) });
	assert.deepEqual(seen.sort(), all.slice(-5).sort());
	seen.length = 0;
	const empty = storage();
	await warmCatalog({ storage: empty, fetcher: saving(empty, seen), go: () => seen.length < 10 });
	assert.equal(seen.length, 10);
	await warmCatalog({ storage: empty, fetcher: () => assert.fail('angehalten'), go: () => false });
});

test('warmCatalog: bleibt nichts im Cache (Speicher voll, kein Netz), hört er nach der Probe auf', async () => {
	let n = 0;
	await warmCatalog({ storage: storage(), fetcher: async () => { n++; return { ok: true }; } });
	assert.equal(n, WARM_PARALLEL);
});

test('warmCatalog: gibt nach wenigen Fehlern auf; ein neuer Aufruf löst den laufenden ab', async () => {
	let n = 0;
	const st = storage();
	const save = saving(st);
	await warmCatalog({ storage: st, fetcher: async (u) => { if (n++ < 10) return save(u); throw new TypeError('Failed to fetch'); } });
	assert.ok(n >= 10 + CATALOG_MAX_FAILS && n < 10 + CATALOG_MAX_FAILS + WARM_PARALLEL, `${n} Anfragen`);
	const slow = storage();
	let old = 0;
	const first = warmCatalog({ storage: slow, fetcher: async (u) => { old++; await new Promise((r) => setTimeout(r, 1)); return saving(slow)(u); } });
	await new Promise((r) => setTimeout(r, 5));
	await warmCatalog({ storage: storage(allMediaUrls()), fetcher: () => assert.fail('nichts zu holen') });
	const at = old;
	await first;
	assert.ok(at > 0 && old <= at + WARM_PARALLEL && old < allMediaUrls().length, `alter Lauf: ${old} Anfragen, ${at} beim Ablösen`);
});
