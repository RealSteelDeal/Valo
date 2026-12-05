import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import {
	stripMetadata, hasMetadata, fitSize, thumbCrop, MAX_EDGE, THUMB_W, THUMB_H, MAX_FILE_BYTES, MAX_THUMB_BYTES, PHOTO_LIMIT, POSES,
	canUploadPlain, photosAvailable, mergePhotos, photoSummary, shortDate, defaultPair, pickPair, orderPair, photoFileNames, groupsOf,
	validPhotoDate, enqueuePhoto, flushPhotos, flushPhotosIfWaiting, changePendingPhoto, retryPendingPhoto, transientError, photoLimitReached, waitingText, photoForm, rejectText, fetchPhotoBlob, fileToken,
	forgetFileToken, shareFiles, PhotoError, PHOTO_ERRORS, PHOTO_STORAGE, PHOTO_PRIVATE, PHOTO_EMPTY
} from '../../src/lib/photos.js';
import { setPhotoStore, readPhotoQueue, onPhotoQueue, pendingPhotoCount, clearPhotoQueue, idbStore } from '../../src/lib/photoQueue.js';
import { clearAccountData, accountCleared } from '../../src/lib/account.js';

// ——— JPEG-Bytes zum Prüfen (erzeugt, kein echtes Foto) ———
const seg = (marker, payload) => {
	const p = typeof payload === 'string' ? [...Buffer.from(payload, 'latin1')] : payload;
	return [0xff, marker, (p.length + 2) >> 8, (p.length + 2) & 0xff, ...p];
};
const SOI = [0xff, 0xd8];
const APP0 = seg(0xe0, 'JFIF\0\x01\x01\0\0\x01\0\x01\0\0');
const ICC = seg(0xe2, 'ICC_PROFILE\0\x01\x01xyz');
const DQT = seg(0xdb, [0, ...Array(64).fill(1)]);
const SOS = seg(0xda, [1, 1, 0, 0, 0x3f, 0]);
const SCAN = [0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd0, 0x78]; // gestopftes 0xFF und ein Restart-Marker
const EOI = [0xff, 0xd9];
const jpeg = (...head) => Uint8Array.from([...SOI, ...head.flat(), ...DQT, ...SOS, ...SCAN, ...EOI]);
const EXIF = seg(0xe1, 'Exif\0\0MM\0*\0\0\0\x08GPS');
const XMP = seg(0xe1, 'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>');
const XMP_EXT = seg(0xe1, 'http://ns.adobe.com/xmp/extension/\0abc');
const IPTC = seg(0xed, 'Photoshop 3.0\x008BIM');
const OTHER_APP1 = seg(0xe1, 'anders\0');
const markers = (b) => {
	const out = [];
	for (let i = 2; i + 4 <= b.length && b[i] === 0xff;) {
		const m = b[i + 1];
		out.push(m);
		if (m === 0xda) break;
		i += 2 + ((b[i + 2] << 8) | b[i + 3]);
	}
	return out;
};

test('hasMetadata wie HasMetadata in backend/photos/jpeg.go', () => {
	assert.equal(hasMetadata(jpeg(APP0)), false, 'ohne');
	assert.equal(hasMetadata(jpeg(APP0, ICC)), false, 'ICC-Profil ist kein Metadatum');
	assert.equal(hasMetadata(jpeg(APP0, EXIF)), true, 'Exif');
	assert.equal(hasMetadata(jpeg(XMP)), true, 'XMP');
	assert.equal(hasMetadata(jpeg(XMP_EXT)), true, 'XMP-Erweiterung');
	assert.equal(hasMetadata(jpeg(IPTC)), true, 'IPTC');
	assert.equal(hasMetadata(jpeg(seg(0xed, 'x'))), true, 'APP13 ohne Kennung');
	assert.equal(hasMetadata(jpeg(OTHER_APP1)), false, 'APP1 ohne Kennung');
	assert.equal(hasMetadata(Uint8Array.from([0xff, 0xd8, 0xff, ...jpeg(APP0).slice(2)])), false, 'Füllbyte');
	// eingebettet hinter den Bilddaten (z. B. Mehrbild-Datei mit eigenen Exif-Daten)
	const embedded = Uint8Array.from([...jpeg(APP0).slice(0, -2), ...SOI, ...EXIF, ...EOI]);
	assert.equal(hasMetadata(embedded), true, 'eingebettetes Exif');
	assert.equal(hasMetadata(Uint8Array.from([...jpeg(APP0).slice(0, -2), ...IPTC, ...EOI])), true, 'eingebettetes IPTC');
	// Unlesbares gilt auf dem Gerät als Treffer (lieber abbrechen als hochladen)
	assert.equal(hasMetadata(Buffer.from('GIF89a')), true);
	assert.equal(hasMetadata(jpeg(APP0).slice(0, 20)), true);
});

test('stripMetadata entfernt Exif, XMP und IPTC im Kopf und lässt den Rest', () => {
	const src = jpeg(APP0, EXIF, ICC, XMP, XMP_EXT, IPTC, OTHER_APP1);
	const out = stripMetadata(src);
	assert.equal(hasMetadata(out), false);
	assert.deepEqual(markers(out), [0xe0, 0xe2, 0xe1, 0xdb, 0xda], 'JFIF, ICC, fremdes APP1, Tabellen, Bilddaten bleiben');
	assert.deepEqual([...out.slice(-SCAN.length - 2)], [...SCAN, ...EOI], 'Bilddaten unverändert');
	assert.equal(out.length, src.length - EXIF.length - XMP.length - XMP_EXT.length - IPTC.length);
	const clean = jpeg(APP0);
	assert.deepEqual(stripMetadata(clean), clean, 'ohne Metadaten byte-gleich');
	assert.throws(() => stripMetadata(Buffer.from('kein Bild')), (e) => e instanceof PhotoError && e.message === PHOTO_ERRORS.format);
	// eingebettete Metadaten entfernt stripMetadata nicht – die Prüfung danach bricht ab (3.4.1 Schritt 4)
	const embedded = Uint8Array.from([...jpeg(APP0).slice(0, -2), ...SOI, ...EXIF, ...EOI]);
	assert.equal(hasMetadata(stripMetadata(embedded)), true);
});

test('Zielgrößen: 1600 px lange Kante, Vorschaubild 360 × 480 mittig zugeschnitten', () => {
	assert.equal(MAX_EDGE, 1600);
	assert.deepEqual([THUMB_W, THUMB_H], [360, 480]);
	assert.deepEqual(fitSize(6000, 8000), { width: 1200, height: 1600 });
	assert.deepEqual(fitSize(4032, 3024), { width: 1600, height: 1200 });
	assert.deepEqual(fitSize(800, 600), { width: 800, height: 600 }, 'nie vergrößert');
	assert.deepEqual(fitSize(1, 5000), { width: 1, height: 1600 });
	assert.throws(() => fitSize(0, 10), PhotoError);
	assert.deepEqual(thumbCrop(3000, 4000), { sx: 0, sy: 0, sw: 3000, sh: 4000 }, 'schon 3 : 4');
	assert.deepEqual(thumbCrop(4000, 3000), { sx: 875, sy: 0, sw: 2250, sh: 3000 }, 'quer: Mitte');
	assert.deepEqual(thumbCrop(1000, 4000), { sx: 0, sy: 1334, sw: 1000, sh: 1333 }, 'sehr hoch: Mitte');
});

test('Grenzen und Ansichten wie Migration und Hook', () => {
	const mig = readFileSync(new URL('../../../backend/pb_migrations/1797523200_body_photos.js', import.meta.url), 'utf8');
	assert.match(mig, new RegExp(`name: "file",[^}]*maxSize: ${MAX_FILE_BYTES}`));
	assert.match(mig, new RegExp(`name: "thumb",[^}]*maxSize: ${MAX_THUMB_BYTES}`));
	assert.match(mig, new RegExp(`values: \\[${POSES.map((p) => `"${p.key}"`).join(', ')}\\]`));
	assert.match(mig, /name: "width",[^}]*max: 2048/);
	const go = readFileSync(new URL('../../../backend/photos/photos.go', import.meta.url), 'utf8');
	assert.match(go, new RegExp(`MaxPhotos\\s+= ${PHOTO_LIMIT}\\b`));
	assert.ok(MAX_EDGE <= 2048);
});

test('Wer: bis P4-7 nur Bestandskonten ohne Verschlüsselung', () => {
	const old = { id: 'u1', created: '2025-11-27 09:00:00.000Z' };
	assert.equal(canUploadPlain(old), true);
	assert.equal(canUploadPlain({ ...old, e2e_on: true }), false);
	assert.equal(canUploadPlain({ id: 'u2', created: '2026-12-05 09:00:00.000Z' }), false);
	assert.equal(canUploadPlain(null), false);
	assert.equal(photosAvailable, canUploadPlain);
});

test('Liste: Server und Warteschlange, neueste zuerst, wartende ersetzen gleiche client_id', () => {
	const server = [
		{ id: 'a', client_id: 'c1', date: '2026-10-01', pose: 'vorne', created: '2026-10-01 10:00:00Z' },
		{ id: 'b', client_id: 'c2', date: '2026-11-01', pose: 'vorne', created: '2026-11-01 10:00:00Z' },
		{ id: 'c', client_id: 'c3', date: '2026-11-01', pose: 'seite', created: '2026-11-01 11:00:00Z' }
	];
	const queue = [{ client_id: 'c2', date: '2026-11-02', pose: 'vorne' }, { client_id: 'c9', date: '2026-12-01', pose: 'hinten', error: 'x' }];
	const list = mergePhotos(server, queue);
	assert.deepEqual(list.map((p) => p.key), ['q:c9', 'q:c2', 'c', 'a']);
	assert.equal(list[0].pending, true);
	assert.equal(list[0].error, 'x');
	assert.equal(list.at(-1).rec, server[0]);

	assert.equal(photoSummary(list, '2026-12-05'), '4 Fotos · seit Oktober');
	assert.equal(photoSummary(list.slice(0, 1), '2027-01-02'), '1 Foto · seit Dezember 2026');
	assert.equal(photoSummary([], '2026-12-05'), '');
	assert.equal(shortDate('2026-10-01', '2026-12-05'), '1.10.');
	assert.equal(shortDate('2025-10-01', '2026-12-05'), '1.10.25');

	assert.deepEqual(defaultPair(list), ['a', 'q:c9'], 'ältestes und neuestes');
	assert.equal(defaultPair(list.slice(0, 1)), null);
	assert.deepEqual(pickPair(['a', 'q:c9'], 'c'), ['q:c9', 'c'], 'das zuerst gewählte fällt heraus');
	assert.deepEqual(pickPair(['a', 'q:c9'], 'a'), ['a', 'q:c9'], 'gewähltes bleibt');
	assert.deepEqual(orderPair(['q:c9', 'a'], list).map((p) => p.key), ['a', 'q:c9'], 'links älter');

	assert.equal(validPhotoDate('2026-12-05', '2026-12-05'), true);
	assert.equal(validPhotoDate('2026-12-06', '2026-12-05'), false, 'nicht in der Zukunft');
	assert.equal(validPhotoDate('2026-02-30', '2026-12-05'), false);
	assert.equal(validPhotoDate('', '2026-12-05'), false);
});

test('Sichern: Dateinamen eindeutig, Gruppen zu 10, Teilen-Blatt oder Download', async () => {
	const list = [{ date: '2026-10-01', pose: 'vorne' }, { date: '2026-10-01', pose: 'vorne' }, { date: '2026-10-01', pose: 'seite' }];
	assert.deepEqual(photoFileNames(list), ['trainingslog-foto-2026-10-01-vorne.jpg', 'trainingslog-foto-2026-10-01-vorne-2.jpg', 'trainingslog-foto-2026-10-01-seite.jpg']);
	assert.deepEqual(groupsOf([...Array(23).keys()]).map((g) => g.length), [10, 10, 3]);
	assert.deepEqual(groupsOf([]), []);

	const files = [{ name: 'a.jpg' }];
	let shared = null;
	const nav = { canShare: () => true, share: async (d) => { shared = d; } };
	assert.equal(await shareFiles(files, { nav }), 'shared');
	assert.equal(shared.files, files);
	assert.equal(await shareFiles(files, { nav: { canShare: () => true, share: async () => { throw Object.assign(new Error(), { name: 'AbortError' }); } } }), 'aborted');

	const clicked = [];
	const doc = { body: { append() {} }, createElement: () => ({ click() { clicked.push(this.download); }, remove() {} }) };
	const origUrl = URL.createObjectURL;
	URL.createObjectURL = () => 'blob:x';
	try {
		assert.equal(await shareFiles([new Blob(['x']), new Blob(['y'])].map((b, i) => Object.assign(b, { name: `f${i}.jpg` })), { nav: {}, doc }), 'downloaded');
	} finally {
		URL.createObjectURL = origUrl;
	}
	assert.deepEqual(clicked, ['f0.jpg', 'f1.jpg']);
});

test('Abruf mit Datei-Token: einmal neu bei abgelaufenem Token, kein Token in einem <img src>', async () => {
	const origGet = pb.files.getToken;
	let n = 0;
	pb.files.getToken = async () => `t${++n}`;
	forgetFileToken();
	try {
		const urls = [];
		const fetchFn = async (url) => { urls.push(url); return url.includes('token=t1') ? { ok: false, status: 404 } : { ok: true, blob: async () => 'BLOB' }; };
		const rec = { id: 'r1', collectionId: 'pbc_body_photos', collectionName: 'body_photos', thumb: 'v.jpg', file: 'f.jpg' };
		assert.equal(await fetchPhotoBlob(rec, 'thumb', { fetchFn }), 'BLOB');
		assert.equal(urls.length, 2);
		assert.match(urls[1], /\/api\/files\/pbc_body_photos\/r1\/v\.jpg\?token=t2/);
		assert.equal(await fileToken(false, Date.now()), 't2', 'gemerkt');
		assert.equal(await fileToken(false, Date.now() + 200e3), 't3', 'nach Ablauf neu');
		await assert.rejects(fetchPhotoBlob(rec, 'file', { fetchFn: async () => ({ ok: false, status: 404 }) }), (e) => e.message === PHOTO_ERRORS.load);
		await assert.rejects(fetchPhotoBlob(rec, 'file', { fetchFn: async () => { throw new TypeError('offline'); } }), PhotoError);
		// Seite und Hilfen setzen Bilder nur als Object-URL
		const page = readFileSync(new URL('../../src/routes/koerper/fotos/+page.svelte', import.meta.url), 'utf8');
		assert.doesNotMatch(page, /getURL|token=/);
	} finally {
		pb.files.getToken = origGet;
		forgetFileToken();
	}
});

// ——— Warteschlange mit In-Memory-Speicher (kein fake-indexeddb) ———
function memStore() {
	const m = new Map();
	return { m, dropped: 0, exists: async () => m.size > 0, all: async () => [...m.values()].map((x) => ({ ...x })), get: async (id) => (m.has(id) ? { ...m.get(id) } : undefined), put: async (x) => void m.set(x.client_id, { ...x }), remove: async (id) => void m.delete(id), async drop() { this.dropped++; m.clear(); return true; } };
}
const bytes = (n) => new Uint8Array(n).buffer;
const PHOTO = { date: '2026-12-01', pose: 'vorne', file: bytes(10), thumb: bytes(4), width: 1200, height: 1600 };
let store;
let created;
function login(record = { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', created: '2025-11-27 09:00:00.000Z' }) {
	pb.authStore.save('token', record);
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	localStorage.setItem('tl-owner', record.id);
}
function server({ create, find } = {}) {
	created = [];
	pb.collection = (name) => {
		assert.equal(name, 'body_photos');
		return {
			create: create ?? (async (form) => { const r = { id: `p${created.length}`, client_id: form.get('client_id') }; created.push(form); return r; }),
			getFirstListItem: find ?? (async () => { throw Object.assign(new Error('nf'), { status: 404 }); })
		};
	};
}
beforeEach(() => {
	store = memStore();
	setPhotoStore(store);
	localStorage.clear();
	login();
	server();
});

test('Ablegen und hochladen: multipart mit allen Feldern, danach aus der Warteschlange', async () => {
	const seen = [];
	const off = onPhotoQueue((u) => seen.push(u?.id ?? null));
	const id = await enqueuePhoto(PHOTO);
	assert.equal((await readPhotoQueue()).length, 1);
	assert.equal(await pendingPhotoCount(), 1);
	await flushPhotos();
	assert.equal((await readPhotoQueue()).length, 0);
	assert.equal(created.length, 1);
	const f = created[0];
	for (const [k, v] of Object.entries({ user: 'u1', client_id: id, date: '2026-12-01', pose: 'vorne', width: '1200', height: '1600' })) assert.equal(f.get(k), v, k);
	assert.equal(f.get('file').type, 'image/jpeg');
	assert.equal(f.get('file').name, 'photo.jpg', 'neutraler Name');
	assert.equal(f.get('thumb').size, 4);
	assert.ok(seen.includes('p0'), 'Seite erfährt den neuen Datensatz');
	off();
});

test('Abgerissene Antwort bzw. 400 wegen client_id: wiederfinden statt doppelt anlegen', async () => {
	const id = await enqueuePhoto(PHOTO);
	server({
		create: async () => { throw Object.assign(new Error('lost'), { status: 200, originalError: { bodyLost: true, status: 200 } }); },
		find: async (filter) => { assert.equal(filter, `client_id="${id}"`); return { id: 'gefunden', client_id: id }; }
	});
	await flushPhotos();
	assert.equal((await readPhotoQueue()).length, 0);

	await enqueuePhoto(PHOTO);
	server({ create: async () => { throw Object.assign(new Error('dup'), { status: 400 }); }, find: async () => ({ id: 'x' }) });
	await flushPhotos();
	assert.equal((await readPhotoQueue()).length, 0);
});

test('Offline bleibt wartend; abgewiesen bleibt mit Fehlertext; nie unter einem anderen Konto', async () => {
	const id = await enqueuePhoto(PHOTO);
	server({ create: async () => { throw Object.assign(new Error('net'), { status: 0 }); } });
	await flushPhotos();
	const [q] = await readPhotoQueue();
	assert.equal(q.error, '', 'Netzfehler ist kein Fehler am Foto');

	server({ create: async () => { throw Object.assign(new Error('meta'), { status: 400, response: { data: { file: { code: 'photo_meta' } } } }); } });
	await flushPhotos();
	assert.equal((await readPhotoQueue())[0].error, 'Vom Server abgewiesen: Foto enthält Metadaten.');
	assert.equal(rejectText({ response: { data: { file: { code: 'photo_limit' } } } }), PHOTO_ERRORS.limit);
	await changePendingPhoto(id, {}); // eine Änderung setzt die Abweisung zurück
	assert.equal((await readPhotoQueue())[0].error, '');

	server();
	localStorage.setItem('tl-owner', 'anderes');
	await flushPhotos();
	assert.equal(created.length, 0, 'Warteschlange gehört dem Besitzer in tl-owner');

	localStorage.setItem('tl-owner', 'u1');
	login({ id: 'u1', created: '2025-11-27 09:00:00.000Z', e2e_on: true });
	await flushPhotos();
	assert.equal(created.length, 0, 'mit Verschlüsselung erst ab P4-7');
	login({ id: 'u3', created: '2026-12-05 09:00:00.000Z' });
	await flushPhotos();
	assert.equal(created.length, 0, 'neues Konto: wartet');

	login();
	await flushPhotosIfWaiting();
	assert.equal(created.length, 1);
	assert.equal((await readPhotoQueue()).length, 0);
});

test('Wartendes ändern und löschen, nicht während des Uploads', async () => {
	const id = await enqueuePhoto(PHOTO);
	await changePendingPhoto(id, { date: '2026-11-30', pose: 'seite' });
	assert.deepEqual((await readPhotoQueue()).map((x) => [x.date, x.pose]), [['2026-11-30', 'seite']]);
	let release;
	server({ create: () => new Promise((r) => (release = () => r({ id: 'p', client_id: id }))) });
	const run = flushPhotos();
	await new Promise((r) => setTimeout(r, 0));
	await assert.rejects(changePendingPhoto(id, null), /busy/);
	release();
	await run;
	await assert.rejects(changePendingPhoto(id, null), /missing/);

	const id2 = await enqueuePhoto(PHOTO);
	await changePendingPhoto(id2, null);
	assert.equal(await pendingPhotoCount(), 0);
});

test('Abgewiesen: kein zweiter Upload bei jedem Auslöser, erst nach Änderung bzw. „Erneut versuchen“', async () => {
	const id = await enqueuePhoto(PHOTO);
	let posts = 0;
	const reject = (code) => async () => { posts++; throw Object.assign(new Error(code), { status: 400, response: { data: { user: { code } } } }); };
	server({ create: reject('photo_limit') });
	await flushPhotos();
	assert.equal(posts, 1);
	assert.equal((await readPhotoQueue())[0].error, PHOTO_ERRORS.limit);
	await flushPhotos();
	await flushPhotosIfWaiting();
	await flushPhotos();
	assert.equal(posts, 1, 'App-Start, Vordergrund, „online“: kein neuer Upload von bis zu 3 MB');
	await changePendingPhoto(id, { pose: 'seite' });
	await flushPhotos();
	assert.equal(posts, 2, 'nach einer Änderung einmal');
	server({ create: reject('photo_plain') });
	await retryPendingPhoto(id);
	assert.equal(posts, 3);
	assert.equal((await readPhotoQueue())[0].error, 'Vom Server abgewiesen: Fotos nur verschlüsselt.');
	await flushPhotos();
	assert.equal(posts, 3);
	server();
	await retryPendingPhoto(id);
	assert.equal(created.length, 1, '„Erneut versuchen“ lädt hoch');
	assert.equal(await pendingPhotoCount(), 0);
});

test('Vorübergehende Fehler (5xx, 401, 429) wie ohne Netz: kein Fehler am Foto, Abbruch', async () => {
	for (const status of [503, 500, 401, 429, 408]) assert.equal(transientError({ status }), true, String(status));
	for (const status of [400, 403, 404, 413]) assert.equal(transientError({ status }), false, String(status));
	assert.equal(transientError({ status: 0 }), true);
	await enqueuePhoto(PHOTO);
	await enqueuePhoto({ ...PHOTO, date: '2026-11-30' });
	let posts = 0;
	server({ create: async () => { posts++; throw Object.assign(new Error('wartung'), { status: 503 }); } });
	await flushPhotos();
	assert.equal(posts, 1, 'bricht nach dem ersten ab');
	assert.deepEqual((await readPhotoQueue()).map((x) => x.error), ['', '']);
});

test('Löschen bzw. Ändern während ein Upload startet: altes Foto wird nicht hochgeladen', async () => {
	const id = await enqueuePhoto(PHOTO);
	// verzögerter Speicher: das Lesen in changePendingPhoto wartet, währenddessen startet der Upload
	let release;
	const gate = new Promise((r) => (release = r));
	const get = store.get;
	let first = true;
	store.get = async (k) => { if (first) { first = false; await gate; } return get(k); };
	const del = changePendingPhoto(id, null);
	const run = flushPhotos();
	await new Promise((r) => setTimeout(r, 0));
	release();
	await del;
	await run;
	assert.equal(created.length, 0, 'gelöschtes Foto landet nicht am Server');
	assert.equal(await pendingPhotoCount(), 0);

	const id2 = await enqueuePhoto(PHOTO);
	let release2;
	const gate2 = new Promise((r) => (release2 = r));
	first = true;
	store.get = async (k) => { if (first) { first = false; await gate2; } return get(k); };
	server({ create: async () => { throw Object.assign(new Error('net'), { status: 0 }); } });
	const change = changePendingPhoto(id2, { date: '2026-11-29', pose: 'hinten' });
	const run2 = flushPhotos();
	await new Promise((r) => setTimeout(r, 0));
	server();
	release2();
	await change;
	await run2;
	await (async () => { for (let i = 0; i < 5 && created.length === 0; i++) await new Promise((r) => setTimeout(r, 0)); })();
	await flushPhotos(); // wartet einen nachgeschobenen Durchlauf ab
	assert.equal(created.length, 1, 'geänderter Stand wird danach hochgeladen');
	assert.equal(created[0].get('pose'), 'hinten');
	assert.equal(created[0].get('date'), '2026-11-29');
	store.get = get;
});

test('Grenze 500 und Zeilen ohne Serverstand', () => {
	const q = [{ client_id: 'a', date: '2026-12-01', pose: 'vorne' }];
	const srv = Array.from({ length: PHOTO_LIMIT - 1 }, (_, i) => ({ id: `s${i}`, client_id: `s${i}`, date: '2026-10-01', pose: 'vorne' }));
	assert.equal(photoLimitReached(srv, []), false);
	assert.equal(photoLimitReached(srv, q), true);
	assert.equal(photoLimitReached([...srv.slice(1), { id: 'x', client_id: 'a', date: '2026-12-01' }], q), false, 'wartendes mit gleicher client_id zählt einmal');
	assert.equal(photoLimitReached(null, q, PHOTO_LIMIT - 1), true, 'ohne Netz: zuletzt bekannte Anzahl plus Warteschlange');
	assert.equal(photoLimitReached(null, q, null), false, 'unbekannt: der Server entscheidet');
	assert.equal(waitingText(0), '');
	assert.equal(waitingText(1), '1 Foto wartet');
	assert.equal(waitingText(3), '3 Fotos warten');
});

test('Formular und Kontodaten: Abmelden bzw. Kontowechsel löschen die Warteschlange', async () => {
	const form = photoForm({ client_id: 'c', date: '2026-12-01', pose: 'hinten', file: bytes(3), thumb: bytes(2), width: 10, height: 20 }, 'u1');
	assert.deepEqual([...form.keys()], ['user', 'client_id', 'date', 'pose', 'width', 'height', 'file', 'thumb']);
	await enqueuePhoto(PHOTO);
	clearAccountData();
	assert.equal(await accountCleared(), true);
	assert.equal(store.dropped, 1);
	assert.equal(await pendingPhotoCount(), 0);
	assert.equal(await clearPhotoQueue(), true);
});

test('IndexedDB fehlt: Warteschlange leer, kein Absturz', async () => {
	const s = idbStore('tl-photos', null);
	assert.equal(await s.exists(), false);
	assert.equal(await s.drop(), true);
	setPhotoStore(s);
	assert.deepEqual(await readPhotoQueue(), []);
	await assert.rejects(enqueuePhoto(PHOTO));
});

test('Texte ehrlich nach Stufe 0 und Datenschutz: Fotos nie in Mitteilungen, CSV, Health, Tipps', () => {
	assert.match(PHOTO_STORAGE, /unverschlüsselt am Server/);
	assert.doesNotMatch(PHOTO_STORAGE.replace(/unverschlüsselt/g, ''), /verschlüsselt/);
	assert.match(PHOTO_PRIVATE.text, /Nie in Mitteilungen, CSV oder Apple Health/);
	assert.doesNotMatch(PHOTO_EMPTY, /Wochen|empfohlen/, 'keine unbelegte Empfehlung zum Abstand');
	const lib = new URL('../../src/lib/', import.meta.url);
	for (const f of ['push.js', 'localNotify.js', 'stats.js', 'health.js', 'tips.js', 'notify.js', 'body.js', 'bodyMore.js']) {
		const src = readFileSync(new URL(f, lib), 'utf8');
		assert.doesNotMatch(src, /body_photos|photos\.js|photoQueue/, f);
	}
	// nur photos.js spricht mit der Collection; die Seite und der Körper-Tab gehen über photos.js
	const users = readdirSync(lib).filter((f) => f.endsWith('.js') && readFileSync(new URL(f, lib), 'utf8').includes("'body_photos'"));
	assert.deepEqual(users, ['photos.js']);
	const src = readFileSync(new URL('photos.js', lib), 'utf8');
	assert.doesNotMatch(src, /from '\.\/(push|health|localNotify|tips|stats)\.js'/);
});

test('Upload wie bei der Outbox: App-Start, Anmelden, „online“, Vordergrund, Fotos-Seite; Abmelden zählt wartende', () => {
	const src = (p) => readFileSync(new URL(`../../src/routes/${p}`, import.meta.url), 'utf8');
	const layout = src('+layout.svelte');
	assert.match(layout, /authed && !was\) \{[^}]*flushPhotosIfWaiting\(\);/);
	assert.match(layout, /flushActivities\(\);\s*flushPhotosIfWaiting\(\);/);
	assert.match(layout, /const online = \(\) => \{[^}]*flushPhotosIfWaiting\(\);/);
	assert.match(layout, /visibilityState === 'visible'\) \{[^}]*flushPhotosIfWaiting\(\);/);
	assert.match(src('koerper/fotos/+page.svelte'), /flushPhotosIfWaiting\(\)/);
	const settings = src('einstellungen/+page.svelte');
	assert.match(settings, /const photos = await pendingPhotoCount\(\);/);
	assert.match(settings, /Fortschrittsfotos/);
	// Körper-Tab: nur eine Zeile mit Anzahl, keine Vorschaubilder (3.4.1)
	const body = src('koerper/+page.svelte');
	assert.match(body, /href="\/koerper\/fotos"/);
	assert.doesNotMatch(body, /fetchPhotoBlob|<img/);
});
