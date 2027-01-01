// „Bereit fürs Studio“ (Lukas 23. 12. 2026, Revision von „Übungsbilder nie vorab laden“): Die Bilder der Routine von
// heute kommen schon zuhause in den Bilder-Cache, damit sie im Studio ohne Empfang da sind. Seit 25. 12. 2026 still
// auch die übrigen Routinen des Wochenplans (Start) und die Übungen der laufenden Einheit samt gewählten Geräten
// (wer eine andere Routine startet oder tauscht), seit 1. 1. 2027 danach alle übrigen Bilder des Katalogs (gepackt rund
// 1,7 MB, einmalig), damit auch Tauschen, freie Einheit und Katalog ohne Empfang Bilder haben. Geladen wird über normale Anfragen: Der Service Worker merkt sie sich wie beim Ansehen
// (`mediaResponse`). In der iPhone-App liegen die Bilder im Bundle, dort gibt es nichts zu tun.
import { mediaOf, activityMediaFor, mediaUrl, MEDIA_ITEMS } from './media.js';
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

const pathOf = (url) => {
	const u = new URL(url, 'http://x');
	return u.pathname + u.search;
};

/** Alle Übungsbilder der App (Übungen und Geräte), ohne Dubletten; nie Fotos. */
export const allMediaUrls = () => [...new Set(Object.values(MEDIA_ITEMS).flatMap((item) => item.frames.map(mediaUrl)))];

/** Welche Adressen fehlen im Bilder-Cache? Ohne Cache-Speicher (alter Browser, iPhone-App) fehlt nichts. */
export async function missingMedia(urls, storage = globalThis.caches) {
	if (!storage || !urls.length) return [];
	try {
		const cache = await storage.open(MEDIA_CACHE);
		// einmal die Liste statt je Bild nachsehen: beim ganzen Katalog wären es rund 270 Abfragen bei jedem Öffnen
		const have = new Set((await cache.keys()).map((r) => pathOf(r.url)));
		return urls.filter((u) => !have.has(pathOf(u)));
	} catch {
		return [];
	}
}

/**
 * Fehlende Bilder holen, höchstens `WARM_PARALLEL` zugleich. Fehler (kein Netz, Datei fehlt) zählen nur, sie brechen
 * nichts ab. `go` wird vor jedem Bild gefragt, false hört auf. → Anzahl der gescheiterten Bilder.
 */
export async function warmMedia(urls, { storage = globalThis.caches, fetcher = globalThis.fetch, go = (_failed) => true } = {}) {
	const todo = await missingMedia(urls, storage);
	let failed = 0;
	let next = 0;
	const worker = async () => {
		while (next < todo.length && go(failed)) {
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

/** Nach so vielen gescheiterten Bildern gibt der stille Lauf über den Katalog auf, das nächste Öffnen macht weiter (G). */
export const CATALOG_MAX_FAILS = 5;
let catalogRun = 0;

/**
 * Den übrigen Katalog still nachladen. Ein neuer Aufruf löst den laufenden ab (Start wird oft neu geöffnet), `go` false
 * hält an (Einheit läuft, kein Netz). Was schon da ist, bleibt; der nächste Aufruf holt nur den Rest.
 */
export async function warmCatalog({ go = () => true, ...opts } = {}) {
	const run = ++catalogRun;
	const on = (failed) => run === catalogRun && failed < CATALOG_MAX_FAILS && go();
	// Probe: Bleibt keins davon im Cache (Speicher voll, kein Netz), lüde sonst jedes Öffnen den ganzen Katalog umsonst
	const probe = (await missingMedia(allMediaUrls(), opts.storage)).slice(0, WARM_PARALLEL);
	if (!probe.length || !on(0)) return;
	await warmMedia(probe, { ...opts, go: on });
	if ((await missingMedia(probe, opts.storage)).length === probe.length) return;
	await warmMedia(allMediaUrls(), { ...opts, go: on });
}

/** Sparmodus des Browsers („Datensparmodus“): dann lädt die App nichts von selbst vor, nur auf Tipp. */
export const saveData = (nav = globalThis.navigator) => nav?.connection?.saveData === true;

/** Text der Hinweiszeile auf Start. */
export const missingTitle = (n) => (n === 1 ? '1 Bild für heute fehlt noch' : `${n} Bilder für heute fehlen noch`);
