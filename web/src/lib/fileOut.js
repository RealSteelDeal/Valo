// Eine Datei weitergeben (P56-2, Konzept extras-p56.md 3.4): System-Teilen, wenn der Browser Dateien teilen kann, sonst
// Download. In der iPhone-App ohne Teilen-Blatt für Dateien gibt es keinen Weg (ein Download im WKWebView landet nirgends,
// ein natives Plugin kommt erst mit der iOS-Phase): `fileOutMode` = null, die Einstiege bleiben ausgeblendet.
import { isNative } from './platform.js';
import { downloadBlob } from './download.js';

/** 'share' | 'download' | null für eine Datei. */
export function fileOutMode(file, { nav = globalThis.navigator, native = isNative() } = {}) {
	try {
		if (nav?.canShare?.({ files: [file] })) return 'share';
	} catch { /* ältere Browser werfen statt false */ }
	return native ? null : 'download';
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
