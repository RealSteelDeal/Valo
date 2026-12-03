import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { loadSeed } from '../helpers/seed.js';
import {
	searchExercises, normalizeText, pickerSections, recentKeys, trackingOf, validateExercise, exerciseFromForm, exerciseToForm,
	emptyExerciseForm, saveExercise, archiveExercise, shoulderWarning, SHOULDER_WARNING, KIND_LABELS, newId, swapReps, defaultTarget
} from '../../src/lib/exercises.js';
import { MUSCLES, MUSCLE_GROUPS, inGroup, muscleSummary, muscleLabel } from '../../src/lib/muscles.js';

const { exercises } = loadSeed();
const own = { id: 'e1', key: 'xabcdefgh.u.u1', name: 'Plank seitlich', kind: 'kraft', muscles: ['bauch'], tracking: 'time', hint: '', user: 'u1', archived: false, alternatives: [] };
const gone = { id: 'e2', key: 'xzzzzzzzz.u.u1', name: 'Ruderzug alt', kind: 'kraft', muscles: ['ruecken_oben'], tracking: '', hint: '', user: 'u1', archived: true, alternatives: [] };
const all = [...exercises, own, gone];
const names = (list) => list.map((e) => e.name);

let calls, failKeys;
beforeEach(() => {
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	calls = [];
	failKeys = 0;
	pb.collection = (name) => ({
		create: async (d) => {
			calls.push({ op: 'create', name, d });
			if (failKeys-- > 0) {
				const e = new Error('Failed to create record.');
				e.status = 400;
				e.response = { data: { key: { code: 'validation_not_unique' } } };
				throw e;
			}
			return { id: 'new', ...d };
		},
		update: async (id, d) => {
			calls.push({ op: 'update', name, id, d });
			return { id, ...d };
		}
	});
});

test('Muskelgruppen: 15 Muskeln mit Namen, Filtergruppen decken alle ab', () => {
	assert.equal(MUSCLES.length, 15);
	assert.equal(muscleLabel('quadrizeps'), 'Oberschenkel vorne');
	assert.deepEqual(MUSCLE_GROUPS.map((g) => g.label), ['Brust', 'Rücken', 'Schultern', 'Arme', 'Beine & Gesäß', 'Rumpf', 'Ganzkörper']);
	assert.ok(MUSCLES.every((m) => MUSCLE_GROUPS.some((g) => g.muscles.includes(m.key))), 'jeder Muskel hat eine Gruppe');
	assert.ok(inGroup(['ruecken_lat'], 'ruecken') && inGroup(['ruecken_unten'], 'rumpf') && !inGroup(['bizeps'], 'ruecken'));
	assert.ok(inGroup([], ''));
	assert.equal(muscleSummary(['quadrizeps', 'gesaess']), 'Beine');
	assert.equal(muscleSummary(['ruecken_lat']), 'Rücken');
	assert.equal(muscleSummary([]), '');
});

test('Suche: Groß/klein, Umlaute und Bindestriche egal; Name vor Hinweis', () => {
	assert.deepEqual(normalizeText('Hüft-Beuger'), ['hueftbeuger', 'huftbeuger']);
	const ruder = names(searchExercises(all, { query: 'ruder' }));
	for (const n of ['Rudern am Kabel, neutral', 'Rudermaschine mit Brustpolster', 'Einarmiges Kurzhantelrudern']) assert.ok(ruder.includes(n), n);
	assert.ok(ruder.indexOf('Einarmiges Kurzhantelrudern') > ruder.indexOf('Rudermaschine mit Brustpolster'), 'Wortanfang zuerst');
	assert.ok(!ruder.includes('Ruderzug alt'), 'archivierte nie');
	for (const q of ['huft', 'hueft', 'HÜFT']) assert.ok(names(searchExercises(all, { query: q })).includes('Hüftbeuger-Dehnung im Halbkniestand'), q);
	assert.ok(names(searchExercises(all, { query: 'pullaparts' })).includes('Pull-Aparts am Kabelzug'));
	assert.ok(names(searchExercises(all, { query: 'latissimus' })).includes('Latzug, enger neutraler Griff'), 'Muskel-Labels zählen');
	assert.deepEqual(names(searchExercises(all, { query: 'kabel ruder' })), ['Rudern am Kabel, neutral']);
	assert.deepEqual(searchExercises(all, { query: 'gibtsnicht' }), []);
});

test('Filter nach Art und Muskelgruppe', () => {
	assert.deepEqual(searchExercises(all, { kind: 'dehnen' }).map((e) => e.key).sort(), ['dh_bb', 'dh_ge', 'dh_hb', 'dh_wa']);
	const ruecken = searchExercises(all, { group: 'ruecken' });
	assert.ok(ruecken.some((e) => e.key === 'lz') && ruecken.some((e) => e.key === 'hy'));
	assert.ok(ruecken.every((e) => e.muscles.some((m) => m.startsWith('ruecken'))));
	const sorted = names(searchExercises(all, { kind: 'kraft', group: 'arme' }));
	assert.deepEqual(sorted, [...sorted].sort((a, b) => a.localeCompare(b, 'de')), 'ohne Suche A–Z');
});

test('Picker-Abschnitte: Alternativen → Zuletzt → Eigene → Alle, ohne Doppelungen und archivierte', () => {
	const bp = exercises.find((e) => e.key === 'bp');
	const s = pickerSections(all, { uid: 'u1', recent: ['lz', 'gs', 'xzzzzzzzz.u.u1', 'bp'], swap: bp, exclude: ['bp'], kind: 'kraft' });
	assert.deepEqual(s.map((x) => x.title), ['Alternativen zu Beinpresse', 'Zuletzt genutzt', 'Eigene Übungen', 'Alle A–Z']);
	assert.deepEqual(s[0].items.map((e) => e.key), bp.alternatives);
	assert.deepEqual(s[1].items.map((e) => e.key), ['lz'], 'gs schon bei Alternativen, archiviert und eingesetzte fehlen');
	assert.deepEqual(s[2].items.map((e) => e.key), ['xabcdefgh.u.u1']);
	const keys = s.flatMap((x) => x.items.map((e) => e.key));
	assert.equal(new Set(keys).size, keys.length);
	assert.ok(!keys.includes('bp') && !keys.includes('xzzzzzzzz.u.u1'));
	assert.ok(s[3].items.every((e) => e.kind === 'kraft'));
	assert.equal(keys.length, exercises.filter((e) => e.kind === 'kraft').length, 'alle Kraftübungen außer der eingesetzten, plus die eigene');
	// Ohne Tauschen keine Alternativen, leere Abschnitte entfallen.
	assert.deepEqual(pickerSections(all, { uid: 'u1', query: 'plank' }).map((x) => [x.key, x.items.length]), [['own', 1], ['all', 1]]);
});

test('Zuletzt genutzt: neueste Einheit zuerst, höchstens 6', () => {
	const e = (started, ...keys) => ({ started, sets: keys.map((key) => ({ key })) });
	const entries = [e('2026-11-01T10:00:00Z', 'bp', 'lz'), e('2026-11-20T10:00:00Z', 'br', 'bp', 'ru', 'bi', 'tr', 'hy', 'bd')];
	assert.deepEqual(recentKeys(entries), ['br', 'bp', 'ru', 'bi', 'tr', 'hy']);
	assert.deepEqual(recentKeys(entries, 10), ['br', 'bp', 'ru', 'bi', 'tr', 'hy', 'bd', 'lz']);
	assert.deepEqual(recentKeys([]), []);
});

test('Erfassungsart: leer = Gewicht × Wdh, help.assisted = Gegengewicht', () => {
	const by = Object.fromEntries(exercises.map((x) => [x.key, x]));
	assert.equal(trackingOf(by.kz), 'assisted');
	assert.equal(trackingOf({ tracking: '', help: { assisted: true } }), 'assisted');
	assert.equal(trackingOf({ tracking: 'time' }), 'time');
	assert.equal(trackingOf({ tracking: '' }), 'weight_reps');
	assert.equal(trackingOf(undefined), 'weight_reps');
	assert.equal(KIND_LABELS.schulter, 'Mobilität & Vorbereitung');
});

test('Eigene Übung prüfen: Name, Muskeln bei Kraft, Erfassung, Länge', () => {
	assert.deepEqual(validateExercise({ ...emptyExerciseForm('Plank 2'), muscles: ['bauch'], tracking: 'time' }), {});
	assert.deepEqual(validateExercise(emptyExerciseForm('P')), { name: '2–60 Zeichen', muscles: 'Mindestens eine Muskelgruppe' });
	assert.deepEqual(validateExercise({ ...emptyExerciseForm('Dehnung', 'dehnen') }), {}, 'Dehnen ohne Muskeln erlaubt');
	assert.equal(emptyExerciseForm('', 'dehnen').tracking, 'time');
	assert.deepEqual(validateExercise({ ...emptyExerciseForm('Rad', 'cardio'), tracking: '' }), {}, 'Cardio ohne Erfassung');
	const bad = validateExercise({ name: 'Gut', kind: 'yoga', muscles: ['nase'], tracking: 'x', hint: 'a'.repeat(301), steps: 'b'.repeat(301) });
	assert.deepEqual(Object.keys(bad).sort(), ['hint', 'kind', 'muscles', 'steps', 'tracking']);
});

test('Formular ↔ Übung: Ausführung zeilenweise, Muskeln in Katalog-Reihenfolge, Cardio ohne Erfassung', () => {
	const data = exerciseFromForm({ name: ' Plank 2 ', kind: 'kraft', muscles: ['bauch', 'ruecken_unten'], tracking: 'time', hint: ' Ruhig atmen ', steps: 'Unterarme aufstützen\n\n Körper gerade \n' });
	assert.deepEqual(data, { name: 'Plank 2', kind: 'kraft', muscles: ['ruecken_unten', 'bauch'], tracking: 'time', hint: 'Ruhig atmen', help: { ausfuehrung: ['Unterarme aufstützen', 'Körper gerade'] } });
	assert.equal(exerciseFromForm({ ...emptyExerciseForm('Rad', 'cardio') }).tracking, '');
	assert.equal(exerciseFromForm(emptyExerciseForm('Ohne')).help, null);
	assert.deepEqual(exerciseToForm({ ...data, user: 'u1' }), { name: 'Plank 2', kind: 'kraft', muscles: data.muscles, tracking: 'time', hint: 'Ruhig atmen', steps: 'Unterarme aufstützen\nKörper gerade' });
});

test('Schulter-Warnung ohne Sperre', () => {
	for (const n of ['Dips am Barren', 'Nackendrücken', 'Überkopfdrücken', 'Ueberkopf', 'Butterfly']) assert.equal(shoulderWarning(n), SHOULDER_WARNING, n);
	assert.equal(shoulderWarning('Plank'), '');
});

test('Speichern: neu mit Schlüssel x…​.u.<uid> und Wiederholung, Ändern ohne user, Archivieren', async () => {
	failKeys = 1;
	const form = { ...emptyExerciseForm('Plank 2'), muscles: ['bauch'], tracking: 'time' };
	const r = await saveExercise(form);
	assert.equal(calls.length, 2);
	assert.match(r.key, /^x[a-z0-9]{8}\.u\.u1$/);
	assert.deepEqual([r.user, r.tracking, r.alternatives], ['u1', 'time', []]);
	calls = [];
	await saveExercise({ ...form, name: 'Plank lang' }, { id: 'e1' });
	assert.deepEqual([calls[0].op, calls[0].id, calls[0].d.name, 'user' in calls[0].d, 'key' in calls[0].d], ['update', 'e1', 'Plank lang', false, false]);
	calls = [];
	await archiveExercise({ id: 'e1' });
	await archiveExercise({ id: 'e1' }, false);
	assert.deepEqual(calls.map((c) => c.d), [{ archived: true }, { archived: false }]);
	assert.match(newId('i', 6), /^i[a-z0-9]{6}$/);
	pb.authStore.clear();
	await assert.rejects(saveExercise(form), /Nicht angemeldet/);
});

test('Tauschen: Zielbereich des Plans nur bei gleicher Zählart, sonst Standard der neuen Übung', () => {
	assert.equal(swapReps({ reps: '12–15', tracking: 'weight_reps' }, 'assisted'), '12–15');
	assert.equal(swapReps({ reps: '12–15', tracking: 'weight_reps' }, 'bodyweight'), '12–15');
	assert.equal(swapReps({ reps: '12–15', tracking: 'weight_reps' }, 'time'), '30–45');
	assert.equal(swapReps({ reps: '30–45', tracking: 'time' }, 'bodyweight'), '10–12');
	assert.equal(swapReps({ reps: '20–40', tracking: 'time' }, 'time'), '20–40');
	assert.deepEqual(defaultTarget('time'), { from: '30', to: '45' });
	assert.deepEqual(defaultTarget('weight_reps'), { from: '10', to: '12' });
});
