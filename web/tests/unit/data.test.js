import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTemplate, resolveRoutine, fromLegacy, routines, resolveValue, defaultReps } from '../../src/lib/data.js';
import { loadSeed } from '../helpers/seed.js';

const { exercises, templates } = loadSeed();
const gk = templates.find((t) => t.key === 'gk');
const mi = templates.find((t) => t.key === 'mi');

test('Startdaten: 12 Plan-Übungen + 14 Alternativen + Unterarmstütz und 4 Dehnungen, 2 Vorlagen', () => {
	assert.equal(exercises.length, 31);
	assert.deepEqual(templates.map((t) => t.key), ['gk', 'mi']);
});

test('Katalog: jede Übung hat Muskelgruppen, Erfassungsart passend zur Übung', () => {
	const MUSCLES = ['brust', 'ruecken_lat', 'ruecken_oben', 'ruecken_unten', 'schultern', 'rotatoren', 'bizeps', 'trizeps', 'bauch', 'gesaess', 'hueftbeuger', 'quadrizeps', 'beinbeuger', 'waden', 'ganzkoerper'];
	const TRACKING = ['weight_reps', 'assisted', 'bodyweight', 'time'];
	for (const e of exercises) {
		assert.ok(Array.isArray(e.muscles) && e.muscles.length, `${e.key} ohne Muskelgruppen`);
		assert.ok(e.muscles.every((m) => MUSCLES.includes(m)), e.key);
		if (e.kind === 'cardio') assert.equal(e.tracking, '', e.key);
		else assert.ok(TRACKING.includes(e.tracking), e.key);
	}
	const by = Object.fromEntries(exercises.map((e) => [e.key, e]));
	assert.equal(by.kz.tracking, 'assisted');
	assert.equal(by.lse.tracking, 'bodyweight');
	assert.equal(by.bd.tracking, 'bodyweight');
	for (const k of ['plk', 'dh_hb', 'dh_bb', 'dh_wa', 'dh_ge']) {
		assert.equal(by[k].tracking, 'time', k);
		assert.deepEqual(by[k].alternatives, [], k);
	}
	assert.equal(by.plk.kind, 'kraft');
	assert.ok(['dh_hb', 'dh_bb', 'dh_wa', 'dh_ge'].every((k) => by[k].kind === 'dehnen'));
	assert.equal(exercises.filter((e) => e.tracking === 'weight_reps').length, 21);
});

for (const [phase, sets, cardioSec] of [['a', 2, 1680], ['b', 3, 1200]]) {
	test(`Krafttag Phase ${phase}: 64 min, ${sets} Sätze, Ausdauer ${cardioSec / 60} min`, () => {
		const r = resolveTemplate(gk, phase, exercises);
		assert.equal(r.totalMin, 64);
		const kraft = r.blocks.find((b) => b.id === 'kraft');
		assert.equal(kraft.items.length, 7);
		assert.ok(kraft.items.every((i) => i.type === 'sets' && i.sets === sets));
		const cardio = r.blocks.find((b) => b.id === 'cardio').items[0];
		assert.equal(cardio.type, 'timer');
		assert.equal(cardio.seconds, cardioSec);
	});
}

test('Mittwoch: 59 min, Schulter-Vorbereitung als Abhak-Items', () => {
	const r = resolveTemplate(mi, '', exercises);
	assert.equal(r.totalMin, 59);
	assert.ok(r.blocks.find((b) => b.id === 'prep').items.every((i) => i.type === 'check'));
});

test('Item-IDs sind pro Vorlage eindeutig', () => {
	const ids = resolveTemplate(gk, 'a', exercises).blocks.flatMap((b) => b.items.map((i) => i.id));
	assert.equal(new Set(ids).size, ids.length);
});

test('Supersatz-Pausen nur nach der zweiten Übung', () => {
	const kraft = resolveTemplate(gk, 'a', exercises).blocks.find((b) => b.id === 'kraft').items;
	assert.deepEqual(kraft.map((i) => [i.group, i.rest]), [['A', 0], ['A', 75], ['B', 0], ['B', 75], ['C', 0], ['C', 60], ['D', 60]]);
});

test('Phasen-Ausdrücke und Wdh-Standard', () => {
	assert.equal(resolveValue('phase.cardio_min*60', { cardio_min: 28 }), 1680);
	assert.equal(resolveValue('phase.sets', { sets: 3 }), 3);
	assert.equal(resolveValue('phase.unbekannt', { sets: 3 }), null);
	assert.equal(resolveValue(45, null), 45);
	assert.equal(defaultReps('12–15'), 15);
	assert.equal(defaultReps('12'), 12);
});

test('Hilfetexte: jede Übung hat Gerät, Ausführung und Schulter-Hinweis', () => {
	for (const e of exercises) {
		assert.ok(e.help, `${e.key} ohne Hilfe`);
		assert.ok(e.help.geraet && e.help.schulter, e.key);
		assert.ok(e.help.ausfuehrung.length >= 3, e.key);
		assert.ok(Array.isArray(e.help.alternativen) && Array.isArray(e.help.fehler), e.key);
	}
	assert.match(exercises.find((e) => e.key === 'hy').help.geraet, /Hyperextension-Bank/);
});

test('Steigerungsvorschlag nur, wenn alle Sätze die obere Grenze erreicht haben', async () => {
	const { progressionHint } = await import('../../src/lib/data.js');
	assert.deepEqual(progressionHint([{ kg: 60, reps: 15 }, { kg: 60, reps: 15 }], '12–15'), { from: 60, kg: 62.5, reps: 12, top: 15, assisted: false });
	assert.equal(progressionHint([{ kg: 60, reps: 15 }, { kg: 60, reps: 14 }], '12–15'), null);
	assert.deepEqual(progressionHint([{ kg: 20, reps: 12 }], '12'), { from: 20, kg: 22.5, reps: 12, top: 12, assisted: false });
	assert.deepEqual(progressionHint([{ kg: 57.5, reps: 16 }, { kg: 60, reps: 15 }], '12-15'), { from: 60, kg: 62.5, reps: 12, top: 15, assisted: false });
	assert.equal(progressionHint([{ kg: 0, reps: 15 }], '12–15'), null); // ohne Gewicht kein Vorschlag
	assert.equal(progressionHint([], '12–15'), null);
	assert.equal(progressionHint(undefined, '12–15'), null);
	assert.equal(progressionHint([{ kg: 60, reps: 15 }], ''), null);
});

test('Steigerung bei unterstützter Übung: weniger Gegengewicht', async () => {
	const { progressionHint } = await import('../../src/lib/data.js');
	assert.deepEqual(progressionHint([{ kg: 30, reps: 15 }, { kg: 27.5, reps: 15 }], '12–15', { assisted: true }), { from: 27.5, kg: 25, reps: 12, top: 15, assisted: true });
	assert.equal(progressionHint([{ kg: 2.5, reps: 15 }], '12–15', { assisted: true }), null); // ohne Unterstützung: kein Vorschlag mehr
});

test('Alternativen: jede Kraftübung des Plans hat zwei, alle existieren, sind Kraft und haben Hilfe', () => {
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	for (const key of ['bp', 'lz', 'br', 'ru', 'bi', 'tr', 'hy']) {
		const alts = byKey[key].alternatives;
		assert.equal(alts.length, 2, key);
		for (const a of alts) {
			assert.equal(byKey[a]?.kind, 'kraft', `${key} → ${a}`);
			assert.ok(byKey[a].help.ausfuehrung.length >= 3 && byKey[a].help.schulter, a);
		}
		assert.deepEqual(byKey[key].help.alternativen, [], `${key}: Text-Alternativen ersetzt`);
	}
	assert.equal(byKey.kz.help.assisted, true);
	// Schulter-Regeln: keine Dips, kein Überkopf, kein Nacken in Namen oder Ausführung – für alle Übungen
	for (const e of exercises) {
		const text = `${e.name} ${(e.help?.ausfuehrung || []).join(' ')}`.toLowerCase();
		assert.ok(!/\bdips?\b|überkopf|nacken|butterfly/.test(text.replace('nicht die dip-maschine', '')), e.key);
	}
});

test('fromLegacy: Format 1 → Routine mit Typen, Cardio-Vorgaben, Alt-IDs und „weglassbar“ am Ausdauertag', () => {
	const r = fromLegacy(gk, 'b', exercises);
	assert.equal(r.format, 2);
	assert.deepEqual(r.blocks.map((b) => [b.id, b.type, b.minutes, b.optional]), [['warm', 'cardio', 10, false], ['prep', 'check', 4, false], ['kraft', 'sets', 30, false], ['cardio', 'cardio', 20, false]]);
	assert.deepEqual(r.blocks[0].cardio, { role: 'warm', zone2: false, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 });
	assert.deepEqual(r.blocks[3].items, [{ id: 'cardio-z2-0', exercise: 'z2', seconds: 1200 }]);
	assert.deepEqual(r.blocks[2].items[1], { id: 'kraft-lz-1', exercise: 'lz', group: 'A', sets: 3, reps: '12–15', rest: 75 });
	assert.deepEqual(fromLegacy(mi, '', exercises).blocks.map((b) => b.optional), [true, true, false]);
	assert.equal(fromLegacy(r, 'a', exercises), r, 'Format 2 bleibt unverändert');
	const cached = { ...r, format: undefined };
	assert.equal(fromLegacy(cached, 'a', exercises), cached, 'Cache ohne format: Blöcke mit type sind schon Format 2');
	assert.equal(gk.format, undefined, 'Vorlage selbst unverändert');
});

test('resolveRoutine: Format 2 mit gespeicherten IDs, Typen je Block, Erfassung, Halten und Vorgaben', () => {
	const routine = {
		id: 't1', key: 'rabc.u.u1', name: 'Kraft B', kind: 'kraft', format: 2, blocks: [
			{ id: 'cardio', type: 'cardio', name: 'Zone 2', hint: '', optional: false, minutes: 20, cardio: { role: 'main', zone2: true, activity: 'laufband_gehen', speed_kmh: 5.5, incline_pct: 8, watts: 0 }, items: [{ id: 'i1', exercise: 'z2', seconds: 1200 }] },
			{ id: 'kraft', type: 'sets', name: 'Kraft', optional: false, minutes: 9, items: [{ id: 'i2', exercise: 'kz', group: 'A', sets: 3, reps: '8–10' }, { id: 'i3', exercise: 'plk', group: 'A', sets: 3, reps: '30–45', rest: 60 }, { exercise: 'lse', sets: 2, reps: '10' }] },
			{ id: 'b7x2m', type: 'stretch', name: 'Dehnen', optional: true, minutes: 5, items: [{ id: 'i4', exercise: 'dh_hb', sets: 1, hold: 30, side: true }] },
			{ id: 'prep', type: 'check', name: 'Mobilität', optional: false, minutes: 1, items: [{ id: 'i5', exercise: 'ar', sets: 1, reps: '15' }] }
		]
	};
	const r = resolveRoutine(routine, exercises);
	assert.equal(r.phase, null);
	assert.equal(r.totalMin, 35);
	assert.deepEqual(r.blocks.map((b) => [b.id, b.type, b.optional]), [['cardio', 'cardio', false], ['kraft', 'sets', false], ['b7x2m', 'stretch', true], ['prep', 'check', false]]);
	const items = r.blocks.flatMap((b) => b.items);
	assert.deepEqual(items.map((it) => [it.id, it.type, it.tracking, it.group, it.rest]), [
		['i1', 'timer', '', '', 0], ['i2', 'sets', 'assisted', 'A', 0], ['i3', 'sets', 'time', 'A', 60], ['kraft-lse-2', 'sets', 'bodyweight', '', 0], ['i4', 'check', 'time', '', 0], ['i5', 'check', 'weight_reps', '', 0]
	]);
	assert.deepEqual(items[0].cardio, routine.blocks[0].cardio);
	assert.equal(items[0].seconds, 1200);
	assert.deepEqual([items[4].hold, items[4].side, items[4].optional, items[4].seconds], [30, true, true, 0]);
	assert.equal(items[2].name, 'Unterarmstütz (Plank)');
});

test('resolveTemplate (alte Signatur) liefert dasselbe wie resolveRoutine', () => {
	assert.deepEqual(resolveTemplate(gk, 'b', exercises), resolveRoutine(gk, exercises, 'b'));
	assert.equal(resolveTemplate(gk, 'b', exercises).phase.key, 'b');
});

test('routines: eigene Routinen im Format 2 nach Reihenfolge, ohne archivierte; sonst die Standardvorlagen', () => {
	const own = (id, sort, extra = {}) => ({ id, key: `${id}.u.u1`, user: 'u1', sort, format: 2, ...extra });
	assert.deepEqual(routines(templates).map((t) => t.key), ['gk', 'mi']);
	const list = [...templates, own('r2', 2), own('r1', 1), own('r3', 3, { archived: true }), own('r4', 0, { format: 0 })];
	assert.deepEqual(routines(list).map((t) => t.id), ['r1', 'r2']);
	assert.deepEqual(routines([...templates, own('r3', 3, { archived: true })]).map((t) => t.key), ['gk', 'mi']);
});

test('Steigerung je Erfassungsart: Eigengewicht mehr Wdh, Zeit länger halten, Gegengewicht weniger', async () => {
	const { progressionHint } = await import('../../src/lib/data.js');
	assert.deepEqual(progressionHint([{ kg: 0, reps: 15 }, { kg: 0, reps: 16 }], '12–15', { tracking: 'bodyweight' }), { type: 'reps', top: 15, reps: 17 });
	assert.equal(progressionHint([{ kg: 0, reps: 15 }, { kg: 0, reps: 13 }], '12–15', { tracking: 'bodyweight' }), null);
	assert.deepEqual(progressionHint([{ kg: 0, reps: 0, seconds: 45 }, { kg: 0, reps: 0, seconds: 50 }], '30–45', { tracking: 'time' }), { type: 'time', top: 45, seconds: 55 });
	assert.equal(progressionHint([{ kg: 0, reps: 0, seconds: 45 }, { kg: 0, reps: 0, seconds: 40 }], '30–45', { tracking: 'time' }), null);
	assert.deepEqual(progressionHint([{ kg: 30, reps: 15 }], '12–15', { tracking: 'assisted' }), { from: 30, kg: 27.5, reps: 12, top: 15, assisted: true });
});

test('Plan-Kopie der Einheit: aus der Routine bzw. aus Vorlage und Phase eines älteren App-Stands', async () => {
	const { sessionPlan, legacySessionPlan } = await import('../../src/lib/data.js');
	const p = sessionPlan(gk, exercises, 'b');
	assert.deepEqual([p.tplId, p.tplKey, p.name, p.kind], [gk.id, 'gk', 'Ganzkörper · Krafttag', 'kraft']);
	assert.deepEqual(p.blocks.map((b) => b.id), ['warm', 'prep', 'kraft', 'cardio']);
	assert.equal(p.blocks.find((b) => b.id === 'kraft').items[0].sets, 3);
	assert.equal(sessionPlan(mi, exercises).kind, 'ausdauer');
	// alte laufende Einheit: Phase aus dem Zustand, Item-IDs wie damals
	const old = legacySessionPlan({ tplKey: 'gk', phaseKey: 'a' }, { templates, exercises });
	assert.equal(old.blocks.find((b) => b.id === 'kraft').items[0].sets, 2);
	assert.equal(old.blocks.find((b) => b.id === 'kraft').items[0].id, 'kraft-bp-0');
	assert.equal(legacySessionPlan({ tplKey: 'weg' }, { templates, exercises }), null);
});
