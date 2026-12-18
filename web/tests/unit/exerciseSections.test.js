import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EX_SECTIONS, exerciseSection, readExView, writeExView, EX_VIEW_KEY } from '../../src/lib/exerciseSections.js';
import { mediaOf } from '../../src/lib/media.js';
import { loadSeed } from '../helpers/seed.js';

const { exercises } = loadSeed();
const by = Object.fromEntries(exercises.map((e) => [e.key, e]));
const keys = new Set(EX_SECTIONS.map((s) => s.key));

test('Abschnitte: Eigene zuerst, sieben Muskelgruppen, Mobilität, Cardio; jede Kachel hat eine Übung mit Bild', () => {
	assert.deepEqual(EX_SECTIONS.map((s) => s.key), ['eigene', 'brust', 'ruecken', 'schultern', 'arme', 'beine', 'rumpf', 'ganzkoerper', 'mobil', 'cardio']);
	for (const s of EX_SECTIONS.slice(1)) {
		assert.ok(by[s.rep], `${s.key}: ${s.rep} fehlt im Katalog`);
		assert.ok(mediaOf(s.rep)?.item.frames.length, `${s.key}: ${s.rep} ohne Bild`);
	}
});

test('Jede globale Übung steht in genau einem Abschnitt, nie in „Eigene“', () => {
	for (const e of exercises.filter((x) => !x.user)) {
		const k = exerciseSection(e, 'u1');
		assert.ok(keys.has(k), e.key);
		assert.notEqual(k, 'eigene', e.key);
	}
	assert.equal(exerciseSection(by.warm), 'cardio');
	assert.equal(exerciseSection(by.dh_hb), 'mobil');
	assert.equal(exerciseSection(by.lz), 'ruecken');
	assert.equal(exerciseSection({ kind: 'kraft', muscles: [] }), 'ganzkoerper');
	assert.equal(exerciseSection({ user: 'u1', kind: 'kraft', muscles: ['brust'] }, 'u1'), 'eigene');
});

test('Ansicht je Gerät: Vorgabe „liste“, nur bekannte Werte', () => {
	const store = new Map();
	globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
	try {
		assert.equal(readExView(), 'liste');
		writeExView('gruppen');
		assert.equal(store.get(EX_VIEW_KEY), 'gruppen');
		assert.equal(readExView(), 'gruppen');
		writeExView('quatsch');
		assert.equal(readExView(), 'gruppen');
		store.set(EX_VIEW_KEY, 'kaputt');
		assert.equal(readExView(), 'liste');
	} finally {
		delete globalThis.localStorage;
	}
});
