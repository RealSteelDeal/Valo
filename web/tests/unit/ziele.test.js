import '../helpers/tz.js';
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	currentWeight, weightDirection, goalWeights, heavyTarget, enduranceDays, enduranceGapText, goalsLine, weightReason,
	ENDURANCE_MIN, LOSE_BY_WEIGHT, ENDURANCE_BY_WEIGHT, MUSCLE_REST_MIN, EXTRA_DAYS_MAX
} from '../../src/lib/coachGoals.js';
import { suggestPlan, starterAB, frameOf, orderSources } from '../../src/lib/suggest.js';
import { planUpdate } from '../../src/lib/planupdate.js';
import { routineFingerprint } from '../../src/lib/plantrace.js';
import { GOAL_TOLERANCE_KG, goalForecast } from '../../src/lib/body.js';
import { sourceOf } from '../../src/lib/sources.js';
import { primaryOf, MAJOR_GROUPS } from '../../src/lib/volume.js';
import { patternOf } from '../../src/lib/exercises.js';
import { zone2Minutes } from '../../src/lib/routine.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';

beforeEach(() => localStorage.clear());

const { exercises } = loadSeed();
const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
const NOW = new Date(2026, 11, 2, 12, 0); // Mittwoch
const BASE = { v: 1, experience: '6m_2y', days: { kraft: 2 }, minutes: 60 };
const g = (...list) => list.map(([key, weight]) => ({ key, weight }));
const plan = (coach = {}, extra = {}) =>
	suggestPlan({ coach: { ...BASE, ...coach }, profile: {}, exercises, entries: [], current: { plan: [], list: [] }, now: NOW, ...extra });
const kraftDays = (r) => r.routines.filter((x) => x.kind === 'kraft');
const setsOf = (r) => r.blocks.find((b) => b.type === 'sets').items;
const zone2 = (r) => r.blocks.find((b) => b.type === 'cardio' && b.cardio?.zone2);
const strip = (r) => ({ ...r, routines: r.routines.map((x) => ({ ...x, blocks: x.blocks.map((b) => ({ ...b, items: b.items.map(({ id, ...it }) => it) })), reasons: Object.values(x.reasons), slots: Object.values(x.slots) })), check: null, volume: null });
const restsOf = (r) => setsOf(r).map((it) => it.rest || 0);

// ---------- coachGoals (rein) ----------

test('currentWeight: neuester Körper-Eintrag mit kg vor dem Profil; ohne Angabe null', () => {
	const body = [{ date: '2026-11-01', kg: 90 }, { date: '2026-11-20', kg: 88.5 }, { date: '2026-11-25', waist: 95 }];
	assert.equal(currentWeight({ weight_kg: 92 }, body), 88.5);
	assert.equal(currentWeight({ weight_kg: 92 }, []), 92);
	assert.equal(currentWeight({}, []), null);
	assert.equal(currentWeight(undefined, null), null);
});

test('weightDirection: ±0,3 kg gilt als erreicht (gleiche Schwelle wie die Zielprognose), sonst Richtung', () => {
	assert.equal(GOAL_TOLERANCE_KG, 0.3);
	assert.equal(weightDirection(80.3, 80), 'reached');
	assert.equal(weightDirection(79.7, 80), 'reached');
	assert.equal(weightDirection(80.4, 80), 'lose');
	assert.equal(weightDirection(79.6, 80), 'gain');
	assert.equal(weightDirection(null, 80), 'none');
	assert.equal(weightDirection(80, ''), 'none');
	// Zielprognose nutzt dieselbe Schwelle
	assert.equal(goalForecast(80.3, 80, null, NOW).reached, true);
	assert.equal(goalForecast(80.4, 80, null, NOW).reached, false);
});

test('goalWeights: Maximum statt Summe, monoton in der Gewichtung; ohne Ziele nichts', () => {
	assert.deepEqual(goalWeights({}).endurance, null);
	assert.equal(goalWeights({}).any, false);
	assert.equal(goalWeights({}).zone2First, false);
	assert.equal(goalWeights({ goals: g(['gesundheit', 1]) }).endurance, ENDURANCE_MIN);
	assert.deepEqual([1, 2, 3].map((w) => goalWeights({ goals: g(['ausdauer', w]) }).endurance), [150, 225, 300]);
	assert.deepEqual(ENDURANCE_BY_WEIGHT.slice(1), [150, 225, 300]);
	// Maximum: Gesundheit + Ausdauer 3 = 300, nicht 450
	assert.equal(goalWeights({ goals: g(['gesundheit', 3], ['ausdauer', 3]) }).endurance, 300);
	// ungültige Gewichtungen zählen nicht
	assert.equal(goalWeights({ goals: [{ key: 'ausdauer', weight: 5 }, { key: 'xyz', weight: 2 }] }).any, false);
});

test('Ziel Gewicht (Z1): ohne Zielgewicht oder darüber/erreicht 150 min, abnehmen 150/200/250; Richtung nur mit Ziel Gewicht', () => {
	const gw = (w, weight, goalKg) => goalWeights({ goals: g(['gewicht', w]) }, { weight, goalKg });
	assert.equal(gw(3, 90, null).endurance, 150);
	assert.equal(gw(3, 90, null).missing, 'goal');
	assert.equal(gw(3, null, 80).missing, 'weight');
	assert.equal(gw(3, 75, 80).direction, 'gain');
	assert.equal(gw(3, 75, 80).endurance, 150);
	assert.equal(gw(3, 80.2, 80).direction, 'reached');
	assert.equal(gw(3, 80.2, 80).endurance, 150);
	assert.deepEqual([1, 2, 3].map((w) => gw(w, 90, 80).endurance), LOSE_BY_WEIGHT.slice(1));
	assert.deepEqual(LOSE_BY_WEIGHT.slice(1), [150, 200, 250]);
	// Abnehmen zählt auf der Ausdauer-Seite (A), zunehmen nicht
	assert.equal(gw(3, 90, 80).A, 3);
	assert.equal(gw(3, 75, 80).A, 0);
	// ohne Ziel Gewicht keine Richtung, auch mit Werten
	assert.equal(goalWeights({ goals: g(['ausdauer', 1]) }, { weight: 90, goalKg: 80 }).direction, 'none');
});

test('Z3: Kraft-Seite vor Ausdauer-Seite → zone2First; Kraft vor Muskelaufbau → heavy', () => {
	assert.equal(goalWeights({ goals: g(['kraft', 2], ['ausdauer', 1]) }).zone2First, true);
	assert.equal(goalWeights({ goals: g(['kraft', 2], ['ausdauer', 2]) }).zone2First, false);
	assert.equal(goalWeights({ goals: g(['muskel', 1]) }).zone2First, true);
	assert.equal(goalWeights({ goals: g(['muskel', 1], ['gesundheit', 1]) }).zone2First, false);
	assert.equal(goalWeights({ goals: g(['kraft', 2], ['muskel', 2]) }).heavy, false);
	assert.equal(goalWeights({ goals: g(['kraft', 2], ['muskel', 1]) }).heavy, true);
	assert.deepEqual(heavyTarget(goalWeights({ goals: g(['kraft', 1]) }), 'gt2y'), { reps: '6–8', rest: 120 });
	assert.deepEqual(heavyTarget(goalWeights({ goals: g(['kraft', 1]) }), 'lt6m'), { reps: '8–10', rest: 0 });
	assert.deepEqual(heavyTarget(goalWeights({ goals: g(['kraft', 1]) }), undefined), { reps: '8–10', rest: 0 });
	assert.equal(heavyTarget(goalWeights({ goals: g(['muskel', 1]) }), 'gt2y'), null);
});

test('enduranceDays (A23): höchstens 2 ohne Profilangabe, mindestens 1, nie über 7 − Krafttage', () => {
	assert.equal(enduranceDays(150, 2), 2);
	assert.equal(enduranceDays(300, 2), EXTRA_DAYS_MAX);
	assert.equal(enduranceDays(150, 5), 1);
	assert.equal(enduranceDays(150, 6), 1);
	assert.equal(enduranceDays(300, 7), 0);
});

test('goalsLine und weightReason: höchste Gewichtung zuerst, ohne Körperwerte, [1] nie für das Ziel Gewicht', () => {
	assert.equal(goalsLine(goalWeights({ goals: g(['muskel', 1], ['ausdauer', 3]) })), 'Deine Ziele: Ausdauer (am wichtigsten), Muskelaufbau (wichtig).');
	assert.equal(goalsLine(goalWeights({})), '');
	for (const [weight, goalKg] of [[93.4, 80], [80.1, 80], [70, 80], [null, 80], [93.4, null]]) {
		const r = weightReason(goalWeights({ goals: g(['gewicht', 2]) }, { weight, goalKg }));
		assert.ok(r.text.length > 0);
		assert.ok(!/93|80|70/.test(r.text.replace(/\d+ min/g, '')), r.text);
		assert.ok(!r.sources.includes(1), 'ACSM 2026 ist kein Beleg bei Adipositas');
		for (const s of r.sources) if (typeof s === 'number') assert.ok(sourceOf(s), `Quelle ${s}`);
	}
	assert.equal(weightReason(goalWeights({ goals: g(['ausdauer', 2]) })), null);
});

// ---------- Planvorschlag ----------

test('ohne Ziele: Vorschlag unverändert (goals null, Ausdauertag 45 min, kein Ziel-Hinweis)', () => {
	const a = plan();
	const b = plan({ goals: [] });
	assert.equal(a.goals, null);
	assert.deepEqual(strip(a), strip(b));
	assert.equal(a.frame.ausdauer, 1);
	const aus = a.routines.find((x) => x.kind === 'ausdauer');
	assert.equal(zone2Minutes(aus), 45);
	assert.ok(!a.warnings.some((w) => w.id === 'endurance_goal'));
	// Körperwerte ändern ohne Ziel Gewicht nichts
	assert.deepEqual(strip(plan({}, { profile: { weight_kg: 90, goal_kg: 80 }, body: [{ date: '2026-11-30', kg: 91 }] })), strip(a));
});

test('Ziele verschieben nur Vorgaben: gleiche Übungen auf gleichen Plätzen, Sätze ≥ 2, Zone 2 je Krafttag ≤ 30 min', () => {
	const base = plan();
	const cases = [g(['kraft', 3]), g(['muskel', 3]), g(['gesundheit', 2]), g(['ausdauer', 3]), g(['gewicht', 3]), g(['kraft', 2], ['muskel', 1], ['ruecken', 1])];
	for (const goals of cases) {
		const r = plan({ goals }, { profile: { weight_kg: 95, goal_kg: 80 } });
		assert.ok(r.goals, JSON.stringify(goals));
		kraftDays(base).forEach((day, i) => {
			const keys = setsOf(day).map((it) => it.exercise);
			assert.deepEqual(setsOf(kraftDays(r)[i]).map((it) => it.exercise).slice(0, keys.length), keys, JSON.stringify(goals));
		});
		for (const day of kraftDays(r)) {
			assert.ok(setsOf(day).every((it) => it.sets >= 2));
			assert.ok(zone2Minutes(day) <= 30);
		}
	}
});

test('Z2: Kraft = Muskelaufbau ändert Wdh nicht; Kraft allein → erste Hauptübung schwerer, auch an Tag B', () => {
	const base = plan();
	const same = plan({ goals: g(['kraft', 2], ['muskel', 2]) });
	kraftDays(base).forEach((d, i) => assert.deepEqual(setsOf(kraftDays(same)[i]).map((it) => it.reps), setsOf(d).map((it) => it.reps)));
	const r = plan({ goals: g(['kraft', 1]) });
	for (const [i, day] of kraftDays(r).entries()) {
		const items = setsOf(day);
		assert.equal(items[0].reps, '6–8', day.name);
		assert.deepEqual(items.slice(1).map((it) => it.reps), setsOf(kraftDays(base)[i]).slice(1).map((it) => it.reps), 'nur die erste Hauptübung');
		const reasons = day.reasons[items[0].id].map((x) => x.sources).flat();
		assert.ok(reasons.includes(72) && reasons.includes('F'));
	}
});

test('Z2: Einsteiger 8–10 ohne Pausenänderung; ab 6 Monaten 6–8 mit mindestens 120 s an der Gruppe der Hauptübung', () => {
	const base = plan();
	const novice = plan({ experience: 'none', goals: g(['kraft', 1]) });
	for (const [i, day] of kraftDays(novice).entries()) {
		assert.equal(setsOf(day)[0].reps, '8–10');
		assert.deepEqual(restsOf(day), restsOf(kraftDays(base)[i]));
	}
	const trained = plan({ experience: 'gt2y', goals: g(['kraft', 1]) });
	for (const [i, day] of kraftDays(trained).entries()) {
		const items = setsOf(day);
		const group = items.filter((it) => it.group && it.group === items[0].group);
		const rest = (group.length ? group.at(-1) : items[0]).rest;
		assert.equal(rest, 120);
		// übrige Pausen unverändert
		const others = items.filter((it) => !group.includes(it) && it !== items[0]).map((it) => it.rest || 0);
		const baseItems = setsOf(kraftDays(base)[i]);
		assert.deepEqual(others, baseItems.filter((it) => !(it.group && it.group === baseItems[0].group) && it !== baseItems[0]).map((it) => it.rest || 0));
	}
});

test('Z2: offene Klären-Frage an der Hauptübung → üblicher Bereich, kein Weiterreichen; Zeit-Übungen nie', () => {
	const restrictions = [{ area: 'knie', side: 'beide', kind: 'chronisch', avoid: [], ask: ['deep_knee'] }];
	const base = plan({ restrictions });
	const r = plan({ restrictions, goals: g(['kraft', 1]) });
	const [a, b] = kraftDays(r);
	const [baseA, baseB] = kraftDays(base);
	assert.equal(setsOf(a)[0].reps, '6–8', 'Tag A: Hauptübung ohne Klären-Tag');
	assert.equal(setsOf(b)[0].exercise, setsOf(baseB)[0].exercise);
	assert.equal(setsOf(b)[0].exercise, 'gs', 'Kniebeuge mit Belastung „tiefe Kniebeuge“');
	assert.deepEqual(setsOf(b).map((it) => it.reps), setsOf(baseB).map((it) => it.reps), 'Tag B: kein Weiterreichen an eine andere Übung');
	assert.ok(b.reasons[setsOf(b)[0].id].some((x) => /Behandlungsteam/.test(x.text)));
	assert.equal(setsOf(a).length, setsOf(baseA).length);
	// Nur Gewicht × Wdh bzw. Gegengewicht bekommen den schweren Bereich
	for (const day of kraftDays(plan({ goals: g(['kraft', 3]) }))) {
		for (const it of setsOf(day)) if (it.reps === '6–8') assert.ok(['weight_reps', 'assisted', ''].includes(byKey[it.exercise].tracking || ''), it.exercise);
	}
});

test('A8/A6 Muskelaufbau: Pausen mindestens 75 s (nie gesenkt), Zusätze nur innerhalb der Minuten und nie Rumpf', () => {
	const base = plan();
	const r = plan({ goals: g(['muskel', 3]) });
	for (const [i, day] of kraftDays(r).entries()) {
		const rests = restsOf(day).filter((x) => x > 0);
		assert.ok(rests.every((x) => x >= MUSCLE_REST_MIN), JSON.stringify(rests));
		const baseRests = restsOf(kraftDays(base)[i]).filter((x) => x > 0);
		assert.ok(baseRests.every((x, j) => rests[j] >= x), 'nie gesenkt');
		const est = r.minutes[r.routines.indexOf(day)];
		assert.ok(est <= 60 + 5, `${day.name} ${est} min`);
	}
	const baseKeys = new Set(kraftDays(base).flatMap((d) => setsOf(d).map((it) => it.exercise)));
	for (const day of kraftDays(r)) for (const it of setsOf(day)) {
		if (baseKeys.has(it.exercise)) continue;
		const ex = byKey[it.exercise];
		assert.notEqual(patternOf(ex), 'rumpf', `kein Rumpf-Zusatz: ${it.exercise}`);
	}
	// Fehlende Sätze stehen als Notiz, nicht als Warnung
	assert.ok(!r.warnings.some((w) => w.id.startsWith('muscle:')));
	assert.ok(r.notes.filter((n) => n.id.startsWith('muscle:')).every((n) => MAJOR_GROUPS.includes(n.id.slice(7)) && n.id !== 'muscle:rumpf'));
	// Mit 90 min passt mehr hinein
	const long = plan({ minutes: 90, goals: g(['muskel', 3]) });
	const extra = kraftDays(long).flatMap((d) => setsOf(d)).filter((it) => !baseKeys.has(it.exercise));
	assert.ok(extra.length > 0, 'Zusatz bei 90 min');
	assert.ok(extra.every((it) => it.rest === 0 || it.rest >= MUSCLE_REST_MIN));
	assert.ok(extra.every((it) => primaryOf(byKey[it.exercise]) !== 'bauch'));
});

test('Z3: Kraft vor Ausdauer kürzt beim Kürzen zuerst Zone 2 (bis 15 min), Sätze bleiben eher', () => {
	const tight = { minutes: 45 };
	const neutral = plan({ ...tight, goals: g(['kraft', 2], ['ausdauer', 2]) });
	const first = plan({ ...tight, goals: g(['kraft', 2], ['ausdauer', 1]) });
	const sum = (r) => kraftDays(r).reduce((a, d) => a + setsOf(d).reduce((x, it) => x + it.sets, 0), 0);
	assert.ok(sum(first) >= sum(neutral), `${sum(first)} ≥ ${sum(neutral)}`);
	for (const day of kraftDays(first)) {
		const z = zone2(day);
		if (z) assert.ok(z.items[0].seconds >= 15 * 60);
	}
	assert.ok(first.goals.reasons.some((x) => /vor den Sätzen/.test(x.text)));
	assert.ok(!neutral.goals.reasons.some((x) => /vor den Sätzen/.test(x.text)));
});

test('Z1/Z3: Ausdauertage aus dem Ziel (höchstens 2), Profil geht vor; Abnehmen ändert Krafttage und Sätze nicht', () => {
	const base = plan();
	const lose = plan({ goals: g(['gewicht', 3]) }, { profile: { weight_kg: 90, goal_kg: 80 } });
	assert.equal(lose.frame.ausdauer, 2);
	assert.equal(lose.frame.kraft, base.frame.kraft);
	assert.deepEqual(kraftDays(lose).map((d) => setsOf(d).map((it) => [it.exercise, it.sets])), kraftDays(base).map((d) => setsOf(d).map((it) => [it.exercise, it.sets])));
	const aus = lose.routines.find((x) => x.kind === 'ausdauer');
	assert.ok(zone2Minutes(aus) >= 30 && zone2Minutes(aus) <= 60);
	assert.equal(lose.goals.target, 250);
	assert.ok(lose.goals.planned < 250);
	// 2 neue Ausdauertage à 60 min plus 10 min Aufwärmen (ein Topf: alle Cardio-Minuten zählen): ein dritter Tag (70 min)
	// reicht bis 250
	const w = lose.warnings.find((x) => x.id === 'endurance_goal');
	assert.equal(w.text, `Ausdauer: ${lose.goals.planned} von 250\u00a0min pro Woche – mit einer weiteren Ausdauer-Einheit erreichbar`);
	assert.ok(lose.goals.planned + 70 >= 250);
	// Körper-Tab vor Profil: neuestes Gewicht am Ziel → nur noch 150
	const reached = plan({ goals: g(['gewicht', 3]) }, { profile: { weight_kg: 90, goal_kg: 80 }, body: [{ date: '2026-11-30', kg: 80.1 }] });
	assert.equal(reached.goals.target, 150);
	// Profilangaben gehen vor
	const own = plan({ days: { kraft: 2, ausdauer: 0 }, minutes: 45, goals: g(['ausdauer', 3]) });
	assert.equal(own.frame.ausdauer, 0);
	assert.equal(own.frame.minutes, 45);
	assert.match(own.warnings.find((x) => x.id === 'endurance_goal').text, /von 300\u00a0min/);
	// frameOf rechnet dieselbe Vorgabe für das Sheet
	assert.equal(frameOf({ coach: { ...BASE, goals: g(['gesundheit', 1]) }, exercises }).ausdauer, 2);
	assert.equal(frameOf({ coach: { ...BASE, days: { kraft: 2, ausdauer: 1 }, goals: g(['ausdauer', 3]) }, exercises }).ausdauer, 1);
	assert.equal(frameOf({ coach: BASE, exercises }).ausdauer, 1);
});

test('enduranceGapText: „mit einer weiteren Ausdauer-Einheit erreichbar“ nur, wenn ein freier Tag die Lücke wirklich schließt', () => {
	assert.equal(enduranceGapText(120, 150, { dayMin: 60 }), 'Ausdauer: 120 von 150\u00a0min pro Woche – mit einer weiteren Ausdauer-Einheit erreichbar');
	assert.equal(enduranceGapText(160, 300, { dayMin: 60 }), 'Ausdauer: 160 von 300\u00a0min pro Woche – mehr geht mit weiteren oder längeren Ausdauer-Einheiten');
	assert.equal(enduranceGapText(90, 300, { dayMin: 45, existing: true }), 'Ausdauer: 90 von 300\u00a0min pro Woche – mehr geht mit weiteren Ausdauer-Einheiten oder einer längeren Ausdauer-Routine');
	assert.equal(enduranceGapText(120, 150, { dayMin: 60, freeDay: false }), 'Ausdauer: 120 von 150\u00a0min pro Woche – mehr geht mit längeren Ausdauer-Einheiten');
	assert.equal(enduranceGapText(120, 150, { dayMin: 45, freeDay: false, existing: true }), 'Ausdauer: 120 von 150\u00a0min pro Woche – mehr geht mit einer längeren Ausdauer-Routine');
});

test('Warnung zum Ausdauer-Ziel rechnet mit der Dauer eines weiteren Tags (neue bzw. vorhandene 45-min-Routine)', () => {
	// neue Ausdauer-Routine: Ziel 300 bei 60 min → 160 von 300, ein dritter Tag (60 min) reicht nicht
	const high = plan({ goals: g(['ausdauer', 3]) });
	assert.equal(high.warnings.find((x) => x.id === 'endurance_goal').text, `Ausdauer: ${high.goals.planned} von 300\u00a0min pro Woche – mehr geht mit weiteren oder längeren Ausdauer-Einheiten`);
	// 3 Krafttage ohne Zone 2 (45 min), 2 Ausdauertage à 60 min: mit dem Aufwärmen (ein Topf) reicht es für 150
	const three = plan({ days: { kraft: 3 }, minutes: 45, goals: g(['kraft', 3], ['ausdauer', 1]) });
	assert.ok(three.goals.planned >= 150);
	assert.equal(three.warnings.find((x) => x.id === 'endurance_goal'), undefined);
	// vorhandene Ausdauer-Routine (45 min Zone 2) bleibt unverändert: Ziel 300 bzw. 250 nicht mit einem Tag mehr
	const list = [ausdauerR];
	const cur = { plan: [{ day: 3, time: '08:00', kind: 'ausdauer', routine: ausdauerR.id }], list };
	assert.equal(zone2Minutes(ausdauerR), 45);
	for (const [goals, profile, target] of [[g(['ausdauer', 3]), {}, 300], [g(['gewicht', 3]), { weight_kg: 90, goal_kg: 80 }, 250]]) {
		const r = plan({ minutes: 45, goals }, { current: cur, profile });
		const w = r.warnings.find((x) => x.id === 'endurance_goal');
		assert.ok(r.goals.planned + 45 < target);
		assert.equal(w.text, `Ausdauer: ${r.goals.planned} von ${target}\u00a0min pro Woche – mehr geht mit weiteren Ausdauer-Einheiten oder einer längeren Ausdauer-Routine`);
	}
});

test('A ≥ K: ein zusätzliches, schwächer gewichtetes Muskel-Ziel senkt Zone 2 nicht (Ausdauer zuerst)', () => {
	for (const minutes of [60, 75, 90]) {
		const a = plan({ minutes, goals: g(['ausdauer', 3]) });
		const am = plan({ minutes, goals: g(['ausdauer', 3], ['muskel', 1]) });
		assert.deepEqual(kraftDays(am).map(zone2Minutes), kraftDays(a).map(zone2Minutes), `${minutes} min`);
		assert.ok(am.goals.planned >= a.goals.planned);
	}
	// K > A: Zusätze vor der Zone-2-Verlängerung (wie bisher)
	const k = plan({ minutes: 90, goals: g(['muskel', 3]) });
	assert.ok(kraftDays(k).every((d) => zone2Minutes(d) >= 20));
});

test('Z2: Eigengewicht ohne Gerät für Last bleibt beim üblichen Bereich; Sheet-Text zählt die Tage', () => {
	const home = plan({ equipment: 'zuhause', gear: [], experience: 'gt2y', goals: g(['kraft', 3]) });
	for (const day of kraftDays(home)) {
		const first = setsOf(day)[0];
		assert.notEqual(first.reps, '6–8', first.exercise);
		assert.ok(day.reasons[first.id].some((x) => /ohne Zusatzgewicht/.test(x.text)), first.exercise);
		assert.ok(!day.reasons[first.id].some((x) => /schweren Lasten/.test(x.text)));
	}
	assert.ok(home.goals.reasons.some((x) => /bleibt beim üblichen Wdh-Bereich/.test(x.text)));
	assert.ok(!home.goals.reasons.some((x) => /jeder Kraft-Einheit/.test(x.text)));
	// Knie mit Klären-Frage: nur Tag A schwerer → „an 1 von 2 Krafttagen“
	const knee = plan({ restrictions: [{ area: 'knie', side: 'beide', kind: 'chronisch', avoid: [], ask: ['deep_knee'] }], goals: g(['kraft', 1]) });
	assert.ok(knee.goals.reasons.some((x) => /in 1 von 2 Kraft-Einheiten \(sonst bleibt der übliche Bereich/.test(x.text)));
	// alle Tage schwerer → „jedes Krafttags“
	assert.ok(plan({ goals: g(['kraft', 1]) }).goals.reasons.some((x) => /die erste Hauptübung jeder Kraft-Einheit mit 6–8\u00a0Wdh/.test(x.text)));
});

test('Texte nach Lage: ohne Muskelaufbau „Ziel Kraft“, ohne Ausdauer-Ziel kein „wichtiger als Ausdauer“, Zone 2 weggefallen', () => {
	const k = plan({ goals: g(['kraft', 3]) });
	const texts = k.goals.reasons.map((x) => x.text).join(' ');
	assert.ok(!/Kraft vor Muskelaufbau|wichtiger als Ausdauer/.test(texts), texts);
	assert.match(texts, /Ziel Kraft: /);
	assert.match(texts, /Ausdauer hast du nicht als Ziel gewählt: /);
	const day = kraftDays(k)[0];
	const first = setsOf(day)[0];
	assert.ok(day.reasons[first.id].some((x) => /weil dir Kraft wichtig ist/.test(x.text)));
	const km = plan({ goals: g(['kraft', 3], ['muskel', 1]) });
	assert.ok(km.goals.reasons.some((x) => /^Kraft vor Muskelaufbau: /.test(x.text)));
	assert.ok(kraftDays(km)[0].reasons[setsOf(kraftDays(km)[0])[0].id].some((x) => /weil du Kraft vor Muskelaufbau gewichtet hast/.test(x.text)));
	// 3 Krafttage à 45 min: Zone 2 entfällt an den Krafttagen → kein „(bis 15 min) vor den Sätzen“
	const tight = plan({ days: { kraft: 3 }, minutes: 45, goals: g(['kraft', 3], ['ausdauer', 1]) });
	assert.ok(tight.warnings.some((w) => w.id === 'zone2_dropped'));
	const t = tight.goals.reasons.map((x) => x.text).join(' ');
	assert.ok(!/bis 15 min/.test(t), t);
	assert.match(t, /Kraft ist dir wichtiger als Ausdauer: Ausdauer passt bei den Kraft-Einheiten nicht in die Zeit/);
});

test('Ziel-Begründung: Spanne der Zone-2-Minuten aufsteigend; Quellen im „Warum?“ mit Nummern zuerst', () => {
	for (const minutes of [45, 60, 75, 90]) for (const kraft of [2, 3, 4]) for (const goals of [g(['kraft', 3], ['ausdauer', 1]), g(['ausdauer', 2]), g(['muskel', 2], ['gesundheit', 1])]) {
		const r = plan({ days: { kraft }, minutes, goals });
		const m = r.goals.reasons.map((x) => x.text).join(' ').match(/bei jeder Kraft-Einheit (\d+)(?:–(\d+))? min/);
		if (m?.[2]) assert.ok(Number(m[1]) < Number(m[2]), m[0]);
	}
	assert.deepEqual(orderSources([6, 'G', 71, 61, 'G', 'F', 1, 'eigen']), [6, 71, 61, 1, 'eigen', 'F', 'G']);
	assert.deepEqual(orderSources([]), []);
});

test('Ziel-Zeile und Gründe: Quellen geprüft, ohne Körperwerte, nichts davon in starterAB', () => {
	const r = plan({ goals: g(['gewicht', 2], ['kraft', 1], ['muskel', 1], ['ruecken', 1], ['gesundheit', 1]) }, { profile: { weight_kg: 93.4, goal_kg: 81.2, birth_year: 1980 } });
	assert.match(r.goals.line, /^Deine Ziele: .+\. Danach richten sich Sätze, Wiederholungen und Ausdauer. Du kannst alles ändern\.$/);
	const text = JSON.stringify(r.goals) + JSON.stringify(r.warnings) + JSON.stringify(r.notes);
	assert.ok(!/93[.,]4|81[.,]2|1980/.test(text));
	for (const x of r.goals.reasons) for (const s of x.sources) {
		if (typeof s === 'number') assert.ok(sourceOf(s), `Quelle ${s}`);
		else assert.ok(['G', 'F'].includes(s));
	}
	for (const day of r.routines) for (const list of Object.values(day.reasons)) for (const x of list) for (const s of x.sources) if (typeof s === 'number') assert.ok(sourceOf(s), `Quelle ${s}`);
	// starterAB kennt keine Ziele
	const ab = starterAB(exercises, [], { ...BASE, goals: g(['kraft', 3], ['muskel', 1]) }, { legacy: false });
	const ab0 = starterAB(exercises, [], BASE, { legacy: false });
	assert.deepEqual(JSON.stringify(ab).replace(/"i[0-9a-z]{6}"/g, ''), JSON.stringify(ab0).replace(/"i[0-9a-z]{6}"/g, ''));
});

// ---------- Plan aktualisieren (U6) ----------

function migrated() {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: [{ phase: 'b', from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.filter((t) => t.user === 'u1');
}
const own = migrated();
const kraftR = own.find((t) => t.kind === 'kraft');
const ausdauerR = own.find((t) => t.kind === 'ausdauer');
const STANDARD = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: ausdauerR.id },
	{ day: 5, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false }
];
const wk = (k, dow = 0, h = 16) => new Date(2026, 10, 30 - 7 * k + dow, h, 0).toISOString();
const ent = (started, r, extra = {}) => ({
	id: `e${started}`, started, kind: r.kind, template: r.id, title: r.name, duration: 60, sets: [], cardio: [],
	setsPlanned: 0, prepDone: [], planTrace: { v: 1, rv: routineFingerprint(r) }, ...extra
});
const update = (entries, extra = {}) => planUpdate({ list: own, exercises, coach: {}, goalLog: [{ from: '2000-01-03', kraft: 2, zone2: 40 }], plan: STANDARD, entries, tips: {}, now: NOW, legacy: false, profile: {}, phaseKey: 'b', ...extra });
const rowsOf = (res, sig) => [...res.routines.flatMap((r) => r.changes), ...res.week].filter((x) => x.signal === sig);

test('U6 S8: Auslöser mit dem Ausdauer-Ziel statt 150 min; Abnehmen mit Zusatzzeilen und Quellen', () => {
	const z2 = [{ phase: 'ausdauer', role: 'main', minutes: 40 }];
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 40, cardio: z2 }));
	const [plain] = rowsOf(update(entries), 'S8');
	assert.match(plain.reason, /von 150\u00a0min pro Woche/);
	assert.deepEqual(plain.sources, [6, 'G']);
	const coach = { v: 1, goals: g(['gewicht', 3]) };
	const [lose] = rowsOf(update(entries, { coach, profile: { weight_kg: 95, goal_kg: 80 } }), 'S8');
	// nach S8 70 von 250 (Ausdauer mit Aufwärmen); ein weiterer Tag mit der eigenen Ausdauer-Routine (45 min) reicht nicht → kein Versprechen
	assert.match(lose.reason, /von 250\u00a0min pro Woche/);
	assert.deepEqual(lose.sources, [6, 71, 61, 'G']);
	assert.ok(lose.data.lines.includes('Ausdauer-Ziel aus deinen Zielen: 250\u00a0min pro Woche'));
	assert.ok(lose.data.lines.includes('Mehr Ausdauer, Kraft bleibt, um Muskelmasse zu halten.'));
	assert.ok(lose.data.lines.includes('Ausdauer: 70 von 250\u00a0min pro Woche – mehr geht mit weiteren Ausdauer-Einheiten oder einer längeren Ausdauer-Routine'), lose.data.lines.join(' | '));
	assert.ok(!lose.data.lines.some((l) => /erreichbar/.test(l)));
	assert.ok(!JSON.stringify(lose).includes('95'));
	assert.deepEqual(lose.edits, plain.edits, 'gleiche Änderung, nur der Auslöser und die Begründung wechseln');
});

test('U6 S7: Kraft vor Ausdauer → Zone 2 auf 15 min vor dem Sätze-Kürzen; ohne Ziele wie bisher', () => {
	// Zone 2 erfüllt (40 von 40 min pro Woche), damit S6 nicht auslöst
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 90, cardio: [{ phase: 'ausdauer', role: 'main', minutes: 40 }] }));
	const plain = rowsOf(update(entries), 'S7');
	assert.ok(!plain.some((x) => x.edits.some((e) => e.type === 'minutes' && e.blockId === 'cardio')));
	const first = rowsOf(update(entries, { coach: { v: 1, goals: g(['kraft', 2]) } }), 'S7');
	const z = first.findIndex((x) => x.edits.some((e) => e.type === 'minutes' && e.blockId === 'cardio'));
	const s = first.findIndex((x) => x.edits.some((e) => e.type === 'sets'));
	assert.ok(z >= 0, 'Zone-2-Zeile');
	assert.match(first[z].title, /: 20 → 15\u00a0min$/);
	assert.ok(s < 0 || z < s, 'vor den Sätzen');
	assert.ok(first[z].data.lines.some((l) => /wichtiger als Ausdauer/.test(l)));
	// Ausdauer gleich wichtig → wie ohne Ziele
	const even = rowsOf(update(entries, { coach: { v: 1, goals: g(['kraft', 2], ['ausdauer', 2]) } }), 'S7');
	assert.deepEqual(even.map((x) => x.title), plain.map((x) => x.title));
});

test('U6 S7 neben S6: dieselbe Zone-2-Kürzung erscheint nur einmal', () => {
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 90 }));
	const res = update(entries, { coach: { v: 1, goals: g(['kraft', 2]) } });
	const s6 = rowsOf(res, 'S6');
	assert.ok(s6.some((x) => x.edits.some((e) => e.type === 'minutes' && e.blockId === 'cardio')), 'S6 kürzt Zone 2');
	assert.ok(!rowsOf(res, 'S7').some((x) => x.edits.some((e) => e.type === 'minutes' && e.blockId === 'cardio')), 'S7 ohne zweite Zone-2-Zeile');
	const card = res.routines.find((r) => r.id === kraftR.id).changes.filter((x) => x.edits.some((e) => e.type === 'minutes' && e.blockId === 'cardio'));
	assert.equal(card.length, 1);
});

test('U6 S7 und S8 widersprechen sich nicht: kürzt S7 die Routine, verlängert S8 Zone 2 dort nicht', () => {
	// 45 min im Profil, Kraft vor Ausdauer, pro Woche 2 Einheiten à 58 min mit 20 min Zone 2 (Soll 40 erfüllt)
	const z2 = [{ phase: 'ausdauer', role: 'main', minutes: 20 }];
	const entries = [1, 2, 3].flatMap((k) => [ent(wk(k, 0), kraftR, { duration: 58, cardio: z2 }), ent(wk(k, 4), kraftR, { duration: 58, cardio: z2 })]);
	const res = update(entries, { coach: { v: 1, minutes: 45, goals: g(['kraft', 2], ['gesundheit', 1]) } });
	assert.deepEqual(rowsOf(res, 'S6'), []);
	const s7 = rowsOf(res, 'S7');
	assert.ok(s7.some((x) => x.title === 'Zone 2: 20 → 15\u00a0min' || /: 20 → 15\u00a0min$/.test(x.title)), s7.map((x) => x.title).join(' | '));
	assert.deepEqual(rowsOf(res, 'S8'), []);
	// Gegenprobe: ohne Profil-Minuten kürzt S7 nicht, S8 verlängert
	const plain = update(entries, { coach: { v: 1, goals: g(['kraft', 2], ['gesundheit', 1]) } });
	assert.deepEqual(rowsOf(plain, 'S7'), []);
	assert.equal(rowsOf(plain, 'S8').length, 1);
});

test('U6 S9: Zeitbudget kürzt mit Kraft vor Ausdauer erst Zone 2', () => {
	const budget = { minutes: 45, from: 61, to: 45, skip: [] };
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 45, planTrace: { v: 1, rv: routineFingerprint(kraftR), budget } }));
	const order = (res) => {
		const list = rowsOf(res, 'S9');
		const z = list.findIndex((x) => x.edits.some((e) => e.type === 'minutes' && e.blockId === 'cardio'));
		const s = list.findIndex((x) => x.edits.some((e) => e.type === 'sets'));
		return { z, s, n: list.length };
	};
	const plain = order(update(entries));
	const first = order(update(entries, { coach: { v: 1, goals: g(['muskel', 2]) } }));
	assert.ok(plain.n > 0 && first.n > 0);
	assert.ok(plain.s >= 0 && (plain.z < 0 || plain.z > plain.s), JSON.stringify(plain));
	assert.ok(first.z >= 0 && (first.s < 0 || first.z < first.s), JSON.stringify(first));
});

test('U6 S25 und Pausen: Plan aktualisieren übernimmt Wdh-Bereich und Pausen der Ziele nie', () => {
	const r = { id: 'r1', name: 'r1', kind: 'kraft', format: 2, user: 'u1', archived: false, updated: '2026-11-01 10:00:00.000Z', blocks: [{ id: 'kraft', type: 'sets', name: 'Übungen', optional: false, minutes: 30, items: [
		{ id: 'a', exercise: 'bp', sets: 3, reps: '8–12', rest: 60 }, { id: 'b', exercise: 'br', sets: 3, reps: '10–12', rest: 60 }, { id: 'c', exercise: 'bi', sets: 3, reps: '12–15', rest: 60 }] }] };
	const plan2 = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'r1', optional: false }, { day: 5, time: '16:00', kind: 'kraft', routine: 'r1', optional: false }];
	const run = (coach) => rowsOf(planUpdate({ list: [r], exercises, plan: plan2, entries: [], now: NOW, coach, legacy: false }), 'S25');
	const plain = run({ v: 1 });
	const goals = run({ v: 1, experience: 'gt2y', goals: g(['kraft', 3], ['muskel', 1]) });
	assert.ok(plain.length > 0);
	const strip2 = (list) => list.map((x) => ({ ...x, edits: x.edits.map((e) => ({ ...e, item: e.item && { ...e.item, id: '' } })) }));
	assert.deepEqual(strip2(goals), strip2(plain));
});

test('Datenschutz: Mitteilungen, CSV und Health kennen die Ziel-Steuerung nicht', () => {
	for (const f of ['push.js', 'localNotify.js', 'stats.js', 'health.js']) {
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8');
		assert.ok(!/coachGoals|goal_kg|\bgoals\b|suggest\.js/.test(src), f);
	}
});

test('Ziel Gewicht: ein erreichtes Ziel kippt nicht gleich wieder um (gleiche Regel wie die Ziel-Karte)', () => {
	const log = [{ date: '2026-11-01', kg: 80 }, { date: '2026-11-10', kg: 77.9 }, { date: '2026-11-19', kg: 78.8 }];
	const start = { kg: 78, start: 84, from: '2026-11-01', seen: [] };
	const dir = (opts) => goalWeights({ goals: g(['gewicht', 2]) }, { weight: 78.8, goalKg: 78, ...opts }).direction;
	assert.equal(dir({ log, start }), 'reached');
	assert.equal(dir({ log, start: null }), 'lose', 'ohne gemerkten Start wie bisher');
	assert.equal(goalWeights({ goals: g(['gewicht', 2]) }, { weight: 77, goalKg: 78, log: [{ date: '2026-11-19', kg: 77 }], start }).direction, 'reached', 'über das Ziel hinaus');
});
