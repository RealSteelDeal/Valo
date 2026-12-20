import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { swapSuggestions, swapTargetOk, SWAP_LIMIT } from '../../src/lib/swap.js';
import { stressOf } from '../../src/lib/exercises.js';
import { gearOk, gearAvailable } from '../../src/lib/gear.js';
import { LEGACY_SHOULDER } from '../../src/lib/coach.js';
import { loadSeed } from '../helpers/seed.js';

// Tauschen in der Einheit (Verschlanken V19 b, N23): höchstens drei Vorschläge, nie Meiden, fehlende Geräte, „Lieber nicht“.
const exercises = loadSeed().exercises;
const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
const keys = (r) => r.list.map((x) => x.ex.key);
const NOW = new Date(2026, 11, 2, 12, 0);
const sug = (key, coach = {}, more = {}) => swapSuggestions(byKey[key], { exercises, coach, now: NOW, ...more });

test('Reihenfolge: erst die Alternativen der Übung, dann der Platz (Muster); höchstens drei, nie die Übung selbst', () => {
	assert.equal(SWAP_LIMIT, 3);
	const bp = sug('bp');
	assert.deepEqual(keys(bp).slice(0, 2), byKey.bp.alternatives);
	assert.equal(bp.list.length, 3);
	assert.equal(bp.more, true);
	for (const k of ['bp', 'br', 'lz', 'ru', 'tr', 'bi', 'plk']) {
		const r = sug(k);
		assert.ok(r.list.length <= 3, k);
		assert.ok(!keys(r).includes(k), k);
	}
	// laufende Übung (schon getauscht) fällt über `exclude` heraus
	assert.ok(!keys(sug('bp', {}, { exclude: ['gs'] })).includes('gs'));
	// Mobilität ohne Muster: nur Alternativen (keine) → leer, die Einheit öffnet dann gleich die Suche
	assert.deepEqual(sug('ar').list, []);
	assert.deepEqual(swapSuggestions(null), { list: [], more: false });
});

test('Nie unter den Vorschlägen: gemiedene Belastung, fehlendes Gerät, „Lieber nicht“, im Studio fehlend', () => {
	// Meiden: Schulterregel (Überkopf) → Latzug-Alternativen mit Arm über Schulterhöhe nur als Hinweis, Drücken über Kopf nie
	const avoidOverhead = { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['overhead'], ask: [] }] };
	const lz = sug('lz', avoidOverhead);
	for (const x of lz.list) assert.ok(!stressOf(x.ex).includes('overhead'), x.ex.key);
	// Bestandskonto ohne Entscheidung: Rückfall LEGACY_AVOID gilt auch hier
	const legacy = sug('br', {}, { legacy: true });
	const avoid = new Set(LEGACY_SHOULDER.avoid);
	for (const x of legacy.list) assert.ok(!stressOf(x.ex).some((t) => avoid.has(t)), x.ex.key);
	// „Lieber nicht“ und „fehlt im Studio“
	const dis = sug('bp', { v: 1, prefs: { dislikes: ['gs'] }, missing: ['bst'] });
	assert.ok(!keys(dis).includes('gs') && !keys(dis).includes('bst'));
	assert.equal(dis.list.length, 3, 'der Platz füllt auf');
	// fehlende Geräte: kleines Studio nur mit Kurzhanteln
	const small = { v: 1, equipment: 'studio_klein', gear: ['kurzhantel'] };
	const avail = gearAvailable(small);
	for (const k of ['bp', 'br', 'ru', 'bi']) for (const x of sug(k, small).list) assert.ok(gearOk(x.ex, avail), `${k} → ${x.ex.key}`);
});

test('Klären: Übung mit offener Frage nur mit Markierung „Mit Behandlungsteam klären: …“, hinter den übrigen', () => {
	const ask = { v: 1, restrictions: [{ area: 'knie', side: '', kind: 'chronisch', avoid: [], ask: ['deep_knee'] }] };
	const r = sug('bp', ask);
	assert.equal(r.list.length, 3);
	for (const x of r.list) {
		const asks = stressOf(x.ex).includes('deep_knee');
		assert.equal(!!x.flag, asks, x.ex.key);
		if (asks) assert.match(x.flag.text, /^Mit Behandlungsteam klären: /);
	}
	// Goblet-Squat (tiefe Kniebeugung) ist Alternative, steht aber hinter der Alternative ohne Frage
	const i = keys(r).indexOf('gs');
	assert.ok(i === -1 || i > keys(r).indexOf('bst'));
	// ohne Einschränkung keine Markierung
	assert.ok(sug('bp').list.every((x) => x.flag === null));
});

test('Zuhause mit wenigen Geräten: nur Übungen ohne Gerät; reicht es nicht, weniger Zeilen bzw. keine (dann gleich die Suche)', () => {
	const home = { v: 1, equipment: 'zuhause', gear: [] };
	const avail = gearAvailable(home);
	const bp = sug('bp', home);
	assert.equal(bp.list.length, 3);
	for (const x of bp.list) assert.ok(gearOk(x.ex, avail), x.ex.key);
	assert.ok(sug('ru', home).list.length < 3, 'Rudern: weniger als drei');
	assert.deepEqual(keys(sug('lz', home)), [], 'Latzug: ohne Band und Stange nichts Gleichwertiges');
	// mit Band kommt der Latzug am Band dazu
	assert.deepEqual(keys(sug('lz', { v: 1, equipment: 'zuhause', gear: ['band'] })), ['ba_latzug']);
});

test('Rein: keine Netz-, Push- oder Körperdaten; „Was fällt schwer?“ wirkt hier nicht', () => {
	const src = readFileSync(new URL('../../src/lib/swap.js', import.meta.url), 'utf8');
	assert.doesNotMatch(src, /from '\.\/(pb|push|localNotify|health|stats|ease)\.js'/);
	assert.doesNotMatch(src, /easeOf|bodyAuto|profile|body_log/);
});

test('Gesperrtes Trainingsprofil: keine Vorschläge (der Picker öffnet gleich die Suche mit dem Hinweis zum Entsperren)', () => {
	assert.deepEqual(sug('bp', {}, { locked: true }), { list: [], more: false });
	assert.deepEqual(sug('lz', {}, { locked: true, legacy: true }), { list: [], more: false });
});

test('Übungen, die in der Einheit ohnehin noch dran sind, schlägt der Tausch nicht vor (G); die Liste füllt auf', () => {
	const free = keys(sug('bp'));
	assert.ok(free.length === 3);
	// die ersten beiden Vorschläge stehen schon in der Einheit (z. B. Supersatz-Partner, späterer Block)
	const inSession = ['bp', free[0], free[1], 'lz', 'br'];
	const r = sug('bp', {}, { exclude: inSession });
	for (const k of inSession) assert.ok(!keys(r).includes(k), k);
	assert.equal(r.list.length, 3, 'aus dem Platz aufgefüllt');
});

// Hinweis nach 2× gleichem Tausch (20. 12. 2026): bietet die Übung nur an, wenn sie auch ein Vorschlag sein dürfte
test('swapTargetOk: nie gemieden, „Lieber nicht“, mit Klären-Frage, schon in der Einheit, archiviert oder bei gesperrtem Profil', () => {
	const ok = (to, coach = {}, more = {}) => swapTargetOk(byKey.lz, to, { exercises, coach, ...more });
	assert.equal(ok('kz'), true);
	assert.equal(ok('lz'), false, 'nie die Übung selbst');
	assert.equal(ok('gibt-es-nicht'), false);
	assert.equal(ok('kz', {}, { exclude: ['kz'] }), false, 'schon in der Einheit');
	assert.equal(ok('kz', {}, { locked: true }), false, 'gesperrtes Profil');
	assert.equal(ok('kz', { v: 1, prefs: { dislikes: ['kz'] } }), false, 'Lieber nicht');
	const tags = stressOf(byKey.kz);
	assert.ok(tags.length, 'kz trägt Belastungs-Tags');
	assert.equal(ok('kz', { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: [tags[0]], ask: [] }] }), false, 'gemieden');
	assert.equal(ok('kz', { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: [], ask: [tags[0]] }] }), false, 'Klären-Frage');
	assert.equal(ok('kz', {}, { avail: new Set() }), gearOk(byKey.kz, new Set()), 'Heute ohne Studio: nur mit Ausrüstung');
	assert.equal(swapTargetOk(byKey.lz, { ...byKey.kz, archived: true }.key, { exercises: exercises.map((e) => (e.key === 'kz' ? { ...e, archived: true } : e)) }), false, 'archiviert');
});
