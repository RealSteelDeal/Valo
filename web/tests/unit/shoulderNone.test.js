import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shoulderOf, shoulderEntries, shoulderSeries, toCsv } from '../../src/lib/stats.js';
import { shoulderRise, tipContext } from '../../src/lib/tips.js';
import { currentWeek, weekForAccount } from '../../src/lib/localNotify.js';
import { serverToForm, pendingToForm } from '../../src/lib/edit.js';
import { planUpdate } from '../../src/lib/planupdate.js';

// UX-Prüfung E2: Schulterwert startet leer; „nicht angegeben“ (shoulder_none) ist kein Wert 0.

test('shoulderOf: shoulder_none und fehlender Wert sind null, alte Einheiten behalten ihren Wert', () => {
	assert.equal(shoulderOf({ shoulder: 0, shoulder_none: true }), null);
	assert.equal(shoulderOf({ shoulder: 3, shoulder_none: false }), 3);
	assert.equal(shoulderOf({ shoulder: 0 }), 0);
	assert.equal(shoulderOf({}), null);
});

test('Verlauf, Hinweis und CSV überspringen „nicht angegeben“', () => {
	const at = (d) => new Date(2026, 11, d, 17).toISOString();
	const entries = [{ started: at(1), shoulder: 2 }, { started: at(2), shoulder: null }];
	assert.deepEqual(shoulderSeries(entries).map((p) => p.value), [2]);
	const many = Array.from({ length: 12 }, (_, i) => ({ started: at(i + 1), shoulder: i < 8 ? 1 : null }));
	assert.equal(shoulderRise(many), null, 'zu wenige angegebene Werte');
	const csv = toCsv([{ started: at(3), name: 'A', phase: '', shoulder: null, sets: [{ key: 'x', set_no: 1, kg: 10, reps: 5 }], cardio: [] }], []);
	assert.ok(!/;0;nicht hochgeladen|Schulter.*0/.test(csv.split('\n')[1] || ''), csv);
});

test('Wochenrückblick: ohne angegebenen Wert kein Schulterwert, sonst Schnitt nur über angegebene', () => {
	const now = new Date(2026, 11, 13, 19);
	const at = (d) => new Date(2026, 11, d, 17).toISOString();
	const log = [{ from: '2026-12-07', kraft: 2, zone2: 40 }];
	const none = currentWeek([{ started: at(8), kind: 'kraft', shoulder: null, sets: [], cardio: [] }], log, now);
	assert.equal(weekForAccount(none, { created: '2026-01-01 00:00:00.000Z' }).noShoulder, true);
	const mixed = currentWeek([{ started: at(8), kind: 'kraft', shoulder: 4, sets: [], cardio: [] }, { started: at(9), kind: 'kraft', shoulder: null, sets: [], cardio: [] }], log, now);
	assert.equal(mixed.shoulder, 4);
	assert.ok(!mixed.noShoulder);
});

test('Bearbeiten übernimmt „nicht angegeben“ ins Formular', () => {
	const catalog = { exercises: [], templates: [] };
	assert.equal(serverToForm({ session: { kind: 'kraft', started: '2026-12-01 17:00:00.000Z', shoulder: 0, shoulder_none: true }, sets: [], cardio: [] }, catalog).shoulder, null);
	assert.equal(pendingToForm({ session: { kind: 'kraft', started: '2026-12-01T17:00:00.000Z', shoulder: 5 }, sets: [], cardio: [] }, catalog).shoulder, 5);
});

test('Ohne Schulter-Einschränkung gelten gespeicherte Werte in Anzeige, Tipp und „Plan aktualisieren“ als nicht angegeben (31. 12. 2026)', () => {
	const now = new Date(2026, 11, 20, 12);
	const entries = [1, 1, 2, 1, 1, 2, 1, 1, 5].map((shoulder, i) => ({ started: new Date(2026, 11, 5 + i, 17).toISOString(), kind: 'kraft', shoulder, sets: [], cardio: [] }));
	const none = { v: 1, restrictions: [] };
	const shoulder = { v: 1, restrictions: [{ area: 'schulter', avoid: [], ask: [] }] };
	assert.equal(shoulderEntries(entries, true), entries);
	assert.equal(shoulderSeries(shoulderEntries(entries, false)).length, 0);
	assert.equal(entries.at(-1).shoulder, 5); // der gespeicherte Stand bleibt
	const s3 = (coach) => planUpdate({ entries, coach, now }).week.filter((r) => r.signal === 'S3').length;
	assert.equal(shoulderRise(tipContext({ entries, coach: none, now }).entries), null);
	assert.ok(shoulderRise(tipContext({ entries, coach: shoulder, now }).entries));
	assert.equal(s3(none), 0);
	assert.equal(s3(shoulder), 1);
});
