import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import {
	stripMetadata, hasMetadata, fitSize, thumbCrop, MAX_EDGE, THUMB_W, THUMB_H, MAX_FILE_BYTES, MAX_THUMB_BYTES, ENCODE_FILE_BYTES, ENCODE_THUMB_BYTES, GCM_TAG_BYTES, conversionRejected, PHOTO_LIMIT, POSES,
	canUploadPlain, photosAvailable, mergePhotos, photoSummary, shortDate, defaultPair, pickPair, orderPair, photoFileNames, groupsOf,
	validPhotoDate, enqueuePhoto, flushPhotos, flushPhotosIfWaiting, changePendingPhoto, retryPendingPhoto, transientError, SEALED_RESET_TEXT, photoLimitReached, waitingText, photoForm, rejectText, fetchPhotoBlob, fileToken,
	forgetFileToken, shareFiles, PhotoError, PHOTO_ERRORS, PHOTO_STORAGE, PHOTO_PRIVATE, PHOTO_EMPTY, PHOTO_TIP,
	photoMode, photoView, photoTexts, photoImage, photoViewOf, PHOTO_VAULT, convertPhotos, conversionProgress, onConversion, convertedId,
	uploadingPhotos, preparePhotoKeyChange, rewrapPhotoKeyChange, finishPhotoKeyChange, countSealedPhotos, deleteSealedPhotos, resetPhotosLine,
	VAULT_READY, PHOTO_LATER, compareText, backupDoneText, removeServerPhoto, photosIdle
} from '../../src/lib/photos.js';
import { aadPhoto, sealPhoto, openPhoto, addNextKey, promoteNext, wrapFor, validPhotoEnc, sealed } from '../../src/lib/photoCrypt.js';
import { setVaultKey, forgetVaultKey, pauseVault } from '../../src/lib/vaultKey.js';
import { setPhotoStore, readPhotoQueue, putPendingPhoto, onPhotoQueue, pendingPhotoCount, clearPhotoQueue, idbStore, removeAllPendingPhotos } from '../../src/lib/photoQueue.js';
import { clearAccountData, accountCleared } from '../../src/lib/account.js';
import { consentPolicy } from '../../src/lib/consent.js';

// Neue Konten hier mit Einwilligung A (Registrierung); die Sperre ohne A (Freunde F6) prüft consent.test.js.
consentPolicy.holdWithoutA = false;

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
	assert.equal(hasMetadata(jpeg(APP0, seg(0xfe, 'Notiz'))), true, 'Kommentar');
	assert.equal(hasMetadata(jpeg(APP0, seg(0xe2, 'MPF\0x'))), true, 'APP2 ohne Farbprofil');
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
	assert.deepEqual(markers(stripMetadata(jpeg(APP0, ICC, seg(0xfe, 'Notiz'), seg(0xe2, 'MPF\0x')))), [0xe0, 0xe2, 0xdb, 0xda], 'Kommentar und APP2 ohne Farbprofil fallen weg, das Farbprofil bleibt');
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

test('Wer: unverschlüsselt nur Bestandskonten ohne Verschlüsselung, Fotos-Seite mit Verschlüsselung bzw. ab F-E4 für alle', () => {
	const old = { id: 'u1', created: '2025-11-27 09:00:00.000Z' };
	assert.equal(canUploadPlain(old), true);
	assert.equal(canUploadPlain({ ...old, e2e_on: true }), false);
	assert.equal(canUploadPlain({ id: 'u2', created: '2026-12-05 09:00:00.000Z' }), false);
	assert.equal(canUploadPlain(null), false);
	assert.equal(photosAvailable(old), true);
	const fresh = { id: 'u2', created: '2026-12-05 09:00:00.000Z' };
	// Review P4-7: Bis man die Verschlüsselung einrichten konnte (F-E4), hätten wartende Fotos keinen Weg zum Server gehabt
	assert.equal(VAULT_READY, true, 'seit F-E4 gibt es die Seite /einstellungen/sicherheit');
	assert.equal(photosAvailable(fresh), true, 'neues Konto ohne Einrichten: Seite, Fotos warten auf dem Gerät');
	assert.equal(photosAvailable(fresh, false), false, 'Rückfall ohne Seite: nur der Hinweis');
	assert.equal(photosAvailable({ ...fresh, e2e_on: true }), true, 'mit Verschlüsselung');
	assert.equal(photosAvailable({ ...old, e2e_on: true }), true);
	assert.equal(photosAvailable(null), false);
	assert.equal(photosAvailable(null, true), false);
	assert.match(PHOTO_LATER, /zusammen mit der Verschlüsselung/);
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
	assert.deepEqual(photoFileNames(list), ['valo-foto-2026-10-01-vorne.jpg', 'valo-foto-2026-10-01-vorne-2.jpg', 'valo-foto-2026-10-01-seite.jpg']);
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
		// iPhone-App: nie ein Download ohne Wirkung, sondern 'failed' (SW-05)
		const before = clicked.length;
		assert.equal(await shareFiles(files, { nav: {}, doc, native: true }), 'failed');
		assert.equal(await shareFiles(files, { nav: { canShare: () => true, share: async () => { throw new Error('NotAllowedError'); } }, doc, native: true }), 'failed');
		assert.equal(clicked.length, before);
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
		await assert.rejects(fetchPhotoBlob(rec, 'file', { fetchFn: async () => ({ ok: false, status: 404 }) }), (e) => e.message === PHOTO_ERRORS.load && e.status === 404);
		await assert.rejects(fetchPhotoBlob(rec, 'file', { fetchFn: async () => { throw new TypeError('offline'); } }), (e) => e instanceof PhotoError && e.status === 0);
		await assert.rejects(fetchPhotoBlob(rec, 'file', { fetchFn: async () => ({ ok: false, status: 503 }) }), (e) => e.code === 'load' && e.status === 503);
		// Netz bzw. Wartung = vorübergehend, fehlende Datei nicht (Umladen, Review P4-7)
		assert.equal(transientError(Object.assign(new PhotoError('load'), { status: 0 })), true);
		assert.equal(transientError(Object.assign(new PhotoError('load'), { status: 404 })), false);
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
		if (name === 'users') return { getOne: async () => ({ e2e_on: !!pb.authStore.record?.e2e_on, crypt: pb.authStore.record?.crypt ?? null }) };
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
	assert.equal(created.length, 0, 'Verschlüsselung an, Gerät gesperrt: wartet');
	login({ id: 'u3', created: '2026-12-05 09:00:00.000Z' });
	await flushPhotos();
	assert.equal(created.length, 0, 'neues Konto: wartet');

	login();
	await flushPhotosIfWaiting();
	assert.equal(created.length, 1);
	assert.equal((await readPhotoQueue()).length, 0);
});

test('Fotos tragen ihr Konto (A12): ein Foto eines anderen Kontos geht nie unter diesem hoch, alte ohne `user` schon', async () => {
	const own = await enqueuePhoto(PHOTO);
	assert.equal((await readPhotoQueue())[0].user, 'u1');
	await putPendingPhoto({ ...PHOTO, client_id: 'fremd', user: 'u9', error: '' });
	await putPendingPhoto({ ...PHOTO, client_id: 'alt', error: '' }); // älterer Stand ohne `user`
	await flushPhotos();
	assert.deepEqual(created.map((f) => f.get('client_id')).sort(), ['alt', own].sort());
	assert.deepEqual((await readPhotoQueue()).map((x) => x.client_id), ['fremd']);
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

test('Angehalten (F-E5, Schlüssel neu bzw. Zurücksetzen): kein Upload, danach von selbst; Warteschlange leeren', async () => {
	await enqueuePhoto(PHOTO);
	const release = pauseVault();
	await flushPhotos();
	await photosIdle();
	assert.equal(created.length, 0, 'während des Wechsels nichts hochgeladen');
	assert.equal((await readPhotoQueue()).length, 1);
	release();
	await new Promise((r) => setTimeout(r, 5));
	await photosIdle();
	assert.equal(created.length, 1, 'nach dem Freigeben hochgeladen');
	assert.equal((await readPhotoQueue()).length, 0);

	// Zurücksetzen: wartende Fotos weg, die Datenbank bleibt
	await enqueuePhoto(PHOTO);
	await enqueuePhoto({ ...PHOTO, pose: 'seite' });
	const stop = pauseVault();
	assert.equal(await removeAllPendingPhotos(), 2);
	stop();
	await new Promise((r) => setTimeout(r, 5));
	await photosIdle();
	assert.equal(await pendingPhotoCount(), 0);
	assert.equal(store.dropped, 0);
	assert.equal(created.length, 1, 'nichts davon hochgeladen');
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
	// L-T36: der Satz steht unter „Wie werden Fotos gespeichert?“, der Kasten sagt nur „Nur für dich sichtbar.“
	assert.match(PHOTO_STORAGE, /Nie in Mitteilungen, CSV oder Apple Health/);
	assert.equal(PHOTO_PRIVATE.text, '');
	assert.doesNotMatch(PHOTO_EMPTY + PHOTO_TIP, /Wochen|empfohlen/, 'keine unbelegte Empfehlung zum Abstand');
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
	// Abmelden über die gemeinsame Funktion (F4, accountApi.js): zählt wartende Fotos mit
	assert.match(settings, /await signOut\(/);
	assert.match(readFileSync(new URL('../../src/lib/accountApi.js', import.meta.url), 'utf8'), /const photos = await pendingPhotoCountOrNull\(\)/);
	// die Rückfrage teilen Einstellungen und /einwilligung (F6) in LogoutSheet
	assert.match(settings, /<LogoutSheet/);
	assert.match(readFileSync(new URL('../../src/lib/LogoutSheet.svelte', import.meta.url), 'utf8'), /Fortschrittsfotos/);
	// Körper-Tab: nur eine Zeile mit Anzahl, keine Vorschaubilder (3.4.1)
	const body = src('koerper/+page.svelte');
	assert.match(body, /href="\/koerper\/fotos"/);
	assert.doesNotMatch(body, /fetchPhotoBlob|<img/);
});

// ——— P4-7: verschlüsselte Fotos (Konzept koerper-p4.md 3.5) ———
const PV = JSON.parse(readFileSync(new URL('../fixtures/photo-vectors.json', import.meta.url), 'utf8'));
const hex = (h) => Uint8Array.from(Buffer.from(h, 'hex'));
const b64 = (s) => Uint8Array.from(Buffer.from(s, 'base64url'));
const subtle = globalThis.crypto.subtle;
const dekOf = (h) => subtle.importKey('raw', hex(h), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
const DEK = await dekOf(PV.hex.dek);
const NEXT = await dekOf(PV.hex.nextDek);
const LEGACY_AT = '2025-11-27 09:00:00.000Z';
const NEW_AT = '2026-12-05 09:00:00.000Z';
const CRYPT = { kid: PV.kid };
const jpegStart = (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

test('Umschlag: Testvektoren unabhängig mit node:crypto nachgerechnet und von photoCrypt.js gleich erzeugt', async () => {
	const { createDecipheriv } = await import('node:crypto');
	const open = (keyHex, iv, aad, data) => {
		const d = createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), Buffer.from(iv));
		d.setAAD(Buffer.from(aad));
		d.setAuthTag(Buffer.from(data.subarray(-16)));
		return Buffer.concat([d.update(Buffer.from(data.subarray(0, -16))), d.final()]);
	};
	assert.equal(aadPhoto(PV.uid, PV.client_id, 'key').length, PV.aad.key.length);
	for (const p of ['key', 'file', 'thumb']) assert.equal(new TextDecoder().decode(aadPhoto(PV.uid, PV.client_id, p)), PV.aad[p]);
	const raw = open(PV.hex.dek, b64(PV.enc.wk.iv), PV.aad.key, b64(PV.enc.wk.ct));
	assert.equal(raw.toString('hex'), PV.hex.photoKey);
	assert.equal(open(PV.hex.photoKey, b64(PV.enc.iv_file), PV.aad.file, b64(PV.ct.file)).toString('base64url'), PV.file);
	assert.equal(open(PV.hex.photoKey, b64(PV.enc.iv_thumb), PV.aad.thumb, b64(PV.ct.thumb)).toString('base64url'), PV.thumb);
	assert.equal(open(PV.hex.nextDek, b64(PV.next.wk.iv), PV.aad.key, b64(PV.next.wk.ct)).toString('hex'), PV.hex.photoKey);

	const fixed = { photoKey: hex(PV.hex.photoKey), ivKey: hex(PV.hex.ivKey), ivFile: hex(PV.hex.ivFile), ivThumb: hex(PV.hex.ivThumb) };
	const box = await sealPhoto({ key: DEK, kid: PV.kid, uid: PV.uid, clientId: PV.client_id, file: b64(PV.file), thumb: b64(PV.thumb), fixed });
	assert.deepEqual(box.enc, PV.enc);
	assert.equal(Buffer.from(box.file).toString('base64url'), PV.ct.file);
	assert.equal(Buffer.from(box.thumb).toString('base64url'), PV.ct.thumb);
	const withNext = await addNextKey({ key: DEK, kid: PV.kid, uid: PV.uid, clientId: PV.client_id, enc: PV.enc, nextKey: NEXT, nextKid: PV.next.kid, fixed: { ivNext: hex(PV.hex.ivNext) } });
	assert.deepEqual(withNext.next, PV.next);
	assert.equal(validPhotoEnc(withNext, PV.kid), true);
});

test('Umschlag: Rundlauf; vertauschte client_id, Konto oder Teil scheitern; Aufbau wie der Hook', async () => {
	const file = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]);
	const thumb = Uint8Array.from([0xff, 0xd8, 0xff, 9, 8]);
	const args = { key: DEK, kid: PV.kid, uid: PV.uid, clientId: 'c1' };
	const box = await sealPhoto({ ...args, file, thumb });
	assert.equal(validPhotoEnc(box.enc, PV.kid), true);
	assert.equal(validPhotoEnc(box.enc, 'ffffffffffffffff'), false, 'Kennung des Kontos');
	assert.ok(!jpegStart(box.file) && !jpegStart(box.thumb), 'der Hook weist JPEG-Kennung ab');
	assert.notEqual(box.enc.iv_file, box.enc.iv_thumb, 'je Teil eigener IV');
	assert.deepEqual(await openPhoto({ ...args, enc: box.enc, part: 'file', bytes: box.file }), file);
	assert.deepEqual(await openPhoto({ ...args, enc: box.enc, part: 'thumb', bytes: box.thumb }), thumb);
	const fails = async (over, code) => assert.rejects(openPhoto({ ...args, enc: box.enc, part: 'file', bytes: box.file, ...over }), (e) => e.code === code);
	await fails({ clientId: 'c2' }, 'corrupt');
	await fails({ uid: 'zzz999yyy888xxx' }, 'corrupt');
	await fails({ part: 'thumb' }, 'corrupt'); // Datei als Vorschaubild gelesen
	await fails({ bytes: box.thumb }, 'corrupt'); // Vorschaubild an Stelle der Datei
	await fails({ key: NEXT }, 'corrupt');
	await fails({ kid: 'ffffffffffffffff' }, 'kid');
	await fails({ enc: { ...box.enc, wk: { iv: 'x', ct: 'y' } } }, 'form');
	const again = await sealPhoto({ ...args, file, thumb });
	assert.notEqual(again.enc.wk.ct, box.enc.wk.ct, 'neuer Foto-Schlüssel je Foto');
	assert.equal(sealed(null), false);
	assert.equal(sealed({}), false);
	assert.equal(sealed(box.enc), true);
});

test('Schlüssel neu erzeugen: `next` wird gelesen, wenn `kid` nicht passt; danach übernommen', async () => {
	const args = { uid: PV.uid, clientId: PV.client_id };
	const enc = await addNextKey({ ...args, key: DEK, kid: PV.kid, enc: PV.enc, nextKey: NEXT, nextKid: PV.next.kid });
	assert.equal(wrapFor(enc, PV.next.kid), enc.next.wk);
	assert.equal(wrapFor(PV.enc, PV.next.kid), null);
	const bytes = b64(PV.ct.file);
	assert.equal(Buffer.from(await openPhoto({ ...args, key: NEXT, kid: PV.next.kid, enc, part: 'file', bytes })).toString('base64url'), PV.file);
	assert.equal(Buffer.from(await openPhoto({ ...args, key: DEK, kid: PV.kid, enc, part: 'file', bytes })).toString('base64url'), PV.file, 'altes Gerät liest weiter');
	const promoted = promoteNext(enc, PV.next.kid);
	assert.deepEqual(promoted, { v: 1, kid: PV.next.kid, wk: enc.next.wk, iv_file: PV.enc.iv_file, iv_thumb: PV.enc.iv_thumb });
	assert.equal(promoteNext(promoted, PV.next.kid), null);
	assert.equal(promoteNext(PV.enc, PV.next.kid), null);
});

test('Weg und Anzeige je Konto: unverschlüsselt, „Später“, verschlüsselt, gesperrt, nicht mehr lesbar', () => {
	const legacy = { id: 'u1', created: LEGACY_AT };
	const fresh = { id: 'u2', created: NEW_AT };
	const on = { ...fresh, e2e_on: true, crypt: CRYPT };
	assert.equal(photoMode(legacy, null), 'plain');
	assert.equal(photoMode(fresh, null), 'setup');
	assert.equal(photoMode(on, null), 'locked');
	assert.equal(photoMode(on, { kid: PV.kid }), 'encrypt');
	assert.equal(photoMode(on, { kid: PV.next.kid }), 'locked', 'Gerät hat einen älteren Schlüssel');
	assert.equal(photoMode({ ...legacy, e2e_on: true, crypt: CRYPT }, { kid: PV.kid }), 'encrypt');

	assert.equal(photoView(null, on, null), 'plain');
	assert.equal(photoView(PV.enc, on, { kid: PV.kid }), 'open');
	assert.equal(photoView(PV.enc, on, null), 'locked');
	assert.equal(photoView({ ...PV.enc, next: PV.next }, { ...on, crypt: { kid: PV.next.kid } }, { kid: PV.next.kid }), 'open', 'über next');
	assert.equal(photoView(PV.enc, fresh, null), 'unreadable', 'nach dem Zurücksetzen');
	assert.equal(photoView(PV.enc, { ...on, crypt: { kid: 'ffffffffffffffff' } }, null), 'unreadable', 'anderer Schlüssel am Konto');

	assert.deepEqual(photoTexts(legacy), { storage: PHOTO_STORAGE, wait: '', private: PHOTO_PRIVATE });
	assert.deepEqual(photoTexts(fresh), { storage: PHOTO_VAULT.setupStorage, wait: 'Bis du die Verschlüsselung einrichtest, bleiben Fotos nur auf diesem Gerät.', private: PHOTO_VAULT.setupPrivate });
	assert.equal(photoTexts(on).storage, PHOTO_VAULT.storage);
	assert.equal(photoTexts(on).private, PHOTO_PRIVATE);
	// „Später“: Fotos liegen noch nicht am Konto; „sichern“ bleibt dem Weitergeben als JPEG (Einfach 5)
	// L-T80: der Satz über dem Raster sagt „nur auf diesem Gerät“, der Kasten nur noch „Nur für dich sichtbar.“
	assert.match(PHOTO_VAULT.setup, /nur auf diesem Gerät/);
	assert.equal(PHOTO_VAULT.setupPrivate.text, '');
	assert.doesNotMatch(PHOTO_VAULT.setup, /sicher/);
	// Vergleich: Text nach dem Grund (Review P4-7)
	assert.equal(compareText(['open', 'locked']), 'Erst auf diesem Gerät entsperren.');
	assert.equal(compareText(['unreadable', 'open']), 'Vergleichen geht ab zwei lesbaren Fotos derselben Ansicht.');
	assert.equal(compareText(['unreadable', 'locked']), 'Erst auf diesem Gerät entsperren.');
	assert.equal(compareText(['plain']), 'Vergleichen geht ab zwei Fotos derselben Ansicht.');
	assert.equal(compareText([]), 'Vergleichen geht ab zwei Fotos derselben Ansicht.');
	// Sichern: ehrlich, wenn nicht mehr lesbare fehlen
	assert.equal(backupDoneText(12), 'Alle 12 Fotos weitergegeben.');
	assert.equal(backupDoneText(1), 'Foto weitergegeben.');
	assert.equal(backupDoneText(3, 2), '3 Fotos weitergegeben, 2 nicht mehr lesbar.');
	assert.equal(backupDoneText(1, 1), '1 Foto weitergegeben, 1 nicht mehr lesbar.');
	assert.equal(PHOTO_VAULT.backupNone, 'Keine lesbaren Fotos zum Sichern.');
	assert.equal(PHOTO_VAULT.converting(3, 12), 'Fotos werden verschlüsselt: 3 von 12');
	assert.equal(resetPhotosLine(0), '');
	assert.equal(resetPhotosLine(1), 'und ein Fortschrittsfoto');
	assert.equal(resetPhotosLine(7), 'und 7 Fortschrittsfotos');
	assert.equal(convertedId({ id: 'r1', client_id: 'c1' }), 'c1-e');
	assert.equal(convertedId({ id: 'r1', client_id: '' }), 'r1-e');
});

// Fake-Server wie PocketBase mit dem Hook aus backend/photos (vault.MustEncrypt, ValidPhotoEnc, jpegStart, Grenze).
function vaultServer(user, { photos = [], limit = PHOTO_LIMIT, failCreate = null } = {}) {
	const st = { user, photos: photos.map((p) => ({ ...p })), forms: [], deletes: [], batches: [], files: new Map(), gets: 0, n: 0 };
	const reject = (field, code) => Object.assign(new Error(code), { status: 400, response: { data: { [field]: { code } } } });
	const legacy = () => st.user.created < '2026-12-04';
	pb.authStore.save('token', { ...st.user });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	localStorage.setItem('tl-owner', st.user.id);
	pb.collection = (name) => {
		if (name === 'users') return { getOne: async () => { st.gets++; return { e2e_on: !!st.user.e2e_on, crypt: st.user.crypt ?? null }; } };
		assert.equal(name, 'body_photos');
		return {
			async create(form) {
				if (failCreate) { const e = failCreate(form); if (e) throw e; }
				st.forms.push(form);
				const cid = form.get('client_id');
				if (st.photos.some((p) => p.client_id === cid)) throw reject('client_id', 'validation_not_unique');
				if (st.photos.length >= limit) throw reject('file', 'photo_limit');
				const enc = form.get('enc') ? JSON.parse(form.get('enc')) : null;
				const file = new Uint8Array(await form.get('file').arrayBuffer());
				const thumb = new Uint8Array(await form.get('thumb').arrayBuffer());
				if (st.user.e2e_on || !legacy()) {
					if (!st.user.e2e_on || !st.user.crypt) throw reject('enc', 'photo_state');
					if (!sealed(enc)) throw reject('enc', 'photo_plain');
					if (!validPhotoEnc(enc, st.user.crypt.kid)) throw reject('enc', 'photo_form');
					if (jpegStart(file) || jpegStart(thumb)) throw reject('file', 'photo_plain');
				} else if (sealed(enc)) throw reject('enc', 'photo_state');
				const r = { id: `r${++st.n}`, collectionId: 'pbc', collectionName: 'body_photos', client_id: cid, date: form.get('date'), pose: form.get('pose'), width: +form.get('width'), height: +form.get('height'), enc, file: 'f.bin', thumb: 't.bin', created: String(st.n).padStart(4, '0') };
				st.photos.push(r);
				st.files.set(`${r.id}/file`, file);
				st.files.set(`${r.id}/thumb`, thumb);
				return { ...r };
			},
			async getFirstListItem(filter) {
				const cid = /client_id="(.*)"/.exec(filter)[1];
				const r = st.photos.find((p) => p.client_id === cid);
				if (!r) throw Object.assign(new Error('nf'), { status: 404 });
				return { ...r };
			},
			getFullList: async () => st.photos.map((p) => ({ ...p })),
			getList: async () => ({ totalItems: st.photos.length }),
			async delete(id) {
				st.deletes.push(id);
				st.photos = st.photos.filter((p) => p.id !== id);
			}
		};
	};
	pb.createBatch = () => {
		const ops = [];
		return {
			collection: (name) => ({ update: (id, body) => ops.push({ name, id, body }), delete: (id) => ops.push({ name, id, del: true }) }),
			async send() {
				assert.ok(ops.length <= 100, 'Batch höchstens 100');
				st.batches.push(ops.length);
				for (const o of ops) {
					assert.equal(o.name, 'body_photos');
					const r = st.photos.find((p) => p.id === o.id);
					if (o.del) { st.photos = st.photos.filter((p) => p !== r); continue; }
					assert.ok(validPhotoEnc(o.body.enc, st.user.crypt.kid), 'Update nur mit der Kennung des Kontos');
					assert.equal(o.body.enc.iv_file, r.enc.iv_file);
					r.enc = o.body.enc;
				}
				return [];
			}
		};
	};
	pb.files.getToken = async () => 'tok';
	pb.files.getURL = (rec, name) => `mem://${rec.id}/${name === rec.file ? 'file' : 'thumb'}`;
	globalThis.fetch = async (url) => {
		const b = st.files.get(url.slice(6));
		return b ? { ok: true, blob: async () => new Blob([b]) } : { ok: false, status: 404 };
	};
	return st;
}
const settle = async () => {
	for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
	await uploadingPhotos();
	await convertPhotos();
	await uploadingPhotos();
};
const JPEG = jpeg(APP0);
const SMALL = jpeg();
const QPHOTO = { ...PHOTO, file: JPEG.slice().buffer, thumb: SMALL.slice().buffer };
const decrypt = (st, uid, r, part) => openPhoto({ key: DEK, kid: PV.kid, uid, clientId: r.client_id, enc: r.enc, part, bytes: st.files.get(`${r.id}/${part}`) });

test('Verschlüsselt hochladen: nur octet-stream mit `enc`, Chiffrat ohne JPEG-Kennung; Anzeige entschlüsselt', async () => {
	const uid = 'neu000000000001';
	const st = vaultServer({ id: uid, created: NEW_AT, e2e_on: true, crypt: CRYPT });
	await forgetVaultKey();
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	const cid = await enqueuePhoto(QPHOTO);
	await flushPhotos();
	assert.equal((await readPhotoQueue()).length, 0);
	assert.equal(st.forms.length, 1);
	const f = st.forms[0];
	assert.equal(f.get('file').type, 'application/octet-stream');
	assert.equal(f.get('thumb').type, 'application/octet-stream');
	assert.equal(f.get('file').name, 'photo.bin');
	assert.deepEqual(JSON.parse(f.get('enc')).kid, PV.kid);
	const [r] = st.photos;
	assert.equal(r.client_id, cid);
	assert.deepEqual(await decrypt(st, uid, r, 'file'), JPEG);
	assert.deepEqual(await decrypt(st, uid, r, 'thumb'), SMALL);
	forgetFileToken();
	assert.deepEqual(new Uint8Array(await (await photoImage(r, 'thumb')).arrayBuffer()), SMALL);
	assert.equal((await photoImage(r, 'file')).type, 'image/jpeg');
	assert.equal(await photoViewOf(r), 'open');
	assert.equal(mergePhotos(st.photos, [])[0].sealed, true);

	await forgetVaultKey(); // anderes Gerät bzw. abgemeldet: gesperrt
	await assert.rejects(photoImage(r, 'thumb'), (e) => e.code === 'locked');
	await enqueuePhoto(QPHOTO);
	await flushPhotos();
	assert.equal(st.forms.length, 1, 'gesperrt: nichts hoch, nie unverschlüsselt');
	assert.equal((await readPhotoQueue())[0].error, '', 'wartet ohne Fehler');
	st.user.crypt = { kid: 'ffffffffffffffff' }; // zurückgesetzt und neu eingerichtet: alter Schlüssel weg
	pb.authStore.save('token', { ...st.user });
	await assert.rejects(photoImage(r, 'thumb'), (e) => e.code === 'unreadable');
	await clearPhotoQueue();
});

test('„Später“: neues Konto ohne Verschlüsselung behält Fotos auf dem Gerät; nach dem Einrichten verschlüsselt hoch', async () => {
	const uid = 'neu000000000002';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: NEW_AT });
	await enqueuePhoto(QPHOTO);
	await flushPhotos();
	assert.equal(st.forms.length, 0, 'bleibt auf dem Gerät');
	assert.equal((await readPhotoQueue())[0].error, '');
	// Auf einem anderen Gerät eingerichtet; hier wird entsperrt (F-E4): der Upload startet über onVaultKey.
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	assert.ok(st.gets >= 1, 'Stand von e2e_on vom Server geholt');
	assert.equal(pb.authStore.record.e2e_on, true, 'noteVault übernimmt ihn');
	assert.equal((await readPhotoQueue()).length, 0);
	assert.equal(st.forms.length, 1);
	assert.ok(sealed(st.photos[0].enc));
	assert.deepEqual(await decrypt(st, uid, st.photos[0], 'file'), JPEG);
});

test('Bestandskonto: anderes Gerät hat eingeschaltet → Abweisung photo_plain holt den Stand, verschlüsselt weiter', async () => {
	const uid = 'alt000000000001';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT });
	st.user.e2e_on = true; // der angemeldete Datensatz kennt es noch nicht
	st.user.crypt = CRYPT;
	await setVaultKey(uid, { kid: PV.kid, key: DEK }); // Schlüssel liegt schon
	await settle();
	pb.authStore.save('token', { id: uid, created: LEGACY_AT }); // angemeldeter Datensatz ohne e2e_on (PWA lange offen)
	await enqueuePhoto(QPHOTO);
	await flushPhotos();
	assert.equal(st.forms.length, 2, 'erst unverschlüsselt abgewiesen, dann verschlüsselt');
	assert.equal(st.forms[0].get('file').type, 'image/jpeg');
	assert.equal(st.forms[1].get('file').type, 'application/octet-stream');
	assert.equal(st.photos.length, 1);
	assert.equal((await readPhotoQueue()).length, 0);
});

// Korrektur A6: Verschlüsselt aufgenommen (Bestandskonto mit e2e_on, gerade gesperrt), auf einem anderen Gerät
// zurückgesetzt. Das Foto geht nicht still als Klartext-JPEG hoch, sondern wartet mit Hinweis; erst „Erneut hochladen“.
test('Zweites Gerät nach Zurücksetzen: verschlüsselt aufgenommenes Foto nie still unverschlüsselt', async () => {
	const uid = 'alt000000000009';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT, e2e_on: true, crypt: CRYPT });
	pb.authStore.save('token', { ...st.user });
	await enqueuePhoto(QPHOTO);
	assert.equal((await readPhotoQueue())[0].sealed, true);
	await flushPhotos();
	assert.equal(st.forms.length, 0, 'gesperrt: wartet');
	// Anderes Gerät setzt zurück; dieses lernt den Stand (noteVault)
	st.user.e2e_on = false;
	st.user.crypt = null;
	pb.authStore.save('token', { ...st.user });
	await flushPhotos();
	assert.equal(st.forms.length, 0, 'kein Klartext-Upload ohne Zustimmung');
	let [it] = await readPhotoQueue();
	assert.equal(it.error, SEALED_RESET_TEXT);
	// „Erneut hochladen“ nach einer anderen Abweisung (Prüfung A6) hebt die Marke nicht auf
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st.user });
	await putPendingPhoto({ ...it, error: PHOTO_ERRORS.limit });
	await retryPendingPhoto(it.client_id);
	assert.equal((await readPhotoQueue())[0].sealed, true, 'Marke bleibt');
	st.user.e2e_on = false;
	st.user.crypt = null;
	pb.authStore.save('token', { ...st.user });
	await flushPhotos();
	assert.equal(st.forms.length, 0, 'nach dem Zurücksetzen wieder kein stiller Klartext-Upload');
	[it] = await readPhotoQueue();
	assert.equal(it.error, SEALED_RESET_TEXT);
	await retryPendingPhoto(it.client_id);
	assert.equal(st.forms.length, 1);
	assert.equal(st.forms[0].get('file').type, 'image/jpeg');
	assert.equal((await readPhotoQueue()).length, 0);
});

test('Umladen nach dem Einschalten: `<alt>-e` anlegen, Original löschen, wiederholbar ohne Duplikat, Fortschritt', async () => {
	const uid = 'alt000000000002';
	await forgetVaultKey();
	const user = { id: uid, created: LEGACY_AT };
	const st = vaultServer(user);
	// drei alte, unverschlüsselte Fotos
	for (let i = 0; i < 3; i++) {
		const f = new FormData();
		for (const [k, v] of Object.entries({ user: uid, client_id: `c${i}`, date: `2026-10-0${i + 1}`, pose: 'vorne', width: '1200', height: '1600' })) f.append(k, v);
		f.append('file', new Blob([JPEG]));
		f.append('thumb', new Blob([SMALL]));
		await pb.collection('body_photos').create(f);
	}
	// Absturz nach dem Anlegen von c0-e, vor dem Löschen des Originals: liegt schon verschlüsselt am Server
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	const box = await sealPhoto({ key: DEK, kid: PV.kid, uid, clientId: 'c0-e', file: JPEG, thumb: SMALL });
	st.photos.push({ id: 'r0e', client_id: 'c0-e', date: '2026-10-01', pose: 'vorne', enc: box.enc, file: 'f.bin', thumb: 't.bin', created: '0009' });
	st.files.set('r0e/file', box.file);
	st.files.set('r0e/thumb', box.thumb);
	assert.deepEqual(mergePhotos(st.photos, []).map((p) => p.client_id), ['c2', 'c1', 'c0-e'], 'Original ist schon ausgeblendet');
	pb.authStore.save('token', { ...st.user });
	st.forms = [];
	const steps = [];
	const off = onConversion((p) => steps.push(p && `${p.done}/${p.total}`));
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	off();
	assert.deepEqual(steps.filter(Boolean), ['0/3', '1/3', '2/3', '3/3']);
	assert.equal(steps.at(-1), null);
	assert.equal(conversionProgress(), null);
	assert.deepEqual(st.forms.map((f) => f.get('client_id')).sort(), ['c1-e', 'c2-e'], 'c0-e nicht doppelt');
	assert.ok(st.forms.every((f) => f.get('file').type === 'application/octet-stream'));
	assert.deepEqual(st.photos.map((p) => p.client_id).sort(), ['c0-e', 'c1-e', 'c2-e']);
	assert.ok(st.photos.every((p) => sealed(p.enc)));
	for (const p of st.photos) assert.deepEqual(await decrypt(st, uid, p, 'file'), JPEG);
	assert.equal(st.photos.find((p) => p.client_id === 'c1-e').date, '2026-10-02', 'Datum und Ansicht bleiben');
	await convertPhotos();
	assert.equal(st.forms.length, 2, 'einmal je Schlüssel');
});

test('Umladen nach einem Neustart (Gegenprüfung F6): zum Löschen vorgemerktes Foto wird nicht als `<alt>-e` neu angelegt', async () => {
	const { writeWait, readWait } = await import('../../src/lib/deleteHidden.js');
	const uid = 'alt000000000019';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT });
	for (let i = 0; i < 2; i++) {
		const f = new FormData();
		for (const [k, v] of Object.entries({ user: uid, client_id: `w${i}`, date: `2026-10-0${i + 1}`, pose: 'vorne', width: '1200', height: '1600' })) f.append(k, v);
		f.append('file', new Blob([JPEG]));
		f.append('thumb', new Blob([SMALL]));
		await pb.collection('body_photos').create(f);
	}
	// Seite gelöscht (Rückgängig noch offen), dann Neustart: `removed` der Seite ist leer, die Warteliste nicht
	const doomed = st.photos.find((p) => p.client_id === 'w0').id;
	writeWait({ wait: [{ kind: 'photo', id: doomed, due: Date.now() + 60_000 }], gone: [] });
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st.user });
	st.forms = [];
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	assert.deepEqual(st.forms.map((f) => f.get('client_id')), ['w1-e'], 'nur das nicht vorgemerkte');
	assert.ok(st.photos.some((p) => p.id === doomed), 'Original bleibt bis zum Löschen nach den 5 s');
	assert.ok(!st.photos.some((p) => p.client_id === 'w0-e'));
	writeWait({ wait: [], gone: [] });
	assert.equal(readWait().wait.length, 0);
});

test('Umladen an der Grenze von 500: verschlüsselte Fassung wartet auf dem Gerät, Original wird gelöscht', async () => {
	const uid = 'alt000000000003';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT }, { limit: 1 });
	const f = new FormData();
	for (const [k, v] of Object.entries({ user: uid, client_id: 'old', date: '2026-10-01', pose: 'seite', width: '1200', height: '1600' })) f.append(k, v);
	f.append('file', new Blob([JPEG]));
	f.append('thumb', new Blob([SMALL]));
	await pb.collection('body_photos').create(f);
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st.user });
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	assert.deepEqual(st.photos.map((p) => p.client_id), ['old-e']);
	assert.ok(sealed(st.photos[0].enc));
	assert.equal(st.photos[0].pose, 'seite');
	assert.equal((await readPhotoQueue()).length, 0, 'nach dem Löschen hochgeladen');
});

/** Unverschlüsselte Fotos eines Bestandskontos anlegen (vor dem Einschalten), IDs r1, r2, … */
async function plainPhotos(uid, n) {
	for (let i = 0; i < n; i++) {
		const f = new FormData();
		for (const [k, v] of Object.entries({ user: uid, client_id: `c${i}`, date: `2026-10-0${i + 1}`, pose: 'vorne', width: '1200', height: '1600' })) f.append(k, v);
		f.append('file', new Blob([JPEG]));
		f.append('thumb', new Blob([SMALL]));
		await pb.collection('body_photos').create(f);
	}
}

test('Umladen (Review P4-7): Netzfehler bricht ab und geht später weiter, eine fehlende Datei blockiert die übrigen nicht', async () => {
	const uid = 'alt000000000004';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT });
	st.n = 400; // IDs eindeutig über die Tests (gelöschte merkt photos.js je Seite)
	await plainPhotos(uid, 4);
	// ein schon verschlüsseltes Foto mit `next` für den Schlüssel des Kontos (Schlüsselwechsel auf einem anderen Gerät)
	const old = await sealPhoto({ key: NEXT, kid: PV.next.kid, uid, clientId: 'n0', file: SMALL, thumb: SMALL });
	const enc = await addNextKey({ key: NEXT, kid: PV.next.kid, uid, clientId: 'n0', enc: old.enc, nextKey: DEK, nextKid: PV.kid });
	st.photos.push({ id: 'n0', client_id: 'n0', date: '2026-09-01', pose: 'vorne', enc, file: 'f.bin', thumb: 't.bin', created: '0000' });
	st.files.delete('r404/file'); // c3: Datei am Server dauerhaft weg (404)
	const base = globalThis.fetch;
	let netDown = true;
	globalThis.fetch = async (url, o) => {
		if (netDown && url.includes('/r402/')) throw new TypeError('Load failed'); // Empfang reißt beim zweiten Foto ab
		return base(url, o);
	};
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st.user });
	st.forms = [];
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	const cids = () => st.photos.map((p) => p.client_id).sort();
	assert.deepEqual(cids(), ['c0-e', 'c1', 'c2', 'c3', 'n0'], 'abgebrochen beim zweiten Foto, nichts verloren');
	assert.equal(st.photos.find((p) => p.id === 'n0').enc.kid, PV.kid, '`next` trotz Abbruch übernommen');
	assert.ok(!st.photos.find((p) => p.id === 'n0').enc.next);

	netDown = false; // wieder Empfang: der nächste Auslöser (online, Vordergrund) lädt weiter um
	await convertPhotos();
	assert.deepEqual(cids(), ['c0-e', 'c1-e', 'c2-e', 'c3', 'n0'], 'fehlende Datei lässt nur c3 aus');
	assert.ok(st.photos.filter((p) => p.client_id !== 'c3').every((p) => sealed(p.enc)));
	const n = st.forms.length;
	await convertPhotos();
	assert.equal(st.forms.length, n, 'danach in dieser Seite nicht wieder (c3 bleibt bis zum nächsten Aufruf)');
	globalThis.fetch = base;
});

test('Löschen (Review P4-7): verschlüsselte Fassung nimmt das Original mit, das Original eine schon angelegte Fassung', async () => {
	const uid = 'alt000000000005';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT });
	st.n = 500;
	await plainPhotos(uid, 2);
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st.user });
	// Abbruch nach dem Anlegen von c0-e und c1-e, die Originale liegen noch am Server (mergePhotos blendet sie aus)
	for (const cid of ['c0', 'c1']) {
		const box = await sealPhoto({ key: DEK, kid: PV.kid, uid, clientId: `${cid}-e`, file: JPEG, thumb: SMALL });
		st.photos.push({ id: `${cid}e`, client_id: `${cid}-e`, date: '2026-10-01', pose: 'vorne', enc: box.enc, file: 'f.bin', thumb: 't.bin', created: '0009' });
	}
	assert.deepEqual(mergePhotos(st.photos, []).map((p) => p.client_id).sort(), ['c0-e', 'c1-e']);
	// 1. Die Person löscht das sichtbare c0-e: das unverschlüsselte Original geht zuerst
	st.deletes = [];
	assert.deepEqual(await removeServerPhoto(st.photos.find((p) => p.client_id === 'c0-e')), ['r501', 'c0e']);
	assert.deepEqual(st.deletes, ['r501', 'c0e']);
	// 2. Umgekehrt: das Original (z. B. auf einem älteren Stand der Liste) nimmt die schon angelegte Fassung mit
	st.deletes = [];
	assert.deepEqual(await removeServerPhoto(st.photos.find((p) => p.client_id === 'c1')), ['r502', 'c1e']);
	assert.deepEqual(st.photos, []);
	// Gegenstück schon weg: nur das eine
	const raw = (id, cid) => st.photos.push({ id, client_id: cid, date: '2026-10-01', pose: 'vorne', enc: null, file: 'f.bin', thumb: 't.bin', created: '0010' });
	raw('r510', 'c9');
	assert.deepEqual(await removeServerPhoto(st.photos[0]), ['r510']);
	// ohne Netz bei der Suche: nichts gelöscht, Fehler an die Seite
	raw('r511', 'c8');
	const col = pb.collection;
	pb.collection = (name) => ({ ...col(name), getFirstListItem: async () => { throw Object.assign(new Error('offline'), { status: 0 }); } });
	await assert.rejects(removeServerPhoto(st.photos[0]), (e) => e.status === 0);
	pb.collection = col;
	assert.deepEqual(st.photos.map((p) => p.id), ['r511']);
});

test('Umladen und Löschen gleichzeitig (Review P4-7): gelöschtes Original wird nicht verschlüsselt neu angelegt', async () => {
	const uid = 'alt000000000006';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT });
	st.n = 600;
	await plainPhotos(uid, 2);
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st.user });
	// Die Person löscht c0, während das Umladen es schon heruntergeladen hat
	const base = globalThis.fetch;
	let deleting = null;
	globalThis.fetch = async (url, o) => {
		const res = await base(url, o);
		if (url === 'mem://r601/thumb' && !deleting) deleting = removeServerPhoto(st.photos.find((p) => p.id === 'r601'));
		return res;
	};
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	await deleting;
	globalThis.fetch = base;
	assert.deepEqual(st.photos.map((p) => p.client_id), ['c1-e'], 'c0 bleibt gelöscht, kein c0-e');
	// Die Person löscht das Original genau zwischen Anlegen von c1-e und Löschen des Originals: die neue Fassung geht wieder weg
	const uid2 = 'alt000000000007';
	await forgetVaultKey();
	const st2 = vaultServer({ id: uid2, created: LEGACY_AT });
	st2.n = 700;
	await plainPhotos(uid2, 1);
	st2.user.e2e_on = true;
	st2.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st2.user });
	const col = pb.collection;
	let gone = null;
	pb.collection = (name) => {
		const c = col(name);
		if (name !== 'body_photos') return c;
		return { ...c, async create(form, o) {
			// Die Seite löscht das Original nach dem Herunterladen, aber bevor c0-e angelegt ist: Ihre Suche nach c0-e
			// findet noch nichts, das Umladen legt c0-e danach an und muss es selbst wieder entfernen.
			if (!gone) gone = removeServerPhoto(st2.photos.find((p) => p.client_id === 'c0'));
			await gone;
			assert.deepEqual(st2.photos, []);
			return c.create(form, o);
		} };
	};
	await setVaultKey(uid2, { kid: PV.kid, key: DEK });
	await settle();
	pb.collection = col;
	assert.deepEqual(st2.photos, [], 'Original und neue Fassung gelöscht');
});

// Korrektur A7, Prüfung: Ein Foto, das ein anderes Gerät zwischen Vorbereiten und Update noch mit der alten Kennung
// hochgeladen hat, bekommt nach dem Update kein `next` mehr (der Server verlangt `kid` = Kennung des Kontos), sondern
// wird direkt auf die neue Kennung umgepackt.
test('Schlüssel neu erzeugen: nach dem Update mit der alten `kid` hochgeladenes Foto wird direkt umgepackt', async () => {
	const uid = 'neu000000000004';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: NEW_AT, e2e_on: true, crypt: CRYPT });
	const box = await sealPhoto({ key: DEK, kid: PV.kid, uid, clientId: 'late', file: SMALL, thumb: SMALL });
	st.photos.push({ id: 'late', client_id: 'late', date: '2026-11-01', pose: 'vorne', enc: box.enc, file: 'f.bin', thumb: 't.bin' });
	st.files.set('late/thumb', box.thumb);
	st.user.crypt = { kid: PV.next.kid }; // Konto schon umgestellt
	pb.authStore.save('token', { ...st.user });
	const keys = { key: DEK, kid: PV.kid, nextKey: NEXT, nextKid: PV.next.kid };
	await assert.rejects(preparePhotoKeyChange(keys), 'ein `next` an der alten Kennung nimmt der Server nicht mehr an');
	assert.equal(st.photos[0].enc.kid, PV.kid);
	assert.equal(await rewrapPhotoKeyChange(keys), 1);
	const enc = st.photos[0].enc;
	assert.equal(enc.kid, PV.next.kid);
	assert.equal(enc.next, undefined);
	assert.deepEqual([enc.iv_file, enc.iv_thumb], [box.enc.iv_file, box.enc.iv_thumb], 'Dateien bleiben');
	assert.equal(await rewrapPhotoKeyChange(keys), 0, 'zweimal: nichts mehr');
	await setVaultKey(uid, { kid: PV.next.kid, key: NEXT });
	assert.deepEqual(new Uint8Array(await (await photoImage(st.photos[0], 'thumb')).arrayBuffer()), SMALL, 'mit dem neuen Schlüssel lesbar');
	await settle();
	await forgetVaultKey();
});

test('F-E5 vorbereitet: Schlüssel neu erzeugen in Batches ≤ 100, Zurücksetzen löscht verschlüsselte Fotos', async () => {
	const uid = 'neu000000000003';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: NEW_AT, e2e_on: true, crypt: CRYPT });
	for (let i = 0; i < 120; i++) {
		const box = await sealPhoto({ key: DEK, kid: PV.kid, uid, clientId: `c${i}`, file: SMALL, thumb: SMALL });
		st.photos.push({ id: `p${i}`, client_id: `c${i}`, date: '2026-11-01', pose: 'vorne', enc: box.enc, file: 'f.bin', thumb: 't.bin' });
		st.files.set(`p${i}/thumb`, box.thumb);
	}
	assert.equal(await preparePhotoKeyChange({ key: DEK, kid: PV.kid, nextKey: NEXT, nextKid: PV.next.kid }), 120);
	assert.deepEqual(st.batches, [100, 20]);
	assert.ok(st.photos.every((p) => p.enc.kid === PV.kid && p.enc.next.kid === PV.next.kid));
	// Konto hat jetzt die neue Kennung; ein Gerät mit dem neuen Schlüssel liest über `next`, bevor übernommen ist
	st.user.crypt = { kid: PV.next.kid };
	pb.authStore.save('token', { ...st.user });
	await setVaultKey(uid, { kid: PV.next.kid, key: NEXT });
	assert.deepEqual(new Uint8Array(await (await photoImage(st.photos[5], 'thumb')).arrayBuffer()), SMALL);
	await settle(); // convertPhotos übernimmt `next` (auch ohne finishPhotoKeyChange)
	assert.ok(st.photos.every((p) => p.enc.kid === PV.next.kid && !p.enc.next));
	assert.equal(await finishPhotoKeyChange(PV.next.kid), 0, 'nichts mehr zu übernehmen');
	st.photos.push({ id: 'plain', client_id: 'x', date: '2026-11-01', pose: 'vorne', enc: null, file: 'a.jpg', thumb: 'b.jpg' });
	const n = await countSealedPhotos();
	assert.equal(n, 120);
	assert.equal(resetPhotosLine(n), 'und 120 Fortschrittsfotos');
	assert.deepEqual(await deleteSealedPhotos(), { deleted: 120, failed: 0 });
	assert.deepEqual(st.photos.map((p) => p.id), ['plain']);
	await forgetVaultKey();
});

test('Größengrenze verschlüsselt (A28): kodiert mit Abstand für den GCM-Tag, zu große ältere Fotos meldet das Umladen', async () => {
	// 1. Neue Fotos: kodiert bis zur Grenze minus Tag, verschlüsselt passt es dann
	assert.equal(GCM_TAG_BYTES, 16);
	assert.equal(ENCODE_FILE_BYTES, MAX_FILE_BYTES - 16);
	assert.equal(ENCODE_THUMB_BYTES, MAX_THUMB_BYTES - 16);
	const src = readFileSync(new URL('../../src/lib/photos.js', import.meta.url), 'utf8');
	assert.match(src, /size\.height, ENCODE_FILE_BYTES\)/);
	assert.match(src, /THUMB_H, ENCODE_THUMB_BYTES\)/);
	const big = new Uint8Array(ENCODE_FILE_BYTES);
	const box = await sealPhoto({ key: DEK, kid: PV.kid, uid: 'alt000000000009', clientId: 'x', file: big, thumb: new Uint8Array(ENCODE_THUMB_BYTES) });
	assert.ok(box.file.length <= MAX_FILE_BYTES && box.thumb.length <= MAX_THUMB_BYTES);

	// 2. Umladen: ein älteres Foto genau an der Grenze bleibt, aber nicht still
	const uid = 'alt000000000009';
	await forgetVaultKey();
	const st = vaultServer({ id: uid, created: LEGACY_AT });
	st.n = 900;
	await plainPhotos(uid, 1);
	const f = new FormData();
	for (const [k, v] of Object.entries({ user: uid, client_id: 'gross', date: '2026-10-09', pose: 'vorne', width: '1200', height: '1600' })) f.append(k, v);
	const full = new Uint8Array(MAX_FILE_BYTES);
	full.set(JPEG);
	f.append('file', new Blob([full]));
	f.append('thumb', new Blob([SMALL]));
	await pb.collection('body_photos').create(f);
	st.user.e2e_on = true;
	st.user.crypt = CRYPT;
	pb.authStore.save('token', { ...st.user });
	await setVaultKey(uid, { kid: PV.kid, key: DEK });
	await settle();
	assert.deepEqual(st.photos.map((p) => p.client_id).sort(), ['c0-e', 'gross']);
	assert.equal(conversionRejected(), 1);
	assert.match(PHOTO_VAULT.notConverted(1), /1 Foto ließ sich nicht verschlüsselt neu hochladen/);
});
