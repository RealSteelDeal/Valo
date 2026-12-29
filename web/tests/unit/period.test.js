import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weeksOfMonth, weeksOfYear, periodKey, periodRange, parsePeriod, navLabel, dayTotals, sumDays, metWeeks, heatLevel, yearGrid, monthRows, loadTrend, TREND_LEAD } from '../../src/lib/period.js';
import { weekSummary, weekStart } from '../../src/lib/stats.js';
import { dayKey } from '../../src/lib/dates.js';

const NB = '\u00a0';
const NOW = new Date(2026, 11, 18, 12, 0); // Freitag, KW 51
const e = (y, m, d, extra = {}) => ({ started: new Date(y, m, d, 17, 0).toISOString(), kind: 'kraft', duration: 60, rpe: 0, sets: [{}, {}], cardio: [{ minutes: 20 }], ...extra });
const keys = (list) => list.map(dayKey);

test('weeksOfMonth: eine Woche gehört zu dem Monat, in dem ihr Donnerstag liegt', () => {
	// Dezember 2026: 1.12. ist Dienstag (Donnerstag 3.12.), der 31.12. ist Donnerstag
	assert.deepEqual(keys(weeksOfMonth(2026, 11)), ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
	// November 2026: 1.11. ist Sonntag, seine Woche (Donnerstag 29.10.) zählt zum Oktober
	assert.deepEqual(keys(weeksOfMonth(2026, 10)), ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23']);
	// Jänner 2027: 1.1. ist Freitag, die Woche gehört noch zu 2026
	assert.deepEqual(keys(weeksOfMonth(2027, 0)), ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
	// jede Woche genau einmal: zwölf Monate ergeben die Wochen des Jahres
	const all = Array.from({ length: 12 }, (_, m) => weeksOfMonth(2026, m)).flat();
	assert.deepEqual(keys(all), keys(weeksOfYear(2026)));
});

test('weeksOfYear: 2026 hat 53 Kalenderwochen, 2027 hat 52; die Sommerzeit verschiebt keinen Montag', () => {
	const y26 = weeksOfYear(2026);
	assert.equal(y26.length, 53);
	assert.equal(dayKey(y26[0]), '2025-12-29');
	assert.equal(dayKey(y26.at(-1)), '2026-12-28');
	assert.equal(weeksOfYear(2027).length, 52);
	for (const mo of y26) assert.equal(mo.getDay(), 1, dayKey(mo));
	for (const mo of y26) assert.equal(mo.getHours(), 0, dayKey(mo));
});

test('periodRange: Titel, Wochen und Blättern; „weiter“ gesperrt im laufenden Zeitraum, „zurück“ vor der ersten Einheit', () => {
	const first = new Date(2026, 9, 5);
	const wk = periodRange('woche', '', { now: NOW, first });
	assert.deepEqual([wk.key, wk.current, wk.title, wk.sub, wk.next, wk.prev], ['2026-12-14', true, `KW${NB}51`, '14.12.–20.12.', null, '2026-12-07']);
	const mo = periodRange('monat', '2026-11', { now: NOW, first });
	assert.deepEqual([mo.key, mo.current, mo.title, mo.sub, mo.next, mo.prev], ['2026-11', false, 'November 2026', `KW${NB}45–48`, '2026-12', '2026-10']);
	assert.equal(mo.weeks.length, 4);
	assert.equal(periodRange('monat', '2026-10', { now: NOW, first }).prev, null);
	const yr = periodRange('jahr', '2026', { now: NOW, first });
	assert.deepEqual([yr.key, yr.title, yr.sub, yr.next, yr.prev, yr.weeks.length], ['2026', '2026', '', null, null, 53]);
	// eine Woche mitten in der Woche gewählt: ihr Montag
	assert.equal(periodRange('woche', '2026-11-18', { now: NOW, first }).key, '2026-11-16');
	// Zukunft und Unsinn fallen auf den laufenden Zeitraum
	assert.equal(periodRange('monat', '2027-03', { now: NOW }).key, '2026-12');
	assert.equal(periodRange('monat', '2026-13', { now: NOW }).key, '2026-12');
	assert.equal(periodRange('quartal', 'x', { now: NOW }).kind, 'woche');
	// Jahreswechsel: die Woche vom 28.12.2026 zählt als KW 53
	assert.equal(periodRange('woche', '2026-12-28', { now: new Date(2027, 0, 2) }).title, `KW${NB}53`);
});

test('parsePeriod und periodKey: Adresse lesen, ohne Angabe die laufende Woche', () => {
	assert.deepEqual(parsePeriod('monat', '2026-11', NOW), { kind: 'monat', key: '2026-11' });
	assert.deepEqual(parsePeriod(null, null, NOW), { kind: 'woche', key: '2026-12-14' });
	assert.deepEqual(parsePeriod('jahr', 'abc', NOW), { kind: 'jahr', key: '2026' });
	assert.equal(periodKey('monat', new Date(2026, 0, 31)), '2026-01');
	assert.equal(navLabel('monat', -1), 'Vorheriger Monat');
	assert.equal(navLabel('jahr', 1), 'Nächstes Jahr');
});

test('dayTotals und sumDays: leere Einheiten zählen nicht, zügig doppelt, Aktivitäten nur zählend in Minuten', () => {
	const entries = [
		e(2026, 10, 2),
		e(2026, 10, 2, { kind: 'ausdauer', duration: 30, sets: [], cardio: [{ minutes: 30 }] }),
		e(2026, 10, 30, { duration: 5, sets: [], cardio: [] }), // erkennbar leer
		e(2026, 11, 1)
	];
	const acts = [
		{ started: '2026-11-04 17:00:00.000Z', duration: 40, counts: true, brisk: true },
		{ started: '2026-11-05 17:00:00.000Z', duration: 20, counts: false, brisk: false }
	];
	const t = dayTotals(entries, acts);
	assert.deepEqual(t.get('2026-11-02'), { minutes: 90, sessions: 2, kraft: 1, ausdauer: 50, outside: 0 });
	assert.equal(t.has('2026-11-30'), false);
	assert.deepEqual(t.get('2026-11-04'), { minutes: 40, sessions: 0, kraft: 0, ausdauer: 80, outside: 1 });
	assert.deepEqual(t.get('2026-11-05'), { minutes: 0, sessions: 0, kraft: 0, ausdauer: 0, outside: 1 });
	assert.deepEqual(sumDays(t, new Date(2026, 10, 1), new Date(2026, 11, 1)), { sessions: 2, kraft: 1, ausdauer: 130, minutes: 130, days: 1 });
});

test('metWeeks: abgeschlossene Wochen mit Soll, die laufende nur, wenn sie schon erreicht ist', () => {
	const goal = { kraft: 1, zone2: 0 };
	const entries = [e(2026, 11, 1), e(2026, 11, 15)];
	const weeks = weekSummary(entries, { goal, now: NOW, weeks: 3 });
	assert.deepEqual(metWeeks(weeks, weekStart(NOW)), { met: 2, of: 3 });
	assert.deepEqual(metWeeks(weekSummary([e(2026, 11, 1)], { goal, now: NOW, weeks: 3 }), weekStart(NOW)), { met: 1, of: 2 });
	assert.deepEqual(metWeeks(weekSummary(entries, { goal: { kraft: 0, zone2: 0 }, now: NOW, weeks: 3 }), weekStart(NOW)), { met: 0, of: 0 });
});

test('heatLevel: Stufen 0/29/30/59/60/89/90', () => {
	assert.deepEqual([0, 1, 29, 30, 59, 60, 89, 90, 240].map(heatLevel), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('yearGrid: 53 Spalten zu sieben Tagen, Monate an ihrer ersten Woche, Zukunft markiert', () => {
	const t = dayTotals([e(2026, 2, 12, { duration: 64 })]);
	const g = yearGrid(2026, t, NOW);
	assert.equal(g.weeks.length, 53);
	assert.ok(g.weeks.every((w) => w.days.length === 7));
	const day = g.weeks.flatMap((w) => w.days).find((d) => d.key === '2026-03-12');
	assert.deepEqual([day.minutes, day.sessions, day.level, day.future], [64, 1, 3, false]);
	assert.equal(g.weeks.flatMap((w) => w.days).find((d) => d.key === '2026-12-19').future, true);
	assert.deepEqual(g.months.map((m) => m.label), ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.']);
	assert.equal(g.months[0].col, 0);
	assert.equal(g.months[11].col, 48);
});

test('monthRows: bis zum laufenden Monat, Summen nach Kalendermonat, Soll nach Wochen', () => {
	const entries = [e(2026, 10, 2), e(2026, 10, 9), e(2026, 11, 1)];
	const goal = { kraft: 1, zone2: 0 };
	const weeksOf = (y, m) => weekSummary(entries, { goal, now: weeksOfMonth(y, m).filter((mo) => mo <= weekStart(NOW)).at(-1), weeks: weeksOfMonth(y, m).filter((mo) => mo <= weekStart(NOW)).length });
	const rows = monthRows(2026, dayTotals(entries), { now: NOW, weeksOf });
	assert.equal(rows.length, 12);
	assert.deepEqual([rows[10].label, rows[10].sessions, rows[10].kraft, rows[10].ausdauer, rows[10].met, rows[10].of], ['November', 2, 2, 40, 2, 4]);
	assert.deepEqual([rows[11].sessions, rows[11].met, rows[11].of], [1, 1, 2]);
	assert.equal(monthRows(2025, new Map(), { now: NOW }).length, 12);
});

test('Trainingslast: mit drei Wochen Vorlauf ist auch der Ø der ersten gezeigten Woche ein Mittel aus vier Wochen', () => {
	assert.equal(TREND_LEAD, 3);
	const weeks = [100, 200, 300, 400, 500].map((load, i) => ({ start: new Date(2026, 9, 5 + 7 * i), week: 41 + i, load, rated: 1 }));
	const from = weeks[TREND_LEAD].start;
	assert.equal(loadTrend(weeks).find((t) => +t.date === +from).value, 250);
	assert.equal(loadTrend(weeks.slice(TREND_LEAD)).length, 0, 'ohne Vorlauf fehlt er');
});

test('loadTrend: Ø erst ab vier Wochen mit Anstrengung, nur über bewertete Wochen, nie für die laufende', () => {
	const mo = (i) => { const d = weekStart(NOW); d.setDate(d.getDate() - 7 * (6 - i)); return d; };
	const wk = (i, load, rated = load ? 1 : 0) => ({ start: mo(i), week: 45 + i, load, rated });
	const weeks = [wk(0, 400), wk(1, 0), wk(2, 600), wk(3, 500), wk(4, 300), wk(5, 700), wk(6, 900)];
	const t = loadTrend(weeks, weekStart(NOW));
	// Woche 4 ist die vierte bewertete: Fenster 1–4 mit drei bewerteten (600, 500, 300)
	assert.deepEqual(t.map((x) => [x.week, x.value]), [[49, 467], [50, 525]]);
	assert.equal(+t[0].date, +mo(4));
	assert.deepEqual(loadTrend(weeks.slice(0, 4), weekStart(NOW)), []);
	// ohne `nowStart` zählt auch die letzte Woche
	assert.equal(loadTrend(weeks).at(-1).value, 600);
});

// Nach der Gegenprüfung (24. 12. 2026)
test('periodRange: vor der ersten Einheit fällt auf den ersten Zeitraum; Wochen eines anderen Jahres tragen das Jahr', () => {
	const first = new Date(2026, 5, 10);
	const old = periodRange('monat', '1990-01', { now: NOW, first });
	assert.deepEqual([old.key, old.prev, old.next], ['2026-06', null, '2026-07']);
	assert.equal(periodRange('jahr', '0001', { now: NOW, first }).key, '2026');
	assert.equal(periodRange('woche', '2026-11-16', { now: NOW }).sub, '16.11.–22.11.');
	assert.equal(periodRange('woche', '2026-12-21', { now: new Date(2027, 0, 8) }).sub, '21.12.–27.12. 2026');
});

test('yearGrid: jeder Tag des Jahres steht im Raster, Tage der Nachbarjahre bleiben leer; Tag ohne Dauer zählt als Trainingstag', () => {
	// 2027: der 1.1. ist ein Freitag (KW 53 von 2026), der 2.1. muss trotzdem im Raster 2027 stehen
	const totals = dayTotals([e(2027, 0, 2, { duration: 0 }), e(2026, 11, 30)]);
	const g = yearGrid(2027, totals, new Date(2027, 0, 3, 12));
	const days = g.weeks.flatMap((w) => w.days);
	assert.equal(dayKey(days[0].date), '2026-12-28');
	assert.equal(days.filter((d) => !d.out).length, 365);
	const by = Object.fromEntries(days.map((d) => [d.key, d]));
	assert.deepEqual([by['2027-01-02'].out, by['2027-01-02'].level, by['2027-01-02'].future], [false, 1, false]);
	assert.deepEqual([by['2026-12-30'].out, by['2026-12-30'].level], [true, 0]);
	assert.equal(g.months[0].m, 0);
	assert.equal(new Set(g.months.map((m) => m.m)).size, 12);
	assert.equal(heatLevel(0, 1), 1);
	assert.equal(heatLevel(0, 0), 0);
});

test('loadTrend: kein Ø aus einer einzelnen bewerteten Woche im Fenster', () => {
	const mo = (i) => { const d = weekStart(NOW); d.setDate(d.getDate() - 7 * (9 - i)); return d; };
	const wk = (i, load) => ({ start: mo(i), week: 40 + i, load, rated: load ? 1 : 0 });
	const weeks = [wk(0, 400), wk(1, 500), wk(2, 600), wk(3, 700), wk(4, 0), wk(5, 0), wk(6, 0), wk(7, 800), wk(8, 900)];
	assert.deepEqual(loadTrend(weeks, weekStart(NOW)).map((x) => [x.week, x.value]), [[43, 550], [44, 600], [45, 650], [48, 850]]);
});
