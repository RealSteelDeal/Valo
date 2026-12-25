import { test } from 'node:test';
import assert from 'node:assert/strict';
import { round2, numDe, gridNext } from '../../src/lib/num.js';
import { gridNext as fromLoadsteps } from '../../src/lib/loadsteps.js';

test('round2 und numDe: zwei Stellen, Komma statt Punkt', () => {
	assert.equal(round2(62.504), 62.5);
	assert.equal(round2(0.1 + 0.2), 0.3);
	assert.equal(numDe(62.5), '62,5');
	assert.equal(numDe('80'), '80');
	assert.equal(numDe(1.239), '1,24');
});

test('gridNext: nächster Rasterpunkt ab min, mindestens ein Schritt; loadsteps.js gibt dieselbe Funktion weiter', () => {
	assert.equal(gridNext(40, 40.8, 2.5), 42.5);
	assert.equal(gridNext(40, 46, 2.5), 47.5);
	assert.equal(gridNext(40, 40, 2.5), 42.5);
	assert.equal(gridNext(20, 22.5, 1.25), 22.5);
	assert.equal(fromLoadsteps, gridNext);
});

test('dayKey: ein Helfer für alle, Ortszeit (LOG2-13)', async () => {
	const { dayKey } = await import('../../src/lib/dates.js');
	assert.equal(dayKey(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
	assert.equal(dayKey(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
	assert.equal((await import('../../src/lib/phase.js')).dayKey, dayKey);
	assert.equal((await import('../../src/lib/monthCalendar.js')).dayKey, dayKey);
});

test('weekStart und weekdayMon: ein Helfer für alle, Woche ab Montag in Ortszeit (LOG1-05)', async () => {
	const { weekStart, weekdayMon, dayKey } = await import('../../src/lib/dates.js');
	// 21.12.2026 ist ein Montag
	assert.equal(dayKey(weekStart(new Date(2026, 11, 21, 0, 0))), '2026-12-21');
	assert.equal(dayKey(weekStart(new Date(2026, 11, 27, 23, 59))), '2026-12-21'); // Sonntag gehört zur Woche davor
	assert.equal(dayKey(weekStart(new Date(2027, 0, 1, 12))), '2026-12-28'); // über den Jahreswechsel
	assert.equal(weekStart(new Date(2026, 11, 25, 17, 30)).getHours(), 0);
	assert.deepEqual([21, 22, 23, 24, 25, 26, 27].map((d) => weekdayMon(new Date(2026, 11, d))), [0, 1, 2, 3, 4, 5, 6]);
	assert.equal((await import('../../src/lib/stats.js')).weekStart, weekStart);
	const { mondayKey } = await import('../../src/lib/schedule.js');
	assert.equal(mondayKey(new Date(2026, 11, 27)), '2026-12-21');
	const { planWeek } = await import('../../src/lib/planRemind.js');
	assert.equal(dayKey(planWeek(new Date(2026, 11, 21, 9))), '2026-12-21'); // montags diese Woche
	assert.equal(dayKey(planWeek(new Date(2026, 11, 27, 9))), '2026-12-28'); // sonst die nächste
	// keine eigene Schreibweise mehr im Quelltext
	const { readdirSync, readFileSync } = await import('node:fs');
	const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|svelte)$/.test(e.name) ? [`${d}/${e.name}`] : []));
	const src = new URL('../../src', import.meta.url).pathname;
	const own = walk(src).filter((f) => !f.endsWith('/lib/dates.js') && /getDay\(\) \+ 6\) % 7/.test(readFileSync(f, 'utf8')));
	assert.deepEqual(own, []);
});

test('serverDate: Server-Format mit Leerzeichen, ISO, Zahl und Datum; fehlend = ungültig (LOG2-14)', async () => {
	const { serverDate } = await import('../../src/lib/dates.js');
	assert.equal(+serverDate('2026-12-20 18:00:00.000Z'), Date.UTC(2026, 11, 20, 18));
	assert.equal(+serverDate('2026-12-20T18:00:00.000Z'), Date.UTC(2026, 11, 20, 18));
	assert.equal(+serverDate(Date.UTC(2026, 0, 1)), Date.UTC(2026, 0, 1));
	const d = new Date(2026, 5, 1);
	assert.equal(+serverDate(d), +d);
	assert.notEqual(serverDate(d), d); // Kopie: wer das Ergebnis verstellt, ändert die Quelle nicht
	for (const v of [null, undefined, '', 'kein Datum']) assert.ok(Number.isNaN(+serverDate(v)), String(v));
	// keine eigene Schreibweise mehr (legacy.js liest zusätzlich mit trim und bleibt)
	const { readdirSync, readFileSync } = await import('node:fs');
	const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(js|svelte)$/.test(e.name) ? [`${dir}/${e.name}`] : []));
	const src = new URL('../../src', import.meta.url).pathname;
	const own = walk(src).filter((f) => !/\/lib\/(dates|legacy)\.js$/.test(f) && readFileSync(f, 'utf8').includes("replace(' ', 'T')"));
	assert.deepEqual(own, []);
});
