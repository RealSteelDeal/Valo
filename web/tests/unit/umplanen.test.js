import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catchUp, weekDays, todayPlan, nextPlanned } from '../../src/lib/today.js';
import { planOn, onceFor, withOnce, sourceEntry, mondayKey } from '../../src/lib/schedule.js';
import { readNotify } from '../../src/lib/notify.js';

// Woche umplanen (Variante B, 8. 12. 2026): Woche ab Montag, 7. 12. 2026
const A = { id: 'r_a', name: 'Ganzkörper · Beine', kind: 'kraft' };
const B = { id: 'r_b', name: 'Ganzkörper · Rücken', kind: 'kraft' };
const AUS = { id: 'r_aus', name: 'Ausdauer', kind: 'ausdauer' };
const list = [A, B, AUS];
const mo = { day: 1, time: '16:00', kind: 'kraft', routine: 'r_a', optional: false };
const mi = { day: 3, time: '08:00', kind: 'ausdauer', routine: 'r_aus', optional: true };
const fr = { day: 5, time: '16:00', kind: 'kraft', routine: 'r_b', optional: false };
const plan = [mo, mi, fr];
const at = (d, h = 10) => new Date(2026, 11, d, h, 0);
const session = (d, kind = 'kraft', template = '') => ({ id: `s${d}${kind}`, started: at(d, 17).toISOString(), kind, template, name: '', sets: [], cardio: [] });

test('Montag ausgefallen: Vorschlag heute mit zwei Tagen Pause bis Freitag', () => {
	const c = catchUp({ plan, list, now: at(8) });
	assert.equal(c.miss.label, 'Montag');
	assert.equal(c.miss.routine, A);
	assert.equal(c.week, '2026-12-07');
	assert.deepEqual(c.options.map((o) => o.label), ['Heute, Dienstag', 'Donnerstag', 'Samstag', 'Sonntag']);
	assert.equal(c.pick, 0);
	assert.equal(c.options[0].when, 'heute');
	assert.equal(c.options[0].text, 'Bis Freitag bleiben zwei Tage Erholung.');
	assert.equal(c.options[1].text, 'Am Freitag ist gleich wieder Kraft.');
	assert.equal(c.options[2].text, 'Direkt nach Kraft am Freitag.');
	assert.equal(c.options[3].text, 'Nach Kraft am Freitag bleibt ein Tag Erholung.');
	assert.equal(c.skipText, 'Diese Woche dann 1× Kraft statt 2×.');
});

test('kein Vorschlag: Montag erledigt, schon nachgeholt, Sonntag, vor der Kontoerstellung', () => {
	assert.equal(catchUp({ plan, list, now: at(8), entries: [session(7)] }), null);
	// Kraft am Dienstag ohne Kraft-Plan holt Montag schon nach
	assert.equal(catchUp({ plan, list, now: at(8, 19), entries: [session(8)] }), null);
	// Ausdauer am Montag ersetzt keinen Krafttag
	assert.ok(catchUp({ plan, list, now: at(8), entries: [session(7, 'ausdauer')] }));
	assert.equal(catchUp({ plan, list, now: at(13) }), null);
	assert.equal(catchUp({ plan, list, now: at(8), since: at(8, 9) }), null);
	// Bonus-Krafttag zählt nicht zum Soll
	assert.equal(catchUp({ plan: [{ ...mo, optional: true }, fr], list, now: at(8) }), null);
});

test('heute schon trainiert: heute ist kein freier Tag mehr', () => {
	const c = catchUp({ plan, list, now: at(8, 19), entries: [session(8, 'ausdauer')] });
	assert.deepEqual(c.options.map((o) => o.label), ['Donnerstag', 'Samstag', 'Sonntag']);
	// Donnerstag und Samstag liegen direkt neben Freitag, Sonntag lässt einen Tag Pause
	assert.equal(c.options[c.pick].label, 'Sonntag');
});

test('verschoben: Kalender, Heute-Karte und Satz folgen, der Wochenplan bleibt', () => {
	const week = mondayKey(at(8));
	const next = withOnce(plan, mo, week, { day: 2 });
	assert.deepEqual(next[0], { ...mo, once: { week: '2026-12-07', day: 2 } });
	assert.equal(next[0].day, 1);
	const days = weekDays({ plan: next, list, now: at(8) });
	assert.equal(days[0].planned, '');
	assert.equal(days[1].planned, 'kraft');
	assert.match(days[1].plan, /^Di: Ganzkörper · Beine, 16:00$/);
	assert.equal(todayPlan({ plan: next, list, now: at(8) }).next.routine, A);
	assert.equal(catchUp({ plan: next, list, now: at(8) }), null);
	// nächste Woche gilt wieder der Montag
	assert.equal(planOn(next, at(14)).length, 1);
	assert.equal(planOn(next, at(15)).length, 0);
	assert.equal(nextPlanned({ plan: next, list, now: at(13) }).label, 'Morgen 16:00');
});

test('verschoben und wieder ausgefallen: erneut umplanbar, am gespeicherten Eintrag', () => {
	const next = withOnce(plan, mo, '2026-12-07', { day: 2 });
	const c = catchUp({ plan: next, list, now: at(9) });
	assert.equal(c.miss.label, 'Dienstag');
	assert.equal(c.miss.entry.movedFrom, 1);
	assert.equal(sourceEntry(c.miss.entry), next[0]);
	const again = withOnce(next, c.miss.entry, c.week, { day: 4 });
	assert.deepEqual(again[0].once, { week: '2026-12-07', day: 4 });
	// die Kopie aus planOn trägt den Verweis nicht ins JSON
	assert.equal(JSON.stringify(c.miss.entry).includes('src'), false);
});

test('auslassen: Tag fehlt diese Woche, keine Zeile mehr; ohne Änderung fällt `once` weg', () => {
	const next = withOnce(plan, mo, '2026-12-07', { skip: true });
	assert.equal(catchUp({ plan: next, list, now: at(8) }), null);
	assert.equal(weekDays({ plan: next, list, now: at(8) })[0].planned, '');
	assert.equal(onceFor(next[0], '2026-12-07').skip, true);
	assert.equal(onceFor(next[0], '2026-12-14'), null);
	assert.deepEqual(withOnce(next, next[0], '2026-12-07', null)[0], mo);
});

test('ungültiges `once` wird ignoriert, der Eintrag bleibt (readNotify, Go-Typen)', () => {
	const bad = [{ ...mo, once: { week: '2026-12-07', day: 9 } }, { ...fr, once: 'x' }];
	const read = readNotify({ plan: bad }).plan;
	assert.equal(read.length, 2);
	assert.equal(planOn(read, at(7)).length, 1);
	assert.equal(planOn(read, at(11)).length, 1);
});

test('lokale Mitteilungen: Erinnerung am neuen Tag, nicht am alten', async () => {
	const { planNotifications } = await import('../../src/lib/localNotify.js');
	const notify = { reminder: true, weekly: false, plan: withOnce(plan, mo, '2026-12-07', { day: 2 }) };
	const refs = planNotifications({ notify, sessionDays: new Set(), routines: list, now: at(7, 9) }).map((x) => x.ref);
	assert.ok(refs.includes('reminder|2026-12-08|16:00'));
	assert.ok(!refs.includes('reminder|2026-12-07|16:00'));
	assert.ok(refs.includes('reminder|2026-12-14|16:00'));
});

// Variante C: Mitteilung „Ausgefallenes nachholen“ am Morgen nach dem ausgefallenen Krafttag (nur mit Schalter, Vorgabe aus)
test('Variante C: Schalter catchup, Vorgabe aus, wird gespeichert', () => {
	assert.equal(readNotify({}).catchup, false);
	assert.equal(readNotify({ catchup: true }).catchup, true);
	assert.equal(readNotify({ catchup: 'ja' }).catchup, false);
});

test('Variante C: lokale Mitteilung am Morgen danach, Text wie im Go-Backend', async () => {
	const { planNotifications, catchUpMessage, CATCHUP_TIME } = await import('../../src/lib/localNotify.js');
	const notify = { ...readNotify({ plan }), reminder: false, weekly: false, catchup: true };
	// Montag 8:00: Montag noch nicht ausgefallen, Dienstag 7:30 kommt die Mitteilung (falls Montag ohne Einheit bleibt)
	const out = planNotifications({ notify, sessionDays: new Set(), routines: list, now: at(7, 8), entries: [] });
	const tue = out.find((n) => n.ref === 'catchup|2026-12-07');
	assert.ok(tue);
	assert.equal(new Date(tue.at).getHours() * 60 + new Date(tue.at).getMinutes(), 7 * 60 + 30);
	assert.equal(tue.title, '🗓️ Neuer Termin für Ganzkörper · Beine?');
	assert.equal(tue.body, 'Kein Problem. Wie wär’s heute? Tippen zum Verschieben.');
	assert.equal(tue.url, '/?umplanen');
	// höchstens eine je ausgefallenem Tag, nicht sonntags
	assert.equal(new Set(out.map((n) => n.ref)).size, out.length);
	assert.ok(out.every((n) => new Date(n.at).getDay() !== 0));
	// mit Kraft-Einheit am Montag keine
	const done = planNotifications({ notify, sessionDays: new Set(), routines: list, now: at(7, 8), entries: [session(7)] });
	assert.ok(!done.some((n) => n.ref === 'catchup|2026-12-07'));
	// Pause ab Dienstag: kein Vorschlag am Pausentag, auch wenn später in der Woche ein Tag frei wäre (31. 12. 2026)
	const pausedOut = planNotifications({ notify, sessionDays: new Set(), routines: list, now: at(7, 8), entries: [], paused: (k) => k === '2026-12-08' });
	assert.ok(!pausedOut.some((n) => n.ref === 'catchup|2026-12-07'));
	// ohne Schalter keine
	assert.equal(planNotifications({ notify: { ...notify, catchup: false }, sessionDays: new Set(), routines: list, now: at(7, 8), entries: [] }).length, 0);
	// gleiche Texte und Uhrzeit wie scheduled.go/catchup.go
	const { readFileSync } = await import('node:fs');
	const go = readFileSync(new URL('../../../backend/push/catchup.go', import.meta.url), 'utf8');
	assert.ok(go.includes(`const CatchUpTime = "${CATCHUP_TIME}"`));
	// Texte: drei Varianten je Datum, Platzhalter gefüllt (Tabellen gegen messages.json in notifyText.test.js)
	const m = catchUpMessage({ miss: { name: 'X', label: 'Y' }, options: [{ when: 'Z' }], pick: 0 }, new Date(2026, 11, 9));
	assert.deepEqual(m, { title: '🗓️ X nachholen?', body: 'Y hat nicht geklappt, kein Drama. Vorschlag: Z. Tippen zum Verschieben.', url: '/?umplanen' });
});
