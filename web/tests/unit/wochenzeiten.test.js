import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { usualTime, keepTime, isKept, weeklyWord } from '../../src/lib/usualTime.js';
import { mergeBusy, clashOf, clashText, calendarSupported, busyTimes, calendarAuth, calendarChoice, setCalendarChoice } from '../../src/lib/calendar.js';
import { planOn, aheadFor, sourceEntry, resetWeek, withAhead } from '../../src/lib/schedule.js';
import { patchWeek, setTime, rebaseDraft, ritualRows, onlyWeek } from '../../src/lib/weekRitual.js';
import { planNotifications } from '../../src/lib/localNotify.js';

// Trainingszeit lernen, Kalender beim Planen und Uhrzeit nur für eine Woche (Lukas 1. 1. 2027, „1 A, 2 B, 3 A“)
const list = [{ id: 'r1', kind: 'kraft', name: 'Kraft A' }, { id: 'r2', kind: 'ausdauer', name: 'Lauf' }];
const mo = { day: 1, time: '16:00', kind: 'kraft', routine: 'r1', optional: false };
const we = { day: 3, time: '08:00', kind: 'ausdauer', routine: 'r2', optional: false };
const plan = [mo, we];
const now = new Date(2027, 0, 1, 12); // Freitag
const monday = new Date(2027, 0, 4);
// Montage vor dem 1. 1. 2027: 28. 12., 21. 12. …; i = Wochen zurück
const mondayAt = (i, h, m = 0) => new Date(2026, 11, 28 - 7 * i, h, m);
const run = (d, kind = 'kraft') => ({ id: String(+d), started: d.toISOString(), kind, duration: 60, sets: [], cardio: [], workSets: 10 });
const starts = (...hm) => hm.map(([h, m], i) => run(mondayAt(i, h, m)));
const ask = (entries, entry = mo, p = plan) => usualTime(entry, { plan: p, list, entries, now });

beforeEach(() => localStorage.clear());

test('Übliche Uhrzeit: ab 4 Starten mehr als 45 min daneben, auf Viertelstunden', () => {
	assert.equal(ask(starts([17, 25], [17, 40], [17, 30], [17, 20])), '17:30');
	assert.equal(ask(starts([17, 25], [17, 40], [17, 30])), null, 'drei reichen nicht');
	assert.equal(ask(starts([16, 45], [16, 45], [16, 45], [16, 45])), null, 'genau 45 min ist noch im Rahmen');
	assert.equal(ask(starts([16, 46], [16, 46], [16, 46], [16, 46])), '16:45');
	assert.equal(ask(starts([14, 0], [14, 0], [14, 5], [14, 0])), '14:00', 'auch früher');
	assert.equal(ask(starts([14, 0], [18, 0], [14, 0], [18, 0])), null, 'mal früher, mal später ist keine Gewohnheit');
	assert.equal(ask([]), null);
	assert.equal(weeklyWord(mo.day), 'Montags');
});

test('Übliche Uhrzeit: nur gleicher Wochentag, gleiche Art, die letzten 8 in 12 Wochen', () => {
	const late = starts([17, 30], [17, 30], [17, 30], [17, 30]);
	assert.equal(ask(late.map((e) => ({ ...e, kind: 'ausdauer' }))), null);
	assert.equal(ask(late, we), null);
	// früher 19 Uhr, seit vier Wochen wieder pünktlich
	assert.equal(ask(starts([16, 0], [16, 0], [16, 5], [16, 0], [16, 0], [19, 0], [19, 0], [19, 0], [19, 0], [19, 0])), null);
	assert.equal(ask([13, 14, 15, 16].map((i) => run(mondayAt(i, 19)))), null, 'zu lange her');
	assert.equal(ask(late, mo, [mo, { ...mo, time: '20:00' }]), null, 'zwei Termine gleicher Art');
});

test('„So lassen“ gilt bis zur nächsten deutlichen Änderung', () => {
	assert.equal(isKept(mo, '17:30'), false);
	keepTime(mo, '17:30');
	assert.equal(isKept(mo, '17:45'), true);
	assert.equal(isKept(mo, '18:30'), false);
	assert.equal(isKept({ ...mo, time: '15:00' }, '17:30'), false, 'neue Planzeit');
	localStorage.setItem('tl-usual-time', '[kaputt');
	assert.equal(isKept(mo, '17:30'), false);
});

const at = (d, h, m = 0) => +new Date(2027, 0, d, h, m);
const busy = (...list) => mergeBusy(list.map(([d, h1, m1, h2, m2]) => ({ start: at(d, h1, m1), end: at(d, h2, m2) })));
const clash = (b, o = {}) => clashOf({ date: monday, time: '16:00', minutes: 75, busy: b, now, ...o });

test('Kalender: Überschneidung mit nächster freier Uhrzeit', () => {
	assert.deepEqual(mergeBusy([{ start: 5, end: 9 }, { start: 1, end: 5 }, { start: 20, end: 20 }, { start: 'x', end: 3 }, null]), [{ start: 1, end: 9 }]);
	assert.equal(clashText(clash(busy([4, 15, 0, 17, 30]))), 'Belegt bis 17:30, Vorschlag 17:45');
	assert.equal(clash(busy([4, 15, 0, 16, 0])), null, 'direkt davor ist frei');
	assert.equal(clash(busy([4, 17, 15, 18, 0])), null, 'direkt danach auch');
	assert.equal(clash(busy([5, 15, 0, 17, 30])), null, 'anderer Tag');
	assert.equal(clashText(clash(busy([4, 17, 0, 18, 0]))), 'Belegt ab 17:00, Vorschlag 18:15');
	// Lücke zu klein: erst nach dem zweiten Termin; ein anderes Training am Tag begrenzt nur den Vorschlag
	assert.equal(clash(busy([4, 15, 0, 17, 0], [4, 18, 0, 19, 0])).free, '19:15');
	assert.equal(clash(busy([4, 15, 0, 17, 0]), { taken: [{ time: '18:00', minutes: 60 }] }).free, '19:15');
	// abends nichts mehr frei: davor
	assert.equal(clashText(clash(busy([4, 15, 0, 21, 30]))), 'Belegt bis 21:30, Vorschlag 13:30');
	assert.equal(clashText(clash(busy([4, 5, 0, 21, 30]))), 'Belegt bis 21:30, an dem Tag keine Lücke');
	// über Mitternacht
	assert.equal(clashText(clash([{ start: at(3, 12), end: at(6, 12) }])), 'Belegt bis zum Abend, an dem Tag keine Lücke');
	// heute nichts in der Vergangenheit
	assert.equal(clash(busy([4, 15, 0, 21, 30]), { now: new Date(2027, 0, 4, 14) }).free, null);
});

test('Kalender: ohne natives Modul nichts, Fehler ergeben null, Schalter auf dem Gerät', async () => {
	assert.equal(calendarSupported(), false);
	assert.equal(await busyTimes(0, 1), null);
	assert.equal(await calendarAuth(), 'unknown');
	assert.equal(calendarChoice(), '');
	setCalendarChoice(false);
	assert.equal(calendarChoice(), 'off');
	globalThis.__tlCalendar = { status: async () => ({ auth: 'granted' }), busy: async ({ from, to }) => ({ busy: [{ start: from, end: to, title: 'geheim' }] }) };
	try {
		assert.equal(await calendarAuth(), 'granted');
		assert.deepEqual(await busyTimes(new Date(1), new Date(5)), [{ start: 1, end: 5 }]);
		globalThis.__tlCalendar.busy = async () => { throw new Error('nein'); };
		assert.equal(await busyTimes(0, 1), null);
	} finally { delete globalThis.__tlCalendar; }
});

test('Uhrzeit nur für eine Woche: gilt dort, danach wieder wie geplant', () => {
	const next = patchWeek(plan, mo, monday, { time: '17:45' }, now);
	assert.deepEqual(next[0].ahead, [{ week: '2027-01-04', time: '17:45' }]);
	const [term] = planOn(next, monday);
	assert.deepEqual([term.time, term.timeFrom, term.movedFrom], ['17:45', '16:00', undefined]);
	assert.equal(sourceEntry(term), next[0]);
	assert.equal(planOn(next, new Date(2027, 0, 11))[0], next[0]);
	const [row] = ritualRows({ plan: next, list, monday, now }).rows;
	assert.match(row.label, /17:45$/);
	assert.equal(onlyWeek(row), 'Nur diese Woche, sonst 16:00');
	// wieder wie geplant; gleiche Uhrzeit oder Unsinn legen nichts an
	assert.deepEqual(patchWeek(next, term, monday, { time: null }, now), plan);
	assert.deepEqual(withAhead(plan, mo, '2027-01-04', { time: '16:00' }, now), plan);
	assert.deepEqual(withAhead(plan, mo, '2027-01-04', { time: '9:00' }, now), plan);
	assert.equal(aheadFor({ ...mo, ahead: [{ week: '2027-01-04', time: '25:00' }] }, '2027-01-04'), null);
	// Zeitbudget bleibt, ein anderer Tag oder Auslassen nimmt die Uhrzeit zurück
	const short = patchWeek(next, mo.ahead ? mo : next[0], monday, { budget: 30 }, now);
	assert.deepEqual(short[0].ahead, [{ week: '2027-01-04', time: '17:45', budget: 30 }]);
	assert.deepEqual(patchWeek(short, short[0], monday, { day: 2 }, now)[0].ahead, [{ week: '2027-01-04', day: 2, budget: 30 }]);
	assert.deepEqual(resetWeek(short, short[0], '2027-01-04', now)[0].ahead, [{ week: '2027-01-04', budget: 30 }]);
	// verschoben und andere Uhrzeit
	const both = patchWeek(patchWeek(plan, mo, monday, { day: 2 }, now), mo, monday, { time: '18:00' }, now);
	assert.equal(onlyWeek(ritualRows({ plan: both, list, monday, now }).rows[0]), 'Nur diese Woche, sonst Montag um 16:00');
});

test('Eine Änderung aus dem Tag-Sheet (`once`) weicht der aus dem Ritual und lässt sich ganz zurücknehmen', () => {
	const moved = [{ ...mo, once: { week: '2027-01-04', day: 2 } }, we];
	const next = patchWeek(moved, moved[0], monday, { time: '18:00' }, now);
	assert.deepEqual(next[0], { ...mo, ahead: [{ week: '2027-01-04', day: 2, time: '18:00' }] });
	assert.deepEqual(resetWeek(next, next[0], '2027-01-04', now), plan);

	const off = [{ ...mo, once: { week: '2027-01-04', skip: true } }, we];
	assert.equal(ritualRows({ plan: off, list, monday, now }).skipped.length, 1);
	assert.deepEqual(patchWeek(off, off[0], monday, { skip: null }, now), plan);
});

test('„Immer 17:30“ ändert den Plan, Vorgeplantes bleibt, auch wenn der Server erst danach antwortet', () => {
	const draft = setTime(plan, mo, '17:30');
	assert.deepEqual(draft, [{ ...mo, time: '17:30' }, we]);
	const ahead = [{ week: '2027-01-11', skip: true }];
	assert.deepEqual(rebaseDraft(plan, draft, [{ ...mo, ahead }, { ...we, time: '09:00' }]), [{ ...mo, time: '17:30', ahead }, { ...we, time: '09:00' }]);
});

test('Erinnerung auf dem Gerät nimmt die Uhrzeit der Woche', () => {
	const next = patchWeek(plan, mo, monday, { time: '17:45' }, now);
	const notify = { rest: false, reminder: true, upload: false, weekly: false, catchup: false, plan: next };
	const refs = planNotifications({ notify, sessionDays: new Set(), routines: list, now }).filter((n) => n.ref.startsWith('reminder|')).map((n) => n.ref);
	assert.ok(refs.includes('reminder|2027-01-04|17:45'), refs.join());
	assert.ok(!refs.includes('reminder|2027-01-04|16:00'));
	assert.ok(refs.includes('reminder|2027-01-11|16:00'), refs.join());
});
