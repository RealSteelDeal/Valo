import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeLive, dataChanged, planSync, ADOPT_MAX_MS, deviceLabel, fromDevice, onDevice, conflictText, setCount, same } from '../../src/lib/liveMerge.js';

const base = {
	sid: 's1', startedAt: '2026-12-14T11:00:00.000Z', step: 1, rest: null, clock: { acc: 0, since: 1 },
	sets: { a: [{ kg: 40, reps: 10 }] }, checks: {}, inputs: {}, timers: {}, fin: { shoulder: null, note: '' }
};
const clone = (x) => JSON.parse(JSON.stringify(x));

test('same: Reihenfolge der Schlüssel egal, undefined fehlt', () => {
	assert.ok(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 }));
	assert.ok(same({ a: 1, x: undefined }, { a: 1 }));
	assert.ok(!same({ a: [1] }, { a: { 0: 1 } }));
	assert.ok(same(null, undefined));
});

test('mergeLive: verschiedene Übungen auf beiden Geräten werden zusammengeführt', () => {
	const local = clone(base); local.sets.a.push({ kg: 40, reps: 9 });
	const remote = clone(base); remote.sets.b = [{ kg: 20, reps: 12 }];
	const r = mergeLive(base, local, remote);
	assert.deepEqual(r.conflicts, []);
	assert.equal(r.state.sets.a.length, 2);
	assert.deepEqual(r.state.sets.b, [{ kg: 20, reps: 12 }]);
});

test('mergeLive: dieselbe Übung verschieden geändert = Konflikt; prefer entscheidet', () => {
	const local = clone(base); local.sets.a.push({ kg: 40, reps: 9 });
	const remote = clone(base); remote.sets.a.push({ kg: 42.5, reps: 8 });
	assert.deepEqual(mergeLive(base, local, remote).conflicts, ['sets.a']);
	assert.equal(mergeLive(base, local, remote, { prefer: 'remote' }).state.sets.a[1].kg, 42.5);
	assert.equal(mergeLive(base, local, remote, { prefer: 'local' }).state.sets.a[1].kg, 40);
	assert.deepEqual(mergeLive(base, local, remote, { prefer: 'local' }).conflicts, []);
});

test('mergeLive: flüchtige Teile (Schritt, Pause, Uhr, Timer) ohne Rückfrage, der neuere gewinnt', () => {
	const local = clone(base); local.step = 3; local.rest = { until: 5 }; local.timers.t1 = { left: 30 };
	const remote = clone(base); remote.step = 2; remote.rest = { until: 9 }; remote.timers.t1 = { left: 10 };
	const r = mergeLive(base, local, remote);
	assert.deepEqual(r.conflicts, []);
	assert.equal(r.state.step, 2);
	assert.deepEqual(r.state.rest, { until: 9 });
	assert.equal(r.state.timers.t1.left, 10);
	assert.equal(mergeLive(base, local, remote, { remoteNewer: false }).state.step, 3);
});

test('mergeLive: Abschluss je Feld, gleicher Wert ist kein Konflikt, gelöschte Schlüssel bleiben gelöscht', () => {
	const local = clone(base); local.fin.note = 'gut'; local.checks.c1 = true;
	const remote = clone(base); remote.fin.shoulder = 2; remote.checks.c1 = true; delete remote.sets.a;
	const r = mergeLive(base, local, remote);
	assert.deepEqual(r.conflicts, []);
	assert.deepEqual(r.state.fin, { shoulder: 2, note: 'gut' });
	assert.equal(r.state.checks.c1, true);
	assert.equal(r.state.sets.a, undefined);
});

test('mergeLive: ohne gemeinsamen Stand zählt jeder Unterschied als Konflikt', () => {
	const local = clone(base); local.sets.a.push({ kg: 1, reps: 1 });
	assert.deepEqual(mergeLive(null, local, base).conflicts, ['sets.a']);
});

test('dataChanged: nur Flüchtiges zählt nicht', () => {
	const cur = clone(base); cur.step = 4; cur.clock = { acc: 60, since: null };
	assert.equal(dataChanged(base, cur), false);
	cur.fin.note = 'x';
	assert.equal(dataChanged(base, cur), true);
	assert.equal(dataChanged(null, null), false);
});

// Fester Zeitpunkt kurz nach dem Start von `base`: Übernehmen gilt nur bis ADOPT_MAX_MS nach dem Start.
const NOW = Date.parse('2026-12-14T12:00:00.000Z');
const meta = (x = {}) => ({ sid: 's1', rev: 3, base: clone(base), dirty: false, pending: null, ended: [], ...x });
const server = (x = {}) => ({ sid: 's1', rev: 3, state: clone(base), ended: [], device: 'iPad', wid: 'w1', updated: '2026-12-14 11:30:00.000Z', ...x });

test('planSync: ohne Einheit hier wird die laufende des anderen Geräts übernommen', () => {
	assert.equal(planSync(null, meta({ sid: '', base: null }), server(), NOW).do, 'adopt');
	assert.equal(planSync(null, meta({ sid: '', base: null }), server(), NOW + ADOPT_MAX_MS).do, 'none', 'zu alt');
	assert.equal(planSync(null, meta(), server({ state: null })).do, 'none');
	assert.equal(planSync(null, meta(), server({ ended: ['s1'] })).do, 'none');
	assert.equal(planSync(null, meta({ ended: ['s1'] }), server()).do, 'none', 'hier beendet, Ende noch nicht am Server');
});

test('planSync: gleicher Stand → hochladen nur mit Änderung; neuerer Stand ohne Änderung hier → übernehmen', () => {
	assert.equal(planSync(clone(base), meta(), server()).do, 'none');
	assert.equal(planSync(clone(base), meta({ dirty: true }), server()).do, 'push');
	assert.equal(planSync(clone(base), meta(), server({ rev: 5 })).do, 'adopt');
});

test('planSync: beide geändert → zusammenführen bzw. fragen', () => {
	const local = clone(base); local.sets.b = [{ kg: 10, reps: 10 }];
	const remote = clone(base); remote.sets.a.push({ kg: 40, reps: 8 });
	const p = planSync(local, meta({ dirty: true }), server({ rev: 5, state: remote }));
	assert.equal(p.do, 'merged');
	assert.equal(p.meta.rev, 5);
	assert.equal(p.meta.dirty, true);
	assert.equal(p.state.sets.a.length, 2);
	const clash = clone(base); clash.sets.a.push({ kg: 50, reps: 5 });
	assert.deepEqual(planSync(clash, meta({ dirty: true }), server({ rev: 5, state: remote })), { do: 'conflict', kind: 'both', conflicts: ['sets.a'] });
});

test('planSync: anderswo beendet → still entfernen, außer hier wurde seither etwas eingetragen', () => {
	assert.equal(planSync(clone(base), meta(), server({ state: null, ended: ['s1'] })).do, 'drop');
	const moved = clone(base); moved.step = 5;
	assert.equal(planSync(moved, meta({ dirty: true }), server({ state: null, ended: ['s1'] })).do, 'drop', 'nur Flüchtiges geändert');
	const typed = clone(base); typed.fin.note = 'noch was';
	assert.deepEqual(planSync(typed, meta({ dirty: true }), server({ state: null, ended: ['s1'] })), { do: 'conflict', kind: 'ended' });
});

test('planSync: andere Einheit läuft → fragen; nichts am Server → hochladen', () => {
	const other = clone(base); other.sid = 's2';
	assert.deepEqual(planSync(clone(base), meta(), server({ sid: 's2', state: other })), { do: 'conflict', kind: 'other' });
	assert.equal(planSync(clone(base), meta({ sid: '', rev: 0, base: null }), server({ sid: '', rev: 0, state: null })).do, 'push');
});

test('planSync: eigener Schreibvorgang kam an, nur die Antwort nicht', () => {
	const sent = clone(base); sent.sets.a.push({ kg: 40, reps: 9 });
	const p = planSync(clone(sent), meta({ dirty: true, pending: { wid: 'wx', state: sent } }), server({ rev: 4, state: sent, wid: 'wx' }));
	assert.equal(p.do, 'none');
	assert.equal(p.meta.rev, 4);
	assert.equal(p.meta.pending, null);
	assert.equal(p.meta.dirty, false);
});

test('deviceLabel und Texte', () => {
	assert.equal(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'iPhone');
	assert.equal(deviceLabel('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)'), 'iPad');
	assert.equal(deviceLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'iPad');
	assert.equal(deviceLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), 'Computer');
	assert.equal(deviceLabel('Mozilla/5.0 (Linux; Android 14) Mobile'), 'Android-Handy');
	assert.equal(fromDevice('iPad', 'iPhone'), 'vom iPad');
	assert.equal(fromDevice('iPhone', 'iPhone'), 'von deinem anderen iPhone');
	assert.equal(fromDevice('', 'iPhone'), 'von einem anderen Gerät');
	assert.equal(onDevice('iPad', 'iPhone'), 'auf dem iPad');
	for (const kind of ['both', 'ended', 'other']) {
		const t = conflictText(kind, { device: 'iPad', own: 'iPhone', at: '12:43', name: 'Kraft A' });
		for (const k of ['title', 'text', 'primary', 'secondary']) assert.ok(t[k], `${kind}.${k}`);
		assert.doesNotMatch(t.text, /→|Training\b|Offline|Upload/, 'Wortliste');
	}
	assert.match(conflictText('other', { device: 'iPad', own: 'iPhone', at: '12:03', name: 'Kraft A' }).text, /^Auf dem iPad läuft seit 12:03 auch eine Einheit \(„Kraft A“\)/);
	// Prüfung 23. 12. 2026 (E-006): beide Einheiten mit Name und Sätzen, Knöpfe nennen das Gerät, kein „die andere“
	const two = conflictText('other', { device: 'iPad', own: 'iPhone', at: '09:35', name: 'Kraft A', sets: 3, here: 'Kraft B', hereSets: 1 });
	assert.equal(two.text, 'Auf dem iPad läuft seit 09:35 auch eine Einheit („Kraft A“, 3 Sätze). Auf diesem Gerät: „Kraft B“, 1 Satz. Nur eine kann laufen, die nicht gewählte wird verworfen.');
	assert.deepEqual([two.primary, two.secondary, two.first], ['Einheit von diesem Gerät fortsetzen', 'Einheit vom iPad fortsetzen', 'local']);
	// nur bei zwei Einheiten wählt der Hauptknopf dieses Gerät (Lukas 24. 12. 2026)
	for (const k of ['both', 'ended']) assert.equal(conflictText(k, {}).first, undefined);
	assert.equal(conflictText('other', { device: 'iPhone', own: 'iPhone' }).secondary, 'Einheit von deinem anderen iPhone fortsetzen');
	for (const k of ['text', 'primary', 'secondary']) assert.doesNotMatch(conflictText('other', {})[k], /andere (wird|fortsetzen)|Diese hier/);
	assert.equal(setCount({ sets: { a: [1, 2], b: [3] } }), 3);
});

test('planSync: Gegenprüfung – auf altem Stand beendet, ungemeldete Eingabe, alte Einheit, hier beendete', () => {
	// anderswo auf einem älteren Stand beendet (stale): fragen, auch ohne eigene Änderung hier
	assert.deepEqual(planSync(clone(base), meta(), server({ state: null, ended: ['s1'], stale: ['s1'] })), { do: 'conflict', kind: 'ended' });
	// Eingabe hier noch nicht gemeldet (Feld mit Fokus): nicht übernehmen, sondern zusammenführen
	const typing = clone(base); typing.inputs.a = { kg: '62' };
	const remote = clone(base); remote.rest = { until: 9 };
	const p = planSync(typing, meta(), server({ rev: 5, state: remote }));
	assert.equal(p.do, 'merged');
	assert.deepEqual(p.state.inputs.a, { kg: '62' });
	// liegengebliebene Einheit (über 24 h) übernimmt ein neues Gerät nicht still
	const now = Date.parse('2026-12-14T11:30:00Z');
	assert.equal(planSync(null, meta({ sid: '' }), server(), now).do, 'adopt');
	assert.equal(planSync(null, meta({ sid: '' }), server(), now + 25 * 3600 * 1000).do, 'none');
	// hier beendet, Ende schon am Server, aber dort nicht angekommen (z. B. abgewiesen): nicht wieder übernehmen
	assert.equal(planSync(null, meta({ sid: '', gone: ['s1'] }), server(), now).do, 'none');
});

test('mergeLive: Pulsgurt (hr) bleibt gerätegebunden', () => {
	const local = clone(base); local.hr = { on: true };
	const remote = clone(base); remote.hr = { on: false };
	const r = mergeLive(base, local, remote);
	assert.deepEqual(r.state.hr, { on: true });
	assert.deepEqual(r.conflicts, []);
	assert.equal(dataChanged(base, local), false);
});

test('conflictText ended (Gegenprüfung F5): Titel und Text nach `saved`, wie das Sheet „schon beendet“', async () => {
	const { endedTitle } = await import('../../src/lib/liveMerge.js');
	const saved = conflictText('ended', { device: 'iPad', own: 'iPhone', at: '16:41', saved: true });
	assert.equal(saved.title, 'Einheit schon gespeichert');
	assert.match(saved.text, /^Auf deinem iPad um 16:41 gespeichert\. Was du hier seither eingetragen hast, fehlt dort\./);
	assert.equal(saved.secondary, 'Als zweite Einheit behalten');
	const gone = conflictText('ended', { device: 'iPad', own: 'iPhone', at: '16:41', saved: false });
	assert.equal(gone.title, 'Einheit schon verworfen');
	assert.match(gone.text, /^Auf deinem iPad um 16:41 verworfen\. Behältst du sie hier, speicherst du sie mit allen Sätzen von hier\.$/);
	assert.doesNotMatch(gone.text, /gespeichert\.|zweite/);
	assert.equal(gone.secondary, 'Einheit hier behalten');
	assert.equal(conflictText('ended', { device: 'iPad', own: 'iPhone' }).title, 'Einheit schon gespeichert');
	for (const v of [true, false, null]) assert.equal(conflictText('ended', { saved: v }).title, endedTitle(v));
});

// Code-Review 23. 12. 2026, SYNC-10
test('mergeLive: Abschluss je Ausdauer-Teil und zusätzliche Teile als Menge', () => {
	const base = { sid: 's', extra: ['x1'], fin: { parts: { a: { minutes: '' }, x1: { minutes: '' } } } };
	const local = { sid: 's', extra: ['x1', 'x2'], fin: { parts: { a: { minutes: 10 }, x1: { minutes: '' }, x2: { minutes: 5 } } } };
	const remote = { sid: 's', extra: ['x1', 'x3'], fin: { parts: { a: { minutes: '' }, x1: { minutes: 8 }, x3: { minutes: 3 } } } };
	const m = mergeLive(base, local, remote);
	assert.deepEqual(m.conflicts, []);
	assert.deepEqual(m.state.extra, ['x1', 'x2', 'x3']);
	assert.deepEqual(m.state.fin.parts, { a: { minutes: 10 }, x1: { minutes: 8 }, x2: { minutes: 5 }, x3: { minutes: 3 } });
	// derselbe Teil verschieden: fragen, mit Pfad bis zum Teil
	const clash = mergeLive(base, { ...local, fin: { parts: { ...local.fin.parts, x1: { minutes: 9 } } } }, remote);
	assert.deepEqual(clash.conflicts, ['fin.parts.x1']);
	// entfernt gilt, wenn das andere Gerät an dem Teil nichts eingetragen hat
	const gone = mergeLive(base, { sid: 's', extra: [], fin: { parts: { a: { minutes: '' } } } }, { ...base, fin: { parts: { a: { minutes: 12 }, x1: { minutes: '' } } } });
	assert.deepEqual(gone.conflicts, []);
	assert.deepEqual(gone.state.extra, []);
	assert.deepEqual(gone.state.fin.parts, { a: { minutes: 12 } });
	// entfernt hier, dort ausgefüllt: der Teil bleibt in der Liste, die App fragt zu dem Teil
	const kept = mergeLive(base, { sid: 's', extra: [], fin: { parts: { a: { minutes: '' } } } }, remote);
	assert.ok(kept.state.extra.includes('x1'));
	assert.deepEqual(kept.conflicts, ['fin.parts.x1']);
});

// Gegenprüfung Paket C: entfernt gilt nicht, wenn das andere Gerät den Teil schon läuft (Timer, Haken)
test('mergeLive: entfernter Zusatzteil bleibt, wenn das andere Gerät ihn gestartet hat', () => {
	const base = { sid: 's', extra: ['x1'], fin: { parts: { x1: { minutes: '' } } }, timers: {}, checks: {} };
	const removed = { sid: 's', extra: [], fin: { parts: {} }, timers: {}, checks: {} };
	const running = { ...base, timers: { x1: { runs: [[1, 2]] } }, checks: { x1: true } };
	for (const [l, r] of [[removed, running], [running, removed]]) {
		const m = mergeLive(base, l, r);
		assert.deepEqual(m.state.extra, ['x1']);
		assert.deepEqual(m.state.timers.x1, { runs: [[1, 2]] });
	}
});

test('„Nicht mehr im Studio?“: die Antwort bleibt je Gerät und zählt nicht als Änderung der Einheit', () => {
	const base = { sid: 'a', sets: {} };
	const m = mergeLive(base, { ...base, studioAsked: 'stay' }, { ...base, studioAsked: 'end' });
	assert.equal(m.state.studioAsked, 'stay');
	assert.equal(m.conflicts.length, 0);
	assert.equal(dataChanged(base, { ...base, studioAsked: 'stay' }), false);
});

test('planSync: liegengebliebene Einheit am Server geleert (N12) – wer sie noch hat, lädt sie wieder hoch, sonst passiert nichts', () => {
	const cur = { sid: 's1', rev: 4, state: null, ended: [], stale: [], wid: 'w' };
	const m = { sid: 's1', rev: 4, base: clone(base), dirty: false, pending: null, ended: [], gone: [] };
	assert.deepEqual(planSync(clone(base), m, cur), { do: 'push' });
	assert.deepEqual(planSync(clone(base), { ...m, rev: 2, dirty: true }, cur), { do: 'push' });
	assert.deepEqual(planSync(null, { ...m, sid: '', base: null }, cur), { do: 'none' });
});

test('mergeLive: „Rest kürzen“ auf zwei Geräten zählt beides in plan.budget zusammen, ohne zu fragen', () => {
	const plan = { blocks: [{ id: 'k', items: [{ id: 'a' }, { id: 'b' }] }] };
	const cut = (to, n, change, skip) => ({ minutes: 30, rest: true, from: 60, to, changes: [change], cut: n, skip });
	const l = { sid: 's', plan: { ...plan, budget: cut(45, 1, 'A 2 statt 3', []) }, less: { a: 1 } };
	const r = { sid: 's', plan: { ...plan, budget: cut(50, 2, 'B 1 statt 3', ['d']) }, less: { b: 2 } };
	const m = mergeLive({ sid: 's', plan }, l, r);
	assert.deepEqual(m.conflicts, []);
	assert.deepEqual(m.state.less, { a: 1, b: 2 });
	assert.deepEqual(m.state.plan.budget, { minutes: 30, rest: true, from: 60, to: 45, changes: ['A 2 statt 3', 'B 1 statt 3'], cut: 3, skip: ['d'] });
	assert.deepEqual(m.state.plan.blocks, plan.blocks);
	// gekürzter Start, danach nur dort noch einmal gekürzt
	const start = { sid: 's', plan: { ...plan, budget: cut(45, 1, 'A', []) } };
	const more = { ...cut(30, 2, 'A', []), changes: ['A', 'B'] };
	assert.deepEqual(mergeLive(start, { ...start, step: 2 }, { ...start, plan: { ...plan, budget: more } }).state.plan.budget, more);
	// verschiedene Blöcke bleiben eine Frage
	assert.deepEqual(mergeLive({ sid: 's', plan }, { ...l, plan: { blocks: [] } }, { ...r, plan: { blocks: [{ id: 'x', items: [] }] } }).conflicts, ['plan']);
});

test('setDiffs: Übungen, deren Sätze sich auf zwei Geräten unterscheiden (E-030)', async () => {
	const { setDiffs, conflictText } = await import('../../src/lib/liveMerge.js');
	const plan = { blocks: [{ items: [{ id: 'a', name: 'Beinpresse' }, { id: 'b', name: 'Rudern' }] }] };
	const set = { kg: 60, reps: 10 };
	const there = { plan, sets: { a: [set, set], b: [set] } };
	const here = { plan, sets: { a: [set], b: [set] } };
	const diffs = setDiffs(there, here);
	assert.deepEqual(diffs, [{ name: 'Beinpresse', there: 2, here: 1 }]);
	assert.deepEqual(setDiffs(there, there), []);
	// Nur strittige Übungen: Was die App von selbst zusammenführt, steht nicht in der Rückfrage
	const m = planSync({ sid: 's', plan, sets: { a: [set], c: [set] } }, { sid: 's', rev: 1, base: { sid: 's', plan, sets: {} }, dirty: true }, { sid: 's', rev: 2, state: { sid: 's', plan, sets: { a: [set, set], b: [set] } } });
	assert.deepEqual([m.kind, m.conflicts], ['both', ['sets.a']]);
	assert.deepEqual(setDiffs({ plan, sets: { a: [set, set], b: [set] } }, { plan, sets: { a: [set] } }, m.conflicts), [{ name: 'Beinpresse', there: 2, here: 1 }]);
	const lines = conflictText('both', { diffs }).lines;
	assert.equal(lines.length, 1);
	assert.match(lines[0], /Beinpresse/);
});
