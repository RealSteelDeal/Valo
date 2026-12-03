import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTemplate, resolveValue, defaultReps } from '../../src/lib/data.js';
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
