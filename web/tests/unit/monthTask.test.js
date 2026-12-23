import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	MONTH_TASKS, monthWeeks, validMonth, currentChoice, chooseTask, markMonthDone, taskProgress, offerTasks, monthRow,
	monthCelebration, planDaysOf, taskMonth
} from '../../src/lib/monthTask.js';
import { validProgress, mergeProgress } from '../../src/lib/progressField.js';

process.env.TZ = 'Europe/Vienna';

const day = (y, m, d, h = 17) => new Date(y, m - 1, d, h).toISOString();
const kraft = (iso, extra = {}) => ({ started: iso, kind: 'kraft', rpe: 7, cardio: [], sets: [{ key: 'bp', kg: 80, reps: 8, type: '', rpe: 8 }], ...extra });
const goal = { kraft: 2, zone2: 40 };
const ctx = (entries, more = {}) => ({ entries, goal, activities: [], paused: () => false, tracking: () => 'weight_reps', planDays: 3, ...more });

test('höchstens fünf Aufgaben, Kennungen wie in progressField', () => {
	assert.equal(MONTH_TASKS.length, 5);
	assert.deepEqual(MONTH_TASKS.map((t) => t.id), ['kraft', 'ausdauer', 'anstrengung', 'reserve', 'neu']);
	assert.ok(!MONTH_TASKS.some((t) => /schulter/i.test(t.id + t.title)), 'kein Schulterwert (hat keinen leeren Zustand)');
});

test('Wochen des Monats nach dem Donnerstag (ISO)', () => {
	// Dezember 2026: Montag 30.11. (Do 3.12.) bis Montag 28.12. (Do 31.12.)
	const w = monthWeeks('2026-12').map((d) => `${d.getDate()}.${d.getMonth() + 1}.`);
	assert.deepEqual(w, ['30.11.', '7.12.', '14.12.', '21.12.', '28.12.']);
	assert.equal(monthWeeks('2027-02').length, 4);
});

test('Wahl am Konto: gültig, nur der laufende Monat, Beenden, gefeiert merken', () => {
	const now = new Date(2026, 11, 9);
	assert.equal(validMonth({ m: '2026-12', task: 'schulter' }), null);
	assert.equal(validMonth({ m: '2026-13', task: 'kraft' }), null);
	const p = chooseTask({ v: 1, pauses: [] }, 'kraft', now);
	assert.equal(currentChoice(p, now).task, 'kraft');
	assert.equal(currentChoice(p, new Date(2027, 0, 4)), null, 'in der ersten Woche des neuen Monats keine Wahl');
	assert.equal(chooseTask(p, null, now).month, undefined);
	const done = markMonthDone(p, '2026-12', now);
	assert.equal(done.month.done, '2026-12-09');
	assert.equal(markMonthDone(done, '2026-12', now), null, 'nur einmal');
	assert.equal(validProgress({ v: 1, pauses: [], month: { m: 'x' } }).month, undefined);
	assert.deepEqual(validProgress(done).month, done.month);
});

test('Abgleich: gleiche Wahl → gefeiert bleibt; neuere Wahl hier gewinnt', () => {
	const now = new Date(2026, 11, 9);
	const base = chooseTask({ v: 1, pauses: [] }, 'kraft', now);
	const server = markMonthDone(base, '2026-12', now);
	assert.equal(mergeProgress(base, base, server).month.done, '2026-12-09');
	const local = chooseTask(base, 'neu', now);
	assert.equal(mergeProgress(base, local, server).month.task, 'neu');
});

test('Kraft-Soll jede Woche: Wochen zählen, geschafft erst mit allen; Pause zählt nicht', () => {
	const now = new Date(2026, 11, 31, 20);
	const all = [];
	for (const d of [1, 3, 8, 10, 15, 17, 22, 24, 29, 30]) all.push(kraft(day(2026, 12, d)));
	const p = taskProgress('kraft', '2026-12', ctx(all), now);
	assert.deepEqual([p.value, p.target, p.done], [5, 5, true]);
	const missing = all.filter((e) => !e.started.startsWith('2026-12-15') && !e.started.startsWith('2026-12-17'));
	const q = taskProgress('kraft', '2026-12', ctx(missing), now);
	assert.equal(q.done, false);
	assert.equal(q.over, true);
	assert.equal(q.text, '4 von 5 Wochen');
	// die verpasste Woche ist pausiert → zählt nicht, dann geschafft
	const paused = (w) => w.start.getDate() === 14;
	assert.equal(taskProgress('kraft', '2026-12', ctx(missing, { paused }), now).done, true);
});

test('Anstrengung: jede Einheit, so viele wie der Plan im Monat vorsieht', () => {
	const now = new Date(2026, 11, 31, 20);
	const list = Array.from({ length: 15 }, (_, i) => kraft(day(2026, 12, i + 1)));
	assert.equal(taskProgress('anstrengung', '2026-12', ctx(list), now).done, true, '3 Tage × 5 Wochen = 15');
	const one = list.map((e, i) => (i === 3 ? { ...e, rpe: 0 } : e));
	const p = taskProgress('anstrengung', '2026-12', ctx(one), now);
	assert.equal(p.done, false);
	assert.equal(p.over, true);
});

test('Reserve: jeder Arbeitssatz (ohne Zeit, Aufwärmsätze egal), Versagen zählt', () => {
	const now = new Date(2026, 11, 31, 20);
	const list = Array.from({ length: 10 }, (_, i) => kraft(day(2026, 12, i + 1), {
		sets: [{ key: 'bp', type: 'warmup', rpe: 0 }, { key: 'bp', type: '', rpe: 0, failure: true }, { key: 'plank', type: '', rpe: 0, seconds: 30 }]
	}));
	const tracking = (k) => (k === 'plank' ? 'time' : 'weight_reps');
	assert.equal(taskProgress('reserve', '2026-12', ctx(list, { tracking }), now).done, true, '2 × 5 Wochen = 10');
	const miss = [...list.slice(0, 9), kraft(day(2026, 12, 20), { sets: [{ key: 'bp', type: '', rpe: 0 }] })];
	assert.equal(taskProgress('reserve', '2026-12', ctx(miss, { tracking }), now).done, false);
});

test('Neue Übung: nur, was vor dem Monat nie gemacht wurde', () => {
	const now = new Date(2026, 11, 20);
	const old = kraft(day(2026, 11, 20));
	const same = kraft(day(2026, 12, 3));
	assert.equal(taskProgress('neu', '2026-12', ctx([old, same]), now).done, false);
	const fresh = kraft(day(2026, 12, 4), { sets: [{ key: 'kh_rudern', type: '', reps: 10 }] });
	assert.equal(taskProgress('neu', '2026-12', ctx([old, same, fresh]), now).done, true);
	const warm = kraft(day(2026, 12, 5), { sets: [{ key: 'x', type: 'warmup', reps: 10 }] });
	assert.equal(taskProgress('neu', '2026-12', ctx([old, warm]), now).done, false, 'Aufwärmsätze zählen nicht');
});

test('Vorschläge nur aus dem Plan, nie darüber', () => {
	const none = offerTasks('2026-12', ctx([], { goal: { kraft: 0, zone2: 0 }, planDays: 0 }));
	assert.deepEqual(none, []);
	const onlyEnd = offerTasks('2026-12', ctx([], { goal: { kraft: 0, zone2: 60 }, planDays: 1 }));
	assert.deepEqual(onlyEnd.map((t) => t.id), ['ausdauer', 'anstrengung']);
	assert.equal(offerTasks('2026-12', ctx([])).length, 5);
	assert.equal(planDaysOf([{ kind: 'kraft' }, { kind: 'ausdauer' }, { kind: 'ausdauer', optional: false }]), 2);
	assert.equal(monthRow({}, ctx([], { goal: { kraft: 0, zone2: 0 }, planDays: 0 }), new Date(2026, 11, 9)), null);
});

test('Zeile: wählen, neu wählen im nächsten Monat, Stand ohne „verfehlt“', () => {
	const now = new Date(2026, 11, 9);
	assert.deepEqual(monthRow({}, ctx([]), now), { state: 'choose', m: '2026-12', name: 'Dezember', again: false });
	const prev = chooseTask({}, 'kraft', new Date(2026, 10, 3));
	assert.equal(monthRow(prev, ctx([]), now).again, true);
	const row = monthRow(chooseTask({}, 'kraft', now), ctx([kraft(day(2026, 12, 1))]), now);
	assert.equal(row.state, 'open');
	assert.doesNotMatch(JSON.stringify(row), /verfehlt|nicht geschafft/i);
});

test('Feier beim Speichern nur beim Übergang und nur einmal', () => {
	const now = new Date(2026, 11, 4, 20);
	const prog = chooseTask({}, 'neu', now);
	const old = kraft(day(2026, 11, 20));
	const fresh = kraft(day(2026, 12, 4), { sets: [{ key: 'kh_rudern', type: '', reps: 10 }] });
	const c = monthCelebration({ prog, before: [old], after: [old, fresh], ctx: ctx([]), now });
	assert.deepEqual(c, { m: '2026-12', task: 'neu', title: 'Eine neue Übung ausprobieren' });
	assert.equal(monthCelebration({ prog, before: [old, fresh], after: [old, fresh, kraft(day(2026, 12, 4, 19))], ctx: ctx([]), now }), null);
	assert.equal(monthCelebration({ prog: markMonthDone(prog, '2026-12', now), before: [old], after: [old, fresh], ctx: ctx([]), now }), null);
	assert.equal(monthCelebration({ prog: {}, before: [old], after: [old, fresh], ctx: ctx([]), now }), null);
});

test('Datenschutz: nie in Mitteilungen, CSV, Health, Push', () => {
	for (const f of ['push.js', 'localNotify.js', 'stats.js', 'health.js', 'csv.js']) {
		assert.doesNotMatch(readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8'), /monthTask/, f);
	}
	assert.doesNotMatch(readFileSync(new URL('../../../backend/push/scheduled.go', import.meta.url), 'utf8'), /month"|"month/);
});

test('L-T37: Hinweise mit der Zahl aus dem Plan, Zähltext „Kraft n von m“, nie „Krafttraining“', () => {
	const offers = offerTasks('2026-12', ctx([]));
	const hint = (id) => offers.find((t) => t.id === id).hint;
	const nb = ' ';
	assert.match(hint('kraft'), new RegExp(`^Jede Woche \\d+×${nb}Kraft wie im Plan\\.$`));
	assert.match(hint('ausdauer'), new RegExp(`^Jede Woche \\d+${nb}min Ausdauer wie im Plan\\.$`));
	assert.match(hint('anstrengung'), /^Bei \d+ Einheiten im Abschluss die Anstrengung angeben\.$/);
	assert.match(hint('reserve'), new RegExp(`^Bei \\d+×${nb}Kraft nach jedem Arbeitssatz „Wie viele hättest du noch geschafft\\?“ beantworten\\.$`));
	assert.equal(hint('neu'), `Eine neue Übung ausprobieren, z.${nb}B. über „Tauschen“.`);
	for (const t of offers) assert.doesNotMatch(t.hint, /Krafttraining|–/);
	assert.match(taskProgress('reserve', '2026-12', ctx([]), new Date(2026, 11, 15)).text, /^Kraft \d+ von \d+$/);
});

test('Leere Einheiten zählen nicht; eine geschaffte und gefeierte Aufgabe bleibt geschafft (19. 12. 2026)', () => {
	const now = new Date(2026, 11, 9, 20);
	const empty = kraft(day(2026, 12, 8), { sets: [], rpe: 0, duration: 3 });
	// „Anstrengung“: die leere Einheit ohne Angabe macht die Aufgabe nicht unerreichbar
	assert.equal(taskProgress('anstrengung', '2026-12', ctx([kraft(day(2026, 12, 1)), empty]), now).over, false);
	// Kraft-Soll: eine leere Einheit zählt nicht als zweite Kraft-Einheit
	const p = taskProgress('kraft', '2026-12', ctx([kraft(day(2026, 12, 7)), empty]), now);
	assert.equal(p.value, 0);
	// schon gefeiert (`done`): bleibt „geschafft“, auch wenn die neue Zählung weniger zählt
	const prog = { month: { ...chooseTask({}, 'kraft', now).month, done: '2026-12-08' } };
	assert.equal(monthRow(prog, ctx([kraft(day(2026, 12, 7)), empty]), now).state, 'done');
});

// Prüfung 23. 12. 2026 (LOG2-01): Ziel und Zählung im selben Raster, auch wenn die Wochen über den Monat hinausreichen
test('Plan Mo + Fr: alle Termine der Wochen des Monats gemacht → Anstrengung und Reserve geschafft', () => {
	const plan = (mons) => mons.flatMap((d) => [0, 4].map((off) => kraft(new Date(d.getFullYear(), d.getMonth(), d.getDate() + off, 17).toISOString())));
	for (const m of ['2026-12', '2027-04', '2027-07']) {
		const list = plan(monthWeeks(m));
		const last = monthWeeks(m).at(-1);
		const now = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 6, 20);
		const c = ctx(list, { planDays: 2 });
		const a = taskProgress('anstrengung', m, c, now);
		assert.deepEqual([a.value, a.target, a.done], [list.length, list.length, true], m);
		const r = taskProgress('reserve', m, c, now);
		assert.deepEqual([r.value, r.target, r.done], [list.length, list.length, true], m);
	}
});

test('Die Aufgabe gehört zum Monat der Woche: 30. 11. und 1.–3. 1. zählen zum Dezember', () => {
	assert.equal(taskMonth(new Date(2026, 10, 29, 12)), '2026-11');
	assert.equal(taskMonth(new Date(2026, 10, 30, 12)), '2026-12');
	assert.equal(taskMonth(new Date(2027, 0, 3, 23)), '2026-12');
	assert.equal(taskMonth(new Date(2027, 0, 4, 0)), '2027-01');
	assert.equal(taskMonth(new Date(2027, 2, 28, 12)), '2027-03', 'Sommerzeit');
	const prog = chooseTask({}, 'kraft', new Date(2026, 11, 10));
	assert.equal(currentChoice(prog, new Date(2027, 0, 1, 18))?.task, 'kraft', 'am 1. 1. läuft die Dezember-Aufgabe noch');
	assert.equal(currentChoice(prog, new Date(2027, 0, 4, 8)), null);
	// letzte Einheit der Woche am Fr 1. 1.: Kraft-Soll der fünften Woche zählt noch
	const list = monthWeeks('2026-12').flatMap((d) => [0, 4].map((off) => kraft(new Date(d.getFullYear(), d.getMonth(), d.getDate() + off, 17).toISOString())));
	const row = monthRow(prog, ctx(list), new Date(2027, 0, 1, 20));
	assert.deepEqual([row.m, row.state, row.progress.text], ['2026-12', 'done', '5 von 5 Wochen']);
});
