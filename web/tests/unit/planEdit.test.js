import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toForm, fromForm, validatePlan, moveItem, savePlan } from '../../src/lib/planEdit.js';
import { planTemplates, resolveTemplate } from '../../src/lib/data.js';
import { legacyZone2Soll } from '../../src/lib/stats.js';
import { pb } from '../../src/lib/pb.js';
import { loadSeed } from '../helpers/seed.js';

const seed = loadSeed();
const gk = seed.templates.find((t) => t.key === 'gk');
const mi = seed.templates.find((t) => t.key === 'mi');

test('Formular ↔ Vorlage ohne Verlust (Standardplan)', () => {
	for (const t of [gk, mi]) {
		const back = fromForm(toForm(t, seed.exercises));
		assert.deepEqual(back.blocks, t.blocks.map((b) => ({ ...b, items: b.items.map((it) => ({ ...it })) })));
		assert.deepEqual(back.phases, t.phases);
	}
});

test('Änderungen: Sätze fest, Pause, Gruppe, Timer-Minuten', () => {
	const f = toForm(gk, seed.exercises);
	const kraft = f.blocks.find((b) => b.id === 'kraft');
	kraft.items[0].sets = '4';
	kraft.items[0].rest = '90';
	kraft.items[0].group = '';
	f.blocks[0].items[0].seconds = '12';
	const t = fromForm(f);
	assert.deepEqual(t.blocks.find((b) => b.id === 'kraft').items[0], { exercise: 'bp', sets: 4, reps: '12–15', rest: 90 });
	assert.equal(t.blocks[0].items[0].seconds, 720);
	const r = resolveTemplate({ ...gk, ...t }, 'a', seed.exercises);
	assert.equal(r.blocks.find((b) => b.id === 'kraft').items[0].sets, 4);
});

test('Prüfung: fehlende Übung, Wiederholungen, Grenzen, leerer Plan', () => {
	const f = toForm(gk, seed.exercises);
	assert.deepEqual(validatePlan(f, seed.exercises), {});
	const kraft = f.blocks.findIndex((b) => b.id === 'kraft');
	f.blocks[kraft].items[0].exercise = 'gibtsnicht';
	f.blocks[kraft].items[1].reps = ' ';
	f.blocks[kraft].items[2].sets = '12';
	f.phases[0].kraft_min = '2';
	const err = validatePlan(f, seed.exercises);
	assert.equal(err[`blocks.${kraft}.items.0.exercise`], 'Übung wählen');
	assert.ok(err[`blocks.${kraft}.items.1.reps`]);
	assert.ok(err[`blocks.${kraft}.items.2.sets`]);
	assert.ok(err['phases.0.kraft_min']);
	const empty = { ...f, blocks: f.blocks.map((b) => ({ ...b, items: [] })) };
	assert.equal(validatePlan(empty, seed.exercises).blocks, 'Mindestens eine Übung');
});

test('Reihenfolge ändern', () => {
	assert.deepEqual(moveItem([1, 2, 3], 0, 1), [2, 1, 3]);
	assert.deepEqual(moveItem([1, 2, 3], 0, -1), [1, 2, 3]);
});

test('Eigene Kopie ersetzt die Standardvorlage im Plan und im Wochen-Soll', () => {
	const own = { ...gk, id: 'own', key: 'gk.u.u1', user: 'u1', phases: [{ key: 'a', label: 'A', sets: 2, kraft_min: 20, cardio_min: 35 }] };
	const list = planTemplates([gk, mi, own]);
	assert.deepEqual(list.map((t) => t.key), ['gk.u.u1', 'mi']);
	assert.equal(legacyZone2Soll([gk, mi, own], 'a'), 70);
	assert.equal(legacyZone2Soll([gk, mi], 'a'), 56);
});

test('Speichern legt eine Kopie an bzw. aktualisiert sie', async () => {
	const calls = [];
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	pb.collection = () => ({ create: async (d) => calls.push(['create', d]), update: async (id, d) => calls.push(['update', id, d]) });
	await savePlan(gk, toForm(gk, seed.exercises));
	assert.equal(calls[0][0], 'create');
	assert.equal(calls[0][1].key, 'gk.u.u1');
	assert.equal(calls[0][1].user, 'u1');
	await savePlan({ ...gk, id: 'own', key: 'gk.u.u1', user: 'u1' }, toForm(gk, seed.exercises));
	assert.deepEqual(calls[1].slice(0, 2), ['update', 'own']);
});
