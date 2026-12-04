/// <reference types="@sveltejs/kit" />
import { build, files, version } from '$service-worker';

// App-Shell offline verfügbar machen. API-Aufrufe (/api) gehen immer ans Netz;
// Schreibzugriffe ohne Netz übernimmt die Outbox der App (lib/outbox.js).
// Seiten (HTML) kommen zuerst aus dem Netz, damit ein Neustart nie eine alte index.html bekommt; nur ohne
// Netz (bzw. nach NAV_TIMEOUT_MS) die zwischengespeicherte Start-Seite dieses Stands. Dateien unter
// /_app/immutable tragen einen Hash im Namen und kommen zuerst aus dem Cache.
const PREFIX = 'shell-';
const CACHE = `${PREFIX}${version}`;
const SHELL = '/'; // alle Routen laden dieselbe Start-Seite (ssr = false), der Router wählt nach der URL
const ASSETS = [...build, ...files];
const IMMUTABLE = new Set(build);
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

// Ältere Stände löschen, den unmittelbar vorigen aber behalten: Eine noch offene alte Seite lädt ihre
// Chunks nach (z. B. beim Seitenwechsel), die es am Server nach dem Ausrollen nicht mehr gibt.
self.addEventListener('activate', (e) => {
	e.waitUntil(
		caches.keys().then((keys) => {
			const shells = keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).sort(byVersion);
			const keep = new Set([CACHE, shells.at(-1)]);
			return Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
		}).then(() => self.clients.claim())
	);
});

// Versionen sind Zeitstempel (SvelteKit-Standard); andere Namen ordnen sich davor ein.
function byVersion(a, b) {
	const n = (k) => Number(k.slice(PREFIX.length)) || 0;
	return n(a) - n(b);
}

self.addEventListener('fetch', (e) => {
	const req = e.request;
	const url = new URL(req.url);
	if (req.method !== 'GET' || url.origin !== location.origin) return;
	if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/') || NETWORK_ONLY.has(url.pathname)) return;
	if (req.mode === 'navigate') {
		e.respondWith(page(req));
		return;
	}
	// Gehashte Dateien, Schriften, Icons: Cache (auch der des vorigen Stands), sonst Netz.
	e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});

async function page(req) {
	const shell = () => caches.open(CACHE).then((c) => c.match(SHELL));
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
		self.registration.showNotification(n.title || 'Trainingslog', {
			body: n.body || '',
			tag: n.tag,
			lang: 'de-AT',
			icon: '/icon-192.png',
			badge: '/icon-192.png',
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
