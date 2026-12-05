// Fortschrittsfotos in der App (Paket 4, P4-6, Konzept docs/konzepte/koerper-p4.md 3.4, Entscheidungen 12–16, 19):
// Verkleinern und Vorschaubild auf dem Gerät, Metadaten entfernen (`stripMetadata`) und prüfen (`hasMetadata`, wie
// `HasMetadata` in backend/photos/jpeg.go), Warteschlange in IndexedDB (photoQueue.js), Upload mit client_id ohne
// Duplikate, Abruf der geschützten Dateien mit kurzlebigem Datei-Token als Blob (kein <img src> mit Token-URL, keine
// Kopie auf dem Gerät, F7). Bis P4-7 (Verschlüsselung) nur Bestandskonten ohne `e2e_on` (`canUploadPlain`); der Server
// weist Klartext-Fotos anderer Konten ohnehin ab (`vault.MustEncrypt`). Die App wertet Fotos nicht aus (3.4.4).
// Nie in Mitteilungen, CSV, Apple Health, Tipps oder externe Anfragen (Test in photos.test.js).
import { pb } from './pb.js';
import { reachedServer } from './safeSend.js';
import { newClientId } from './outbox.js';
import { isLegacyAccount } from './legacy.js';
import { readPhotoQueue, pendingPhoto, putPendingPhoto, removePendingPhoto, notifyPhotoQueue } from './photoQueue.js';

export const POSES = [
	{ key: 'vorne', label: 'Vorne' },
	{ key: 'seite', label: 'Seite' },
	{ key: 'hinten', label: 'Hinten' }
];
export const poseLabel = (k) => POSES.find((p) => p.key === k)?.label ?? k;

/** Lange Kante des Fotos, Vorschaubild 3 : 4 (scharf bei 3 Spalten und dreifacher Pixeldichte), JPEG-Qualität (6.13, G). */
export const MAX_EDGE = 1600;
export const THUMB_W = 360;
export const THUMB_H = 480;
export const QUALITIES = [0.85, 0.75, 0.65];
/** Grenzen wie die Migration 1797523200_body_photos.js (maxSize) bzw. der Hook (500 je Konto). */
export const MAX_FILE_BYTES = 3146752;
export const MAX_THUMB_BYTES = 262144;
export const PHOTO_LIMIT = 500;
/** Größer als ~100 MP decodieren wir nicht (G): Speicher am Telefon, eher Fehlermeldung als Absturz. */
export const MAX_SOURCE_PIXELS = 100e6;
/** „Alle Fotos sichern“: Gruppen zu 10 (G). */
export const SHARE_GROUP = 10;
/** Datei-Token neu holen, bevor es abläuft (PocketBase: 180 s, G). */
export const TOKEN_MS = 100e3;
export const COLLECTION = 'body_photos';

export const PHOTO_ERRORS = {
	format: 'Dieses Bildformat kann der Browser nicht lesen.',
	meta: 'Foto ließ sich nicht sicher verkleinern.',
	size: 'Dieses Foto ist zu groß für den Browser. Bitte ein kleineres wählen.',
	load: 'Foto ließ sich gerade nicht laden.',
	limit: `Höchstens ${PHOTO_LIMIT} Fotos je Konto.`
};
export class PhotoError extends Error {
	constructor(code) {
		super(PHOTO_ERRORS[code] || code);
		this.code = code;
	}
}

/** Texte der Seite (4): ehrlich nach dem Stand der Verschlüsselung; bis P4-7 nur der unverschlüsselte Weg. */
export const PHOTO_PRIVATE = { title: 'Nur für dich sichtbar', text: 'Fotos liegen an deinem Konto, ohne Freigabe für andere. Nie in Mitteilungen, CSV oder Apple Health.' };
export const PHOTO_STORAGE = 'Fotos liegen verkleinert und ohne Standort- und Kameradaten unverschlüsselt am Server von Trainingslog, nur dein Konto kann sie abrufen. Sicherungen des Servers enthalten sie, bis die Sicherung überschrieben wird. Wer den Server betreibt, hat technisch Zugriff auf den Speicher.';
export const PHOTO_EMPTY = 'Gleiches Licht, gleiche Haltung und gleicher Abstand machen Fotos vergleichbar. Vergleichen geht ab zwei Fotos.';
export const PHOTO_OFFLINE = 'Ohne Netz siehst du nur Fotos, die noch auf diesem Gerät warten.';
export const PHOTO_LATER = 'Fortschrittsfotos kommen für dein Konto zusammen mit der Verschlüsselung auf dem Gerät.';

// ——— Konto ———

/** Darf dieses Konto Fotos unverschlüsselt hochladen? Nur Bestandskonten ohne `e2e_on` (bis P4-7, 3.5, 6.18). */
export const canUploadPlain = (record) => !!record && isLegacyAccount(record) && !record.e2e_on;
/** Fotos-Seite und Link-Zeile im Körper-Tab: bis P4-7 genau die Konten mit dem unverschlüsselten Weg (7.1). */
export const photosAvailable = canUploadPlain;

// ——— Bildgrößen (rein) ———

/** Größe mit höchstens `max` px an der langen Kante, nie vergrößert. */
export function fitSize(w, h, max = MAX_EDGE) {
	if (!(w > 0 && h > 0)) throw new PhotoError('format');
	const s = Math.min(1, max / Math.max(w, h));
	return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
}

/** Mittiger Zuschnitt auf 3 : 4 (Vorschaubild). */
export function thumbCrop(w, h) {
	const r = THUMB_W / THUMB_H;
	if (w / h > r) {
		const sw = Math.round(h * r);
		return { sx: Math.round((w - sw) / 2), sy: 0, sw, sh: h };
	}
	const sh = Math.min(h, Math.round(w / r));
	return { sx: 0, sy: Math.round((h - sh) / 2), sw: w, sh };
}

// ——— Metadaten (rein, wie backend/photos/jpeg.go) ———

const SOS = 0xda;
const EOI = 0xd9;
const APP1 = 0xe1;
const APP13 = 0xed;
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const EXIF_ID = ascii('Exif\0');
const XMP_ID = ascii('http://ns.adobe.com/xap/1.0/\0');
const XMP_EXT_ID = ascii('http://ns.adobe.com/xmp/extension/\0');
const IPTC_ID = ascii('Photoshop 3.0\0');
const startsWith = (b, at, id) => at + id.length <= b.length && id.every((x, i) => b[at + i] === x);
const metaId = (b, at) => startsWith(b, at, EXIF_ID) || startsWith(b, at, XMP_ID) || startsWith(b, at, XMP_EXT_ID);
const bytesOf = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b));

/**
 * Kopf eines JPEG ablaufen (SOI bis SOS): je Segment `{ at, marker, end }`, dazu `body` = Beginn der Bilddaten.
 * null, wenn die Bytes kein lesbares JPEG sind.
 */
function headerSegments(b) {
	if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
	const segs = [];
	let i = 2;
	for (;;) {
		if (i + 4 > b.length || b[i] !== 0xff) return null;
		const m = b[i + 1];
		if (m === 0xff) { i++; continue; } // Füllbyte
		if (m === SOS || m === EOI) break;
		if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { segs.push({ at: i, marker: m, end: i + 2 }); i += 2; continue; }
		const n = (b[i + 2] << 8) | b[i + 3];
		if (n < 2 || i + 2 + n > b.length) return null;
		segs.push({ at: i, marker: m, end: i + 2 + n });
		i += 2 + n;
	}
	return { segs, body: i };
}
const isMetaSeg = (b, s) => s.marker === APP13 || (s.marker === APP1 && metaId(b, s.at + 4));

/**
 * Entfernt im Kopf jedes APP1 mit Exif- oder XMP-Kennung und jedes APP13 (IPTC), falls ein Browser sie beim Kodieren
 * schreibt (3.4.1 Schritt 4). Andere Segmente (JFIF, ICC-Profil, Tabellen) bleiben. Wirft bei unlesbaren Bytes.
 */
export function stripMetadata(bytes) {
	const b = bytesOf(bytes);
	const h = headerSegments(b);
	if (!h) throw new PhotoError('format');
	const keep = [b.subarray(0, 2), ...h.segs.filter((s) => !isMetaSeg(b, s)).map((s) => b.subarray(s.at, s.end)), b.subarray(h.body)];
	const out = new Uint8Array(keep.reduce((n, p) => n + p.length, 0));
	let o = 0;
	for (const p of keep) { out.set(p, o); o += p.length; }
	return out;
}

/** Metadaten im Kopf oder als eingebettetes Segment irgendwo in der Datei? Unlesbare Bytes zählen als Treffer. */
export function hasMetadata(bytes) {
	const b = bytesOf(bytes);
	const h = headerSegments(b);
	if (!h) return true;
	if (h.segs.some((s) => isMetaSeg(b, s))) return true;
	for (let i = h.body; i + 4 < b.length; i++) {
		if (b[i] !== 0xff) continue;
		if (b[i + 1] === APP1 && metaId(b, i + 4)) return true;
		if (b[i + 1] === APP13 && startsWith(b, i + 4, IPTC_ID)) return true;
	}
	return false;
}

// ——— Verkleinern im Browser ———

function loadImage(file) {
	const url = URL.createObjectURL(file);
	const img = new Image();
	img.decoding = 'async';
	img.src = url;
	// Safari und Chromium wenden die EXIF-Ausrichtung beim Zeichnen selbst an.
	return img.decode().then(() => ({ img, url }), () => {
		URL.revokeObjectURL(url);
		throw new PhotoError('format');
	});
}
const toBlob = (canvas, q) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));

/** Ausschnitt zeichnen, als JPEG kodieren, Metadaten entfernen und prüfen; Qualität sinkt, bis es unter `limit` passt. */
async function encode(img, crop, w, h, limit) {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	try {
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new PhotoError('size');
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
		for (const q of QUALITIES) {
			const blob = await toBlob(canvas, q);
			if (!blob) throw new PhotoError('size'); // z. B. zu wenig Speicher
			const bytes = stripMetadata(new Uint8Array(await blob.arrayBuffer()));
			if (hasMetadata(bytes)) throw new PhotoError('meta');
			if (bytes.length <= limit) return bytes;
		}
		throw new PhotoError('size');
	} finally {
		canvas.width = canvas.height = 0; // Speicher sofort freigeben (iOS)
	}
}

/**
 * Datei aus der Auswahl → { file, thumb (ArrayBuffer), width, height }. Das Original bleibt nirgends gespeichert.
 * Fehler als PhotoError mit deutschem Text (Format, Größe, Metadaten).
 */
export async function preparePhoto(file) {
	const { img, url } = await loadImage(file);
	try {
		const w = img.naturalWidth;
		const h = img.naturalHeight;
		if (!w || !h) throw new PhotoError('format');
		if (w * h > MAX_SOURCE_PIXELS) throw new PhotoError('size');
		const size = fitSize(w, h);
		const full = await encode(img, { sx: 0, sy: 0, sw: w, sh: h }, size.width, size.height, MAX_FILE_BYTES);
		const thumb = await encode(img, thumbCrop(w, h), THUMB_W, THUMB_H, MAX_THUMB_BYTES);
		return { file: full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength), thumb: thumb.buffer.slice(thumb.byteOffset, thumb.byteOffset + thumb.byteLength), ...size };
	} catch (e) {
		throw e instanceof PhotoError ? e : new PhotoError('size');
	} finally {
		URL.revokeObjectURL(url);
		img.src = '';
	}
}

export const jpegBlob = (bytes) => new Blob([bytes], { type: 'image/jpeg' });

// ——— Liste (rein) ———

/** Datum prüfen: YYYY-MM-DD, gültig, nicht nach heute (wie Körpereinträge). */
export function validPhotoDate(date, today) {
	if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
	const d = new Date(`${date}T12:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date && date <= today;
}

/**
 * Server und Warteschlange zusammen, neueste zuerst. Wartende gewinnen über einen Server-Datensatz mit derselben
 * client_id (angelegt, aber noch nicht aus der Warteschlange genommen), damit nichts doppelt erscheint.
 */
export function mergePhotos(server = [], queue = []) {
	const waiting = new Set(queue.map((q) => q.client_id));
	const list = [
		...queue.map((q) => ({ key: `q:${q.client_id}`, client_id: q.client_id, date: q.date, pose: q.pose, width: q.width, height: q.height, pending: true, error: q.error || '', created: q.client_id })),
		...server.filter((r) => !waiting.has(r.client_id)).map((r) => ({ key: r.id, id: r.id, client_id: r.client_id, date: r.date, pose: r.pose, width: r.width, height: r.height, pending: false, error: '', created: String(r.created || ''), rec: r }))
	];
	return list.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.created < b.created ? 1 : a.created > b.created ? -1 : 0));
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const ymd = (iso) => String(iso).split('-').map(Number);

/** „12 Fotos · seit September“ (anderes Jahr: „seit September 2025“); '' ohne Fotos. */
export function photoSummary(list, today) {
	if (!list.length) return '';
	const oldest = list.reduce((a, p) => (p.date < a ? p.date : a), list[0].date);
	const [y, m] = ymd(oldest);
	const n = list.length;
	return `${n} ${n === 1 ? 'Foto' : 'Fotos'} · seit ${MONTHS[m - 1]}${String(today).slice(0, 4) === String(y) ? '' : ` ${y}`}`;
}

/** „1.10.“ im laufenden Jahr, sonst „1.10.25“ (G). */
export function shortDate(iso, today) {
	const [y, m, d] = ymd(iso);
	return String(today).slice(0, 4) === String(y) ? `${d}.${m}.` : `${d}.${m}.${String(y).slice(2)}`;
}

/** Vorauswahl im Vergleich: ältestes und neuestes Foto (Schlüssel), sonst null. */
export function defaultPair(list) {
	if (list.length < 2) return null;
	return [list.at(-1).key, list[0].key];
}
/** Auswahl ändern: genau zwei bleiben markiert, ein neues ersetzt das zuerst gewählte. */
export function pickPair(pair, key) {
	if (!pair || pair.includes(key)) return pair;
	return [pair[1], key];
}
/** Paar in Reihenfolge links (älter) → rechts (neuer). */
export function orderPair(pair, list) {
	const items = pair.map((k) => list.find((p) => p.key === k)).filter(Boolean);
	if (items.length !== 2) return null;
	return items.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.created < b.created ? -1 : 1));
}

/** Dateiname beim Sichern; gleiche Tage und Ansichten bekommen „-2“, „-3“ … */
export function photoFileNames(list) {
	const seen = new Map();
	return list.map((p) => {
		const base = `trainingslog-foto-${p.date}-${p.pose}`;
		const n = (seen.get(base) || 0) + 1;
		seen.set(base, n);
		return `${base}${n > 1 ? `-${n}` : ''}.jpg`;
	});
}
/** In Gruppen zu `n` teilen (Teilen-Blatt bzw. Downloads nacheinander). */
export const groupsOf = (list, n = SHARE_GROUP) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

// ——— Server ———

const FIELDS = 'id,collectionId,collectionName,client_id,date,pose,file,thumb,width,height,created';

// Zuletzt bekannte Anzahl am Server, nur im Speicher der Seite (nichts auf dem Gerät): Grenze beim Speichern ohne
// Netz (`photoLimitReached`). Nach einem Neuladen ohne Netz unbekannt; dann entscheidet der Server (photo_limit).
let knownServer = null;
/** Fotos des angemeldeten Kontos (höchstens 500 je Konto). Wirft ohne Netz. */
export async function loadServerPhotos() {
	const list = await pb.collection(COLLECTION).getFullList({ sort: '-date,-created', fields: FIELDS, batch: PHOTO_LIMIT });
	knownServer = list.length;
	return list;
}
/** Anzahl am Server (Link-Zeile im Körper-Tab); wirft ohne Netz. */
export async function countServerPhotos() {
	knownServer = (await pb.collection(COLLECTION).getList(1, 1, { fields: 'id' })).totalItems;
	return knownServer;
}
/** Zuletzt in dieser Seite gelesene Anzahl am Server, sonst null. */
export const lastServerCount = () => knownServer;

/**
 * Ist die Grenze von 500 erreicht? `server` = Liste vom Server bzw. null (unbekannt), `queue` = wartende. Ohne
 * Serverstand zählt die zuletzt bekannte Anzahl plus Warteschlange; ist auch die unbekannt, nur die Warteschlange –
 * der Server weist dann ab, und die Abweisung bleibt am Foto stehen, ohne erneuten Upload (`doFlush`).
 */
export function photoLimitReached(server, queue, known = knownServer) {
	if (server) return mergePhotos(server, queue).length >= PHOTO_LIMIT;
	return (known ?? 0) + queue.length >= PHOTO_LIMIT;
}

/** Anzahl wartender Fotos als kurze Zeile, wenn der Serverstand unbekannt ist („1 Foto wartet“); '' ohne. */
export const waitingText = (n) => (n > 0 ? `${n} ${n === 1 ? 'Foto wartet' : 'Fotos warten'}` : '');

let token = null; // { value, at }
/** Kurzlebiges Datei-Token (geschützte Dateien, nur der Besitzer); `fresh` holt ein neues. */
export async function fileToken(fresh = false, now = Date.now()) {
	if (!fresh && token && now - token.at < TOKEN_MS) return token.value;
	const value = await pb.files.getToken();
	token = { value, at: now };
	return value;
}
export const forgetFileToken = () => { token = null; };

/**
 * Geschützte Datei (`file` bzw. `thumb`) als Blob. Ein abgelaufenes Token (401/403/404) ersetzt die App einmal durch
 * ein neues. Ein Weg für Klartext und (ab P4-7) Chiffrat; kein <img src> mit Token in der URL.
 */
export async function fetchPhotoBlob(rec, name = 'thumb', { fetchFn = (...a) => fetch(...a) } = {}) {
	for (let attempt = 0; attempt < 2; attempt++) {
		const t = await fileToken(attempt > 0);
		let res;
		try {
			res = await fetchFn(pb.files.getURL(rec, rec[name], { token: t }), { cache: 'no-store' });
		} catch {
			throw new PhotoError('load');
		}
		if (res.ok) return res.blob();
		if (![401, 403, 404].includes(res.status)) break;
	}
	throw new PhotoError('load');
}

/** Datum bzw. Ansicht eines Fotos am Server ändern (nur online); Dateien bleiben (Hook). */
export const updateServerPhoto = (id, { date, pose }) => pb.collection(COLLECTION).update(id, { date, pose });
export async function deleteServerPhoto(id) {
	await pb.collection(COLLECTION).delete(id);
	if (knownServer) knownServer--;
}

// ——— Warteschlange und Upload ———

/** Neues Foto ablegen und gleich hochladen; gibt die client_id zurück. */
export async function enqueuePhoto({ date, pose, file, thumb, width, height }) {
	const client_id = newClientId(new Date().toISOString());
	await putPendingPhoto({ client_id, date, pose, file, thumb, width, height, error: '' });
	return client_id;
}

let running = null;
let again = false;
// client_ids, die `changePendingPhoto` gerade ändert bzw. löscht: Der Upload lässt sie aus, sonst läse er zwischen
// den Zugriffen auf IndexedDB den alten Stand und lüde ihn hoch (Rennen zwischen Löschen und Vordergrund).
const changing = new Set();
const skipped = new Set();
/** Laufender Upload (Promise) oder null. */
export const uploadingPhotos = () => running;

/**
 * Wartendes Foto ändern (Datum, Ansicht; fehlende Felder bleiben) bzw. löschen (fields = null); nicht während eines
 * Uploads. Eine Änderung setzt eine Abweisung zurück, danach lädt der nächste Upload es wieder hoch.
 */
export async function changePendingPhoto(clientId, fields) {
	if (running) throw new Error('busy');
	if (changing.has(clientId)) throw new Error('busy');
	changing.add(clientId); // vor dem ersten await: ein jetzt startender Upload lässt das Foto aus
	try {
		const it = await pendingPhoto(clientId);
		if (!it) throw new Error('missing');
		if (!fields) return await removePendingPhoto(clientId);
		return await putPendingPhoto({ ...it, date: fields.date ?? it.date, pose: fields.pose ?? it.pose, error: '' });
	} finally {
		changing.delete(clientId);
		// Ein Upload hat es währenddessen ausgelassen: geändert gleich hinterher (gelöscht gibt es nichts mehr).
		if (skipped.delete(clientId) && fields) flushPhotos();
	}
}

/** Abgewiesenes Foto ausdrücklich noch einmal hochladen („Erneut versuchen“); automatisch geschieht das nicht. */
export async function retryPendingPhoto(clientId) {
	await changePendingPhoto(clientId, {});
	return flushPhotos();
}

/** Lädt die Warteschlange hoch; ein zweiter Aufruf während des Uploads hängt einen Durchlauf an (wie bei Aktivitäten). */
export function flushPhotos() {
	if (running) {
		again = true;
		return running;
	}
	running = (async () => {
		do {
			again = false;
			await doFlush();
		} while (again);
	})().finally(() => {
		running = null;
		notifyPhotoQueue();
	});
	notifyPhotoQueue();
	return running;
}
/** Nur, wenn ein Foto auf den Upload wartet; vom Server abgewiesene warten auf eine Änderung bzw. „Erneut versuchen“. */
export async function flushPhotosIfWaiting() {
	if (!(await readPhotoQueue()).some((q) => !q.error)) return;
	return flushPhotos();
}

function ownerOf() {
	try { return localStorage.getItem('tl-owner'); } catch { return null; }
}
async function findPhoto(clientId) {
	const safe = clientId.replace(/[^0-9A-Za-z-]/g, '');
	try { return await pb.collection(COLLECTION).getFirstListItem(`client_id="${safe}"`, { fields: FIELDS }); } catch { return null; }
}

/** Multipart wie die Collection: Felder plus Dateien mit neutralem Namen (der Hook ersetzt ihn ohnehin). */
export function photoForm(it, uid) {
	const f = new FormData();
	f.append('user', uid);
	f.append('client_id', it.client_id);
	f.append('date', it.date);
	f.append('pose', it.pose);
	f.append('width', String(it.width));
	f.append('height', String(it.height));
	f.append('file', new File([it.file], 'photo.jpg', { type: 'image/jpeg' }));
	f.append('thumb', new File([it.thumb], 'photo.jpg', { type: 'image/jpeg' }));
	return f;
}

/** Abweisung vom Server als kurzer deutscher Text, ohne Inhalte. */
export function rejectText(e) {
	const data = e?.response?.data || e?.data?.data || {};
	const codes = Object.values(data).map((x) => x?.code);
	if (codes.includes('photo_limit')) return PHOTO_ERRORS.limit;
	if (codes.includes('photo_meta')) return 'Vom Server abgewiesen: Foto enthält Metadaten.';
	if (codes.some((c) => c === 'photo_plain' || c === 'photo_state')) return 'Vom Server abgewiesen: Fotos nur verschlüsselt.';
	return 'Vom Server abgewiesen.';
}

/**
 * Vorübergehend (wie ohne Netz: abbrechen, später noch einmal, kein Fehler am Foto): keine Antwort, abgebrochen,
 * 401 (Anmeldung abgelaufen; das SDK meldet ab), 408, 429 und 5xx (Wartung). Alles andere (400 mit photo_limit,
 * photo_meta, photo_plain, photo_state, photo_format, photo_size, photo_form … bzw. 403/404/413) ist eine Abweisung
 * und bleibt am Foto stehen.
 */
export const transientError = (e) => !e || e.status === 0 || e.isAbort || [401, 408, 429].includes(e.status) || e.status >= 500;

async function doFlush() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
	if (!pb.authStore.isValid) return;
	const rec = pb.authStore.record;
	const uid = rec?.id;
	const owner = ownerOf();
	if (!uid || (owner && owner !== uid)) return; // Warteschlange gehört dem Besitzer in tl-owner
	if (!canUploadPlain(rec)) return; // verschlüsselt erst mit P4-7; bis dahin bleibt es wartend
	for (const { client_id } of await readPhotoQueue()) {
		if (changing.has(client_id)) { skipped.add(client_id); continue; }
		const it = await pendingPhoto(client_id);
		if (!it) continue; // inzwischen gelöscht
		// Abgewiesen: bis zu einer Änderung bzw. „Erneut versuchen“ nicht wieder hochladen (bis zu 3 MB je Versuch).
		if (it.error) continue;
		if (changing.has(client_id)) { skipped.add(client_id); continue; }
		let saved = null;
		try {
			try {
				saved = await pb.collection(COLLECTION).create(photoForm(it, uid), { fields: FIELDS });
			} catch (e) {
				// 400 = client_id schon vergeben; reachedServer = angelegt, nur die Antwort kam nicht an.
				saved = e?.status === 400 || reachedServer(e) ? await findPhoto(client_id) : null;
				if (!saved) throw e;
			}
		} catch (e) {
			if (transientError(e)) return; // Netz weg, Wartung, Anmeldung: später noch einmal
			const now = await pendingPhoto(client_id);
			if (now) await putPendingPhoto({ ...now, error: rejectText(e) });
			continue;
		}
		if (knownServer !== null) knownServer++;
		await removePendingPhoto(client_id, saved);
	}
}

// ——— Sichern ———

/**
 * Dateien weitergeben: über das Teilen-Blatt, wenn der Browser Dateien teilen kann (iOS: „In Dateien sichern“,
 * „Bild sichern“), sonst je Datei als Download. Muss direkt aus einem Tipp kommen (Teilen braucht eine Nutzergeste).
 */
export async function shareFiles(files, { nav = globalThis.navigator, doc = globalThis.document } = {}) {
	if (nav?.canShare?.({ files })) {
		try {
			await nav.share({ files });
			return 'shared';
		} catch (e) {
			if (e?.name === 'AbortError') return 'aborted';
		}
	}
	for (const f of files) {
		const url = URL.createObjectURL(f);
		const a = doc.createElement('a');
		a.href = url;
		a.download = f.name;
		doc.body.append(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 2000);
	}
	return 'downloaded';
}
