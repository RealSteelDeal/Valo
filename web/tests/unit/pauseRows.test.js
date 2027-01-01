import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pauseRows, pauseOnDay, offText } from '../../src/lib/pauseRows.js';
import { reasonLine } from '../../src/lib/breakNotes.js';

// Pausen in Verlauf ▸ Einheiten (Lukas 22. 12. 2026): nur begonnene, Titel = Grund, sonst „Pause“.
const at = '2026-12-18T08:00:00.000Z';
const prog = {
	breaks: [
		{ from: '2026-12-18', to: '2026-12-27', at, off: { '2026-12-14': { kraft: 1, zone2: 0 }, '2026-12-21': { kraft: 2, zone2: 60 } } },
		{ from: '2027-01-04', to: '2027-01-10', at, off: {} }
	]
};

test('pauseRows: begonnene Pausen mit Grund, Zeitraum und Ausgesetztem; geplante noch nicht', () => {
	const rows = pauseRows(prog, { '2026-12-18': 'krank' }, '2026-12-22');
	assert.equal(rows.length, 1);
	const [r] = rows;
	assert.equal(r.href, `pause:2026-12-18:${at}`);
	assert.equal(r.started.getDate(), 18);
	assert.equal(r.pause.title, 'Krank');
	assert.equal(r.pause.when, 'Fr.,\u00a018.12. bis So.,\u00a027.12.');
	assert.equal(r.pause.line, '3× Kraft, 60\u00a0min Ausdauer pausiert · Serie bleibt');
	assert.equal(r.pause.current, true);
	assert.equal(pauseRows(prog, {}, '2026-12-28')[0].pause.title, 'Pause', 'ohne Grund „Pause“');
	assert.equal(pauseRows(prog, {}, '2026-12-28')[0].pause.current, false);
	assert.equal(pauseRows(prog, {}, '2027-01-04').length, 2, 'ab dem Beginn steht auch die zweite da');
});

test('offText und pauseOnDay', () => {
	assert.equal(offText({}), '');
	assert.equal(offText({ '2026-12-21': { kraft: 1, zone2: 0 } }), '1× Kraft pausiert');
	const day = pauseOnDay(prog, { '2026-12-18': 'urlaub' });
	assert.deepEqual(day('2026-12-20'), { from: '2026-12-18', to: '2026-12-27', reason: 'urlaub' });
	assert.equal(day('2026-12-28'), null);
});

test('reasonLine: Satz auf der Pausen-Karte, ohne „!“', () => {
	assert.equal(reasonLine('krank'), 'Gute Besserung.');
	assert.equal(reasonLine('urlaub'), 'Schönen Urlaub.');
	assert.equal(reasonLine('viel'), '');
	assert.equal(reasonLine(''), '');
});
