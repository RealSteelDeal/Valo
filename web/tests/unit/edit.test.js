import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serverToForm, loadServerForm, pendingToForm, validate, buildChanges, applyToPending, toLocalInput, volumeOf, validKg, validReps, cardioType, setCardioType, CARDIO_TYPES, formExercise, emptySet, recordedTracking, backfillForm, buildBackfillEntry, plannedSets, plannedLine, fillPlanned, withoutEmpty, droppedText, setRows, cardioRead } from '../../src/lib/edit.js';
import { sessionPlan } from '../../src/lib/data.js';
import { changePending, readOutbox, enqueue } from '../../src/lib/outbox.js';
import { loadSeed } from '../helpers/seed.js';
import { pb } from '../../src/lib/pb.js';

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
	assert.equal(f.tplName, 'Ganzkörper · Kraft');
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
		{ col: 'set_logs', op: 'update', id: 'l2', data: { set_no: 1, kg: 62.5, reps: 14, type: '', failure: false, rpe: 0 } },
		{ col: 'set_logs', op: 'create', data: { session: 's1', exercise: exId('lz'), set_no: 2, kg: 35, reps: 13, type: '', failure: false, rpe: 0 } },
		{ col: 'cardio_logs', op: 'delete', id: 'c1' },
		{ col: 'cardio_logs', op: 'update', id: 'c2', data: { role: 'main', phase: 'ausdauer', device: 'rad', minutes: 30, speed_kmh: 0, incline_pct: 0, watts: 0, level: 0, rpm: 0, spm: 0, steps: 0, distance_km: 0, kcal: 0, elev_m: 0, floors: 0, avg_hr: 0 } }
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
	assert.deepEqual(saved.sets, [{ key: 'bp', set_no: 1, kg: 60, reps: 15, type: '', failure: false, rpe: 0 }, { key: 'bp', set_no: 2, kg: 60, reps: 14, type: '', failure: false, rpe: 0 }]);
	assert.equal(saved.session.shoulder, 3);
	assert.equal(saved.session.volume_kg, 60 * 15 + 60 * 14);
	assert.equal(saved.client_id, 'c-1');

	const items = readOutbox();
	items[0].sessionId = 'srv';
	localStorage.setItem('tl-outbox', JSON.stringify(items));
	// Teilweise hochgeladen: Ändern sperrt (läuft weiter bzw. mit dauerhaftem Fehler nur noch Löschen), Löschen geht;
	// die Einheit am Server löscht die Seite vorher (Korrektur A4)
	assert.throws(() => changePending('c-1', (e) => e), /busy/);
	items[0].error = 'abgewiesen';
	localStorage.setItem('tl-outbox', JSON.stringify(items));
	assert.throws(() => changePending('c-1', (e) => e), /partial/);
	assert.throws(() => changePending('gibts-nicht', null), /missing/);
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
		{ col: 'cardio_logs', op: 'update', id: 'c2', data: { role: 'main', phase: 'ausdauer', device: 'laufband_gehen', minutes: 28, speed_kmh: 5.5, incline_pct: 8, watts: 0, level: 0, rpm: 0, spm: 0, steps: 0, distance_km: 0, kcal: 0, elev_m: 0, floors: 0, avg_hr: 128 } }
	]);
});

test('Grenzen für Sätze, auch in der laufenden Einheit', () => {
	assert.ok(validKg(0) && validKg(102.5) && validKg(1000));
	assert.ok(!validKg(1025) && !validKg(-1) && !validKg(NaN));
	assert.ok(validReps(0) && validReps(200));
	assert.ok(!validReps(201) && !validReps(12.5));
});

test('Cardio-Art im Formular: drei Werte nach der Rolle (ein Topf seit 7. 12. 2026), alte Zeilen ohne Rolle', () => {
	assert.deepEqual(CARDIO_TYPES.map((t) => t.label), ['Aufwärmen', 'Ausdauer', 'Cool-down']);
	assert.equal(cardioType({ phase: 'aufwaermen' }), 'warm');
	assert.equal(cardioType({ phase: 'ausdauer' }), 'zone2');
	// früherer „Cardio“-Hauptteil (phase aufwaermen) zeigt „Ausdauer“, die Daten bleiben bis zur Wahl einer anderen Art
	assert.equal(cardioType({ role: 'main', phase: 'aufwaermen' }), 'zone2');
	assert.equal(cardioType({ role: 'cool', phase: 'aufwaermen' }), 'cool');
	const c = { role: 'main', phase: 'ausdauer' };
	setCardioType(c, 'cool');
	assert.deepEqual(c, { role: 'cool', phase: 'aufwaermen' });
	setCardioType(c, 'zone2');
	assert.deepEqual(c, { role: 'main', phase: 'ausdauer' });

	const f = serverToForm(server, catalog);
	assert.deepEqual(f.cardio.map((x) => x.role), ['warm', 'main']);
	const g = clone(f);
	setCardioType(g.cardio[1], 'cool');
	assert.deepEqual(buildChanges('s1', f, g, exIdByKey), [
		{ col: 'cardio_logs', op: 'update', id: 'c2', data: { role: 'cool', phase: 'aufwaermen', device: 'rad', minutes: 28, speed_kmh: 0, incline_pct: 0, watts: 0, level: 0, rpm: 0, spm: 0, steps: 0, distance_km: 0, kcal: 0, elev_m: 0, floors: 0, avg_hr: 0 } }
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
	assert.deepEqual(ops.find((o) => o.col === 'set_logs'), { col: 'set_logs', op: 'create', data: { session: 's1', exercise: exId('plk'), set_no: 1, kg: 0, reps: 0, seconds: 45, type: '', failure: false, rpe: 0 } });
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

// ---------- Satzart, Versagen, Reserve ----------

const typed = () => ({
	...clone(server),
	sets: [
		{ id: 'w1', exercise: exId('bp'), set_no: 1, kg: 30, reps: 10, type: 'warmup' },
		{ id: 'l1', exercise: exId('bp'), set_no: 2, kg: 60, reps: 15, rpe: 8 },
		{ id: 'l2', exercise: exId('bp'), set_no: 3, kg: 60, reps: 14, failure: true, rpe: 10 },
		{ id: 'd1', exercise: exId('bp'), set_no: 4, kg: 45, reps: 8, type: 'drop' }
	]
});

test('Server-Einheit mit Satzarten: bleiben im Formular, Volumen ohne Aufwärmsätze', () => {
	const f = serverToForm(typed(), catalog);
	assert.deepEqual(f.exercises[0].sets.map((x) => [x.id, x.type, x.failure, x.rpe]), [['w1', 'warmup', false, 0], ['l1', '', false, 8], ['l2', '', true, 10], ['d1', 'drop', false, 0]]);
	assert.equal(volumeOf(f), 60 * 15 + 60 * 14 + 45 * 8);
	assert.deepEqual(buildChanges('s1', f, clone(f), exIdByKey), []);
	const e = emptySet('weight_reps');
	assert.deepEqual([e.type, e.failure, e.rpe], ['', false, 0]);
});

test('Änderung nur an Satzart, Versagen oder Reserve: genau diese Updates, Create mit Feldern', () => {
	const orig = serverToForm(typed(), catalog);
	const f = clone(orig);
	f.exercises[0].sets[1].type = 'warmup'; // l1 wird Aufwärmsatz
	f.exercises[0].sets[2].failure = false;
	f.exercises[0].sets[3].rpe = 9;
	f.exercises[0].sets.push({ ...emptySet('weight_reps'), kg: '40', reps: '6', type: 'drop', failure: true, rpe: 10 });
	const ops = buildChanges('s1', orig, f, exIdByKey);
	assert.deepEqual(ops, [
		{ col: 'sessions', op: 'update', id: 's1', data: { volume_kg: 60 * 14 + 45 * 8 + 40 * 6 } },
		{ col: 'set_logs', op: 'update', id: 'l1', data: { set_no: 2, kg: 60, reps: 15, type: 'warmup', failure: false, rpe: 0 } },
		{ col: 'set_logs', op: 'update', id: 'l2', data: { set_no: 3, kg: 60, reps: 14, type: '', failure: false, rpe: 10 } },
		{ col: 'set_logs', op: 'update', id: 'd1', data: { set_no: 4, kg: 45, reps: 8, type: 'drop', failure: false, rpe: 9 } },
		{ col: 'set_logs', op: 'create', data: { session: 's1', exercise: exId('bp'), set_no: 5, kg: 40, reps: 6, type: 'drop', failure: true, rpe: 10 } }
	]);
});

test('Wartender Eintrag: Satzart landet im Eintrag', () => {
	const entry = { client_id: 'c-t', tplKey: 'gk', session: { kind: 'kraft', started: '2026-11-27T16:00:00.000Z', duration_min: 60 }, sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 15 }, { key: 'bp', set_no: 2, kg: 45, reps: 8, type: 'drop' }], cardio: [] };
	const f = pendingToForm(entry, catalog);
	f.exercises[0].sets[0].rpe = 8;
	f.exercises[0].sets.unshift({ ...emptySet('weight_reps'), kg: '30', reps: '10', type: 'warmup' });
	const out = applyToPending(entry, f);
	assert.deepEqual(out.sets.map((x) => [x.set_no, x.type, x.rpe, x.failure]), [[1, 'warmup', 0, false], [2, '', 8, false], [3, 'drop', 0, false]]);
	assert.equal(out.session.volume_kg, 60 * 15 + 45 * 8);
});

test('Prüfung: unbekannte Satzart und Reserve außerhalb 0–10', () => {
	const f = serverToForm(typed(), catalog);
	f.exercises[0].sets[0].type = 'cooldown';
	f.exercises[0].sets[1].rpe = 11;
	assert.deepEqual(Object.keys(validate(f, Date.UTC(2026, 10, 28))).sort(), ['rpe.0.1', 'type.0.0']);
});

// ---------- Nachtragen ----------

const gkPlan = sessionPlan(gk, catalog.exercises, 'a');

test('Nachtragen mit Routine (L-V06/L-V08): geplante Sätze leer, „geplant …“ mit Vorwert, Cardio mit Rolle und Gerät', () => {
	const last = { bp: [{ kg: 60, reps: 14 }, { kg: 45, reps: 8, type: 'drop' }], plk: [{ kg: 0, reps: 0, seconds: 40 }] };
	const f = backfillForm({ routine: gk, plan: gkPlan, started: '2026-11-30T16:00:00.000Z', duration_min: 60, last, cardioLast: { cardio: 'rad', warm: 'crosstrainer' }, exercises: catalog.exercises });
	assert.equal(f.kind, 'kraft');
	assert.equal(f.tplName, gk.name);
	assert.equal(f.started, '2026-11-30T17:00');
	assert.equal(f.duration_min, '60');
	assert.deepEqual(f.exercises.map((e) => [e.key, e.sets.length]), [['bp', 2], ['lz', 2], ['br', 2], ['ru', 2], ['bi', 2], ['tr', 2], ['hy', 2]]);
	assert.deepEqual(f.exercises[0].sets.map((x) => [x.kg, x.reps, x.type]), [['', '', ''], ['', '', '']], 'keine grauen Vorwerte');
	assert.equal(plannedLine(f.exercises[0]), 'geplant: 2 Sätze · 60\u00a0kg\u00a0×\u00a014');
	assert.equal(plannedLine(f.exercises[1]), 'geplant: 2 Sätze');
	assert.ok(fillPlanned(f.exercises[0]));
	assert.deepEqual(f.exercises[0].sets.map((x) => [x.kg, x.reps]), [['60', '14'], ['60', '14']]);
	assert.equal(fillPlanned(f.exercises[1]), false, 'ohne Vorwert nichts zu füllen');
	assert.deepEqual(f.cardio.map((c) => [c.role, c.phase, c.device, c.minutes, c.plannedMin, c.watts]), [['warm', 'aufwaermen', 'crosstrainer', '', 10, ''], ['main', 'ausdauer', 'rad', '', 30, '']]);
	// Gerät aus der letzten Einheit derselben Routine und Rolle vor tl-cardio-last, mit Datum für „wie am …“
	const hist = [{ template: gk.id, started: '2026-11-20T16:00:00Z', cardio: [{ role: 'main', device: 'laufband_gehen' }] }, { template: 'x', started: '2026-11-25T16:00:00Z', cardio: [{ role: 'main', device: 'rudern' }] }];
	const h = backfillForm({ routine: gk, plan: gkPlan, started: '2026-11-30T16:00:00.000Z', duration_min: 60, cardioLast: { cardio: 'rad' }, exercises: catalog.exercises, history: hist });
	assert.deepEqual(h.cardio.map((c) => [c.device, c.from]), [['', ''], ['laufband_gehen', '2026-11-20T16:00:00Z']]);
	assert.equal(plannedSets(gkPlan), 14);
});

test('Vorbelegung mit Komma wie die übrigen Eingaben (B15): Bearbeiten, Nachtragen, Cardio', () => {
	const srv = clone(server);
	srv.sets[0].kg = 62.5;
	srv.sets[2].kg = 62.5;
	srv.cardio[1] = { id: 'c2', phase: 'ausdauer', device: 'laufband_gehen', minutes: 28, speed_kmh: 5.5, incline_pct: 2.5 };
	const f = serverToForm(srv, catalog);
	assert.deepEqual(f.exercises[0].sets.map((x) => x.kg), ['62,5', '62,5']);
	assert.deepEqual([f.cardio[1].speed_kmh, f.cardio[1].incline_pct], ['5,5', '2,5']);
	assert.deepEqual(buildChanges('s1', f, clone(f), exIdByKey), [], 'Komma ergibt beim Speichern denselben Wert');
	const b = backfillForm({ routine: gk, plan: gkPlan, started: '2026-11-30T16:00:00.000Z', duration_min: 60, last: { bp: [{ kg: 62.5, reps: 12 }] }, exercises: catalog.exercises });
	fillPlanned(b.exercises[0]);
	assert.deepEqual(b.exercises[0].sets.map((x) => x.kg), ['62,5', '62,5']);
	assert.equal(serverToForm(server, catalog).exercises[0].sets[0].kg, '60', 'ganze Zahlen ohne Komma');
});

test('Nachtragen ohne Routine: leeres Formular, Art aus dem Segment', () => {
	const f = backfillForm({ routine: null, kind: 'ausdauer', started: new Date('2026-11-30T07:00:00Z'), duration_min: 45 });
	assert.deepEqual([f.kind, f.tplName, f.exercises, f.cardio, f.started, f.duration_min], ['ausdauer', 'Ausdauer', [], [], '2026-11-30T08:00', '45']);
});

test('Nachtragen speichern: Outbox-Eintrag wie aus dem Studio', () => {
	const f = backfillForm({ routine: gk, plan: gkPlan, started: '2026-11-30T16:00:00.000Z', duration_min: 60, last: { bp: [{ kg: 60, reps: 14 }] }, exercises: catalog.exercises });
	fillPlanned(f.exercises[0]);
	f.cardio[1].minutes = '28';
	f.cardio[1].device = '';
	// ganz leere Übungen und Ausdauer-Einträge fallen weg (L-V06, G20 A) und werden genannt
	const w = withoutEmpty(f);
	assert.equal(w.dropped.length, 7);
	assert.equal(droppedText(w.dropped.length), '7 Einträge ohne Werte werden weggelassen');
	assert.deepEqual(validate(f, Date.UTC(2026, 11, 3), { backfill: true }), {}, 'leere Übungen werden nicht geprüft');
	f.exercises[0].sets.unshift({ ...emptySet('weight_reps'), kg: '30', reps: '10', type: 'warmup' });
	f.shoulder = 2;
	f.rpe = 6;
	const e = buildBackfillEntry(f, { routine: gk, plan: gkPlan, clientId: 'c-nach' });
	assert.equal(e.client_id, 'c-nach');
	assert.equal(e.tplKey, gk.key);
	assert.equal(e.tplId, gk.id);
	assert.deepEqual(
		{ ...e.session },
		{ title: gk.name, kind: 'kraft', phase: '', sets_planned: 14, prep_done: [], started: '2026-11-30T16:00:00.000Z', ended: '2026-11-30T17:00:00.000Z', duration_min: 60, shoulder: 2, shoulder_none: false, rpe: 6, note: '', volume_kg: 60 * 14 * 2 }
	);
	assert.ok(!('plan_trace' in e.session)); // nachgetragen: Abweichungen vom Plan unbekannt
	assert.deepEqual(e.sets.map((x) => [x.key, x.set_no, x.type]), [['bp', 1, 'warmup'], ['bp', 2, ''], ['bp', 3, '']]);
	assert.deepEqual(e.cardio, [{ phase: 'ausdauer', role: 'main', device: '', minutes: 28 }]);

	const none = buildBackfillEntry(backfillForm({ kind: 'ausdauer', started: '2026-11-30T07:00:00.000Z', duration_min: 30 }), { clientId: 'c-2' });
	assert.deepEqual([none.tplKey, none.tplId, none.session.title, none.session.kind, none.session.sets_planned], ['', '', '', 'ausdauer', 0]);
});

test('Prüfung beim Nachtragen: Zukunft, Ende in der Zukunft, Dauer 0', () => {
	const now = Date.UTC(2026, 11, 3, 12, 0);
	const f = backfillForm({ kind: 'kraft', started: '2026-12-03T10:00:00.000Z', duration_min: 60 });
	assert.deepEqual(validate(f, now, { backfill: true }), {});
	assert.equal(validate({ ...f, started: '2026-12-03T13:01' }, now, { backfill: true }).started, 'Liegt in der Zukunft.');
	assert.deepEqual(validate({ ...f, started: '2026-12-03T13:01' }, now), {}, 'Bearbeiten: eine Stunde Toleranz');
	assert.equal(validate({ ...f, started: '2026-12-03T12:30', duration_min: '40' }, now, { backfill: true }).started, 'Endet in der Zukunft.');
	assert.deepEqual(validate({ ...f, started: '2026-12-03T12:30', duration_min: '35' }, now, { backfill: true }), {});
	assert.equal(validate({ ...f, duration_min: '0' }, now, { backfill: true }).duration_min, 'Ganze Minuten zwischen 1 und 600.');
	assert.deepEqual(validate({ ...f, duration_min: '0' }, now), {});
});

test('plan_trace bleibt beim Bearbeiten erhalten: Server nur geänderte Felder, wartender Eintrag unverändert', () => {
	const trace = { v: 1, rv: '2026-11-30 10:00:00.000Z', skip: ['prep'], swaps: [{ item: 'kraft-bp-0', from: 'bp', to: 'gs' }] };
	const orig = serverToForm({ ...server, session: { ...server.session, plan_trace: trace, sets_planned: 14, prep_done: ['ar'] } }, catalog);
	const f = clone(orig);
	f.shoulder = 5;
	f.duration_min = '70';
	const ops = buildChanges('s1', orig, f, exIdByKey);
	const upd = ops.find((o) => o.col === 'sessions');
	assert.deepEqual(Object.keys(upd.data).sort(), ['duration_min', 'ended', 'shoulder']);

	localStorage.clear();
	enqueue({ client_id: 'c-t', tplKey: 'gk', tplId: gk.id, session: { kind: 'kraft', phase: '', started: '2026-11-27T16:00:00.000Z', duration_min: 60, shoulder: 1, note: '', sets_planned: 14, prep_done: ['ar'], plan_trace: trace },
		sets: [{ key: 'gs', set_no: 1, kg: 16, reps: 15 }], cardio: [] });
	const pf = pendingToForm(readOutbox()[0], catalog);
	pf.shoulder = 3;
	pf.exercises[0].sets.push({ id: null, kg: '16', reps: '14' });
	changePending('c-t', (e) => applyToPending(e, pf));
	const saved = readOutbox()[0].session;
	assert.deepEqual(saved.plan_trace, trace);
	assert.deepEqual([saved.shoulder, saved.sets_planned, saved.prep_done], [3, 14, ['ar']]);
	localStorage.clear();
});

test('Nachtragen-Kurzzeile (Einfach 3.3): gleiche Sätze zusammengefasst, je Erfassungsart; vorbelegt nur mit allen Werten', async () => {
	const { setsLine, prefilled } = await import('../../src/lib/edit.js');
	const w = (kg, reps) => ({ kg, reps, seconds: '', type: '' });
	assert.equal(setsLine({ tracking: 'weight_reps', sets: [w('42,5', '12'), w('42.5', '12'), w('42,5', '12')] }), '3 × 42,5\u00a0kg\u00a0×\u00a012');
	assert.equal(setsLine({ tracking: 'weight_reps', sets: [w('40', '12'), w('40', '12'), w('35', '10')] }), '2 × 40\u00a0kg\u00a0×\u00a012 · 35\u00a0kg\u00a0×\u00a010');
	assert.equal(setsLine({ tracking: 'bodyweight', sets: [w('0', '15'), w('0', '15')] }), '2 × 15\u00a0Wdh');
	assert.equal(setsLine({ tracking: 'time', sets: [{ seconds: '45', kg: '0' }, { seconds: '30', kg: '5' }] }), '45\u00a0s · 30\u00a0s + 5\u00a0kg');
	// ohne Werte nie „0 kg × 0“ (sähe vorbelegt aus): „Noch keine Werte“ bzw. je Satz „offen“
	assert.equal(setsLine({ tracking: 'weight_reps', sets: [w('', '')] }), 'Noch keine Werte');
	assert.equal(setsLine({ tracking: 'bodyweight', sets: [w('', ''), w('', '')] }), 'Noch keine Werte');
	assert.equal(setsLine({ tracking: 'time', sets: [{ seconds: '', kg: '' }] }), 'Noch keine Werte');
	assert.equal(setsLine({ tracking: 'weight_reps', sets: [w('40', '12'), w('', '12'), w('', '')] }), '40\u00a0kg\u00a0×\u00a012 · 2 × offen');
	assert.equal(prefilled({ tracking: 'weight_reps', sets: [w('42,5', '12'), w('42,5', '12')] }), true);
	assert.equal(prefilled({ tracking: 'weight_reps', sets: [w('', '')] }), false, 'ohne Vorwert offen');
	assert.equal(prefilled({ tracking: 'weight_reps', sets: [w('40', '12'), w('', '12')] }), false);
	assert.equal(prefilled({ tracking: 'bodyweight', sets: [w('0', '12')] }), true);
	assert.equal(prefilled({ tracking: 'time', sets: [{ seconds: '', kg: '0', reps: '0' }] }), false);
	assert.equal(prefilled({ tracking: 'weight_reps', sets: [] }), false);
});

// Korrektur A3 (Bearbeiten): Der Batch ist ausgeführt, die Antwort fehlt ganz (Status 0). Der zweite Versuch rechnet
// gegen den frisch geladenen Stand und legt den neuen Satz nicht doppelt an.
test('Bearbeiten nach Status 0: zweiter Versuch gegen den frischen Stand, kein doppelter Satz', async () => {
	const db = { sessions: [clone(server.session)], set_logs: clone(server.sets).map((x) => ({ ...x, session: 's1' })), cardio_logs: clone(server.cardio).map((x) => ({ ...x, session: 's1' })) };
	let n = 0;
	const apply = (ops) => {
		for (const o of ops) {
			if (o.op === 'create') db[o.col].push({ ...o.data, id: `n${++n}` });
			else if (o.op === 'delete') db[o.col] = db[o.col].filter((x) => x.id !== o.id);
			else Object.assign(db[o.col].find((x) => x.id === o.id), o.data);
		}
	};
	const saved = pb.collection;
	pb.collection = (col) => ({
		getOne: async (id) => clone(db[col].find((x) => x.id === id)),
		getFullList: async () => clone(db[col])
	});
	try {
		const { form: orig } = await loadServerForm('s1', catalog);
		const f = clone(orig);
		f.exercises[1].sets.push({ ...f.exercises[1].sets[0], id: null, kg: '35', reps: '12' });
		apply(buildChanges('s1', orig, f, exIdByKey)); // ausgeführt, Antwort fehlt
		assert.equal(db.set_logs.length, 4);
		const { form: fresh } = await loadServerForm('s1', catalog);
		apply(buildChanges('s1', fresh, f, exIdByKey)); // zweiter Versuch
		assert.equal(db.set_logs.length, 4);
		assert.equal(db.set_logs.filter((x) => x.exercise === exId('lz')).length, 2);
		// Gegen den alten Stand gerechnet entstünde ein Duplikat (das war der Fehler)
		apply(buildChanges('s1', orig, f, exIdByKey));
		assert.equal(db.set_logs.length, 5);
	} finally {
		pb.collection = saved;
	}
});

test('Satzfehler: leer heißt „fehlt“, außerhalb nennt den Bereich (UX-Prüfung E47)', () => {
	const f = { started: '2026-11-27T10:00', duration_min: 30, exercises: [{ tracking: 'weight_reps', sets: [{ kg: '', reps: '' }, { kg: '2000', reps: '500' }] }], cardio: [] };
	const e = validate(f, Date.UTC(2026, 10, 28));
	assert.equal(e['kg.0.0'], 'Gewicht fehlt');
	assert.equal(e['reps.0.0'], 'Wdh fehlt');
	assert.equal(e['kg.0.1'], 'Gewicht 0–1000 kg');
	assert.equal(e['reps.0.1'], 'Wdh: ganze Zahl 0–200');
});

test('Leseansicht (L-V02): Kopf zählt Arbeitssätze, Liste nur mit Aufwärm- oder Drop-Sätzen, Ausdauer in zwei Zeilen', () => {
	const w = (kg, reps, type = '', rpe = 0) => ({ kg, reps, seconds: '', type, rpe, failure: false });
	const plain = setRows({ tracking: 'weight_reps', sets: [w('60', '12'), w('60', '12'), w('60', '10')] });
	assert.deepEqual([plain.head, plain.rows], ['3 Sätze', null]);
	assert.equal(plain.line, '2 × 60 kg × 12 · 60 kg × 10');
	const mixed = setRows({ tracking: 'weight_reps', sets: [w('40', '10', 'warmup'), w('60', '12', '', 8), w('45', '8', 'drop')] });
	assert.equal(mixed.head, '1 Satz');
	assert.deepEqual(mixed.rows, [
		{ kind: 'warmup', text: 'Aufwärmen 40 kg × 10' },
		{ kind: 'work', text: '60 kg × 12 · 2 in Reserve' },
		{ kind: 'drop', text: '+ Drop 45 kg × 8' }
	]);
	assert.deepEqual(cardioRead({ role: 'warm', phase: 'aufwaermen', device: 'rad', minutes: '8', watts: '125', avg_hr: '119' }), { title: 'Rad · Aufwärmen · 8 min', values: '125 W · Ø Puls 119 /min' });
	assert.equal(cardioRead({ role: 'main', device: 'rad', minutes: '28' }).values, null, 'ohne Werte: „Keine Werte eingetragen“');
});

// ---------- L-E24: Satz ändern und Übung tauschen ----------
import { swapExercise, setErrors, setTileText } from '../../src/lib/edit.js';
import { loadRefOf, volumeFactor } from '../../src/lib/loadRef.js';

test('L-E24: Übung tauschen ändert nur die Übung der Sätze (ein Update je Satz, gleiche IDs, alte Clients unberührt)', () => {
	const original = serverToForm(server, catalog);
	const form = structuredClone(original);
	const i = form.exercises.findIndex((e) => e.key === 'lz');
	const bank = catalog.exercises.find((e) => e.key === 'lh_bank');
	assert.equal(swapExercise(form, i, bank), i);
	assert.equal(form.exercises[i].key, 'lh_bank');
	assert.equal(form.exercises[i].name, 'Bankdrücken (Langhantel)');
	const ops = buildChanges('s1', original, form, exIdByKey).filter((o) => o.col === 'set_logs');
	assert.deepEqual(ops, [{ col: 'set_logs', op: 'update', id: 'l3', data: { set_no: 1, kg: 35, reps: 15, type: '', failure: false, rpe: 0, exercise: exId('lh_bank') } }]);
	// wartender Eintrag: Schlüssel wechselt, set_no bleibt fortlaufend
	const pending = applyToPending({ client_id: 'x', session: {}, sets: [], cardio: [] }, form);
	assert.ok(pending.sets.some((s) => s.key === 'lh_bank' && s.set_no === 1 && s.kg === 35));
});

test('L-E24: Tausch auf eine Übung der Einheit hängt die Sätze an, set_no läuft weiter; gleicher Schlüssel tauscht nicht', () => {
	const form = serverToForm(server, catalog);
	const n = form.exercises.find((e) => e.key === 'bp').sets.length;
	const i = form.exercises.findIndex((e) => e.key === 'lz');
	const at = swapExercise(form, i, catalog.exercises.find((e) => e.key === 'bp'));
	assert.equal(form.exercises.filter((e) => e.key === 'bp').length, 1);
	assert.equal(form.exercises[at].sets.length, n + 1);
	assert.equal(form.exercises.some((e) => e.key === 'lz'), false);
	assert.equal(swapExercise(form, at, catalog.exercises.find((e) => e.key === 'bp')), -1);
	const ops = buildChanges('s1', serverToForm(server, catalog), form, exIdByKey).filter((o) => o.id === 'l3');
	assert.equal(ops[0].data.exercise, exId('bp'));
	assert.equal(ops[0].data.set_no, n + 1);
});

test('Gegenprüfung F3: Tausch übernimmt den Gewichtsbezug der neuen Übung (Volumen mit ihrem Faktor)', () => {
	const form = serverToForm(server, catalog);
	const i = form.exercises.findIndex((e) => e.key === 'lz');
	const db = catalog.exercises.find((e) => loadRefOf(e) === 'per_dumbbell' && !form.exercises.some((x) => x.key === e.key));
	assert.ok(db, 'Kurzhantel-Übung im Katalog');
	const before = form.exercises[i].ref;
	assert.notEqual(before, 'per_dumbbell');
	const vol = (f) => volumeOf({ ...f, exercises: [f.exercises[i]] });
	const v0 = vol(form);
	swapExercise(form, i, db);
	assert.equal(form.exercises[i].ref, 'per_dumbbell');
	assert.equal(vol(form), Math.round((v0 / volumeFactor(before)) * volumeFactor('per_dumbbell')));
});

test('L-E24: Tausch auf eine Zeit-Übung behält Gewicht und Wdh (Erfassung nach den gespeicherten Werten)', () => {
	const form = serverToForm(server, catalog);
	const i = form.exercises.findIndex((e) => e.key === 'lz');
	const plank = catalog.exercises.find((e) => e.tracking === 'time');
	swapExercise(form, i, plank);
	assert.equal(form.exercises[i].tracking, 'weight_reps');
});

test('L-E24/L-V19: „Satz ändern“ nennt Feld und Bereich, Kachel zeigt den Satz kurz', () => {
	assert.deepEqual(setErrors({ kg: '62,5', reps: '9' }, 'weight_reps'), {});
	assert.deepEqual(setErrors({ kg: '1200', reps: 'abc' }, 'weight_reps'), { kg: 'Satzgewicht 0–1000 kg', reps: 'Wdh 0–200' });
	assert.deepEqual(setErrors({ kg: '', reps: '0', seconds: '0' }, 'time'), { seconds: 'Sekunden 1–3600' });
	assert.deepEqual(setErrors({ kg: '', reps: '12' }, 'bodyweight'), {});
	assert.equal(setTileText({ kg: '62,5', reps: '9' }, 'weight_reps'), '62,5 kg × 9');
	assert.equal(setTileText({ kg: '', reps: '' }, 'weight_reps'), 'offen');
});

test('EINHEIT-01: nach dem Speichern eines neuen Satzes löscht das zweite Speichern keine „undefined“-ID', () => {
	const orig = serverToForm(server, catalog);
	const f = clone(orig);
	f.exercises[0].sets.push({ id: null, kg: '60', reps: '12' });
	f.cardio.push({ id: null, phase: 'ausdauer', role: 'haupt', device: 'rad', minutes: '5' });
	assert.equal(buildChanges('s1', orig, f, exIdByKey).filter((o) => o.op === 'create').length, 2);
	// Stand nach dem Speichern als neue Grundlage (ohne Server-IDs der neuen Einträge), dann nur die Notiz ändern
	const again = clone(f);
	again.note = 'neu';
	const ops = buildChanges('s1', f, again, exIdByKey);
	assert.deepEqual(ops.filter((o) => o.op === 'delete'), [], 'kein Löschen ohne ID (der Batch scheiterte daran ganz)');
	// Gegen den frischen Stand am Server (so rechnet die Seite nach einem Create): ersetzt, nichts doppelt
	const fresh = serverToForm({ ...server, sets: [...server.sets, { id: 'l9', exercise: exId('bp'), set_no: 3, kg: 60, reps: 12 }] }, catalog);
	const swap = buildChanges('s1', fresh, again, exIdByKey).filter((o) => o.col === 'set_logs');
	assert.deepEqual(swap.map((o) => [o.op, o.id || o.data.set_no]), [['delete', 'l9'], ['create', 3]]);
});

test('SYNC-08: „Bitte prüfen“ eines wartenden Satzes bleibt beim Bearbeiten, bis sein Wert geändert wird', () => {
	const entry = { client_id: 'c-9', tplKey: 'gk', session: { kind: 'kraft', phase: 'a', started: '2026-11-27T16:00:00.000Z', duration_min: 60, shoulder: 1, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 600, reps: 15, unsure: true }, { key: 'bp', set_no: 2, kg: 60, reps: 15 }], cardio: [] };
	const f = pendingToForm(entry, catalog);
	f.note = 'nur die Notiz';
	assert.deepEqual(applyToPending(entry, f).sets.map((s) => s.unsure), [true, undefined]);
	f.exercises[0].sets[0].kg = '60';
	assert.deepEqual(applyToPending(entry, f).sets.map((s) => s.unsure), [undefined, undefined]);
});

test('Bearbeiten gegen den frischen Stand: am Server inzwischen gelöschter Satz wird neu angelegt statt zu werfen', () => {
	const f = serverToForm(server, catalog);
	const fresh = serverToForm({ ...server, sets: server.sets.filter((s) => s.id !== 'l2'), cardio: server.cardio.filter((c) => c.id !== 'c2') }, catalog);
	const ops = buildChanges('s1', fresh, f, exIdByKey);
	assert.deepEqual(ops.filter((o) => o.col !== 'sessions').map((o) => [o.col, o.op]), [['set_logs', 'create'], ['cardio_logs', 'create']]);
});

test('Bearbeiten am Server: „Bitte prüfen“ fällt mit den korrigierten Werten weg und bleibt bei unveränderten', () => {
	const catalog = { exercises: [{ id: 'e1', key: 'bp', name: 'Beinpresse', kind: 'kraft', tracking: 'weight_reps' }], templates: [] };
	const session = { id: 's1', kind: 'kraft', title: 'K', started: '2026-12-14 11:00:00.000Z', duration_min: 40 };
	const sets = [{ id: 'a', exercise: 'e1', set_no: 1, kg: 600, reps: 15, unsure: true }, { id: 'b', exercise: 'e1', set_no: 2, kg: 60, reps: 15, unsure: false }];
	const load = () => serverToForm({ session, sets, cardio: [] }, catalog);
	const f = load();
	assert.deepEqual(buildChanges('s1', load(), f, { bp: 'e1' }), []);
	f.exercises[0].sets[0].kg = '60';
	const ops = buildChanges('s1', load(), f, { bp: 'e1' }).filter((o) => o.col === 'set_logs');
	assert.equal(ops.length, 1);
	assert.deepEqual([ops[0].id, ops[0].data.kg, ops[0].data.unsure], ['a', 60, false]);
});
