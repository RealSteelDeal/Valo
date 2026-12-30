/// <reference types="@sveltejs/kit" />
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { asset } from '$app/paths';
import { PREFIX, cachesToDelete, cachedResponse, isFilePath, isMediaPath, mediaResponse, precacheFiles } from '$lib/swCache.js';

// App-Shell offline verfügbar machen. API-Aufrufe (/api) gehen immer ans Netz;
// Schreibzugriffe ohne Netz übernimmt die Outbox der App (lib/outbox.js).
// Seiten (HTML) kommen sofort aus der Start-Seite dieses Stands (14. 12. 2026, Wahl des Nutzers): Sie gehört genau zu
// den Chunks dieses Service Workers, und iOS zeigt das statische Startbild, bis die Seite da ist – früher kam sie zuerst
// aus dem Netz und ließ es bei schwachem Empfang bis zu NAV_TIMEOUT_MS stehen. Ein neuer Stand kommt über den neuen
// Service Worker (Prüfung beim Start, skipWaiting/claim) und appUpdate.js („Neue Version bereit“ bzw. Neuladen, sobald
// es sicher ist). Nur ohne Start-Seite im Cache (erste Installation) geht die Anfrage ans Netz. Dateien unter
// /_app/immutable tragen einen Hash im Namen und kommen zuerst aus dem Cache.
// Pfade kommen seit SvelteKit 3 ohne führenden Schrägstrich, verglichen wird mit URL.pathname
const build = immutable.map((f) => asset(f.path));
const files = assets.map((f) => asset(f.path));
const CACHE = `${PREFIX}${version}`;
const SHELL = '/'; // alle Routen laden dieselbe Start-Seite (ssr = false), der Router wählt nach der URL
const ASSETS = [...build, ...precacheFiles(files)];
const IMMUTABLE = new Set(build);
const FILES = new Set([...build, ...files]);
/** Funkloch im Studio: eine hängende Seitenanfrage nicht ewig abwarten (G). */
const NAV_TIMEOUT_MS = 4000;
/** Nie aus dem Cache: Versionsprüfung, Service Worker selbst. */
const NETWORK_ONLY = new Set(['/_app/version.json', '/version.json', '/service-worker.js']);

self.addEventListener('install', (e) => {
	// Nicht gehashte Dateien am HTTP-Cache vorbei holen, damit der Cache zum Stand dieses Service Workers passt.
	const reqs = ASSETS.map((a) => (IMMUTABLE.has(a) ? a : new Request(a, { cache: 'reload' })));
	e.waitUntil(
		caches.open(CACHE)
			.then((c) => c.addAll([...reqs, new Request(SHELL, { cache: 'reload' })]))
			.then(() => self.skipWaiting())
	);
});

// Ältere Stände löschen, den unmittelbar vorigen aber behalten (cachesToDelete).
self.addEventListener('activate', (e) => {
	e.waitUntil(
		caches.keys()
			.then((keys) => Promise.all(cachesToDelete(keys, CACHE).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (e) => {
	const req = e.request;
	const url = new URL(req.url);
	if (req.method !== 'GET' || url.origin !== location.origin) return;
	if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/') || NETWORK_ONLY.has(url.pathname)) return;
	// Ein Link auf eine Datei (Lizenztext, Bild) bekommt die Datei, nicht die Start-Seite der App (SW-01)
	if (req.mode === 'navigate' && !isFilePath(url.pathname, FILES)) {
		e.respondWith(page(req));
		return;
	}
	// Der Bilder-Cache überdauert Stände: nur für eingebettete Bilder, nicht für eine geöffnete Datei (Lizenztext ohne ?v=)
	if (isMediaPath(url.pathname) && req.mode !== 'navigate') {
		e.respondWith(mediaResponse(caches, req, fetch));
		return;
	}
	// Gehashte Dateien, Schriften, Icons: erst der Cache dieses Stands, dann der des vorigen, sonst Netz.
	e.respondWith(cachedResponse(caches, CACHE, req).then((hit) => hit || fetch(req)));
});

async function page(req) {
	const shell = () => caches.open(CACHE).then((c) => c.match(SHELL));
	const hit = await shell().catch(() => null);
	if (hit) return hit;
	const net = fetch(req);
	let timer;
	const late = new Promise((resolve) => { timer = setTimeout(resolve, NAV_TIMEOUT_MS); });
	try {
		const res = await Promise.race([net, late.then(() => null)]);
		if (res && res.status < 500) return res;
		// Netz hängt oder Server startet gerade neu: Start-Seite dieses Stands, sonst doch das Netz.
		return (await shell()) || res || (await net);
	} catch {
		return (await shell()) || Response.error();
	} finally {
		clearTimeout(timer);
	}
}

// Push: Ab iOS 18.4 zeigt Safari Declarative-Web-Push-Nachrichten selbst an; ältere
// Browser landen hier. Jede Nachricht muss sichtbar angezeigt werden, sonst entzieht
// Safari die Erlaubnis.
self.addEventListener('push', (e) => {
	let data = {};
	try { data = e.data?.json() ?? {}; } catch { /* kein JSON */ }
	const n = data.notification || {};
	e.waitUntil(
		self.registration.showNotification(n.title || 'Valo', {
			body: n.body || '',
			tag: n.tag,
			// gleiche Kennung ersetzt die ältere; ohne renotify käme die neue (z. B. Timer fertig nach „noch 3“) lautlos
			renotify: !!n.tag,
			lang: 'de-AT',
			icon: '/icon-192.png',
			badge: '/badge-96.png',
			data: { url: n.navigate || '/' }
		})
	);
});

self.addEventListener('notificationclick', (e) => {
	e.notification.close();
	const url = e.notification.data?.url || '/';
	e.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
			const win = list.find((c) => new URL(c.url).origin === location.origin);
			if (!win) return self.clients.openWindow(url);
			return win.focus().then((w) => w.navigate?.(url)).catch(() => {});
		})
	);
});
