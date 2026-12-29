import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pb } from '../../src/lib/pb.js';
import {
	bodyMore, validMore, validGoal, mergeMore, goalUpdate, syncGoalStart, markSeen, checkDef, addDef, hideMeasure, showMeasure,
	formMeasures, hiddenMeasures, usedDefs, withMoreEntry, withoutMoreEntry, moreSeries, moreCsvColumns, saveMoreEntry, updateMore,
	deleteDay, newDefKey, fieldLabel, ownDefs, ownValues, MORE_UNITS, HIDEABLE, moreValue
} from '../../src/lib/bodyMore.js';
import { bodyCsv, bodyLog, saveEntry, inputValue, measureValue } from '../../src/lib/body.js';
import { DEVICE_KEYS, clearAccountData } from '../../src/lib/account.js';
import { pageSource } from '../helpers/pageSource.js';

// Zwischenziele (P4-4): Start und gesehene Zwischenziele in users.body_more.goal (Konzept koerper-p4.md 3.3).

const src = (p) => readFile(new URL(`../../src/${p}`, import.meta.url), 'utf8');

beforeEach(() => {
	localStorage.clear();
	pb.collection = () => ({ update: async () => { throw new Error('offline'); }, getOne: async () => { throw new Error('offline'); } });
});

const G = { kg: 76, start: 82.4, from: '2026-12-05', seen: [] };

test('validMore: Grundform, goal geprüft, eigene Messwerte und unbekannte Schlüssel bleiben (P4-3)', () => {
	assert.deepEqual(validMore(null), { v: 1, defs: [], hide: [], log: [] });
	assert.deepEqual(validMore([]), { v: 1, defs: [], hide: [], log: [] });
	const later = { v: 1, defs: [{ key: 'uabc123', label: 'Wade', unit: 'cm', min: 20, max: 60 }], hide: ['chest'], log: [{ date: '2026-12-01', v: { uabc123: 38 } }], neu: 1, goal: G };
	assert.deepEqual(validMore(later), later);
	assert.equal(validMore({ goal: { ...G, kg: 10 } }).goal, undefined, 'Ziel außerhalb 30–250 kg');
	assert.equal(validMore({ goal: { ...G, from: '5.12.2026' } }).goal, undefined);
	assert.equal(validMore({ goal: { ...G, start: '82' } }).goal, undefined);
	assert.deepEqual(validGoal({ ...G, seen: [80, 80, 'x', 78.123] }).seen, [80, 78.12]);
	assert.deepEqual(validGoal({ kg: 76, start: 82.4, from: '2026-12-05' }).seen, []);
});

test('goalUpdate: neues Ziel = neuer Start aus Ø 7 Tage, gleiches Ziel behält ihn, ohne Ziel entfällt goal', () => {
	const log = [{ date: '2026-12-01', kg: 83 }, { date: '2026-12-04', kg: 82 }];
	const now = new Date(2026, 11, 5, 9);
	assert.deepEqual(goalUpdate(null, { goalKg: 76, log, profileKg: 90, now }), { kg: 76, start: 82.5, from: '2026-12-05', seen: [] });
	assert.equal(goalUpdate(G, { goalKg: 76, log, now }), undefined, 'gleiches Ziel: nichts schreiben');
	// Abweichung: anderes Gerät, älterer Client oder Onboarding hat das Ziel geändert
	assert.deepEqual(goalUpdate({ ...G, seen: [80] }, { goalKg: 74, log, now }), { kg: 74, start: 82.5, from: '2026-12-05', seen: [] });
	assert.equal(goalUpdate(G, { goalKg: null, log, now }), null, 'Ziel gelöscht: goal entfällt');
	assert.equal(goalUpdate(null, { goalKg: null, log, now }), undefined);
	// ohne Gewichtseintrag das Profilgewicht, ohne beides wartet es
	assert.equal(goalUpdate(null, { goalKg: 76, log: [], profileKg: 84, now }).start, 84);
	assert.equal(goalUpdate(null, { goalKg: 76, log: [], profileKg: null, now }), undefined);
	assert.equal(goalUpdate(G, { goalKg: 70, log: [], profileKg: null, now }), null, 'alter Start zu anderem Ziel fällt weg');
});

test('syncGoalStart und markSeen: lokal zuerst, offline gemerkt, gesehen nur einmal', () => {
	const log = [{ date: '2026-12-04', kg: 82.4 }];
	assert.equal(syncGoalStart({ goalKg: 76, log, now: new Date(2026, 11, 5) }), true);
	assert.deepEqual(bodyMore.get().goal, { kg: 76, start: 82.4, from: '2026-12-05', seen: [] });
	assert.equal(bodyMore.pending(), true);
	assert.equal(syncGoalStart({ goalKg: 76, log, now: new Date(2026, 11, 9) }), false, 'zweiter Aufruf ändert nichts');
	markSeen([80]);
	markSeen([80]);
	assert.deepEqual(bodyMore.get().goal.seen, [80]);
	assert.equal(syncGoalStart({ goalKg: null, log }), true);
	assert.equal(bodyMore.get().goal, undefined);
});

test('mergeMore: goal vom Gerät mit Änderung, sonst Serverstand; eigene Messwerte des Servers bleiben', () => {
	const base = validMore({ goal: G });
	const local = validMore({ goal: { ...G, seen: [80] } });
	const server = validMore({ defs: [{ key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 }], log: [{ date: '2026-12-02', v: { uwade01: 38 } }], goal: G });
	const out = mergeMore(base, local, server);
	assert.deepEqual(out.goal.seen, [80]);
	assert.deepEqual(out.defs, server.defs, 'P4-3-Daten eines anderen Geräts gehen nicht verloren');
	assert.deepEqual(out.log, server.log);
	// hier unverändert: Server gewinnt (anderes Gerät hat ein neues Ziel gesetzt)
	const other = validMore({ goal: { kg: 74, start: 81, from: '2026-12-06', seen: [] } });
	assert.deepEqual(mergeMore(base, base, other).goal, other.goal);
	// beide haben zum selben Start Verschiedenes gesehen: zusammen
	const both = mergeMore(base, local, validMore({ goal: { ...G, seen: [78] } }));
	assert.deepEqual([...both.goal.seen].sort(), [78, 80]);
	// hier entfernt (Ziel gelöscht): entfällt
	assert.equal(mergeMore(base, validMore({}), server).goal, undefined);
});

test('Abgleich: hochgeladen wird zusammengeführt, ohne Messwerte des Servers zu verlieren', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	const server = { body_more: { v: 1, defs: [{ key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 }], hide: [], log: [] } };
	const sent = [];
	pb.collection = () => ({
		getOne: async () => server,
		update: async (_id, d) => { sent.push(d); Object.assign(server, d); return server; }
	});
	syncGoalStart({ goalKg: 76, log: [{ date: '2026-12-04', kg: 82 }], now: new Date(2026, 11, 5) });
	await bodyMore.sync();
	assert.equal(sent.length, 1);
	assert.deepEqual(sent[0].body_more.defs, [{ key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 }]);
	assert.deepEqual(sent[0].body_more.goal, { kg: 76, start: 82, from: '2026-12-05', seen: [] });
	assert.equal(bodyMore.pending(), false);
	delete pb.authStore.isValid;
	pb.authStore.clear();
});

test('Kontodaten, Seiteneffekt-Import im Layout, nie in Mitteilungen, CSV, Health oder Push', async () => {
	assert.equal(DEVICE_KEYS.has('tl-body_more'), false);
	localStorage.setItem('tl-body_more', JSON.stringify({ value: { goal: G }, dirty: true }));
	clearAccountData();
	assert.equal(localStorage.getItem('tl-body_more'), null);
	assert.match(await src('routes/+layout.svelte'), /import '\$lib\/bodyMore';/);
	for (const f of ['lib/push.js', 'lib/localNotify.js', 'lib/health.js', 'lib/stats.js', 'service-worker.js']) {
		const s = await src(f);
		for (const word of ['body_more', 'bodyMore', 'milestone', 'Zwischenziel']) assert.equal(s.includes(word), false, `${f} enthält ${word}`);
	}
	const csv = bodyCsv([{ date: '2026-12-01', kg: 82 }]);
	assert.equal(/Zwischenziel|Start|goal/i.test(csv), false);
});

// ---------- Eigene Messwerte (P4-3, Konzept koerper-p4.md 3.2) ----------

const WADE = { key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 };
const HALS = { key: 'uhals01', label: 'Hals', unit: 'cm', min: 25, max: 60 };
const more = (o = {}) => validMore({ defs: [WADE], ...o });
let seq = 0;
const rand = () => ((seq++ * 7) % 36) / 36;

test('validMore: Definitionen, ausgeblendete Standardwerte und Tageswerte geprüft', () => {
	const v = validMore({
		defs: [WADE, { ...WADE, label: 'doppelt' }, { key: 'x', label: 'Kein Schlüssel', unit: 'cm', min: 0, max: 1 }, { ...HALS, unit: '/min' },
			{ ...HALS, key: 'uhals02', min: 60, max: 25 }, { ...HALS, key: 'uhals03', label: '' }, { ...HALS, key: 'uhals04', label: 'x'.repeat(31) },
			{ ...HALS, key: 'uhals05', max: 10001 }, { ...HALS, key: 'uhals06', label: '  Nacken  ', off: true, neu: 1 }],
		hide: ['kg', 'waist', 'waist', 'zeh', 'fat'],
		log: [
			{ date: '2026-12-02', v: { uwade01: 38.44, uhals06: 99, fremd: 3 } },
			{ date: '2026-12-01', v: { uwade01: '37,5' } },
			{ date: '2026-12-03', v: { uwade01: 5 } },
			{ date: '3.12.2026', v: { uwade01: 38 } }
		]
	});
	// Ohne gültigen Schlüssel und doppelte Schlüssel fallen weg; fremde (Einheit, Bereich, Name unbekannt) bleiben unverändert
	assert.deepEqual(v.defs.map((d) => d.key), ['uwade01', 'uhals01', 'uhals02', 'uhals03', 'uhals04', 'uhals05', 'uhals06']);
	assert.deepEqual(v.defs[1], { ...HALS, unit: '/min' }, 'fremd: unverändert');
	assert.deepEqual(ownDefs(v).map((d) => d.key), ['uwade01', 'uhals06'], 'angezeigt nur, was dieser Stand kennt');
	assert.deepEqual(v.defs[6], { ...HALS, key: 'uhals06', label: 'Nacken', off: true, neu: 1 }, 'getrimmt, unbekannte Schlüssel bleiben');
	assert.deepEqual(v.hide, ['waist', 'zeh', 'fat'], 'Gewicht nie ausgeblendet, unbekannte Standardwerte bleiben');
	assert.deepEqual(v.log, [{ date: '2026-12-02', v: { uwade01: 38.4, fremd: 3 } }], 'bekannte: Text, außerhalb des Bereichs und leere Tage fallen weg; unbekannte bleiben');
	assert.equal(HIDEABLE.includes('kg'), false);
	assert.deepEqual(MORE_UNITS, ['cm', 'mm', 'kg', '%', '']);
});

test('checkDef: Name doppelt (auch gegen Standard), Bereich, höchstens 8 aktiv und 20 insgesamt', () => {
	const m = more();
	assert.deepEqual(checkDef(m, { label: 'Hals', unit: 'cm', min: '25', max: '60' }).def, { label: 'Hals', unit: 'cm', min: 25, max: 60 });
	assert.equal(checkDef(m, { label: '', unit: 'cm', min: '1', max: '2' }).errors.label, 'Bitte einen Namen eingeben.');
	assert.equal(checkDef(m, { label: 'taille', unit: 'cm', min: '1', max: '2' }).errors.label, '„taille“ gibt es schon.');
	assert.equal(checkDef(m, { label: 'GEWICHT', unit: 'kg', min: '1', max: '2' }).errors.label, '„GEWICHT“ gibt es schon.');
	assert.equal(checkDef(m, { label: ' wade ', unit: 'cm', min: '1', max: '2' }).errors.label, '„wade“ gibt es schon.');
	assert.equal(checkDef(m, { label: 'x'.repeat(31), unit: 'cm', min: '1', max: '2' }).errors.label, 'Höchstens 30 Zeichen.');
	assert.equal(checkDef(m, { label: 'Hals', unit: '/min', min: '1', max: '2' }).errors.unit, 'Bitte eine Einheit wählen.');
	assert.deepEqual(checkDef(m, { label: 'Hals', unit: 'cm', min: '', max: '10001' }).errors, { min: 'Bitte einen Wert eingeben (0–10\u00a0000).', max: 'Bitte 0–10\u00a0000.' }, 'leer sagt, dass ein Wert fehlt');
	assert.equal(checkDef(m, { label: 'Hals', unit: 'cm', min: ' ', max: '-1' }).errors.max, 'Bitte 0–10\u00a0000.');
	assert.equal(checkDef(m, { label: 'Hals', unit: 'cm', min: '60', max: '25' }).errors.max, 'Muss größer sein als „Von“.');
	assert.equal(checkDef(m, { label: 'Hals', unit: 'cm', min: '30', max: '30' }).errors.max, 'Muss größer sein als „Von“.');
	assert.deepEqual(checkDef(m, { label: 'Gelenk', unit: '', min: '0', max: '10' }).errors, {}, 'ohne Einheit');
	// 8 aktive: kein neuer, 20 insgesamt: auch kein neuer
	const eight = validMore({ defs: Array.from({ length: 8 }, (_, i) => ({ ...HALS, key: `uaaaa0${i}`, label: `M${i}` })) });
	assert.match(checkDef(eight, { label: 'Neu', unit: 'cm', min: '1', max: '2' }).errors.label, /Höchstens 8/);
	const twenty = validMore({ defs: Array.from({ length: 20 }, (_, i) => ({ ...HALS, key: `ub${String(i).padStart(5, '0')}`, label: `M${i}`, off: i > 3 || undefined })) });
	assert.match(checkDef(twenty, { label: 'Neu', unit: 'cm', min: '1', max: '2' }).errors.label, /Höchstens 20/);
});

test('addDef: neuer Schlüssel, ausgeblendeter gleichen Namens kommt mit seinen Werten zurück', () => {
	const m = more({ log: [{ date: '2026-12-01', v: { uwade01: 38 } }] });
	const r = addDef(m, { label: 'Hals', unit: 'cm', min: '25', max: '60' }, rand);
	assert.match(r.key, /^u[a-z0-9]{6}$/);
	assert.equal(r.revived, false);
	assert.deepEqual(r.more.defs.at(-1), { key: r.key, label: 'Hals', unit: 'cm', min: 25, max: 60 });
	assert.notEqual(newDefKey({ defs: [{ key: 'uaaaaaa' }] }, () => 0), 'uaaaaaa');
	assert.ok(addDef(m, { label: 'Wade', unit: 'cm', min: '1', max: '2' }).errors.label);
	const off = hideMeasure(m, 'uwade01');
	assert.equal(off.defs[0].off, true);
	assert.deepEqual(off.log, m.log, 'Ausblenden behält die Werte');
	const back = addDef(off, { label: 'WADE', unit: 'mm', min: '0', max: '1' });
	assert.deepEqual(back, { more: { ...off, defs: [WADE] }, key: 'uwade01', revived: true });
	// ausgeblendeter Standardwert gleichen Namens: zurückgeholt statt „gibt es schon“
	const std = hideMeasure(m, 'chest');
	assert.equal(checkDef(std, { label: 'Brust' }).revive.key, 'chest');
	assert.deepEqual(addDef(std, { label: 'Brust' }).more.hide, []);
});

test('Ausblenden: Gewicht nie, Standard über hide, eigene über off; Formular und Liste der ausgeblendeten', () => {
	let m = more({ defs: [WADE, HALS] });
	assert.deepEqual(formMeasures(m).map((x) => x.key), ['fat', 'waist', 'chest', 'arm', 'hip', 'thigh', 'uwade01', 'uhals01']);
	assert.deepEqual(hideMeasure(m, 'kg'), { ...m, defs: m.defs }, 'Gewicht bleibt');
	m = hideMeasure(hideMeasure(m, 'waist'), 'uhals01');
	assert.deepEqual(formMeasures(m).map((x) => x.key), ['fat', 'chest', 'arm', 'hip', 'thigh', 'uwade01']);
	assert.deepEqual(hiddenMeasures(m).map((x) => [x.key, x.own]), [['waist', false], ['uhals01', true]]);
	m = showMeasure(showMeasure(m, 'waist'), 'uhals01');
	assert.deepEqual(hiddenMeasures(m), []);
	assert.equal('off' in m.defs[1], false);
	// Wieder zeigen nur unter 8 aktiven
	const nine = validMore({ defs: [...Array.from({ length: 8 }, (_, i) => ({ ...HALS, key: `uaaaa0${i}`, label: `M${i}` })), { ...WADE, off: true }] });
	assert.equal(showMeasure(nine, 'uwade01'), nine);
});

test('withMoreEntry: setzen, leer entfernt, ungültig ändert nichts, Tag ohne Wert entfällt', () => {
	let m = more({ defs: [WADE, HALS] });
	m = withMoreEntry(m, '2026-12-02', { uwade01: '38,5', uhals01: '36' });
	m = withMoreEntry(m, '2026-12-01', { uwade01: 38 });
	assert.deepEqual(m.log, [{ date: '2026-12-01', v: { uwade01: 38 } }, { date: '2026-12-02', v: { uwade01: 38.5, uhals01: 36 } }]);
	assert.equal(withMoreEntry(m, '2026-12-02', { uwade01: '90' }), m, 'außerhalb des Bereichs');
	m = withMoreEntry(m, '2026-12-02', { uhals01: '' });
	assert.deepEqual(m.log[1], { date: '2026-12-02', v: { uwade01: 38.5 } });
	m = withMoreEntry(m, '2026-12-01', { uwade01: '' });
	assert.deepEqual(m.log.map((e) => e.date), ['2026-12-02'], 'leerer Tag entfällt');
	assert.deepEqual(moreSeries(m, 'uwade01'), [{ date: '2026-12-02', value: 38.5 }]);
	assert.deepEqual(withoutMoreEntry(m, '2026-12-02').log, []);
	assert.deepEqual(usedDefs(hideMeasure(m, 'uwade01')).map((d) => d.key), ['uwade01'], 'Verlauf auch für ausgeblendete mit Werten');
});

test('mergeMore: zwei Geräte, Löschen eines Werts, off bleibt, defs je Schlüssel', () => {
	const base = more({ defs: [WADE, HALS], log: [{ date: '2026-12-01', v: { uwade01: 38, uhals01: 36 } }] });
	// hier: Hals am 1. gelöscht, neuer Messwert und Wert am 2.
	const local = withMoreEntry(withMoreEntry({ ...base, defs: [...base.defs, { ...HALS, key: 'uarm001', label: 'Unterarm' }] }, '2026-12-01', { uhals01: '' }), '2026-12-02', { uarm001: 30 });
	// anderes Gerät: Wade am 1. geändert, Wade ausgeblendet, eigener neuer Messwert, Taille ausgeblendet
	const server = validMore({ ...base, defs: [{ ...WADE, off: true }, HALS, { ...HALS, key: 'uknie01', label: 'Knie' }], hide: ['waist'], log: [{ date: '2026-12-01', v: { uwade01: 38.5, uhals01: 36 } }, { date: '2026-12-03', v: { uknie01: 40 } }] });
	const out = validMore(mergeMore(base, local, server));
	assert.deepEqual(out.defs.map((d) => [d.key, !!d.off]), [['uwade01', true], ['uhals01', false], ['uknie01', false], ['uarm001', false]], 'off vom Server bleibt, beide neuen da');
	assert.deepEqual(out.hide, ['waist']);
	assert.deepEqual(out.log, [
		{ date: '2026-12-01', v: { uwade01: 38.5 } },
		{ date: '2026-12-02', v: { uarm001: 30 } },
		{ date: '2026-12-03', v: { uknie01: 40 } }
	]);
	// hier geändert gewinnt: Wade hier ausgeblendet, Server unverändert
	const hid = validMore(mergeMore(base, hideMeasure(base, 'uwade01'), base));
	assert.equal(hid.defs[0].off, true);
	// hide hier geändert gilt
	assert.deepEqual(validMore(mergeMore(base, hideMeasure(base, 'chest'), server)).hide, ['chest']);
	// goal vom Gerät mit Änderung bleibt (P4-4)
	const g = validMore(mergeMore(base, { ...base, goal: G }, server));
	assert.deepEqual(g.goal, G);
});

test('Körper-CSV: eigene Messwerte als Spalten am Ende, Anlagereihenfolge, ausgeblendete nur mit Werten', () => {
	const m = more({ defs: [WADE, { ...HALS, unit: '' }, { ...HALS, key: 'uknie01', label: 'Knie', off: true }, { ...HALS, key: 'ufrei01', label: 'Frei', off: true }],
		log: [{ date: '2026-11-30', v: { uwade01: 38.5, uknie01: 40 } }] });
	const cols = moreCsvColumns(m);
	assert.deepEqual(cols.map((c) => c.head), ['Wade (cm)', 'Hals', 'Knie (cm)']);
	const csv = bodyCsv([{ date: '2026-12-01', kg: 80 }], { columns: cols, log: m.log }).split('\r\n');
	assert.equal(csv[0], 'Datum;Gewicht (kg);Körperfett (%);Taille (cm);Brust (cm);Oberarm (cm);Hüfte (cm);Oberschenkel (cm);Wade (cm);Hals;Knie (cm)');
	assert.equal(csv[1], '2026-11-30;;;;;;;;38,5;;40');
	assert.equal(csv[2], '2026-12-01;80;;;;;;;;;');
	assert.equal(bodyCsv([{ date: '2026-12-01', kg: 80 }]).split('\r\n')[0].split(';').length, 8, 'ohne eigene wie bisher');
	assert.equal(fieldLabel({ label: 'Gelenk', unit: '' }), 'Gelenk');
});

test('Löschen eines Tages leert beide Felder (body_log und body_more.log), lokal zuerst', () => {
	updateMore(() => more({ defs: [WADE, HALS] }));
	saveEntry('2026-12-02', { kg: '80', waist: '90' });
	saveEntry('2026-12-03', { kg: '79,8' });
	saveMoreEntry('2026-12-02', { uwade01: '38' });
	saveMoreEntry('2026-12-04', { uhals01: '36' });
	const r = deleteDay('2026-12-02');
	assert.deepEqual(r.log, [{ date: '2026-12-03', kg: 79.8 }]);
	assert.deepEqual(r.more.log, [{ date: '2026-12-04', v: { uhals01: 36 } }]);
	assert.deepEqual(bodyLog.get(), r.log);
	assert.deepEqual(bodyMore.get().log, r.more.log);
	assert.equal(bodyLog.pending() && bodyMore.pending(), true, 'beide warten offline auf den Abgleich');
	// Tag nur mit eigenen Werten
	assert.deepEqual(deleteDay('2026-12-04').more.log, []);
	// body_log bleibt im Format unverändert (ältere Clients): keine Schlüssel eigener Messwerte
	assert.equal(JSON.stringify(bodyLog.get()).includes('uwade01'), false);
});

test('Vorwärts verträglich: Messwert, Werte und Ausblendung eines neueren Clients überstehen Prüfung und Abgleich', () => {
	// neuerer Client: Einheit „ml“, langer Name, neuer Standardwert `neck` ausgeblendet, unbekannter Schlüssel je Tag
	const ML = { key: 'uarml01', label: 'Arm links', unit: 'ml', min: 0, max: 5000, color: 'blau' };
	const LONG = { key: 'ulang01', label: 'x'.repeat(40), unit: 'cm', min: 0, max: 100 };
	const server = { v: 1, defs: [WADE, ML, LONG], hide: ['neck', 'waist'], log: [{ date: '2026-12-01', v: { uwade01: 38, uarml01: 1200, ulang01: 50, neu: 'x' } }] };
	const v = validMore(server);
	assert.deepEqual(v.defs, server.defs);
	assert.deepEqual(v.hide, ['neck', 'waist']);
	assert.deepEqual(v.log, server.log);
	// dieser Stand zeigt nur, was er kennt, und rechnet nichts mit fremden Werten
	assert.deepEqual(formMeasures(v).map((x) => x.key), ['fat', 'chest', 'arm', 'hip', 'thigh', 'uwade01']);
	assert.deepEqual(usedDefs(v).map((x) => x.key), ['uwade01']);
	assert.deepEqual(moreCsvColumns(v).map((c) => c.head), ['Wade (cm)']);
	assert.deepEqual(ownValues(v, v.log[0].v), { uwade01: 38 });
	assert.equal(checkDef(v, { label: 'arm links', unit: 'cm', min: '1', max: '2' }).errors.label, '„arm links“ gibt es schon.', 'Name auch gegen fremde');
	// hier einen Wert am selben Tag ändern: fremde Werte des Tags bleiben
	const local = withMoreEntry(v, '2026-12-01', { uwade01: '39', uarml01: '5' });
	assert.deepEqual(local.log[0].v, { uwade01: 39, uarml01: 1200, ulang01: 50, neu: 'x' });
	// Abgleich wie im userField: base, local und server normalisiert, dann zusammengeführt und wieder normalisiert
	const out = validMore(mergeMore(validMore(server), validMore(hideMeasure(local, 'chest')), validMore(server)));
	assert.deepEqual(out.defs, server.defs);
	assert.deepEqual(out.hide, ['neck', 'waist', 'chest']);
	assert.deepEqual(out.log, [{ date: '2026-12-01', v: { uwade01: 39, uarml01: 1200, ulang01: 50, neu: 'x' } }]);
	// ein neuer eigener Schlüssel kollidiert nicht mit fremden
	assert.equal(newDefKey(v, () => 0) !== 'uarml01', true);
});

test('Körper-CSV: Namen mit Trennzeichen und Anführungszeichen stehen in einer Zelle', () => {
	const m = more({ defs: [{ ...WADE, label: 'Wade; links' }, { ...HALS, label: 'Hals "oben"' }], log: [{ date: '2026-12-01', v: { uwade01: 38, uhals01: 36 } }] });
	const lines = bodyCsv([], { columns: moreCsvColumns(m), log: m.log }).split('\r\n');
	assert.equal(lines[0], 'Datum;Gewicht (kg);Körperfett (%);Taille (cm);Brust (cm);Oberarm (cm);Hüfte (cm);Oberschenkel (cm);"Wade; links (cm)";"Hals ""oben"" (cm)"');
	assert.equal(lines[1], '2026-12-01;;;;;;;;38;36');
	// gleich viele Spalten in Kopf und Zeile, wenn man die Anführungszeichen beachtet
	const cols = (l) => l.match(/("([^"]|"")*"|[^;]*)(;|$)/g).filter(Boolean).length;
	assert.equal(cols(lines[0]), cols(lines[1]));
});

test('Tag löschen: ein Feld ohne den Tag bleibt unberührt (kein Upload ohne Änderung; gesperrt in userFieldSecret.test.js)', () => {
	updateMore(() => more({ defs: [WADE] }));
	saveMoreEntry('2026-12-04', { uwade01: '38' });
	saveEntry('2026-12-05', { kg: '80' });
	// body_log kennt den 4. nicht: nur body_more ändert sich
	const before = JSON.stringify(bodyLog.get());
	assert.deepEqual(deleteDay('2026-12-04').more.log, []);
	assert.equal(JSON.stringify(bodyLog.get()), before);
});

// Korrektur A2: Werte ab 1000 verlieren beim Bearbeiten nichts. Die Vorbelegung kommt ohne Tausendertrenner, und auch
// „1 500“ (de-AT mit geschütztem Leerzeichen) liest die Prüfung als 1500 statt 1.
test('eigener Messwert ab 1000 übersteht Bearbeiten unverändert', () => {
	const def = { key: 'uschrit', label: 'Schritte', unit: '', min: 0, max: 10000 };
	assert.equal(moreValue(def, '1 500'), 1500);
	assert.equal(moreValue(def, '1\u00a0500'), 1500);
	assert.equal(moreValue(def, '1\u202f500,5'), 1500.5);
	assert.equal(inputValue(1500), '1500');
	assert.equal(inputValue(88.5), '88,5');
	assert.equal(inputValue(undefined), '');
	assert.equal(moreValue(def, inputValue(1500)), 1500);
	assert.equal(measureValue('kg', inputValue(88.5)), 88.5);
	assert.equal(measureValue('kg', '1 00'), 100);
	let more = validMore({ v: 1, defs: [def], log: [{ date: '2026-12-01', v: { uschrit: 1500 } }] });
	more = withMoreEntry(more, '2026-12-01', { uschrit: inputValue(1500) });
	assert.equal(more.log[0].v.uschrit, 1500);
	// Die Seite belegt das Bearbeiten-Sheet über inputValue vor, nicht über die Anzeige mit Tausendertrenner
	const page = pageSource('koerper');
	assert.match(page, /inputValue\(day\.own\[d\.key\]\)/);
	assert.doesNotMatch(page, /day\.own\[d\.key\] != null \? fmt\(/);
});
