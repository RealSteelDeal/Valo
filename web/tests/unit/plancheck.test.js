import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCheck, routineCheck, planCardio, hideKeysOf, planCheckTeaser, CHECKS, ORDER, ROUTINE_CHECKS } from '../../src/lib/plancheck.js';
import { LEGACY_SHOULDER } from '../../src/lib/coach.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';
import { readFileSync } from 'node:fs';

const seed = loadSeed();
const NOW = new Date(2026, 11, 2, 12, 0); // Mittwoch
const PHASE = 'b';

function migrated(phase = PHASE) {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: [{ phase, from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.filter((t) => t.user === 'u1');
}
const own = migrated();
const kraft = own.find((t) => t.kind === 'kraft');
const ausdauer = own.find((t) => t.kind === 'ausdauer');
const STANDARD = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: kraft.id, optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: ausdauer.id },
	{ day: 5, time: '16:00', kind: 'kraft', routine: kraft.id, optional: false }
];

const own_ = (key, name, extra = {}) => ({ id: `id_${key}`, key, name, kind: 'kraft', user: 'u1', muscles: ['brust'], tracking: 'weight_reps', ...extra });
const exercises = [...seed.exercises, own_('x_dips', 'Dips am Barren', { muscles: ['trizeps', 'brust'] }), own_('x_seit', 'Seitheben', { muscles: ['schultern'], pattern: '' })];

const sets = (items, { id = 'kraft', group = false } = {}) => ({
	id, type: 'sets', name: 'Übungen', optional: false, minutes: 30,
	items: items.map(([exercise, n = 3, g = ''], i) => ({ id: `${id}-${i}`, exercise, sets: n, reps: '10–12', ...(group || g ? { group: g } : {}) }))
});
const cardioBlock = (min, { zone2 = true, role = 'main', id = 'cardio' } = {}) => ({ id, type: 'cardio', name: zone2 ? 'Zone 2' : 'Cardio', optional: false, minutes: min, cardio: { role, zone2, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 }, items: [{ id: `${id}-i`, exercise: role === 'main' ? 'z2' : 'warm', seconds: min * 60 }] });
const routine = (id, blocks, kind = 'kraft') => ({ id, name: id, kind, format: 2, user: 'u1', blocks });
const entry = (day, id, extra = {}) => ({ day, time: '16:00', kind: 'kraft', routine: id, optional: false, ...extra });

const run = (ctx) => planCheck({ plan: STANDARD, list: own, exercises, coach: {}, profile: {}, phaseKey: PHASE, hidden: new Set(), now: NOW, ...ctx });
const ids = (r) => r.items.map((i) => i.id);
const find = (r, id) => r.items.find((i) => i.id === id);

test('Standardplan ohne Profil: keine Rumpf-Übung (L-S11), Mittwoch als Bonus, Drücken : Ziehen', () => {
	const r = run();
	assert.deepEqual(ids(r), ['major_twice', 'endurance', 'push_pull']);
	assert.equal(find(r, 'major_twice').title, 'Keine Rumpf-Übung (Bauch, Stütz) am Mo und Fr'); // Hyperextension macht keinen Rumpf-Tag
	assert.deepEqual(find(r, 'major_twice').data.lines, ['Rumpf: Montag 0, Freitag 0 Sätze']);
	const e = find(r, 'endurance');
	assert.equal(e.cat, 'plan');
	assert.equal(e.title, 'Mittwoch zählt als Bonus');
	assert.deepEqual(e.action, { kind: 'count_endurance', days: [3], label: 'Zum Soll zählen' });
	assert.match(e.text, /115\u00a0min Ausdauer, davon 60\u00a0min an Soll-Tagen/);
	assert.equal(find(r, 'push_pull').title, 'Drücken 6 : Ziehen 12 Sätze');
	assert.equal(r.volume.kraftDays, 2);
	assert.deepEqual(r.cardio, { zone2: 40, other: 20, bonus: 55, soll: 60, total: 115, bonusDays: [3] });
	// Sortierung: Kategorie (regel, plan, info), dann Tabelle
	assert.deepEqual(ORDER, ['regel', 'plan', 'info']);
	assert.ok(!ids(r).includes('ask_tag')); // ohne Entscheidung keine „klären“-Hinweise
});

test('ask_tag: mit gespeicherter Schulter-Einschränkung ein Sammelhinweis, Text je Tag; Ausblenden je Übung', () => {
	const coach = { restrictions: [LEGACY_SHOULDER] };
	const r = run({ coach });
	const ask = r.items.filter((i) => i.id === 'ask_tag');
	assert.equal(ask.length, 1);
	assert.deepEqual(ask[0].data.exercises.sort(), ['fp', 'lz']);
	assert.match(ask[0].text, /Face Pulls am Kabel: Arm seitlich angehoben und außenrotiert/);
	assert.match(ask[0].text, /Latzug, enger neutraler Griff: Arm über Schulterhöhe/);
	assert.match(ask[0].text, /entscheidet dein Behandlungsteam/);
	assert.ok(!/Face Pulls[^\n]*Schulterhöhe/.test(ask[0].text)); // Face Pulls nicht fest „Arm über Schulterhöhe“
	assert.equal(ask[0].cat, 'info');
	assert.ok(ask[0].sources.includes(51) && ask[0].sources.includes(45) && ask[0].sources.includes(46));
	assert.deepEqual(hideKeysOf(ask[0]).sort(), ['ask_tag:fp', 'ask_tag:lz']);
	// lz ausgeblendet → nur noch fp
	const h = run({ coach, hidden: new Set(['ask_tag:lz']) }).items.find((i) => i.id === 'ask_tag');
	assert.deepEqual(h.data.exercises, ['fp']);
	assert.equal(h.title, 'Mit dem Behandlungsteam klären: Face Pulls am Kabel');
	assert.ok(!run({ coach, hidden: new Set(['ask_tag:lz', 'ask_tag:fp']) }).items.some((i) => i.id === 'ask_tag'));
	// ab 3 Übungen nur die Zahl im Titel
	const list = [routine('k', [sets([['lz'], ['lzk'], ['kz']])])];
	const t = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, coach, phaseKey: PHASE, now: NOW }).items.find((i) => i.id === 'ask_tag');
	assert.equal(t.title, 'Mit dem Behandlungsteam klären: 3 Übungen');
	// „Nicht übernehmen“ (restrictions: []) → keine Hinweise, keine Meiden-Regel
	assert.ok(!run({ coach: { restrictions: [] } }).items.some((i) => i.id === 'ask_tag'));
});

test('avoid_tag: eigene Übung „Dips“ ohne stress steht als Regel an erster Stelle', () => {
	const list = [routine('k', [sets([['bp'], ['x_dips'], ['ru']])])];
	const r = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, coach: {}, phaseKey: PHASE, now: NOW });
	assert.equal(r.items[0].id, 'avoid_tag');
	assert.equal(r.items[0].cat, 'regel');
	// ohne Entscheidung (Bestandskonto): Rückfall, nicht „laut deinem Profil“
	assert.equal(r.items[0].title, 'Meiden (bisherige Schulterregel): Dips am Barren');
	assert.match(r.items[0].text, /‚Dips, Stütz am Barren‘ steht in der bisherigen Schulterregel unter ‚Meiden‘/);
	assert.equal(r.items[0].data.legacy, true);
	// gespeicherte Einschränkung: „laut deinem Profil“
	const own = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, coach: { restrictions: [LEGACY_SHOULDER] }, phaseKey: PHASE, now: NOW });
	assert.equal(own.items[0].title, 'Meiden laut deinem Profil: Dips am Barren');
	assert.match(own.items[0].text, /‚Dips, Stütz am Barren‘ steht unter ‚Meiden‘ \(Schulter\)/);
	assert.equal(own.items[0].data.legacy, false);
	assert.ok(r.items[0].sources.includes('eigen') && r.items[0].sources.includes('regel'));
	// Ohne Dips: kein Meiden-Hinweis; „Nicht übernehmen“ hebt auch die Meiden-Regel auf
	assert.ok(!run().items.some((i) => i.id === 'avoid_tag'));
	assert.ok(!planCheck({ plan: [entry(1, 'k')], list, exercises, coach: { restrictions: [] }, phaseKey: PHASE, now: NOW }).items.some((i) => i.id === 'avoid_tag'));
});

test('avoid_tag: Meiden-Rückfall ohne Entscheidung nur für Bestandskonten (legacy), eigene Einschränkung immer', () => {
	const list = [routine('k', [sets([['bp'], ['x_dips'], ['ru']])])];
	const check = (coach, legacy) => planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, coach, phaseKey: PHASE, now: NOW, legacy });
	assert.ok(check({}, true).items.some((i) => i.id === 'avoid_tag'));
	assert.ok(!check({}, false).items.some((i) => i.id === 'avoid_tag'), 'neues Konto ohne Entscheidung: keine Meiden-Regel');
	assert.ok(check({ restrictions: [LEGACY_SHOULDER] }, false).items.some((i) => i.id === 'avoid_tag'));
	assert.ok(routineCheck(list[0], { exercises, coach: {}, legacy: true }).some((i) => i.id === 'avoid_tag'));
	assert.ok(!routineCheck(list[0], { exercises, coach: {}, legacy: false }).some((i) => i.id === 'avoid_tag'));
});

test('no_kraft und one_day', () => {
	const noKraft = run({ plan: [STANDARD[1]] });
	assert.ok(ids(noKraft).includes('no_kraft'));
	assert.ok(!ids(noKraft).includes('one_day'));
	// ohne Routine mit Übungsblock kein Hinweis
	const onlyCardio = planCheck({ plan: [], list: [routine('a', [cardioBlock(30)], 'ausdauer')], exercises, phaseKey: PHASE, now: NOW });
	assert.ok(!ids(onlyCardio).includes('no_kraft'));
	const one = run({ plan: [STANDARD[0], STANDARD[1]] });
	assert.ok(ids(one).includes('one_day'));
	assert.match(find(one, 'one_day').data.note, /Ältere/);
	assert.ok(!ids(one).includes('major_twice'));
	assert.ok(!ids(run()).includes('one_day'));
});

test('major_twice: Unterarmstütz an Mo und Fr macht Rumpf-Tage', () => {
	const list = [routine('k', [sets([['bp'], ['lz'], ['br'], ['ru'], ['plk', 2], ['br', 0]])])];
	const ok = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, phaseKey: PHASE, now: NOW });
	assert.ok(!ids(ok).includes('major_twice'));
	// Rumpf und Schultern fehlen: zusammengefasst
	const two = planCheck({ plan: [entry(1, 'k2'), entry(5, 'k2')], list: [routine('k2', [sets([['bp'], ['lz'], ['ru'], ['bpk', 1]])])], exercises, phaseKey: PHASE, now: NOW });
	assert.equal(find(two, 'major_twice').title, 'Rumpf, Schultern an weniger als 2 Tagen');
});

test('leg_pull_push: fehlendes Muster', () => {
	const list = [routine('k', [sets([['bp'], ['lz'], ['bi']])])];
	const r = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, phaseKey: PHASE, now: NOW });
	assert.equal(find(r, 'leg_pull_push').title, 'Übung für Drücken fehlt');
	const r2 = planCheck({ plan: [entry(1, 'b')], list: [routine('b', [sets([['bp']])])], exercises, phaseKey: PHASE, now: NOW });
	assert.equal(find(r2, 'leg_pull_push').title, 'Übungen für Ziehen und Drücken fehlen');
	assert.ok(!ids(run()).includes('leg_pull_push'));
});

test('focus_min10: Schwerpunkt je Einheit, Minimum wird genannt', () => {
	const list = [routine('a', [sets([['bi', 5], ['tr', 5]])]), routine('r', [sets([['lz'], ['ru'], ['rmb'], ['lzk']])])];
	const arme = planCheck({ plan: [entry(1, 'a')], list, exercises, coach: { focus: ['arme'] }, phaseKey: PHASE, now: NOW });
	assert.equal(find(arme, 'focus_min10').title, 'Schwerpunkt Arme: Bizeps 5 Sätze pro Woche');
	assert.equal(find(arme, 'focus_min10').cat, 'plan');
	const ruecken = planCheck({ plan: [entry(1, 'r')], list, exercises, coach: { focus: ['ruecken'] }, phaseKey: PHASE, now: NOW });
	assert.ok(!ids(ruecken).includes('focus_min10')); // 12
	const brust = run({ coach: { focus: ['brust'] } });
	assert.equal(find(brust, 'focus_min10').title, 'Schwerpunkt Brust: 6 Sätze pro Woche');
	assert.ok(!ids(run()).includes('focus_min10'));
});

test('over20: nur je Muskel, nie je Gruppe', () => {
	// 24 Sätze Beine & Gesäß verteilt, kein Muskel > 20
	const legs = [routine('l', [sets([['bp', 5], ['bbm', 5], ['wh', 5], ['gb', 5], ['bst', 4]])])];
	const r = planCheck({ plan: [entry(1, 'l')], list: legs, exercises, phaseKey: PHASE, now: NOW });
	assert.ok(r.volume.groups.beine.sets >= 24);
	assert.ok(!ids(r).includes('over20'));
	const arms = [routine('a', [sets([['bi', 10], ['kc', 10], ['bim', 2]])])];
	const a = planCheck({ plan: [entry(1, 'a')], list: arms, exercises, phaseKey: PHASE, now: NOW });
	assert.equal(find(a, 'over20').title, 'Bizeps: 22 Sätze pro Woche');
});

test('min2_sets, order, superset_same, cardio_first, unknown_pattern je Routine', () => {
	const list = [routine('k', [cardioBlock(20), sets([['bi', 3, 'A'], ['kc', 3, 'A'], ['bp', 3], ['plk', 1], ['x_seit', 3]])])];
	const r = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, phaseKey: PHASE, now: NOW });
	assert.equal(find(r, 'min2_sets').title, 'Unterarmstütz (Plank): 1 Satz');
	assert.equal(find(r, 'order').title, 'Reihenfolge in k');
	assert.equal(find(r, 'superset_same').title, 'Supersatz A: zweimal Bizeps');
	assert.equal(find(r, 'cardio_first').title, 'Ausdauer vor der Kraft');
	assert.equal(find(r, 'unknown_pattern').title, 'Bewegung fehlt: Seitheben');
	assert.deepEqual(find(r, 'unknown_pattern').link, { href: '/plan/uebungen', label: 'Eigene Übungen' });
	// negative Fälle: Standardroutine
	for (const id of ['min2_sets', 'order', 'superset_same', 'cardio_first', 'unknown_pattern']) assert.ok(!ids(run()).includes(id), id);
	// Ausblenden
	const hidden = new Set([find(r, 'cardio_first').key, find(r, 'unknown_pattern').key]);
	const h = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, phaseKey: PHASE, hidden, now: NOW });
	assert.ok(!ids(h).includes('cardio_first') && !ids(h).includes('unknown_pattern'));
	assert.ok(ids(h).includes('order')); // nicht ausblendbar
});

test('sitting_core: nur bei sitzender Arbeit und ohne Hüft- oder Rumpfübung', () => {
	assert.ok(!ids(run({ coach: { work: 'sitzend' } })).includes('sitting_core')); // hy ist Hüfte
	const list = [routine('k', [sets([['bp'], ['lz'], ['br'], ['ru']])])];
	const r = planCheck({ plan: [entry(1, 'k'), entry(5, 'k')], list, exercises, coach: { work: 'sitzend' }, phaseKey: PHASE, now: NOW });
	assert.ok(ids(r).includes('sitting_core'));
	assert.match(find(r, 'sitting_core').text, /nicht belegt/);
	assert.ok(!ids(planCheck({ plan: [entry(1, 'k')], list, exercises, coach: { work: 'stehend' }, phaseKey: PHASE, now: NOW })).includes('sitting_core'));
});

test('endurance (b): ohne Bonus unter 150 min Info ohne Aktion, ab 150 nichts', () => {
	const list = [routine('k', [sets([['bp'], ['lz'], ['br']]), cardioBlock(50)])];
	const r = planCheck({ plan: [entry(1, 'k'), entry(3, 'k')], list, exercises, phaseKey: PHASE, now: NOW });
	const e = find(r, 'endurance');
	assert.equal(e.cat, 'info');
	assert.equal(e.title, 'Ausdauer im Plan: 100\u00a0min pro Woche');
	assert.equal(e.action, undefined);
	const r150 = planCheck({ plan: [entry(1, 'k'), entry(3, 'k'), entry(5, 'k')], list, exercises, phaseKey: PHASE, now: NOW });
	assert.ok(!ids(r150).includes('endurance'));
	// Bonus-Ausdauer, aber Soll-Tage schon ≥ 150: kein Hinweis
	const list2 = [...list, routine('a', [cardioBlock(45)], 'ausdauer')];
	const plan2 = [entry(1, 'k'), entry(3, 'k'), entry(5, 'k'), { day: 6, time: '09:00', kind: 'ausdauer', routine: 'a' }];
	assert.ok(!ids(planCheck({ plan: plan2, list: list2, exercises, phaseKey: PHASE, now: NOW })).includes('endurance'));
	// zwei Bonus-Tage im Titel
	const plan3 = [entry(1, 'k'), { day: 3, time: '08:00', kind: 'ausdauer', routine: 'a' }, { day: 6, time: '09:00', kind: 'ausdauer', routine: 'a' }];
	assert.equal(find(planCheck({ plan: plan3, list: list2, exercises, phaseKey: PHASE, now: NOW }), 'endurance').title, 'Mittwoch, Samstag zählen als Bonus');
});

test('planCardio: Soll-Tage, Bonus, Format 1', () => {
	assert.deepEqual(planCardio(STANDARD, own, { phaseKey: PHASE, exercises }), { zone2: 40, other: 20, bonus: 55, soll: 60, total: 115, bonusDays: [3] });
	// Standardvorlagen im Format 1 (Phase a: Zone 2 28 min)
	const legacy = seed.templates.filter((t) => !t.user);
	const plan = [{ day: 1, time: '16:00', kind: 'kraft' }, { day: 3, time: '08:00', kind: 'ausdauer' }];
	assert.equal(planCardio(plan, legacy, { phaseKey: 'a', exercises }).zone2, 30);
});

test('push_pull ausblendbar, age65 ab 65', () => {
	assert.ok(!ids(run({ hidden: new Set(['push_pull']) })).includes('push_pull'));
	assert.ok(ids(run({ profile: { birth_year: 1960 } })).includes('age65'));
	assert.ok(!ids(run({ profile: { birth_year: 1962 } })).includes('age65'));
});

test('routineCheck liefert nur Prüfungen für eine Routine', () => {
	const r = routine('k', [cardioBlock(20), sets([['bi', 1], ['bp'], ['x_dips']])]);
	const items = routineCheck(r, { exercises, coach: {}, phaseKey: PHASE });
	assert.ok(items.every((i) => ROUTINE_CHECKS.includes(i.id)));
	assert.deepEqual(items.map((i) => i.id), ['avoid_tag', 'min2_sets', 'order', 'cardio_first', 'unknown_pattern']); // Dips ohne Muster
	// Format 1 geht auch; keine Wochen-Prüfungen
	assert.deepEqual(routineCheck(seed.templates.find((t) => t.key === 'gk'), { exercises, phaseKey: 'a' }), []);
	assert.equal(CHECKS.length, 17);
});

test('E6: BMI und „Was fällt schwer?“ ändern den Plan-Check nicht (keine Regel, nur Umsortieren im Vorschlag)', () => {
	const base = JSON.stringify(run({}));
	assert.equal(JSON.stringify(run({ profile: { height_cm: 170, weight_kg: 120 }, body: [{ date: '2026-12-01', kg: 120, waist: 120 }] })), base);
	assert.equal(JSON.stringify(run({ coach: { v: 1, prefs: { floor: true, impact: true } } })), base);
	assert.ok(!/ease\.js|\bbmi\b/i.test(readFileSync(new URL('../../src/lib/plancheck.js', import.meta.url), 'utf8')));
});

test('planCheckTeaser (N21/N9): Anzahl, erster Hinweis ohne Meiden/Klären, Meiden und Klären immer mit Anzahl', () => {
	assert.deepEqual(planCheckTeaser([]), { count: 0, first: null, flags: [], text: 'Keine Hinweise' });
	const items = [
		{ id: 'avoid_tag', title: 'Meiden: Dips' },
		{ id: 'avoid_tag', title: 'Meiden: Nackendrücken' },
		{ id: 'ask_tag', title: 'Mit dem Behandlungsteam klären: 3 Übungen', data: { exercises: ['a', 'b', 'c'] } },
		{ id: 'major_twice', title: 'Rumpf nur an 1 Tag' },
		{ id: 'push_pull', title: 'Drücken : Ziehen' }
	];
	const h = planCheckTeaser(items);
	assert.equal(h.count, 4, 'Drücken : Ziehen ist nur eine Info (Prüfung 14. 12., G-W3)');
	assert.equal(h.text, '4 Hinweise · zuerst: Rumpf nur an 1 Tag');
	assert.equal(planCheckTeaser([items[4]]).text, 'Keine Hinweise · 1 Info');
	assert.deepEqual(h.flags, [{ text: '2 × Meiden', tone: 'avoid' }, { text: '3 × mit Behandlungsteam klären', tone: 'ask' }]);
	// nur Meiden: kein „zuerst“, die Markierung trägt die Aussage
	assert.equal(planCheckTeaser([items[0]]).text, '1 Hinweis');
	// echter Plan: der Teaser nennt Meiden des Rückfalls (Bestandskonto ohne Entscheidung) immer
	const pc = planCheck({ list: own, plan: STANDARD, exercises: seed.exercises, coach: {}, legacy: true, now: NOW });
	const real = planCheckTeaser(pc.items);
	assert.equal(real.count, pc.items.filter((it) => it.id === 'ask_tag' || CHECKS.find((c) => c.id === it.id)?.cat !== 'info').length);
	for (const f of real.flags) assert.match(f.text, /^\d+ × /);
});

test('Wortliste: Plan-Check und Plan aktualisieren sagen „Kraft“, nie „Krafttraining“ (B0-API, B2)', async () => {
	const { readFileSync } = await import('node:fs');
	for (const f of ['plancheck.js', 'planupdate.js']) assert.doesNotMatch(readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8'), /Krafttraining|Wenig Zeit/);
});
