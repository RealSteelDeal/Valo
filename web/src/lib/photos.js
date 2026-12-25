// Fortschrittsfotos in der App (Paket 4, P4-6/P4-7, Konzept docs/konzepte/koerper-p4.md 3.4, 3.5, Entscheidungen
// 12–19): Verkleinern und Vorschaubild auf dem Gerät, Metadaten entfernen (`stripMetadata`) und prüfen (`hasMetadata`,
// wie `HasMetadata` in backend/photos/jpeg.go), Warteschlange in IndexedDB (photoQueue.js), Upload mit client_id ohne
// Duplikate, Abruf der geschützten Dateien mit kurzlebigem Datei-Token als Blob (kein <img src> mit Token-URL, keine
// Kopie auf dem Gerät, F7).
// Zwei Wege (`photoMode`): Bestandskonten ohne `e2e_on` laden JPEG hoch (`canUploadPlain`); alle anderen nur
// verschlüsselt (P4-7, Umschlag je Foto in photoCrypt.js, Schlüssel aus vaultKey.js) – ohne entsperrten Schlüssel bzw.
// ohne eingerichtete Verschlüsselung („Später“) bleibt das Foto in der Warteschlange. Nach dem Einschalten lädt
// `convertPhotos` alte unverschlüsselte Fotos um (client_id `<alt>-e`) und übernimmt `enc.next` nach einem neuen
// Schlüssel. Die App wertet Fotos nicht aus (3.4.4). Nie in Mitteilungen, CSV, Apple Health, Tipps oder externe
// Anfragen (Test in photos.test.js).
import { pb } from './pb.js';
import { isNative } from './platform.js';
import { uploadsHeld } from './consent.js';
import { reachedServer, transientError } from './safeSend.js';
import { newClientId } from './outbox.js';
import { isLegacyAccount } from './legacy.js';
import { noteVault } from './userField.js';
import { loadVaultKey, onVaultKey, vaultPaused, onVaultResume } from './vaultKey.js';
import { sealed, sealPhoto, openPhoto, wrapFor, addNextKey, promoteNext } from './photoCrypt.js';
import { readPhotoQueue, pendingPhoto, putPendingPhoto, removePendingPhoto, notifyPhotoQueue } from './photoQueue.js';
import { removedIds } from './deleteHidden.js';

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
/**
 * AES-GCM hängt 16 Byte an: Verschlüsselt gilt die Grenze am Server für Chiffrat + Tag. Kodiert wird deshalb immer mit
 * diesem Abstand, damit ein Foto knapp unter der Grenze auch verschlüsselt passt (Korrektur A28).
 */
export const GCM_TAG_BYTES = 16;
export const ENCODE_FILE_BYTES = MAX_FILE_BYTES - GCM_TAG_BYTES;
export const ENCODE_THUMB_BYTES = MAX_THUMB_BYTES - GCM_TAG_BYTES;
export const PHOTO_LIMIT = 500;
/** Größer als ~100 MP decodieren wir nicht (G): Speicher am Telefon, eher Fehlermeldung als Absturz. */
export const MAX_SOURCE_PIXELS = 100e6;
/** „Alle Fotos sichern“: Gruppen zu 10 (G). */
export const SHARE_GROUP = 10;
/** Datei-Token neu holen, bevor es abläuft (PocketBase: 180 s, G). */
export const TOKEN_MS = 100e3;
export const COLLECTION = 'body_photos';

export const PHOTO_ERRORS = {
	format: 'Dieses Bildformat kann die App nicht lesen. Bitte ein JPEG- oder PNG-Foto wählen.',
	meta: 'Foto ließ sich nicht sicher verkleinern. Bitte ein anderes Foto wählen.',
	size: 'Dieses Foto ist zu groß für die App. Bitte ein kleineres wählen.',
	load: 'Foto lädt gerade nicht. Später noch einmal öffnen.',
	limit: `Höchstens ${PHOTO_LIMIT} Fotos je Konto.`,
	locked: 'Erst auf diesem Gerät entsperren.',
	unreadable: 'Nicht mehr lesbar.'
};
export class PhotoError extends Error {
	constructor(code) {
		super(PHOTO_ERRORS[code] || code);
		this.code = code;
	}
}

/**
 * Texte der Seite (4), ehrlich nach dem Weg des Kontos. Diese gelten für jedes Konto bzw. den unverschlüsselten Weg
 * (Bestandskonto ohne `e2e_on`); die Texte zur Verschlüsselung stehen in PHOTO_VAULT und erscheinen nur über
 * `photoTexts` bei Konten, die nur verschlüsselt speichern (consentText.test.js).
 */
// L-T36: kurz „Nur für dich sichtbar.“; Konto und „Nie in Mitteilungen …“ stehen unter „Wie werden Fotos gespeichert?“
export const PHOTO_PRIVATE = { title: 'Nur für dich sichtbar', text: '' };
/** Rückfall für `photosAvailable(record, false)`; seit F-E4 (`VAULT_READY`) erscheint er nicht mehr (Review P4-7). */
export const PHOTO_LATER = 'Fortschrittsfotos kommen für dein Konto zusammen mit der Verschlüsselung auf dem Gerät.';
export const PHOTO_STORAGE = 'Fotos liegen verkleinert und ohne Standort- und Kameradaten unverschlüsselt am Server von Valo, nur dein Konto kann sie abrufen. Sicherungen des Servers enthalten sie, bis die Sicherung überschrieben wird. Wer den Server betreibt, hat technisch Zugriff auf den Speicher. Ohne Freigabe für andere. Nie in Mitteilungen, CSV oder Apple Health.';
/** Ab dem ersten Foto unter dem Raster; im leeren Zustand steht der Aufnahme-Tipp (L-T80). */
export const PHOTO_EMPTY = 'Vergleichen geht ab zwei Fotos.';
/** L-T36: der Aufnahme-Tipp steht im Sheet „Foto speichern“, wo er hilft. */
export const PHOTO_TIP = 'Gleiches Licht, gleiche Haltung und gleicher Abstand machen Fotos vergleichbar.';
export const PHOTO_OFFLINE = 'Ohne Netz siehst du nur Fotos, die noch auf diesem Gerät warten.';

/**
 * Was am Server im Klartext bleibt (3.5: `date`, `pose`, `width`, `height`, Dateigröße und Anzahl; dazu Zeitpunkt über
 * `created`/`client_id`). Abschnitt 4 des Konzepts nannte nur Datum und Ansicht; die Texte nennen alles (Review P4-7).
 */
export const PHOTO_READABLE = 'Datum, Ansicht, Bildmaße, Dateigröße, Anzahl und Zeitpunkt des Hochladens';
/** Texte für Konten mit Verschlüsselung bzw. ohne eingerichtete Verschlüsselung (3.5, 4). */
export const PHOTO_VAULT = {
	storage: `Fotos werden auf deinem Gerät verkleinert, ohne Standort- und Kameradaten gespeichert und verschlüsselt. Am Server von Valo liegen sie nur verschlüsselt; lesbar sind ${PHOTO_READABLE}. Nie in Mitteilungen, CSV oder Apple Health.`,
	setupStorage: `Fotos werden auf deinem Gerät verkleinert und ohne Standort- und Kameradaten gespeichert. Zum Server gehen sie erst nach dem Einrichten der Verschlüsselung, dann nur verschlüsselt; lesbar bleiben ${PHOTO_READABLE}. Nie in Mitteilungen, CSV oder Apple Health.`,
	// „hochgeladen“ statt „gesichert“: „Alle Fotos sichern“ meint das Weitergeben als JPEG (Einfach 5)
	// L-T80: Zustand und Handlungsbedarf in einem Satz; „Verschlüsselung einrichten“ als eigene Zeile darunter
	setup: 'Bis du die Verschlüsselung einrichtest, bleiben Fotos nur auf diesem Gerät.',
	// L-T80: Speicherort steht schon im Satz über dem Raster
	setupPrivate: { title: 'Nur für dich sichtbar', text: '' },
	setupAction: 'Verschlüsselung einrichten',
	locked: 'Deine Fotos sind verschlüsselt. Entsperre dieses Gerät, um sie zu sehen und neue hochzuladen.',
	lockedTile: 'Entsperren',
	lockedDetail: 'Dieses Foto ist verschlüsselt. Erst auf diesem Gerät entsperren, dann ist es hier zu sehen.',
	unlockAction: 'Entsperren',
	unreadableTile: 'Nicht mehr lesbar',
	unreadableDetail: 'Dieses Foto lässt sich nicht mehr entschlüsseln – der Schlüssel dazu ist nicht mehr da. Es lässt sich nur noch löschen.',
	compareLocked: 'Erst auf diesem Gerät entsperren.',
	compareUnreadable: 'Vergleichen geht ab zwei lesbaren Fotos derselben Ansicht.',
	backupNone: 'Keine lesbaren Fotos zum Sichern.',
	// kurz: Warum es wartet, sagt der Hinweis über dem Raster (keine Dublette, Einfach 8)
	savedLocal: 'Foto auf diesem Gerät gespeichert.',
	backupLocked: 'Erst auf diesem Gerät entsperren.',
	converting: (done, total) => `Fotos werden verschlüsselt: ${done} von ${total}`,
	// Umladen abgewiesen (z. B. ein älteres Foto knapp an der Größengrenze, Korrektur A28): nicht still lassen
	notConverted: (n) => (n === 1 ? '1 Foto ließ sich nicht verschlüsselt neu hochladen und liegt weiter unverschlüsselt am Server.' : `${n} Fotos ließen sich nicht verschlüsselt neu hochladen und liegen weiter unverschlüsselt am Server.`)
};

/**
 * Seite „Verschlüsselung“ (Einrichten, Entsperren): Einstellungen → Konto → Verschlüsselung, gebaut mit Freunde F-E4
 * (freunde-e2e.md 7.2, 7.8).
 */
export const VAULT_PATH = '/einstellungen/sicherheit';
/** Gibt es die Seite? Seit F-E4 ja: Hinweise verlinken sie, und jedes Konto hat die Fotos-Seite (`photosAvailable`). */
export const VAULT_READY = true;

// ——— Konto ———

/** Darf dieses Konto Fotos unverschlüsselt hochladen? Nur Bestandskonten ohne `e2e_on` (3.5, 6.18). */
export const canUploadPlain = (record) => !!record && isLegacyAccount(record) && !record.e2e_on;
/**
 * Fotos-Seite und Link-Zeile im Körper-Tab (7.1): Bestandskonten ohne `e2e_on`, Konten mit Verschlüsselung und – sobald
 * man sie einrichten kann (`VAULT_READY`, F-E4) – alle. Bis dahin hätten neue Konten keinen Weg, wartende Fotos je
 * hochzuladen; sie lägen unbefristet nur auf dem Gerät (Review P4-7, wie unter P4-6 nur der Hinweis PHOTO_LATER).
 */
export const photosAvailable = (record, ready = VAULT_READY) => !!record && (ready || canUploadPlain(record) || !!record.e2e_on);

/**
 * Weg neuer Fotos (3.5, gleiche Regel wie vault.MustEncrypt am Server): 'plain' (Bestandskonto ohne `e2e_on`),
 * 'encrypt' (Verschlüsselung an, Schlüssel dieses Kontos entsperrt), 'locked' (an, Gerät nicht entsperrt bzw. älterer
 * Schlüssel), 'setup' (neues Konto ohne eingerichtete Verschlüsselung, „Später“). Bei 'locked'/'setup' bleibt das Foto
 * in der Warteschlange.
 */
export function photoMode(record, key) {
	if (canUploadPlain(record)) return 'plain';
	if (!record?.e2e_on) return 'setup';
	const kid = record.crypt?.kid;
	return key && kid && key.kid === kid ? 'encrypt' : 'locked';
}

/**
 * Was ein Foto am Server auf diesem Gerät ist (3.5): 'plain' (ohne Umschlag), 'open' (Schlüssel passt zu `kid` oder
 * `next`), 'locked' (passt zum Schlüssel des Kontos, das Gerät ist aber nicht entsperrt) bzw. 'unreadable'
 * (verschlüsselt mit einem Schlüssel, den das Konto nicht mehr hat, z. B. nach „Verschlüsselte Angaben zurücksetzen“).
 */
export function photoView(enc, record, key) {
	if (!sealed(enc)) return 'plain';
	if (key && wrapFor(enc, key.kid)) return 'open';
	const kid = record?.e2e_on && record.crypt?.kid;
	return kid && wrapFor(enc, kid) ? 'locked' : 'unreadable';
}

/**
 * Texte der Seite nach dem Weg des Kontos: { storage, wait, private } – `wait` = Satz über wartende Fotos bzw. '',
 * `private` = Kasten „Nur für dich sichtbar“ (ohne Einrichten liegen Fotos noch nicht am Konto).
 */
export function photoTexts(record) {
	if (canUploadPlain(record)) return { storage: PHOTO_STORAGE, wait: '', private: PHOTO_PRIVATE };
	if (!record?.e2e_on) return { storage: PHOTO_VAULT.setupStorage, wait: PHOTO_VAULT.setup, private: PHOTO_VAULT.setupPrivate };
	return { storage: PHOTO_VAULT.storage, wait: '', private: PHOTO_PRIVATE };
}

/** Satz unter „Vergleich“, wenn keine zwei Fotos zu vergleichen sind: nach dem Grund (gesperrt bzw. nicht mehr lesbar). */
export function compareText(views) {
	if (views.includes('locked')) return PHOTO_VAULT.compareLocked;
	if (views.includes('unreadable')) return PHOTO_VAULT.compareUnreadable;
	return 'Vergleichen geht ab zwei Fotos derselben Ansicht.';
}

/** Meldung nach „Alle Fotos sichern“: n weitergegeben, nicht mehr lesbare ehrlich genannt. */
export function backupDoneText(n, unreadable = 0) {
	const head = unreadable ? `${n} ${n === 1 ? 'Foto' : 'Fotos'} weitergegeben` : n === 1 ? 'Foto weitergegeben' : `Alle ${n} Fotos weitergegeben`;
	return unreadable ? `${head}, ${unreadable} nicht mehr lesbar.` : `${head}.`;
}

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
const APP2 = 0xe2;
const APP13 = 0xed;
const COM = 0xfe;
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const EXIF_ID = ascii('Exif\0');
const XMP_ID = ascii('http://ns.adobe.com/xap/1.0/\0');
const XMP_EXT_ID = ascii('http://ns.adobe.com/xmp/extension/\0');
const IPTC_ID = ascii('Photoshop 3.0\0');
const ICC_ID = ascii('ICC_PROFILE\0');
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
// Kommentar (COM) und APP2 ohne Farbprofil (Mehrbild-Verzeichnis, FlashPix) zählen seit der Server-Prüfung 23. 12. 2026 (N12) dazu
const isMetaSeg = (b, s) => s.marker === APP13 || s.marker === COM || (s.marker === APP1 && metaId(b, s.at + 4)) || (s.marker === APP2 && !startsWith(b, s.at + 4, ICC_ID));

/**
 * Entfernt im Kopf jedes APP1 mit Exif- oder XMP-Kennung, jedes APP13 (IPTC), jeden Kommentar und jedes APP2 ohne
 * Farbprofil, falls ein Browser sie beim Kodieren schreibt (3.4.1 Schritt 4). Andere Segmente (JFIF, ICC-Profil, Tabellen) bleiben. Wirft bei unlesbaren Bytes.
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
		const full = await encode(img, { sx: 0, sy: 0, sw: w, sh: h }, size.width, size.height, ENCODE_FILE_BYTES);
		const thumb = await encode(img, thumbCrop(w, h), THUMB_W, THUMB_H, ENCODE_THUMB_BYTES);
		return { file: full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength), thumb: thumb.buffer.slice(thumb.byteOffset, thumb.byteOffset + thumb.byteLength), ...size };
	} catch (e) {
		throw e instanceof PhotoError ? e : new PhotoError('size');
	} finally {
		URL.revokeObjectURL(url);
		img.src = '';
	}
}

/**
 * Beliebiges Bild → JPEG-Bytes (ArrayBuffer) mit höchstens `max` px Kante und `limit` Byte, ohne Metadaten
 * (Bild an einer Meldung, report.js). Fehler wie preparePhoto.
 */
export async function prepareImage(file, max = MAX_EDGE, limit = ENCODE_FILE_BYTES) {
	const { img, url } = await loadImage(file);
	try {
		const w = img.naturalWidth;
		const h = img.naturalHeight;
		if (!w || !h) throw new PhotoError('format');
		if (w * h > MAX_SOURCE_PIXELS) throw new PhotoError('size');
		const size = fitSize(w, h, max);
		const out = await encode(img, { sx: 0, sy: 0, sw: w, sh: h }, size.width, size.height, limit);
		return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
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
	// Schon umgeladen (P4-7): Das unverschlüsselte Original verschwindet, sobald die verschlüsselte Fassung `<alt>-e`
	// am Server oder in der Warteschlange liegt, auch wenn das Löschen des Originals noch aussteht.
	const done = new Set([...waiting, ...server.filter((r) => sealed(r.enc)).map((r) => r.client_id)]);
	const list = [
		...queue.map((q) => ({ key: `q:${q.client_id}`, client_id: q.client_id, date: q.date, pose: q.pose, width: q.width, height: q.height, pending: true, error: q.error || '', created: q.client_id })),
		...server
			.filter((r) => !waiting.has(r.client_id) && (sealed(r.enc) || !done.has(convertedId(r))))
			.map((r) => ({ key: r.id, id: r.id, client_id: r.client_id, date: r.date, pose: r.pose, width: r.width, height: r.height, pending: false, error: '', created: String(r.created || ''), sealed: sealed(r.enc), rec: r }))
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
/**
 * Vergleich ohne Vorauswahl (L-V23): erneuter Tipp hebt die Wahl auf, bis zwei kommen dazu, ein drittes ersetzt das
 * zuerst gewählte. Die Reihenfolge (Vorher links) ordnet `orderPair` nach Datum.
 */
export function togglePick(pair = [], key) {
	if (pair.includes(key)) return pair.filter((k) => k !== key);
	return pair.length < 2 ? [...pair, key] : [pair[1], key];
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
		const base = `valo-foto-${p.date}-${p.pose}`;
		const n = (seen.get(base) || 0) + 1;
		seen.set(base, n);
		return `${base}${n > 1 ? `-${n}` : ''}.jpg`;
	});
}
/** In Gruppen zu `n` teilen (Teilen-Blatt bzw. Downloads nacheinander). */
export const groupsOf = (list, n = SHARE_GROUP) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

// ——— Server ———

const FIELDS = 'id,collectionId,collectionName,client_id,date,pose,file,thumb,width,height,enc,created';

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
			throw loadError(0);
		}
		if (res.ok) return res.blob();
		if (attempt || ![401, 403, 404].includes(res.status)) throw loadError(res.status);
	}
}
/** `load` mit dem HTTP-Status (0 = keine Antwort): Das Umladen unterscheidet so Netz von einer fehlenden Datei. */
const loadError = (status) => Object.assign(new PhotoError('load'), { status });

/** Datenschlüssel des angemeldeten Kontos ({ uid, kid, key }) bzw. null; ohne `e2e_on` wird `tl-vault` nicht geöffnet. */
async function accountKey(rec = pb.authStore.record) {
	if (!rec?.id || !rec.e2e_on) return null;
	try { return await loadVaultKey(rec.id); } catch { return null; }
}

/** Kennung des entsperrten Schlüssels dieses Kontos auf diesem Gerät bzw. null (für `photoMode`/`photoView` der Seite). */
export async function accountKid() {
	return (await accountKey())?.kid ?? null;
}
/** Meldet einen neuen bzw. vergessenen Schlüssel (Fotos-Seite: Kacheln neu laden). */
export const onPhotoAccess = (f) => onVaultKey(() => f());

/** Was dieses Foto auf diesem Gerät ist (`photoView` mit dem angemeldeten Konto und seinem Schlüssel). */
export async function photoViewOf(rec) {
	if (!sealed(rec?.enc)) return 'plain';
	const user = pb.authStore.record;
	return photoView(rec.enc, user, await accountKey(user));
}

const toBytes = async (x) => (x instanceof Uint8Array ? x : x instanceof ArrayBuffer ? new Uint8Array(x) : new Uint8Array(await x.arrayBuffer()));

/**
 * Bild eines Fotos zum Anzeigen bzw. Sichern (Blob, JPEG). Verschlüsselte werden auf dem Gerät entschlüsselt (3.5),
 * erst nach der Prüfung, ob der Schlüssel passt (sonst kein Abruf). Fehler: PhotoError `locked` (Gerät nicht
 * entsperrt), `unreadable` (Schlüssel nicht mehr da bzw. Daten passen nicht), `load` (Netz).
 */
export async function photoImage(rec, part = 'thumb', { fetchFn } = {}) {
	if (!sealed(rec?.enc)) return fetchPhotoBlob(rec, part, fetchFn ? { fetchFn } : undefined);
	const user = pb.authStore.record;
	const key = await accountKey(user);
	const view = photoView(rec.enc, user, key);
	if (view !== 'open') throw new PhotoError(view === 'locked' ? 'locked' : 'unreadable');
	const blob = await fetchPhotoBlob(rec, part, fetchFn ? { fetchFn } : undefined);
	try {
		const bytes = await openPhoto({ key: key.key, kid: key.kid, uid: user.id, clientId: rec.client_id, enc: rec.enc, part, bytes: await toBytes(blob) });
		return jpegBlob(bytes);
	} catch (e) {
		throw new PhotoError(e?.code === 'unavailable' ? 'load' : 'unreadable');
	}
}

/** Datum bzw. Ansicht eines Fotos am Server ändern (nur online); Dateien bleiben (Hook). */
export const updateServerPhoto = (id, { date, pose }) => pb.collection(COLLECTION).update(id, { date, pose });
export async function deleteServerPhoto(id) {
	await pb.collection(COLLECTION).delete(id);
	if (knownServer) knownServer--;
}

// Von der Person gelöschte Datensätze (diese Seite): Das Umladen legt sie nicht verschlüsselt neu an.
const removed = new Set();
// … ebenso nach einem Neustart: zum Löschen vorgemerkt (Löschen mit Rückgängig, `tl-delete-wait`) bzw. dort schon gelöscht
const isRemoved = (id) => removed.has(id) || removedIds().has(id);

/** Datensatz mit dieser client_id bzw. null (404); wirft bei anderen Fehlern (z. B. ohne Netz). */
async function lookupPhoto(clientId) {
	const safe = clientId.replace(/[^0-9A-Za-z-]/g, '');
	try {
		return await pb.collection(COLLECTION).getFirstListItem(`client_id="${safe}"`, { fields: FIELDS });
	} catch (e) {
		if (e?.status === 404) return null;
		throw e;
	}
}

/**
 * Foto am Server löschen (nur online), samt seinem Gegenstück aus dem Umladen (Review P4-7): zur verschlüsselten
 * Fassung `<alt>-e` das noch nicht gelöschte Original, zum Original eine schon angelegte Fassung `<alt>-e`. Erst das
 * unverschlüsselte, dann das verschlüsselte – bricht es dazwischen ab, bleibt kein Klartext zurück, und das Foto ist
 * noch zu sehen. Gibt die gelöschten IDs zurück.
 */
export async function removeServerPhoto(rec) {
	const isSealed = sealed(rec.enc);
	const pairCid = isSealed ? (String(rec.client_id || '').endsWith('-e') ? rec.client_id.slice(0, -2) : '') : convertedId(rec);
	const added = [rec.id];
	const gone = [];
	removed.add(rec.id);
	try {
		const other = pairCid ? await lookupPhoto(pairCid) : null;
		const partner = other && other.id !== rec.id && sealed(other.enc) !== isSealed ? other : null;
		if (partner) {
			removed.add(partner.id);
			added.push(partner.id);
		}
		const order = partner ? (isSealed ? [partner.id, rec.id] : [rec.id, partner.id]) : [rec.id];
		for (const id of order) {
			await deleteIgnoringGone(id); // schon weg (anderes Gerät) zählt als gelöscht
			gone.push(id);
		}
		return order;
	} catch (e) {
		for (const id of added) if (!gone.includes(id)) removed.delete(id);
		throw e;
	}
}

/**
 * Server-Foto nach Kennung löschen (verzögertes Löschen mit Rückgängig, `deleteWait.js`), samt Gegenstück aus dem
 * Umladen; schon weg (anderes Gerät) zählt als gelöscht.
 */
export async function removeServerPhotoById(id) {
	let rec;
	try {
		rec = await pb.collection(COLLECTION).getOne(id, { fields: FIELDS });
	} catch (e) {
		if (e?.status === 404) return [id];
		throw e;
	}
	return removeServerPhoto(rec);
}
/** Gerade gelöscht und noch zurückholbar: das Umladen (Verschlüsseln) lässt es bis dahin aus. */
export const holdPhoto = (id) => void removed.add(id);
export const releasePhoto = (id) => void removed.delete(id);

/** Wartendes Foto löschen; `undo()` legt es samt Bild wieder in die Warteschlange (L-W05 für Fotos). */
export async function deletePendingPhotoUndoable(clientId) {
	const entry = await pendingPhoto(clientId);
	await changePendingPhoto(clientId, null);
	return entry ? async () => { await putPendingPhoto(entry); flushPhotos(); return true; } : null;
}

// ——— Warteschlange und Upload ———

/** Neues Foto ablegen und gleich hochladen; gibt die client_id zurück. */
export async function enqueuePhoto({ date, pose, file, thumb, width, height }) {
	const client_id = newClientId(new Date().toISOString());
	// `sealed`: aufgenommen, als das Konto nur verschlüsselt hochladen durfte. Setzt ein anderes Gerät die
	// Verschlüsselung inzwischen zurück, geht es nie still unverschlüsselt hoch (Korrektur A6).
	// `user` = Konto, dem es gehört; der Upload nimmt es nie unter einem anderen (A12, wie Outbox und Aktivitäten).
	const user = pb.authStore.record?.id || '';
	await putPendingPhoto({ client_id, user, date, pose, file, thumb, width, height, error: '', ...(canUploadPlain(pb.authStore.record) ? {} : { sealed: true }) });
	return client_id;
}

/** Text an einem verschlüsselt aufgenommenen Foto, wenn das Konto inzwischen unverschlüsselt hochlädt (A6). */
export const SEALED_RESET_TEXT = 'Die Verschlüsselung wurde zurückgesetzt. Dieses Foto lädt die App nur auf deinen Wunsch hoch, dann unverschlüsselt („Erneut hochladen“).';

let running = null;
let again = false;
// client_ids, die `changePendingPhoto` gerade ändert bzw. löscht: Der Upload lässt sie aus, sonst läse er zwischen
// den Zugriffen auf IndexedDB den alten Stand und lüde ihn hoch (Rennen zwischen Löschen und Vordergrund).
const changing = new Set();
const skipped = new Set();
/** Laufender Upload (Promise) oder null. */
export const uploadingPhotos = () => running;
// Angehalten (Schlüssel neu erzeugen, Zurücksetzen; F-E5): Upload bzw. Umladen setzen aus und folgen nach dem Freigeben.
let resume = false;
const held = () => {
	if (!vaultPaused()) return false;
	resume = true;
	return true;
};
onVaultResume(() => {
	if (!resume) return;
	resume = false;
	flushPhotosIfWaiting().catch(() => {});
});
/** Erfüllt, wenn kein Upload und kein Umladen mehr läuft (beide setzen aus, solange angehalten ist). */
export const photosIdle = () => Promise.all([running, converting].map((p) => p?.catch(() => {})));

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
		const { sealed, ...rest } = it;
		// „Erneut hochladen“ (`fields.sealed === false`) ist die ausdrückliche Zustimmung zum Hochladen ohne Verschlüsselung
		const keep = sealed && fields.sealed !== false ? { sealed } : {};
		return await putPendingPhoto({ ...rest, ...keep, date: fields.date ?? it.date, pose: fields.pose ?? it.pose, error: '' });
	} finally {
		changing.delete(clientId);
		// Ein Upload hat es währenddessen ausgelassen: geändert gleich hinterher (gelöscht gibt es nichts mehr).
		if (skipped.delete(clientId) && fields) flushPhotos();
	}
}

/**
 * Abgewiesenes Foto ausdrücklich noch einmal hochladen („Erneut versuchen“); automatisch geschieht das nicht. Die
 * Zustimmung zum Hochladen ohne Verschlüsselung (`sealed` fällt weg, A6) gilt nur für den Hinweis nach dem Zurücksetzen;
 * bei jeder anderen Abweisung bleibt die Marke, sonst ginge das Foto nach einem späteren Zurücksetzen still hoch.
 */
export async function retryPendingPhoto(clientId) {
	const it = await pendingPhoto(clientId);
	await changePendingPhoto(clientId, it?.error === SEALED_RESET_TEXT ? { sealed: false } : {});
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
	if ((await readPhotoQueue()).some((q) => !q.error)) await flushPhotos();
	return convertPhotos();
}

function ownerOf() {
	try { return localStorage.getItem('tl-owner'); } catch { return null; }
}
async function findPhoto(clientId) {
	const safe = clientId.replace(/[^0-9A-Za-z-]/g, '');
	try { return await pb.collection(COLLECTION).getFirstListItem(`client_id="${safe}"`, { fields: FIELDS }); } catch { return null; }
}

/**
 * Multipart wie die Collection: Felder plus Dateien mit neutralem Namen (der Hook ersetzt ihn ohnehin). Mit `box`
 * (Ergebnis von `sealPhoto`) verschlüsselt: `enc` als JSON, Dateien als `application/octet-stream` (3.5).
 */
export function photoForm(it, uid, box = null) {
	const f = new FormData();
	f.append('user', uid);
	f.append('client_id', it.client_id);
	f.append('date', it.date);
	f.append('pose', it.pose);
	f.append('width', String(it.width));
	f.append('height', String(it.height));
	if (box) {
		f.append('enc', JSON.stringify(box.enc));
		f.append('file', new File([box.file], 'photo.bin', { type: 'application/octet-stream' }));
		f.append('thumb', new File([box.thumb], 'photo.bin', { type: 'application/octet-stream' }));
	} else {
		f.append('file', new File([it.file], 'photo.jpg', { type: 'image/jpeg' }));
		f.append('thumb', new File([it.thumb], 'photo.jpg', { type: 'image/jpeg' }));
	}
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
export { transientError }; // liegt in safeSend.js, geteilt mit Outbox und Aktivitäten

const vaultCodes = (e) => Object.values(e?.response?.data || e?.data?.data || {}).some((x) => ['photo_plain', 'photo_state', 'photo_form'].includes(x?.code));

// Stand von `e2e_on`/`crypt` vom Server (ein anderes Gerät hat eingerichtet, neu erzeugt oder zurückgesetzt), höchstens
// einmal je Minute, außer nach einer Abweisung (G); übernimmt ihn über `noteVault` in den angemeldeten Datensatz.
let vaultAt = 0;
async function refreshVault(uid, force = false) {
	if (!force && Date.now() - vaultAt < 60e3) return false;
	vaultAt = Date.now();
	try {
		noteVault(uid, await pb.collection('users').getOne(uid, { fields: 'e2e_on,crypt' }));
		return true;
	} catch {
		return false;
	}
}

/** Angemeldetes Konto, dem die Warteschlange gehört, und sein Weg; null ohne Netz, Anmeldung bzw. bei fremdem Besitzer. */
async function uploadContext() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
	if (!pb.authStore.isValid) return null;
	const uid = pb.authStore.record?.id;
	const owner = ownerOf();
	if (!uid || (owner && owner !== uid)) return null; // Warteschlange gehört dem Besitzer in tl-owner
	let key = await accountKey();
	let mode = photoMode(pb.authStore.record, key);
	if ((mode === 'setup' || mode === 'locked') && (await refreshVault(uid))) {
		key = await accountKey();
		mode = photoMode(pb.authStore.record, key);
	}
	return { uid, key, mode };
}

async function doFlush() {
	if (held() || uploadsHeld()) return; // uploadsHeld: ohne Einwilligung A (Freunde F6) wartet das Foto auf dem Gerät
	const ctx = await uploadContext();
	// „Später“ bzw. gesperrt: bleibt wartend, bis eingerichtet bzw. entsperrt ist (onVaultKey startet den Upload).
	if (!ctx || (ctx.mode !== 'plain' && ctx.mode !== 'encrypt')) return;
	const { uid, key, mode } = ctx;
	for (const { client_id } of await readPhotoQueue()) {
		if (held()) return; // Schlüssel wechselt: mit dem neuen Stand weiter
		if (changing.has(client_id)) { skipped.add(client_id); continue; }
		const it = await pendingPhoto(client_id);
		if (!it) continue; // inzwischen gelöscht
		if (it.user && it.user !== uid) continue; // Foto eines anderen Kontos (A12); ältere ohne `user` gelten als eigene
		// Abgewiesen: bis zu einer Änderung bzw. „Erneut versuchen“ nicht wieder hochladen (bis zu 3 MB je Versuch).
		if (it.error) continue;
		// Verschlüsselt aufgenommen, Konto inzwischen zurückgesetzt (anderes Gerät): nie still unverschlüsselt (A6)
		if (mode === 'plain' && it.sealed) {
			await putPendingPhoto({ ...it, error: SEALED_RESET_TEXT });
			continue;
		}
		if (changing.has(client_id)) { skipped.add(client_id); continue; }
		let box = null;
		if (mode === 'encrypt') {
			try {
				box = await sealPhoto({ key: key.key, kid: key.kid, uid, clientId: client_id, file: await toBytes(it.file), thumb: await toBytes(it.thumb) });
			} catch {
				return; // WebCrypto gerade nicht verfügbar: später noch einmal, nie unverschlüsselt
			}
		}
		let saved;
		try {
			try {
				saved = await pb.collection(COLLECTION).create(photoForm(it, uid, box), { fields: FIELDS });
			} catch (e) {
				// 400 = client_id schon vergeben; reachedServer = angelegt, nur die Antwort kam nicht an.
				saved = e?.status === 400 || reachedServer(e) ? await findPhoto(client_id) : null;
				if (!saved) throw e;
			}
		} catch (e) {
			if (transientError(e)) return; // Netz weg, Wartung, Anmeldung: später noch einmal
			// Anderes Gerät hat die Verschlüsselung eingerichtet, den Schlüssel neu erzeugt bzw. zurückgesetzt: Stand holen
			// und mit dem neuen Weg noch einmal, statt das Foto als abgewiesen zu markieren.
			if (vaultCodes(e) && (await refreshVault(uid, true))) {
				const nowKey = await accountKey();
				const next = photoMode(pb.authStore.record, nowKey);
				if (next !== mode || (next === 'encrypt' && nowKey.kid !== key.kid)) {
					if (next === 'plain' || next === 'encrypt') again = true;
					return;
				}
			}
			const now = await pendingPhoto(client_id);
			if (now) await putPendingPhoto({ ...now, error: rejectText(e) });
			continue;
		}
		if (knownServer !== null) knownServer++;
		await removePendingPhoto(client_id, saved);
	}
}

// ——— Umladen und Schlüsselwechsel (P4-7) ———

/** client_id der verschlüsselten Fassung eines alten Fotos (3.5): Umladen ist so wiederholbar ohne Duplikate. */
export const convertedId = (r) => `${r.client_id || r.id}-e`;

let converting = null;
// Je Konto und Schlüssel einmal je geöffneter Seite (G): danach nur noch nach einem neuen Schlüssel.
const converted = new Set();
let progress = null;
const progressListeners = new Set();
const setProgress = (p) => {
	progress = p;
	progressListeners.forEach((f) => f(p));
};
/** Laufendes Umladen: { done, total } bzw. null. */
export const conversionProgress = () => progress;
let rejectedN = 0;
/** Fotos, die das letzte Umladen nicht verschlüsselt anlegen konnte (abgewiesen; sie bleiben unverschlüsselt). */
export const conversionRejected = () => rejectedN;
export const onConversion = (f) => {
	progressListeners.add(f);
	return () => progressListeners.delete(f);
};

/** Updates von `enc` in Batches zu höchstens 100 (Batch-API, eine Transaktion je Batch). */
async function updateEncs(items) {
	for (const group of groupsOf(items, 100)) {
		const b = pb.createBatch();
		for (const { id, enc } of group) b.collection(COLLECTION).update(id, { enc });
		await b.send();
	}
}

const allServerPhotos = () => pb.collection(COLLECTION).getFullList({ sort: 'created', fields: FIELDS, batch: PHOTO_LIMIT });

/**
 * Nach dem Einschalten der Verschlüsselung (3.5): unverschlüsselte Fotos am Server herunterladen, auf dem Gerät
 * verschlüsseln, als `<alt>-e` neu anlegen und das Original löschen. Wiederholbar: Liegt `<alt>-e` schon am Server
 * bzw. in der Warteschlange, wird nur noch das Original gelöscht. Bei 500 Fotos wartet die neue Fassung auf dem Gerät,
 * bis das Original gelöscht ist. Danach `enc.next` übernehmen, wo ein anderes Gerät den Schlüssel neu erzeugt hat.
 * Fortschritt über `onConversion` („Fotos werden verschlüsselt: x von y“).
 */
export function convertPhotos() {
	if (!converting) converting = doConvert().finally(() => { converting = null; });
	return converting;
}

async function doConvert() {
	if (held()) return 0;
	const ctx = await uploadContext();
	if (!ctx || ctx.mode !== 'encrypt') return 0;
	const { uid, key } = ctx;
	const tag = `${uid}:${key.kid}`;
	if (converted.has(tag)) return 0;
	let list;
	try { list = await allServerPhotos(); } catch { return 0; }
	const byCid = new Map(list.map((r) => [r.client_id, r]));
	const plain = list.filter((r) => !sealed(r.enc));
	const promote = list.map((r) => ({ id: r.id, enc: promoteNext(r.enc, key.kid) })).filter((x) => x.enc);
	let done = 0;
	let rejected = 0;
	let queued = false;
	let later = false; // Netz weg, Wartung, Anmeldung: beim nächsten Auslöser noch einmal
	try {
		if (plain.length) setProgress({ done, total: plain.length });
		for (const r of plain) {
			// Fehler je Foto (Review P4-7): vorübergehend → abbrechen und später weiter, dauerhaft (z. B. Datei fehlt,
			// 404) → nur dieses Foto auslassen, damit es die übrigen nicht blockiert.
			if (held()) { later = true; break; }
			try {
				if (isRemoved(r.id)) continue; // gerade gelöscht (Seite): nicht verschlüsselt neu anlegen
				const res = await convertFor(r, byCid, uid, key);
				if (res === 'rejected') rejected++;
				if (res === 'skip' || res === 'rejected') continue;
				if (res === 'queued') queued = true;
			} catch (e) {
				if (retryLater(e)) { later = true; break; }
				continue;
			}
			setProgress({ done: ++done, total: plain.length });
		}
		// `next` übernehmen, auch wenn das Umladen abbrach bzw. Fotos ausgelassen wurden (nicht während eines Wechsels)
		if (promote.length && held()) later = true;
		else if (promote.length) {
			try { await updateEncs(promote); } catch (e) { if (retryLater(e)) later = true; }
		}
		if (!later) converted.add(tag); // dauerhafte Abweisungen: in dieser Seite nicht wieder versuchen
		rejectedN = rejected;
	} finally {
		setProgress(null);
		notifyPhotoQueue();
	}
	if (queued) flushPhotos();
	return done;
}

/** Vorübergehend (`transientError`) bzw. ohne HTTP-Status (WebCrypto, IndexedDB, Abriss beim Lesen): später noch einmal. */
const retryLater = (e) => transientError(e) || typeof e?.status !== 'number';

/**
 * Ein Foto umladen und das Original löschen → 'ok' | 'queued' | 'skip'; wirft Fehler (vorübergehende wie dauerhafte).
 * Löscht die Person das Foto, während es umgeladen wird (`removeServerPhoto`), wird die neue Fassung wieder entfernt.
 */
async function convertFor(r, byCid, uid, key) {
	const target = convertedId(r);
	const have = byCid.get(target);
	let res = 'ok';
	if (!(have && sealed(have.enc)) && !(await pendingPhoto(target))) {
		res = await convertOne(r, target, uid, key);
		if (res === 'skip' || res === 'rejected') return res; // gelöscht bzw. abgewiesen: Original bleibt
	}
	await deleteIgnoringGone(r.id);
	if (isRemoved(r.id)) {
		const now = await lookupPhoto(target);
		if (now) await deleteIgnoringGone(now.id);
		if (res === 'queued') await removePendingPhoto(target);
	}
	return res;
}

async function deleteIgnoringGone(id) {
	try {
		await deleteServerPhoto(id);
	} catch (e) {
		if (e?.status !== 404) throw e;
	}
}

/**
 * Ein Foto umladen → 'ok' | 'queued' (Grenze erreicht, wartet auf dem Gerät) | 'skip' (während des Ladens gelöscht) |
 * 'rejected' (abgewiesen bzw. verschlüsselt zu groß); wirft sonst.
 */
async function convertOne(r, target, uid, key) {
	const file = await toBytes(await fetchPhotoBlob(r, 'file'));
	const thumb = await toBytes(await fetchPhotoBlob(r, 'thumb'));
	if (isRemoved(r.id)) return 'skip'; // während des Ladens gelöscht
	// älteres Foto knapp unter der Grenze: mit dem GCM-Tag zu groß, der Server nähme es nicht (A28)
	if (file.length + GCM_TAG_BYTES > MAX_FILE_BYTES || thumb.length + GCM_TAG_BYTES > MAX_THUMB_BYTES) return 'rejected';
	const it = { client_id: target, date: r.date, pose: r.pose, width: r.width, height: r.height };
	const box = await sealPhoto({ key: key.key, kid: key.kid, uid, clientId: target, file, thumb });
	try {
		await pb.collection(COLLECTION).create(photoForm(it, uid, box), { fields: 'id' });
		return 'ok';
	} catch (e) {
		if ((e?.status === 400 || reachedServer(e)) && sealed((await findPhoto(target))?.enc)) return 'ok';
		if (transientError(e)) throw e;
		const codes = Object.values(e?.response?.data || {}).map((x) => x?.code);
		if (codes.includes('photo_limit')) {
			await putPendingPhoto({ ...it, user: uid, file: file.buffer, thumb: thumb.buffer, error: '' });
			return 'queued';
		}
		return 'rejected';
	}
}

/**
 * Für „Schlüssel neu erzeugen“ (F-E5, freunde-e2e.md 7.7 b), vor dem Update am Konto: je verschlüsseltes Foto den
 * Foto-Schlüssel zusätzlich mit dem neuen DEK als `enc.next` einpacken (Batch ≤ 100). `kid` bleibt die des Kontos,
 * die Dateien bleiben. Ein noch nicht übernommenes `next` eines früheren Wechsels wird dabei zu `kid`. Wirft bei einem
 * Fehler – dann das Konto nicht ändern. Gibt die Anzahl zurück. Fotos, die schon jetzt nicht lesbar sind, bleiben.
 */
export async function preparePhotoKeyChange({ key, kid, nextKey, nextKid }) {
	const uid = pb.authStore.record?.id;
	const items = [];
	for (const r of await allServerPhotos()) {
		if (!sealed(r.enc)) continue;
		const base = r.enc.kid === kid ? r.enc : promoteNext(r.enc, kid);
		if (!base) continue;
		if (base.next?.kid === nextKid) continue; // schon vorbereitet
		items.push({ id: r.id, enc: await addNextKey({ key, kid, uid, clientId: r.client_id, enc: base, nextKey, nextKid }) });
	}
	await updateEncs(items);
	return items.length;
}

/**
 * Nach dem Update am Konto (Korrektur A7): Fotos, die ein anderes Gerät zwischen dem Vorbereiten und dem Update noch
 * mit der alten Kennung hochgeladen hat, haben kein `next`. Ein `next` ließe sich jetzt nicht mehr anhängen (der Server
 * verlangt `kid` = Kennung des Kontos, das schon die neue trägt); deshalb den Foto-Schlüssel mit dem alten DEK auspacken
 * und gleich mit dem neuen als `kid`/`wk` einpacken, solange der alte Schlüssel im Speicher liegt (Dateien und IVs
 * bleiben). Batch ≤ 100; Anzahl. Fotos mit `next` für die neue Kennung übernimmt `finishPhotoKeyChange`.
 */
export async function rewrapPhotoKeyChange({ key, kid, nextKey, nextKid }) {
	const uid = pb.authStore.record?.id;
	const items = [];
	for (const r of await allServerPhotos()) {
		if (!sealed(r.enc) || r.enc.kid === nextKid || r.enc.next?.kid === nextKid || !wrapFor(r.enc, kid)) continue;
		const withNext = await addNextKey({ key, kid, uid, clientId: r.client_id, enc: r.enc, nextKey, nextKid });
		items.push({ id: r.id, enc: promoteNext(withNext, nextKid) });
	}
	await updateEncs(items);
	return items.length;
}

/** Nach dem Update am Konto (F-E5): `next` mit der neuen Kennung wird `kid` (Batch ≤ 100); Anzahl. */
export async function finishPhotoKeyChange(kid) {
	const items = (await allServerPhotos()).map((r) => ({ id: r.id, enc: promoteNext(r.enc, kid) })).filter((x) => x.enc);
	await updateEncs(items);
	return items.length;
}

/** Verschlüsselte Fotos am Server (Zeile im Dialog „Verschlüsselte Angaben zurücksetzen“, F-E5). */
export async function countSealedPhotos() {
	return (await allServerPhotos()).filter((r) => sealed(r.enc)).length;
}

/**
 * „Verschlüsselte Angaben zurücksetzen“ (F-E5, nach der Rückfrage): verschlüsselte Fotos löschen, bevor das Konto
 * zurückgesetzt wird – danach ließen sie sich nicht mehr öffnen (3.5). Batch ≤ 100; { deleted, failed }.
 */
export async function deleteSealedPhotos() {
	const ids = (await allServerPhotos()).filter((r) => sealed(r.enc)).map((r) => r.id);
	let deleted = 0;
	let failed = 0;
	for (const group of groupsOf(ids, 100)) {
		const b = pb.createBatch();
		for (const id of group) b.collection(COLLECTION).delete(id);
		try {
			await b.send();
			deleted += group.length;
		} catch {
			failed += group.length;
		}
	}
	if (knownServer !== null) knownServer = Math.max(0, knownServer - deleted);
	return { deleted, failed };
}

/** Teil des Dialogs „Zurücksetzen“: „und ein Fortschrittsfoto“ / „und 3 Fortschrittsfotos“; '' ohne. */
export const resetPhotosLine = (n) => (n > 0 ? (n === 1 ? 'und ein Fortschrittsfoto' : `und ${n} Fortschrittsfotos`) : '');

// Neuer Schlüssel (eingerichtet bzw. entsperrt, F-E4): Wartendes verschlüsselt hochladen, alte Fotos umladen.
onVaultKey((k) => {
	if (k) flushPhotosIfWaiting();
});

// ——— Sichern ———

/**
 * Dateien weitergeben: über das Teilen-Blatt, wenn der Browser Dateien teilen kann (iOS: „In Dateien sichern“,
 * „Bild sichern“), sonst je Datei als Download. Muss direkt aus einem Tipp kommen (Teilen braucht eine Nutzergeste).
 * In der iPhone-App landet ein Download nirgends (SW-05): dort 'failed' statt eines Downloads ohne Wirkung.
 * → 'shared' | 'aborted' | 'downloaded' | 'failed'
 */
export async function shareFiles(files, { nav = globalThis.navigator, doc = globalThis.document, native = isNative() } = {}) {
	if (nav?.canShare?.({ files })) {
		try {
			await nav.share({ files });
			return 'shared';
		} catch (e) {
			if (e?.name === 'AbortError') return 'aborted';
		}
	}
	if (native) return 'failed';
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
