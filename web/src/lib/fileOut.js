// Eine Datei weitergeben (P56-2, Konzept extras-p56.md 3.4): System-Teilen, wenn der Browser Dateien teilen kann, sonst
// Download. In der iPhone-App ohne Teilen-Blatt für Dateien gibt es keinen Weg (ein Download im WKWebView landet nirgends,
// ein natives Plugin kommt erst mit der iOS-Phase): `fileOutMode` = null, die Teilen-Einstiege bleiben ausgeblendet;
// Knöpfe zum Sichern (`saveFile`) zeigen dann einen Hinweis.
import { isNative, SERVER } from './platform.js';
import { downloadBlob } from './download.js';

/** 'share' | 'download' | null für eine Datei. */
export function fileOutMode(file, { nav = globalThis.navigator, native = isNative() } = {}) {
	try {
		if (nav?.canShare?.({ files: [file] })) return 'share';
	} catch { /* ältere Browser werfen statt false */ }
	return native ? null : 'download';
}

/**
 * Weg für einen Knopf „Herunterladen“ bzw. „Als Datei sichern“ (Code-Review SW-05): im Browser der Download wie
 * bisher, in der iPhone-App das Teilen-Blatt („In Dateien sichern“), weil ein Download im WKWebView nirgends landet;
 * kann die App keine Dateien teilen, null.
 */
export function saveMode(file, { nav = globalThis.navigator, native = isNative() } = {}) {
	if (!native) return 'download';
	return fileOutMode(file, { nav, native }) === 'share' ? 'share' : null;
}

/** Teilen-Blatt ging nicht auf bzw. scheiterte (kein Abbruch); ein zweiter Tipp kann gehen. */
export const SHARE_FAILED = 'Teilen ging nicht. Bitte noch einmal versuchen.';

/** Hinweis, wenn es in der iPhone-App keinen Weg für eine Datei gibt (T4). */
export const NO_FILE_WAY = `In der App lässt sich hier keine Datei sichern. Im Browser unter ${SERVER.replace('https://', '')} geht es.`;

/**
 * Datei über `saveMode` sichern; direkt aus dem Tipp aufrufen. → 'shared' | 'aborted' | 'downloaded' | 'none'
 * (kein Weg: Aufrufer zeigt `NO_FILE_WAY`); andere Fehler werfen.
 */
export function saveFile(blob, name, opts = {}) {
	const file = blob instanceof File ? blob : new File([blob], name, { type: blob.type });
	const mode = saveMode(file, opts);
	return mode ? giveFile(file, mode, opts) : Promise.resolve('none');
}

/**
 * Datei teilen bzw. sichern; direkt aus dem Tipp aufrufen (ohne vorheriges await, sonst verliert Safari die
 * Nutzeraktivierung). → 'shared' | 'aborted' | 'downloaded'; andere Fehler werfen.
 */
export async function giveFile(file, mode, { nav = globalThis.navigator, download = downloadBlob } = {}) {
	if (mode === 'share') {
		try {
			await nav.share({ files: [file] });
			return 'shared';
		} catch (e) {
			if (e?.name === 'AbortError') return 'aborted';
			throw e;
		}
	}
	download(file, file.name);
	return 'downloaded';
}
