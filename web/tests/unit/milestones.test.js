import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
	MILESTONES, MILESTONE_IDS, MILESTONE_WHY, milestoneState, countRecords, recordTimeline, newlyReached, freshOf, milestoneGrid,
	milestoneSummary, syncCelebrated, markCelebrated, summaryCelebration, milestoneTitle, milestoneName, restText, remaining
} from '../../src/lib/milestones.js';
import { streakFor, CSV_HEADER } from '../../src/lib/stats.js';
import { findRecords } from '../../src/lib/records.js';
import { isWork } from '../../src/lib/sets.js';
import { pausedOf, validProgress } from '../../src/lib/progressField.js';
import { sourceOf } from '../../src/lib/sources.js';

// Erfolge EF-2 (= Paket 3 P3-5, auswertung-p3.md 3.7, erfolge.md C1). „Jetzt“ ist Mittwoch, 9. 12. 2026 (Wien);
// die Wochen davor beginnen Montag 30. 11., 23. 11., …

const src = (p) => readFile(new URL(`../../src/${p}`, import.meta.url), 'utf8');
const NOW = new Date(2026, 11, 9, 10, 0);
const MON = new Date(2026, 11, 7);
const at = (weeksBack, day = 0, h = 17) => new Date(MON.getFullYear(), MON.getMonth(), MON.getDate() - weeksBack * 7 + day, h, 0);
let n = 0;
const ent = (d, extra = {}) => ({ id: `e${n++}`, started: d.toISOString(), kind: 'kraft', shoulder: 0, rpe: 0, duration: 60, sets: [], cardio: [], ...extra });
const z2 = (minutes) => [{ phase: 'ausdauer', role: 'main', minutes }];
const KRAFT2 = { kraft: 2, zone2: 0 };
const byId = (state, id) => state.find((m) => m.id === id);
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test('Katalog: 25 Meilensteine in 5 Reihen, Kennungen fest (gespeichert in progress.celebrated)', () => {
	assert.equal(MILESTONE_IDS.length, 25);
	assert.deepEqual(MILESTONES.map((r) => r.series), ['serie', 'soll', 'einheiten', 'bestwerte', 'zone2']);
	assert.deepEqual(MILESTONES.find((r) => r.series === 'serie').steps, [4, 8, 12, 26, 52], 'wie zuvor der Tipp „streak“');
	assert.deepEqual(MILESTONES.find((r) => r.series === 'einheiten').steps, [10, 25, 50, 100, 200, 300, 500]);
	assert.deepEqual(MILESTONES.find((r) => r.series === 'zone2').steps, [500, 1000, 2500, 5000, 10000]);
	for (const id of MILESTONE_IDS) assert.ok(validProgress({ celebrated: { [id]: '2026-12-09' } }).celebrated[id], id);
	// keine Belastungs-Meilensteine (P3-A13): kein Gewicht, Volumen, Versagen, Anstrengung, Körper, Aktivitäten
	assert.equal(MILESTONE_IDS.some((id) => /kg|volum|versag|failure|rpe|anstreng|gewicht|koerper|aktiv/i.test(id)), false);
	// Quellen der Begründung geprüft und belegt
	assert.match(MILESTONE_WHY, /\[55\]\[84\]/);
	assert.ok(sourceOf(55) && sourceOf(84));
});

test('Sonstige Aktivitäten: zählende gehen in die Ausdauer-Minuten und ins Soll, nicht zählende und künftige nicht', () => {
	const list = Array.from({ length: 8 }, (_, i) => ent(at(7 - i, 1), { cardio: z2(50) })); // 400 min
	const act = (d, duration, counts = true) => ({ started: d.toISOString(), duration, counts });
	const acts = [act(at(3, 2), 60), act(at(1, 3), 60, false), act(at(0, 5), 200)];
	const st = milestoneState(list, { goal: KRAFT2, now: NOW, activities: acts });
	assert.equal(byId(st, 'zone2-500').value, 460, '400 + 60; nicht zählend und nach jetzt nicht');
	assert.equal(byId(st, 'zone2-500').reached, false);
	const later = milestoneState(list, { goal: KRAFT2, now: at(0, 6), activities: acts });
	assert.equal(byId(later, 'zone2-500').reachedAt, key(at(0, 5)), 'am Tag der Aktivität');
	// Soll nur aus Ausdauer: Woche erst mit der Aktivität erfüllt
	const one = [ent(at(0, 0), { kind: 'ausdauer', cardio: z2(30) })];
	const goal = { kraft: 0, zone2: 60 };
	assert.equal(byId(milestoneState(one, { goal, now: NOW }), 'soll-10').value, 0);
	assert.equal(byId(milestoneState(one, { goal, now: NOW, activities: [act(at(0, 1), 30)] }), 'soll-10').value, 1);
});

test('Einheiten und Ausdauer: erreicht am Tag der Einheit, die die Schwelle reicht; Aufwärmen zählt mit (ein Topf seit 7. 12. 2026)', () => {
	const list = Array.from({ length: 10 }, (_, i) => ent(at(9 - i, 1), { cardio: [...z2(50), { phase: 'aufwaermen', role: 'warm', minutes: 10 }] }));
	const st = milestoneState(list, { goal: KRAFT2, now: NOW });
	assert.equal(byId(st, 'einheiten-10').reached, true);
	assert.equal(byId(st, 'einheiten-10').reachedAt, key(at(0, 1)));
	assert.equal(byId(st, 'einheiten-25').reached, false);
	assert.equal(byId(st, 'einheiten-25').value, 10);
	assert.equal(byId(st, 'zone2-500').reached, true, '10 × (50 + 10) min Ausdauer');
	assert.equal(byId(st, 'zone2-500').reachedAt, key(at(1, 1)), 'mit Aufwärmen schon nach 9 Einheiten (540 min)');
	const nine = milestoneState(list.slice(0, 9), { goal: KRAFT2, now: NOW });
	assert.equal(byId(nine, 'einheiten-10').reached, false);
	assert.equal(byId(nine, 'zone2-500').reached, true, '540 min');
	const eight = milestoneState(list.slice(0, 8), { goal: KRAFT2, now: NOW });
	assert.equal(byId(eight, 'zone2-500').reached, false, '480 min');
	assert.equal(restText(byId(eight, 'zone2-500')), 'noch 20 min');
	assert.equal(restText(byId(nine, 'einheiten-10')), 'noch 1');
});

test('künftige Einheiten zählen nicht; gelöschte Einheit macht einen Meilenstein wieder offen, die Feier bleibt gemerkt (P3-A14)', () => {
	const list = Array.from({ length: 10 }, (_, i) => ent(at(9 - i, 1)));
	const future = [...list.slice(0, 9), ent(new Date(2026, 11, 20))];
	assert.equal(byId(milestoneState(future, { goal: KRAFT2, now: NOW }), 'einheiten-10').reached, false);
	const progress = { celebrated: { 'einheiten-10': '2026-12-08' } };
	const gone = milestoneState(list.slice(1), { goal: KRAFT2, now: NOW, progress });
	assert.equal(byId(gone, 'einheiten-10').reached, false);
	assert.equal(byId(gone, 'einheiten-10').celebrated, true);
	assert.deepEqual(freshOf(gone), [], 'nicht erreicht = nicht neu');
});

test('Serie: erreicht mit der Einheit, die das Kraft-Soll der 4. Woche in Folge erfüllt; Wert = streakFor, auch mit Pausen', () => {
	// 5 Wochen mit je 2 Krafttagen (Mo, Do), diese Woche erst einer
	const list = [];
	for (let w = 5; w >= 1; w--) list.push(ent(at(w, 0)), ent(at(w, 3)));
	list.push(ent(at(0, 0)));
	const st = milestoneState(list, { goal: KRAFT2, now: NOW });
	assert.equal(byId(st, 'serie-4').reached, true);
	assert.equal(byId(st, 'serie-4').reachedAt, key(at(2, 3)), 'Donnerstag der 4. Woche');
	assert.equal(byId(st, 'serie-8').reached, false);
	assert.equal(byId(st, 'serie-8').value, 5);
	assert.equal(byId(st, 'serie-8').value, streakFor(list, { goal: KRAFT2, now: NOW }));
	assert.equal(restText(byId(st, 'serie-8')), 'noch 3 Wochen');
	// Lücke: die Serie beginnt neu, der einmal erreichte Meilenstein bleibt erreicht
	const gap = list.filter((e) => e.started !== at(1, 3).toISOString() && e.started !== at(1, 0).toISOString());
	const g = milestoneState(gap, { goal: KRAFT2, now: NOW });
	assert.equal(byId(g, 'serie-4').reached, true);
	assert.equal(byId(g, 'serie-4').value, 0);
	assert.equal(byId(g, 'serie-4').value, streakFor(gap, { goal: KRAFT2, now: NOW }));
	// pausierte Woche unterbricht nicht (EF-1)
	const prog = { pauses: [{ from: key(at(1, 0)), to: key(at(1, 6)), at: '2026-11-30T08:00:00.000Z' }] };
	const paused = pausedOf(prog);
	const p = milestoneState(gap, { goal: KRAFT2, now: NOW, paused });
	assert.equal(byId(p, 'serie-8').value, 4);
	assert.equal(byId(p, 'serie-8').value, streakFor(gap, { goal: KRAFT2, now: NOW, paused }));
	// Wochen ohne Kraft-Soll unterbrechen nicht
	const soll = (d) => (key(d) === key(at(2, 0)) ? { kraft: 0, zone2: 0 } : KRAFT2);
	const noSoll = list.filter((e) => ![+at(2, 0), +at(2, 3)].includes(+new Date(e.started)));
	const ns = milestoneState(noSoll, { goal: soll, now: NOW });
	assert.equal(byId(ns, 'serie-4').value, 4);
	assert.equal(byId(ns, 'serie-4').value, streakFor(noSoll, { goal: soll, now: NOW }));
	assert.equal(byId(ns, 'serie-4').reachedAt, key(at(1, 3)));
});

test('Serie: Wert gleich streakFor über viele zufällige Verläufe (mit Pausen, Soll-Wechseln, laufender Woche)', () => {
	let seed = 7;
	const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
	for (let run = 0; run < 60; run++) {
		const list = [];
		for (let w = 30; w >= 0; w--) {
			const k = Math.floor(rnd() * 4);
			for (let d = 0; d < k; d++) if (w > 0 || d < 2) list.push(ent(at(w, d), { kind: rnd() < 0.85 ? 'kraft' : 'ausdauer' }));
		}
		const pauses = [];
		for (let w = 28; w > 0; w -= 6) if (rnd() < 0.5) pauses.push({ from: key(at(w, 0)), to: key(at(w, 6)), at: '2026-01-01T00:00:00.000Z' });
		const paused = pausedOf({ pauses });
		const goal = (d) => ({ kraft: Math.floor((d.getDate() * 7 + run) % 4), zone2: 0 });
		const st = milestoneState(list, { goal, now: NOW, paused });
		assert.equal(byId(st, 'serie-4').value, streakFor(list, { goal, now: NOW, paused }), `Lauf ${run}`);
	}
});

test('Wochen mit erfülltem Soll: Kraft und Ausdauer (weekMet), Tag der Einheit, die beides schafft; nicht in Folge', () => {
	const goal = { kraft: 1, zone2: 60 };
	const list = [];
	for (let w = 12; w >= 1; w--) {
		list.push(ent(at(w, 0)));
		if (w !== 6) list.push(ent(at(w, 2), { kind: 'ausdauer', cardio: z2(60) }));
	}
	const st = milestoneState(list, { goal, now: NOW });
	assert.equal(byId(st, 'soll-10').reached, true, '11 von 12 Wochen');
	assert.equal(byId(st, 'soll-10').reachedAt, key(at(2, 2)), 'erst mit der Ausdauer der 10. erfüllten Woche');
	assert.equal(byId(st, 'soll-25').value, 11);
	// nur Kraft erfüllt reicht nicht
	assert.equal(byId(milestoneState(list.filter((e) => e.kind === 'kraft'), { goal, now: NOW }), 'soll-10').value, 0);
	// Woche ohne Soll zählt nicht
	assert.equal(byId(milestoneState(list, { goal: { kraft: 0, zone2: 0 }, now: NOW }), 'soll-10').value, 0);
});

const exSet = (key, kg, reps, extra = {}) => ({ key, kg, reps, seconds: 0, type: '', failure: false, rpe: 0, ...extra });

// die bisherige Zählung der Kopfzeile S22 (Plan aktualisieren), unabhängig nachgebaut
function naiveCount(entries, tracking, from) {
	const history = [];
	let count = 0;
	for (const e of [...entries].sort((a, b) => new Date(a.started) - new Date(b.started))) {
		const work = (e.sets || []).filter(isWork);
		if (!from || new Date(e.started) >= from) count += findRecords(work, history, tracking).filter((x) => x.type !== 'first').length;
		history.push(...work);
	}
	return count;
}

test('Bestwerte: chronologisch gegen alle früheren, ohne „Zum ersten Mal“ und ohne Aufwärmsätze; gleich wie die S22-Zählung', () => {
	const list = [
		ent(at(4, 0), { sets: [exSet('bp', 50, 10), exSet('lz', 40, 12)] }), // erstes Mal: zählt nicht
		ent(at(3, 0), { sets: [exSet('bp', 52.5, 10), exSet('lz', 40, 13), exSet('bp', 80, 5, { type: 'warmup' })] }), // 2
		ent(at(2, 0), { sets: [exSet('bp', 52.5, 9), exSet('lz', 40, 12)] }), // 0
		ent(at(1, 0), { sets: [exSet('bp', 52.5, 11), exSet('pl', 0, 0, { seconds: 40 })] }) // bp Wdh = 1; pl erstes Mal
	];
	const tracking = (k) => (k === 'pl' ? 'time' : 'weight_reps');
	assert.deepEqual(recordTimeline(list, tracking).map((x) => x.count), [0, 2, 0, 1]);
	assert.equal(countRecords(list, tracking), 3);
	assert.equal(countRecords(list, tracking, { from: at(2, 0) }), 1);
	const st = milestoneState(list, { goal: KRAFT2, now: NOW, tracking });
	assert.equal(byId(st, 'bestwerte-10').value, 3);
	// zufällige Verläufe: gleiche Zahl wie die bisherige Zählung mit dem ganzen Verlauf
	let seed = 3;
	const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
	const keys = ['bp', 'lz', 'kz', 'pl'];
	const track = (k) => ({ bp: 'weight_reps', lz: 'weight_reps', kz: 'assisted', pl: 'time' })[k];
	for (let run = 0; run < 30; run++) {
		const es = Array.from({ length: 25 }, (_, i) => ent(at(25 - i, Math.floor(rnd() * 7)), {
			sets: Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => {
				const k = keys[Math.floor(rnd() * keys.length)];
				return exSet(k, Math.round(rnd() * 8) * 2.5, k === 'pl' ? 0 : 5 + Math.floor(rnd() * 8), { seconds: k === 'pl' ? 20 + Math.floor(rnd() * 40) : 0, type: rnd() < 0.15 ? 'warmup' : '' });
			})
		}));
		assert.equal(countRecords(es, track), naiveCount(es, track), `Lauf ${run}`);
		assert.equal(countRecords(es, track, { from: at(10, 0) }), naiveCount(es, track, at(10, 0)), `Lauf ${run} ab`);
	}
});

test('newlyReached: nur durch die neue Einheit erreicht und noch nicht gefeiert', () => {
	const list = Array.from({ length: 10 }, (_, i) => ent(at(9 - i, 1)));
	const before = milestoneState(list.slice(0, 9), { goal: KRAFT2, now: NOW });
	const after = milestoneState(list, { goal: KRAFT2, now: NOW });
	assert.deepEqual(newlyReached(before, after).map((m) => m.id), ['einheiten-10']);
	assert.deepEqual(newlyReached(before, after, { 'einheiten-10': '2026-12-08' }), [], 'auf einem anderen Gerät schon gefeiert');
	assert.deepEqual(newlyReached(after, after), []);
});

test('syncCelebrated: erster Start still (alle erreichten mit Datum), streak:<n> aus den Tipps übernommen, sonst null', () => {
	const list = Array.from({ length: 10 }, (_, i) => ent(at(9 - i, 1)));
	const st = milestoneState(list, { goal: KRAFT2, now: NOW });
	const first = syncCelebrated({ v: 1, pauses: [] }, st, { today: NOW });
	assert.deepEqual(first.celebrated, { 'einheiten-10': key(at(0, 1)) });
	assert.deepEqual(first.pauses, [], 'übrige Schlüssel bleiben');
	assert.equal(syncCelebrated(first, st, { today: NOW }), null, 'idempotent');
	// leer, aber vorhanden: nichts still nachtragen (dann wäre es neu)
	assert.equal(syncCelebrated({ celebrated: {} }, st, { today: NOW }), null);
	const seen = { 'streak:4': { state: 'shown', first: '2026-10-05T16:00:00.000Z' }, 'streak:8': { state: 'never' }, 'streak:5': { state: 'shown', first: '2026-10-05T16:00:00.000Z' }, fatigue: { state: 'shown' } };
	const moved = syncCelebrated({ celebrated: {} }, st, { seen, today: NOW });
	assert.deepEqual(moved.celebrated, { 'serie-4': '2026-10-05', 'serie-8': '2026-12-09' }, 'ohne Datum: heute; 5 ist keine Stufe');
	assert.equal(syncCelebrated(moved, st, { seen, today: NOW }), null);
	// gesperrte Tipps (seen null): nur der stille Start
	assert.deepEqual(syncCelebrated(undefined, st, { seen: null, today: NOW }).celebrated, { 'einheiten-10': key(at(0, 1)) });
	// schon gefeiert: früheres Datum bleibt
	assert.equal(syncCelebrated({ celebrated: { 'serie-4': '2026-09-01' } }, [], { seen, today: NOW }).celebrated['serie-4'], '2026-09-01');
});

test('summaryCelebration: ohne `celebrated` beim Speichern weder Feier noch Schreiben (erster Start nur in der Auswertung)', () => {
	// veralteter Cache: am Server liegen schon mehr Einheiten, „vorher“ kennt nur 9
	const list = Array.from({ length: 10 }, (_, i) => ent(at(9 - i, 1)));
	const before = milestoneState(list.slice(0, 9), { goal: KRAFT2, now: NOW });
	const after = milestoneState(list, { goal: KRAFT2, now: NOW });
	const seen = { 'streak:4': { state: 'shown', first: '2026-10-05T16:00:00.000Z' } };
	for (const prog of [undefined, null, { v: 1, pauses: [] }, { v: 1, celebrated: [] }]) {
		assert.deepEqual(summaryCelebration({ before, after, prog, seen, today: NOW }), { progress: null, fresh: [] }, JSON.stringify(prog));
	}
	// mit `celebrated`: Feier für das neu Erreichte, gezeigte Serien-Tipps übernommen
	const res = summaryCelebration({ before, after, prog: { v: 1, pauses: [], celebrated: {} }, seen, today: NOW });
	assert.deepEqual(res.fresh.map((m) => m.id), ['einheiten-10']);
	assert.deepEqual(res.progress.celebrated, { 'serie-4': '2026-10-05' }, 'nichts still eingetragen, nur der Tipp übernommen');
	assert.equal(summaryCelebration({ before, after, prog: { celebrated: {} }, today: NOW }).progress, null);
	assert.deepEqual(summaryCelebration({ before, after, prog: { celebrated: { 'einheiten-10': '2026-12-08' } }, today: NOW }).fresh, [], 'anderswo gefeiert');
});

test('markCelebrated: heutiger Tag, vorhandene bleiben; null, wenn nichts neu ist', () => {
	const p = markCelebrated({ v: 1, pauses: [], celebrated: { 'serie-4': '2026-10-05' } }, ['serie-4', 'einheiten-10'], NOW);
	assert.deepEqual(p.celebrated, { 'serie-4': '2026-10-05', 'einheiten-10': '2026-12-09' });
	assert.equal(markCelebrated(p, ['einheiten-10'], NOW), null);
	assert.deepEqual(markCelebrated(undefined, ['zone2-500'], NOW).celebrated, { 'zone2-500': '2026-12-09' });
});

test('ohne `celebrated` am Konto (erster Start, noch nicht eingetragen) ist nichts „Neu“', () => {
	const list = Array.from({ length: 10 }, (_, i) => ent(at(9 - i, 1)));
	assert.deepEqual(freshOf(milestoneState(list, { goal: KRAFT2, now: NOW, progress: { v: 1, pauses: [] } })), []);
	assert.deepEqual(freshOf(milestoneState(list, { goal: KRAFT2, now: NOW, progress: { celebrated: {} } })).map((m) => m.id), ['einheiten-10']);
});

test('Raster und Zeile: je Reihe erreichte plus das nächste; Zeile erst ab dem ersten Meilenstein, nächstes nach kleinstem Rest', () => {
	assert.equal(milestoneSummary(milestoneState([], { goal: KRAFT2, now: NOW })), null);
	const list = Array.from({ length: 12 }, (_, i) => ent(at(11 - i, 1), { cardio: z2(40) }));
	const st = milestoneState(list, { goal: KRAFT2, now: NOW, progress: { celebrated: {} } });
	const grid = milestoneGrid(st);
	assert.deepEqual(grid.map((r) => r.series), ['serie', 'soll', 'einheiten', 'bestwerte', 'zone2']);
	assert.deepEqual(grid.find((r) => r.series === 'einheiten').items.map((m) => m.id), ['einheiten-10', 'einheiten-25']);
	assert.deepEqual(grid.find((r) => r.series === 'serie').items.map((m) => m.id), ['serie-4'], 'nur das erste Ziel');
	const sum = milestoneSummary(st);
	assert.equal(sum.reached, 1);
	assert.deepEqual(sum.fresh.map((m) => m.id), ['einheiten-10']);
	assert.equal(sum.next.id, 'zone2-500', '480 von 500 min: kleinster Rest im Verhältnis');
	assert.equal(remaining(sum.next), 20);
});

test('Texte: Titel, Name und Rest ohne Umbruch zwischen Zahl und Einheit, ohne Belastungs- oder Vergleichswörter', () => {
	const m = (series, threshold, value = 0) => ({ series, threshold, value });
	assert.equal(milestoneTitle(m('serie', 12)), '12 Wochen');
	assert.equal(milestoneName(m('serie', 12)), '12 Wochen in Folge');
	assert.equal(milestoneName(m('soll', 25)), '25 Wochen mit erfülltem Soll');
	assert.equal(milestoneName(m('einheiten', 100)), '100 Einheiten');
	assert.equal(milestoneName(m('bestwerte', 10)), '10 Bestwerte');
	assert.equal(milestoneName(m('zone2', 10000)), '10 000 min Ausdauer');
	assert.equal(restText(m('serie', 4, 3)), 'noch 1 Woche');
	const all = MILESTONES.flatMap((r) => r.steps.map((n) => milestoneName(m(r.series, n))));
	for (const t of all) assert.equal(/punkte|rang|platz|besser als|andere/i.test(t), false, t);
});

test('Datenschutz: Meilensteine nie in Mitteilungen, CSV, Health, Push oder Service Worker; nur Kennungen und Tage am Konto', async () => {
	for (const f of ['lib/push.js', 'lib/localNotify.js', 'lib/health.js', 'lib/stats.js', 'lib/csv.js', 'service-worker.js']) {
		const s = await src(f);
		for (const word of ['milestones', 'celebrated', 'milestoneState', 'newlyReached']) assert.equal(s.includes(word), false, `${f} enthält ${word}`);
	}
	assert.equal(CSV_HEADER.some((h) => /meilenstein/i.test(h)), false);
	const v = validProgress({ celebrated: { 'einheiten-10': '2026-12-09', 'x y': '2026-12-09', 'serie-4': { kg: 80 } } });
	assert.deepEqual(v.celebrated, { 'einheiten-10': '2026-12-09' }, 'keine Werte außer Kennung und Tag');
});

test('syncCelebrated: Soll-Meilensteine vor „zügig zählt doppelt“ still eintragen, spätere bleiben neu (E4)', () => {
	const m = (id, reachedAt) => ({ id, series: id.split('-')[0], reached: true, reachedAt, celebrated: false });
	const st = [m('soll-1', '2026-11-30'), m('soll-5', '2026-12-20'), m('einheiten-10', '2026-12-01')];
	const next = syncCelebrated({ celebrated: { 'einheiten-1': '2026-10-01' } }, st, { today: new Date('2026-12-20T12:00:00Z') });
	assert.deepEqual(next.celebrated, { 'einheiten-1': '2026-10-01', 'soll-1': '2026-11-30' });
	assert.equal(syncCelebrated(next, st), null, 'idempotent');
});

test('Leere Einheiten zählen nicht für Meilensteine; schon gefeierte bleiben erreicht (19. 12. 2026)', () => {
	// 9 echte Einheiten und 1 leer gestartete (3 min, kein Satz): früher „10 Einheiten“, jetzt 9
	const real = Array.from({ length: 9 }, (_, i) => ent(at(5, i % 5, 10 + i)));
	const empty = ent(at(0, 1), { duration: 3 });
	const list = [...real, empty];
	const fresh = byId(milestoneState(list, { goal: KRAFT2, now: NOW, progress: { celebrated: {} } }), 'einheiten-10');
	assert.equal(fresh.value, 9);
	assert.equal(fresh.reached, false, 'nicht gefeiert: zählt nach der neuen Regel nicht');
	// schon gefeiert (vor der Regel): bleibt erreicht, mit seinem Datum, und wird nicht noch einmal neu
	const prog = { celebrated: { 'einheiten-10': key(at(0, 1)) } };
	const kept = milestoneState(list, { goal: KRAFT2, now: NOW, progress: prog });
	assert.equal(byId(kept, 'einheiten-10').reached, true);
	assert.equal(byId(kept, 'einheiten-10').reachedAt, key(at(0, 1)));
	assert.deepEqual(freshOf(kept).map((m) => m.id), []);
	const next = [...list, ent(at(0, 2))];
	assert.deepEqual(newlyReached(kept, milestoneState(next, { goal: KRAFT2, now: NOW, progress: prog }), prog.celebrated).map((m) => m.id), []);
	// ohne leere Einheit öffnet ein Löschen den Meilenstein wie bisher (P3-A14)
	assert.equal(byId(milestoneState(real.slice(0, 8), { goal: KRAFT2, now: NOW, progress: prog }), 'einheiten-10').reached, false);
	// Serie: eine leere Kraft-Einheit erfüllt das Kraft-Soll nicht
	const wk = [ent(at(1, 0)), ent(at(1, 2, 9), { duration: 2 })];
	assert.equal(streakFor(wk, { goal: KRAFT2, now: NOW }), 0);
	assert.equal(streakFor([...wk, ent(at(1, 3))], { goal: KRAFT2, now: NOW }), 1);
});
