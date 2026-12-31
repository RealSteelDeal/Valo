import '../helpers/tz.js';
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
	validTips, tipsState, hide, hiddenOf, mergeTips, markShown, acknowledge, never, resetHidden, setTipsOn, setCat, hiddenCount,
	pickTips, tipContext, seenAllows, stillShown, median, declined, declines, sinceBest, completedWeeks, avgEffort, TIPS, TIP_CATS, ACTIVE_TIP_CATS, COOLDOWN_DAYS, ACK_DAYS,
	shoulderRise, SHOULDER_TAGS, dismissChange, changeResting, pruneUpd, UPD_MAX, UPD_REST_DAYS, changeEntries, restoreChanges, lastPlanChange, SLEEP_NOTE
} from '../../src/lib/tips.js';
import { MULTI_JOINT } from '../../src/lib/exercises.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';
import { loadSteps } from '../../src/lib/loadsteps.js';
import { routineFingerprint } from '../../src/lib/plantrace.js';
import { validProgress } from '../../src/lib/progressField.js';
import { dayKey } from '../../src/lib/phase.js';

beforeEach(() => localStorage.clear());

const DAY = 864e5;
const NOW = new Date(2026, 11, 2, 12, 0); // Mittwoch
const seed = loadSeed();
const exercises = seed.exercises;
const at = (days, h = 10) => { const d = new Date(NOW); d.setDate(d.getDate() - days); d.setHours(h, 0, 0, 0); return d; };
const plus = (days) => new Date(NOW.getTime() + days * DAY);
const ws = (key, kg, reps, n = 1, extra = {}) => Array.from({ length: n }, () => ({ key, kg, reps, seconds: 0, type: '', failure: false, rpe: 0, ...extra }));
const ent = (days, extra = {}) => ({ started: at(days).toISOString(), kind: 'kraft', shoulder: 0, rpe: 0, sets: [], cardio: [], pending: false, ...extra });
const GOAL = [{ from: '2000-01-03', kraft: 2, zone2: 40 }];

function migrated(phase = 'b') {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: [{ phase, from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.filter((t) => t.user === 'u1');
}
const own = migrated();
const kraftR = own.find((t) => t.kind === 'kraft');
const ausdauerR = own.find((t) => t.kind === 'ausdauer');
const STANDARD = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: ausdauerR.id, optional: true },
	{ day: 5, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false }
];
const routine = (id, items, kind = 'kraft') => ({ id, name: id, kind, format: 2, user: 'u1', blocks: [{ id: 'kraft', type: 'sets', name: 'Übungen', optional: false, minutes: 30, items: items.map(([exercise, sets, reps], i) => ({ id: `k-${i}`, exercise, sets, reps, rest: 60 })) }] });

const ctxOf = (entries, extra = {}) => tipContext({ entries, catalog: { exercises, templates: own }, coach: {}, profile: {}, plan: STANDARD, list: own, now: NOW, goalLog: GOAL, phaseKey: 'b', ...extra });
const state = (extra = {}) => ({ v: 1, seen: {}, ...extra });
const pick = (ctx, surface, opts = {}) => pickTips(ctx, surface, { state: state(), ...opts });
const ids = (list) => list.map((t) => t.id);
const tip = (ctx, id, surface, opts = {}) => pickTips(ctx, surface, { state: state(), only: [id], ...opts })[0] || null;

// ---------- Zustand ----------

test('validTips: unbekannte Zustände und Kategorien fallen weg, höchstens 300 Einträge (älteste „shown“ zuerst)', () => {
	assert.deepEqual(validTips(null), { seen: {} });
	assert.deepEqual(validTips({ seen: { a: { state: 'x' }, b: { state: 'never', first: '2026-01-01T00:00:00.000Z', junk: 1 } } }).seen, { b: { state: 'never', first: '2026-01-01T00:00:00.000Z' } });
	assert.deepEqual(validTips({ on: 'ja', cats: { plan: false, quatsch: true, leistung: 'x' } }), { cats: { plan: false }, seen: {} });
	const seen = {};
	for (let i = 0; i < 305; i++) seen[`t${i}`] = { state: i < 10 ? 'shown' : 'never', first: new Date(2026, 0, 1 + i).toISOString() };
	const out = validTips({ seen }).seen;
	assert.equal(Object.keys(out).length, 300);
	assert.ok(!('t0' in out) && !('t4' in out) && 't5' in out);
});

test('hide/hiddenOf: Plan-Check-Schlüssel als „never“ unter plan:<key>', () => {
	hide(['ask_tag:lz', 'ask_tag:fp'], new Date(2026, 11, 2));
	hide('push_pull');
	assert.equal(tipsState.get().seen['plan:ask_tag:lz'].state, 'never');
	assert.ok(hiddenOf().has('push_pull'));
	assert.ok(!hiddenOf().has('cardio_first:x'));
	assert.deepEqual([...hiddenOf()].sort(), ['ask_tag:fp', 'ask_tag:lz', 'push_pull']);
	assert.equal(tipsState.get().v, 1);
});

test('markShown/acknowledge/never/resetHidden/hiddenCount und Schalter', () => {
	markShown('clearance', NOW);
	const first = tipsState.get().seen.clearance.first;
	markShown('clearance', new Date(NOW.getTime() + 3600e3)); // gleicher Tag: bleibt
	assert.equal(tipsState.get().seen.clearance.first, first);
	markShown('clearance', plus(20)); // nach dem Cooldown neu gesetzt
	assert.equal(tipsState.get().seen.clearance.first, plus(20).toISOString());
	acknowledge('fatigue', NOW);
	assert.deepEqual(tipsState.get().seen.fatigue, { first: NOW.toISOString(), state: 'ok', until: plus(ACK_DAYS).toISOString() });
	never('sitting', NOW);
	hide('push_pull', NOW);
	markShown('sitting', plus(1)); // „never“ bleibt
	assert.equal(tipsState.get().seen.sitting.state, 'never');
	assert.equal(hiddenCount(tipsState.get()), 3);
	resetHidden();
	assert.deepEqual(Object.keys(tipsState.get().seen), ['clearance']);
	assert.equal(hiddenCount(tipsState.get()), 0);
	setTipsOn(false);
	setCat('plan', false);
	assert.equal(tipsState.get().on, false);
	assert.deepEqual(tipsState.get().cats, { plan: false });
});

test('mergeTips: never schlägt shown, spätere Zeit gewinnt, Schalter vom geänderten Stand, Zurückgesetztes bleibt weg', () => {
	const t = (d) => new Date(2026, 10, d).toISOString();
	const base = { v: 1, on: true, cats: { plan: true }, seen: { a: { state: 'shown', first: t(1) }, gone: { state: 'never', first: t(1) } } };
	const local = { v: 1, on: false, cats: { plan: true }, seen: { a: { state: 'shown', first: t(1) }, b: { state: 'shown', first: t(5) } } }; // gone lokal zurückgesetzt
	const server = { v: 1, on: true, cats: { plan: false }, seen: { a: { state: 'never', first: t(2) }, b: { state: 'shown', first: t(3) }, gone: { state: 'never', first: t(1) }, c: { state: 'ok', first: t(4), until: t(30) } } };
	const m = mergeTips(base, local, server);
	assert.equal(m.on, false); // lokal geändert
	assert.equal(m.cats.plan, false); // nur am Server geändert
	assert.equal(m.seen.a.state, 'never');
	assert.equal(m.seen.b.first, t(5));
	assert.ok(!('gone' in m.seen));
	assert.equal(m.seen.c.state, 'ok');
	// am Server zurückgesetzt, lokal unverändert: bleibt weg; lokal neu ausgeblendet: bleibt
	const m2 = mergeTips(base, { ...base, seen: { ...base.seen, d: { state: 'never', first: t(6) } } }, { ...base, seen: {} });
	assert.deepEqual(Object.keys(m2.seen), ['d']);
});

// ---------- Hilfsrechnungen ----------

test('median, Rückgang je Erfassungsart, Wochenfenster, Mittel der Anstrengung', () => {
	assert.equal(median([3, 1, 2]), 2);
	assert.equal(median([1, 2, 3, 4]), 2.5);
	assert.equal(median([]), null);
	assert.ok(declined(ws('bp', 95, 10), ws('bp', 100, 10), 'weight_reps'));
	assert.ok(declined(ws('bp', 100, 9), ws('bp', 100, 10), 'weight_reps'));
	assert.ok(!declined(ws('bp', 100, 10), ws('bp', 100, 10), 'weight_reps'));
	assert.ok(declined(ws('kz', 30, 8), ws('kz', 25, 8), 'assisted'));
	assert.ok(!declined(ws('kz', 25, 8), ws('kz', 30, 8), 'assisted'));
	assert.ok(declined(ws('lse', 0, 10), ws('lse', 0, 12), 'bodyweight'));
	assert.ok(declined([{ key: 'plk', kg: 0, reps: 0, seconds: 40 }], [{ key: 'plk', kg: 0, reps: 0, seconds: 50 }], 'time'));
	assert.ok(!declined([{ key: 'plk', kg: 10, reps: 0, seconds: 40 }], [{ key: 'plk', kg: 0, reps: 0, seconds: 50 }], 'time'));
	const entries = [ent(30), ent(9), ent(2)];
	assert.deepEqual(completedWeeks(entries, NOW, 3).map((d) => d.getDate()), [23, 16, 9]);
	assert.deepEqual(completedWeeks([ent(9)], NOW, 3).map((d) => d.getDate()), [23]);
	assert.deepEqual(avgEffort([ent(1, { rpe: 8 }), ent(2, { rpe: 0 }), ent(3, { rpe: 6 }), ent(20, { rpe: 2 })], new Date(NOW - 14 * DAY), NOW), { n: 2, avg: 7 });
});

test('sinceBest: Einheiten seit dem letzten Bestwert (auch dem ersten)', () => {
	const list = [28, 21, 14, 7, 1].map((d) => ent(d, { sets: ws('bp', 100, 12, 3) }));
	assert.deepEqual(sinceBest(list, 'bp', 'weight_reps', NOW), { sessions: 5, n: 4, since: at(28) });
	list[2].sets = ws('bp', 100, 13, 3);
	assert.equal(sinceBest(list, 'bp', 'weight_reps', NOW).n, 2);
	assert.equal(sinceBest(list, 'xx', 'weight_reps', NOW).since, null);
});

// ---------- Regeln ----------

const shoulders = (vals, last = {}) => vals.map((v, i) => ent(vals.length - i, { shoulder: v, ...(i === vals.length - 1 ? last : {}) }));

test('shoulder_rise: Median + 2 genau ja, + 1 nein; 3× steigend; 0 zählt; mindestens 9 Einheiten', () => {
	const t = tip(ctxOf(shoulders([1, 1, 2, 1, 1, 2, 1, 1, 5])), 'shoulder_rise', 'start');
	assert.equal(t.title, 'Schulter: zuletzt 5');
	assert.match(t.text, /^Sonst meist um 1\. Was war anders\? Zieht eine Übung/);
	assert.match(t.text, /Bei anhaltenden Beschwerden mit dem Behandlungsteam klären\.$/); // Wortliste (A34)
	assert.deepEqual(t.sources, [49, 45, 46, 'F']);
	assert.equal(t.data.lines[0], 'Schulterwert der letzten Einheiten: 1, 1, 2, 1, 1, 2, 1, 1, 5');
	assert.ok(tip(ctxOf(shoulders([1, 1, 1, 1, 1, 1, 1, 1, 3])), 'shoulder_rise', 'start')); // Median 1 + 2
	assert.equal(tip(ctxOf(shoulders([2, 2, 2, 2, 2, 2, 2, 2, 3])), 'shoulder_rise', 'start'), null); // nur + 1
	assert.ok(tip(ctxOf(shoulders([2, 2, 2, 2, 2, 2, 1, 2, 3])), 'shoulder_rise', 'start')); // 1, 2, 3 steigend
	assert.equal(tip(ctxOf(shoulders([0, 0, 0, 0, 0, 0, 0, 1, 2])), 'shoulder_rise', 'start'), null); // steigend, aber letzter 2
	assert.ok(tip(ctxOf(shoulders([0, 0, 0, 0, 0, 0, 0, 0, 3])), 'shoulder_rise', 'start')); // 0 zählt als Wert
	assert.equal(tip(ctxOf(shoulders([1, 1, 1, 1, 1, 1, 1, 5])), 'shoulder_rise', 'start'), null); // nur 8 Einheiten
	// Neu dabei: Übung mit abd_er/overhead, die in den 8 davor fehlte
	const neu = tip(ctxOf(shoulders([1, 1, 1, 1, 1, 1, 1, 1, 5], { sets: [...ws('fp', 10, 15), ...ws('bp', 100, 12)] })), 'shoulder_rise', 'start');
	assert.match(neu.text, /Neu dabei: Face Pulls am Kabel\. /);
	// wie „Plan aktualisieren“ (S3): auch hinter dem Nacken zählt
	assert.deepEqual(SHOULDER_TAGS, ['abd_er', 'behind_neck', 'overhead']);
	const nacken = { id: 'xn', key: 'xn', name: 'Latzug hinter dem Nacken', kind: 'kraft', pattern: 'zug_v', muscles: ['ruecken_lat'], stress: ['behind_neck'] };
	const withNeck = tipContext({ entries: shoulders([1, 1, 1, 1, 1, 1, 1, 1, 5], { sets: ws('xn', 40, 12) }), catalog: { exercises: [...exercises, nacken], templates: own }, plan: STANDARD, list: own, now: NOW, goalLog: GOAL, phaseKey: 'b' });
	assert.match(tip(withNeck, 'shoulder_rise', 'start').text, /Neu dabei: Latzug hinter dem Nacken\. /);
	assert.equal(shoulderRise(shoulders([1, 1, 1, 1, 1, 1, 1, 1, 2])), null);
	assert.deepEqual(shoulderRise(shoulders([1, 1, 1, 1, 1, 1, 1, 1, 3])).vals.at(-1), 3);
});

test('clearance: nur bei „Ja“, ohne Zusatz', () => {
	const t = tip(ctxOf([], { coach: { v: 1, medical_clearance: 'ja' } }), 'clearance', 'start');
	assert.equal(t.title, 'Vor anstrengenden Einheiten ärztlich klären');
	assert.ok(!/moderat/i.test(t.text));
	assert.equal(tip(ctxOf([], { coach: { v: 1, medical_clearance: 'geklaert' } }), 'clearance', 'start'), null);
	assert.equal(tip(ctxOf([], { coach: { v: 1, cleared: true, medical_clearance: 'ja' } }), 'clearance', 'start'), null);
});

function fatigueEntries({ lastRated = 2, prevRated = 2 } = {}) {
	return [
		ent(30, { rpe: 0, sets: [...ws('bp', 100, 10, 3), ...ws('lz', 60, 10, 3)] }),
		ent(25, { rpe: prevRated >= 2 ? 5 : 0, sets: [...ws('bp', 100, 10, 3), ...ws('lz', 60, 10, 3)] }),
		ent(20, { rpe: prevRated >= 1 ? 5 : 0, sets: [...ws('bp', 100, 10, 3), ...ws('lz', 60, 10, 3)] }),
		ent(5, { rpe: lastRated >= 2 ? 8 : 0, sets: [...ws('bp', 100, 10, 3), ...ws('lz', 60, 10, 3)] }),
		ent(2, { rpe: 8, sets: [...ws('bp', 95, 10, 3), ...ws('lz', 55, 10, 3)] })
	];
}

test('fatigue: Rückgang bei 2 Übungen und Anstrengung + 2; Mindestdaten; vorgeschlagene Rückstufung zählt nicht', () => {
	const list8 = [routine('r1', [['bp', 3, '8–10'], ['lz', 3, '8–10']])];
	const ctxOf8 = (entries) => ctxOf(entries, { list: list8 });
	const t = tip(ctxOf8(fatigueEntries()), 'fatigue', 'start');
	assert.equal(t.title, 'Leichtere Woche erwägen?');
	assert.equal(t.text, 'Bei 2 Übungen ging es zuletzt zurück, und die Einheiten fühlten sich schwerer an (Ø 8 statt 5). Eine Woche mit weniger Sätzen oder Gewicht kann helfen – geplant oder nach Bedarf.');
	// Beinpresse und Latzug sind mehrgelenkig: Schlaf-Satz hinten an der Notiz, Quelle [59] ohne Doppelte (P56-1)
	assert.equal(t.data.note, `Die Schwellen (2 Übungen, 2 Punkte mehr Anstrengung) sind von der App festgelegt. ${SLEEP_NOTE}`);
	assert.deepEqual(t.sources, [14, 59]);
	assert.equal(tip(ctxOf8(fatigueEntries({ prevRated: 1 })), 'fatigue', 'start'), null); // nur 1 Einheit mit Anstrengung davor
	assert.equal(tip(ctxOf8(fatigueEntries({ lastRated: 1 })), 'fatigue', 'start'), null);
	// Beinpresse 12–15: die beiden Einheiten davor (20 und 5 Tage) lagen meist unter 12 → Rückstufung vorgeschlagen, zählt nicht
	const list12 = [routine('r1', [['bp', 3, '12–15'], ['lz', 3, '8–10']])];
	assert.deepEqual(declines(fatigueEntries(), { exercises, now: NOW, repsOf: (k) => ({ bp: '12–15', lz: '8–10' })[k] }), ['lz']);
	assert.equal(tip(ctxOf(fatigueEntries(), { list: list12 }), 'fatigue', 'start'), null);
});

test('fatigue/declines: Rückstufung mit dem Gewichtsschritt der Übung nachgerechnet, wie in der Einheit', () => {
	// 5 kg, Schritt 5: die Einheit schlug keine Rückstufung vor (5 − 5 = 0) → der Rückgang zählt
	const entries = [
		ent(20, { rpe: 5, sets: [...ws('bp', 5, 10, 3), ...ws('lz', 60, 10, 3)] }),
		ent(5, { rpe: 5, sets: [...ws('bp', 5, 10, 3), ...ws('lz', 60, 10, 3)] }),
		ent(2, { rpe: 8, sets: [...ws('bp', 5, 9, 3), ...ws('lz', 55, 10, 3)] })
	];
	const repsOf = (k) => ({ bp: '12–15', lz: '8–10' })[k];
	assert.deepEqual(declines(entries, { exercises, now: NOW, repsOf, stepOf: () => 2.5 }), ['lz']); // 2,5 kg vorgeschlagen
	assert.deepEqual(declines(entries, { exercises, now: NOW, repsOf, stepOf: (k) => (k === 'bp' ? 5 : 2.5) }).sort(), ['bp', 'lz']);
	// Vorgabe: loadStep aus users.load_steps
	assert.deepEqual(declines(entries, { exercises, now: NOW, repsOf }), ['lz']);
	loadSteps.set({ bp: 5 });
	assert.deepEqual(declines(entries, { exercises, now: NOW, repsOf }).sort(), ['bp', 'lz']);
	// Tipp: zwei Übungen mit Rückgang, Anstrengung 8 statt 5 (davor zwei Einheiten mit Angabe)
	const list = [routine('r1', [['bp', 3, '12–15'], ['lz', 3, '8–10']])];
	const more = [ent(30, { rpe: 5 }), ...entries.slice(0, 2), ent(3, { rpe: 8 }), entries[2]];
	assert.ok(tip(ctxOf(more, { list }), 'fatigue', 'start'));
	assert.equal(tip(ctxOf(more, { list, stepOf: () => 2.5 }), 'fatigue', 'start'), null);
});

// Wochen-Soll 10 Sätze (eine Routine mit 10 Sätzen Beinpresse am Montag), 3 Wochen = 30, 70 % = 21
const TEN = [routine('r10', [['bp', 10, '10–12']])];
const TEN_PLAN = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'r10', optional: false }];
const weekly = (perWeek, weeks = [23, 16, 9]) => weeks.flatMap((d) => {
	const days = Math.round((NOW - new Date(2026, 10, d, 10)) / DAY);
	return [ent(days, { sets: ws('bp', 100, 10, perWeek) })];
});

test('soll_missed: 70 % genau nein, darunter ja; nur Wochen nach der letzten Planänderung und ab der ersten Einheit', () => {
	const ctx = (entries, extra = {}) => ctxOf(entries, { list: TEN, plan: TEN_PLAN, ...extra });
	assert.equal(tip(ctx(weekly(7)), 'soll_missed', 'auswertung'), null); // 21 von 30 = 70 %
	const low = [...weekly(7, [23, 16]), ...weekly(6, [9])];
	const t2 = tip(ctx(low), 'soll_missed', 'auswertung');
	assert.equal(t2.title, 'Weniger Sätze als geplant');
	assert.equal(tip(ctx(low), 'soll_missed', 'start'), null, 'nur im Verlauf, nicht zusätzlich auf Start (Prüfung 14. 12., A4)');
	assert.match(t2.text, /^In 3 Wochen 20 von 30 geplanten Sätzen\. Ist die Zeit knapp, kürzt „Kürzer“ beim Start die Routine\.$/);
	assert.match(t2.data.lines.at(-1), /Ältere brauchen eher zwei\.$/, 'Altersfaustregel auf Ebene 2, nicht im Tipptext');
	assert.doesNotMatch(t2.text, /eventuell/);
	// jede Woche das Kraft-Soll erreicht, nur zu wenige Sätze: der Tipp sagt das (Prüfung 14. 12., V4)
	const kurz = tip(ctx(low, { goalLog: [{ from: '2000-01-03', kraft: 1, zone2: 0 }] }), 'soll_missed', 'auswertung');
	assert.equal(kurz.title, 'Weniger Sätze als geplant');
	assert.match(kurz.text, /^Du warst jede Woche da/);
	// goal_log-Eintrag vor 2 Wochen: zu wenige Wochen nach der Änderung
	assert.equal(tip(ctx(low, { goalLog: [...GOAL, { from: '2026-11-16', kraft: 1, zone2: 0 }] }), 'soll_missed', 'auswertung'), null);
	assert.equal(tip(ctx(low, { coach: { v: 1, plan_applied: '2026-11-10' } }), 'soll_missed', 'auswertung'), null);
	// erste Einheit vor 2 Wochen: noch keine 3 Wochen
	assert.equal(tip(ctx(weekly(1, [23, 16])), 'soll_missed', 'auswertung'), null);
	// Kraft-Soll 0
	assert.equal(tip(ctx(low, { goalLog: [{ from: '2000-01-03', kraft: 0, zone2: 0 }] }), 'soll_missed', 'auswertung'), null);
	// Standardplan: 2 × 21 Sätze pro Woche
	assert.match(tip(ctxOf(low), 'soll_missed', 'auswertung').text, /20 von 126 /);
});

test('plan_review: ab 56 Tagen nach „Plan übernommen“, mit Link', () => {
	const applied = (days) => { const d = at(days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
	const t = tip(ctxOf([], { coach: { v: 1, plan_applied: applied(56) } }), 'plan_review', 'start');
	// Verzweigung (U5): mit eigener Kraft-Routine in den Abgleich, sonst zum Planvorschlag
	assert.deepEqual(t.link, { href: '/plan/aktualisieren', label: 'Plan aktualisieren' });
	assert.match(t.text, /seit 8 Wochen.*Plan aktualisieren/);
	assert.deepEqual(t.data.lines, ['Plan übernommen vor 56 Tagen']);
	assert.equal(tip(ctxOf([], { coach: { v: 1, plan_applied: applied(55) } }), 'plan_review', 'start'), null);
	assert.equal(tip(ctxOf([]), 'plan_review', 'start'), null);
	const noKraft = tip(ctxOf([], { coach: { v: 1, plan_applied: applied(60) }, list: [ausdauerR] }), 'plan_review', 'start');
	assert.deepEqual(noKraft.link, { href: '/willkommen?neustart', label: 'Plan neu vorschlagen' });
});

test('plan_review ohne „Übernehmen“: ab der letzten erkennbaren Planänderung (goal_log, Routinen-Fingerabdruck), nur mit 3 Einheiten in 8 Wochen', () => {
	const three = [50, 30, 10].map((d) => ent(d));
	// Soll-Verlauf seit 2000 (Migration, neues Konto): zählt erst ab der ersten bekannten Einheit
	assert.equal(tip(ctxOf(three), 'plan_review', 'start'), null, 'erste Einheit vor 50 Tagen');
	assert.deepEqual(lastPlanChange({ coach: {}, goalLog: GOAL, list: [], entries: three, now: NOW }), { at: at(50), by: 'start' });
	const old = [ent(400), ...three];
	const t = tip(ctxOf(old), 'plan_review', 'start');
	// vorsichtig: erkannt werden nur Soll-, Routinen- und Speicher-Änderungen
	assert.match(t.text, /^Seit mindestens 8 Wochen ist keine Planänderung erkennbar\./);
	assert.ok(!/unverändert/.test(t.text));
	assert.deepEqual(t.data.lines, ['Keine Planänderung erkennbar seit der ersten Einheit vor mehr als einem Jahr']);
	assert.equal(t.link.href, '/plan/aktualisieren');
	assert.deepEqual(tip(ctxOf([ent(70), ...three]), 'plan_review', 'start').data.lines, ['Keine Planänderung erkennbar seit der ersten Einheit vor 70 Tagen']);
	assert.equal(tip(ctxOf([ent(400), ...three.slice(1)]), 'plan_review', 'start'), null, 'nur 2 Einheiten in 8 Wochen');
	assert.equal(tip(ctxOf([ent(400), ...three.slice(1), ent(60)]), 'plan_review', 'start'), null, 'dritte Einheit älter als 8 Wochen');
	// Neuer Soll-Eintrag vor 55 Tagen: noch nicht
	const goal55 = [...GOAL, { from: dayKey(at(55)), kraft: 2, zone2: 40 }];
	assert.equal(tip(ctxOf(old, { goalLog: goal55 }), 'plan_review', 'start'), null);
	assert.deepEqual(tip(ctxOf(old, { goalLog: [...GOAL, { from: dayKey(at(70)), kraft: 2, zone2: 40 }] }), 'plan_review', 'start').data.lines, ['Letzte erkennbare Planänderung vor 70 Tagen']);
	// Inhaltliche Routinenänderung: erste Einheit mit dem neuen Stand nach einer mit altem
	const fp = routineFingerprint(kraftR);
	const traced = (d, rv) => ent(d, { template: kraftR.id, planTrace: { v: 1, rv } });
	assert.equal(tip(ctxOf([ent(400), traced(50, 'f1:alt'), traced(30, fp), traced(10, fp)]), 'plan_review', 'start'), null, 'geändert vor 30 Tagen');
	assert.deepEqual(lastPlanChange({ coach: {}, goalLog: GOAL, list: own, entries: [traced(50, 'f1:alt'), traced(30, fp)], now: NOW }), { at: at(30), by: 'routine' });
	// Geändert, aber noch nicht mit dem neuen Stand trainiert: gilt als frisch (der Tipp kommt nicht häufiger)
	assert.deepEqual(lastPlanChange({ coach: {}, goalLog: GOAL, list: own, entries: [traced(50, 'f1:alt')], now: NOW }), { at: NOW, by: 'routine' });
	// Nur alte Einheiten ohne Spur oder mit dem aktuellen Stand: keine Routinenänderung erkennbar
	assert.equal(lastPlanChange({ coach: {}, goalLog: [], list: own, entries: [traced(50, fp), ent(40)], now: NOW }), null);
	// Archivierte Routine zählt nicht
	assert.equal(lastPlanChange({ coach: {}, goalLog: [], list: [{ ...kraftR, archived: true }], entries: [traced(50, 'f1:alt'), traced(30, fp)], now: NOW }), null);
});

test('plan_review: eine geänderte Routine außerhalb des Wochenplans hält den Tipp nicht für immer auf; Speichern ist untere Schranke', () => {
	// „Krafttag“ zuletzt vor 120 Tagen trainiert (alter Stand), danach geändert und nicht mehr im Plan (A/B übernommen)
	const other = { ...kraftR, id: 'ab_a', name: 'Ganzkörper A' };
	const planAB = STANDARD.map((e) => (e.kind === 'kraft' ? { ...e, routine: 'ab_a' } : e));
	const abFp = routineFingerprint(other);
	const entries = [ent(400), ent(120, { template: kraftR.id, planTrace: { v: 1, rv: 'f1:alt' } }), ...[70, 50, 30, 10].map((d) => ent(d, { template: 'ab_a', planTrace: { v: 1, rv: abFp } }))];
	const list = [kraftR, other];
	assert.notEqual(lastPlanChange({ coach: {}, goalLog: GOAL, list, plan: planAB, entries, now: NOW })?.by, 'routine');
	const t = tip(ctxOf(entries, { list, plan: planAB }), 'plan_review', 'start');
	assert.ok(t, 'Tipp kommt trotz der abgelegten Routine');
	// steht die geänderte Routine im Wochenplan, gilt die Änderung weiter als frisch (noch nicht trainiert)
	assert.deepEqual(lastPlanChange({ coach: {}, goalLog: GOAL, list, plan: STANDARD.map((e) => (e.kind === 'kraft' ? { ...e, routine: kraftR.id } : e)), entries, now: NOW }), { at: NOW, by: 'routine' });
	// mit templates.updated: Speichern vor 30 Tagen ist die untere Schranke (verzögert nur), auch vor plan_trace
	const saved = (d) => { const x = at(d, 10); return x.toISOString().replace('T', ' '); };
	const withSaved = [{ ...kraftR, updated: saved(30) }, { ...other, updated: saved(200) }];
	assert.deepEqual(lastPlanChange({ coach: {}, goalLog: GOAL, list: withSaved, plan: planAB, entries, now: NOW }), { at: at(30, 10), by: 'saved' });
	assert.equal(tip(ctxOf(entries, { list: withSaved, plan: planAB }), 'plan_review', 'start'), null, 'vor 30 Tagen gespeichert');
	const old = [{ ...kraftR, updated: saved(90) }, { ...other, updated: saved(200) }];
	assert.deepEqual(tip(ctxOf(entries, { list: old, plan: planAB }), 'plan_review', 'start').data.lines, ['Zuletzt eine Routine gespeichert vor 90 Tagen']);
	// geändert im Plan, noch nicht trainiert, mit updated: nicht „jetzt“, sondern der Zeitpunkt des Speicherns
	const planK = STANDARD.map((e) => (e.kind === 'kraft' ? { ...e, routine: kraftR.id } : e));
	assert.deepEqual(lastPlanChange({ coach: {}, goalLog: GOAL, list: old, plan: planK, entries, now: NOW }), { at: at(90, 10), by: 'saved' });
	// Speichern in der Zukunft (Uhr des Geräts) zählt nicht
	assert.equal(lastPlanChange({ coach: {}, goalLog: [], list: [{ ...other, updated: new Date(NOW.getTime() + DAY).toISOString() }], plan: [], entries: [], now: NOW }), null);
});

test('soll_missed verlinkt in den Abgleich mit Herkunft, ohne eigene Kraft-Routine zum Planvorschlag', () => {
	const week = (k, n) => [ent(k * 7 - 4, { sets: ws('bp', 50, 12, n) })];
	const low = [1, 2, 3].flatMap((k) => week(k, 4)).concat([ent(40, { sets: ws('bp', 50, 12, 4) })]);
	const t = tip(ctxOf(low), 'soll_missed', 'auswertung');
	assert.deepEqual(t.link, { href: '/plan/aktualisieren?von=soll', label: 'Plan aktualisieren' });
	const legacy = tip(ctxOf(low, { list: seed.templates.filter((x) => !x.user), plan: STANDARD.map((e) => ({ ...e, routine: '' })) }), 'soll_missed', 'auswertung');
	assert.deepEqual(legacy.link, { href: '/willkommen?neustart', label: 'Plan neu vorschlagen' });
});

test('stagnation: Bestwert seit 4 Einheiten und 21 Tagen gleich, je Übung (arg), nur Gewicht × Wdh', () => {
	const list = [28, 21, 14, 7, 1].map((d) => ent(d, { sets: [...ws('bp', 100, 12, 3), ...ws('lse', 0, 10, 2)] }));
	const t = tip(ctxOf(list), 'stagnation', 'einheit', { arg: 'bp' });
	assert.equal(t.key, 'stagnation:bp');
	assert.equal(t.title, 'Seit 4\u00a0Einheiten gleich');
	// L-T10: Kriterium mit der oberen Grenze aus der Routine („mehr als 15“), Zeile ohne „nicht vorschnell wechseln“, Datum ohne Jahr
	assert.match(t.text, /^Erst in allen Sätzen mehr als \d+\u00a0Wdh schaffen, dann 2–10\u00a0% mehr Gewicht\. Die Übung nicht vorschnell wechseln\.$/);
	assert.match(t.short, /^Erst \d+\u00a0Wdh in allen Sätzen, dann mehr Gewicht\.$/); // Zeile bricht nicht vor der Aussage ab (E-015)
	assert.match(t.data.lines[0], /letzter Bestwert am \d{1,2}\.\d{1,2}\.(\d{4})?$/);
	// Beinpresse ist mehrgelenkig: Schlaf-Satz im „Warum?“ und Quelle [59] (P56-1)
	assert.deepEqual(t.sources, [2, 12, 59]);
	assert.equal(t.data.note, SLEEP_NOTE);
	assert.equal(tip(ctxOf(list.slice(1)), 'stagnation', 'einheit', { arg: 'bp' }), null); // nur 3 danach
	assert.equal(tip(ctxOf(list), 'stagnation', 'einheit', { arg: 'lse' }), null); // Eigengewicht
	const daily = [5, 4, 3, 2, 1].map((d) => ent(d, { sets: ws('bp', 100, 12, 3) }));
	assert.equal(tip(ctxOf(daily), 'stagnation', 'einheit', { arg: 'bp' }), null); // keine 21 Tage
	const better = list.map((e, i) => (i === 4 ? { ...e, sets: ws('bp', 102.5, 12, 3) } : e));
	assert.equal(tip(ctxOf(better), 'stagnation', 'einheit', { arg: 'bp' }), null);
	assert.equal(tip(ctxOf(list), 'stagnation', 'einheit'), null); // ohne Übung nichts
});

const kraftSets = (sets) => [3, 2, 1].map((d, i) => ent(d, { sets: sets.slice(i * 4, i * 4 + 4) }));

test('far_from_failure: Erfahrene mit Ziel Muskelaufbau, 2/3 genau mit RIR 4+ ja', () => {
	const coach = { v: 1, experience: 'gt2y', goals: [{ key: 'muskel', weight: 2 }] };
	const sets = (far) => [...ws('bp', 100, 12, far, { rpe: 6 }), ...ws('bp', 100, 12, 12 - far, { rpe: 8 })];
	const t = tip(ctxOf(kraftSets(sets(8)), { coach }), 'far_from_failure', 'summary');
	assert.equal(t.text, '67\u00a0% deiner Sätze endeten mit 4 oder mehr in Reserve. Für Muskelaufbau eher näher ans Versagen gehen – bis dahin muss es nicht.');
	assert.equal(tip(ctxOf(kraftSets(sets(7)), { coach }), 'far_from_failure', 'summary'), null);
	assert.equal(tip(ctxOf(kraftSets(sets(8)), { coach: { ...coach, goals: [{ key: 'kraft', weight: 2 }] } }), 'far_from_failure', 'summary'), null);
	assert.equal(tip(ctxOf(kraftSets(sets(8)), { coach: { ...coach, experience: 'lt6m' } }), 'far_from_failure', 'summary'), null);
	assert.equal(tip(ctxOf(kraftSets(sets(8).slice(0, 11)), { coach }), 'far_from_failure', 'summary'), null); // < 12 mit RIR
});

test('often_failure: 50 % genau ja, ab 12 Arbeitssätzen', () => {
	const sets = (fail, n = 12) => [...ws('bp', 100, 12, fail, { failure: true, rpe: 10 }), ...ws('bp', 100, 12, n - fail)];
	const t = tip(ctxOf(kraftSets(sets(6))), 'often_failure', 'start');
	assert.equal(t.title, 'Oft bis zum Versagen');
	assert.match(t.text, /^50\u00a0% deiner Sätze gingen bis zum Versagen\./);
	assert.equal(tip(ctxOf(kraftSets(sets(5))), 'often_failure', 'start'), null);
	assert.equal(tip(ctxOf(kraftSets(sets(6, 11))), 'often_failure', 'start'), null);
	// Aufwärmsätze zählen nicht
	const warm = kraftSets(sets(6)).map((e) => ({ ...e, sets: [...e.sets, ...ws('bp', 50, 10, 4, { type: 'warmup' })] }));
	assert.ok(tip(ctxOf(warm), 'often_failure', 'start'));
});

test('rir_practice: Einsteiger, unter 30 % mit Reserve', () => {
	const coach = { v: 1, experience: 'none' };
	const sets = (rated) => [...ws('bp', 100, 12, rated, { rpe: 8 }), ...ws('bp', 100, 12, 10 - rated)];
	const three = (s) => [ent(3, { sets: s.slice(0, 4) }), ent(2, { sets: s.slice(4, 8) }), ent(1, { sets: s.slice(8) })];
	assert.equal(tip(ctxOf(three(sets(2)), { coach }), 'rir_practice', 'summary').title, 'Reserve notieren');
	assert.equal(tip(ctxOf(three(sets(3)), { coach }), 'rir_practice', 'summary'), null);
	assert.equal(tip(ctxOf([], { coach }), 'rir_practice', 'summary'), null);
	assert.equal(tip(ctxOf(three(sets(0)), { coach: { v: 1, experience: 'gt2y' } }), 'rir_practice', 'summary'), null);
});

test('sitting: sitzend, heute keine Einheit, keine laufende und kein Plan-Eintrag', () => {
	const coach = { v: 1, work: 'sitzend' };
	const plan = STANDARD.filter((e) => e.day !== 3);
	assert.equal(tip(ctxOf([], { coach, plan }), 'sitting', 'start').text, 'Du arbeitest im Sitzen und hast heute keine Einheit. Steh zwischendurch auf und geh ein paar Schritte.');
	assert.equal(tip(ctxOf([], { coach }), 'sitting', 'start'), null); // Mittwoch geplant
	assert.equal(tip(ctxOf([ent(0)], { coach, plan }), 'sitting', 'start'), null);
	assert.equal(tip(ctxOf([], { coach, plan, running: true }), 'sitting', 'start'), null);
	const pause = (from, to) => validProgress({ breaks: [{ from, to, at: NOW.toISOString(), off: {} }] });
	assert.equal(tip(ctxOf([], { coach, plan, progress: pause(dayKey(NOW), dayKey(NOW)) }), 'sitting', 'start'), null, 'in einer Pause schweigt der Tipp');
	assert.ok(tip(ctxOf([], { coach, plan, progress: pause('2026-11-02', '2026-11-04') }), 'sitting', 'start'), 'eine frühere Pause ändert nichts');
	assert.equal(tip(ctxOf([], { coach: { v: 1, work: 'stehend' }, plan }), 'sitting', 'start'), null);
});

test('streak (EF-2): Regel entfernt, die Serie feiern die Meilensteine; alte `seen`-Einträge bleiben am Konto', () => {
	const weeksBack = (n) => Array.from({ length: n }, (_, i) => [7 * (i + 1), 7 * (i + 1) - 2]).flat().map((d) => ent(d));
	assert.equal(TIPS.some((t) => t.id === 'streak'), false);
	assert.deepEqual(pickTips(ctxOf(weeksBack(4)), 'summary', { state: state(), only: ['streak'] }), []);
	for (const surface of ['summary', 'auswertung']) assert.equal(pickTips(ctxOf(weeksBack(4)), surface, { state: state(), limit: 10 }).some((t) => t.id === 'streak'), false);
	const seen = { 'streak:4': { state: 'shown', first: NOW.toISOString() }, 'streak:8': { state: 'never', first: NOW.toISOString() } };
	assert.deepEqual(validTips({ v: 1, seen }).seen, seen, 'bleibt für alte Clients und die Übernahme nach `celebrated`');
	// Kategorie „Motivation“ bleibt gültig (gespeicherte `cats`), die Einstellungen zeigen nur Kategorien mit Regeln
	assert.ok(TIP_CATS.some((c) => c.key === 'motivation'));
	assert.deepEqual(ACTIVE_TIP_CATS.map((c) => c.key), ['sicherheit', 'plan', 'leistung', 'alltag']);
	assert.equal(validTips({ v: 1, cats: { motivation: false } }).cats.motivation, false);
});

test('age65: ab 65 laut Körperprofil', () => {
	assert.equal(tip(ctxOf([], { profile: { birth_year: '1960' } }), 'age65', 'start').title, 'Ab 65: Gleichgewicht dazunehmen');
	assert.equal(tip(ctxOf([], { profile: { birth_year: '1962' } }), 'age65', 'start'), null);
});

// ---------- Sichtbarkeit, Priorität ----------

test('Sichtbarkeit: gleicher Tag bleibt, Tag 2–13 nicht, Tag 14 wieder; „ok“ 30 Tage; „never“ dauerhaft', () => {
	const t = TIPS.find((x) => x.id === 'clearance');
	const first = NOW.toISOString();
	assert.ok(seenAllows(undefined, t, NOW));
	assert.ok(seenAllows({ state: 'shown', first }, t, new Date(2026, 11, 2, 23, 0)));
	for (const d of [1, 2, 13]) assert.ok(!seenAllows({ state: 'shown', first }, t, plus(d)), `Tag ${d}`);
	assert.ok(seenAllows({ state: 'shown', first }, t, plus(COOLDOWN_DAYS)));
	assert.ok(!seenAllows({ state: 'shown', first }, TIPS.find((x) => x.id === 'shoulder_rise'), plus(6)));
	assert.ok(seenAllows({ state: 'shown', first }, TIPS.find((x) => x.id === 'shoulder_rise'), plus(7)));
	const ok = { state: 'ok', first, until: plus(30).toISOString() };
	assert.ok(!seenAllows(ok, t, plus(29)));
	assert.ok(seenAllows(ok, t, plus(30)));
	assert.ok(!seenAllows({ state: 'never', first }, t, plus(400)));
	const ctx = ctxOf([], { coach: { v: 1, medical_clearance: 'ja' } });
	assert.equal(pickTips(ctx, 'start', { state: state({ seen: { clearance: { state: 'shown', first } } }), now: plus(5) }).length, 0);
});

test('Hauptschalter, Kategorie, Priorität (Sicherheit vor Leistung) und limit; stillShown', () => {
	const fail = [...ws('bp', 100, 12, 6, { failure: true, rpe: 10 }), ...ws('bp', 100, 12, 6)];
	const list = shoulders([1, 1, 1, 1, 1, 1, 1, 1, 5]).map((e, i) => (i >= 6 ? { ...e, sets: fail.slice((i - 6) * 4, (i - 5) * 4) } : e));
	const ctx = ctxOf(list);
	assert.deepEqual(ids(pick(ctx, 'start')), ['shoulder_rise']);
	// plan_review (U5) ohne „Übernehmen“ erst 8 Wochen nach der ersten Einheit: hier nicht
	assert.deepEqual(ids(pick(ctx, 'start', { limit: 5 })), ['shoulder_rise', 'often_failure']);
	assert.deepEqual(ids(pickTips(ctx, 'start', { state: state({ cats: { sicherheit: false, plan: false } }) })), ['often_failure']);
	assert.deepEqual(pickTips(ctx, 'start', { state: state({ on: false }) }), []);
	assert.deepEqual(ids(pick(ctx, 'einheit')), []); // Fläche ohne passende Regel
	const shown = pick(ctx, 'start')[0];
	assert.ok(stillShown(shown, state(), NOW));
	assert.ok(!stillShown(shown, state({ on: false }), NOW));
	assert.ok(!stillShown(shown, state({ cats: { sicherheit: false } }), NOW));
	assert.ok(!stillShown(shown, state({ seen: { shoulder_rise: { state: 'ok', first: NOW.toISOString(), until: plus(30).toISOString() } } }), NOW));
});

test('Katalog: 12 Regeln, gültige Kategorien und Flächen, Einheit nur „stagnation“, nie Push', () => {
	assert.equal(TIPS.length, 12);
	const cats = TIP_CATS.map((c) => c.key);
	for (const t of TIPS) {
		assert.ok(cats.includes(t.cat), t.id);
		assert.ok(t.surfaces.every((s) => ['start', 'summary', 'einheit', 'auswertung'].includes(s)), t.id);
		assert.ok(t.sources.length, t.id);
	}
	assert.deepEqual(TIPS.filter((t) => t.surfaces.includes('einheit')).map((t) => t.id), ['stagnation']);
	assert.deepEqual(TIPS.map((t) => t.id).sort(), ['age65', 'cardio_values', 'clearance', 'far_from_failure', 'fatigue', 'often_failure', 'plan_review', 'rir_practice', 'shoulder_rise', 'sitting', 'soll_missed', 'stagnation']);
	// Text-Regel: keine Einschränkungs-Notiz oder -Art in Tipp-Texten
	const ctx = ctxOf(shoulders([1, 1, 1, 1, 1, 1, 1, 1, 5]), { coach: { v: 1, restrictions: [{ area: 'knie', side: 'l', kind: 'op', avoid: [], ask: [], note: 'Notiz-Probe' }], medical_clearance: 'ja' } });
	for (const t of pickTips(ctx, 'start', { state: state(), limit: 10 })) assert.ok(!/Notiz-Probe|Knie|operiert/i.test(t.text + t.title), t.id);
});

test('tipContext: künftige Einheiten zählen nicht', () => {
	const ctx = ctxOf([...shoulders([1, 1, 1, 1, 1, 1, 1, 1, 1]), { ...ent(0), started: plus(1).toISOString(), shoulder: 9 }]);
	assert.equal(ctx.entries.length, 9);
	assert.equal(tip(ctx, 'shoulder_rise', 'start'), null);
});

// ---------- „Plan aktualisieren“: Vorschläge ablehnen ----------

test('dismissChange: „Nicht jetzt“ ruht 8 Wochen ohne first, „Nicht mehr vorschlagen“ dauerhaft; resetHidden setzt beides zurück', () => {
	dismissChange('S7:r1:warm', 'ok', NOW);
	dismissChange(['S17:r1:a', 'S17:r1:b'], 'never', NOW);
	const st = tipsState.get();
	assert.deepEqual(st.seen['upd:S7:r1:warm'], { state: 'ok', until: plus(UPD_REST_DAYS).toISOString() });
	assert.deepEqual(st.seen['upd:S17:r1:a'], { state: 'never' });
	assert.ok(changeResting('S7:r1:warm', st, plus(55)));
	assert.ok(!changeResting('S7:r1:warm', st, plus(57)));
	assert.ok(changeResting('S17:r1:b', st, plus(9999)));
	assert.ok(!changeResting('S1:r1:x', st, NOW));
	assert.equal(hiddenCount(st), 3);
	resetHidden();
	assert.deepEqual(Object.keys(tipsState.get().seen), []);
});

test('pruneUpd: räumt Abgelaufenes und Ungültiges ab, höchstens 60 (älteste „ok“ zuerst); Tipp-Einträge bleiben', () => {
	const seen = { fatigue: { state: 'ok', first: NOW.toISOString(), until: plus(1).toISOString() }, 'upd:S1:weg:x': { state: 'never' }, 'upd:S7:r1:alt': { state: 'ok', until: plus(-1).toISOString() } };
	for (let i = 0; i < 70; i++) seen[`upd:S17:r1:i${i}`] = i < 20 ? { state: 'ok', until: plus(i + 1).toISOString() } : { state: 'never' };
	pruneUpd(seen, { now: NOW, valid: (k) => !k.includes(':weg:') });
	const upd = Object.keys(seen).filter((k) => k.startsWith('upd:'));
	assert.equal(upd.length, UPD_MAX);
	assert.ok(!('upd:S1:weg:x' in seen) && !('upd:S7:r1:alt' in seen));
	assert.ok(!('upd:S17:r1:i0' in seen) && !('upd:S17:r1:i9' in seen) && 'upd:S17:r1:i10' in seen);
	assert.ok('fatigue' in seen);
});

test('Vorschläge kosten höchstens etwa 6 kB: 60 lange Schlüssel plus 100 Tipp-Einträge bleiben unter maxSize 20 000 Byte', () => {
	const seen = {};
	for (let i = 0; i < 100; i++) seen[`stagnation:x${String(i).padStart(7, '0')}.u.abcdefghijklmno`] = { first: NOW.toISOString(), state: 'shown' };
	for (let i = 0; i < 80; i++) dismissChange(`S10:abcdefghijklmno:i${String(i).padStart(6, '0')}`, i % 2 ? 'ok' : 'never', NOW);
	tipsState.set({ ...tipsState.get(), seen: { ...tipsState.get().seen, ...seen } });
	const st = validTips(tipsState.get());
	const upd = Object.fromEntries(Object.entries(st.seen).filter(([k]) => k.startsWith('upd:')));
	assert.equal(Object.keys(upd).length, UPD_MAX);
	assert.ok(new TextEncoder().encode(JSON.stringify(upd)).length < 6000);
	assert.ok(new TextEncoder().encode(JSON.stringify(st)).length < 20000);
});

test('mergeTips: zwei Geräte lehnen verschiedene Vorschläge ab, beide bleiben', () => {
	const base = { v: 1, seen: {} };
	const a = { v: 1, seen: { 'upd:S17:r1:a': { state: 'never' } } };
	const b = { v: 1, seen: { 'upd:S7:r1:warm': { state: 'ok', until: plus(56).toISOString() } } };
	const m = mergeTips(base, a, b);
	assert.deepEqual(Object.keys(m.seen).sort(), ['upd:S17:r1:a', 'upd:S7:r1:warm']);
});

test('changeEntries/restoreChanges: Rückgängig zu „Nicht jetzt“ stellt den alten Stand je Schlüssel her', () => {
	dismissChange('S7:r1:warm', 'never', NOW);
	const prev = changeEntries(['S7:r1:warm', 'S12:r1:b']);
	assert.deepEqual(prev, { 'S7:r1:warm': { state: 'never' }, 'S12:r1:b': null });
	dismissChange(['S7:r1:warm', 'S12:r1:b'], 'ok', NOW);
	assert.equal(tipsState.get().seen['upd:S12:r1:b'].state, 'ok');
	restoreChanges(prev);
	assert.deepEqual(tipsState.get().seen['upd:S7:r1:warm'], { state: 'never' });
	assert.equal('upd:S12:r1:b' in tipsState.get().seen, false);
	assert.equal(changeResting('S12:r1:b', tipsState.get(), NOW), false);
});

test('Schlaf-Satz [59] nur bei Mehrgelenksübungen (P56-1)', () => {
	const single = exercises.find((e) => e.pattern && !MULTI_JOINT.includes(e.pattern) && (e.tracking || 'weight_reps') === 'weight_reps' && e.kind === 'kraft');
	assert.ok(single, 'eingelenkige Übung im Katalog');
	const list = [28, 21, 14, 7, 1].map((d) => ent(d, { sets: ws(single.key, 20, 12, 3) }));
	const t = tip(ctxOf(list), 'stagnation', 'einheit', { arg: single.key });
	assert.ok(t);
	assert.deepEqual(t.sources, [2, 12]);
	assert.equal(t.data.note, undefined);
	assert.equal(SLEEP_NOTE, 'Was die App nicht sieht: Kurze Nächte senken die Kraft auch.');
});

test('Cardio-Werte: Tipp erst ab 3 Teilen ohne Werte in 4 Wochen, nicht mehr mit einem Wert', () => {
	const part = (day, extra = {}) => ({ id: `c${day}`, started: `2026-11-${String(day).padStart(2, '0')}T08:00:00Z`, kind: 'ausdauer', sets: [], cardio: [{ role: 'main', phase: 'ausdauer', device: 'crosstrainer', minutes: 30, ...extra }] });
	const pick = (entries) => pickTips(ctxOf(entries), 'auswertung', { state: state(), only: ['cardio_values'] });
	assert.equal(pick([part(20), part(24)]).length, 0);
	const [tip] = pick([part(20), part(24), part(27)]);
	assert.equal(tip.id, 'cardio_values');
	assert.match(tip.text, /Crosstrainer/);
	assert.match(tip.text, /Werte wie Schritte\/min ein/, 'Crosstrainer: Schritte/min erkennen zügige Minuten');
	assert.match(tip.text, /zügige Minuten zählen doppelt/);
	assert.equal(tip.link.href, '/verlauf?tab=ausdauer');
	assert.equal(pick([part(20), part(24), part(27, { level: 8 })]).length, 0);
});

test('LOG2-08: „Sitzen unterbrechen“ kennt verschobene Termine (once)', () => {
	const sit = { coach: { work: 'sitzend' } };
	const week = '2026-11-30';
	const movedHere = [{ day: 5, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false, once: { week, day: 3 } }];
	const movedAway = [{ day: 3, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false, once: { week, day: 5 } }];
	assert.equal(tip(ctxOf([], { ...sit, plan: movedHere }), 'sitting', 'start'), null, 'heute ist der verschobene Termin');
	assert.equal(tip(ctxOf([], { ...sit, plan: movedAway }), 'sitting', 'start')?.id, 'sitting', 'der Termin von heute liegt am Freitag');
});
