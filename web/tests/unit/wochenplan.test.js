import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easter, holidaysOf, holidayOn, holidaySeason } from '../../src/lib/holidays.js';
import { slotsIn, slotsText, offFor, missedKraft, pauseSuggestions, spanShort, hasTrained, trainedDays } from '../../src/lib/pause.js';
import { addBreak, pausedDays } from '../../src/lib/progressField.js';
import { planOn, withAhead, aheadFor, budgetFor, AHEAD_MAX } from '../../src/lib/schedule.js';
import { weekDays, catchUp, headLine, nextPlanned, todayPlan, stripState } from '../../src/lib/today.js';

// Wochenplanung neu (Lukas 20. 12. 2026): Feiertage, Pause auf den Tag genau mit zwei Vorschlägen, Vorplanen.
// Kalender Dezember 2026: Mo 14., Mo 21., Fr 25. (Christtag), Sa 26. (Stefanitag); Wien (helpers/tz.js).

const gk = { id: 'r_gk', name: 'Ganzkörper A', kind: 'kraft' };
const aus = { id: 'r_aus', name: 'Ausdauer', kind: 'ausdauer' };
const list = [gk, aus];
// Mo und Do Kraft, Mi Ausdauer, Sa Bonus
const plan = [
	{ day: 1, time: '17:00', kind: 'kraft', routine: 'r_gk', optional: false },
	{ day: 3, time: '17:00', kind: 'ausdauer', routine: 'r_aus', optional: false },
	{ day: 4, time: '17:00', kind: 'kraft', routine: 'r_gk', optional: false },
	{ day: 6, time: '10:00', kind: 'ausdauer', routine: 'r_aus', optional: true }
];
const minutes = (r) => (r.kind === 'ausdauer' ? 40 : 60);
const entry = (d, extra = {}) => ({ id: `s_${d.toISOString()}`, started: d.toISOString(), kind: 'kraft', template: 'r_gk', name: 'Ganzkörper A', duration: 55, setsPlanned: 12, pending: false, sets: [], cardio: [], ...extra });

test('Feiertage Österreich (Arbeitsruhegesetz § 7 Abs. 2): feste und bewegliche, Ostern nach Gauß', () => {
	assert.equal(holidayOn('2026-12-25'), 'Christtag');
	assert.equal(holidayOn('2026-12-26'), 'Stefanitag');
	assert.equal(holidayOn('2026-12-24'), '', 'Heiliger Abend ist kein gesetzlicher Feiertag');
	assert.equal(holidayOn(new Date(2027, 0, 6)), 'Heilige Drei Könige');
	assert.deepEqual([easter(2026), easter(2027), easter(2028)].map((d) => `${d.getMonth() + 1}/${d.getDate()}`), ['4/5', '3/28', '4/16']);
	assert.equal(holidayOn('2027-03-29'), 'Ostermontag');
	assert.equal(holidayOn('2027-05-06'), 'Christi Himmelfahrt');
	assert.equal(holidayOn('2027-05-17'), 'Pfingstmontag');
	assert.equal(holidayOn('2027-05-27'), 'Fronleichnam');
	assert.equal(holidaysOf(2026).size, 13);
	assert.deepEqual(holidaySeason(new Date(2026, 11, 20)), { to: '2027-01-10' });
	assert.deepEqual(holidaySeason(new Date(2027, 0, 6)), { to: '2027-01-10' });
	assert.equal(holidaySeason(new Date(2026, 11, 14)), null);
	assert.equal(holidaySeason(new Date(2027, 0, 7)), null);
});

test('Wochenleiste: Feiertag und pausierte Tage im Namen, offener Termin an einem pausierten Tag ist „pausiert“', () => {
	const now = new Date(2026, 11, 21, 9);
	const paused = (k) => k >= '2026-12-24' && k <= '2026-12-27';
	const days = weekDays({ plan, list, now, paused });
	const fri = days[4];
	assert.equal(fri.holiday, 'Christtag');
	assert.equal(fri.paused, true);
	assert.equal(days[3].paused, true);
	assert.equal(stripState(days[3]).state, 'paused', 'Do mit Termin');
	assert.equal(stripState(days[0]).state, 'planned');
	assert.equal(stripState(fri).state, 'paused', 'auch ohne Termin pausiert');
	assert.equal(stripState(days[6]).state, 'paused');
});

test('pausierte Tage zählen nicht: Umplanen, Kopfzeile, nächster Termin, Heute-Karte', () => {
	const thu = new Date(2026, 11, 24, 9);
	const missedMon = { now: new Date(2026, 11, 22, 9), plan, list, since: new Date(2026, 10, 1) };
	assert.ok(catchUp(missedMon), 'Montag ausgefallen: Umplanen bietet sich an');
	assert.equal(catchUp({ ...missedMon, paused: (k) => k === '2026-12-21' }), null, 'pausiert: nicht ausgefallen');
	assert.equal(nextPlanned({ plan, list, now: thu, paused: (k) => k >= '2026-12-24' && k <= '2026-12-28' }).label, 'Mi 17:00');
	const t = todayPlan({ plan, list, now: thu, paused: () => true });
	assert.equal(t.next?.paused, true);
	const line = headLine({ plan, list, now: new Date(2026, 11, 21, 9), paused: (k) => k !== '2026-12-21' });
	assert.ok(!/Do|Mi/.test(line?.text || ''), line?.text);
});

test('Termine im Zeitraum: Bonus zählt mit, aber nicht zum Soll; Abzüge pro Woche', () => {
	const s = slotsIn({ from: '2026-12-21', to: '2026-12-27', plan, list, minutes });
	assert.deepEqual([s.total, s.kraft, s.ausdauer], [4, 2, 2]);
	assert.deepEqual(s.weeks, { '2026-12-21': { kraft: 2, zone2: 40 } });
	assert.equal(slotsText(s), '4 Termine: 2× Kraft, 2× Ausdauer');
	assert.equal(slotsText(slotsIn({ from: '2026-12-22', to: '2026-12-22', plan, list, minutes })), 'Keine Termine');
	assert.deepEqual(offFor({ plan, list, minutes }, '2026-12-24', '2026-12-28'), { '2026-12-21': { kraft: 1, zone2: 0 }, '2026-12-28': { kraft: 1, zone2: 0 } });
	assert.equal(spanShort('2026-12-21', '2026-12-27'), '21.12. bis 27.12.');
});

test('Abzüge vom Ausdauer-Soll wie das Soll (Sammel-Release 20. 12.): mit `soll` zählen die Cardio-Minuten je Pflicht-Termin, auch bei Kraft', () => {
	const soll = (r) => (r.kind === 'kraft' ? 8 : 25);
	const s = slotsIn({ from: '2026-12-21', to: '2026-12-27', plan, list, minutes, soll });
	assert.equal(s.weeks['2026-12-21'].kraft, 2);
	const mandatory = slotsIn({ from: '2026-12-21', to: '2026-12-27', plan, list, minutes });
	assert.notDeepEqual(s.weeks, mandatory.weeks);
	assert.equal(s.weeks['2026-12-21'].zone2 % 1, 0);
	assert.ok(s.weeks['2026-12-21'].zone2 >= 16, 'Aufwärmen der zwei Kraft-Termine zählt mit');
});

test('Ausfall-Erkennung: nur echte Ausfälle der letzten 14 Tage, erfüllte Wochen und pausierte Tage nicht', () => {
	const now = new Date(2026, 11, 20, 12); // So
	const goal = { kraft: 2, zone2: 150 };
	// Woche 7.–13.: beide Kraft gemacht; Woche 14.–20.: Mo gemacht, Do ausgefallen
	const entries = [new Date(2026, 11, 7, 17), new Date(2026, 11, 10, 17), new Date(2026, 11, 14, 17)].map((d) => entry(d));
	assert.deepEqual(missedKraft({ entries, plan, list, now, since: new Date(2026, 10, 1), goal }), ['2026-12-17']);
	assert.deepEqual(missedKraft({ entries, plan, list, now, since: new Date(2026, 10, 1), goal, paused: (k) => k === '2026-12-17' }), []);
	// Woche 7.–13. mit Soll erfüllt, obwohl an anderen Tagen: kein Ausfall
	const moved = [new Date(2026, 11, 8, 17), new Date(2026, 11, 11, 17), new Date(2026, 11, 14, 17), new Date(2026, 11, 17, 17)].map((d) => entry(d));
	assert.deepEqual(missedKraft({ entries: moved, plan, list, now, since: new Date(2026, 10, 1), goal }), []);
	// vor der Kontoerstellung zählt nichts
	assert.deepEqual(missedKraft({ entries: [], plan, list, now, since: new Date(2026, 11, 18), goal }), []);
});

test('zwei Vorschläge je Lage: ausgefallen, Woche, nächste Woche (mit Feiertagen), laufende Pause', () => {
	const ctx = { plan, list, minutes };
	// So 20.12. mit Ausfall am Do 17.
	const a = pauseSuggestions({ ...ctx, prog: {}, now: new Date(2026, 11, 20, 12), missed: ['2026-12-17'] });
	assert.equal(a.lage, 'ausgefallen');
	assert.deepEqual(a.items.map((i) => [i.title, i.from, i.to]), [['Ausgefallenes pausieren', '2026-12-17', '2026-12-19'], ['Ab heute 1 Woche', '2026-12-20', '2026-12-26']]);
	assert.match(a.items[0].note, /^1× Kraft ausgefallen$/);
	// trainiert am Fr 18.: Ausgefallenes reicht nicht über den trainierten Tag zurück, Zeitraum mit Einheit nie
	const t = pauseSuggestions({ ...ctx, prog: {}, now: new Date(2026, 11, 20, 12), missed: ['2026-12-17'], trained: ['2026-12-18'] });
	assert.notEqual(t.lage, 'ausgefallen');
	const t2 = pauseSuggestions({ ...ctx, prog: {}, now: new Date(2026, 11, 20, 12), missed: ['2026-12-15', '2026-12-17'], trained: ['2026-12-16'] });
	assert.deepEqual(t2.items[0] && [t2.items[0].from, t2.items[0].to], ['2026-12-17', '2026-12-19']);
	assert.equal(hasTrained(['2026-12-16'], '2026-12-15', '2026-12-17'), true);
	// Di 22.12., offene Termine: Rest dieser Woche, über die Feiertage
	const w = pauseSuggestions({ ...ctx, prog: {}, now: new Date(2026, 11, 22, 9), weekOpen: true });
	assert.equal(w.lage, 'woche');
	assert.deepEqual(w.items.map((i) => [i.title, i.from, i.to]), [['Rest dieser Woche', '2026-12-22', '2026-12-27'], ['Über die Feiertage', '2026-12-22', '2027-01-10']]);
	// Fr 11.12., außerhalb der Feiertagszeit: nächste Woche, 2 Wochen ab Montag
	const n = pauseSuggestions({ ...ctx, prog: {}, now: new Date(2026, 11, 11, 9) });
	assert.deepEqual(n.items.map((i) => [i.id, i.from, i.to]), [['next', '2026-12-14', '2026-12-20'], ['two', '2026-12-14', '2026-12-27']]);
	// laufende Pause: 1 Woche länger, heute beenden
	const now = new Date(2026, 11, 23, 9);
	const prog = addBreak({}, { from: '2026-12-21', to: '2026-12-27' }, now);
	const l = pauseSuggestions({ ...ctx, prog, now });
	assert.equal(l.lage, 'laeuft');
	assert.deepEqual(l.items.map((i) => [i.kind, i.to]), [['extend', '2027-01-03'], ['end', '2026-12-27']]);
	assert.match(l.items[1].note, /^Ab heute gilt wieder dein Plan · 3 Termine wieder offen$/);
	// geplante Pause: länger oder löschen
	const later = addBreak({}, { from: '2026-12-28', to: '2027-01-03' }, now);
	assert.deepEqual(pauseSuggestions({ ...ctx, prog: later, now }).items.map((i) => i.kind), ['extend', 'drop']);
	assert.match(pauseSuggestions({ ...ctx, prog: later, now }).items[1].note, /^Dein Plan läuft weiter · \d Termine wieder offen$/);
	// ohne Termine im Zeitraum kein Vorschlag
	assert.deepEqual(pauseSuggestions({ plan: [], list, minutes, prog: {}, now: new Date(2026, 11, 11, 9) }).items, []);
});

test('Vorplanen (`ahead`): verschieben, auslassen, Zeitbudget pro Woche; `once` gilt zuerst, alte Wochen fallen weg', () => {
	const now = new Date(2026, 11, 20, 12);
	let p = withAhead(plan, plan[0], '2026-12-21', { day: 2 }, now);
	assert.deepEqual(p[0].ahead, [{ week: '2026-12-21', day: 2 }]);
	assert.equal(planOn(p, new Date(2026, 11, 21)).length, 0);
	assert.equal(planOn(p, new Date(2026, 11, 22))[0].movedFrom, 1);
	assert.equal(planOn(p, new Date(2026, 11, 28)).length, 1, 'Woche danach normal');
	p = withAhead(p, p[2], '2026-12-21', { skip: true, budget: 30 }, now);
	assert.deepEqual(aheadFor(p[2], '2026-12-21'), { skip: true });
	assert.equal(budgetFor(p[2], '2026-12-21'), 30);
	assert.equal(budgetFor(p[2], '2026-12-28'), null);
	assert.equal(withAhead(p, p[0], '2026-12-21', null, now)[0].ahead, undefined, 'zurück: Feld fällt weg');
	assert.equal(withAhead(p, p[0], '2026-12-21', { day: 1 }, now)[0].ahead, undefined, 'gleicher Tag = keine Änderung');
	// `once` (ältere Clients) gilt vor `ahead`
	const both = [{ ...p[0], once: { week: '2026-12-21', day: 3 } }];
	assert.equal(planOn(both, new Date(2026, 11, 23))[0].movedFrom, 1);
	// vergangene Wochen fallen beim nächsten Schreiben weg, höchstens AHEAD_MAX
	const old = [{ ...plan[0], ahead: [{ week: '2026-12-07', day: 2 }] }];
	assert.deepEqual(withAhead(old, old[0], '2026-12-28', { day: 2 }, now)[0].ahead, [{ week: '2026-12-28', day: 2 }]);
	let many = plan;
	for (let i = 0; i < AHEAD_MAX + 2; i++) many = withAhead(many, many[0], `2027-0${1 + Math.floor(i / 4)}-${String(4 + (i % 4) * 7).padStart(2, '0')}`, { skip: true }, now);
	assert.equal(many[0].ahead.length, AHEAD_MAX);
	assert.ok(many[0].ahead.some((a) => a.week === '2027-03-11'), 'die neueste Änderung bleibt');
	// ungültige Einträge stören nicht
	assert.equal(planOn([{ ...plan[0], ahead: 'x' }], new Date(2026, 11, 21)).length, 1);
	assert.equal(planOn([{ ...plan[0], ahead: [{ week: '2026-12-21', day: 9 }] }], new Date(2026, 11, 21)).length, 1);
});

test('Pause aus dem Feld wirkt auf die Leiste: pausedDays wie die Zeiträume', () => {
	const now = new Date(2026, 11, 20, 12);
	const prog = addBreak({}, { from: '2026-12-24', to: '2026-12-27' }, now);
	const days = weekDays({ plan, list, now: new Date(2026, 11, 21, 9), paused: pausedDays(prog) });
	assert.deepEqual(days.map((d) => d.paused), [false, false, false, true, true, true, true]);
});

test('Erinnerung „Woche planen“: Feld tolerant, Woche ab Montag bzw. nächste, nicht festgelegt, nicht ganz pausiert', async () => {
	const { validPlanRemind, PLAN_REMIND_DEFAULT, planWeek, planDue, planDaysText, weekAheadText, pauseEndsToday, planRemindText } = await import('../../src/lib/planRemind.js');
	assert.deepEqual(validPlanRemind(null), { ...PLAN_REMIND_DEFAULT });
	assert.deepEqual(validPlanRemind({ on: false, mode: 'day', day: 6, time: '09:30', done: '2026-12-21' }), { on: false, mode: 'day', day: 6, time: '09:30', done: '2026-12-21' });
	assert.deepEqual(validPlanRemind({ mode: 'x', day: 3, time: '25:00', done: 5 }), { ...PLAN_REMIND_DEFAULT });
	assert.equal(planRemindText({}), 'Mit dem Wochenrückblick, So 19:00');
	assert.equal(planRemindText({}, false), 'So um 19:00', 'Rückblick aus: allein zur selben Zeit');
	assert.equal(planRemindText({ mode: 'day', day: 6, time: '09:00' }), 'Sa um 09:00');
	const key = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
	assert.equal(key(planWeek(new Date(2026, 11, 20, 19))), '2026-12-21');
	assert.equal(key(planWeek(new Date(2026, 11, 21, 8))), '2026-12-21', 'am Montag diese Woche');
	assert.equal(key(planWeek(new Date(2026, 11, 19, 9))), '2026-12-21');
	const mon = new Date(2026, 11, 21);
	assert.deepEqual(planDaysText(plan, mon, (k) => k === '2026-12-24'), { text: 'Mo Kraft · Mi Ausdauer · Sa Bonus', n: 3 });
	assert.equal(weekAheadText(plan, mon), 'Mo und Do Kraft, Mi Ausdauer, Sa Bonus');
	assert.equal(weekAheadText([...plan, { ...plan[0], time: '19:00' }], mon, (k) => k === '2026-12-24'), 'Mo Kraft, Mi Ausdauer, Sa Bonus', 'ohne pausierte Tage, je Tag einmal');
	assert.equal(weekAheadText(plan, mon, () => true), '');
	assert.deepEqual(planDue({}, plan, mon), { text: 'Mo Kraft · Mi Ausdauer · Do Kraft · Sa Bonus', n: 4, kw: 52 });
	assert.equal(planDue({ done: '2026-12-21' }, plan, mon), null);
	assert.equal(planDue({ on: false }, plan, mon), null);
	assert.equal(planDue({}, plan, mon, () => true), null);
	assert.equal(planDue({}, [], mon), null);
	const paused = (k) => k >= '2026-12-21' && k <= '2026-12-23';
	assert.equal(pauseEndsToday(paused, new Date(2026, 11, 23)), true);
	assert.equal(pauseEndsToday(paused, new Date(2026, 11, 22)), false);
});

test('lokale Mitteilungen (iPhone-App): Anhang am Rückblick, eigener Tag, ohne Rückblick So 19:00, Pause endet morgen', async () => {
	const { planNotifications } = await import('../../src/lib/localNotify.js');
	const { DEFAULT_NOTIFY } = await import('../../src/lib/notify.js');
	const notify = { ...DEFAULT_NOTIFY, reminder: false, catchup: false, plan };
	const now = new Date(2026, 11, 17, 8); // Do
	const week = { key: '2026-W51', week: 51, sessions: 0 };
	const of = (opts) => planNotifications({ notify, sessionDays: new Set(), now, week, ...opts });
	const weekly = of({ plan: { on: true, mode: 'review', day: 0, time: '19:00', done: '' } }).find((n) => n.ref.startsWith('weekly|'));
	assert.match(weekly.body, / Tippen, um KW 52 zu planen\.$/);
	assert.match(weekly.body, /\. Nächste Woche: Mo und Do Kraft, Mi Ausdauer, Sa Bonus\. Tippen/);
	assert.equal(weekly.url, '/plan/woche');
	assert.equal(of({ plan: { on: true, mode: 'review', day: 0, time: '19:00', done: '2026-12-21' } }).find((n) => n.ref.startsWith('weekly|')).url, '/auswertung');
	assert.equal(of({}).some((n) => n.ref.startsWith('plan|')), false, 'ohne Feld (alte Aufrufer) nichts');
	const day = of({ plan: { on: true, mode: 'day', day: 6, time: '09:00', done: '' } }).filter((n) => n.ref.startsWith('plan|'));
	assert.deepEqual(day.map((n) => [n.ref, new Date(n.at).getDate(), new Date(n.at).getHours()]), [['plan|2026-12-21', 19, 9], ['plan|2026-12-28', 26, 9]]);
	assert.ok(day[0].title.startsWith('🗓️ '));
	const alone = planNotifications({ notify: { ...notify, weekly: false }, sessionDays: new Set(), now, week, plan: { on: true, mode: 'review', day: 0, time: '19:00', done: '' } }).filter((n) => n.ref.startsWith('plan|'));
	assert.deepEqual(alone.map((n) => [n.ref, new Date(n.at).getDate(), new Date(n.at).getHours()]), [['plan|2026-12-21', 20, 19], ['plan|2026-12-28', 27, 19]]);
	const endsOf = (to) => planNotifications({ notify: { ...notify, reminder: true, weekly: false }, sessionDays: new Set(), now, routines: list, paused: (k) => k >= '2026-12-17' && k <= to }).filter((n) => n.ref.startsWith('pauseend|'));
	// endet So 20., Mo 21. Kraft um 17:00
	assert.deepEqual(endsOf('2026-12-20').map((n) => [n.ref, new Date(n.at).getHours(), n.title, n.body]), [['pauseend|2026-12-20', 18, '🏋️ Morgen geht’s weiter', 'Ganzkörper A um 17:00. Die Pause ist vorbei, dein Plan läuft wieder.']]);
	// endet Fr 18., Sa 19. nur Bonus: nichts anzukündigen
	assert.deepEqual(endsOf('2026-12-18'), []);
	// endet Di 22., Mi 23. Ausdauer
	assert.equal(endsOf('2026-12-22')[0].title, '🏃 Morgen geht’s weiter');
});

test('Wochen-Ritual: Zeilen mit Feiertag und Vorschlag, Wenig Zeit, Feiertage verschieben, nur diese Woche', async () => {
	const { ritualRows, applyKind, patchWeek, weekTitle, holidayNote, kindOf, ritualLine, shortChoice } = await import('../../src/lib/weekRitual.js');
	const mon = new Date(2026, 11, 21);
	const p2 = [plan[0], plan[1], { day: 5, time: '16:00', kind: 'kraft', routine: 'r_gk', optional: false }];
	assert.equal(weekTitle(mon, 52), 'KW 52 · 21.–27.12.');
	assert.equal(weekTitle(new Date(2026, 11, 28), 53), 'KW 53 · 28.12.–3.1.');
	const { rows } = ritualRows({ plan: p2, list, monday: mon, minutes });
	assert.deepEqual(rows.map((r) => [r.label, r.minutes, r.holiday]), [['Mo.,\u00a021.12. · 17:00', 60, ''], ['Mi.,\u00a023.12. · 17:00', 40, ''], ['Fr.,\u00a025.12. · 16:00', 60, 'Christtag']]);
	assert.equal(rows[2].suggest.day, 4, 'Vorschlag: Do (Sa ist Stefanitag)');
	// LOG2-04: läuft die Woche schon (Freitag früh), liegt der Vorschlag nicht in der Vergangenheit
	const late = ritualRows({ plan: p2, list, monday: mon, minutes, now: new Date(2026, 11, 25, 7) }).rows[2].suggest;
	assert.ok(!late || late.key > '2026-12-25', 'kein vergangener Tag');
	assert.equal(holidayNote(rows), 'Fr.,\u00a025.12. ist ein Feiertag.');
	assert.equal(shortChoice(rows), 45);
	const short = applyKind(p2, 'short', { list, monday: mon, minutes, choice: 45 });
	const sr = ritualRows({ plan: short, list, monday: mon, minutes }).rows;
	assert.deepEqual(sr.map((r) => [r.minutes, r.cut]), [[45, true], [40, false], [45, true]]);
	assert.equal(kindOf(sr), 'short');
	assert.equal(planOn(short, new Date(2026, 11, 28)).length, 1, 'nächste Woche unverändert');
	assert.equal(kindOf(ritualRows({ plan: applyKind(short, 'normal', { list, monday: mon, minutes }), list, monday: mon, minutes }).rows), 'normal');
	// feste Uhr: ohne `now` rechnet die Funktion mit heute und schlägt in der Woche selbst (ab Do., 24.12.2026) nichts Vergangenes vor
	const hol = applyKind(p2, 'holidays', { list, monday: mon, minutes, now: mon });
	assert.deepEqual(ritualRows({ plan: hol, list, monday: mon, minutes }).rows.map((r) => [r.label, r.movedFrom]), [['Mo.,\u00a021.12. · 17:00', ''], ['Mi.,\u00a023.12. · 17:00', ''], ['Do.,\u00a024.12. · 16:00', 'Freitag']]);
	// von Hand auslassen und zurückholen
	const skip = patchWeek(p2, p2[0], mon, { skip: true });
	const sk = ritualRows({ plan: skip, list, monday: mon, minutes });
	assert.equal(sk.rows.length, 2);
	assert.deepEqual(sk.skipped.map((x) => x.label), ['Montag · 17:00']);
	assert.equal(ritualRows({ plan: patchWeek(skip, skip[0], mon, { skip: null }), list, monday: mon, minutes }).rows.length, 3);
	// Budget bleibt beim Verschieben erhalten
	const both = patchWeek(patchWeek(p2, p2[0], mon, { budget: 30 }), p2[0], mon, { day: 2 });
	assert.deepEqual(both.find((e) => e.day === 1).ahead, [{ week: '2026-12-21', day: 2, budget: 30 }]);
	// Kraft direkt nach Kraft
	const close = ritualRows({ plan: patchWeek(p2, p2[0], mon, { day: 4 }), list, monday: mon, minutes }).rows;
	assert.equal(close.find((r) => r.label.startsWith('Fr')).close, 'Donnerstag');
	assert.equal(ritualLine({ kraft: 2, kraftSoll: 2 }), 'Letzte Woche 2× Kraft, alles geschafft. Genau so weiter.');
	assert.equal(ritualLine({ kraft: 2, kraftSoll: 2 }, { show: false }), 'Kurz prüfen, dann steht deine Woche.');
});

test('trainedDays: Tage mit Einheit der letzten 14 Tage vor heute', () => {
	const now = new Date(2026, 11, 20, 12);
	const es = [new Date(2026, 11, 3, 17), new Date(2026, 11, 10, 17), new Date(2026, 11, 18, 17), new Date(2026, 11, 20, 8)].map((d) => entry(d));
	assert.deepEqual(trainedDays({ entries: es, plan, list, now }), ['2026-12-10', '2026-12-18']);
});

test('Woche planen: antwortet der Server erst nach der ersten Änderung, gilt sein Plan samt der eigenen Änderung', async () => {
	const { rebaseDraft } = await import('../../src/lib/weekRitual.js');
	const a = { day: 1, time: '16:00', kind: 'kraft', routine: 'r1', optional: false };
	const b = { day: 5, time: '16:00', kind: 'kraft', routine: 'r2', optional: false };
	const c = { day: 3, time: '18:00', kind: 'kraft', routine: 'r2', optional: false };
	const skip = [{ week: '2027-01-04', skip: true }];
	// am anderen Gerät Freitag auf Mittwoch gelegt, hier Montag ausgelassen
	assert.deepEqual(rebaseDraft([a, b], [{ ...a, ahead: skip }, b], [a, c]), [{ ...a, ahead: skip }, c]);
	// dort eine andere Woche vorgeplant, hier nichts an diesem Termin: bleibt
	const other = { ...b, ahead: [{ week: '2027-01-11', day: 6 }] };
	assert.deepEqual(rebaseDraft([a, b], [{ ...a, ahead: skip }, b], [a, other]), [{ ...a, ahead: skip }, other]);
	assert.deepEqual(rebaseDraft([{ ...a, ahead: skip }], [a], [{ ...a, ahead: skip }]), [a], 'hier wieder aufgenommen');
	// beide am selben Termin, verschiedene Wochen: beide gelten; dieselbe Woche: dieses Gerät
	const w11 = { week: '2027-01-11', skip: true };
	assert.deepEqual(rebaseDraft([a], [{ ...a, ahead: skip }], [{ ...a, ahead: [w11], once: { week: '2026-12-28', day: 2 } }]), [{ ...a, ahead: [...skip, w11], once: { week: '2026-12-28', day: 2 } }]);
	assert.deepEqual(rebaseDraft([a], [{ ...a, ahead: [{ week: '2027-01-11', day: 4 }] }], [{ ...a, ahead: [w11] }]), [{ ...a, ahead: [{ week: '2027-01-11', day: 4 }] }]);
});
