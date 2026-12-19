import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthCounts, sameDayBefore, compareText, weeklyAverage, topDays, daysText, aheadText, monthStats, monthReview, monthLine, reviewText, everyWeekIn, einheiten } from '../../src/lib/monthStats.js';

const NB = '\u00a0';
const e = (y, m, d, extra = {}) => ({ started: new Date(y, m, d, 17, 0).toISOString(), kind: 'kraft', duration: 60, sets: [{}, { type: 'warmup' }, {}], cardio: [{ minutes: 10 }], ...extra });
const NOW = new Date(2026, 11, 18, 12, 0);

test('monthCounts: je Monat bis jetzt, nicht vor der ersten Einheit, laufender Monat markiert', () => {
	const list = [e(2026, 9, 5), e(2026, 10, 2), e(2026, 10, 20), e(2026, 11, 1), e(2026, 11, 19)];
	assert.deepEqual(monthCounts(list, NOW), [
		{ y: 2026, m: 9, n: 1, cur: false },
		{ y: 2026, m: 10, n: 2, cur: false },
		{ y: 2026, m: 11, n: 1, cur: true }
	]);
	assert.deepEqual(monthCounts([], NOW), []);
	assert.equal(monthCounts([e(2025, 0, 1)], NOW).length, 6);
});

test('sameDayBefore: bis zum gleichen Tag einschließlich, am Monatsende auf den letzten Tag des Vormonats', () => {
	const list = [e(2026, 10, 1), e(2026, 10, 18), e(2026, 10, 19), e(2026, 10, 30)];
	assert.deepEqual(sameDayBefore(list, NOW), { day: '18.11.', n: 2, known: true });
	assert.deepEqual(sameDayBefore(list, new Date(2026, 11, 31, 9)), { day: '30.11.', n: 4, known: true });
	assert.equal(sameDayBefore([e(2026, 11, 2)], NOW).known, false);
	assert.equal(sameDayBefore([e(2026, 10, 25)], NOW).known, false, 'erste Einheit nach dem Vergleichstag: kein „keine“');
	assert.equal(sameDayBefore([e(2026, 10, 18)], NOW).known, true);
	assert.equal(sameDayBefore([e(2026, 1, 28)], new Date(2026, 2, 31)).day, '28.2.');
});

test('compareText: eine Zeile, Einzahl und keine', () => {
	assert.equal(compareText({ day: '18.11.', n: 6, known: true }), 'Bis 18.11. waren es 6.');
	assert.equal(compareText({ day: '18.11.', n: 1, known: true }), 'Bis 18.11. war es eine.');
	assert.equal(compareText({ day: '18.11.', n: 0, known: true }), 'Bis 18.11. keine.');
	assert.equal(compareText({ day: '18.11.', n: 3, known: false }), '');
});

test('weeklyAverage: erst ab 4 abgeschlossenen Wochen, höchstens 12, laufende Woche zählt nicht', () => {
	assert.equal(weeklyAverage([e(2026, 11, 1)], NOW), null);
	const list = [e(2026, 10, 16), e(2026, 10, 18), e(2026, 10, 25), e(2026, 11, 2), e(2026, 11, 9), e(2026, 11, 15), e(2026, 11, 16)];
	const w = weeklyAverage(list, NOW);
	assert.equal(w.weeks, 4);
	assert.equal(w.avg, 5 / 4); // 15. und 16.12. liegen in der laufenden Woche
	const long = Array.from({ length: 40 }, (_, i) => e(2026, 4, 1 + i * 4));
	assert.equal(weeklyAverage(long, NOW).weeks, 12);
});

test('topDays und daysText', () => {
	const list = [e(2026, 11, 14), e(2026, 11, 7), e(2026, 11, 10), e(2026, 11, 3), e(2026, 11, 17)]; // Mo, Mo, Do, Do, Do
	assert.deepEqual(topDays(list), [3], 'Mo 2 gegen Do 3: nur der größte Rang');
	assert.deepEqual(topDays([...list, e(2026, 11, 21)]), [0, 3], 'Mo 3, Do 3');
	assert.deepEqual(topDays([e(2026, 11, 14), e(2026, 11, 15), e(2026, 11, 16), e(2026, 11, 17)]), [], 'vier gleich: keine Aussage');
	assert.equal(daysText([0, 3]), 'Mo und Do');
	assert.equal(daysText([0, 2, 4]), 'Mo, Mi und Fr');
	assert.equal(daysText([]), '');
});

test('aheadText: nur vorn ein Satz, ohne Ausrufezeichen', () => {
	const cmp = { day: '18.11.', n: 6, known: true };
	assert.equal(aheadText(8, cmp, NOW), 'Starker Dezember. Du liegst vor dem November.');
	assert.equal(aheadText(7, cmp, NOW), 'Knapp vor dem November. Genau so weiter.');
	assert.equal(aheadText(6, cmp, NOW), '');
	assert.equal(aheadText(3, cmp, NOW), '');
	assert.equal(aheadText(8, { ...cmp, known: false }, NOW), '');
	assert.equal(aheadText(1, { day: '18.1.', n: 0, known: true }, new Date(2026, 1, 18)), 'Knapp vor dem Januar. Genau so weiter.');
});

test('monthStats: Monat, Zeit, Arbeitssätze, Ausdauer, Soll erreicht, Seit Beginn', () => {
	const list = [e(2026, 10, 2), e(2026, 11, 1), e(2026, 11, 3, { duration: 30, cardio: [] }), e(2026, 11, 20)];
	const weeks = [
		...Array.from({ length: 5 }, (_, i) => ({ start: new Date(2026, 10, 2 + i * 7), kraft: i % 2 ? 2 : 1, kraftSoll: 2, zone2: 150, soll: 150 })),
		{ start: new Date(2026, 11, 14), kraft: 0, kraftSoll: 2, zone2: 0, soll: 150 }
	];
	const s = monthStats(list, { now: NOW, weeks });
	assert.equal(s.name, 'Dezember');
	assert.equal(s.cur, 2);
	assert.equal(s.hours, 1.5);
	assert.equal(s.duration, 45);
	assert.equal(s.sets, 4);
	assert.equal(s.cardio, 10);
	assert.deepEqual(s.soll, { met: 2, of: 5 });
	assert.equal(s.total, 3);
	assert.equal(s.monthAvg, null);
	assert.equal(monthStats(list, { now: NOW, weeks: weeks.slice(2) }).soll, null);
	// Ø-Linie nur über ganze Monate: Start am 2.10. lässt den Oktober weg
	const avg = monthStats([e(2026, 9, 2), e(2026, 10, 3), e(2026, 10, 4), e(2026, 10, 5), e(2026, 9, 20), e(2026, 8, 1), e(2026, 8, 2)], { now: NOW });
	assert.equal(avg.monthAvg, (2 + 2 + 3) / 3, 'erste Einheit am 1.9.: September zählt als ganzer Monat');
	assert.equal(monthStats([e(2026, 9, 2), e(2026, 9, 3), e(2026, 10, 3)], { now: NOW }).monthAvg, null, 'Oktober angefangen: nur ein ganzer Monat');
	assert.deepEqual(monthStats(list, { now: NOW, weeks: [weeks[0], ...weeks], paused: (w) => w === weeks[0] }).soll, { met: 2, of: 4 });
});

test('monthReview: erste 7 Tage, Vormonat mit Einheiten, einmal je Monat, stärkster Monat', () => {
	const list = [e(2026, 9, 3), e(2026, 10, 3), e(2026, 10, 10), e(2026, 10, 30, { started: new Date(2026, 10, 30, 23, 59, 30).toISOString() })];
	const r = monthReview(list, { now: new Date(2026, 11, 2) });
	assert.equal(r.key, '2026-12');
	assert.equal(r.name, 'November');
	assert.equal(r.n, 3);
	assert.equal(r.best, true);
	assert.equal(r.months.at(-1).n, 3);
	assert.equal(monthReview(list, { now: new Date(2026, 11, 8) }), null);
	assert.equal(monthReview(list, { now: new Date(2026, 11, 2), seenMonth: '2026-12' }), null);
	assert.equal(monthReview(list, { now: new Date(2027, 0, 2) }), null);
	assert.equal(monthReview([e(2026, 10, 3)], { now: new Date(2026, 11, 2) }).best, false);
	// „bisher“ gegen alle früheren Monate, auch vor den sechs im Bild
	const old = [...Array.from({ length: 5 }, (_, i) => e(2025, 11, 1 + i)), ...list];
	assert.equal(monthReview(old, { now: new Date(2026, 11, 2) }).best, false);
});

test('reviewText und everyWeekIn: Wochen mit Donnerstag im Vormonat', () => {
	assert.equal(reviewText({ best: true }), 'Dein stärkster Monat bisher.');
	assert.equal(reviewText({ best: false }, true), 'Keine Woche ausgelassen.');
	assert.equal(reviewText({ best: false }, false), 'Jede davon zählt.');
	assert.equal(reviewText(null), '');
	// November 2026: Wochen ab 2., 9., 16., 23. (Do 26.); die Woche ab 26.10. hat den Donnerstag im Oktober
	const all = [e(2026, 10, 3), e(2026, 10, 10), e(2026, 10, 17), e(2026, 10, 24)];
	assert.equal(everyWeekIn(all, new Date(2026, 11, 2)), true);
	assert.equal(everyWeekIn(all.slice(1), new Date(2026, 11, 2)), false);
});

test('einheiten: geschütztes Leerzeichen, Einzahl', () => {
	assert.equal(einheiten(1), `1${NB}Einheit`);
	assert.equal(einheiten(8), `8${NB}Einheiten`);
});

test('monthLine: Zahl des Monats, Vergleich, Balken; ohne Einheit im Monat null', () => {
	const list = [e(2026, 10, 2), e(2026, 10, 10), e(2026, 10, 25), e(2026, 11, 1), e(2026, 11, 18, { started: new Date(2026, 11, 18, 10).toISOString() })];
	assert.deepEqual(monthLine(list, NOW), { n: 2, name: 'Dezember', compare: 'Bis 18.11. waren es 2.', bars: [3, 2] });
	assert.equal(monthLine(list.slice(0, 3), NOW), null);
	assert.equal(monthLine([e(2026, 11, 1)], NOW).compare, '');
});

test('leere Einheit (zählt für keinen Termin, countsFor) zählt auch im Monat nicht: Rückblick, Zeile, Zahlen', () => {
	const empty = (y, m, d) => e(y, m, d, { sets: [], cardio: [], duration: 3 });
	const list = [e(2026, 10, 3), e(2026, 10, 10), empty(2026, 10, 12), e(2026, 11, 1), empty(2026, 11, 2)];
	assert.equal(monthReview(list, { now: new Date(2026, 11, 3, 9) }).n, 2);
	assert.equal(monthLine(list, new Date(2026, 11, 3, 9)).n, 1);
	assert.equal(monthStats(list, { now: new Date(2026, 11, 3, 9) }).cur, 1);
	assert.equal(monthStats(list, { now: new Date(2026, 11, 3, 9) }).total, 3);
	assert.equal(monthReview([empty(2026, 10, 12)], { now: new Date(2026, 11, 3, 9) }), null);
});
