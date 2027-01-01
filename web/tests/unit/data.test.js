import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTemplate, resolveRoutine, fromLegacy, routines, resolveValue, defaultReps, cachedCatalog } from '../../src/lib/data.js';
import { loadSeed } from '../helpers/seed.js';

const { exercises, templates } = loadSeed();
const gk = templates.find((t) => t.key === 'gk');
const mi = templates.find((t) => t.key === 'mi');

test('Startdaten: 12 Plan-Übungen + 14 Alternativen + Unterarmstütz, 4 Dehnungen + 7 aus dem Trainer-Paket + 94 aus Katalog 3, 2 Vorlagen', () => {
	assert.equal(exercises.length, 132);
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
	assert.equal(exercises.filter((e) => e.tracking === 'weight_reps').length, 85);
	assert.equal(by.db.tracking, 'bodyweight');
});

for (const [phase, sets, cardioSec] of [['a', 2, 1800], ['b', 3, 1200]]) {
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

test('Steigerungsvorschlag nur, wenn alle Sätze eine Wdh über der oberen Grenze geschafft haben', async () => {
	const { progressionHint } = await import('../../src/lib/data.js');
	const up = (from, kg, pct, top = 15, reps = 12) => ({ from, kg, pct, big: false, reps, top, threshold: top + 1, assisted: false });
	assert.deepEqual(progressionHint([{ kg: 60, reps: 16 }, { kg: 60, reps: 16 }], '12–15'), up(60, 62.5, 4));
	assert.equal(progressionHint([{ kg: 60, reps: 15 }, { kg: 60, reps: 15 }], '12–15'), null, 'obere Grenze allein reicht nicht mehr');
	assert.equal(progressionHint([{ kg: 60, reps: 16 }, { kg: 60, reps: 15 }], '12–15'), null);
	assert.equal(progressionHint([{ kg: 20, reps: 12 }, { kg: 20, reps: 12 }], '12'), null);
	assert.deepEqual(progressionHint([{ kg: 20, reps: 13 }, { kg: 20, reps: 13 }], '12'), { type: 'reps', kg: 20, top: 12, reps: 14, threshold: 13, why: 'step', step: 2.5, pct: 13 }, 'Einzelwert: +2,5 auf 20 kg wären 12,5 % → erst Wdh');
	assert.deepEqual(progressionHint([{ kg: 40, reps: 13 }], '12'), up(40, 42.5, 6, 12, 12));
	assert.deepEqual(progressionHint([{ kg: 57.5, reps: 17 }, { kg: 60, reps: 16 }], '12-15'), up(60, 62.5, 4));
	assert.deepEqual(progressionHint([{ kg: 0, reps: 15 }, { kg: 0, reps: 15 }], '12–15'), { type: 'reps', top: 15, reps: 17 }, '0 kg wie Eigengewicht');
	assert.equal(progressionHint([{ kg: 0, reps: 16 }, { kg: 20, reps: 16 }], '12–15'), null, 'gemischt 0 und > 0');
	assert.equal(progressionHint([], '12–15'), null);
	assert.equal(progressionHint(undefined, '12–15'), null);
	assert.equal(progressionHint([{ kg: 60, reps: 15 }], ''), null);
});

test('Steigerung bei unterstützter Übung: weniger Gegengewicht', async () => {
	const { progressionHint } = await import('../../src/lib/data.js');
	const less = (from, kg) => ({ from, kg, pct: null, big: false, reps: 12, top: 15, threshold: 16, assisted: true });
	assert.deepEqual(progressionHint([{ kg: 30, reps: 16 }, { kg: 27.5, reps: 16 }], '12–15', { assisted: true }), less(27.5, 25));
	assert.equal(progressionHint([{ kg: 30, reps: 15 }, { kg: 27.5, reps: 15 }], '12–15', { assisted: true }), null);
	// letzter Schritt: ohne Unterstützung (0 kg), auch wenn der Schritt größer ist als das Gegengewicht
	assert.deepEqual(progressionHint([{ kg: 2.5, reps: 16 }], '12–15', { assisted: true }), { ...less(2.5, 0), free: true });
	assert.deepEqual(progressionHint([{ kg: 2.5, reps: 16 }], '12–15', { assisted: true, step: 5 }), { ...less(2.5, 0), free: true });
	assert.equal(progressionHint([{ kg: 0, reps: 16 }], '12–15', { tracking: 'assisted' }), null, 'schon ohne Unterstützung: kein Vorschlag');
	assert.deepEqual(progressionHint([{ kg: 30, reps: 16 }], '12–15', { assisted: true, step: 5 }), less(30, 25), 'Schritt 5 → −5');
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
	// Schulter-Regeln: keine Dips, kein Überkopf, kein Nacken in Namen oder Ausführung – für die 38 bisherigen
	const OLD = exercises.slice(0, 38);
	assert.ok(OLD.every((e) => !/^(lh|sz|kh|kb|ma|eg|kt|ba)_/.test(e.key)));
	for (const e of OLD) {
		const text = `${e.name} ${(e.help?.ausfuehrung || []).join(' ')}`.toLowerCase();
		assert.ok(!/\bdips?\b|überkopf|nacken|butterfly/.test(text.replace('nicht die dip-maschine', '')), e.key);
	}
	// Katalog 3 darf solche Übungen enthalten, aber dann immer mit Tag und neutralem Satz in der Hilfe.
	for (const e of exercises.slice(38)) {
		if (!/\bdips?\b|überkopf|ueberkopf|nacken|butterfly/.test(e.name.toLowerCase())) continue;
		assert.ok(e.stress.some((t) => ['dips', 'deep_chest_stretch', 'overhead', 'behind_neck'].includes(t)), e.key);
		assert.match(e.help.schulter, /^Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären\./, e.key);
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
	assert.deepEqual(progressionHint([{ kg: 30, reps: 16 }], '12–15', { tracking: 'assisted' }), { from: 30, kg: 27.5, pct: null, big: false, reps: 12, top: 15, threshold: 16, assisted: true });
	assert.equal(progressionHint([{ kg: 30, reps: 15 }], '12–15', { tracking: 'assisted' }), null);
});

test('Plan-Kopie der Einheit: aus der Routine bzw. aus Vorlage und Phase eines älteren App-Stands', async () => {
	const { sessionPlan, legacySessionPlan } = await import('../../src/lib/data.js');
	const p = sessionPlan(gk, exercises, 'b');
	assert.deepEqual([p.tplId, p.tplKey, p.name, p.kind], [gk.id, 'gk', 'Ganzkörper · Kraft', 'kraft']);
	assert.deepEqual(p.blocks.map((b) => b.id), ['warm', 'prep', 'kraft', 'cardio']);
	assert.equal(p.blocks.find((b) => b.id === 'kraft').items[0].sets, 3);
	assert.equal(sessionPlan(mi, exercises).kind, 'ausdauer');
	// alte laufende Einheit: Phase aus dem Zustand, Item-IDs wie damals
	const old = legacySessionPlan({ tplKey: 'gk', phaseKey: 'a' }, { templates, exercises });
	assert.equal(old.blocks.find((b) => b.id === 'kraft').items[0].sets, 2);
	assert.equal(old.blocks.find((b) => b.id === 'kraft').items[0].id, 'kraft-bp-0');
	assert.equal(legacySessionPlan({ tplKey: 'weg' }, { templates, exercises }), null);
});

// ---------- Paket 2: Rückstufung, Aufwärmsätze, Vorwerte nur aus Arbeits- und Drop-Sätzen ----------

const { regressionHint, loadHint, progressionHint: progHint, warmupSets, dropLoad, loadLastValues, rememberLastValues, cachedLastValues, rebuildLastValues } = await import('../../src/lib/data.js');
const { snapDown } = await import('../../src/lib/plates.js');
const { pb } = await import('../../src/lib/pb.js');
const reps = (kg, ...r) => r.map((n) => ({ kg, reps: n }));

test('Rückstufung: zweimal in Folge meist unter der Untergrenze → −2,5 kg vom schwersten der neuesten', () => {
	const sessions = [[...reps(60, 9, 10), { kg: 62.5, reps: 12 }], reps(60, 9, 10, 12)];
	assert.deepEqual(regressionHint(sessions, '12–15'), { type: 'down', from: 62.5, kg: 60, reps: 12, bottom: 12, assisted: false });
	assert.equal(regressionHint([reps(60, 12, 11, 12), reps(60, 9, 10, 12)], '12–15'), null); // nur 1/3 darunter
	assert.equal(regressionHint([reps(60, 9, 10)], '12–15'), null); // nur eine Einheit
	assert.equal(regressionHint([reps(60, 9, 10), reps(60, 9)], '15').bottom, 15); // ohne Spanne: Untergrenze = Wert
	assert.equal(regressionHint([reps(60, 9, 10), reps(60, 9)], ''), null);
});

test('Rückstufung: Gegengewicht +2,5 vom geringsten; Eigengewicht und Zeit ohne Hinweis; nie ≤ 0 kg', () => {
	assert.deepEqual(regressionHint([[...reps(30, 5, 6), { kg: 32.5, reps: 6 }], reps(30, 4, 5)], '8–10', { tracking: 'assisted' }), { type: 'down', from: 30, kg: 32.5, reps: 8, bottom: 8, assisted: true });
	assert.equal(regressionHint([reps(0, 5, 6), reps(0, 4, 5)], '12–15', { tracking: 'bodyweight' }), null);
	assert.equal(regressionHint([[{ kg: 0, seconds: 20 }], [{ kg: 0, seconds: 20 }]], '30–45', { tracking: 'time' }), null);
	assert.equal(regressionHint([reps(2.5, 5, 6), reps(2.5, 4, 5)], '12–15'), null);
	assert.equal(regressionHint([reps(0, 5, 6), reps(0, 4, 5)], '12–15'), null); // ohne Gewicht nichts zu übernehmen
});

test('Rückstufung: Aufwärm- und Drop-Sätze zählen nicht', () => {
	const warm = { kg: 30, reps: 10, type: 'warmup' };
	const drop = { kg: 45, reps: 6, type: 'drop' };
	assert.equal(regressionHint([[warm, ...reps(60, 12, 12, 11)], [warm, ...reps(60, 12, 13)]], '12–15'), null);
	assert.equal(regressionHint([[...reps(60, 12, 12), drop, drop, drop], reps(60, 12, 12)], '12–15'), null);
	assert.equal(regressionHint([[warm], [warm]], '12–15'), null);
});

test('loadHint: Steigerung geht vor, sonst Rückstufung', () => {
	const down = [reps(60, 9, 10), reps(60, 9, 10)];
	assert.equal(loadHint(reps(60, 16, 16), down, '12–15').kg, 62.5);
	assert.equal(loadHint(reps(60, 9, 10), down, '12–15', { step: 5 }).kg, 55, 'Rückstufung mit dem Schritt der Übung');
	assert.equal(loadHint(reps(60, 9, 10), down, '12–15').type, 'down');
	assert.equal(loadHint(reps(60, 12, 13), [reps(60, 12, 13)], '12–15'), null);
});

test('Steigerungsvorschlag ignoriert Aufwärm- und Drop-Sätze', () => {
	assert.equal(progHint([...reps(60, 16, 16), { kg: 45, reps: 8, type: 'drop' }, { kg: 30, reps: 10, type: 'warmup' }], '12–15').kg, 62.5);
	assert.equal(progHint([{ kg: 45, reps: 8, type: 'drop' }], '12–15'), null);
});

test('Eigenschaft: Steigerung und Rückstufung treffen für dieselbe Einheit nie beide zu', () => {
	let seed = 7;
	const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
	for (let k = 0; k < 2000; k++) {
		const list = () => Array.from({ length: 1 + rnd(4) }, () => ({ kg: 2.5 * (1 + rnd(40)), reps: 6 + rnd(12), ...(rnd(5) === 0 ? { type: rnd(2) ? 'drop' : 'warmup' } : {}) }));
		const x = list();
		const y = list();
		for (const tracking of ['', 'assisted']) assert.ok(!(progHint(x, '10–14', { tracking }) && regressionHint([x, y], '10–14', { tracking })), JSON.stringify({ x, y, tracking }));
	}
});

test('Aufwärmsätze: ab 40 kg 50 % × 10 und 75 % × 5, ab 20 kg nur 50 %, auf 2,5 kg gerundet', () => {
	assert.deepEqual(warmupSets(60), [{ kg: 30, reps: 10 }, { kg: 45, reps: 5 }]);
	assert.deepEqual(warmupSets(30), [{ kg: 15, reps: 10 }]);
	assert.deepEqual(warmupSets(15), []);
	assert.deepEqual(warmupSets(42), [{ kg: 20, reps: 10 }, { kg: 32.5, reps: 5 }]);
	assert.deepEqual(warmupSets(''), []);
});

test('Aufwärmsätze mit Scheiben: nächstes erreichbares Gewicht darunter, mindestens das Leergewicht', () => {
	const bar = { base: 20, sides: 2 };
	const snap = (kg) => snapDown(kg, bar);
	assert.deepEqual(warmupSets(30, snap), [{ kg: 20, reps: 10 }]);
	assert.deepEqual(warmupSets(20, snap), []);
	assert.deepEqual(warmupSets(62.5, (kg) => snapDown(kg, bar, [20, 10, 5])), [{ kg: 30, reps: 10 }, { kg: 40, reps: 5 }]);
});

test('Drop-Satz-Vorbelegung: −20 % in ganzen Schritten der Übung, relativ zum Arbeitsgewicht', () => {
	assert.equal(dropLoad(60), 47.5); // Vorgabe 2,5 kg, wie bisher
	assert.equal(dropLoad(60, { step: 2.5 }), 47.5);
	assert.equal(dropLoad(50, { step: 5 }), 40);
	assert.equal(dropLoad(49, { step: 7 }), 42); // Steckgewicht: bisher 40, am Stapel nicht einstellbar
	assert.equal(dropLoad(70, { step: 7 }), 56);
	assert.equal(dropLoad(20, { step: 1.25 }), 16.25); // bisher 15
	assert.equal(dropLoad(10, { step: 2.5 }), 7.5); // mindestens ein Schritt
	assert.equal(dropLoad(5, { step: 7 }), 0); // nicht unter 0
	assert.equal(dropLoad(0, { step: 2.5 }), 0);
	assert.equal(dropLoad('', { step: 2.5 }), 0);
	assert.equal(dropLoad(60, { step: 0 }), 47.5); // ungültiger Schritt → 2,5
});

test('Drop-Satz-Vorbelegung mit Gegengewicht: +20 % in ganzen Schritten, bei 0 kg ein Schritt', () => {
	assert.equal(dropLoad(28, { assisted: true, step: 7 }), 35);
	assert.equal(dropLoad(40, { assisted: true, step: 2.5 }), 47.5);
	assert.equal(dropLoad(30, { assisted: true }), 35); // +6 kg → 2 Schritte à 2,5 (wie bisher)
	assert.equal(dropLoad(0, { assisted: true, step: 2.5 }), 2.5);
	assert.equal(dropLoad(0, { assisted: true, step: 7 }), 7);
});

test('Drop-Satz-Vorbelegung mit Scheiben: nächstes erreichbares Gewicht darunter, mindestens Leergewicht, nie über dem Arbeitsgewicht', () => {
	const bar = { base: 20, sides: 2 };
	const snap = (kg) => snapDown(kg, bar);
	assert.equal(dropLoad(62.5, { snap, step: 2.5 }), 50);
	assert.equal(dropLoad(60, { snap, step: 2.5 }), 47.5);
	assert.equal(dropLoad(62.5, { snap: (kg) => snapDown(kg, bar, [20, 10]), step: 20 }), 40); // nur 10er und 20er: 50 nicht erreichbar → 40
	assert.equal(dropLoad(22.5, { snap, step: 2.5 }), 20); // unter dem Leergewicht → Leergewicht
	assert.equal(dropLoad(15, { snap, step: 2.5 }), 15); // Arbeitsgewicht schon unter der Stange: nicht darüber
});

test('Vorwerte vom Server: Aufwärmsätze zählen nicht, eine Einheit nur mit Aufwärmen ist nicht „letztes Mal“', async () => {
	localStorage.clear();
	const ex = (key) => ({ key });
	const items = [
		{ session: 's2', set_no: 1, kg: 20, reps: 10, type: 'warmup', expand: { exercise: ex('bp') } },
		{ session: 's2', set_no: 1, kg: 35, reps: 12, rpe: 8, expand: { exercise: ex('lz') } },
		{ session: 's1', set_no: 2, kg: 60, reps: 12, failure: true, rpe: 10, expand: { exercise: ex('bp') } },
		{ session: 's1', set_no: 3, kg: 45, reps: 8, type: 'drop', expand: { exercise: ex('bp') } },
		{ session: 's1', set_no: 1, kg: 30, reps: 10, type: 'warmup', expand: { exercise: ex('bp') } }
	];
	const orig = pb.collection;
	pb.collection = () => ({ getList: async () => ({ items }) });
	try {
		const last = await loadLastValues();
		assert.deepEqual(last.bp, [
			{ set_no: 2, kg: 60, reps: 12, seconds: 0, type: '', rpe: 10, failure: true },
			{ set_no: 3, kg: 45, reps: 8, seconds: 0, type: 'drop', rpe: 0, failure: false }
		]);
		assert.deepEqual(last.lz, [{ set_no: 1, kg: 35, reps: 12, seconds: 0, type: '', rpe: 8, failure: false }]);
		assert.deepEqual(cachedLastValues(), last);
	} finally {
		pb.collection = orig;
	}
});

test('Nach dem Speichern als Vorwerte: ohne Aufwärmsätze, mit Satzart und Reserve', () => {
	localStorage.clear();
	rememberLastValues([
		{ key: 'bp', set_no: 1, kg: 30, reps: 10, type: 'warmup' },
		{ key: 'bp', set_no: 2, kg: 60, reps: 12, rpe: 8 },
		{ key: 'bp', set_no: 3, kg: 45, reps: 8, type: 'drop' },
		{ key: 'hy', set_no: 1, kg: 20, reps: 10, type: 'warmup' }
	]);
	const last = cachedLastValues();
	assert.deepEqual(last.bp.map((x) => [x.set_no, x.type, x.rpe]), [[2, '', 8], [3, 'drop', 0]]);
	assert.equal(last.hy, undefined);
});

// ---------- Steigerung in Prozent (ACSM 2009: +2–10 %) ----------

test('Steigerung prozentual: kleinstes erreichbares Gewicht mit mindestens +2 % und höchstens +10 %', () => {
	const all = (kg, n, k = 3) => Array.from({ length: k }, () => ({ kg, reps: n }));
	assert.deepEqual(progHint(all(150, 16), '12–15'), { from: 150, kg: 155, pct: 3, big: false, reps: 12, top: 15, threshold: 16, assisted: false }, '152,5 wäre unter 2 %');
	assert.deepEqual(progHint(all(25, 16), '12–15'), { from: 25, kg: 27.5, pct: 10, big: false, reps: 12, top: 15, threshold: 16, assisted: false }, '10 % genau ist erlaubt');
	assert.deepEqual(progHint(all(15, 16), '12–15'), { type: 'reps', kg: 15, top: 15, reps: 17, threshold: 16, why: 'step', step: 2.5, pct: 17 }, 'Schritt zu grob: erst Wdh');
	assert.deepEqual(progHint(all(15, 17), '12–15'), { from: 15, kg: 17.5, pct: 17, big: true, reps: 12, top: 15, threshold: 16, assisted: false }, 'Ziel erreicht: kleinster Schritt, gekennzeichnet');
	assert.deepEqual(progHint(all(15, 16), '12–15', { step: 1.25 }), { from: 15, kg: 16.25, pct: 8, big: false, reps: 12, top: 15, threshold: 16, assisted: false });
	assert.equal(progHint(all(60, 15), '12–15'), null);
	// eigene Rechnung für erreichbare Gewichte (Scheiben)
	assert.equal(progHint(all(60, 16), '12–15', { next: (from, min) => Math.ceil(min / 5) * 5 }).kg, 65);
	assert.equal(progHint(all(60, 16), '12–15', { next: () => null }), null);
});

test('Steigerung mit Scheiben: Stange 20, beidseitig, 1,25 verfügbar → 62,5 auf 65', async () => {
	const { nextLoad } = await import('../../src/lib/loadsteps.js');
	const plates = { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { bd: { base: 20, sides: 2 } } };
	const next = (from, min) => nextLoad(from, min, { key: 'bd', plates, steps: {} });
	assert.equal(next(62.5, 62.5 * 1.02), 65);
	const h = progHint([{ kg: 62.5, reps: 16 }, { kg: 62.5, reps: 16 }], '12–15', { next });
	assert.deepEqual([h.kg, h.pct, h.big], [65, 4, false]);
});

test('Eigenschaft: der Vorschlag liegt immer über dem Ausgangsgewicht und ohne big bei höchstens +10 %', () => {
	let seed = 11;
	const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
	const steps = [0.5, 1, 1.25, 2, 2.5, 5, 7, 10];
	for (let k = 0; k < 3000; k++) {
		const from = 0.5 * (1 + rnd(400));
		const step = steps[rnd(steps.length)];
		const n = 16 + rnd(3);
		const h = progHint([{ kg: from, reps: n }, { kg: from, reps: n }], '12–15', { step });
		assert.ok(h, JSON.stringify({ from, step, n }));
		if (h.type === 'reps') { assert.equal(h.kg, from); assert.ok(h.reps > n - 1); continue; }
		assert.ok(h.kg > from, JSON.stringify({ from, step, h }));
		assert.ok(h.kg >= from * 1.02 - 1e-9, JSON.stringify({ from, step, h }));
		if (!h.big) assert.ok(h.kg <= from * 1.1 + 1e-9, JSON.stringify({ from, step, h }));
	}
});

test('Aufwärmsätze mit dem Schritt der Übung (ohne Scheiben)', () => {
	const snap = (step) => (raw) => Math.max(step, Math.round(raw / step) * step);
	assert.deepEqual(warmupSets(40, snap(5)), [{ kg: 20, reps: 10 }, { kg: 30, reps: 5 }]);
	assert.deepEqual(warmupSets(42, snap(1)), [{ kg: 21, reps: 10 }, { kg: 32, reps: 5 }]);
	assert.deepEqual(warmupSets(42), [{ kg: 20, reps: 10 }, { kg: 32.5, reps: 5 }], 'ohne snap weiter 2,5');
});

// Code-Review 23. 12. 2026, Paket A (GEGEN-01, GEGEN-04)
test('Letztes Mal: wartende und eben hochgeladene Einheit liegen über dem Serverstand, ältere nicht', async () => {
	localStorage.clear();
	const row = (session, started, key, set_no, kg, reps) => ({ session, set_no, kg, reps, expand: { exercise: { key }, session: { started } } });
	const items = [row('s1', '2026-12-17 17:00:00.000Z', 'bp', 1, 60, 10), row('s1', '2026-12-17 17:00:00.000Z', 'bp', 2, 60, 9), row('s1', '2026-12-17 17:00:00.000Z', 'lz', 1, 35, 12)];
	localStorage.setItem('tl-outbox', JSON.stringify([
		{ client_id: 'neu', session: { started: '2026-12-21T17:00:00.000Z' }, sets: [{ key: 'bp', set_no: 1, kg: 70, reps: 8 }, { key: 'bp', set_no: 2, kg: 70, reps: 8 }, { key: 'bp', set_no: 0, kg: 30, reps: 10, type: 'warmup' }] },
		{ client_id: 'alt', session: { started: '2026-12-10T17:00:00.000Z' }, sets: [{ key: 'lz', set_no: 1, kg: 30, reps: 12 }] }
	]));
	localStorage.setItem('tl-outbox-done', JSON.stringify([{ client_id: 'hoch', sessionId: 'x', uploadedAt: '2026-12-22T10:00:00.000Z', session: { started: '2026-12-22T09:00:00.000Z' }, sets: [{ key: 'kb', set_no: 1, kg: 80, reps: 5 }] }]));
	const orig = pb.collection;
	pb.collection = () => ({ getList: async () => ({ items, totalItems: items.length }) });
	try {
		const last = await loadLastValues();
		assert.deepEqual(last.bp.map((x) => [x.kg, x.reps]), [[70, 8], [70, 8]], 'wartende Einheit ist neuer');
		assert.deepEqual(last.lz.map((x) => [x.kg, x.reps]), [[35, 12]], 'ältere wartende Einheit überschreibt den Server nicht');
		assert.deepEqual(last.kb.map((x) => [x.kg, x.reps]), [[80, 5]], 'eben hochgeladen, Abruf kennt sie noch nicht');
		assert.deepEqual(cachedLastValues(), last);
	} finally {
		pb.collection = orig;
	}
});

test('Letztes Mal: reicht der Abruf nicht über alle Sätze, behalten länger nicht gemachte Übungen ihren Stand', async () => {
	localStorage.clear();
	localStorage.setItem('tl-last', JSON.stringify({ selten: [{ set_no: 1, kg: 40, reps: 8 }], bp: [{ set_no: 1, kg: 50, reps: 10 }] }));
	const items = [{ session: 's1', set_no: 1, kg: 60, reps: 10, expand: { exercise: { key: 'bp' }, session: { started: '2026-12-17 17:00:00.000Z' } } }];
	const orig = pb.collection;
	try {
		pb.collection = () => ({ getList: async () => ({ items, totalItems: 900 }) });
		let last = await loadLastValues();
		assert.equal(last.selten[0].kg, 40);
		assert.deepEqual(last.bp.map((x) => x.kg), [60]);
		pb.collection = () => ({ getList: async () => ({ items, totalItems: 1 }) });
		last = await loadLastValues();
		assert.equal(last.selten, undefined, 'vollständiger Abruf gilt allein');
	} finally {
		pb.collection = orig;
	}
});

test('cachedCatalog: nur ein Katalog mit beiden Listen gilt (SYNC-13)', () => {
	for (const bad of ['7', '"x"', '[]', '{"exercises":{}}', '{"exercises":[]}', '{']) {
		localStorage.setItem('tl-catalog', bad);
		assert.deepEqual(cachedCatalog(), { exercises: [], templates: [] }, bad);
	}
	localStorage.setItem('tl-catalog', '{"exercises":[{"id":"a"}],"templates":[]}');
	assert.equal(cachedCatalog().exercises.length, 1);
	localStorage.removeItem('tl-catalog');
});

test('rebuildLastValues: je Übung die jüngste Einheit mit Arbeitssätzen, Gelöschtes fällt heraus', () => {
	localStorage.setItem('tl-last', JSON.stringify({ weg: [{ kg: 1, reps: 1 }] }));
	const last = rebuildLastValues({
		sessions: [{ id: 'neu', started: '2026-05-02 06:00:00.000Z' }, { id: 'alt', started: '2026-01-02 06:00:00.000Z' }],
		sets: [
			{ session: 'alt', exercise: 'e1', set_no: 2, kg: 50, reps: 6 }, { session: 'alt', exercise: 'e1', set_no: 1, kg: 50, reps: 8 },
			{ session: 'neu', exercise: 'e1', set_no: 1, kg: 20, reps: 8, type: 'warmup' },
			{ session: 'neu', exercise: 'e2', set_no: 1, kg: 30, reps: 9 }, { session: 'alt', exercise: 'e2', set_no: 1, kg: 10, reps: 9 }
		]
	}, [{ id: 'e1', key: 'a' }, { id: 'e2', key: 'b' }]);
	assert.deepEqual(last.a.map((s) => [s.set_no, s.kg]), [[1, 50], [2, 50]]);
	assert.deepEqual(last.b.map((s) => s.kg), [30]);
	assert.deepEqual(Object.keys(cachedLastValues()).sort(), ['a', 'b']);
});
