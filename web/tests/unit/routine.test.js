import '../helpers/env.js';
import { approxMin, approxMinUp, cutMin, minutesSpan } from '../../src/lib/format.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { resolveRoutine } from '../../src/lib/data.js';
import { resolveTemplate as legacyResolve } from '../helpers/legacyResolve.js';
import { loadSeed } from '../helpers/seed.js';
import {
	fromLegacy, toForm, fromForm, validateRoutine, estimateMinutes, blockSeconds, zone2Minutes, deriveKind, routineStats, assignBlockIds,
	normalizeGroups, linkNext, unlink, linked, moveItem, moveBlock, dissolvedGroups, newBlock, newItem, starterOptions, starterRoutine, createRoutines,
	saveRoutine, createRoutine, copyRoutine, archiveRoutine, restoreRoutine, saveRoutineOrder, ensureRoutines,
	readDraft, writeDraft, clearDraft, hasDraft, draftConflict, emptyForm, trackingLookup,
	setSeconds, runSeconds, routineSeconds, blockMinutesList, routineParts, cardioMinutes, REP_SEC, SET_SETUP_SEC, PARTNER_SEC, WARMUP_SEC, BLOCK_CHANGE_SEC, TRANSITION_SEC
} from '../../src/lib/routine.js';
import { starterAB } from '../../src/lib/suggest.js';

const { exercises, templates } = loadSeed();
const gk = templates.find((t) => t.key === 'gk');
const mi = templates.find((t) => t.key === 'mi');

let calls, db, failKeys;
beforeEach(() => {
	localStorage.clear();
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	calls = [];
	db = [];
	failKeys = 0;
	pb.collection = (name) => ({
		create: async (d) => {
			calls.push({ op: 'create', name, d });
			if (failKeys > 0 || db.some((r) => r.key === d.key)) {
				failKeys--;
				const e = new Error('Failed to create record.');
				e.status = 400;
				e.response = { data: { key: { code: 'validation_not_unique', message: 'Value must be unique.' } } };
				throw e;
			}
			const r = { id: `${name}_${db.length}`, updated: '2026-12-03 10:00:00.000Z', ...d };
			db.push(r);
			return r;
		},
		update: async (id, d) => {
			calls.push({ op: 'update', name, id, d });
			return { id, ...d };
		}
	});
});

/** Formular mit allen vier Blocktypen. */
function sampleForm() {
	return {
		name: 'Kraft B',
		kind: 'kraft',
		blocks: [
			{ ...newBlock('warm'), id: 'b0aaaa', items: [{ id: 'w0' }], activity: 'rad', watts: '100', minutes: '8' },
			{ id: 'b1bbbb', type: 'check', name: 'Schulter-Vorbereitung', hint: '', optional: true, items: [
				{ id: 'c1', exercise: 'ar', sets: '1', repsFrom: '15', repsTo: '', rest: '0', group: '', hold: '', side: false }
			] },
			{ id: 'b2cccc', type: 'sets', name: 'Kraft', hint: 'Langsam ablassen', optional: false, items: [
				{ id: 's1', exercise: 'bp', sets: '3', repsFrom: '12', repsTo: '15', rest: '0', group: 'A', hold: '', side: false },
				{ id: 's2', exercise: 'lz', sets: '3', repsFrom: '12', repsTo: '15', rest: '75', group: 'A', hold: '', side: false },
				{ id: 's3', exercise: 'plk', sets: '3', repsFrom: '30', repsTo: '45', rest: '60', group: '', hold: '', side: false }
			] },
			{ ...newBlock('zone2'), id: 'b3dddd', items: [{ id: 'z0' }], activity: 'laufband_gehen', speed_kmh: '5,5', incline_pct: '8', minutes: '25' },
			{ id: 'b4eeee', type: 'stretch', name: 'Dehnen', hint: '', optional: true, items: [
				{ id: 'd1', exercise: 'dh_hb', sets: '1', repsFrom: '', repsTo: '', rest: '0', group: '', hold: '30', side: true }
			] }
		]
	};
}

test('fromLegacy(gk): 73/75 min, Sätze je Phase, Zone 2 1800/1200 s, Gruppen, Pausen und Alt-IDs', () => {
	// Einstieg (2 Sätze, Zone 2 30 min seit `cardio_five`) und Aufbau (3 Sätze, 20 min) waren mit der alten Schätzung gleich lang (64 min);
	// mit Einstellen, Partnerwechsel und Übergängen kostet der dritte Satz mehr als 8 min Zone 2
	for (const [phase, sets, sec, min] of [['a', 2, 1800, 73], ['b', 3, 1200, 75]]) {
		const r = fromLegacy(gk, phase, exercises);
		assert.equal(routineStats(r, exercises).minutes, min);
		const kraft = r.blocks.find((b) => b.type === 'sets');
		assert.ok(kraft.items.every((i) => i.sets === sets));
		assert.deepEqual(kraft.items.map((i) => [i.group || '', i.rest || 0]), [['A', 0], ['A', 75], ['B', 0], ['B', 75], ['C', 0], ['C', 60], ['D', 60]]);
		assert.equal(zone2Minutes(r) * 60, sec);
		assert.equal(r.blocks[0].items[0].id, 'warm-warm-0');
		assert.equal(r.blocks.at(-1).items[0].id, 'cardio-z2-0');
	}
});

test('fromForm: alte Clients sehen dieselben Typen, Gruppen, Pausen und Timer; Dehnen nie als Timer', () => {
	const r = { name: 'Kraft B', kind: 'kraft', format: 2, ...fromForm(sampleForm()) };
	// IDs rechnet der alte Client selbst (Block-ID, Übung, Index); die neuen Items tragen feste IDs.
	const pick = ({ key, type, group, sets, reps, rest, seconds }) => ({ key, type, group, sets, reps, rest, seconds });
	const old = legacyResolve(r, 'a', exercises).blocks.flatMap((b) => b.items.map(pick));
	const now = resolveRoutine(r, exercises).blocks.flatMap((b) => b.items.map(pick));
	assert.deepEqual(old, now);
	assert.deepEqual(now.map((x) => x.type), ['timer', 'check', 'sets', 'sets', 'sets', 'timer', 'check']);
	const stretch = r.blocks.find((b) => b.type === 'stretch');
	assert.ok(stretch.items.every((it) => !('seconds' in it)), 'Halten steht in hold, nie in seconds');
	assert.deepEqual(stretch.items[0], { id: 'd1', exercise: 'dh_hb', sets: 1, hold: 30, side: true });
});

test('toForm/fromForm: Rundlauf mit allen vier Blocktypen', () => {
	const form = sampleForm();
	const data = fromForm(form);
	assert.deepEqual(toForm({ ...data }), form);
	assert.deepEqual(fromForm(toForm(data)), data);
	const [warm, check, sets, z2] = data.blocks;
	assert.deepEqual(warm, { id: 'b0aaaa', type: 'cardio', name: 'Aufwärmen', hint: '', optional: false, minutes: 8,
		cardio: { role: 'warm', zone2: false, activity: 'rad', watts: 100, speed_kmh: 0, incline_pct: 0 }, items: [{ id: 'w0', exercise: 'warm', seconds: 480 }] });
	assert.deepEqual(z2.cardio, { role: 'main', zone2: true, activity: 'laufband_gehen', watts: 0, speed_kmh: 5.5, incline_pct: 8 });
	assert.deepEqual(z2.items, [{ id: 'z0', exercise: 'z2', seconds: 1500 }]);
	assert.deepEqual(check.items, [{ id: 'c1', exercise: 'ar', sets: 1, reps: '15' }]);
	assert.deepEqual(sets.items, [
		{ id: 's1', exercise: 'bp', group: 'A', sets: 3, reps: '12–15' },
		{ id: 's2', exercise: 'lz', group: 'A', sets: 3, reps: '12–15', rest: 75 },
		{ id: 's3', exercise: 'plk', sets: 3, reps: '30–45', rest: 60 }
	]);
	assert.equal(sets.hint, 'Langsam ablassen');
});

test('Intensität: nur Felder der Aktivität zählen', () => {
	const form = sampleForm();
	form.blocks[0].speed_kmh = '9'; // Rad hat keine Geschwindigkeit
	assert.deepEqual(fromForm(form).blocks[0].cardio, { role: 'warm', zone2: false, activity: 'rad', watts: 100, speed_kmh: 0, incline_pct: 0 });
	form.blocks[0].activity = '';
	assert.deepEqual(fromForm(form).blocks[0].cardio, { role: 'warm', zone2: false, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 });
});

test('Kennzahlen: geschätzte Minuten, Zone 2, Zählt als', () => {
	const data = fromForm(sampleForm(), exercises);
	// Kraft: Aufwärmsätze 90 s; Supersatz A = 6 × (15 + 45) + 3 × 15 Partner + 2 × 75 Pause + 75 Übergang = 630 s;
	// Plank (Zeit, 45 s) = 3 × (15 + 45) + 2 × 60 + 90 Blockwechsel = 390 s → 1110 s ≈ 19 min. Cardio = Dauer.
	assert.deepEqual(data.blocks.map((b) => b.minutes), [8, 3, 19, 25, 3]);
	// Ohne Katalog ist die Erfassungsart unbekannt: Plank zählt dann als 45 Wdh (Rückfall Gewicht × Wdh)
	assert.equal(fromForm(sampleForm()).blocks[2].minutes, 23);
	assert.equal(estimateMinutes({ type: 'stretch', items: [{ sets: 2, hold: 60, side: true }, { sets: 1, hold: 60 }] }), 7); // (4 + 1) × 70 s + 90 s
	assert.equal(estimateMinutes({ type: 'check', items: [{}, {}, {}] }), 3);
	assert.equal(estimateMinutes({ type: 'sets', items: [] }), 1);
	// Sekunden ungerundet (Zeitbudget), ohne Wdh je Satz nur das Einstellen (15 s):
	// 90 Aufwärmen + Supersatz (4 × 15 + 2 × 15 + 75 + 75) + Einzelübung (3 × 15 + 2 × 60 + 90)
	assert.equal(blockSeconds({ type: 'sets', items: [{ group: 'A', sets: 2 }, { group: 'A', sets: 2, rest: 75 }, { group: '', sets: 3, rest: 60 }] }), 90 + 240 + 255);
	assert.equal(blockSeconds({ type: 'check', items: [{}, {}, {}] }), 3 * 30 + 90);
	assert.equal(blockSeconds({ type: 'cardio', items: [{ seconds: 610 }] }), 610 + 90);
	assert.equal(estimateMinutes({ type: 'cardio', items: [{ seconds: 610 }] }), 10, 'Cardio-Minuten = Dauer');
	assert.equal(blockSeconds({ type: 'sets', items: [] }), 0);
	assert.equal(zone2Minutes(data), 25);
	assert.equal(zone2Minutes({ blocks: [...data.blocks, { type: 'cardio', optional: true, cardio: { zone2: true }, items: [{ seconds: 600 }] }] }), 35);
	assert.deepEqual(routineStats(data, exercises), { minutes: 59, sets: 9, blocks: 5 }); // Summe ohne Wechsel nach dem letzten Block
	assert.equal(deriveKind(data.blocks), 'kraft');
	assert.equal(deriveKind(data.blocks.filter((b) => b.type !== 'sets')), 'ausdauer');
	assert.equal(deriveKind([]), 'kraft');
});

test('assignBlockIds: Alt-IDs nur für den ersten Block jeder Rolle', () => {
	const c = (role, zone2, id = '') => ({ id, type: 'cardio', cardio: { role, zone2 } });
	const out = assignBlockIds([
		c('cool', false, 'warm'), c('warm', false), c('main', true, 'b1x2y'), c('main', true, 'cardio'), c('main', false),
		{ id: 'kraft', type: 'stretch' }, { type: 'check' }, { type: 'check', id: 'prep' }, { type: 'sets', id: 'b9z9z' }, { type: 'sets' }
	]);
	const ids = out.map((b) => b.id);
	assert.equal(ids[1], 'warm');
	assert.equal(ids[2], 'cardio');
	assert.equal(ids[6], 'prep');
	assert.equal(ids[8], 'kraft');
	for (const i of [0, 3, 4, 5, 7, 9]) assert.match(ids[i], /^b[a-z0-9]{5}$/, `Block ${i}: ${ids[i]}`);
	assert.equal(new Set(ids).size, ids.length);
	assert.equal(assignBlockIds([{ id: 'b1x2y', type: 'stretch' }])[0].id, 'b1x2y', 'eigene IDs bleiben');
});

const row = (id, group = '', rest = '0') => ({ id, exercise: id, sets: '3', repsFrom: '10', repsTo: '12', rest, group, hold: '', side: false });
const groups = (items) => items.map((it) => `${it.id}${it.group}${it.rest}`).join(' ');

test('normalizeGroups: Lücken lösen sich, Buchstaben fortlaufend, Pause am Gruppenende', () => {
	const items = [row('a', 'C', '60'), row('b', 'C'), row('c', 'F'), row('d', 'B', '90'), row('e', 'B'), row('f', 'B'), row('g', 'B', '30')];
	assert.equal(groups(normalizeGroups(items)), 'aA0 bA60 c0 dB0 eB0 fB0 gB30');
	assert.equal(groups(normalizeGroups([row('a', 'A', '60'), row('x'), row('b', 'A', '75')])), 'a60 x0 b75');
	assert.equal(items[0].group, 'C', 'Eingabe unverändert');
});

test('linkNext/unlink: verbinden, Gruppen verschmelzen, lösen mit Pause für beide Teile', () => {
	let items = [row('a', '', '90'), row('b', '', '90'), row('c', '', '60'), row('d', '', '60')];
	items = linkNext(items, 0);
	assert.equal(groups(items), 'aA0 bA90 c60 d60');
	assert.ok(linked(items, 0) && !linked(items, 1));
	items = linkNext(items, 2);
	assert.equal(groups(items), 'aA0 bA90 cB0 dB60');
	items = linkNext(items, 1);
	assert.equal(groups(items), 'aA0 bA0 cA0 dA60');
	items = unlink(items, 1);
	assert.equal(groups(items), 'aA0 bA60 cB0 dB60');
	items = unlink(items, 0);
	assert.equal(groups(items), 'a60 b60 cA0 dA60');
	assert.equal(unlink(items, 0), items, 'nicht verbunden: nichts zu tun');
	assert.equal(linkNext(items, 3), items, 'letzte Zeile hat keine nächste');
});

test('moveItem normalisiert, dissolvedGroups meldet aufgelöste Supersätze', () => {
	const items = [row('a', 'A'), row('b', 'A', '75'), row('c'), row('d', 'B'), row('e', 'B', '60')];
	const moved = moveItem(items, 2, 1);
	assert.equal(groups(moved), 'a0 c0 b75 dA0 eA60');
	assert.deepEqual(dissolvedGroups(items, moved), ['A']);
	const same = moveItem(items, 2, 4);
	assert.equal(groups(same), 'aA0 bA75 dB0 eB60 c0');
	assert.deepEqual(dissolvedGroups(items, same), []);
	assert.deepEqual(moveBlock(['x', 'y', 'z'], 0, 2), ['y', 'z', 'x']);
});

test('validateRoutine: Fehler direkt am Feld', () => {
	assert.deepEqual(validateRoutine(sampleForm(), exercises), {});
	const form = sampleForm();
	form.name = ' ';
	form.blocks[0].minutes = '0';
	form.blocks[0].watts = '5000';
	form.blocks[1].name = '';
	const s = form.blocks[2].items;
	s[0].sets = '11';
	s[0].repsFrom = 'x';
	s[1].repsTo = '10';
	s[1].rest = '700';
	s[2].repsFrom = '3'; // Zeit: 5–600 s
	form.blocks[3].items = [{ id: 'z0' }, { id: 'z1' }];
	form.blocks[4].items[0].hold = '2';
	form.blocks[4].items[0].exercise = 'gibtsnicht';
	assert.deepEqual(validateRoutine(form, exercises), {
		name: '1–60 Zeichen',
		'blocks.0.minutes': '1–180\u00a0min',
		'blocks.0.watts': '1–1000\u00a0W',
		'blocks.1.name': '1–60 Zeichen',
		'blocks.2.items.0.sets': '1–10',
		'blocks.2.items.0.repsFrom': '1–99',
		'blocks.2.items.1.repsTo': 'ab „von“ bis 99',
		'blocks.2.items.1.rest': '0–600\u00a0s',
		'blocks.2.items.2.repsFrom': '5–600',
		'blocks.3.items': 'Genau ein Ausdauer-Teil',
		'blocks.4.items.0.exercise': 'Übung wählen',
		'blocks.4.items.0.hold': '5–600\u00a0s'
	});
	assert.deepEqual(validateRoutine({ name: 'Leer', kind: 'kraft', blocks: [{ ...newBlock('sets') }] }, exercises), { blocks: 'Mindestens ein Block mit Inhalt' });
});

test('Neue Blöcke und Zeilen: Vorgaben je Kachel, Werte der vorigen Zeile', () => {
	const z2 = newBlock('zone2');
	assert.deepEqual([z2.type, z2.name, z2.role, z2.zone2, z2.minutes, z2.items.length], ['cardio', 'Ausdauer', 'main', true, '20', 1]);
	assert.deepEqual([newBlock('cool').name, newBlock('cool').minutes, newBlock('stretch').type, newBlock('check').name], ['Cool-down', '5', 'stretch', 'Checkliste']);
	const first = newItem('sets', 'bp', null, exercises);
	assert.deepEqual([first.sets, first.repsFrom, first.repsTo, first.rest, first.group], ['3', '10', '12', '90', '']);
	const next = newItem('sets', 'lz', { ...first, sets: '4', repsFrom: '8', repsTo: '10', rest: '120' }, exercises);
	assert.deepEqual([next.sets, next.repsFrom, next.repsTo, next.rest], ['4', '8', '10', '120']);
	assert.notEqual(next.id, first.id);
	const plank = newItem('sets', 'plk', first, exercises);
	assert.deepEqual([plank.repsFrom, plank.repsTo], ['30', '45'], 'Zeit übernimmt keine Wdh');
	const stretch = newItem('stretch', 'dh_hb', null, exercises);
	assert.deepEqual([stretch.sets, stretch.hold, stretch.side], ['1', '30', false]);
});

test('Startpunkte (L-S09): Leer, Kopie der Kraft-Routine, Vorschlag A/B; der Rest unter „Weitere Startpunkte“', () => {
	const own = [
		{ id: 'r0', name: 'Ausdauer', user: 'u1', kind: 'ausdauer', format: 2, blocks: [] },
		{ id: 'r1', name: 'Kraft A', user: 'u1', kind: 'kraft', format: 2, blocks: fromLegacy(gk, 'b', exercises).blocks },
		{ id: 'r2', name: 'Kraft B', user: 'u1', kind: 'kraft', format: 2, blocks: [] }
	];
	const opts = starterOptions(templates, own);
	assert.deepEqual(opts.filter((o) => !o.more).map((o) => o.label), ['Leer', 'Kopie von Kraft A', 'Vorschlag: Ganzkörper A/B (2 Routinen)']);
	assert.deepEqual(opts.filter((o) => o.more).map((o) => o.label), ['Standard Kraft – Einstieg (2 Sätze, Ausdauer 40\u00a0min)', 'Standard Kraft – Aufbau (3 Sätze, Ausdauer 30\u00a0min)', 'Standard Ausdauer', 'Kopie von Ausdauer', 'Kopie von Kraft B']);
	assert.equal(opts.find((o) => o.key === 'ab').hint, 'Zwei verschiedene Kraft-Einheiten, jeder Muskel 2× pro Woche');
	assert.deepEqual(starterOptions(templates.filter((t) => t.key !== 'gk')).map((o) => o.key), ['empty', 'ab', 'ausdauer'], 'A/B kommt aus dem Planvorschlag, braucht keine Standardvorlage');
	assert.deepEqual(starterRoutine('empty', templates, exercises), { kind: 'kraft', blocks: [] });
	const a = starterRoutine('einstieg', templates, exercises);
	assert.equal(a.kind, 'kraft');
	assert.ok(a.blocks.find((b) => b.type === 'sets').items.every((i) => i.sets === 2));
	assert.equal(starterRoutine('ausdauer', templates, exercises).kind, 'ausdauer');
	const copy = starterRoutine('copy:r1', [...templates, ...own], exercises);
	assert.deepEqual(copy.blocks, own[1].blocks);
	assert.notEqual(copy.blocks, own[1].blocks, 'Kopie, nicht dieselben Objekte');
});

test('saveRoutine: Update immer mit format 2, neu mit Zufallsschlüssel und Wiederholung bei vergebenem Schlüssel', async () => {
	const own = { id: 't9', key: 'gk.u.u1', user: 'u1', sort: 1 };
	await saveRoutine(own, sampleForm());
	assert.equal(calls[0].op, 'update');
	assert.equal(calls[0].d.format, 2);
	assert.equal(calls[0].d.name, 'Kraft B');
	assert.deepEqual(calls[0].d.blocks.map((b) => b.id), ['warm', 'prep', 'kraft', 'cardio', 'b4eeee']);
	assert.ok(!('user' in calls[0].d) && !('key' in calls[0].d), 'user und key bleiben');

	calls = [];
	failKeys = 2;
	const r = await saveRoutine(null, sampleForm(), [own, { sort: 4 }]);
	assert.equal(calls.length, 3, 'zweimal vergeben, dritter Versuch klappt');
	assert.match(r.key, /^r[a-z0-9]{8}\.u\.u1$/);
	assert.notEqual(calls[0].d.key, calls[2].d.key);
	assert.deepEqual([r.user, r.format, r.sort, r.kind, r.archived], ['u1', 2, 5, 'kraft', false]);
	assert.deepEqual(r.phases, []);

	failKeys = 9;
	await assert.rejects(createRoutine({ name: 'X', kind: 'kraft', blocks: fromForm(sampleForm()).blocks }), (e) => e.status === 400);
});

test('createRoutine: ohne Block kein Aufruf am Server (blocks ist in PocketBase Pflicht, [] gilt als leer)', async () => {
	await assert.rejects(createRoutine({ name: 'Leer', kind: 'kraft', blocks: [] }), /ohne Block/);
	await assert.rejects(saveRoutine(null, emptyForm('Leer')), /ohne Block/);
	assert.equal(calls.length, 0);
	assert.deepEqual(emptyForm('Kraft C', 'ausdauer'), { name: 'Kraft C', kind: 'ausdauer', blocks: [] });
	assert.deepEqual(starterRoutine('empty', templates, exercises), { kind: 'kraft', blocks: [] });
});

test('Archivieren, Wiederherstellen, Reihenfolge und Kopie senden format 2', async () => {
	await archiveRoutine({ id: 't1' });
	await restoreRoutine({ id: 't1' });
	assert.deepEqual(calls.map((c) => [c.id, c.d]), [['t1', { archived: true, format: 2 }], ['t1', { archived: false, format: 2 }]]);
	calls = [];
	assert.equal(await saveRoutineOrder([{ id: 'b', sort: 2 }, { id: 'a', sort: 2 }, { id: 'c', sort: 1 }]), 2, 'nur geänderte');
	assert.deepEqual(calls.map((c) => [c.id, c.d]), [['b', { sort: 1, format: 2 }], ['c', { sort: 3, format: 2 }]]);
	calls = [];
	const copy = await copyRoutine({ name: 'Kraft A', kind: 'kraft', format: 2, blocks: fromLegacy(gk, 'a', exercises).blocks }, [{ sort: 2 }], exercises);
	assert.deepEqual([copy.name, copy.sort, copy.format], ['Kraft A (Kopie)', 3, 2]);
});

test('Entwurf: speichern, laden, verwerfen, Konflikt bei neuerem Serverstand', () => {
	assert.equal(readDraft('t1'), null);
	const form = sampleForm();
	writeDraft('t1', '2026-12-03 10:00:00.000Z', form, '2026-12-03T14:32:00.000Z');
	const d = readDraft('t1');
	assert.deepEqual(d, { base: '2026-12-03 10:00:00.000Z', form, at: '2026-12-03T14:32:00.000Z' });
	assert.ok(hasDraft('t1') && !hasDraft('t2'));
	assert.equal(draftConflict(d, { updated: '2026-12-03 10:00:00.000Z' }), false);
	assert.equal(draftConflict(d, { updated: '2026-12-03 11:00:00.000Z' }), true);
	assert.equal(draftConflict(null, { updated: '2026-12-03 11:00:00.000Z' }), false);
	localStorage.setItem('tl-routine-draft:kaputt', '{');
	assert.equal(readDraft('kaputt'), null);
	clearDraft('t1');
	assert.equal(readDraft('t1'), null);
});

test('ensureRoutines: legt Kraft- und Ausdauer-Routine an und ist idempotent', async () => {
	const catalog = { exercises, templates: structuredClone(templates) };
	const res = await ensureRoutines(catalog);
	assert.equal(res.conflict, false);
	assert.deepEqual(res.created.map((r) => [r.key, r.kind, r.format, r.user, r.name]), [
		['gk.u.u1', 'kraft', 2, 'u1', 'Ganzkörper · Kraft'], ['mi.u.u1', 'ausdauer', 2, 'u1', 'Ausdauer']
	]);
	assert.deepEqual(res.created[0].blocks, fromLegacy(gk, 'a', exercises).blocks, 'Phase a');
	assert.deepEqual(res.created[0].phases, gk.phases, 'Phasen bleiben für alte Clients');
	assert.ok(!('legacy' in res.created[0]));
	calls = [];
	const again = await ensureRoutines({ exercises, templates: [...catalog.templates, ...db] });
	assert.deepEqual([again.created, again.converted, calls], [[], [], []]);
	// Alle archiviert: keine neuen Standard-Routinen.
	const archived = db.map((r) => ({ ...r, archived: true }));
	assert.deepEqual((await ensureRoutines({ exercises, templates: [...templates, ...archived] })).created, []);
});

test('ensureRoutines: alte Kopie im Format 1 wird mit der Phase umgewandelt, fehlende Routine angelegt', async () => {
	const old = { ...structuredClone(gk), id: 'own', key: 'gk.u.u1', user: 'u1', format: 0 };
	const res = await ensureRoutines({ exercises, templates: [...templates, old] }, { phase: 'b' });
	assert.deepEqual(calls.map((c) => [c.op, c.id || c.d.key]), [['update', 'own'], ['create', 'mi.u.u1']]);
	assert.equal(calls[0].d.format, 2);
	assert.deepEqual(calls[0].d.blocks, fromLegacy(gk, 'b', exercises).blocks);
	assert.equal(res.converted.length, 1);
});

test('ensureRoutines: anderes Gerät war schneller → conflict; ohne Anmeldung nichts', async () => {
	db.push({ id: 'x', key: 'gk.u.u1' });
	const res = await ensureRoutines({ exercises, templates });
	assert.equal(res.conflict, true);
	assert.deepEqual(res.created, []);
	pb.authStore.clear();
	calls = [];
	assert.deepEqual(await ensureRoutines({ exercises, templates }), { created: [], converted: [], conflict: false });
	assert.deepEqual(calls, []);
	assert.ok(mi);
});

test('ensureRoutines create:false (neues Konto, E7): wandelt nur um, legt nichts an', async () => {
	assert.deepEqual(await ensureRoutines({ exercises, templates }, { create: false }), { created: [], converted: [], conflict: false });
	assert.deepEqual(calls, []);
	const old = { ...structuredClone(gk), id: 'own', key: 'gk.u.u1', user: 'u1', format: 0 };
	const res = await ensureRoutines({ exercises, templates: [...templates, old] }, { create: false });
	assert.deepEqual(calls.map((c) => [c.op, c.id]), [['update', 'own']], 'Format-1-Kopie umgewandelt, mi nicht angelegt');
	assert.equal(res.created.length, 0);
});

test('ensureRoutines force (Standardplan als Wahl, E7): trotz archivierter Kopien neu, vergebener Schlüssel → Zufallsschlüssel; Fehler trägt Angelegtes', async () => {
	const archived = [{ id: 'a1', key: 'gk.u.u1', user: 'u1', format: 2, archived: true, kind: 'kraft', blocks: [] }];
	db.push({ id: 'a1', key: 'gk.u.u1' });
	const res = await ensureRoutines({ exercises, templates: [...templates, ...archived] }, { force: true });
	assert.equal(res.created.length, 2);
	assert.notEqual(res.created[0].key, 'gk.u.u1', 'Zufallsschlüssel statt des vergebenen');
	assert.match(res.created[0].key, /\.u\.u1$/);
	assert.equal(res.created[1].key, 'mi.u.u1');
	assert.deepEqual(res.created.map((r) => [r.name, r.format, r.archived]), [['Ganzkörper · Kraft', 2, false], ['Ausdauer', 2, false]]);
	// aktive eigene Routine: nichts
	calls = [];
	assert.deepEqual((await ensureRoutines({ exercises, templates: [...templates, ...db.map((r) => ({ ...r, user: 'u1', format: 2 }))] }, { force: true })).created, []);
	// Fehler mitten im Anlegen: der Fehler nennt die schon angelegte Kopie
	db.length = 0;
	let n = 0;
	const create = pb.collection('templates').create;
	pb.collection = () => ({ create: async (d) => { if (++n === 2) { const e = new Error('kaputt'); e.status = 500; throw e; } return create(d); }, update: async (id, d) => ({ id, ...d }) });
	await assert.rejects(ensureRoutines({ exercises, templates }, { force: true }), (e) => e.created.length === 1 && e.created[0].key === 'gk.u.u1');
});

test('starterAB (Planvorschlag, 2 Krafttage, 75 min): Supersätze A–D, Sätze, Wdh, Pausen, Aufwärmen, Schulter-Vorbereitung, Zone 2', () => {
	const ab = starterAB(exercises, templates, {}, { phaseKey: 'b' });
	assert.equal(ab.length, 2);
	assert.deepEqual(ab.map((r) => r.name), ['Ganzkörper · Beine', 'Ganzkörper · Rücken']);
	const row = (it) => [it.exercise, it.group, it.sets, it.reps, it.rest];
	const expected = [
		[['bp', 'A', 3, '8–12', undefined], ['lz', 'A', 3, '10–12', 90], ['br', 'B', 3, '10–12', undefined], ['ru', 'B', 3, '10–12', 75],
			['hy', 'C', 2, '12–15', undefined], ['plk', 'C', 2, '30–45', 60], ['tr', 'D', 3, '12–15', undefined], ['bi', 'D', 3, '12–15', 60]],
		[['gs', 'A', 3, '12–15', undefined], ['rmb', 'A', 3, '10–12', 90], ['bpk', 'B', 3, '12–15', undefined], ['lzk', 'B', 3, '12–15', 75],
			['hy', 'C', 3, '12–15', undefined], ['bd', 'C', 2, '8', 60], ['trm', 'D', 2, '12–15', undefined], ['kc', 'D', 2, '12–15', 60]]
	];
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	ab.forEach((r, d) => {
		assert.equal(r.kind, 'kraft');
		assert.deepEqual(r.blocks.map((b) => [b.type, b.name]), [['cardio', 'Aufwärmen'], ['check', 'Schulter-Vorbereitung'], ['sets', 'Kraft'], ['cardio', 'Ausdauer']]);
		assert.deepEqual(r.blocks[0].items.map((i) => [i.exercise, i.seconds]), [['warm', 600]]);
		assert.deepEqual(r.blocks.find((b) => b.type === 'check').items.map((i) => [i.exercise, i.sets, i.reps]), [['ar', 1, '15'], ['pa', 1, '15'], ['fp', 1, '15']], 'aus der bisherigen Kraft-Routine');
		assert.equal(zone2Minutes(r), 20);
		const kraft = r.blocks.find((b) => b.type === 'sets');
		assert.deepEqual(kraft.items.map(row), expected[d]);
		assert.ok(kraft.items.every((it) => /^i[a-z0-9]{6}$/.test(it.id)), 'neue Item-IDs');
		assert.equal(new Set(kraft.items.map((it) => it.id)).size, kraft.items.length);
		assert.ok(kraft.items.every((it) => byKey[it.exercise] && !byKey[it.exercise].archived), 'alle Übungen im Katalog');
		assert.match(kraft.hint, d ? /^Schwerpunkt Gesäß, Oberschenkel hinten und Rücken.*Bird-Dog am Boden: 8 je Seite/ : /^Schwerpunkt Oberschenkel vorne.*1–3\u00a0Wdh Reserve/);
		assert.equal(kraft.minutes, estimateMinutes(kraft, { tracking: trackingLookup(exercises) }));
		assert.equal(kraft.minutes, 38, 'Kraft ca. 38 min inkl. Pausen und Wechsel');
		assert.equal(routineStats(r, exercises).minutes, 75, 'Tabelle 5.5 passt in 75 min');
		// Format wie aus dem Editor: Formular hin und zurück ändert nichts, Prüfung ohne Fehler
		assert.deepEqual(fromForm(toForm(r), exercises).blocks.find((b) => b.type === 'sets'), { ...kraft, id: undefined }, 'Block-IDs vergibt erst createRoutine');
		assert.deepEqual(validateRoutine(toForm(r), exercises), {});
	});
	const plank = ab[0].blocks.find((b) => b.type === 'sets').items.find((it) => it.exercise === 'plk');
	assert.equal(byKey.plk.tracking, 'time');
	assert.equal(plank.reps, '30–45', 'Sekunden im Wdh-Format');
	assert.ok(!('seconds' in plank));
	assert.notEqual(ab[0].blocks[0], ab[1].blocks[0], 'je Tag eigene Objekte');
});

test('starterAB: fehlende oder archivierte Übung wird durch die nächste passende ersetzt, ohne Standardvorlage ohne Schulter-Vorbereitung', () => {
	const without = exercises.filter((e) => e.key !== 'plk').map((e) => (e.key === 'rmb' ? { ...e, archived: true } : e));
	const [a, b] = starterAB(without, templates);
	const items = (r) => r.blocks.find((x) => x.type === 'sets').items.map((it) => [it.exercise, it.group, it.rest]);
	assert.deepEqual(items(a).slice(4, 6), [['hy', 'C', undefined], ['bd', 'C', 60]], 'Rumpf statt Unterarmstütz');
	assert.deepEqual(items(b).slice(0, 2), [['gs', 'A', undefined], ['kr', 'A', 90]], 'Hüfte statt archiviertem Rumänischem Kreuzheben');
	assert.deepEqual(validateRoutine(toForm(a), without), {});
	const noStd = starterAB(exercises, templates.filter((t) => t.key !== 'gk'));
	assert.equal(noStd.length, 2);
	assert.ok(noStd.every((r) => !r.blocks.some((x) => x.type === 'check')), 'ohne Kraft-Routine mit Checkliste und ohne Schulter-Einschränkung keine Vorbereitung');
	const none = starterAB(exercises.filter((e) => e.kind !== 'kraft' || ['ar', 'pa', 'fp'].includes(e.key)), templates);
	assert.ok(none.every((r) => !r.blocks.some((x) => x.type === 'sets')), 'ohne Kraftübungen kein leerer Übungsblock');
});

test('createRoutines: beide nacheinander mit fortlaufender Reihenfolge; scheitert die zweite, wird die erste archiviert', async () => {
	const ab = starterAB(exercises, templates);
	const made = await createRoutines(ab, [{ sort: 2 }]);
	assert.deepEqual(made.map((r) => [r.name, r.sort, r.format, r.kind, r.user]), [['Ganzkörper · Beine', 3, 2, 'kraft', 'u1'], ['Ganzkörper · Rücken', 4, 2, 'kraft', 'u1']]);
	assert.deepEqual(made[0].blocks.map((b) => b.id), ['warm', 'prep', 'kraft', 'cardio']);

	calls = [];
	db = [];
	const create = pb.collection('templates').create;
	let n = 0;
	const coll = pb.collection;
	pb.collection = (name) => ({ ...coll(name), create: async (d) => {
		if (n++ === 1) throw Object.assign(new Error('Wartung'), { status: 503 });
		return create(d);
	} });
	await assert.rejects(createRoutines(ab), (e) => e.status === 503 && e.partial.length === 0);
	assert.deepEqual(calls.filter((c) => c.op === 'update').map((c) => c.d), [{ archived: true, format: 2 }], 'erste wieder archiviert');
});

test('Zeitschätzung: Satz, Runde, Übergänge und Routine (Werte G/F)', () => {
	assert.deepEqual([REP_SEC, SET_SETUP_SEC, PARTNER_SEC, WARMUP_SEC, BLOCK_CHANGE_SEC, TRANSITION_SEC], [3, 15, 15, 90, 90, 60]);
	// Satz: Einstellen + obere Wdh-Grenze × 3 s; Zeit: Haltedauer
	assert.equal(setSeconds({ reps: '10–12' }), 15 + 36);
	assert.equal(setSeconds({ reps: '8' }), 15 + 24);
	assert.equal(setSeconds({ reps: '30–45' }, 'time'), 15 + 45);
	assert.equal(setSeconds({ reps: '' }), 15);
	// Supersatz 3 Runden, Pause 90: Arbeit + 3 Partnerwechsel + 2 Pausen + Übergang (im Block Pause, am Ende ≥ 90)
	const ab = [{ sets: 3, reps: '10–12' }, { sets: 3, reps: '10–12', rest: 90 }];
	const work = 6 * 51 + 3 * 15 + 2 * 90;
	assert.equal(runSeconds(ab, { last: false }), work + 90);
	assert.equal(runSeconds(ab), work + 90);
	// Einzelübung ohne Pause: im Block 60 s Übergang, am Blockende 90 s; Pause 120 am Ende bleibt 120
	assert.equal(runSeconds([{ sets: 2, reps: '12' }], { last: false }), 2 * 51 + 60);
	assert.equal(runSeconds([{ sets: 2, reps: '12' }]), 2 * 51 + 90);
	assert.equal(runSeconds([{ sets: 2, reps: '12', rest: 120 }]), 2 * 51 + 120 + 120);
	// Erfassungsart aus dem Katalog: Unterarmstütz hält 45 s statt 45 Wdh
	const plk = { exercise: 'plk', sets: 2, reps: '30–45' };
	const tl = trackingLookup(exercises);
	assert.equal(tl(plk), 'time');
	assert.equal(tl({ exercise: 'gibtsnicht' }), 'weight_reps');
	assert.equal(tl({ exercise: 'plk', tracking: 'bodyweight' }), 'bodyweight', 'Erfassungsart im Plan geht vor');
	assert.equal(runSeconds([plk], { tracking: tl }), 2 * 60 + 90);
	assert.ok(runSeconds([plk]) > runSeconds([plk], { tracking: tl }));
	// Routine: Summe der Blöcke ohne den Wechsel nach dem letzten, weggelassene zählen nicht
	const blocks = [
		{ id: 'warm', type: 'cardio', items: [{ seconds: 600 }] },
		{ id: 'kraft', type: 'sets', items: [{ sets: 2, reps: '12' }] }
	];
	assert.equal(routineSeconds(blocks), 690 + (90 + 2 * 51 + 90) - 90);
	assert.equal(routineSeconds(blocks, { warm: true }), 90 + 2 * 51);
	assert.equal(routineSeconds([]), 0);
	// Aufwärmsätze nur bei Gewicht × Wdh
	assert.equal(blockSeconds({ type: 'sets', items: [plk] }, { tracking: tl }), 2 * 60 + 90);
	// estimateMinutes: Cardio = reine Dauer (Feld `minutes` für alte Clients), sonst inkl. Wechsel
	assert.equal(estimateMinutes({ type: 'cardio', items: [{ seconds: 1200 }] }), 20);
});

test('blockMinutesList: Minuten je Block inkl. Wechsel ergeben zusammen genau die Gesamtschätzung', () => {
	const tl = trackingLookup(exercises);
	for (const phase of ['a', 'b']) {
		const r = fromLegacy(gk, phase, exercises);
		const list = blockMinutesList(r.blocks, { tracking: tl });
		assert.equal(list.length, r.blocks.length);
		assert.equal(list.reduce((a, x) => a + x, 0), routineStats(r, exercises).minutes, `Phase ${phase}`);
		// Aufwärmen 10 min + Wechsel 90 s → ca. 12 min; Zone 2 am Ende ohne Wechsel = reine Dauer
		assert.equal(list[0], 12);
		assert.equal(list.at(-1), phase === 'a' ? 30 : 20);
	}
	// Rundung nach größtem Rest: Die gerundeten Einzelwerte ergeben auch bei kleinen Blöcken die Summe
	const tiny = [1, 2, 3].map(() => ({ type: 'cardio', items: [{ seconds: 50 }] }));
	const sum = blockMinutesList(tiny).reduce((a, x) => a + x, 0);
	assert.equal(sum, Math.round(routineSeconds(tiny) / 60));
	assert.deepEqual(blockMinutesList([]), []);
});

test('routineParts: Ausdauer = alle Cardio-Blöcke, Kraft = Rest der Schätzung, nur mit Übungsblock', () => {
	const tl = trackingLookup(exercises);
	for (const phase of ['a', 'b']) {
		const r = fromLegacy(gk, phase, exercises);
		const p = routineParts(r, exercises);
		assert.equal(p.ausdauer, cardioMinutes(r));
		assert.ok(p.ausdauer > 0 && p.kraft > 0);
		assert.ok(Math.abs(p.kraft + p.ausdauer - p.total) < 1e-9);
		assert.equal(Math.round(p.total), Math.round(routineSeconds(r.blocks, {}, { tracking: tl }) / 60));
	}
	const cardioOnly = [{ type: 'cardio', items: [{ seconds: 2700 }] }, { type: 'stretch', items: [{ sets: 1, hold: 30, side: true }] }];
	assert.equal(routineParts(cardioOnly).kraft, 0, 'ohne Übungsblock keine Kraft-Minuten, auch wenn Dehnen Zeit kostet');
	assert.equal(routineParts(cardioOnly).ausdauer, 45);
	assert.deepEqual(routineParts([]), { total: 0, ausdauer: 0, kraft: 0 });
});

test('approxMin und blockMinutesList mit step 5: Schätzungen in 5-Minuten-Schritten (Lukas 20. 12. 2026)', () => {
	assert.deepEqual([0, 1, 2, 3, 7, 62, 64, 71, 72.5, 73].map(approxMin), [0, 5, 5, 5, 5, 60, 65, 70, 75, 75]);
	assert.equal(approxMin(undefined), 0);
	assert.deepEqual([0, 41, 45, 46, 58].map(approxMinUp), [0, 45, 45, 50, 60]);
	// Prüfung 23. 12. 2026 (E-004): reicht die Kürzung nicht, nie auf oder unter der Wunschzeit, sonst gerundet wie „geplant ca. …“
	assert.deepEqual([cutMin(42, 40), cutMin(42, 30), cutMin(47, 30), cutMin(47, 45), cutMin(42, 45), cutMin(58, 60), cutMin(42, undefined)], [45, 40, 45, 50, 40, 60, 40]);
	const tl = trackingLookup(exercises);
	for (const phase of ['a', 'b']) {
		const r = fromLegacy(gk, phase, exercises);
		const list = blockMinutesList(r.blocks, { tracking: tl }, { step: 5 });
		assert.ok(list.every((x) => x % 5 === 0), `Phase ${phase}: ${list}`);
		assert.equal(list.reduce((a, x) => a + x, 0), approxMin(routineStats(r, exercises).minutes), `Phase ${phase}`);
	}
});

test('minutesSpan: gleiche Werte, Spanne und leere Liste (SEITEN-20)', () => {
	assert.equal(minutesSpan([60, 60]), 'je ca.\u00a060\u00a0min');
	assert.equal(minutesSpan([45, 60, 50]), 'ca.\u00a045–60\u00a0min');
	assert.equal(minutesSpan([]), '');
	assert.equal(minutesSpan([0]), '');
});
