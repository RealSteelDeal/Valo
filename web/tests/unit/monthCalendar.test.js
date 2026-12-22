import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, dayMarks, monthLine, dayKey, dayLabel } from '../../src/lib/monthCalendar.js';

test('monthGrid: Dezember 2026 beginnt am Dienstag, Wochen ab Montag (L-W01)', () => {
	const w = monthGrid(2026, 11);
	assert.equal(w[0][0], null);
	assert.equal(w[0][1].getDate(), 1);
	assert.ok(w.every((x) => x.length === 7));
	assert.equal(w.flat().filter(Boolean).length, 31);
});

test('dayMarks und monthLine: Art je Tag, Zeile in Wörtern der Wortliste', () => {
	const rows = [
		{ started: new Date(2026, 11, 3, 9), kind: 'kraft', z2: 10, href: 'a' },
		{ started: new Date(2026, 11, 3, 18), kind: 'ausdauer', z2: 40, href: 'b', pending: true },
		{ started: new Date(2026, 11, 5, 9), act: { type: 'rad', intensity: 'mittel', duration_min: 30 }, href: 'c' },
		{ started: new Date(2026, 10, 28, 9), kind: 'kraft', z2: 0, href: 'd' }
	];
	const m = dayMarks(rows);
	const d3 = m.get(dayKey(new Date(2026, 11, 3)));
	assert.deepEqual([d3.kraft, d3.ausdauer, d3.outside, d3.pending, d3.rows.length], [true, true, false, true, 2]);
	assert.equal(m.get('2026-12-05').outside, true);
	assert.equal(monthLine(rows, 2026, 11), 'Dezember: 2 Einheiten · 1× Kraft · 80 min Ausdauer');
	assert.equal(monthLine(rows, 2026, 9), 'Oktober: keine Einheit');
	assert.match(dayLabel(new Date(2026, 11, 3), d3), /^3\.12\., .+: Kraft, Ausdauer, noch nicht hochgeladen$/);
});

test('Filter nach Routine (L-W01, GP-30): Wahl aus den Zeilen, „Ohne Routine“ am Ende, Aktivitäten nur ohne Filter', async () => {
	const { routineChoices, filterRows, lastLine, NO_ROUTINE } = await import('../../src/lib/monthCalendar.js');
	const rows = [
		{ started: new Date(2026, 11, 3, 9), name: 'Rücken alt', routine: 'r1', href: 'a' },
		{ started: new Date(2026, 11, 1, 9), name: 'Beine', routine: 'r2', href: 'b' },
		{ started: new Date(2026, 10, 28, 9), name: 'Rücken', routine: 'r1', href: 'c' },
		{ started: new Date(2026, 10, 20, 9), name: 'Kraft', routine: '', href: 'd' },
		{ started: new Date(2026, 11, 5, 9), act: { type: 'rad' }, href: 'e' }
	];
	const c = routineChoices(rows, { r1: 'Rücken' });
	assert.deepEqual(c.map((x) => [x.key, x.label]), [['r2', 'Beine'], ['r1', 'Rücken'], [NO_ROUTINE, 'Ohne Routine']]);
	assert.equal(lastLine(c[1].last), 'Zuletzt: Do., 3.12.');
	assert.deepEqual(filterRows(rows, 'r1').map((r) => r.href), ['a', 'c']);
	assert.deepEqual(filterRows(rows, NO_ROUTINE).map((r) => r.href), ['d']);
	assert.equal(filterRows(rows, '').length, 5);
});

test('dayLabel nennt eine Pause an diesem Tag (22. 12. 2026)', () => {
	assert.match(dayLabel(new Date(2026, 11, 18), undefined, 'Krank'), /^18\.12\., .+: Krank$/);
	assert.match(dayLabel(new Date(2026, 11, 18), { kraft: true, rows: [] }, 'Pause'), /: Pause, Kraft$/);
});
