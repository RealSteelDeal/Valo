import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MEDIA_ITEMS, sequenceCreditLine, creditLine, bounceFrame, FRAME_MS, FADE_MS } from '../../src/lib/media.js';
import { volumeFactor, setsVolume, loadRefOf } from '../../src/lib/loadRef.js';
import { volumeOf, formExercise, validate, backfillForm } from '../../src/lib/edit.js';
import { exerciseSeries, toCsv, CSV_HEADER } from '../../src/lib/stats.js';
import { splitFields } from '../../src/lib/cardio.js';
import { prefillDevice, lastRoleDevice } from '../../src/lib/sections.js';
import { holdRounds, holdRoundLabel, holdLeft } from '../../src/lib/hold.js';
import { breakHold, LONG_BREAK_DAYS } from '../../src/lib/data.js';
import { validateActivity, activityFromForm, activityToForm, activityLine, newActivityForm } from '../../src/lib/activity.js';
import { MAP_KEYS } from '../../src/lib/liveMerge.js';
import { sessionProgress } from '../../src/lib/progress.js';
import { buildSteps } from '../../src/lib/steps.js';
import { TONES } from '../../src/lib/sound.js';
import { loadSeed } from '../helpers/seed.js';
import { einheitSource } from '../helpers/einheitSource.js';

const catalog = loadSeed();
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), 'utf8');

test('Bildfolge (18. 12. 2026, Variante B): hin und zurück, 0,6 s je Stellung, weich überblendet; Kurz-Nachweis wechselt nicht je Bild', () => {
	assert.equal(FRAME_MS, 600);
	assert.ok(FADE_MS > 0 && FADE_MS < FRAME_MS);
	const run = (count, steps) => { let i = 0, d = 1; const out = [i]; for (let k = 0; k < steps; k++) { [i, d] = bounceFrame(i, count, d); out.push(i); } return out; };
	assert.deepEqual(run(3, 6), [0, 1, 2, 1, 0, 1, 2], 'nie von 3 direkt auf 1');
	assert.deepEqual(run(2, 3), [0, 1, 0, 1]);
	assert.deepEqual(bounceFrame(0, 1), [0, 1]);
	assert.deepEqual(bounceFrame(5, 3, 1), [1, -1], 'außerhalb: vom letzten Bild zurück');
	// Hackenschmidt: nur Bild 1 nach Everkinetic – die Zeile nennt das einmal für die Folge
	assert.equal(sequenceCreditLine(MEDIA_ITEMS.ma_hack), 'Bild: Bryl Lim (Workout Guide), Bild 1 nach Everkinetic (Greg Priday) · CC BY-SA 4.0 · Farben geändert');
	// Einzelbild bzw. alle Bilder gleich: wie der Nachweis des einen Bilds
	assert.equal(sequenceCreditLine(MEDIA_ITEMS.ar), creditLine(MEDIA_ITEMS.ar, MEDIA_ITEMS.ar.frames[0]));
	const media = src('lib/ExerciseMedia.svelte');
	assert.match(media, /reducedMotion\(\)/, 'reduzierte Bewegung: kein Abspielen');
	assert.match(media, /visibilitychange/, 'im Hintergrund ruht die Schleife');
	assert.match(media, /Anhalten: Bildfolge/);
	assert.doesNotMatch(media, /kein automatisches Abspielen/);
});

test('L-E35: außerhalb der Einheit Link „Alle Bildnachweise“ mit Anker, in der Einheit Text ohne Link', () => {
	const media = src('lib/ExerciseMedia.svelte');
	assert.match(media, /href="\/einstellungen\/bildnachweise#m-\{choice\.dir\}">Alle Bildnachweise<\/a>/);
	assert.match(media, /Alle Bildnachweise: Einstellungen, Hilfe und Info/);
	assert.match(media, /!== '\/einheit'/);
});

test('L-E06: Volumen bei „je Hantel“ ×2 in Einheit, Bearbeiten und Verlauf; CSV-Spalte „Bezug“', () => {
	assert.equal(volumeFactor('per_dumbbell'), 2);
	for (const r of ['total', 'added', 'assist', 'plain', undefined]) assert.equal(volumeFactor(r), 1);
	assert.equal(setsVolume([{ kg: 16, reps: 10 }, { kg: 16, reps: NaN }], 2), 320);
	const kh = catalog.exercises.find((e) => e.key === 'kc');
	assert.equal(loadRefOf(kh), 'per_dumbbell');
	const ex = { ...formExercise(kh), sets: [{ kg: '16', reps: '10', type: '' }, { kg: '8', reps: '10', type: 'warmup' }] };
	assert.equal(ex.ref, 'per_dumbbell');
	assert.equal(volumeOf({ exercises: [ex] }), 320, 'beide Hanteln, ohne Aufwärmsatz');
	// alter Entwurf ohne `ref`: wie bisher
	assert.equal(volumeOf({ exercises: [{ ...ex, ref: undefined }] }), 160);
	const entries = [{ started: '2026-12-01T17:00:00Z', sets: [{ key: 'kc', set_no: 1, kg: 16, reps: 10, type: '' }], cardio: [] }];
	assert.equal(exerciseSeries(entries, 'kc', 'weight_reps', 2)[0].volume, 320);
	assert.equal(exerciseSeries(entries, 'kc', 'weight_reps')[0].volume, 160);
	assert.deepEqual(CSV_HEADER.slice(-4), ['Bezug', 'kcal', 'Höhenmeter', 'Stockwerke']);
	const csv = toCsv([{ ...entries[0], name: 'Kraft', phase: '', shoulder: 0, pending: false }], catalog.exercises).split('\r\n');
	assert.equal(csv[1].split(';').at(-4), 'kg je Hantel');
	assert.match(einheitSource(), /volumeFactor\(loadRefOf\(exByKey\[x\.key\]/);
	assert.match(src('lib/PlateSheet.svelte'), /Scheiben je Hantel/);
	assert.match(src('lib/PlateSheet.svelte'), /An jedem Ende/);
	assert.match(src('lib/PlateSheet.svelte'), /Griff der Hantel/);
});

test('L-E18, ersetzt 18. 12. 2026: feste Hauptwerte je Gerät statt der zuletzt genutzten, Rest hinter „Weitere Werte“', () => {
	assert.deepEqual(splitFields('crosstrainer', {}), { shown: ['incline_pct', 'level'], more: ['spm', 'watts', 'distance_km'] });
	// eingetragene Werte bleiben immer sichtbar
	assert.deepEqual(splitFields('crosstrainer', { distance_km: '3,2' }).shown, ['incline_pct', 'level', 'distance_km']);
});

test('L-E18: Gerät vorbelegt wie beim Nachtragen (Routine und Rolle, tl-cardio-last, zuletzt genutzt)', () => {
	const warm = { id: 'w', block: 'warm', type: 'timer' };
	const history = [
		{ template: 'r1', started: '2026-12-01T10:00:00Z', cardio: [{ role: 'warm', device: 'rad' }] },
		{ template: 'r2', started: '2026-12-05T10:00:00Z', cardio: [{ role: 'warm', device: 'stepper' }] }
	];
	assert.deepEqual(prefillDevice(warm, { routineId: 'r1', history, last: { warm: 'rudern' } }), { device: 'rad', from: '2026-12-01T10:00:00Z' });
	assert.equal(prefillDevice(warm, { routineId: 'r9', history, last: { warm: 'rudern' } }).device, 'rudern');
	assert.equal(prefillDevice(warm, { routineId: 'r9', history, last: {} }).device, 'stepper');
	assert.equal(lastRoleDevice(history, 'main'), '');
	// Vorgabe des Blocks geht vor
	assert.equal(prefillDevice({ ...warm, cardio: { activity: 'crosstrainer' } }, { routineId: 'r1', history }).device, 'crosstrainer');
	// Nachtragen nutzt dieselbe Reihenfolge
	const routine = { id: 'r9', name: 'X', kind: 'ausdauer', blocks: [{ id: 'warm', items: [{ ...warm, key: 'warm', name: 'Aufwärmen', seconds: 600 }] }] };
	const form = backfillForm({ routine, plan: routine, kind: 'ausdauer', started: new Date('2026-12-10T10:00:00Z'), duration_min: 30, exercises: catalog.exercises, history });
	assert.equal(form.cardio[0].device, 'stepper');
	assert.equal(form.cardio[0].minutes, '');
});

test('L-E40: Minuten beim Nachtragen leer, Speichern ohne Minuten fragt am Feld', () => {
	const form = { started: '2026-12-10T10:00', duration_min: '40', exercises: [], cardio: [{ device: 'laufen', minutes: '', plannedMin: 40, avg_hr: '142' }] };
	const err = validate(form, Date.parse('2026-12-10T12:00:00Z'), { backfill: true });
	assert.equal(err['minutes.0'], 'Wie viele Minuten warst du unterwegs? Geplant waren 40\u00a0min.');
});

test('L-E40: Ø Puls bei sonstigen Aktivitäten (30–230 /min), 0 = keine Angabe', () => {
	assert.equal(newActivityForm().avg_hr, '');
	const base = { type: 'laufen', started: '2026-12-10T10:00', duration_min: '40', km: '', avg_hr: '142', intensity: 'mittel', note: '' };
	const now = Date.parse('2026-12-10T12:00:00Z');
	assert.deepEqual(validateActivity(base, now), {});
	assert.equal(validateActivity({ ...base, avg_hr: '20' }, now).avg_hr, 'Puls 30–230 /min');
	assert.equal(validateActivity({ ...base, avg_hr: '' }, now).avg_hr, undefined);
	assert.equal(activityFromForm(base).avg_hr, 142);
	assert.equal(activityFromForm({ ...base, avg_hr: '' }).avg_hr, 0);
	assert.equal(activityToForm({ ...activityFromForm(base) }).avg_hr, '142');
	assert.equal(activityLine({ duration_min: 40, intensity: 'mittel', km: 0, avg_hr: 142 }), '40\u00a0min · mittel · Ø Puls 142');
	// Mitteilungen und Health lesen den Puls der Aktivität nie
	for (const f of ['lib/push.js', 'lib/health.js']) assert.doesNotMatch(src(f), /avg_hr/);
	assert.doesNotMatch(src('lib/localNotify.js'), /avg_hr/);
	// CSV-Zeile der Aktivität mit Puls, ohne Pulsquelle
	const line = toCsv([], catalog.exercises, [{ started: '2026-12-10T10:00:00Z', type: 'laufen', duration: 40, avg_hr: 142, km: 0, intensity: 'mittel' }]).split('\r\n')[1].split(';');
	assert.equal(line[CSV_HEADER.indexOf('Ø Puls')], '142');
	assert.ok(!CSV_HEADER.some((h) => /quelle/i.test(h)));
});

test('L-E27: Halte-Timer je Seite, Haken danach; „Rest weglassen“ lässt Erledigtes stehen', () => {
	const it = { id: 'h', hold: 30, side: true, sets: 1 };
	assert.equal(holdRounds(it), 2);
	assert.deepEqual([0, 1].map((r) => holdRoundLabel(it, r)), ['Seite 1', 'Seite 2']);
	assert.equal(holdRounds({ hold: 30, sets: 1 }), 1);
	assert.equal(holdRoundLabel({ hold: 30, sets: 1 }, 0), '');
	assert.equal(holdRoundLabel({ hold: 30, sets: 2 }, 1), 'Runde 2');
	assert.equal(holdRounds({ reps: '10', sets: 2 }), 0, 'ohne Haltezeit kein Timer');
	assert.equal(holdLeft(0, 30, 12_100), 18);
	assert.equal(holdLeft(0, 30, 40_000), 0);
	assert.ok(TONES.hold.length === 1 && TONES.hold[0].gain < TONES.end[0].gain, 'Signal vom Pausenende in klein');
	assert.ok(MAP_KEYS.has('omit'), 'weggelassener Rest geht mit der laufenden Einheit');
	// Fortschritt: weggelassener Rest zählt nicht mehr, Erledigtes bleibt
	const blocks = [{ id: 'dehnen', name: 'Dehnen', items: [{ id: 'd1', type: 'check', sets: 1, hold: 30, side: true }, { id: 'd2', type: 'check', sets: 1, hold: 30 }] }];
	const steps = buildSteps(blocks);
	const open = sessionProgress(steps, { checks: { d1: true } });
	const left = sessionProgress(steps, { checks: { d1: true }, omit: { d2: true } });
	assert.ok(open.pct < 1);
	assert.equal(left.pct, 1);
	const page = src('routes/einheit/+page.svelte');
	assert.match(page, /'Rest weglassen'/);
	assert.match(page, /WORD_NOT_DONE/);
	assert.match(page, /<HoldTimer /);
});

test('L-E38: nach über 14 Tagen Pause nicht steigern, erst mit dem letzten Gewicht', () => {
	assert.equal(LONG_BREAK_DAYS, 14);
	const h = { from: 60, kg: 62.5, pct: 4, reps: 10 };
	assert.equal(breakHold(h, 14), h);
	assert.deepEqual(breakHold(h, 21), { ...h, type: 'hold', kg: 60, weeks: 3 });
	assert.equal(breakHold(h, 18).weeks, 2, 'volle Wochen');
	// Rückstufung und Gegengewicht bleiben unberührt (kein prozentuales Zurücksetzen ohne Quelle)
	assert.equal(breakHold({ ...h, type: 'down' }, 30).type, 'down');
	assert.equal(breakHold({ ...h, assisted: true }, 30).type, undefined);
	assert.match(src('routes/einheit/+page.svelte'), /Nach \$\{h\.weeks\} Wochen Pause: erst mit/);
	assert.match(src('routes/einheit/+page.svelte'), /allgemeines Trainingswissen, nicht fachlich geprüft/);
});

test('Wortliste (Gegenprüfung F11): „Sätze je Muskelgruppe“, nie „Sätze je Gruppe“ in Texten der App', async () => {
	const { readdirSync, readFileSync: read } = await import('node:fs');
	const root = new URL('../../src/', import.meta.url);
	const files = readdirSync(root, { recursive: true }).filter((f) => /\.(js|svelte)$/.test(f));
	const hits = [];
	for (const f of files) {
		const lines = read(new URL(f, root), 'utf8').split('\n');
		lines.forEach((l, i) => { if (/je Gruppe und Woche|pro Woche je Gruppe|['"`>]Sätze je Gruppe/.test(l) && !/^\s*(\/\/|\*|<!--)/.test(l)) hits.push(`${f}:${i + 1}`); });
	}
	assert.deepEqual(hits, []);
});
