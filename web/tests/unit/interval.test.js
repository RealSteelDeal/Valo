import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	INTERVAL_KEY, INTERVAL_START, DONE_KEEP_SEC, PAUSE_KEEP_MS, READY_SEC, durText, intervalSpeech, pauseRun, ranSec, readInterval, resumeRun, segments, startRun, stateAt, stepInterval, totalSec, validConfig, writeInterval
} from '../../src/lib/interval.js';
import { backOf } from '../../src/lib/backTarget.js';
import { guardedPath } from '../../src/lib/appUpdate.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const C = { work: 20, rest: 10, rounds: 3 };

test('Abschnitte: Vorlauf, Belastung und Pause im Wechsel, nach der letzten Belastung keine Pause', () => {
	const list = segments(C);
	assert.deepEqual(list.map((s) => [s.kind, s.round, s.from]), [['ready', 1, 0], ['work', 1, 10], ['rest', 1, 30], ['work', 2, 40], ['rest', 2, 60], ['work', 3, 70]]);
	assert.equal(totalSec(C), 80);
	assert.equal(list.at(-1).from + list.at(-1).sec - READY_SEC, totalSec(C));
	assert.equal(segments({ work: 30, rest: 30, rounds: 1 }).length, 2);
	assert.equal(totalSec({ work: 30, rest: 30, rounds: 1 }), 30);
});

test('Stand: Grenzen genau am Wechsel, Rest nie 0, Ende mit Abstand', () => {
	const list = segments(C);
	assert.deepEqual([stateAt(list, 0).seg.kind, stateAt(list, 0).left], ['ready', 10]);
	assert.equal(stateAt(list, 9.99).left, 1);
	assert.deepEqual([stateAt(list, 10).seg.kind, stateAt(list, 10).left, stateAt(list, 10).late], ['work', 20, 0]);
	assert.equal(stateAt(list, 35).next.round, 2);
	assert.equal(stateAt(list, 89.9).next, null);
	assert.deepEqual([stateAt(list, 90).done, stateAt(list, 95).late], [true, 5]);
});

test('Anhalten und Fortsetzen: die Zeit dazwischen zählt nicht, eine zurückgestellte Uhr auch nicht', () => {
	const p = pauseRun(startRun(1000), 16000);
	assert.deepEqual(p, { ran: 15, since: null, at: 16000 });
	assert.equal(ranSec(p, 999999), 15);
	assert.equal(ranSec(resumeRun(p, 100000), 105000), 20);
	assert.equal(ranSec(startRun(5000), 1000), 0);
});

test('Schritte: 5, 15 und 30 s, rasten ein, hin und zurück gleich, bleiben in den Grenzen', () => {
	const up = [5];
	while (up.at(-1) < 600) up.push(stepInterval('work', up.at(-1), 1));
	const down = [600];
	while (down.at(-1) > 5) down.push(stepInterval('work', down.at(-1), -1));
	assert.deepEqual(down.reverse(), up);
	assert.deepEqual(up.filter((x) => x >= 50 && x <= 240), [50, 55, 60, 75, 90, 105, 120, 135, 150, 165, 180, 210, 240]);
	assert.equal(stepInterval('rest', 5, -1), 5);
	assert.equal(stepInterval('rest', 600, 1), 600);
	assert.equal(stepInterval('rest', 33, 1), 35);
	assert.equal(stepInterval('rounds', 30, 1), 30);
	assert.equal(stepInterval('rounds', 1, -1), 1);
});

test('Texte: Dauer und Ansage', () => {
	assert.deepEqual([30, 120, 450, 3975].map(durText), ['30\u00a0s', '2\u00a0min', '7:30\u00a0min', '1:06:15\u00a0h']);
	const list = segments(C);
	assert.deepEqual([0, 10, 30, 40, 70, 90].map((t) => intervalSpeech(stateAt(list, t), 3)), ['', 'Runde 1.', 'Pause.', 'Runde 2.', 'Letzte Runde.', 'Geschafft.']);
	assert.equal(intervalSpeech(stateAt(segments({ ...C, rounds: 1 }), 10), 1), 'Runde 1.');
});

test('Merken: Werte und Lauf, kaputte Werte und ein längst abgelaufener Lauf fallen weg', () => {
	const st = mem();
	assert.deepEqual(readInterval(0, st), { cfg: INTERVAL_START, run: null });
	writeInterval(C, startRun(1000), st);
	assert.deepEqual(readInterval(20000, st), { cfg: C, run: { ran: 0, since: 1000 } });
	assert.equal(readInterval(1000 + (READY_SEC + 80 + DONE_KEEP_SEC) * 1000, st).run, null);
	// angehalten: bleibt, nach 12 h weg; hinter dem Ende ebenfalls weg
	writeInterval(C, pauseRun(startRun(0), 15000), st);
	assert.deepEqual(readInterval(3600_000, st).run, { ran: 15, since: null, at: 15000 });
	assert.equal(readInterval(15000 + PAUSE_KEEP_MS, st).run, null);
	writeInterval(C, { ran: 500, since: null, at: 0 }, st);
	assert.equal(readInterval(1000, st).run, null);
	st.setItem(INTERVAL_KEY, '{kaputt');
	assert.deepEqual(readInterval(0, st), { cfg: INTERVAL_START, run: null });
	st.setItem(INTERVAL_KEY, JSON.stringify({ work: '20', rest: 9999, rounds: -2, run: { ran: -1, since: 'x' } }));
	assert.deepEqual(readInterval(0, st), { cfg: { work: 30, rest: 600, rounds: 1 }, run: null });
	assert.deepEqual(validConfig(null), INTERVAL_START);
	assert.doesNotThrow(() => writeInterval(C, null, { setItem() { throw new Error('voll'); } }));
});

test('Einbindung: zurück in die Einheit, kein Neuladen der App während des Timers', () => {
	assert.deepEqual([backOf('?von=einheit', 'start').href, backOf('?von=einheit', 'start').text], ['/einheit', 'Einheit']);
	assert.equal(backOf('', 'start').href, '/');
	assert.ok(guardedPath('/intervall'));
});
