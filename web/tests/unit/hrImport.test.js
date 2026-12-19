import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { enqueue, flush, readOutbox } from '../../src/lib/outbox.js';
import {
	importSamples, sampleStep, fillGaps, sessionWindow, overlapSec, matchSessions, fits, decide, hrSourceOf, buildHr, cardioAvg, importedParts, servedBy,
	shortcutUrl, isoLocal, importInfo, openImports, nearbyText, NO_HR_TEXT, applyPending, applyServer, clearServer, clearPending, syncHrImports, readKeyStatus, canFetchHealth, createKey, revokeKey, refreshKeyStatus
} from '../../src/lib/hrImport.js';
import { CSV_HEADER } from '../../src/lib/stats.js';

const T0 = Date.parse('2026-12-04T15:00:00Z'); // Start der Einheit
const pbDate = (ms) => new Date(ms).toISOString().replace('T', ' ');
/** Import ab `fromMs` mit Werten je `every` Sekunden. */
function imp({ fromMs = T0, n = 60, every = 1, bpm = (i) => 100 + (i % 10), id = 'imp1', source = 'Polar Flow' } = {}) {
	const t = [], b = [];
	for (let i = 0; i < n; i++) { t.push(i * every); b.push(typeof bpm === 'function' ? bpm(i) : bpm); }
	return { id, from: pbDate(fromMs), to: pbDate(fromMs + (n - 1) * every * 1000), n, source, samples: { t, bpm: b } };
}
const session = (o = {}) => ({ started: new Date(T0).toISOString(), ended: new Date(T0 + 30 * 60000).toISOString(), duration_min: 30, hr_avg: 0, ...o });

beforeEach(() => {
	localStorage.clear();
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
});

test('importSamples: Sekunden ab from → ms, nur 25–240, sortiert', () => {
	const x = { from: pbDate(T0), samples: { t: [2, 0, 1, 3], bpm: [90, 24, 241, 25] } };
	assert.deepEqual(importSamples(x), [{ t: T0 + 2000, bpm: 90 }, { t: T0 + 3000, bpm: 25 }]);
	assert.deepEqual(importSamples({ from: '', samples: { t: [0], bpm: [80] } }), []);
	assert.deepEqual(importSamples({}), []);
});

test('sessionWindow mit und ohne ended', () => {
	assert.deepEqual(sessionWindow(session()), [T0, T0 + 30 * 60000]);
	assert.deepEqual(sessionWindow({ started: pbDate(T0), duration_min: 45 }), [T0, T0 + 45 * 60000]);
	assert.deepEqual(sessionWindow({ started: pbDate(T0), ended: '', duration_min: 10 }), [T0, T0 + 10 * 60000]);
});

test('Kandidaten: jede Einheit ab 60 s Überlappung, kurze Importe innerhalb der Einheit, Doppelte mehrdeutig', () => {
	const x = imp({ n: 600 }); // 10 min ab T0
	const a = { session: session(), ref: 'a' };
	const b = { session: session({ started: new Date(T0 + 9 * 60000).toISOString(), ended: new Date(T0 + 40 * 60000).toISOString() }), ref: 'b' };
	assert.equal(overlapSec(x, sessionWindow(a.session)), 599);
	// b überlappt den Import nur 59 s: nur a
	assert.deepEqual(matchSessions(x, [b, a]).matches.map((c) => c.ref), ['a']);
	const late = { session: session({ started: new Date(T0 + 599 * 1000 - 59000).toISOString() }), ref: 'late' };
	assert.deepEqual(matchSessions(x, [late]).matches, [], 'unter 60 s Überlappung');
	const twin = { session: session(), ref: 'twin' };
	assert.deepEqual(matchSessions(x, [a, twin]), { ambiguous: true });
	assert.deepEqual(matchSessions(x, []).matches, []);
	// Ein Lauf über zwei Einheiten mit Pause dazwischen (Widget: letzte 6 h): beide bekommen ihren Teil.
	const long = imp({ fromMs: T0 - 5 * 60000, n: 100 * 60 }); // 14:55–16:35
	const first = { session: session({ ended: new Date(T0 + 60 * 60000).toISOString() }), ref: 'first' };
	const second = { session: session({ started: new Date(T0 + 65 * 60000).toISOString(), ended: new Date(T0 + 95 * 60000).toISOString() }), ref: 'second' };
	assert.deepEqual(matchSessions(long, [first, second]).matches.map((c) => c.ref), ['first', 'second']);
	// Ein einzelner Wert bzw. wenige Sekunden: passen, wenn sie ganz in der Einheit liegen.
	const one = { from: pbDate(T0 + 30 * 60000), to: pbDate(T0 + 30 * 60000), samples: { t: [0], bpm: [120] } };
	assert.equal(overlapSec(one, sessionWindow(first.session)), 0);
	assert.ok(fits(one, sessionWindow(first.session)));
	assert.ok(fits(imp({ fromMs: T0 + 60000, n: 50 }), sessionWindow(first.session)), '50 s innerhalb');
	assert.ok(!fits(one, sessionWindow(second.session)));
	assert.deepEqual(matchSessions(one, [first, second]).matches.map((c) => c.ref), ['first']);
	assert.equal(buildHr(one, sessionWindow(first.session)).series.meta.n, 1);
});

test('decide: alle Fälle inkl. Altdaten ohne hr_source', () => {
	assert.equal(decide(null), 'none');
	assert.equal(decide(session()), 'apply');
	assert.equal(decide(session({ hr_avg: 120, hr_source: 'health' })), 'apply');
	assert.equal(decide(session({ hr_avg: 120, hr_source: 'gurt' })), 'ask');
	assert.equal(decide(session({ hr_avg: 120 })), 'ask', 'Altdaten mit Puls = Gurt');
	assert.equal(decide(session({ hr_avg: 0, hr_source: '' })), 'apply');
	assert.equal(hrSourceOf(session({ hr_avg: 120 })), 'gurt');
	assert.equal(hrSourceOf(session()), '');
});

test('buildHr: Reihe ab started, Werte davor/danach verworfen, 1 s → 5-s-Mittel, Ø/Max, Angaben zur Übertragung', () => {
	// 20 s vor dem Start bis 40 s danach, Werte 100 … 159
	const x = imp({ fromMs: T0 - 20000, n: 60, bpm: (i) => 100 + i });
	const hr = buildHr(x, [T0, T0 + 30000]);
	assert.equal(hr.series.step, 5);
	assert.deepEqual(hr.series.bpm, [122, 127, 132, 137, 142, 147]);
	assert.equal(hr.avg, 135);
	assert.equal(hr.max, 147);
	assert.deepEqual(hr.series.meta, { n: 30, every: 1, filled: 0, source: 'Polar Flow', imp: 'imp1', upd: '' });
	// Lücke bei dichten Messungen bleibt null (wie beim Gurt)
	const gap = { from: pbDate(T0), samples: { t: [0, 1, 2, 3, 4, 20, 21, 22, 23, 24], bpm: Array(10).fill(90) } };
	assert.deepEqual(buildHr(gap, [T0, T0 + 25000]).series.bpm, [90, null, null, null, 90]);
	assert.equal(buildHr(imp({ fromMs: T0 + 3600000 }), [T0, T0 + 60000]), null, 'nichts im Fenster');
});

test('fillGaps (G): seltene Messungen füllen Lücken bis 60 s mit dem letzten Wert', () => {
	const sparse = importSamples({ from: pbDate(T0), samples: { t: [0, 15, 30, 120, 135], bpm: [100, 110, 120, 130, 140] } });
	assert.equal(sampleStep(sparse), 15);
	const { list, filled } = fillGaps(sparse);
	assert.deepEqual(list.filter((x) => x.t < T0 + 30000).map((x) => [(x.t - T0) / 1000, x.bpm]), [[0, 100], [5, 100], [10, 100], [15, 110], [20, 110], [25, 110]]);
	assert.ok(!list.some((x) => x.t > T0 + 30000 && x.t < T0 + 120000), '90 s Lücke bleibt leer');
	assert.equal(filled, 6);
	const hr = buildHr({ from: pbDate(T0), samples: { t: [0, 15, 30], bpm: [100, 110, 120] } }, [T0, T0 + 35000]);
	assert.deepEqual(hr.series.bpm, [100, 100, 100, 110, 110, 110, 120]);
	assert.equal(hr.series.meta.every, 15);
	assert.equal(hr.series.meta.filled, 4);
	// dichte Messungen: nichts gefüllt
	assert.equal(fillGaps(importSamples(imp({ n: 30 }))).filled, 0);
});

test('buildHr mit früherem Health-Import: zusammengeführt, neue Werte gewinnen', () => {
	const prev = { step: 5, bpm: [80, 80, 80, 80] };
	const hr = buildHr({ from: pbDate(T0 + 5000), samples: { t: [0, 1, 2, 3, 4], bpm: [90, 90, 90, 90, 90] } }, [T0, T0 + 20000], prev);
	assert.deepEqual(hr.series.bpm, [80, 90, 80, 80]);
});

test('cardioAvg: nur Teile ohne Ø, Fenster nach Rolle', () => {
	const series = { step: 5, bpm: [...Array(120).fill(100), ...Array(120).fill(140)] }; // 10 min 100, 10 min 140
	const cardio = [
		{ role: 'warm', phase: 'aufwaermen', minutes: 10, avg_hr: 0 },
		{ role: 'main', phase: 'ausdauer', minutes: 10, avg_hr: 0 },
		{ role: 'main', phase: 'ausdauer', minutes: 5, avg_hr: 133 },
		{ phase: 'aufwaermen', minutes: 0, avg_hr: 0 }
	];
	// Hauptteile liegen nacheinander vor dem Ende: der 5-min-Teil (mit eigenem Ø) zuletzt, der 10-min-Teil davor.
	assert.deepEqual(cardioAvg(series, cardio, 1200), { 0: 100, 1: 120 });
	// Altzeile ohne Rolle: aufwaermen → Anfang
	assert.deepEqual(cardioAvg(series, [{ phase: 'aufwaermen', minutes: 5, avg_hr: 0 }], 1200), { 0: 100 });
	// Früher importierte Werte (imported) werden neu gerechnet, ohne Messung im Fenster auf 0 gesetzt.
	assert.deepEqual(cardioAvg(series, [{ role: 'warm', minutes: 10, avg_hr: 99 }, { role: 'main', minutes: 10, avg_hr: 150 }], 1200, [0]), { 0: 100 });
	assert.deepEqual(cardioAvg({ step: 5, bpm: [] }, [{ role: 'warm', minutes: 10, avg_hr: 99 }], 1200, [0]), { 0: 0 });
});

test('importedParts: Werte aus meta.parts, je Wert einmal, selbst geänderte bleiben', () => {
	const cardio = [{ avg_hr: 120 }, { avg_hr: 0 }, { avg_hr: 130 }, { avg_hr: 120 }, { avg_hr: 125 }];
	assert.deepEqual(importedParts(cardio, { parts: [120, 130] }), [0, 2]);
	assert.deepEqual(importedParts(cardio, { parts: [120, 120] }), [0, 3]);
	assert.deepEqual(importedParts(cardio, null), []);
	assert.deepEqual(importedParts(cardio, { parts: 'x' }), []);
});

test('nearbyText: angekommen, aber nicht zugeordnet – Anzahl und Abstand, sonst nichts', () => {
	const s = session();
	const one = { id: 'o', from: pbDate(T0 + 31 * 60000), to: pbDate(T0 + 31 * 60000), samples: { t: [0], bpm: [120] } };
	const text = nearbyText([{ imp: one, info: { n: 1, every: 0 }, state: 'unmatched' }], s);
	assert.match(text, /^Angekommen: 1 Wert – zu wenig oder außerhalb der Einheit/);
	assert.match(text, /Offene Puls-Importe/);
	assert.match(nearbyText([{ imp: imp({ id: 'm' }), info: { n: 60, every: 1 }, state: 'ambiguous' }], s), /60 Werte · Abstand 1\u00a0s – passt zu mehreren Einheiten/);
	const far = imp({ id: 'f', fromMs: T0 + 5 * 3600000 });
	assert.equal(nearbyText([{ imp: far, info: { n: 60, every: 1 }, state: 'unmatched' }], s), '', 'außerhalb des Knopf-Zeitraums');
	assert.equal(nearbyText([{ imp: one, info: { n: 1 }, state: 'unmatched', dropped: true }], s), '');
	assert.equal(nearbyText([], s), '');
	assert.match(NO_HR_TEXT, /Vielleicht/);
	assert.ok(!/übergibt erst nach dem Speichern/.test(NO_HR_TEXT), 'kein unbelegter Grund als Tatsache');
});

test('Kurzbefehl-Link: Name und Zeitraum Start − 10 min bis Ende + 30 min', () => {
	const url = shortcutUrl(session());
	assert.ok(url.startsWith('shortcuts://run-shortcut?name=Valo%20Puls&input=text&text='));
	const json = JSON.parse(decodeURIComponent(url.split('&text=')[1]));
	assert.equal(json.v, 1);
	assert.equal(Date.parse(json.from), T0 - 10 * 60000);
	assert.equal(Date.parse(json.to), T0 + 60 * 60000);
	assert.match(json.from, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
	assert.equal(shortcutUrl(null), 'shortcuts://run-shortcut?name=Valo%20Puls');
	assert.equal(Date.parse(isoLocal(T0)), T0);
	assert.equal(importInfo({ n: 3412, every: 1 }), `${(3412).toLocaleString('de-AT')} Werte · Abstand 1\u00a0s`);
	assert.equal(importInfo({ n: 1, every: 0 }), '1 Wert');
});

const pendingEntry = (id = 'c1', o = {}) => ({
	client_id: id,
	tplKey: 'gk',
	session: { kind: 'kraft', started: new Date(T0).toISOString(), ended: new Date(T0 + 20 * 60000).toISOString(), duration_min: 20, ...o },
	sets: [],
	cardio: [{ phase: 'aufwaermen', role: 'warm', minutes: 5, avg_hr: 0 }, { phase: 'ausdauer', role: 'main', minutes: 5, avg_hr: 0 }]
});

test('applyPending: Erfolg setzt Felder im Outbox-Eintrag und löscht den Import; während eines Uploads bleibt er', async () => {
	const deleted = [];
	let hang;
	pb.collection = (name) => ({
		delete: async (id) => { deleted.push([name, id]); },
		create: () => (hang ? Promise.resolve({ id: 'x' }) : new Promise((r) => (hang = r))) // erster Upload-Schritt hängt
	});
	enqueue(pendingEntry());
	const x = imp({ n: 20 * 60, bpm: (i) => (i < 300 ? 100 : 140) });
	const running = flush();
	await assert.rejects(applyPending('c1', x), /busy/);
	assert.deepEqual(deleted, [], 'Import bleibt während des Uploads');
	assert.equal(readOutbox()[0].session.hr_avg, undefined);
	hang({ id: 's1' });
	await running.catch(() => {});
	localStorage.setItem('tl-outbox', JSON.stringify([{ ...pendingEntry(), sessionId: null, doneSets: 0, doneCardio: 0, error: '' }]));
	const hr = await applyPending('c1', x);
	assert.ok(hr);
	const e = readOutbox()[0];
	assert.equal(e.session.hr_source, 'health');
	assert.equal(e.session.hr_avg, hr.avg);
	assert.equal(e.session.hr_series.meta.n, 1200);
	assert.deepEqual(e.cardio.map((c) => c.avg_hr), [100, 140]);
	assert.deepEqual(e.session.hr_series.meta.parts, [100, 140]);
	assert.deepEqual(deleted, [], 'gelöscht wird erst im Abgleich, wenn alle Einheiten bedient sind');
	// Zweiter, vollständigerer Import: importierte Teile werden neu gerechnet, ein selbst eingetragener Wert bleibt.
	changePendingCardio('c1', 1, 133);
	await applyPending('c1', imp({ id: 'imp2', n: 20 * 60, bpm: 150 }));
	assert.deepEqual(readOutbox()[0].cardio.map((c) => c.avg_hr), [150, 133]);
	// Puls entfernen: Einheit leer, nur der importierte Teil auf 0.
	clearPending('c1');
	const c = readOutbox()[0];
	assert.deepEqual([c.session.hr_avg, c.session.hr_max, c.session.hr_series, c.session.hr_source], [0, 0, null, '']);
	assert.deepEqual(c.cardio.map((x) => x.avg_hr), [0, 133]);
});

function changePendingCardio(id, i, v) {
	const items = readOutbox();
	items.find((o) => o.client_id === id).cardio[i].avg_hr = v;
	localStorage.setItem('tl-outbox', JSON.stringify(items));
}

test('applyServer: ein Batch für Einheit und Cardio-Teile, danach Import gelöscht', async () => {
	const ops = [];
	const deleted = [];
	pb.createBatch = () => ({
		collection: (c) => ({ update: (id, d) => ops.push([c, id, d]) }),
		send: async () => ops.push(['send'])
	});
	pb.collection = (name) => ({
		getFullList: async () => [{ id: 'c1', session: 's1', role: 'warm', phase: 'aufwaermen', minutes: 5, avg_hr: 0 }, { id: 'c2', session: 's1', role: 'main', phase: 'ausdauer', minutes: 5, avg_hr: 120 }],
		delete: async (id) => deleted.push([name, id])
	});
	const hr = await applyServer({ id: 's1', ...session({ duration_min: 20, ended: new Date(T0 + 20 * 60000).toISOString() }) }, imp({ n: 1200, bpm: 110 }));
	assert.equal(hr.avg, 110);
	assert.deepEqual(ops.map((o) => o.slice(0, 2)), [['sessions', 's1'], ['cardio_logs', 'c1'], ['send']]);
	assert.equal(ops[0][2].hr_source, 'health');
	assert.deepEqual(ops[0][2].hr_series.meta.parts, [110]);
	assert.deepEqual(ops[1][2], { avg_hr: 110 });
	assert.deepEqual(deleted, [], 'gelöscht wird im Abgleich');
	// Scheitert der Batch, wirft applyServer (der Abgleich lässt den Import dann stehen).
	pb.createBatch = () => ({ collection: () => ({ update() {} }), send: async () => { throw new Error('503'); } });
	await assert.rejects(applyServer({ id: 's1', ...session() }, imp()));
	assert.deepEqual(deleted, []);
});

test('clearServer: Einheit und nur die importierten Cardio-Ø in einem Batch', async () => {
	const ops = [];
	pb.createBatch = () => ({ collection: (c) => ({ update: (id, d) => ops.push([c, id, d]) }), send: async () => ops.push(['send']) });
	pb.collection = () => ({ getFullList: async () => [{ id: 'c1', session: 's1', avg_hr: 110 }, { id: 'c2', session: 's1', avg_hr: 125 }, { id: 'x', session: 's9', avg_hr: 110 }] });
	await clearServer({ id: 's1', hr_source: 'health', hr_series: { step: 5, bpm: [110], meta: { parts: [110] } } });
	assert.deepEqual(ops, [['sessions', 's1', { hr_avg: 0, hr_max: 0, hr_series: null, hr_source: '' }], ['cardio_logs', 'c1', { avg_hr: 0 }], ['send']]);
});

test('syncHrImports: übernimmt ohne Puls, fragt bei Gurt-Puls, lässt Mehrdeutiges und Unpassendes offen', async () => {
	const deleted = [];
	const sessions = [
		{ id: 's1', client_id: 'k1', ...session(), hr_avg: 0 },
		{ id: 's2', client_id: 'k2', ...session({ started: new Date(T0 + 3 * 3600000).toISOString(), ended: new Date(T0 + 4 * 3600000).toISOString(), hr_avg: 120, hr_source: 'gurt' }) }
	];
	const imports = [
		imp({ id: 'a', n: 600 }),
		imp({ id: 'b', fromMs: T0 + 3 * 3600000, n: 600 }),
		imp({ id: 'c', fromMs: T0 - 5 * 3600000, n: 600 })
	];
	pb.createBatch = () => ({ collection: () => ({ update() {} }), send: async () => {} });
	pb.collection = (name) => ({
		getFullList: async () => (name === 'hr_imports' ? imports : name === 'sessions' ? sessions : []),
		delete: async (id) => deleted.push(id)
	});
	const out = await syncHrImports();
	assert.deepEqual(out.map((r) => [r.imp.id, r.state]), [['a', 'applied'], ['b', 'ask'], ['c', 'unmatched']]);
	assert.deepEqual(deleted, ['a']);
	assert.equal(out[0].dropped, true);
	assert.deepEqual(out.find((r) => r.imp.id === 'a').info, { n: 600, every: 1, source: 'Polar Flow' });
	// Wartende Einheit (noch nicht am Server) wird über die Outbox bedient.
	deleted.length = 0;
	enqueue(pendingEntry('k9'));
	sessions.length = 0;
	imports.length = 0;
	imports.push(imp({ id: 'd', n: 600 }));
	const out2 = await syncHrImports();
	assert.equal(out2[0].state, 'applied');
	assert.equal(readOutbox()[0].session.hr_source, 'health');
	assert.deepEqual(deleted, ['d']);
	// Offline: nichts
	Object.defineProperty(globalThis.navigator, 'onLine', { value: false, configurable: true });
	assert.deepEqual(await syncHrImports(), []);
	Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
});

test('syncHrImports: ein Import über zwei Einheiten bedient beide; gelöscht erst, wenn keine mehr offen ist', async () => {
	const deleted = [];
	const updates = [];
	// A 15:00–16:00 ohne Puls, B 16:05–16:35 mit Gurt-Puls; ein Lauf 14:55–16:35
	const sessions = [
		{ id: 'A', client_id: 'kA', ...session({ ended: new Date(T0 + 60 * 60000).toISOString(), duration_min: 60 }) },
		{ id: 'B', client_id: 'kB', ...session({ started: new Date(T0 + 65 * 60000).toISOString(), ended: new Date(T0 + 95 * 60000).toISOString(), hr_avg: 120, hr_source: 'gurt' }) }
	];
	const imports = [imp({ id: 'L', fromMs: T0 - 5 * 60000, n: 100 * 60, bpm: 130 })];
	pb.createBatch = () => ({ collection: (c) => ({ update: (id, d) => updates.push([c, id, d]) }), send: async () => {} });
	pb.collection = (name) => ({
		getFullList: async () => (name === 'hr_imports' ? imports : name === 'sessions' ? sessions : []),
		delete: async (id) => deleted.push(id)
	});
	const out = await syncHrImports();
	assert.deepEqual(out.map((r) => [r.target.session.id, r.state]), [['A', 'applied'], ['B', 'ask']]);
	assert.deepEqual(deleted, [], 'B hat noch eine Rückfrage: Import bleibt');
	assert.equal(updates.filter(([c]) => c === 'sessions').length, 1);
	// Nächster Abgleich: A hat diesen Stand schon, wird nicht erneut geschrieben.
	updates.length = 0;
	const again = await syncHrImports();
	assert.deepEqual(again.map((r) => r.state), ['applied', 'ask']);
	assert.deepEqual(updates, []);
	assert.ok(servedBy(sessions[0], imports[0]));
	// B ohne Gurt-Puls (z. B. nach „Ersetzen“ bzw. neu): beide bedient → Import gelöscht, B nur mit seinem Fenster.
	Object.assign(sessions[1], { hr_avg: 0, hr_source: '' });
	const last = await syncHrImports();
	assert.deepEqual(last.map((r) => r.state), ['applied', 'applied']);
	assert.deepEqual(deleted, ['L']);
	assert.equal(last[1].hr.series.bpm.length, 30 * 60 / 5);
	// Ein Upload, der gerade läuft, wird abgewartet (sonst träfe der Abgleich die wartende Einheit als 'busy').
	deleted.length = 0;
	sessions.length = 0;
	imports.length = 0;
	imports.push(imp({ id: 'P', n: 600 }));
	let release;
	pb.collection = (name) => ({
		getFullList: async () => (name === 'hr_imports' ? imports : []),
		delete: async (id) => deleted.push(id),
		create: () => (release ? Promise.resolve({ id: 'srvP' }) : new Promise((r) => (release = r))),
		getFirstListItem: async () => { throw new Error('404'); }
	});
	enqueue(pendingEntry('kP'));
	const up = flush();
	const sync = syncHrImports();
	await new Promise((r) => setTimeout(r, 0));
	const done = release;
	done({ id: 'srvP' });
	await up;
	const res = await sync;
	assert.notEqual(res[0]?.state, 'busy');
});

test('Schlüssel-Status: nur Cache, der Schlüssel selbst landet nie im Speicher', async () => {
	const calls = [];
	pb.send = async (path, { method }) => {
		calls.push([method, path]);
		return method === 'POST' ? { key: 'tlhr_0123456789abcdef_geheim' } : method === 'GET' ? { exists: true, created: '2026-12-01T10:00:00Z', last_used: '' } : { ok: true };
	};
	assert.equal(readKeyStatus().exists, false);
	assert.equal(canFetchHealth(), false);
	const key = await createKey();
	assert.equal(key, 'tlhr_0123456789abcdef_geheim');
	assert.ok(!JSON.stringify({ ...localStorage.store }).includes('geheim'), 'Schlüssel nicht im localStorage');
	assert.equal(canFetchHealth(), true);
	await revokeKey();
	assert.equal(canFetchHealth(), false);
	assert.equal((await refreshKeyStatus()).exists, true);
	assert.deepEqual(calls, [['POST', '/api/hr/key'], ['DELETE', '/api/hr/key'], ['GET', '/api/hr/key']]);
	globalThis.Capacitor = { isNativePlatform: () => true };
	assert.equal(canFetchHealth(), false, 'iPhone-App: Gurt misst nativ, kein Kurzbefehl-Knopf');
	delete globalThis.Capacitor;
});

test('Datenschutz: CSV-Kopf ohne Pulsquelle, Mitteilungen und Health lesen keine Importe', async () => {
	assert.deepEqual(CSV_HEADER, ['Datum', 'Einheit', 'Phase', 'Typ', 'Übung / Gerät', 'Satz', 'kg', 'Wdh', 'Minuten', 'Schulter', 'Status', 'km/h', 'Steigung %', 'Watt', 'Ø Puls', 'Anstrengung', 'Puls Ø Einheit', 'Puls max Einheit', 'Sekunden', 'Satzart', 'RIR', 'Versagen', 'Strecke km', 'Intensität', 'Stufe', 'U/min', 'Schritte/min', 'Schritte', 'Bezug', 'kcal', 'Höhenmeter', 'Stockwerke']);
	const { readFileSync } = await import('node:fs');
	for (const f of ['push.js', 'localNotify.js', 'health.js', 'stats.js']) {
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8');
		assert.ok(!/hrImport|hr_imports|hr_source/.test(src), f);
	}
});

test('openImports: offene Importe für die Einstellungen, je Import eine Zeile, Rückfrage geht vor', () => {
	const a = { id: 'a', from: 'f', to: 't' }, b = { id: 'b', from: 'f2', to: 't2' }, c = { id: 'c', from: 'f3', to: 't3' };
	const rows = openImports([
		{ imp: a, info: 'x', state: 'applied' },
		{ imp: a, info: 'x', state: 'ask' }, // ein Lauf über zwei Einheiten: eine fragt nach
		{ imp: b, info: 'y', state: 'unmatched' },
		{ imp: b, info: 'y', state: 'busy' },
		{ imp: c, info: 'z', state: 'applied', dropped: true }
	]);
	assert.deepEqual(rows, [
		{ id: 'a', from: 'f', to: 't', info: 'x', state: 'ask' },
		{ id: 'b', from: 'f2', to: 't2', info: 'y', state: 'busy' }
	]);
	assert.deepEqual(openImports([{ imp: a, state: 'ambiguous', info: 'x' }, { imp: a, state: 'unmatched', info: 'x' }]).map((r) => r.state), ['ambiguous']);
	assert.deepEqual(openImports(), []);
});

test('L-Z05: geteilter Kurzbefehl nur als iCloud-Link, nie mit Schlüssel', async () => {
	const { shortcutShareUrl, SHORTCUT_ICLOUD_URL } = await import('../../src/lib/hrImport.js');
	assert.equal(shortcutShareUrl('https://www.icloud.com/shortcuts/abc123DEF'), 'https://www.icloud.com/shortcuts/abc123DEF');
	assert.equal(shortcutShareUrl('https://example.org/shortcuts/abc'), '');
	assert.equal(shortcutShareUrl('https://www.icloud.com/shortcuts/abc?key=tlhr_x'), '');
	assert.doesNotMatch(SHORTCUT_ICLOUD_URL, /tlhr_/);
});
