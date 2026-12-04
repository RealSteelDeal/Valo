import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	reloadBlocker, safeToReload, guardedPath, checkDue, reloadAllowed, fullNavigation, appUpdater,
	CHECK_GAP_MS, RELOAD_GAP_MS, RELOAD_KEY, GUARDED_PATHS
} from '../../src/lib/appUpdate.js';

const calm = { native: false, path: '/', running: false, uploading: false, sheet: false, typing: false, toast: false };

test('Neu laden nur, wenn sicher: iPhone-App, laufende Einheit, Upload, geschützte Seite, Sheet, Eingabe, Rückgängig', () => {
	assert.equal(reloadBlocker(calm), null);
	assert.equal(safeToReload(calm), true);
	for (const [k, why] of [['native', 'native'], ['running', 'running'], ['uploading', 'uploading'], ['sheet', 'sheet'], ['typing', 'typing'], ['toast', 'toast']]) {
		assert.equal(reloadBlocker({ ...calm, [k]: true }), why, k);
	}
	for (const p of ['/einheit', '/einheit/', '/einheiten/bearbeiten', '/plan/routine', '/plan/aktualisieren/', '/einstellungen/training']) {
		assert.equal(reloadBlocker({ ...calm, path: p }), 'page', p);
	}
	// Die iPhone-App zuerst: Dort wird nie neu geladen, egal was sonst gilt.
	assert.equal(reloadBlocker({ ...calm, native: true, running: true }), 'native');
});

test('Geschützte Seiten: nur die mit Eingaben, nicht deren Nachbarn', () => {
	assert.ok(GUARDED_PATHS.includes('/einheiten/bearbeiten'));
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
	assert.equal(fullNavigation({ ...nav, state: { ...calm, running: true } }), false);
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
	assert.match(sw, /shells\.at\(-1\)/);
	// API und Admin nie über den Service Worker, /_app/ aber schon (früher schloss '/_' es mit aus)
	assert.match(sw, /startsWith\('\/api\/'\)/);
	assert.match(sw, /startsWith\('\/_\/'\)/);
	assert.doesNotMatch(sw, /startsWith\('\/_'\)/);
});
