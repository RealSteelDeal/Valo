import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	ADD_SETS, ADD_REST, addedId, openEdits, addEntry, splitEntry, withAdded, withPairs, restOf, pairCandidate, traceEdits, editsLine, takeChanges, planWithAdded, stripAdded, takeLine, removeText, repeatSwap, REPEAT_SWAPS
} from '../../src/lib/liveEdit.js';
import { planTrace } from '../../src/lib/plantrace.js';
import { applyChanges } from '../../src/lib/planupdate.js';
import { sessionProgress } from '../../src/lib/progress.js';
import { homeAvailable, HOME_GEAR, gearAvailable } from '../../src/lib/gear.js';
import { swapSuggestions } from '../../src/lib/swap.js';
import { MAP_KEYS, mergeLive } from '../../src/lib/liveMerge.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';

// Spontane Änderungen in der laufenden Einheit (Paket C1: L-E09, L-E11, L-E12, L-E13, L-E39)
const seed = loadSeed();
const exercises = seed.exercises;
const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));

const blocks = () => [
	{ id: 'prep', type: 'check', items: [{ id: 'p1', block: 'prep', key: 'ar', type: 'check' }] },
	{ id: 'kraft', type: 'sets', items: [
		{ id: 'k1', block: 'kraft', key: 'bp', type: 'sets', sets: 3, rest: 90, group: '' },
		{ id: 'k2', block: 'kraft', key: 'lz', type: 'sets', sets: 3, rest: 60, group: '' },
		{ id: 'k3', block: 'kraft', key: 'ru', type: 'sets', sets: 3, rest: 75, group: '' }
	] }
];

test('addEntry/addedId: 3 Sätze, Pause 90 s (G), Zielbereich der Erfassungsart, ID wie im Editor', () => {
	assert.equal(ADD_SETS, 3);
	assert.equal(ADD_REST, 90);
	const e = addEntry(byKey.lz, { block: 'kraft', after: 'k1', at: 5 });
	assert.deepEqual({ ...e, reps: typeof e.reps }, { key: 'lz', block: 'kraft', after: 'k1', sets: 3, reps: 'string', rest: 90, at: 5 });
	assert.match(e.reps, /^\d+–\d+$/);
	const id = addedId({});
	assert.match(id, /^i[a-z0-9]{6}$/);
});

test('withAdded: hinter `after`, mehrere in Reihenfolge, ohne `after` an den Anfang, unbekannter Block ans Ende des letzten Kraft-Blocks', () => {
	const added = {
		ia: { key: 'bi', block: 'kraft', after: 'k1', sets: 3, reps: '10–12', rest: 90, at: 1 },
		ib: { key: 'tr', block: 'kraft', after: 'k1', sets: 3, reps: '10–12', rest: 90, at: 2 },
		ic: { key: 'hy', block: 'kraft', after: '', sets: 2, reps: '10–12', rest: 60, at: 3 },
		id: { key: 'br', block: 'gibtsnicht', after: '', sets: 3, reps: '8–10', rest: 90, at: 4 }
	};
	const out = withAdded(blocks(), added, byKey);
	const ids = out[1].items.map((x) => x.id);
	assert.deepEqual(ids.slice(0, 1), ['ic']);
	assert.deepEqual(ids.slice(ids.indexOf('k1'), ids.indexOf('k1') + 3), ['k1', 'ia', 'ib']);
	assert.ok(ids.includes('id'));
	const ia = out[1].items.find((x) => x.id === 'ia');
	assert.equal(ia.added, true);
	assert.equal(ia.name, byKey.bi.name);
	assert.equal(ia.type, 'sets');
	// die Plan-Kopie bleibt unverändert
	assert.equal(blocks()[1].items.length, 3);
	assert.equal(withAdded(blocks(), {}, byKey).length, 2);
});

test('splitEntry: Tausch nach Satz 1 – alte Übung behält die erfassten Sätze, neue die offenen', () => {
	const it = blocks()[1].items[0];
	const e = splitEntry(it, byKey.br, 1, { at: 9 });
	assert.equal(e.from, 'k1');
	assert.equal(e.keep, 1);
	assert.equal(e.sets, 2);
	assert.equal(e.rest, 90);
	const out = withAdded(blocks(), { is: e }, byKey);
	const items = out[1].items;
	assert.deepEqual(items.map((x) => x.id).slice(0, 2), ['k1', 'is']);
	assert.equal(items[0].sets, 1);
	assert.equal(items[0].splitTo, 'is');
	assert.equal(items[1].splitFrom, 'k1');
	assert.equal(items[1].key, 'br');
	// mindestens ein Satz für die neue Übung
	assert.equal(splitEntry(it, byKey.br, 3).sets, 1);
});

test('withPairs/pairCandidate: zwei benachbarte Einzelübungen im Wechsel, Pause an der zweiten (die längere)', () => {
	const b = blocks();
	assert.equal(pairCandidate(b[1].items, b[1].items[0]).id, 'k2');
	assert.equal(pairCandidate(b[1].items, b[1].items[2]), null);
	assert.equal(pairCandidate(b[0].items, b[0].items[0]), null);
	const out = withPairs(b, { k1: 'k2' });
	const [x, y, z] = out[1].items;
	assert.equal(x.group, 'A');
	assert.equal(y.group, 'A');
	assert.equal(x.rest, 0);
	assert.equal(y.rest, 90);
	assert.equal(x.paired, 'k2');
	assert.equal(y.pairedWith, 'k1');
	assert.equal(z.group, '');
	// nicht benachbart oder schon im Supersatz: nichts
	assert.deepEqual(withPairs(b, { k1: 'k3' })[1].items.map((i) => i.group), ['', '', '']);
	assert.equal(withPairs(b, {}), b);
	// allein in ihrer Gruppe zählt als Einzelübung (der Editor vergibt auch Einzelnen einen Buchstaben)
	const d = blocks();
	d[1].items[0].group = 'D';
	assert.equal(pairCandidate(d[1].items, d[1].items[0]).id, 'k2');
	assert.deepEqual(withPairs(d, { k1: 'k2' })[1].items.map((i) => i.group), ['D', 'D', '']);
});

test('restOf: gewählte Pause vor der Pause aus dem Plan', () => {
	const it = { id: 'k1', rest: 90 };
	assert.equal(restOf(it, {}), 90);
	assert.equal(restOf(it, { k1: 105 }), 105);
	assert.equal(restOf(it, { k1: 0 }), 90);
});

test('progress: „Heute weglassen“ einer Übung fällt aus Zähler und Nenner; alle weggelassen = Schritt weggelassen', () => {
	const steps = [{ id: 's1', blockId: 'kraft', items: [{ id: 'k1', type: 'sets', sets: 3 }, { id: 'k2', type: 'sets', sets: 3 }] }];
	const a = sessionProgress(steps, { sets: { k1: [{}, {}, {}] }, skip: {} });
	const b = sessionProgress(steps, { sets: { k1: [{}, {}, {}] }, skip: { k2: true } });
	assert.ok(b.steps[0].frac > a.steps[0].frac);
	assert.equal(b.steps[0].done, true);
	const c = sessionProgress(steps, { sets: {}, skip: { k1: true, k2: true } });
	assert.equal(c.steps[0].skipped, true);
});

test('L-E39: homeAvailable – zuhause die Geräte aus dem Profil, sonst alle für daheim; Tausch mit `avail`', () => {
	assert.deepEqual([...homeAvailable({ equipment: 'studio' })].sort(), [...HOME_GEAR].sort());
	assert.deepEqual([...homeAvailable(null)].sort(), [...HOME_GEAR].sort());
	const home = { equipment: 'zuhause', gear: [HOME_GEAR[0]] };
	assert.deepEqual(homeAvailable(home), gearAvailable(home));
	const avail = new Set(HOME_GEAR);
	const r = swapSuggestions(byKey.lz, { exercises, avail, limit: 20 });
	for (const x of r.list) for (const g of x.ex.gear || []) {
		const opts = Array.isArray(g) ? g : [g];
		assert.ok(opts.some((k) => avail.has(k)), `${x.ex.key} braucht ${opts}`);
	}
});

test('liveMerge: neue Sammlungen der Einheit werden je Übung zusammengeführt', () => {
	for (const k of ['added', 'pairs', 'restSel', 'skip', 'switched']) assert.ok(MAP_KEYS.has(k), k);
});

function migratedKraft() {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: [{ phase: 'b', from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.find((t) => t.user === 'u1' && t.kind === 'kraft');
}

test('L-E12: Spur der Einheit → Änderungen → applyChanges übernimmt sie in die Routine (idempotent)', () => {
	const r = migratedKraft();
	const plan = {
		tplId: r.id, name: r.name, kind: 'kraft',
		blocks: r.blocks.map((b) => ({ id: b.id, items: b.items.map((it) => ({ id: it.id, key: it.exercise, type: b.type === 'sets' ? 'sets' : b.type === 'check' ? 'check' : 'timer', sets: Number(it.sets) || 0, rest: Number(it.rest) || 0 })) }))
	};
	const s = {
		plan,
		skip: { 'kraft-bi-4': true },
		swaps: {},
		sets: { 'kraft-bp-0': [{}, {}, {}, {}], 'iaddlz1': [{}, {}] },
		more: { 'kraft-bp-0': 1 },
		added: { iaddlz1: { key: 'bbm', block: 'kraft', after: 'kraft-hy-6', sets: 3, reps: '10–12', rest: 90, at: 1 } },
		pairs: { 'kraft-hy-6': 'iaddlz1' },
		restSel: { 'kraft-lz-1': 105 }
	};
	const trace = planTrace(s);
	assert.deepEqual(trace.add.map((a) => [a.id, a.key, a.sets]), [['iaddlz1', 'bbm', 3]]);
	assert.deepEqual(trace.sets, [{ item: 'kraft-bp-0', from: 3, to: 4 }]);
	assert.deepEqual(trace.link, [{ item: 'kraft-hy-6', next: 'iaddlz1' }]);
	assert.deepEqual(trace.rest, [{ item: 'kraft-lz-1', from: 75, to: 105 }]);
	assert.ok(JSON.stringify(trace).length < 10000);

	const name = (k) => byKey[k]?.name || k;
	const edits = traceEdits(trace, plan.blocks, name);
	assert.deepEqual(edits.map((e) => e.type), ['add', 'sets', 'link', 'rest']);
	assert.equal(edits[1].text, '1 Satz mehr');
	assert.equal(edits[3].text, 'Pause 1:45 statt 1:15');
	assert.match(editsLine(edits), / …$/);
	assert.equal(editsLine(edits.slice(0, 2)), `${name('bbm').split(',')[0]} dazu, 1 Satz mehr`);

	const changes = takeChanges(r.id, edits);
	assert.ok(!('text' in changes[0].edits[0]));
	const done = applyChanges(r, changes, exercises);
	assert.ok(done.ok, JSON.stringify(done.errors));
	assert.equal(done.applied.length, 4);
	const kraft = done.routine.blocks.find((b) => b.id === 'kraft').items;
	const hy = kraft.findIndex((x) => x.id === 'kraft-hy-6');
	assert.equal(kraft[hy + 1].id, 'iaddlz1');
	assert.equal(kraft[hy + 1].exercise, 'bbm');
	assert.ok(kraft[hy].group && kraft[hy].group === kraft[hy + 1].group);
	assert.equal(String(kraft.find((x) => x.id === 'kraft-bp-0').sets), '4');
	assert.equal(String(kraft.find((x) => x.id === 'kraft-lz-1').rest), '105');
	// weggelassen (heute) ist keine Änderung der Routine
	assert.ok(kraft.some((x) => x.id === 'kraft-bi-4'));
	// Vorschau: alles offen, markiert je Item; nach dem Übernehmen nichts mehr
	const pv = openEdits(r, edits, exercises);
	assert.equal(pv.edits.length, 4);
	assert.deepEqual(pv.marks.iaddlz1, ['neu']);
	assert.deepEqual(pv.marks['kraft-lz-1'], ['Pause 1:45 statt 1:15']);
	assert.deepEqual(openEdits(done.routine, edits, exercises).edits, []);
	assert.equal(openEdits(null, edits).routine, null);
	// zweites Mal: schon übernommen
	const again = applyChanges(done.routine, changes, exercises);
	assert.deepEqual(again.applied, []);
	assert.deepEqual(again.noop, changes.map((c) => c.key));
});

test('L-E12: Tausch nach Satz 1 steht als Tausch in der Spur, nicht als neue Übung', () => {
	const s = {
		plan: { tplId: 'own_gk', blocks: [{ id: 'kraft', items: [{ id: 'kraft-bp-0', key: 'bp', type: 'sets', sets: 3, rest: 90 }] }] },
		sets: { 'kraft-bp-0': [{}] },
		added: { isplit1: { key: 'br', block: 'kraft', after: 'kraft-bp-0', from: 'kraft-bp-0', keep: 1, sets: 2, reps: '8–10', rest: 90, at: 1 } }
	};
	const t = planTrace(s);
	assert.equal(t.add, undefined);
	assert.deepEqual(t.swaps, [{ item: 'kraft-bp-0', from: 'bp', to: 'br' }]);
	assert.deepEqual(traceEdits(null), []);
});

test('L-E21: Zeile unter „Einheit fortsetzen“ und Text zum Ende anderswo', async () => {
	const { fromLine, endedText, QUIET_MS } = await import('../../src/lib/liveMerge.js');
	const s = { sid: 'a', sets: { x: [{}, {}] }, clock: { since: 1 } };
	const at = '2026-12-16 15:03:00.000Z';
	const now = Date.parse('2026-12-16T15:04:00Z');
	const r = fromLine({ sid: 'a', device: 'iPhone', at, mine: false }, s, { own: 'iPad', now });
	assert.match(r.line, /^Zuletzt am iPhone · \d{1,2}:03 · 2 Sätze$/);
	assert.equal(r.more, '');
	assert.equal(fromLine({ sid: 'a', device: 'iPhone', at, mine: false }, s, { own: 'iPad', now: now + QUIET_MS }).more, 'Am iPhone ist vielleicht mehr eingetragen.');
	assert.match(fromLine({ sid: 'a', device: 'iPhone', at }, s, { own: 'iPhone', now }).line, /^Zuletzt am anderen iPhone/);
	assert.equal(fromLine({ sid: 'a', device: 'iPhone', at, mine: true }, s, { now }), null);
	assert.equal(fromLine({ sid: 'b', device: 'iPhone', at }, s, { now }), null);
	assert.equal(endedText({ device: 'iPhone', own: 'iPad', at: '16:41', saved: true }), 'Auf deinem iPhone um 16:41 gespeichert.');
	assert.equal(endedText({ device: 'iPad', own: 'iPad', at: '16:41', saved: false }), 'Auf deinem anderen iPad um 16:41 verworfen.');
	assert.equal(endedText({}), 'Auf einem anderen Gerät gespeichert oder verworfen.');
});

// Gegenprüfung F2: Ein älterer App-Stand übernimmt die laufende Einheit (liveSync), kennt `s.added` nicht und speichert
// nur über die Plan-Kopie (`s.plan.blocks` und `s.sets[itemId]`). Hinzugefügte und nach Satz 1 getauschte Übungen stehen
// deshalb auch dort, ohne dass die App sie doppelt zeigt.
test('planWithAdded: älterer Stand speichert über die Plan-Kopie alle Sätze, die App zeigt nichts doppelt', () => {
	const set = (kg) => ({ kg, reps: 10 });
	const s = {
		plan: { name: 'A', blocks: blocks() },
		added: {
			ia: { key: 'bi', block: 'kraft', after: 'k1', sets: 3, reps: '10–12', rest: 90, at: 1 },
			// Tausch nach Satz 1: k2 behält 1 Satz, die neue Übung übernimmt die offenen 2
			ib: { ...splitEntry(blocks()[1].items[1], byKey.ru, 1, { at: 2 }) }
		},
		sets: { k1: [set(50), set(50)], k2: [set(30)], ia: [set(10), set(10)], ib: [set(40), set(40)] }
	};
	s.plan = planWithAdded(s.plan, s.added, byKey);
	// so speichert ein älterer Stand: je Item der Plan-Kopie die erfassten Sätze
	const oldSave = s.plan.blocks.flatMap((b) => b.items).filter((it) => it.type === 'sets').flatMap((it) => (s.sets[it.id] || []).map((x) => ({ key: it.key, ...x })));
	const all = Object.values(s.sets).reduce((a, l) => a + l.length, 0);
	assert.equal(oldSave.length, all);
	assert.deepEqual(oldSave.filter((x) => x.key === 'bi').length, 2);
	assert.deepEqual(oldSave.filter((x) => x.key === 'ru').length, 2);
	// das alte Item behält in der Plan-Kopie seine geplanten Sätze (Rückgängig stellt nichts wieder her)
	assert.equal(s.plan.blocks[1].items.find((x) => x.id === 'k2').sets, 3);
	// die App: Plan-Kopie ohne die hinzugefügten Items, `s.added` darüber – jede Übung einmal, Tausch kürzt k2
	const shown = withAdded(s.plan.blocks, s.added, byKey)[1].items;
	assert.deepEqual(shown.map((x) => x.id), ['k1', 'ia', 'k2', 'ib', 'k3']);
	assert.equal(shown.find((x) => x.id === 'k2').sets, 1);
	// Rückgängig: aus `s.added` und der Plan-Kopie weg
	delete s.added.ia;
	s.plan = planWithAdded(s.plan, s.added, byKey);
	assert.deepEqual(s.plan.blocks[1].items.map((x) => x.id), ['k1', 'k2', 'ib', 'k3']);
	assert.deepEqual(stripAdded(s.plan.blocks)[1].items.map((x) => x.id), ['k1', 'k2', 'k3']);
	// die Spur zählt Items der Plan-Kopie mit `added` nicht als Plan (kein Tausch eines hinzugefügten Items als Plan-Tausch)
	const tr = planTrace({ ...s, swaps: { ib: 'bp' } });
	assert.deepEqual(tr.swaps, [{ item: 'k2', from: 'lz', to: 'ru' }]);
});

test('mergeLive: beide Geräte fügen ohne Netz je eine Übung hinzu → keine Rückfrage, beide in der Plan-Kopie', () => {
	const base = { plan: { name: 'A', blocks: blocks() }, added: {} };
	const a = { key: 'bi', block: 'kraft', after: 'k1', sets: 3, reps: '10–12', rest: 90, at: 1 };
	const b = { key: 'tr', block: 'kraft', after: 'k3', sets: 3, reps: '10–12', rest: 90, at: 2 };
	const local = { added: { ia: a }, plan: planWithAdded(base.plan, { ia: a }, byKey) };
	const remote = { added: { ib: b }, plan: planWithAdded(base.plan, { ib: b }, byKey) };
	const m = mergeLive(base, local, remote);
	assert.deepEqual(m.conflicts, []);
	assert.deepEqual(Object.keys(m.state.added).sort(), ['ia', 'ib']);
	assert.deepEqual(m.state.plan.blocks[1].items.map((x) => x.id), ['k1', 'ia', 'k2', 'k3', 'ib']);
	assert.deepEqual(m.state.plan, planWithAdded(base.plan, m.state.added, byKey));
	// anderes am Plan geändert (z. B. Name) bleibt eine echte Frage
	const m2 = mergeLive(base, { ...local, plan: { ...local.plan, name: 'B' } }, { ...remote, plan: { ...remote.plan, name: 'C' } });
	assert.deepEqual(m2.conflicts, ['plan']);
});

test('takeLine (Gegenprüfung F4): Vorschau mit Wiederholungen, Zeit-Übungen mit s, Pause m:ss', () => {
	const time = exercises.find((e) => e.tracking === 'time');
	assert.equal(takeLine({ exercise: 'lz', sets: 3, reps: '10–12', rest: 90 }, byKey.lz), `${byKey.lz.name} · 3\u00a0×\u00a010–12 · Pause 1:30`);
	assert.equal(takeLine({ exercise: time.key, sets: 2, reps: '30–45', rest: 0 }, time), `${time.name} · 2\u00a0×\u00a030–45\u00a0s`);
	assert.equal(takeLine({ exercise: 'weg', sets: 3, reps: '', rest: 60 }, undefined), 'weg · 3\u00a0Sätze · Pause 1:00');
});

test('removeText (Gegenprüfung F8): geänderte Routinen werden genannt, nie „Aus 0 Routinen“', () => {
	assert.equal(removeText({ mode: 'remove', n: 2 }), 'Aus 2 Routinen entfernt');
	assert.equal(removeText({ mode: 'replace', n: 1 }), 'Aus 1 Routine ersetzt');
	assert.equal(removeText({ mode: 'remove', n: 0, changed: ['Kraft A'] }), '„Kraft A“ hat sich inzwischen geändert – nichts entfernt');
	assert.equal(removeText({ mode: 'remove', n: 1, changed: ['Kraft A', 'Kraft B'] }), 'Aus 1 Routine entfernt; 2 Routinen haben sich inzwischen geändert');
	assert.equal(removeText({ mode: 'replace', n: 0 }), 'In keiner Routine ersetzt');
	assert.equal(removeText({ mode: 'none', n: 0 }), 'Steht unter „Lieber nicht“');
	for (const n of [0, 1, 2]) assert.doesNotMatch(removeText({ mode: 'remove', n, changed: ['X'] }), /Aus 0/);
});

// Hinweis an der Übung nach 2× gleichem Tausch (Lukas 20. 12. 2026, Skizze B2)
test('repeatSwap: 2× hintereinander gegen dieselbe Übung getauscht; Lücke, andere Übung oder geänderte Routine brechen die Reihe', () => {
	const tr = (swaps) => ({ v: 1, swaps });
	const e = (template, trace, started) => ({ template, planTrace: trace, started });
	const sw = { item: 'kraft-lz-1', from: 'lz', to: 'kz' };
	const q = { routineId: 'r1', itemId: 'kraft-lz-1', planKey: 'lz' };
	assert.equal(REPEAT_SWAPS, 2);
	assert.equal(repeatSwap([e('r1', tr([sw])), e('r1', tr([sw]))], q), 'kz');
	// andere Routine dazwischen zählt nicht mit
	assert.equal(repeatSwap([e('r1', tr([sw])), e('r2', tr([])), e('r1', tr([sw]))], q), 'kz');
	// nur einmal getauscht
	assert.equal(repeatSwap([e('r1', tr([sw]))], q), '');
	assert.equal(repeatSwap([e('r1', tr([sw])), e('r1', tr([]))], q), '');
	// die letzte Einheit ohne Spur (alter Stand, nachgetragen) unterbricht
	assert.equal(repeatSwap([e('r1', tr([sw])), e('r1', null)], q), '');
	// zweimal getauscht, aber gegen verschiedene Übungen
	assert.equal(repeatSwap([e('r1', tr([sw])), e('r1', tr([{ ...sw, to: 'ba_latzug' }]))], q), '');
	// die Routine hat inzwischen eine andere Übung an dieser Stelle
	assert.equal(repeatSwap([e('r1', tr([sw])), e('r1', tr([sw]))], { ...q, planKey: 'kz' }), '');
	// nur die letzten zwei zählen: früher gewechselt, zuletzt zweimal gleich
	assert.equal(repeatSwap([e('r1', tr([{ ...sw, to: 'ba_latzug' }])), e('r1', tr([sw])), e('r1', tr([sw]))], q), 'kz');
	assert.equal(repeatSwap([e('r1', tr([sw])), e('r1', tr([sw])), e('r1', tr([]))], q), '');
	// ohne Routine oder Item kein Hinweis
	assert.equal(repeatSwap([e('', tr([sw])), e('', tr([sw]))], { ...q, routineId: '' }), '');
	assert.equal(repeatSwap(null, q), '');
	assert.ok(MAP_KEYS.has('swapHint'), 'geschlossener Hinweis geht mit der laufenden Einheit');
});
