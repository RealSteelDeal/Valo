import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { mergeKeys } from '../../src/lib/userField.js';
import { loadSteps, setLoadStep } from '../../src/lib/loadsteps.js';

Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.record, configurable: true });
beforeEach(() => { localStorage.clear(); pb.authStore.clear(); });

test('SYNC-05 mergeKeys: je Schlüssel gilt die Seite, die ihn geändert hat; bei Streit dieses Gerät; Löschen bleibt Löschen', () => {
	const base = { goal: 'kraft', limits: ['knie'], age: 40 };
	const local = { goal: 'ausdauer', limits: ['knie'], age: 40 };
	const server = { goal: 'kraft', limits: ['knie', 'schulter'], age: 40, work: 'sitzend' };
	assert.deepEqual(mergeKeys(base, local, server), { goal: 'ausdauer', limits: ['knie', 'schulter'], age: 40, work: 'sitzend' });
	assert.deepEqual(mergeKeys({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2 }), { a: 1 }, 'hier gelöscht');
	assert.deepEqual(mergeKeys({ a: 1, b: 2 }, { a: 1, b: 2 }, { a: 1 }), { a: 1 }, 'dort gelöscht');
	assert.deepEqual(mergeKeys({ a: 1 }, { a: 2 }, { a: 3 }), { a: 2 }, 'Streit: dieses Gerät');
	assert.deepEqual(mergeKeys(undefined, { a: 2 }, { b: 3 }), { a: 2, b: 3 }, 'ohne gemerkten Stand nur ergänzen');
	assert.deepEqual(mergeKeys({ avail: [1], ex: { bp: 1 } }, { avail: [1], ex: { bp: 1, kb: 2 } }, { avail: [1, 2], ex: { bp: 1, lz: 3 } }, ['ex']), { avail: [1, 2], ex: { bp: 1, lz: 3, kb: 2 } });
	assert.deepEqual(mergeKeys([], [1], [2]), [1], 'Listen unverändert: dieses Gerät');
});

test('SYNC-05: offline geänderter Gewichtsschritt überschreibt den neueren Schritt einer anderen Übung vom anderen Gerät nicht', async () => {
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', created: '2026-01-01 00:00:00.000Z', load_steps: { bp: 5 } });
	let server = { bp: 5, lz: 1.25 }; // anderes Gerät hat lz gesetzt
	const sent = [];
	pb.collection = () => ({ getOne: async () => ({ load_steps: server }), update: async (id, data) => { sent.push(data.load_steps); server = data.load_steps; return {}; } });
	assert.deepEqual(loadSteps.get(), { bp: 5 });
	await setLoadStep('kc', 1);
	await loadSteps.sync();
	assert.deepEqual(sent.at(-1), { bp: 5, lz: 1.25, kc: 1 });
	assert.deepEqual(loadSteps.get(), { bp: 5, lz: 1.25, kc: 1 });
	pb.authStore.clear();
});

// SEITEN-07: Formular des Trainingsprofils folgt einem neueren Kontostand, ohne hier Geändertes zu verlieren
test('adoptCoachForm: unberührte Antworten folgen dem neuen Stand, geänderte bleiben', async () => {
	const { adoptCoachForm, toCoachForm } = await import('../../src/lib/coach.js');
	const saved = toCoachForm({ experience: 'anfaenger', minutes: 45, days: { kraft: 2 } });
	const form = { ...saved, minutes: 60 };
	const next = toCoachForm({ experience: 'fortgeschritten', minutes: 30, days: { kraft: 3 } });
	const out = adoptCoachForm(form, saved, next);
	assert.equal(out.form.experience, 'fortgeschritten');
	assert.equal(out.form.kraft, 3);
	assert.equal(out.form.minutes, 60);
	assert.equal(out.saved, JSON.stringify(next));
	assert.equal(adoptCoachForm(form, saved, toCoachForm({ experience: 'anfaenger', minutes: 45, days: { kraft: 2 } })), null);
});

// SEITEN-03: gespeicherte Routine landet auch ohne Nachladen im Cache
test('cacheTemplate ersetzt bzw. ergänzt die Routine in tl-catalog', async () => {
	const { cacheTemplate, cachedCatalog } = await import('../../src/lib/data.js');
	localStorage.setItem('tl-catalog', JSON.stringify({ exercises: [{ key: 'bp' }], templates: [{ id: 'r1', name: 'Alt', updated: '1' }, { id: 'r2', name: 'B' }] }));
	cacheTemplate({ id: 'r1', key: 'k', name: 'Neu', kind: 'kraft', blocks: [], user: 'u1', format: 2, updated: '2', collectionId: 'x' });
	cacheTemplate({ id: 'r3', key: 'k3', name: 'Dritte', kind: 'kraft', blocks: [], user: 'u1', format: 2 });
	const c = cachedCatalog();
	assert.deepEqual(c.templates.map((t) => [t.id, t.name]), [['r1', 'Neu'], ['r2', 'B'], ['r3', 'Dritte']]);
	assert.equal(c.templates[0].updated, '2');
	assert.equal('collectionId' in c.templates[0], false);
	assert.equal(c.exercises.length, 1);
});

// Gegenprüfung Paket C
test('mergeKeys: leer und fehlend sind gleich; mergeCoach nimmt den Grabstein weg und führt prefs je Schlüssel zusammen', async () => {
	const { mergeCoach } = await import('../../src/lib/coach.js');
	// Körperprofil: erstes Speichern schreibt leere Antworten mit, sie überschreiben das andere Gerät nicht
	assert.deepEqual(mergeKeys({}, { weight_kg: 80, height_cm: null, sex: '' }, { height_cm: 180, sex: 'm' }), { weight_kg: 80, height_cm: 180, sex: 'm' });
	// bewusst geleert bleibt geleert
	assert.deepEqual(mergeKeys({ sex: 'm' }, { sex: '' }, { sex: 'm', height_cm: 180 }), { sex: '', height_cm: 180 });
	const knee = [{ area: 'knie', kind: 'meiden' }];
	const out = mergeCoach({ v: 1, experience: 'anfaenger' }, { v: 1, experience: 'anfaenger', restrictions: knee }, { v: 1, cleared: true });
	assert.equal('cleared' in out, false);
	assert.deepEqual(out.restrictions, knee);
	// hier selbst gelöscht: der Grabstein bleibt
	assert.equal(mergeCoach({ v: 1, minutes: 45 }, { v: 1, cleared: true }, { v: 1, minutes: 45 }).cleared, true);
	assert.deepEqual(mergeCoach({ v: 1 }, { v: 1, prefs: { supersets: false } }, { v: 1, prefs: { floor: true } }).prefs, { supersets: false, floor: true });
});

test('cacheExerciseArchived zieht die Archiv-Marke im Cache nach, ohne Cache oder ohne die Übung nichts (SEITEN-17)', async () => {
	const { cacheExerciseArchived, cachedCatalog } = await import('../../src/lib/data.js');
	localStorage.removeItem('tl-catalog');
	assert.equal(cacheExerciseArchived('e1', true), false);
	localStorage.setItem('tl-catalog', JSON.stringify({ exercises: [{ id: 'e1', key: 'a', archived: false }, { id: 'e2', key: 'b', archived: false }], templates: [] }));
	assert.equal(cacheExerciseArchived('x', true), false);
	assert.equal(cacheExerciseArchived('e1', true), true);
	assert.deepEqual(cachedCatalog().exercises.map((e) => e.archived), [true, false]);
	cacheExerciseArchived('e1', false);
	assert.deepEqual(cachedCatalog().exercises.map((e) => e.archived), [false, false]);
});

test('mergeCoach: Einschränkungen je Bereich und Seite', async () => {
	const { mergeCoach } = await import('../../src/lib/coach.js');
	const r = (area, side = '', note = '') => ({ area, side, kind: '', avoid: [], ask: [], note });
	const ids = (o) => o.restrictions.map((x) => [x.area, x.side, x.note]);
	const base = { restrictions: [r('knie', 'links'), r('schulter')] };
	// hier das Knie geändert, dort der Rücken dazu und die Schulter entfernt
	assert.deepEqual(ids(mergeCoach(base, { restrictions: [r('knie', 'links', 'neu'), r('schulter')] }, { restrictions: [r('knie', 'links'), r('ruecken')] })), [['knie', 'links', 'neu'], ['ruecken', '', '']]);
	// beide dieselbe: dieses Gerät; hier entfernt, dort geändert: bleibt
	assert.deepEqual(ids(mergeCoach(base, { restrictions: [r('knie', 'links', 'hier')] }, { restrictions: [r('knie', 'links', 'dort'), r('schulter', '', 'dort')] })), [['knie', 'links', 'hier'], ['schulter', '', 'dort']]);
	// hier entfernt, dort unverändert: weg
	assert.deepEqual(ids(mergeCoach(base, { restrictions: [r('schulter')] }, base)), [['schulter', '', '']]);
	// zweimal derselbe Bereich: keine geht verloren, mit einem und mit zwei Geräten
	const two = [r('sonstiges', '', 'Leiste'), r('sonstiges', '', 'Nacken')];
	assert.equal(mergeCoach({ restrictions: [two[0]] }, { restrictions: two }, { restrictions: [two[0]] }).restrictions.length, 2);
	assert.deepEqual(mergeCoach({ restrictions: two }, { restrictions: [two[1]] }, { restrictions: two }).restrictions, [two[1]]);
	assert.equal(mergeCoach({ restrictions: two }, { restrictions: two, minutes: 60 }, { restrictions: [...two, r('knie')] }).restrictions.length, 3);
	// Trainingsprofil hier gelöscht, dort eine Einschränkung geändert: gelöscht bleibt gelöscht
	const gone = mergeCoach(base, { v: 1, cleared: true, restrictions: [] }, { restrictions: [r('knie', 'links', 'dort')] });
	assert.deepEqual([gone.cleared, gone.restrictions], [true, []]);
});
