import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { easeOf, bodyAuto, isFloor, easeLine, easeWhy, floorReason, FLOOR_KEYS, BMI_AUTO, NO_EASE } from '../../src/lib/ease.js';
import { sourceOf } from '../../src/lib/sources.js';
import { stressOf } from '../../src/lib/exercises.js';
import { loadSeed } from '../helpers/seed.js';

const { exercises } = loadSeed();
const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
// 170 cm: 86,4 kg = BMI 29,9; 86,7 kg = BMI 30,0. Taille 83 cm = 0,49 der Größe, 85 cm = 0,5.
const P = (kg) => ({ height_cm: 170, weight_kg: kg });

test('bodyAuto: BMI < 30 nichts, ≥ 30 ohne Taille ja, Gegenprobe Taille/Größe < 0,5 nein, ≥ 0,5 ja, ohne Gewicht oder Größe nichts', () => {
	assert.equal(BMI_AUTO, 30);
	assert.equal(bodyAuto(P(86.4)), false, 'BMI 29,9');
	assert.equal(bodyAuto(P(86.7)), true, 'BMI 30,0');
	assert.equal(bodyAuto(P(86.7), [{ date: '2026-12-01', waist: 83 }]), false, 'Taille/Größe 0,49');
	assert.equal(bodyAuto(P(86.7), [{ date: '2026-12-01', waist: 85 }]), true, 'Taille/Größe 0,5');
	assert.equal(bodyAuto(P(130), [{ date: '2026-12-01', waist: 80 }]), false, 'Gegenprobe auch über BMI 35 (A24)');
	assert.equal(bodyAuto({ weight_kg: 120 }), false, 'ohne Größe');
	assert.equal(bodyAuto({ height_cm: 170 }), false, 'ohne Gewicht');
	assert.equal(bodyAuto({}), false);
	// Gewicht aus dem neuesten Eintrag im Körper-Tab vor dem Profil, Taille aus dem neuesten Eintrag mit Taille
	assert.equal(bodyAuto(P(70), [{ date: '2026-11-01', kg: 60 }, { date: '2026-12-01', kg: 90 }]), true);
	assert.equal(bodyAuto(P(95), [{ date: '2026-12-01', kg: 80 }]), false);
	assert.equal(bodyAuto(P(95), [{ date: '2026-10-01', waist: 80 }, { date: '2026-12-01', waist: 100 }]), true);
});

test('easeOf: false nie, true immer (unabhängig vom BMI), fehlt = Automatik; Einschränkung mit Stoßbelastung → Rad (A13)', () => {
	assert.deepEqual(easeOf({}), { floor: '', impact: '', auto: false, open: ['floor', 'impact'] });
	assert.deepEqual(easeOf({ profile: P(86.7) }), { floor: 'auto', impact: 'auto', auto: true, open: ['floor', 'impact'] });
	assert.deepEqual(easeOf({ coach: { prefs: { floor: false, impact: false } }, profile: P(120) }), { floor: '', impact: '', auto: false, open: [] });
	assert.deepEqual(easeOf({ coach: { prefs: { floor: true } }, profile: P(60) }), { floor: 'own', impact: '', auto: false, open: ['impact'] });
	assert.deepEqual(easeOf({ coach: { prefs: { floor: true, impact: false } }, profile: P(120) }), { floor: 'own', impact: '', auto: false, open: [] });
	assert.deepEqual(easeOf({ coach: { prefs: { floor: false } }, profile: P(120) }), { floor: '', impact: 'auto', auto: true, open: ['impact'] });
	// Grabstein behält das Opt-out (A15)
	assert.equal(easeOf({ coach: { v: 1, cleared: true, restrictions: [], prefs: { floor: false, impact: false } }, profile: P(120) }).auto, false);
	const knee = { area: 'knie', side: '', kind: 'chronisch', avoid: [], ask: ['impact'] };
	assert.equal(easeOf({ coach: { restrictions: [knee] } }).impact, 'restriction');
	assert.equal(easeOf({ coach: { restrictions: [{ ...knee, ask: [], avoid: ['impact'] }], prefs: { impact: false } } }).impact, 'restriction', 'eigene Gesundheitsangabe, nur Vorbelegung');
	assert.equal(easeOf({ coach: { restrictions: [knee], prefs: { impact: true } } }).impact, 'own');
	assert.equal(easeOf({ coach: { restrictions: [knee] } }).floor, '');
	assert.deepEqual(NO_EASE, { floor: '', impact: '', auto: false, open: [] });
});

test('isFloor: Bodenliste oder Stütz auf den Händen (A14: kr); eigene Übungen nur über hand_support', () => {
	for (const k of FLOOR_KEYS) assert.ok(byKey[k], `${k} im Katalog`);
	for (const k of ['gb', 'bd', 'db', 'plk', 'lse', 'kr']) assert.equal(isFloor(byKey[k]), true, k);
	for (const k of ['bp', 'lz', 'br', 'ru', 'hy', 'pp', 'gs', 'rmb', 'warm', 'z2']) assert.equal(isFloor(byKey[k]), false, k);
	assert.ok(stressOf(byKey.kr).includes('hand_support'));
	assert.equal(isFloor({ key: 'x12345678.u.u1', name: 'Eigene', kind: 'kraft', stress: ['hand_support'] }), true);
	assert.equal(isFloor({ key: 'x12345678.u.u1', name: 'Eigene am Boden', kind: 'kraft', stress: [] }), false);
	assert.equal(isFloor(null), false);
});

test('Texte: neutral, ohne Körperwerte; Gründe einmal am Ende; „Warum?“ mit geprüften Quellen', () => {
	assert.equal(easeLine({ floor: 'auto' }), 'Übungen ohne Boden zuerst, weil BMI\u00a0≥\u00a030');
	assert.equal(easeLine({ floor: 'auto', cardio: 'auto' }), 'Übungen ohne Boden zuerst · Rad statt Laufband laufen, weil BMI\u00a0≥\u00a030');
	assert.equal(easeLine({ floor: 'own', cardio: 'auto' }), 'Übungen ohne Boden zuerst (deine Angabe) · Rad statt Laufband laufen, weil BMI\u00a0≥\u00a030');
	assert.equal(easeLine({ cardio: 'restriction' }), 'Rad statt Laufband laufen (wegen deiner Einschränkung)');
	assert.equal(easeLine({}), '');
	const auto = easeWhy({ floor: 'auto', cardio: 'auto' });
	assert.deepEqual(auto.sources, [61, 63, 70, 66, 'G']);
	for (const s of auto.sources) if (typeof s === 'number') assert.ok(sourceOf(s), `Quelle ${s}`);
	assert.ok(auto.lines.some((l) => /fällt keine Übung weg/.test(l)));
	// Ebene 2: zuerst, was die App erkannt und geändert hat, dann die Grundlage
	assert.equal(auto.lines[0], 'Aus Gewicht und Größe ergibt sich ein BMI ab 30. Deshalb stehen Übungen ohne Boden vorn und ist Rad vorgewählt.');
	assert.match(auto.lines[1], /fällt keine Übung weg/);
	assert.equal(easeWhy({ floor: 'auto' }).lines[0], 'Aus Gewicht und Größe ergibt sich ein BMI ab 30. Deshalb stehen Übungen ohne Boden vorn.');
	assert.equal(easeWhy({ cardio: 'auto' }).lines[0], 'Aus Gewicht und Größe ergibt sich ein BMI ab 30. Deshalb ist Rad vorgewählt.');
	assert.equal(floorReason('auto').text, 'Gewählt statt einer Übung am Boden', 'Ursache steht in der Kopfzeile, kein Fachwort');
	assert.ok(auto.lines.some((l) => /Taille/.test(l) && /35/.test(l)), 'Gegenprobe und Grenze 35 (A24)');
	assert.deepEqual(easeWhy({ floor: 'own' }).sources, ['eigen', 'G']);
	assert.deepEqual(floorReason('auto').sources, [61, 'G']);
	assert.deepEqual(floorReason('own').sources, ['eigen']);
	const all = JSON.stringify([auto, easeWhy({ floor: 'own', cardio: 'restriction' }), floorReason('auto'), floorReason('own'), easeLine({ floor: 'auto', cardio: 'auto' })]);
	assert.doesNotMatch(all, /adipös|Adipositas|übergewicht|dick|schwer(er)? Mensch|zu schwer/i, 'nicht stigmatisierend');
	assert.doesNotMatch(all, /\d+[,.]\d+ ?kg|\bkg\b/, 'keine Körperwerte');
});

test('Datenschutz: Mitteilungen, CSV und Health kennen ease, BMI und „Was fällt schwer?“ nicht', () => {
	for (const f of ['push.js', 'localNotify.js', 'stats.js', 'health.js']) {
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8');
		assert.doesNotMatch(src, /ease\.js|easeOf|bodyAuto|\bbmi\b|prefs\.floor|prefs\.impact|isFloor/i, f);
	}
});
