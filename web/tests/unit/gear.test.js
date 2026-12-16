import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GEAR, GEAR_KEYS, HOME_GEAR, validGear, gearOf, gearOk, gearAvailable, ownGear, gearText, gearShortText, gearKeys, gearMatches, gearMissing, missingText, GEAR_FILTERS } from '../../src/lib/gear.js';
import { loadSeed } from '../helpers/seed.js';

const { exercises } = loadSeed();
const by = Object.fromEntries(exercises.map((e) => [e.key, e]));

test('GEAR: 12 Keys, Kabel und Maschine nicht für zuhause', () => {
	assert.equal(GEAR.length, 12);
	assert.equal(new Set(GEAR_KEYS).size, 12);
	assert.deepEqual(GEAR_KEYS.filter((k) => !HOME_GEAR.includes(k)), ['kabel', 'maschine']);
});

test('validGear: Strings, ODER-Listen, Unbekanntes fällt weg, kein Array = unbekannt', () => {
	assert.deepEqual(validGear(['langhantel', 'bank']), ['langhantel', 'bank']);
	assert.deepEqual(validGear([['kurzhantel', 'kettlebell']]), [['kurzhantel', 'kettlebell']]);
	assert.deepEqual(validGear(['hantel', 'band', 'band']), ['band']);
	assert.deepEqual(validGear([['kurzhantel', 'hantel']]), ['kurzhantel'], 'ODER mit einem Eintrag wird zum String');
	assert.deepEqual(validGear([['x', 'y']]), []);
	assert.deepEqual(validGear([]), []);
	for (const v of [null, undefined, 'band', {}, 3]) assert.equal(validGear(v), null);
	assert.equal(gearOf({}), null);
	assert.deepEqual(gearKeys(by.gs), ['kurzhantel', 'kettlebell']);
	assert.deepEqual(gearKeys({}), []);
});

test('gearOk: UND, ODER, ohne Gerät, unbekannt und alles verfügbar', () => {
	const kh = new Set(['kurzhantel']);
	assert.equal(gearOk(by.kh_bank, kh), false, 'Kurzhantel-Bankdrücken braucht eine Bank');
	assert.equal(gearOk(by.kh_bank, new Set(['kurzhantel', 'bank'])), true);
	assert.equal(gearOk(by.gs, new Set(['kettlebell'])), true, 'Goblet mit Kettlebell');
	assert.equal(gearOk(by.gs, new Set(['band'])), false);
	assert.equal(gearOk(by.lse, new Set()), true, '[] geht immer');
	assert.equal(gearOk({ key: 'x1', gear: undefined }, new Set()), true, 'unbekannt = machbar');
	assert.equal(gearOk(by.bp, null), true, 'null = alles da');
	assert.equal(gearOk(by.warm, new Set()), true);
});

test('gearAvailable: Studio alles, kleines Studio erst mit Antwort, zuhause ohne Antwort nur ohne Gerät', () => {
	assert.equal(gearAvailable(null), null);
	assert.equal(gearAvailable({}), null);
	assert.equal(gearAvailable({ equipment: 'studio' }), null);
	assert.equal(gearAvailable({ equipment: 'studio', gear: ['band'] }), null, 'Antwort bleibt, wirkt aber nicht');
	assert.equal(gearAvailable({ equipment: 'studio_klein' }), null);
	assert.deepEqual([...gearAvailable({ equipment: 'studio_klein', gear: ['kurzhantel', 'kabel'] })], ['kurzhantel', 'kabel']);
	assert.deepEqual([...gearAvailable({ equipment: 'zuhause' })], []);
	assert.deepEqual([...gearAvailable({ equipment: 'zuhause', gear: ['band', 'raumschiff'] })], ['band']);
	assert.deepEqual([...gearAvailable({ equipment: 'zuhause', gear: ['kurzhantel', 'kabel', 'maschine', 'band'] })], ['kurzhantel', 'band'], 'Kabelzug und Maschinen aus einem früheren „Kleines Studio“ zählen zuhause nicht');
	assert.equal(ownGear({ equipment: 'studio' }), false);
	assert.equal(ownGear({ equipment: 'zuhause' }), true);
	assert.equal(ownGear({ equipment: 'studio_klein' }), true);
	assert.equal(ownGear(null), false);
});

test('gearText und gearShortText', () => {
	assert.equal(gearText(by.gs), 'Kurzhanteln oder Kettlebell');
	assert.equal(gearText(by.lse), 'ohne Gerät');
	assert.equal(gearText(by.lh_bank), 'Langhantel, Hantelbank, Ständer (Rack)');
	assert.equal(gearText({}), '');
	assert.equal(gearShortText(by.gs), 'Kurzhantel/Kettlebell');
	assert.equal(gearShortText(by.lh_bank), 'Langhantel');
	assert.equal(gearShortText(by.lse), 'ohne Gerät');
	assert.equal(gearShortText({}), '');
});

test('gearMatches: Meine Geräte, Ohne Gerät, je Gerät; Unbekanntes nur bei „mine“', () => {
	const own = { key: 'x1', gear: undefined };
	const avail = new Set(['kurzhantel']);
	assert.equal(gearMatches(own, 'mine', avail), true);
	assert.equal(gearMatches(own, 'ohne'), false);
	assert.equal(gearMatches(own, 'band'), false);
	assert.equal(gearMatches(by.kh_hammer, 'mine', avail), true);
	assert.equal(gearMatches(by.kh_bank, 'mine', avail), false);
	assert.equal(gearMatches(by.lse, 'ohne'), true);
	assert.equal(gearMatches(by.gs, 'kettlebell'), true, 'ODER-Gruppe zählt');
	assert.equal(gearMatches(by.sz_curl, 'langhantel'), true, 'Langhantel & SZ');
	assert.equal(gearMatches(by.bp, ''), true);
	assert.ok(GEAR_FILTERS.every((f) => f.label));
});

test('gearMissing und missingText', () => {
	const none = new Set();
	assert.deepEqual(gearMissing(by.ba_latzug, none), ['band']);
	assert.equal(missingText(gearMissing(by.ba_latzug, none)), 'Widerstandsband');
	assert.equal(missingText(gearMissing(by.gs, none)), 'Kurzhanteln oder Kettlebell');
	assert.equal(missingText(gearMissing(by.kh_bank, new Set(['kurzhantel']))), 'Hantelbank');
	assert.deepEqual(gearMissing(by.kh_bank, null), []);
	assert.deepEqual(gearMissing({}, none), []);
});

test('Gerätenamen: eine Quelle für Filter und Formular (L-S10)', async () => {
	const { GEAR_FILTERS, gearName } = await import('../../src/lib/gear.js');
	const byKey = Object.fromEntries(GEAR_FILTERS.map((f) => [f.key, f.label]));
	for (const k of ['kurzhantel', 'band', 'stange', 'kabel', 'maschine']) assert.equal(byKey[k], gearName(k));
	assert.deepEqual(['kurzhantel', 'stange', 'kabel', 'maschine', 'band'].map(gearName), ['Kurzhantel', 'Klimmzugstange', 'Kabelzug', 'Maschine', 'Band']);
	assert.equal(byKey.langhantel, 'Langhantel & SZ');
});
