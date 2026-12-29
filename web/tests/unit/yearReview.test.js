import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
	yearReview, yearCards, yearOffer, reviewYear, reviewEnd, yearSeen, markYearSeen, endText, yearSpan, yearSpanText, YEAR_KEYS, YEAR_MIN_SESSIONS, YEAR_FIRST
} from '../../src/lib/yearReview.js';
import { recordTimeline } from '../../src/lib/milestones.js';
import { validProgress, mergeProgress } from '../../src/lib/progressField.js';
import { CSV_HEADER } from '../../src/lib/stats.js';

// Erfolge EF-4 „Dein Jahr“ (erfolge.md H2). Erfundene Werte; Zeitzone Wien.

const src = (p) => readFile(new URL(`../../src/${p}`, import.meta.url), 'utf8');
let n = 0;
const ent = (d, extra = {}) => ({ id: `e${n++}`, started: d.toISOString(), kind: 'kraft', shoulder: 0, rpe: 0, duration: 60, sets: [], cardio: [], ...extra });
const set = (key, kg, reps) => ({ key, kg, reps, seconds: 0, type: '', failure: false, rpe: 0 });
const z2 = (minutes) => [{ phase: 'ausdauer', role: 'main', minutes }];
const tracking = () => 'weight_reps';
// Montag der KW 2 2026 (5. 1.) plus i Wochen, Dienstag 17 Uhr
const week = (i, day = 1) => new Date(2026, 0, 5 + i * 7 + day, 17);
const KRAFT1 = { kraft: 1, zone2: 30 };

test('genau die 5 Kennzahlen, kein Körper-, Puls-, Schulter- oder Kalorienwert', () => {
	const list = Array.from({ length: 12 }, (_, i) => ent(week(i), {
		shoulder: 3, rpe: 7, hrAvg: 140, hr_avg: 140, hrMax: 170, kcal: 400, weight: 82,
		cardio: z2(30), sets: [set('bp', 50 + i, 10)]
	}));
	const r = yearReview(list, 2026, { goal: KRAFT1, tracking, now: new Date(2026, 11, 20) });
	assert.deepEqual(Object.keys(r), YEAR_KEYS);
	assert.deepEqual(YEAR_KEYS, ['einheiten', 'soll', 'bestwerte', 'zone2', 'serie']);
	const flat = JSON.stringify(r);
	assert.equal(/shoulder|schulter|hr|puls|kcal|weight|gewicht|body|koerper|rpe/i.test(flat), false, flat);
	// je Kennzahl nur Zahlen bzw. Wochen-Montage
	for (const v of Object.values(r)) for (const x of Object.values(v)) assert.ok(typeof x === 'number' || x === null || /^\d{4}-\d{2}-\d{2}$/.test(x), String(x));
	assert.deepEqual(r.einheiten, { value: 12, kraft: 12 });
	assert.deepEqual(r.bestwerte, { value: 11, exercises: 1 }, 'das erste Mal zählt nicht');
	assert.equal(r.zone2.minutes, 360);
	assert.equal(r.soll.value, 12);
	assert.deepEqual(r.serie, { value: 12, from: '2026-01-05', to: '2026-03-23' });
	assert.deepEqual(yearCards(r).map((c) => c.key), YEAR_KEYS);
});

test('Sonstige Aktivitäten: zählende Minuten des Jahres gehen in die Ausdauer (ein Topf)', () => {
	const list = Array.from({ length: 10 }, (_, i) => ent(week(i), { cardio: z2(30) }));
	const acts = [
		{ started: week(2, 3).toISOString(), duration: 45, counts: true },
		{ started: week(3, 3).toISOString(), duration: 45, counts: false },
		{ started: new Date(2025, 11, 20, 10).toISOString(), duration: 90, counts: true }
	];
	const now = new Date(2026, 11, 20, 12);
	assert.equal(yearReview(list, 2026, { goal: KRAFT1, tracking, now }).zone2.minutes, 300);
	assert.equal(yearReview(list, 2026, { goal: KRAFT1, tracking, now, activities: acts }).zone2.minutes, 345);
});

test('Ausdauer: der Schnitt teilt durch die Wochen ab der ersten zählenden Aktivität, wenn sie vor der ersten Einheit liegt', () => {
	const list = Array.from({ length: 4 }, (_, i) => ent(week(i + 6), { cardio: z2(30) })); // Wochen 7 bis 10
	const act = (i, counts = true) => ({ started: week(i, 3).toISOString(), duration: 60, counts });
	const run = (activities) => yearReview(list, 2026, { goal: KRAFT1, tracking, now: week(9, 6), activities });
	assert.deepEqual(run([]).zone2, { minutes: 120, perWeek: 30 });
	assert.deepEqual(run([act(0), act(1)]).zone2, { minutes: 240, perWeek: 24 }, '240 min in 10 Wochen, nicht in 4');
	assert.deepEqual(run([act(0, false)]).zone2, { minutes: 120, perWeek: 30 }, 'was nicht zählt, verlängert den Schnitt nicht');
	assert.equal(run([act(0), act(1)]).soll.weeks, 4, 'Wochen mit Soll weiter ab der ersten Einheit');
});

test('Jahresgrenzen nach Kalenderwoche: KW 1 ab 29. 12. 2025, KW 53 bis 3. 1. 2027; Bestwerte gegen den früheren Verlauf', () => {
	const list = [
		ent(new Date(2025, 11, 28, 17), { sets: [set('bp', 60, 10)], cardio: z2(40) }), // So der KW 52 2025
		ent(new Date(2025, 11, 30, 17), { sets: [set('bp', 55, 10)], cardio: z2(20) }), // Di der KW 1 2026, schwächer als 2025
		ent(new Date(2026, 0, 9, 17), { sets: [set('bp', 62.5, 10)] }), // Bestwert
		ent(new Date(2027, 0, 2, 17), { sets: [set('bp', 65, 10)], cardio: z2(15) }), // Sa der KW 53 2026: Bestwert
		ent(new Date(2027, 0, 4, 17), { sets: [set('bp', 70, 10)] }) // Mo der KW 1 2027
	];
	const acts = [new Date(2025, 11, 28, 10), new Date(2025, 11, 29, 10), new Date(2027, 0, 3, 10), new Date(2027, 0, 4, 10)]
		.map((d, i) => ({ started: d.toISOString(), duration: 10 ** i, counts: true }));
	const opts = { goal: KRAFT1, tracking, now: new Date(2027, 0, 20) };
	const r = yearReview(list, 2026, { ...opts, activities: acts });
	assert.equal(r.einheiten.value, 3);
	assert.deepEqual(r.bestwerte, { value: 2, exercises: 1 });
	assert.equal(r.zone2.minutes, 35 + 10 + 100);
	assert.deepEqual(r.soll, { value: 2, weeks: 53 }, 'alle 53 Wochen des Jahres; KW 1 und KW 53 erfüllt (mit den Aktivitäten)');
	assert.deepEqual([yearReview(list, 2025, opts).einheiten.value, yearReview(list, 2027, opts).einheiten.value], [1, 1], 'jede Einheit in genau einem Jahr');
	// spätere Einheiten als „jetzt“ zählen nicht
	assert.equal(yearReview(list, 2026, { ...opts, now: new Date(2026, 0, 5) }).einheiten.value, 1);
	// Bestwerte nennen die Übungen (recordTimeline mit Schlüsseln)
	assert.deepEqual(recordTimeline(list, tracking).map((x) => x.keys), [[], [], ['bp'], ['bp'], ['bp']]);
});

test('Anfang Jänner: die letzte Kalenderwoche läuft noch und ist erst nach dem Sonntag verfehlt', () => {
	const goal = { kraft: 1, zone2: 0 };
	const list = [ent(new Date(2026, 11, 22, 17))]; // KW 52
	const soll = (now, more = []) => yearReview([...list, ...more], 2026, { goal, tracking, now }).soll;
	assert.deepEqual(soll(new Date(2027, 0, 2, 9)), { value: 1, weeks: 1 }, 'KW 53 noch offen');
	assert.deepEqual(soll(new Date(2027, 0, 3, 20)), { value: 1, weeks: 1 }, 'auch am Sonntagabend');
	assert.deepEqual(soll(new Date(2027, 0, 4, 9)), { value: 1, weeks: 2 });
	assert.deepEqual(soll(new Date(2027, 0, 3, 20), [ent(new Date(2027, 0, 3, 17))]), { value: 2, weeks: 2 });
});

test('Zeitraum des Jahres: Montag der KW 1 bis Sonntag der letzten KW, lückenlos', () => {
	assert.equal(yearSpanText(2026), '29.12.2025 bis 3.1.2027');
	assert.equal(yearSpanText(2027), '4.1.2027 bis 2.1.2028');
	for (let y = 2024; y < 2040; y++) {
		const { from, to } = yearSpan(y);
		assert.deepEqual([from.getDay(), to.getDay()], [1, 0], String(y));
		const next = yearSpan(y + 1).from;
		assert.deepEqual(new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1), next, String(y));
	}
});

test('längste Serie: pausierte Wochen und Wochen ohne Soll unterbrechen nicht, verfehlte schon; Monate über den Donnerstag', () => {
	// KW 2–5 erfüllt, KW 6 (2. 2.) verfehlt, KW 7–9 erfüllt, KW 10 (2. 3.) verfehlt, KW 11–12 erfüllt
	const hit = [0, 1, 2, 3, 5, 6, 7, 9, 10];
	const list = hit.map((i) => ent(week(i)));
	const r = yearReview(list, 2026, { goal: { kraft: 1, zone2: 0 }, tracking, now: new Date(2026, 11, 20) });
	assert.equal(r.serie.value, 4);
	const progress = { v: 1, pauses: [{ from: '2026-02-02', to: '2026-02-08', at: '2026-02-02T08:00:00Z' }, { from: '2026-03-02', to: '2026-03-08', at: '2026-03-02T08:00:00Z' }] };
	const p = yearReview(list, 2026, { goal: { kraft: 1, zone2: 0 }, progress, tracking, now: new Date(2026, 11, 20) });
	assert.deepEqual(p.serie, { value: 9, from: '2026-01-05', to: '2026-03-16' });
	assert.equal(yearCards(p).find((c) => c.key === 'serie').sub, 'Januar bis März');
	// eine Woche ohne Kraft-Soll (KW 6) unterbricht nicht: KW 2–9 ohne KW 6 = 7
	const noSoll = (mon) => (mon.getMonth() === 1 && mon.getDate() === 2 ? { kraft: 0, zone2: 0 } : { kraft: 1, zone2: 0 });
	assert.equal(yearReview(list, 2026, { goal: noSoll, tracking, now: new Date(2026, 11, 20) }).serie.value, 7);
	// KW 53 (28. 12. 2026 bis 3. 1. 2027): Donnerstag 31. 12., also Dezember
	const dec = [ent(new Date(2026, 11, 29, 17))];
	assert.equal(yearCards(yearReview(dec, 2026, { goal: { kraft: 1, zone2: 0 }, tracking, now: new Date(2026, 11, 30) })).find((c) => c.key === 'serie').sub, 'im Dezember');
	// KW 1 2026 beginnt am 29. 12. 2025, ihr Donnerstag ist der 1. 1.: Januar
	const jan = [ent(new Date(2025, 11, 30, 17))];
	assert.equal(yearCards(yearReview(jan, 2026, { goal: { kraft: 1, zone2: 0 }, tracking, now: new Date(2026, 0, 20) })).find((c) => c.key === 'serie').sub, 'im Januar');
});

test('Wochen mit Soll: die laufende Woche zählt erst, wenn ihr Soll erfüllt ist (Review EF-4)', () => {
	const goal = { kraft: 1, zone2: 0 };
	// KW 49 (30. 11.) erfüllt, KW 50 (7. 12.) verfehlt, KW 51 (14. 12.) erfüllt; jetzt Montag 21. 12. vor dem Training
	const list = [ent(new Date(2026, 10, 30, 17)), ent(new Date(2026, 11, 15, 17))];
	const monday = new Date(2026, 11, 21, 8);
	assert.deepEqual(yearReview(list, 2026, { goal, tracking, now: monday }).soll, { value: 2, weeks: 3 }, 'die offene Woche ist noch nicht verfehlt');
	assert.equal(yearCards(yearReview(list, 2026, { goal, tracking, now: monday })).find((c) => c.key === 'soll').sub, 'von 3\u00a0Wochen mit Soll');
	// am Donnerstag nach der ersten Einheit der Woche: erfüllt, jetzt zählt sie mit
	const thursday = new Date(2026, 11, 24, 20);
	assert.deepEqual(yearReview([...list, ent(new Date(2026, 11, 22, 17))], 2026, { goal, tracking, now: thursday }).soll, { value: 3, weeks: 4 });
	// noch ohne Einheit am Donnerstag: weiter offen, nicht verfehlt
	assert.deepEqual(yearReview(list, 2026, { goal, tracking, now: thursday }).soll, { value: 2, weeks: 3 });
	// im Januar ist die letzte Woche des Jahres vorbei und zählt auch verfehlt
	const jan = yearReview(list, 2026, { goal, tracking, now: new Date(2027, 0, 20) }).soll;
	assert.equal(jan.weeks - jan.value, 3, 'KW 50, 52 und 53 verfehlt');
});

test('Zeitfenster 15. 12.–31. 1.; das erste Jahr bis Ende Februar (G)', () => {
	assert.equal(reviewYear(new Date(2026, 11, 14, 23, 59)), null);
	assert.equal(reviewYear(new Date(2026, 11, 15, 0, 0)), 2026);
	assert.equal(reviewYear(new Date(2026, 11, 31, 23)), 2026);
	assert.equal(reviewYear(new Date(2027, 0, 31, 23, 59)), 2026);
	assert.equal(YEAR_FIRST, 2026);
	assert.equal(reviewYear(new Date(2027, 1, 28, 20)), 2026, 'Rückfall im ersten Jahr');
	assert.equal(reviewYear(new Date(2027, 2, 1, 0)), null);
	assert.equal(reviewYear(new Date(2027, 11, 15)), 2027);
	assert.equal(reviewYear(new Date(2028, 0, 31)), 2027);
	assert.equal(reviewYear(new Date(2028, 1, 1)), null, 'ab dem zweiten Jahr endet es am 31. 1.');
	assert.equal(reviewYear(new Date(2026, 5, 1)), null);
	assert.equal(reviewEnd(2026), '2027-02-28');
	assert.equal(reviewEnd(2027), '2028-01-31');
	assert.equal(endText(reviewEnd(2027)), '31.1.');
});

test('Mindestanzahl: ab 10 Einheiten im Jahr; Schalter aus = keine Zeile', () => {
	assert.equal(YEAR_MIN_SESSIONS, 10);
	const nine = Array.from({ length: 9 }, (_, i) => ent(week(i)));
	const now = new Date(2026, 11, 20);
	assert.equal(yearOffer(nine, { now }), null);
	// Einheiten des Vorjahres zählen nicht mit
	assert.equal(yearOffer([...nine, ent(new Date(2025, 5, 1, 17))], { now }), null);
	// der 2. Jänner 2027 liegt in der KW 53 und macht die zehnte voll
	assert.equal(yearOffer([...nine, ent(new Date(2027, 0, 2, 17))], { now: new Date(2027, 0, 5) })?.year, 2026);
	const ten = [...nine, ent(week(20))];
	assert.deepEqual(yearOffer(ten, { now }), { year: 2026, fresh: true, end: '2027-02-28' });
	assert.equal(yearOffer(ten, { now, show: false }), null);
	assert.equal(yearOffer(ten, { now: new Date(2026, 11, 14) }), null, 'vor dem Fenster');
	// im Januar blickt die Zeile auf das Vorjahr
	assert.equal(yearOffer(ten, { now: new Date(2027, 0, 10) }).year, 2026);
});

test('„Neu“ einmal: progress.year merkt den Tag, der spätere gewinnt beim Abgleich', () => {
	assert.equal(yearSeen({}, 2026), false);
	const seen = markYearSeen({ v: 1, pauses: [] }, 2026, new Date(2026, 11, 16, 9));
	assert.equal(seen.year, '2026-12-16');
	assert.equal(yearSeen(seen, 2026), true);
	assert.equal(markYearSeen(seen, 2026, new Date(2026, 11, 20)), null, 'schon gesehen: nichts zu speichern');
	assert.equal(yearSeen(seen, 2027), false, 'im nächsten Jahr wieder neu');
	// im Februar des ersten Jahres geöffnet gilt für 2026
	assert.equal(yearSeen({ year: '2027-02-20' }, 2026), true);
	const ten = Array.from({ length: 10 }, (_, i) => ent(week(i)));
	assert.equal(yearOffer(ten, { now: new Date(2026, 11, 20), progress: seen }).fresh, false);
	// Prüfung: nur gültiger Tag
	assert.equal(validProgress({ year: '2026-12-16' }).year, '2026-12-16');
	assert.equal('year' in validProgress({ year: 2026 }), false);
	assert.equal('year' in validProgress({ year: '2026-13-40' }), false);
	// Abgleich: später gewinnt in beide Richtungen, nie zurück zu „Neu“
	assert.equal(mergeProgress({}, { year: '2026-12-16' }, {}).year, '2026-12-16');
	assert.equal(mergeProgress({}, {}, { year: '2026-12-18' }).year, '2026-12-18');
	assert.equal(mergeProgress({ year: '2026-12-16' }, { year: '2026-12-16' }, { year: '2025-12-20' }).year, '2026-12-16');
	assert.equal(mergeProgress({}, { year: '2026-12-16' }, { year: '2026-12-20', show: false }).year, '2026-12-20');
	// unbekannte Schlüssel und übrige Felder bleiben
	const m = mergeProgress({}, { year: '2026-12-16' }, { celebrated: { 'einheiten-10': '2026-03-01' }, zukunft: 1 });
	assert.equal(m.zukunft, 1);
	assert.equal(m.celebrated['einheiten-10'], '2026-03-01');
	assert.ok(JSON.stringify(validProgress(m)).length < 10000);
});

test('Karten: 0 entfällt, Einzahl, Ausdauer in Stunden ab 2 h, Zahlen mit Leerzeichen geschützt', () => {
	const r = { einheiten: { value: 12, kraft: 1 }, soll: { value: 0, weeks: 30 }, bestwerte: { value: 1, exercises: 1 }, zone2: { minutes: 90, perWeek: 2 }, serie: { value: 1, from: '2026-05-04', to: '2026-05-04' } };
	const c = yearCards(r);
	assert.deepEqual(c.map((x) => x.key), ['einheiten', 'bestwerte', 'zone2', 'serie']);
	assert.equal(c[0].sub, 'davon 1× Kraft');
	assert.equal(c[1].title, 'Bestwert');
	assert.equal(c[1].sub, 'in 1 Übung');
	assert.equal(c[2].num, '90');
	assert.equal(c[2].title, 'min Ausdauer');
	assert.equal(c[3].title, 'Woche längste Serie');
	assert.equal(c[3].sub, 'im Mai');
	const big = yearCards({ ...r, zone2: { minutes: 1860, perWeek: 36 } }).find((x) => x.key === 'zone2');
	assert.deepEqual([big.num, big.title, big.sub], ['31', 'Stunden Ausdauer', 'im Schnitt 36 min pro Woche']);
	// keine Punkte, Ranglisten oder Vergleiche
	for (const x of c) assert.equal(/punkte|rang|platz|besser als|andere/i.test(`${x.title} ${x.sub}`), false);
});

test('Datenschutz: „Dein Jahr“ nie in Mitteilungen, CSV, Health, Push oder Service Worker; keine Körperdaten im Modul', async () => {
	for (const f of ['lib/push.js', 'lib/localNotify.js', 'lib/health.js', 'lib/stats.js', 'lib/csv.js', 'service-worker.js']) {
		const s = (await src(f)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
		for (const word of ['yearReview', 'Dein Jahr', 'yearOffer', 'progress.year']) assert.equal(s.includes(word), false, `${f} enthält ${word}`);
	}
	assert.equal(CSV_HEADER.some((h) => /jahr/i.test(h)), false);
	const code = (await src('lib/yearReview.js')).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*\*[\s\S]*?\*\//g, '');
	assert.equal(/profile|body_log|bodyLog|bodyMore|hr_|hrAvg|shoulder|kcal|energy/.test(code), false);
});

test('leere Einheit (unter 10 min, ohne Satz und Ausdauer) zählt nicht zu den Einheiten des Jahres', () => {
	const list = [ent(week(0)), ent(week(1)), ent(week(2), { duration: 3 })];
	const r = yearReview(list, 2026, { goal: KRAFT1, tracking, now: new Date(2026, 11, 20) });
	assert.equal(r.einheiten.value, 2);
});
