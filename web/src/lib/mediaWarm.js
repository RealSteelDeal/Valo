// „Bereit fürs Studio“ (Lukas 23. 12. 2026, Revision von „Übungsbilder nie vorab laden“): Die Bilder der Routine von
// heute kommen schon zuhause in den Bilder-Cache, damit sie im Studio ohne Empfang da sind. Seit 25. 12. 2026 still
// auch die übrigen Routinen des Wochenplans (Start) und die Übungen der laufenden Einheit samt gewählten Geräten
// (wer eine andere Routine startet oder tauscht). Nie der Katalog. Geladen wird über normale Anfragen: Der Service Worker merkt sie sich wie beim Ansehen
// (`mediaResponse`). In der iPhone-App liegen die Bilder im Bundle, dort gibt es nichts zu tun.
import { mediaOf, activityMediaFor, mediaUrl } from './media.js';
import { MEDIA_CACHE } from './swCache.js';

/** Gleichzeitige Anfragen beim Vorladen (G): wenige, damit die Start-Seite auf schwachem Netz Vorrang behält. */
export const WARM_PARALLEL = 3;

const framesOf = (media) => (media?.item?.frames || []).map(mediaUrl);

/**
 * Alle Bild-Adressen einer aufgelösten Routine (`resolveTemplate(...).blocks`), ganze Folge je Übung, ohne Dubletten.
 * Ausdauer-Blöcke: das geplante Gerät, bei „Gerät nach Wahl“ das zuletzt genutzte (`last` = { cardio, warm } aus
 * `tl-cardio-last`). `devices` = in der Einheit gewählte Geräte (`fin.parts`), zusätzlich. Übungen ohne Bild (Lücke,
 * draußen) liefern nichts.
 */
export function routineMediaUrls(blocks = [], last = {}, devices = []) {
	const urls = new Set();
	for (const d of devices || []) for (const u of framesOf(d ? activityMediaFor(d) : null)) urls.add(u);
	for (const b of blocks || []) {
		if (b?.cardio) {
			const device = b.cardio.activity || (b.cardio.role === 'main' ? last?.cardio : last?.warm) || '';
			for (const u of framesOf(device ? activityMediaFor(device) : null)) urls.add(u);
		}
		for (const it of b?.items || []) for (const u of framesOf(mediaOf(it.key))) urls.add(u);
	}
	return [...urls];
}

/** Welche Adressen fehlen im Bilder-Cache? Ohne Cache-Speicher (alter Browser, iPhone-App) fehlt nichts. */
export async function missingMedia(urls, storage = globalThis.caches) {
	if (!storage || !urls.length) return [];
	try {
		const cache = await storage.open(MEDIA_CACHE);
		const hits = await Promise.all(urls.map((u) => cache.match(u)));
		return urls.filter((_, i) => !hits[i]);
	} catch {
		return [];
	}
}

/**
 * Fehlende Bilder holen, höchstens `WARM_PARALLEL` zugleich. Fehler (kein Netz, Datei fehlt) zählen nur, sie brechen
 * nichts ab. → Anzahl der Bilder, die danach noch fehlen.
 */
export async function warmMedia(urls, { storage = globalThis.caches, fetcher = globalThis.fetch } = {}) {
	const todo = await missingMedia(urls, storage);
	let failed = 0;
	let next = 0;
	const worker = async () => {
		while (next < todo.length) {
			const url = todo[next++];
			try {
				const res = await fetcher(url);
				if (!res?.ok) failed++;
			} catch {
				failed++;
			}
		}
	};
	await Promise.all(Array.from({ length: Math.min(WARM_PARALLEL, todo.length) }, worker));
	return failed;
}

/** Sparmodus des Browsers („Datensparmodus“): dann lädt die App nichts von selbst vor, nur auf Tipp. */
export const saveData = (nav = globalThis.navigator) => nav?.connection?.saveData === true;

/** Text der Hinweiszeile auf Start. */
export const missingTitle = (n) => (n === 1 ? '1 Bild für heute fehlt noch' : `${n} Bilder für heute fehlen noch`);
