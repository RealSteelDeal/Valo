import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startSource } from '../helpers/startSource.js';
import { cachesToDelete, cachedResponse, PREFIX } from '../../src/lib/swCache.js';
import { trackWrites } from '../../src/lib/writes.js';
import { pageSource } from '../helpers/pageSource.js';
import {
	reloadBlocker, safeToReload, guardedPath, checkDue, reloadAllowed, fullNavigation, appUpdater, chunkFailed, chunkReload, noteNavTarget, CHUNK_GAP_MS,
	CHECK_GAP_MS, RELOAD_GAP_MS, RELOAD_KEY, GUARDED_PATHS
} from '../../src/lib/appUpdate.js';

const calm = { native: false, path: '/', running: false, uploading: false, saving: false, sheet: false, typing: false, unsaved: false, toast: false };

test('Neu laden nur, wenn sicher: iPhone-App, laufende Einheit, Upload, Schreibzugriff, geschützte Seite, Sheet, Eingabe, Ungespeichertes, Rückgängig', () => {
	assert.equal(reloadBlocker(calm), null);
	assert.equal(safeToReload(calm), true);
	for (const [k, why] of [['native', 'native'], ['running', 'running'], ['uploading', 'uploading'], ['saving', 'saving'], ['sheet', 'sheet'], ['typing', 'typing'], ['unsaved', 'unsaved'], ['toast', 'toast']]) {
		assert.equal(reloadBlocker({ ...calm, [k]: true }), why, k);
	}
	for (const p of ['/einheit', '/einheit/', '/einheiten/bearbeiten', '/plan/routine', '/plan/aktualisieren/', '/einstellungen/training', '/einstellungen/sicherheit']) {
		assert.equal(reloadBlocker({ ...calm, path: p }), 'page', p);
	}
	// Die iPhone-App zuerst: Dort wird nie neu geladen, egal was sonst gilt.
	assert.equal(reloadBlocker({ ...calm, native: true, running: true }), 'native');
});

test('Geschützte Seiten: nur die mit Eingaben, nicht deren Nachbarn', () => {
	assert.ok(GUARDED_PATHS.includes('/einheiten/bearbeiten'));
	assert.ok(GUARDED_PATHS.includes('/koerper/aktivitaet'));
	for (const p of ['/', '/einheiten', '/einheiten/', '/plan', '/plan/uebungen', '/einstellungen', '/koerper', '/auswertung', '/einheitx']) {
		assert.equal(guardedPath(p), false, p);
	}
	assert.equal(guardedPath(''), false);
});

test('Prüfung gedrosselt: höchstens einmal je Minute', () => {
	assert.equal(CHECK_GAP_MS, 60_000);
	assert.equal(checkDue(0, 1000), true);
	assert.equal(checkDue(1000, 1000 + CHECK_GAP_MS - 1), false);
	assert.equal(checkDue(1000, 1000 + CHECK_GAP_MS), true);
});

test('Automatisches Neuladen höchstens alle 5 Minuten (Schutz vor Schleifen)', () => {
	assert.equal(RELOAD_GAP_MS, 300_000);
	assert.equal(reloadAllowed(0, 5), true);
	assert.equal(reloadAllowed(1000, 1000 + RELOAD_GAP_MS - 1), false);
	assert.equal(reloadAllowed(1000, 1000 + RELOAD_GAP_MS), true);
	assert.equal(reloadAllowed(5000, 1000), true); // Uhr zurückgestellt
});

test('Nächster sicherer Moment: Link oder goto wird zum vollständigen Seitenaufruf', () => {
	const nav = { pending: true, type: 'link', willUnload: false, sameOrigin: true, state: calm };
	assert.equal(fullNavigation(nav), true);
	assert.equal(fullNavigation({ ...nav, type: 'goto' }), true);
	assert.equal(fullNavigation({ ...nav, pending: false }), false);
	assert.equal(fullNavigation({ ...nav, type: 'popstate' }), false);
	assert.equal(fullNavigation({ ...nav, type: 'leave', willUnload: true }), false);
	assert.equal(fullNavigation({ ...nav, sameOrigin: false }), false);
	// Von einer geschützten Seite weg (z. B. Bearbeiten mit eigener Rückfrage): nicht abfangen.
	assert.equal(fullNavigation({ ...nav, state: { ...calm, path: '/einheiten/bearbeiten' } }), false);
	// Laufende Einheit hindert nicht: sonst lud die alte App die Einheit-Seite aus dem ersetzten Stand (19. 12. 2026)
	assert.equal(fullNavigation({ ...nav, state: { ...calm, running: true } }), true);
	// Ein laufender Schreibzugriff (z. B. Wochenplan am Server) bräche beim Seitenaufruf ab: SvelteKit navigiert.
	assert.equal(fullNavigation({ ...nav, state: { ...calm, saving: true } }), false);
});

function memStorage() {
	const m = new Map();
	return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
}

function rig({ newer = true, state = calm, t = 1_000_000 } = {}) {
	const r = { checks: 0, reloads: 0, updated: false, state, t, newer };
	r.storage = memStorage();
	r.u = appUpdater({
		check: async () => { r.checks++; if (r.newer === 'fail') throw new Error('offline'); r.updated = r.newer; return r.newer; },
		isUpdated: () => r.updated,
		state: () => r.state,
		reload: () => { r.reloads++; },
		now: () => r.t,
		storage: r.storage
	});
	return r;
}

test('appUpdater: neue Version erkannt und sicher → neu laden, Zeitpunkt gemerkt', async () => {
	const r = rig();
	assert.equal(await r.u.run(), true);
	assert.equal(r.reloads, 1);
	assert.equal(r.storage.getItem(RELOAD_KEY), String(r.t));
});

test('appUpdater: gleiche Version → nichts; erneute Prüfung erst nach einer Minute', async () => {
	const r = rig({ newer: false });
	assert.equal(await r.u.run(), false);
	assert.equal(await r.u.run(), false);
	assert.equal(r.checks, 1);
	r.t += CHECK_GAP_MS;
	r.newer = true;
	assert.equal(await r.u.run(), true);
	assert.equal(r.checks, 2);
	assert.equal(r.reloads, 1);
});

test('appUpdater: offline bzw. Fehler der Prüfung → kein Neuladen', async () => {
	const r = rig({ newer: 'fail' });
	assert.equal(await r.u.run(), false);
	assert.equal(r.reloads, 0);
});

test('appUpdater: in der laufenden Einheit erkannt → wartet, lädt beim nächsten sicheren Moment ohne neue Prüfung', async () => {
	const r = rig({ state: { ...calm, path: '/einheit', running: true } });
	assert.equal(await r.u.run(), false);
	assert.equal(r.reloads, 0);
	assert.equal(r.u.maybeReload(), false);
	r.state = calm; // gespeichert, zurück auf der Startseite
	assert.equal(r.u.maybeReload(), true);
	assert.equal(r.reloads, 1);
	assert.equal(r.checks, 1);
});

test('appUpdater: kein zweites automatisches Neuladen binnen 5 Minuten', async () => {
	const r = rig();
	r.storage.setItem(RELOAD_KEY, String(r.t - 10_000));
	assert.equal(await r.u.run(), false);
	assert.equal(r.reloads, 0);
	r.t += RELOAD_GAP_MS;
	assert.equal(r.u.maybeReload(), true);
});

test('appUpdater: iPhone-App prüft gar nicht', async () => {
	const r = rig({ state: { ...calm, native: true } });
	assert.equal(await r.u.run(), false);
	assert.equal(r.checks, 0);
});

test('Service Worker: Seiten zuerst aus dem Netz, Versionsdatei nie aus dem Cache, voriger Stand bleibt', () => {
	const sw = readFileSync(new URL('../../src/service-worker.js', import.meta.url), 'utf8');
	assert.match(sw, /req\.mode === 'navigate'/);
	assert.match(sw, /'\/_app\/version\.json'/);
	assert.match(sw, /SHELL, \{ cache: 'reload' \}/);
	assert.match(sw, /cachesToDelete\(keys, CACHE\)/);
	// Statische Dateien erst aus dem eigenen Stand (caches.match allein bevorzugt den älteren Cache).
	assert.match(sw, /cachedResponse\(caches, CACHE, req\)/);
	assert.doesNotMatch(sw, /caches\.match\(req\)/);
	// API und Admin nie über den Service Worker, /_app/ aber schon (früher schloss '/_' es mit aus)
	assert.match(sw, /startsWith\('\/api\/'\)/);
	assert.match(sw, /startsWith\('\/_\/'\)/);
	assert.doesNotMatch(sw, /startsWith\('\/_'\)/);
});

test('Service Worker: beim Aktivieren bleiben der eigene und genau der vorige Stand', () => {
	assert.equal(PREFIX, 'shell-');
	const keys = ['shell-100', 'shell-300', 'shell-200', 'fremd', 'shell-x'];
	assert.deepEqual(cachesToDelete(keys, 'shell-300').sort(), ['fremd', 'shell-100', 'shell-x']);
	// Erster Stand: nichts zu behalten außer dem eigenen
	assert.deepEqual(cachesToDelete(['shell-300'], 'shell-300'), []);
	// Der vorige ist die höchste andere Version, auch wenn sie numerisch über dem eigenen liegt (Rollback)
	assert.deepEqual(cachesToDelete(['shell-100', 'shell-500', 'shell-300'], 'shell-300'), ['shell-100']);
});

/** CacheStorage wie im Browser: match durchsucht die Caches in der Reihenfolge ihres Anlegens. */
function fakeCaches(list) {
	const caches = new Map(list.map(([name, files]) => [name, new Map(Object.entries(files))]));
	const cache = (m) => ({ match: async (req) => m.get(req) });
	return {
		open: async (name) => { if (!caches.has(name)) caches.set(name, new Map()); return cache(caches.get(name)); },
		match: async (req) => { for (const m of caches.values()) if (m.has(req)) return m.get(req); return undefined; }
	};
}

test('Service Worker: statische Datei aus dem eigenen Stand, Chunk der alten Seite aus dem vorigen', async () => {
	const storage = fakeCaches([
		['shell-100', { '/icon-192.png': 'alt', '/_app/immutable/a.js': 'chunk-alt' }],
		['shell-200', { '/icon-192.png': 'neu' }]
	]);
	assert.equal(await storage.match('/icon-192.png'), 'alt'); // so verhält sich caches.match allein
	assert.equal(await cachedResponse(storage, 'shell-200', '/icon-192.png'), 'neu');
	assert.equal(await cachedResponse(storage, 'shell-200', '/_app/immutable/a.js'), 'chunk-alt');
	assert.equal(await cachedResponse(storage, 'shell-200', '/fehlt.js'), null);
});

test('Service Worker: Dateien aus dem Cache gelten trotz „Vary: Origin“ des Servers (Module kommen mit Origin, vorab geholt wird ohne)', async () => {
	const opts = [];
	const miss = { match: async (_req, o) => { opts.push(o); } };
	await cachedResponse({ open: async () => miss, match: miss.match }, 'shell-1', '/_app/immutable/a.js');
	assert.deepEqual(opts, [{ ignoreVary: true }, { ignoreVary: true }]);
});

test('Schreibzugriffe zählen: nur Nicht-GET, auch bei Fehlern wieder abgezogen', async () => {
	const open = [];
	const client = { send(path, options) { return new Promise((resolve, reject) => open.push({ path, options, resolve, reject })); } };
	const writes = trackWrites(client);
	assert.equal(writes(), 0);
	const get = client.send('/api/collections/sessions/records', {});
	const getDefault = client.send('/api/health');
	assert.equal(writes(), 0);
	const patch = client.send('/api/collections/users/records/u1', { method: 'PATCH' });
	const batch = client.send('/api/batch', { method: 'post' });
	assert.equal(writes(), 2);
	open[2].resolve('ok');
	assert.equal(await patch, 'ok');
	assert.equal(writes(), 1);
	open[3].reject(new Error('offline'));
	await assert.rejects(batch);
	assert.equal(writes(), 0);
	open[0].resolve(1); open[1].resolve(2);
	await Promise.all([get, getDefault]);
	assert.equal(writes(), 0);
});

test('Ungespeicherte Eingaben auf ungeschützten Seiten sind mit data-unsaved markiert', () => {
	const src = (f) => readFileSync(new URL(`../../src/routes/${f}`, import.meta.url), 'utf8');
	const start = startSource();
	assert.match(start, /class="card login"[^>]*data-unsaved=\{email \|\| password/);
	assert.match(start, /class="qrow quick" data-unsaved=\{quickKg\.trim\(\)/);
	assert.match(start, /class="qrow quick" data-quick=\{o\.key\} data-unsaved=\{qv\[o\.key\]\?\.trim\(\)/, 'Schnellzugriff: weitere Messwerte ebenso');
	assert.match(pageSource('koerper'), /<form novalidate data-unsaved=\{formDirty/);
	for (const p of ['koerper', 'puls', 'sicherheit']) assert.match(src(`einstellungen/${p}/+page.svelte`), /data-unsaved=/, p);
	assert.match(src('plan/uebungen/+page.svelte'), /data-unsaved=\{query\.trim\(\)/);
	const layout = src('+layout.svelte');
	assert.match(layout, /unsaved: !!document\.querySelector\('\[data-unsaved\]'\)/);
	assert.match(layout, /saving: pendingWrites\(\) > 0/);
});

test('Gescheitertes Nachladen eines Programmteils: Ziel neu laden, höchstens einmal je Minute, nie in der App', () => {
	assert.equal(chunkFailed(new TypeError('Importing a module script failed.')), true);
	assert.equal(chunkFailed(new TypeError('Failed to fetch dynamically imported module: https://x/_app/a.js')), true);
	assert.equal(chunkFailed(new Error('x is undefined')), false);
	const st = memStorage();
	const went = [];
	const opts = { assign: (u) => went.push(u), here: 'https://a/', now: () => 1_000_000, storage: st };
	noteNavTarget('https://a/einheit');
	assert.equal(chunkReload(new TypeError('Importing a module script failed.'), opts), true);
	assert.deepEqual(went, ['https://a/einheit']);
	// gleich danach noch einmal: keine Schleife
	assert.equal(chunkReload(new TypeError('Importing a module script failed.'), opts), false);
	assert.equal(chunkReload(new TypeError('Importing a module script failed.'), { ...opts, now: () => 1_000_000 + CHUNK_GAP_MS }), true);
	assert.deepEqual(went, ['https://a/einheit', 'https://a/']);
	assert.equal(chunkReload(new Error('anders'), { ...opts, now: () => 9_000_000 }), false);
	assert.equal(chunkReload(new TypeError('Importing a module script failed.'), { ...opts, native: true, now: () => 9_000_000 }), false);
	assert.equal(chunkReload(new TypeError('Failed to fetch dynamically imported module: x'), { ...opts, online: false, now: () => 9_000_000 }), false);
});

// Code-Review 23. 12. 2026, Paket D
test('swFresh: wartet auf den neuen Service Worker, nie länger als die Zeitgrenze, scheitert nie', async () => {
	const { swFresh } = await import('../../src/lib/appUpdate.js');
	const { isFilePath } = await import('../../src/lib/swCache.js');
	assert.equal(await swFresh({ sw: undefined }), 'none');
	assert.equal(await swFresh({ sw: { getRegistration: async () => undefined } }), 'none');
	const mk = (reg) => { const sw = { controller: 'alt', listeners: [], addEventListener(_, f) { this.listeners.push(f); }, getRegistration: async () => reg }; return sw; };
	assert.equal(await swFresh({ sw: mk({ update: async () => {}, installing: null, waiting: null }) }), 'current');
	assert.equal(await swFresh({ sw: mk({ update: async () => { throw new Error('offline'); } }) }), 'failed');
	// neuer Stand wird installiert: erst nach controllerchange weiter
	const sw = mk({ update: async () => {}, installing: {}, waiting: null });
	let done = '';
	const p = swFresh({ sw, wait: 5000 }).then((r) => (done = r));
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(done, '');
	sw.listeners.forEach((f) => f());
	assert.equal(await p, 'taken');
	// Installation scheitert: nicht bis zur Zeitgrenze warten
	const worker = { state: 'installing', addEventListener(_, f) { this.f = f; } };
	const bad = swFresh({ sw: mk({ update: async () => {}, installing: worker, waiting: null }), wait: 5000 });
	await new Promise((r) => setTimeout(r, 10));
	worker.state = 'redundant';
	worker.f();
	assert.equal(await bad, 'failed');
	// hängt: Zeitgrenze
	assert.equal(await swFresh({ sw: mk({ update: () => new Promise(() => {}) }), wait: 20 }), 'late');
	// SW-01: Dateien sind keine Seiten
	const known = new Set(['/manifest.webmanifest', '/_app/immutable/x.js']);
	for (const f of ['/fotos/LICENSES.md', '/media/bp/1.svg', '/manifest.webmanifest', '/icon-192.png']) assert.equal(isFilePath(f, known), true, f);
	for (const page of ['/', '/plan', '/plan/routine', '/einstellungen/training', '/verlauf/']) assert.equal(isFilePath(page, known), false, page);
	const { GUARDED_PATHS } = await import('../../src/lib/appUpdate.js');
	assert.ok(GUARDED_PATHS.includes('/registrieren')); // SW-12
});
