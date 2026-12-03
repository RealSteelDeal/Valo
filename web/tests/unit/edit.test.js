import '../helpers/tz.js';
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { serverToForm, pendingToForm, validate, buildChanges, applyToPending, toLocalInput, volumeOf, validKg, validReps, cardioType, setCardioType, CARDIO_TYPES, formExercise, emptySet, recordedTracking } from '../../src/lib/edit.js';
import { changePending, readOutbox, enqueue } from '../../src/lib/outbox.js';
import { loadSeed } from '../helpers/seed.js';

const catalog = loadSeed();
const exId = (key) => catalog.exercises.find((e) => e.key === key).id;
const gk = catalog.templates.find((t) => t.key === 'gk');
const exIdByKey = Object.fromEntries(catalog.exercises.map((e) => [e.key, e.id]));

const server = {
	session: { id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-23 16:05:00.000Z', duration_min: 63, shoulder: 2, note: 'ok' },
	sets: [
		{ id: 'l2', exercise: exId('bp'), set_no: 2, kg: 60, reps: 14 },
		{ id: 'l3', exercise: exId('lz'), set_no: 1, kg: 35, reps: 15 },
		{ id: 'l1', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 }
	],
	cardio: [
		{ id: 'c1', phase: 'aufwaermen', device: '', minutes: 10 },
		{ id: 'c2', phase: 'ausdauer', device: 'rad', minutes: 28 }
	]
};
const clone = (x) => structuredClone(x);

test('Server-Einheit → Formular: Ortszeit, Übungen in Vorlagen-Reihenfolge, Sätze sortiert', () => {
	const f = serverToForm(server, catalog);
	assert.equal(f.started, '2026-11-23T17:05');
	assert.equal(f.tplName, 'Ganzkörper · Krafttag');
	assert.deepEqual(f.exercises.map((e) => [e.key, e.sets.map((s) => s.id)]), [['bp', ['l1', 'l2']], ['lz', ['l3']]]);
	assert.equal(volumeOf(f), 60 * 15 + 60 * 14 + 35 * 15);
	assert.equal(toLocalInput('2026-07-01T10:00:00Z'), '2026-07-01T12:00'); // Sommerzeit
});

test('Unverändert: keine Änderungen', () => {
	const f = serverToForm(server, catalog);
	assert.deepEqual(buildChanges('s1', f, clone(f), exIdByKey), []);
});

test('Änderungen: Einheit, Satz ändern/löschen/neu, neu nummeriert, Cardio, Volumen neu', () => {
	const orig = serverToForm(server, catalog);
	const f = clone(orig);
	f.shoulder = 4;
	f.exercises[0].sets.splice(0, 1); // Satz 1 der Beinpresse weg → l2 wird Satz 1
	f.exercises[0].sets[0].kg = '62,5';
	f.exercises[1].sets.push({ id: null, kg: '35', reps: '13' });
	f.cardio[1].minutes = '30';
	f.cardio.splice(0, 1);
	const ops = buildChanges('s1', orig, f, exIdByKey);
	assert.deepEqual(ops, [
		{ col: 'sessions', op: 'update', id: 's1', data: { shoulder: 4, volume_kg: 62.5 * 14 + 35 * 15 + 35 * 13 } },
		{ col: 'set_logs', op: 'delete', id: 'l1' },
		{ col: 'set_logs', op: 'update', id: 'l2', data: { set_no: 1, kg: 62.5, reps: 14 } },
		{ col: 'set_logs', op: 'create', data: { session: 's1', exercise: exId('lz'), set_no: 2, kg: 35, reps: 13 } },
		{ col: 'cardio_logs', op: 'delete', id: 'c1' },
		{ col: 'cardio_logs', op: 'update', id: 'c2', data: { role: 'main', phase: 'ausdauer', device: 'rad', minutes: 30, speed_kmh: 0, incline_pct: 0, watts: 0, avg_hr: 0 } }
	]);
});

test('Datum oder Dauer geändert: Ende wird mitgeführt', () => {
	const orig = serverToForm(server, catalog);
	const f = clone(orig);
	f.started = '2026-11-23T18:00';
	f.duration_min = '60';
	const [op] = buildChanges('s1', orig, f, exIdByKey);
	assert.equal(op.data.started, '2026-11-23T17:00:00.000Z');
	assert.equal(op.data.ended, '2026-11-23T18:00:00.000Z');
	assert.equal(op.data.duration_min, 60);
});

test('Prüfung: ungültige Werte werden pro Feld gemeldet', () => {
	const f = serverToForm(server, catalog);
	assert.deepEqual(validate(f, Date.UTC(2026, 10, 28)), {});
	f.started = '2026-12-24T10:00';
	f.duration_min = '1,5';
	f.exercises[0].sets[1].kg = '-5';
	f.exercises[0].sets[1].reps = '12,5';
	f.cardio[0].minutes = '';
	assert.deepEqual(Object.keys(validate(f, Date.UTC(2026, 10, 28))).sort(), ['duration_min', 'kg.0.1', 'minutes.0', 'reps.0.1', 'started']);
});

test('Wartender Eintrag: bearbeiten, löschen, nicht während des Uploads', () => {
	localStorage.clear();
	enqueue({ client_id: 'c-1', tplKey: 'gk', session: { kind: 'kraft', phase: 'a', started: '2026-11-27T16:00:00.000Z', duration_min: 60, shoulder: 1, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 15 }], cardio: [{ phase: 'ausdauer', device: 'rad', minutes: 28 }] });
	const entry = readOutbox()[0];
	const f = pendingToForm(entry, catalog);
	assert.deepEqual(f.exercises.map((e) => e.sets.map((s) => [s.kg, s.reps])), [[['60', '15']]]);
	f.exercises[0].sets.push({ id: null, kg: '60', reps: '14' });
	f.shoulder = 3;
	changePending('c-1', (e) => applyToPending(e, f));
	const saved = readOutbox()[0];
	assert.deepEqual(saved.sets, [{ key: 'bp', set_no: 1, kg: 60, reps: 15 }, { key: 'bp', set_no: 2, kg: 60, reps: 14 }]);
	assert.equal(saved.session.shoulder, 3);
	assert.equal(saved.session.volume_kg, 60 * 15 + 60 * 14);
	assert.equal(saved.client_id, 'c-1');

	const items = readOutbox();
	items[0].sessionId = 'srv';
	localStorage.setItem('tl-outbox', JSON.stringify(items));
	assert.throws(() => changePending('c-1', null), /busy/);
	assert.throws(() => changePending('gibts-nicht', null), /missing/);
	items[0].sessionId = null;
	localStorage.setItem('tl-outbox', JSON.stringify(items));
	changePending('c-1', null);
	assert.deepEqual(readOutbox(), []);
});

test('Cardio-Details: Aktivität wechseln entfernt unpassende Angaben, Puls bleibt', () => {
	const srv = structuredClone(server);
	srv.cardio[1] = { id: 'c2', phase: 'ausdauer', device: 'rad', minutes: 28, watts: 110, avg_hr: 128 };
	const orig = serverToForm(srv, catalog);
	assert.deepEqual([orig.cardio[1].watts, orig.cardio[1].avg_hr, orig.cardio[1].speed_kmh], ['110', '128', '']);
	assert.deepEqual(buildChanges('s1', orig, structuredClone(orig), exIdByKey), []);
	const f = structuredClone(orig);
	f.cardio[1].device = 'laufband_gehen';
	f.cardio[1].speed_kmh = '5,5';
	f.cardio[1].incline_pct = '8';
	assert.deepEqual(buildChanges('s1', orig, f, exIdByKey), [
		{ col: 'cardio_logs', op: 'update', id: 'c2', data: { role: 'main', phase: 'ausdauer', device: 'laufband_gehen', minutes: 28, speed_kmh: 5.5, incline_pct: 8, watts: 0, avg_hr: 128 } }
	]);
});

test('Grenzen für Sätze, auch in der laufenden Einheit', () => {
	assert.ok(validKg(0) && validKg(102.5) && validKg(1000));
	assert.ok(!validKg(1025) && !validKg(-1) && !validKg(NaN));
	assert.ok(validReps(0) && validReps(200));
	assert.ok(!validReps(201) && !validReps(12.5));
});

test('Cardio-Art im Formular: vier Werte über Rolle und Phase, alte Zeilen ohne Rolle', () => {
	assert.deepEqual(CARDIO_TYPES.map((t) => t.label), ['Aufwärmen', 'Zone 2', 'Cardio', 'Cool-down']);
	assert.equal(cardioType({ phase: 'aufwaermen' }), 'warm');
	assert.equal(cardioType({ phase: 'ausdauer' }), 'zone2');
	assert.equal(cardioType({ role: 'main', phase: 'aufwaermen' }), 'cardio');
	assert.equal(cardioType({ role: 'cool', phase: 'aufwaermen' }), 'cool');
	const c = { role: 'main', phase: 'ausdauer' };
	setCardioType(c, 'cool');
	assert.deepEqual(c, { role: 'cool', phase: 'aufwaermen' });
	setCardioType(c, 'cardio');
	assert.deepEqual(c, { role: 'main', phase: 'aufwaermen' });

	const f = serverToForm(server, catalog);
	assert.deepEqual(f.cardio.map((x) => x.role), ['warm', 'main']);
	const g = clone(f);
	setCardioType(g.cardio[1], 'cool');
	assert.deepEqual(buildChanges('s1', f, g, exIdByKey), [
		{ col: 'cardio_logs', op: 'update', id: 'c2', data: { role: 'cool', phase: 'aufwaermen', device: 'rad', minutes: 28, speed_kmh: 0, incline_pct: 0, watts: 0, avg_hr: 0 } }
	]);
});

test('Phase bleibt beim Bearbeiten unverändert (alte Einheiten a/b, neue leer)', () => {
	const f = serverToForm(server, catalog);
	assert.equal(f.phase, 'a');
	const g = clone(f);
	g.note = 'neu';
	assert.deepEqual(buildChanges('s1', f, g, exIdByKey), [{ col: 'sessions', op: 'update', id: 's1', data: { note: 'neu' } }]);
	const neu = serverToForm({ ...server, session: { ...server.session, phase: '', title: 'Mein Tag' } }, catalog);
	assert.equal(neu.phase, '');
	assert.equal(neu.tplName, 'Mein Tag');
});

test('Erfassungsarten beim Bearbeiten: Zeit prüft Sekunden, Eigengewicht nur Wdh', () => {
	const plk = catalog.exercises.find((e) => e.key === 'plk');
	const f = serverToForm(server, catalog);
	const g = clone(f);
	g.exercises.push(formExercise(plk));
	assert.equal(g.exercises.at(-1).tracking, 'time');
	g.exercises.at(-1).sets.push(emptySet('time'));
	assert.ok(validate(g)['sec.2.0']);
	g.exercises.at(-1).sets[0].seconds = '45';
	assert.deepEqual(validate(g), {});
	const ops = buildChanges('s1', f, g, exIdByKey);
	assert.deepEqual(ops.find((o) => o.col === 'set_logs'), { col: 'set_logs', op: 'create', data: { session: 's1', exercise: exId('plk'), set_no: 1, kg: 0, reps: 0, seconds: 45 } });
	assert.equal(ops.some((o) => o.col === 'sessions'), false); // Zeit-Sätze ändern das Volumen nicht

	const bw = { ...formExercise({ key: 'bw', name: 'Liegestütz', tracking: 'bodyweight' }), sets: [{ ...emptySet('bodyweight'), reps: '12' }] };
	assert.deepEqual(validate({ ...clone(f), exercises: [bw] }), {});
	bw.sets[0].reps = '';
	assert.ok(validate({ ...clone(f), exercises: [bw] })['reps.0.0']);
});

test('Übung inzwischen auf eine andere Erfassungsart umgestellt: bearbeitet wird wie gespeichert', () => {
	// Eigene Übung, mit Gewicht × Wdh trainiert, danach auf „Zeit“ umgestellt.
	const own = { id: 'ex_own', key: 'xown.u.u1', name: 'Rudern eigen', kind: 'kraft', tracking: 'time' };
	const cat = { ...catalog, exercises: [...catalog.exercises, own] };
	const srv = { ...clone(server), sets: [1, 2, 3].map((n) => ({ id: `o${n}`, exercise: 'ex_own', set_no: n, kg: 40, reps: 12, seconds: 0 })) };
	const orig = serverToForm(srv, cat);
	assert.equal(orig.exercises[0].tracking, 'weight_reps');
	const f = clone(orig);
	f.note = 'nur die Notiz';
	assert.deepEqual(validate(f), {});
	const ops = buildChanges('s1', orig, f, { ...exIdByKey, [own.key]: own.id });
	assert.deepEqual(ops, [{ col: 'sessions', op: 'update', id: 's1', data: { note: 'nur die Notiz' } }], 'Sätze bleiben unangetastet');

	assert.equal(recordedTracking('time', [{ kg: 0, reps: 15, seconds: 0 }]), 'bodyweight');
	assert.equal(recordedTracking('time', [{ kg: 0, reps: 0, seconds: 40 }]), 'time');
	assert.equal(recordedTracking('weight_reps', [{ kg: 0, reps: 0, seconds: 40 }]), 'time');
	assert.equal(recordedTracking('bodyweight', [{ kg: 20, reps: 10, seconds: 0 }]), 'weight_reps');
	assert.equal(recordedTracking('assisted', [{ kg: 20, reps: 10, seconds: 0 }]), 'assisted');
	assert.equal(recordedTracking('time', []), 'time', 'ohne Sätze: heutige Art');
});
