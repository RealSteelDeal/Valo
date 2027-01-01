import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { loadSeed } from '../helpers/seed.js';
import {
	searchExercises, normalizeText, pickerSections, noMatchText, recentKeys, trackingOf, validateExercise, exerciseFromForm, exerciseToForm,
	emptyExerciseForm, saveExercise, archiveExercise, shoulderWarning, SHOULDER_WARNING, KIND_LABELS, newId, swapReps, defaultTarget,
	patternOf, stressOf, stressWarning, PATTERNS, KRAFT_PATTERNS, MULTI_JOINT, trackingLabel, uniqueKeyError
} from '../../src/lib/exercises.js';
import { LEGACY_SHOULDER } from '../../src/lib/coach.js';
import { MUSCLES, MUSCLE_GROUPS, inGroup, muscleSummary, muscleLabel } from '../../src/lib/muscles.js';

const { exercises } = loadSeed();
const own = { id: 'e1', key: 'xabcdefgh.u.u1', name: 'Plank seitlich', kind: 'kraft', muscles: ['bauch'], tracking: 'time', hint: '', user: 'u1', archived: false, alternatives: [] };
const gone = { id: 'e2', key: 'xzzzzzzzz.u.u1', name: 'Ruderzug alt', kind: 'kraft', muscles: ['ruecken_oben'], tracking: '', hint: '', user: 'u1', archived: true, alternatives: [] };
const all = [...exercises, own, gone];
const names = (list) => list.map((e) => e.name);

let calls, failKeys, keyCode;
beforeEach(() => {
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	calls = [];
	failKeys = 0;
	keyCode = 'validation_not_unique';
	pb.collection = (name) => ({
		create: async (d) => {
			calls.push({ op: 'create', name, d });
			if (failKeys-- > 0) {
				const e = new Error('Failed to create record.');
				e.status = 400;
				e.response = { data: { key: { code: keyCode } } };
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

test('Suche im Hinweis nur am Wortanfang: „rad“ findet nicht „Rücken gerade“ (Landkarte 19. 12. 2026)', () => {
	const ex = [
		{ key: 'a', name: 'Liegestütz', kind: 'kraft', hint: 'Körper gerade, Ellbogen nah am Körper' },
		{ key: 'b', name: 'Fahrrad-Crunch', kind: 'kraft', hint: '' },
		{ key: 'c', name: 'Ergometer', kind: 'cardio', hint: 'Rad mit Widerstand' }
	];
	assert.deepEqual(names(searchExercises(ex, { query: 'rad' })), ['Fahrrad-Crunch', 'Ergometer']);
	assert.deepEqual(names(searchExercises(ex, { query: 'gerade' })), ['Liegestütz']);
});

test('Suche in Geräten und Muskeln auch mitten im Wort: „Rack“, „Stange“, „Hantel“, „Barren“ (Gegenprüfung 19. 12. 2026)', () => {
	const hit = (q) => names(searchExercises(all, { query: q }));
	assert.ok(hit('Rack').includes('Kniebeuge (Langhantel)'), 'Ständer (Rack)');
	assert.ok(hit('Stange').some((n) => /Klimmz/.test(n)), 'Klimmzugstange');
	assert.ok(hit('Hantel').includes('Einarmiges Kurzhantelrudern'), 'Kurzhanteln');
	assert.ok(hit('Hantel').length > 20);
	assert.ok(hit('Barren').includes('Dips (Barren)'));
	assert.ok(hit('Rad').length > 0 && !hit('Rad').some((n) => /Liegestütz/.test(n)), '„Rad“ findet keinen Liegestütz');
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

test('L-S06: Suche mit Vorauswahl der Art sucht über alle Arten, passende Treffer oben', () => {
	const bi = all.filter((e) => !e.archived && e.kind === 'kraft' && /bizeps/i.test(e.name));
	assert.ok(bi.length > 0, 'Testdaten haben Bizeps-Übungen');
	const s = pickerSections(all, { uid: 'u1', query: 'bizeps', kind: 'schulter' });
	assert.deepEqual(s.map((x) => x.key), ['more'], 'keine Mobilitätsübung passt, die Kraftübungen stehen unter „Weitere Übungen“');
	assert.equal(s[0].title, 'Weitere Übungen');
	assert.ok(bi.every((e) => s[0].items.some((x) => x.key === e.key)));
	const d = pickerSections(all, { uid: 'u1', query: 'dehnung', kind: 'dehnen', fitTitle: 'Passt zum Block' });
	assert.equal(d[0].key, 'fit');
	assert.equal(d[0].title, 'Passt zum Block');
	assert.ok(d[0].items.every((e) => e.kind === 'dehnen'));
	// Ohne Suchtext bleibt die Vorauswahl ein Filter
	assert.ok(pickerSections(all, { uid: 'u1', kind: 'dehnen' }).flatMap((x) => x.items).every((e) => e.kind === 'dehnen'));
});

test('L-S06: Leerzustand nennt Schreibweise bzw. aktive Filter', () => {
	assert.equal(noMatchText('Bizepz'), 'Keine Übung zu „Bizepz“. Prüfe die Schreibweise.');
	assert.equal(noMatchText('Bizepz', ['Arme', 'Kabel']), 'Keine Übung zu „Bizepz“ mit Filter Arme · Kabel.');
	assert.equal(noMatchText(' ', []), 'Keine Übung mit diesen Filtern.');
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
	assert.equal(KIND_LABELS.schulter, 'Mobilität');
});

test('Eigene Übung prüfen: Name, Muskeln bei Kraft, Erfassung, Länge', () => {
	assert.deepEqual(validateExercise({ ...emptyExerciseForm('Plank 2'), muscles: ['bauch'], pattern: 'rumpf', tracking: 'time' }), {});
	assert.deepEqual(validateExercise(emptyExerciseForm('P')), { name: 'Mindestens 2 Zeichen.', muscles: 'Mindestens einen Muskel wählen', pattern: 'Bewegung wählen' });
	assert.deepEqual(validateExercise({ ...emptyExerciseForm('Dehnung', 'dehnen') }), {}, 'Dehnen ohne Muskeln erlaubt');
	assert.equal(emptyExerciseForm('', 'dehnen').tracking, 'time');
	assert.deepEqual(validateExercise({ ...emptyExerciseForm('Rad', 'cardio'), tracking: '' }), {}, 'Cardio ohne Erfassung');
	const bad = validateExercise({ name: 'Gut', kind: 'yoga', muscles: ['nase'], tracking: 'x', hint: 'a'.repeat(301), steps: 'b'.repeat(301) });
	assert.deepEqual(Object.keys(bad).sort(), ['hint', 'kind', 'muscles', 'steps', 'tracking']);
});

test('Formular ↔ Übung: Ausführung zeilenweise, Muskeln in Katalog-Reihenfolge, Cardio ohne Erfassung', () => {
	const data = exerciseFromForm({ name: ' Plank 2 ', kind: 'kraft', muscles: ['bauch', 'ruecken_unten'], pattern: 'rumpf', stress: ['hand_support'], tracking: 'time', hint: ' Ruhig atmen ', steps: 'Unterarme aufstützen\n\n Körper gerade \n' });
	assert.deepEqual(data, { name: 'Plank 2', kind: 'kraft', muscles: ['ruecken_unten', 'bauch'], primary: 'bauch', pattern: 'rumpf', stress: ['hand_support'], tracking: 'time', hint: 'Ruhig atmen', help: { ausfuehrung: ['Unterarme aufstützen', 'Körper gerade'] } });
	assert.equal(exerciseFromForm({ ...emptyExerciseForm('Rad', 'cardio') }).tracking, '');
	assert.equal(exerciseFromForm(emptyExerciseForm('Ohne')).help, null);
	assert.deepEqual(exerciseToForm({ ...data, user: 'u1' }), { name: 'Plank 2', kind: 'kraft', muscles: data.muscles, primary: 'bauch', pattern: 'rumpf', stress: ['hand_support'], tracking: 'time', gear: null, hint: 'Ruhig atmen', steps: 'Unterarme aufstützen\nKörper gerade' });
});

test('Muster: gesetztes vor der Art, sonst aus der Art; Kraft ohne Muster leer', () => {
	const by = Object.fromEntries(exercises.map((x) => [x.key, x]));
	assert.equal(patternOf(by.lz), 'zug_v');
	assert.equal(patternOf(by.rf), 'schulterpflege', 'Kraft mit Muster Schulterpflege');
	assert.equal(patternOf({ kind: 'schulter' }), 'schulterpflege');
	assert.equal(patternOf({ kind: 'dehnen' }), 'dehnen');
	assert.equal(patternOf({ kind: 'cardio', pattern: '' }), 'cardio');
	assert.equal(patternOf({ kind: 'kraft' }), '');
	assert.equal(patternOf({ kind: 'schulter', pattern: 'rumpf' }), 'rumpf');
	assert.equal(patternOf({ kind: 'kraft', pattern: 'quatsch' }), '');
	assert.equal(PATTERNS.length, 12);
	assert.deepEqual(KRAFT_PATTERNS.map((p) => p.key), ['knie', 'huefte', 'druck_h', 'druck_v', 'zug_h', 'zug_v', 'rumpf', 'arm', 'bein_iso']);
	assert.ok(MULTI_JOINT.every((k) => KRAFT_PATTERNS.some((p) => p.key === k)));
});

test('Belastung: gesetzte Tags plus Ableitung aus dem Namen', () => {
	assert.deepEqual(stressOf({ name: 'Dips am Barren' }), ['dips']);
	assert.deepEqual(stressOf({ name: 'Nackendrücken' }), ['behind_neck']);
	assert.deepEqual(stressOf({ name: 'Überkopfdrücken' }), ['overhead_press']);
	assert.deepEqual(stressOf({ name: 'Ueberkopf mit Kurzhantel' }), ['overhead_press']);
	assert.deepEqual(stressOf({ name: 'Butterfly' }), ['deep_chest_stretch']);
	assert.deepEqual(stressOf({ name: 'Latzug', stress: ['overhead', 'unbekannt'] }), ['overhead']);
	assert.deepEqual(stressOf({ name: 'Butterfly', stress: ['deep_chest_stretch', 'hand_support'] }), ['deep_chest_stretch', 'hand_support']);
	assert.deepEqual(stressOf({ name: 'Reverse Fly an der Maschine', stress: [] }), []);
	assert.deepEqual(stressOf(undefined), []);
});

test('Eigene Übung: Hauptmuskel ab zwei Muskeln, Muster bei Kraft, sonst aus der Art', () => {
	const base = { ...emptyExerciseForm('Seitheben am Kabel'), muscles: ['schultern', 'trizeps'], pattern: 'druck_v' };
	assert.deepEqual(validateExercise({ ...base, primary: 'bizeps' }), { primary: 'Hauptmuskel wählen' });
	assert.deepEqual(validateExercise({ ...base, primary: 'trizeps' }), {});
	assert.deepEqual(validateExercise({ ...base, primary: '', muscles: ['schultern'] }), {}, 'bei genau einem Muskel ist er der Hauptmuskel');
	assert.deepEqual(validateExercise({ ...base, primary: 'schultern', pattern: 'cardio' }), { pattern: 'Bewegung wählen' });
	const d = exerciseFromForm({ ...base, primary: 'schultern', stress: ['overhead_press', 'overhead', 'quatsch', 'overhead'] });
	assert.deepEqual([d.muscles, d.primary, d.pattern, d.stress], [['schultern', 'trizeps'], 'schultern', 'druck_v', ['overhead_press', 'overhead']]);
	// Auswahlreihenfolge bestimmt die Vorgabe, gespeichert wird in Katalog-Reihenfolge
	assert.equal(exerciseFromForm({ ...base, muscles: ['trizeps', 'brust'], primary: '' }).primary, 'trizeps');
	assert.deepEqual(exerciseFromForm({ ...base, muscles: ['trizeps', 'brust'], primary: '' }).muscles, ['brust', 'trizeps']);
	assert.equal(exerciseFromForm({ ...emptyExerciseForm('Mobi', 'schulter'), pattern: 'knie' }).pattern, 'schulterpflege');
	assert.equal(exerciseFromForm(emptyExerciseForm('Dehnen', 'dehnen')).pattern, 'dehnen');
	assert.equal(exerciseFromForm(emptyExerciseForm('Rad', 'cardio')).pattern, 'cardio');
	assert.equal(exerciseToForm({ name: 'Alt', kind: 'kraft', muscles: ['brust', 'trizeps'] }).primary, 'brust', 'alte eigene Übung ohne primary');
});

test('Belastungs-Hinweise aus dem Trainingsprofil: Meiden und Nur Hinweis je Tag', () => {
	const fp = exercises.find((e) => e.key === 'fp');
	// ohne Entscheidung nur die bisherige Meiden-Regel, keine Hinweise
	assert.deepEqual(stressWarning(stressOf(fp), {}), []);
	assert.deepEqual(stressWarning(['overhead_press'], {}, true), ['Achtung: ‚Drücken über Kopf‘ steht in der bisherigen Schulterregel unter ‚Meiden‘.']);
	assert.deepEqual(stressWarning(['overhead_press'], {}, false), [], 'neues Konto ohne Entscheidung');
	const c = { v: 1, restrictions: [LEGACY_SHOULDER] };
	assert.deepEqual(stressWarning(['overhead_press'], c), ['Achtung: ‚Drücken über Kopf‘ steht in deinem Trainingsprofil unter ‚Meiden‘ (Schulter).']);
	const w = stressWarning(stressOf(fp), c);
	assert.equal(w.length, 1);
	assert.match(w[0], /Arm seitlich angehoben und außenrotiert/);
	assert.doesNotMatch(w[0], /Arm über Schulterhöhe/);
	assert.match(w[0], /mit deinem Behandlungsteam klären \(Schulter\)/);
	assert.deepEqual(stressWarning(['overhead_press'], { v: 1, restrictions: [] }), []);
});

test('Schulter-Warnung ohne Sperre', () => {
	for (const n of ['Dips am Barren', 'Nackendrücken', 'Überkopfdrücken', 'Ueberkopf', 'Butterfly']) assert.equal(shoulderWarning(n), SHOULDER_WARNING, n);
	assert.equal(shoulderWarning('Plank'), '');
	// gilt für jedes Konto (auch ohne Einschränkung): keine Aussage über eine eigene Ausschlussliste
	assert.doesNotMatch(SHOULDER_WARNING, /Ausschlussliste|deine/i);
	assert.match(SHOULDER_WARNING, /Behandlungsteam/);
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

test('Gerätefilter: Langhantel & SZ, Ohne Gerät, Kettlebell, Meine Geräte; eigene ohne Angabe', () => {
	const keys = (opts) => searchExercises(all, opts).map((e) => e.key);
	const lh = keys({ gear: 'langhantel' });
	assert.equal(lh.length, 17);
	assert.ok(lh.every((k) => k.startsWith('lh_') || k.startsWith('sz_')));
	const ohne = keys({ gear: 'ohne' });
	assert.equal(ohne.length, 36);
	for (const k of ['lse', 'bd', 'plk', 'db', 'gb', 'dh_hb', 'eg_kniebeuge']) assert.ok(ohne.includes(k), k);
	assert.ok(!ohne.includes(own.key), 'unbekannte Ausrüstung fällt bei „Ohne Gerät“ heraus');
	assert.deepEqual(keys({ gear: 'kettlebell' }).sort(), ['gs', 'kh_farmer', 'kh_rdl', 'kr', 'kt_getup', 'kt_swing']);
	const mine = keys({ gear: 'mine', avail: new Set(['kurzhantel']) });
	assert.ok(mine.includes('kh_hammer') && mine.includes('eg_kniebeuge') && mine.includes(own.key));
	assert.ok(!mine.includes('kh_bank') && !mine.includes('bp'));
	assert.equal(keys({ gear: 'mine', avail: null }).length, keys({}).length, 'ohne Einschränkung alles');
	assert.ok(keys({ gear: 'kabel' }).every((k) => exercises.find((e) => e.key === k).gear.flat().includes('kabel')));
	// Picker-Abschnitte reichen den Filter durch
	const s = pickerSections(all, { uid: 'u1', gear: 'ohne', kind: 'kraft' });
	assert.ok(s.flatMap((x) => x.items).every((e) => Array.isArray(e.gear) && e.gear.length === 0));
});

test('Suche nach Ausrüstung: „band“ findet die 11 Band-Übungen, „kabel ruder“ bleibt eindeutig', () => {
	const band = searchExercises(exercises, { query: 'band' }).map((e) => e.key);
	const withBand = exercises.filter((e) => (e.gear || []).flat().includes('band')).map((e) => e.key);
	assert.equal(withBand.length, 11);
	for (const k of withBand) assert.ok(band.includes(k), k);
	assert.deepEqual(band.filter((k) => !withBand.includes(k)).sort(), ['warm', 'z2'], 'sonst nur „Laufband“');
	assert.deepEqual(names(searchExercises(all, { query: 'kabel ruder' })), ['Rudern am Kabel, neutral']);
	assert.ok(names(searchExercises(all, { query: 'langhantel' })).includes('Bankdrücken (Langhantel)'));
});

test('Eigene Übung: Ausrüstung im Formular – nichts gewählt fehlt, „Ohne Gerät“ = [], unbekannt ist ein Fehler', () => {
	const base = { ...emptyExerciseForm('Wandliegestütz'), muscles: ['brust'], pattern: 'druck_h' };
	assert.equal('gear' in exerciseFromForm(base), false);
	assert.deepEqual(exerciseFromForm({ ...base, gear: [] }).gear, []);
	assert.deepEqual(exerciseFromForm({ ...base, gear: ['band', 'kurzhantel', 'band'] }).gear, ['kurzhantel', 'band']);
	assert.deepEqual(validateExercise({ ...base, gear: ['band'] }), {});
	assert.deepEqual(validateExercise({ ...base, gear: ['hantel'] }), { gear: 'Unbekanntes Gerät' });
	const gs = exercises.find((e) => e.key === 'gs');
	assert.deepEqual(exerciseToForm(gs).gear, ['kurzhantel', 'kettlebell'], 'ODER wird im Formular flach');
	assert.deepEqual(exerciseToForm(exercises.find((e) => e.key === 'lse')).gear, []);
	assert.equal(trackingLabel('bodyweight'), 'Nur Wiederholungen');
});

test('patternFromMuscle: Bewegung aus der Muskelgruppe vorbelegt (L-S10, G)', async () => {
	const { patternFromMuscle } = await import('../../src/lib/exercises.js');
	assert.equal(patternFromMuscle('brust'), 'druck_h');
	assert.equal(patternFromMuscle('ruecken_lat'), 'zug_v');
	assert.equal(patternFromMuscle('schultern'), 'druck_v');
	assert.equal(patternFromMuscle('bauch'), 'rumpf');
	assert.equal(patternFromMuscle('quadrizeps'), 'knie');
	assert.equal(patternFromMuscle('ganzkoerper'), '');
	assert.equal(patternFromMuscle(''), '');
});

test('uniqueKeyError: nur ein vergebener Schlüssel, kein anderer Fehler am Feld `key`', () => {
	const err = (status, code) => ({ status, response: { data: { key: { code } } } });
	assert.equal(uniqueKeyError(err(400, 'validation_not_unique')), true);
	assert.equal(uniqueKeyError(err(400, 'key_owner')), false, 'fremder Schlüssel: neuer Versuch hilft nicht');
	assert.equal(uniqueKeyError(err(500, 'validation_not_unique')), false);
	assert.equal(uniqueKeyError(new Error('Failed to fetch')), false);
});
