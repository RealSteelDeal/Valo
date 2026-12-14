import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import { loadSeed } from '../helpers/seed.js';
import {
	validOnboarding, withOnboarding, needsOnboarding, showSetupCard, profileEmpty, stepsFor, nextStep, stageProgress, stagesIn, resumeStep,
	offerNotify, STEPS, TITLES, STAGE
} from '../../src/lib/onboarding.js';
import { adoptStandardPlan, chooseStandardPlan, standardWeek } from '../../src/lib/onboard.js';
import { suggestPlan, frameOf } from '../../src/lib/suggest.js';
import { SUGGEST_PATH, NEW_PLAN_PATH } from '../../src/lib/planentry.js';
import { goalLog, goalAt, goalFromPlan } from '../../src/lib/goal.js';
import { routines } from '../../src/lib/data.js';
import { weekStart } from '../../src/lib/stats.js';
import { dayKey } from '../../src/lib/phase.js';

const { exercises, templates } = loadSeed();
const NEW = { id: 'u2', created: '2026-12-05 09:00:00.000Z' };
const OLD = { id: 'u1', created: '2026-11-01 09:00:00.000Z' };
const fresh = { exercises, templates };

// ---------- Stand am Konto ----------

test('validOnboarding: bekannte Felder geprüft, Unbekanntes bleibt, Unlesbares = {}', () => {
	assert.deepEqual(validOnboarding(null), {});
	assert.deepEqual(validOnboarding([]), {});
	assert.deepEqual(validOnboarding({ state: 'irgendwas', step: 'x', at: 'gestern', hide: 1, offer: 'offen' }), {});
	assert.deepEqual(validOnboarding({ state: 'later', step: 'ziele', at: '2026-12-06T09:00:00.000Z', hide: true, offer: 'closed', neu: 3 }),
		{ state: 'later', step: 'ziele', at: '2026-12-06T09:00:00.000Z', hide: true, offer: 'closed', neu: 3, v: 1 });
	const w = withOnboarding({ state: 'started', step: 'training', hide: true, neu: 1 }, { state: 'later' }, new Date('2026-12-06T10:00:00Z'));
	assert.deepEqual(w, { state: 'later', step: 'training', hide: true, neu: 1, v: 1, at: '2026-12-06T10:00:00.000Z' });
	assert.ok(STEPS.every((s) => TITLES[s]), 'jeder Bildschirm hat einen Titel');
	assert.ok(STEPS.filter((s) => s !== 'willkommen' && s !== 'fertig').every((s) => STAGE[s]), 'jeder gezählte Bildschirm hat eine Etappe');
});

test('needsOnboarding: nur neues Konto ohne Vorlagen, Einheiten, Stand, Grabstein und plan_applied, mit frischem Katalog', () => {
	const base = { record: NEW, fresh, sessions: 0, outbox: 0, live: false, state: {}, coach: {} };
	assert.equal(needsOnboarding(base), true);
	assert.equal(needsOnboarding({ ...base, record: OLD }), false, 'Bestandskonto nie');
	assert.equal(needsOnboarding({ ...base, record: { id: 'u2' } }), false, 'ohne created = Bestandskonto');
	assert.equal(needsOnboarding({ ...base, record: null }), false);
	assert.equal(needsOnboarding({ ...base, fresh: null }), false, 'offline (kein frischer Katalog) nie');
	const own = (x) => ({ ...base, fresh: { exercises, templates: [...templates, { id: 'r', user: 'u2', format: 2, ...x }] } });
	assert.equal(needsOnboarding(own({})), false, 'eigene Routine');
	assert.equal(needsOnboarding(own({ archived: true })), false, 'auch archiviert');
	assert.equal(needsOnboarding(own({ format: 0 })), false, 'auch Format 1');
	assert.equal(needsOnboarding({ ...base, sessions: 1 }), false, 'Einheit am Server');
	assert.equal(needsOnboarding({ ...base, outbox: 1 }), false, 'wartende Einheit');
	assert.equal(needsOnboarding({ ...base, live: true }), false, 'laufende Einheit');
	for (const state of ['started', 'later', 'done', 'standard']) assert.equal(needsOnboarding({ ...base, state: { state } }), false, state);
	assert.equal(needsOnboarding({ ...base, state: { hide: true } }), true, 'nur ausgeblendete Karte ist keine Entscheidung');
	assert.equal(needsOnboarding({ ...base, coach: { v: 1, cleared: true } }), false, 'Grabstein');
	assert.equal(needsOnboarding({ ...base, coach: { v: 1, plan_applied: '2026-12-01' } }), false, 'Plan schon übernommen');
});

test('showSetupCard: neues Konto ohne aktive eigene Routine; Start schließbar, /plan immer; ohne Katalog nie', () => {
	const card = (x) => showSetupCard({ record: NEW, templates, state: { state: 'later' }, ...x });
	assert.equal(card({}), true);
	assert.equal(card({ state: { state: 'later', hide: true } }), false);
	assert.equal(card({ state: { state: 'later', hide: true }, place: 'plan' }), true);
	assert.equal(card({ templates: [] }), false);
	assert.equal(card({ record: OLD }), false);
	assert.equal(card({ templates: [...templates, { user: 'u2', format: 2 }] }), false);
	assert.equal(card({ templates: [...templates, { user: 'u2', format: 2, archived: true }] }), true, 'nach Rückgängig (archiviert)');
});

test('stepsFor: erster Start mit offener Zustimmung, ohne Zustimmung A bzw. B, Bestandskonto, Neustart', () => {
	assert.deepEqual(stepsFor({}), ['willkommen', 'daten', 'ueber', 'training', 'ziele', 'gesundheitsangaben', 'gesundheit', 'plan', 'fertig']);
	assert.deepEqual(stepsFor({ consentA: false }), ['willkommen', 'daten', 'training', 'ziele', 'plan', 'fertig'], 'ohne A: Über dich, B und Gesundheit entfallen');
	assert.deepEqual(stepsFor({ consentA: true, consentB: false, asked: { a: true, b: true } }), ['willkommen', 'daten', 'ueber', 'training', 'ziele', 'gesundheitsangaben', 'plan', 'fertig']);
	assert.deepEqual(stepsFor({ consentA: true, consentB: true }), ['willkommen', 'ueber', 'training', 'ziele', 'gesundheit', 'plan', 'fertig'], 'erteilt: nicht noch einmal fragen');
	assert.deepEqual(stepsFor({ legacy: true }), ['willkommen', 'ueber', 'training', 'ziele', 'gesundheit', 'plan', 'fertig'], 'Bestandskonto ohne Einwilligungen');
	assert.deepEqual(stepsFor({ mode: 'restart', legacy: true, profileEmpty: false }), ['training', 'ziele', 'gesundheit', 'plan', 'fertig']);
	assert.deepEqual(stepsFor({ mode: 'restart', legacy: true, profileEmpty: true }), ['ueber', 'training', 'ziele', 'gesundheit', 'plan', 'fertig']);
	// Bestandskonto mit widerrufenem B (Einstellungen → Datenschutz, Review F6): kein Schritt „Gesundheit“, keine neue Frage
	assert.deepEqual(stepsFor({ mode: 'restart', legacy: true, legacyB: false, profileEmpty: false }), ['training', 'ziele', 'plan', 'fertig']);
	assert.deepEqual(stepsFor({ legacy: true, legacyB: false }), ['willkommen', 'ueber', 'training', 'ziele', 'plan', 'fertig']);
	// legacyB gilt nur für Bestandskonten
	assert.deepEqual(stepsFor({ consentA: true, consentB: true, legacyB: false }), stepsFor({ consentA: true, consentB: true }));
	const s = stepsFor({});
	// eine Zählung nach Etappen (G-W7/K6)
	assert.deepEqual(stageProgress(s, 'daten'), {
		at: 1, of: 4, name: 'Über dich',
		stages: [{ name: 'Über dich', of: 2, n: 1 }, { name: 'Training', of: 2, n: 0 }, { name: 'Gesundheit', of: 2, n: 0 }, { name: 'Dein Plan', of: 1, n: 0 }]
	});
	assert.deepEqual(stageProgress(s, 'ziele').stages.map((x) => x.n), [2, 2, 0, 0]);
	assert.equal(stageProgress(s, 'plan').at, 4);
	assert.equal(stageProgress(s, 'willkommen'), null);
	assert.equal(stageProgress(s, 'fertig'), null);
	assert.deepEqual(stagesIn(s), ['Über dich', 'Training', 'Gesundheit', 'Dein Plan']);
	// Neustart ohne Schritt „Gesundheit“ und ohne „Über dich“: nur zwei Etappen, Willkommen zählt dieselben auf
	assert.deepEqual(stagesIn(stepsFor({ mode: 'restart', legacy: true, legacyB: false, profileEmpty: false })), ['Training', 'Dein Plan']);
	assert.equal(nextStep(s, 'ziele'), 'gesundheitsangaben');
	assert.equal(nextStep(s, 'ziele', -1), 'training');
	// „Ohne Angaben weiter“ auf „Deine Daten“: der aktuelle Bildschirm bleibt, die folgenden fallen weg
	assert.equal(nextStep(stepsFor({ consentA: false, asked: { a: true } }), 'daten'), 'training');
	assert.equal(nextStep(s, 'fertig'), null);
	assert.equal(resumeStep(s, 'ziele'), 'ziele');
	assert.equal(resumeStep(s, 'fertig'), 'willkommen');
	assert.equal(resumeStep(stepsFor({ consentA: false }), 'gesundheit'), 'willkommen', 'nicht mehr im Ablauf');
	assert.equal(profileEmpty({}), true);
	assert.equal(profileEmpty({ birth_year: '' , weight_kg: null }), true);
	assert.equal(profileEmpty({ height_cm: 180 }), false);
});

test('offerNotify: nur neue Konten mit Onboarding-Stand, nicht geschlossen, Gerät kann es, noch aus', () => {
	const base = { record: NEW, state: { state: 'done' }, support: 'ok', enabled: false };
	assert.equal(offerNotify(base), true);
	assert.equal(offerNotify({ ...base, support: 'native' }), true);
	assert.equal(offerNotify({ ...base, support: 'install' }), true);
	assert.equal(offerNotify({ ...base, support: 'none' }), false);
	assert.equal(offerNotify({ ...base, enabled: true }), false);
	assert.equal(offerNotify({ ...base, state: { state: 'done', offer: 'closed' } }), false);
	assert.equal(offerNotify({ ...base, state: { state: 'done', offer: 'shown' } }), false, 'nur einmal: schon gezeigt');
	assert.equal(validOnboarding({ state: 'done', offer: 'shown' }).offer, 'shown');
	assert.equal(offerNotify({ ...base, state: {} }), false);
	assert.equal(offerNotify({ ...base, record: OLD }), false);
});

test('Einstiege: Plan neu vorschlagen bzw. ganz neuer Plan führen ins Onboarding', () => {
	assert.equal(SUGGEST_PATH, '/willkommen?neustart');
	assert.equal(NEW_PLAN_PATH, '/willkommen?neustart=neu');
	const read = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
	assert.doesNotMatch(read('routes/plan/aktualisieren/+page.svelte'), /plan\?vorschlagen/);
	assert.match(read('routes/plan/+page.svelte'), /has\('vorschlagen'\)[\s\S]{0,80}NEW_PLAN_PATH/, '/plan?vorschlagen leitet weiter');
	assert.match(read('lib/appUpdate.js'), /'\/willkommen'/, 'Onboarding in GUARDED_PATHS');
});

// ---------- Plan für ein leeres Konto ----------

test('suggestPlan für ein leeres Konto (keine Angaben, keine Routinen): 2 Krafttage A/B mit Vorbereitung, eigene Ausdauer', () => {
	// wie /willkommen: current.list = nur die globale Vorlage gk (Vorbereitung als Standardablauf), keine Ausdauer-Vorlage
	const gk = templates.find((t) => t.key === 'gk' && !t.user);
	const res = suggestPlan({ coach: {}, profile: {}, body: [], exercises, entries: [], current: { list: [gk], plan: [] }, phaseKey: 'a', now: new Date('2026-12-06T10:00:00Z'), legacy: false });
	const kraft = res.routines.filter((r) => r.kind === 'kraft');
	assert.equal(kraft.length, 2);
	for (const r of kraft) assert.ok(r.blocks.some((b) => b.type === 'check' && b.items.some((i) => i.exercise === 'ar')), `${r.name}: Schulter-Vorbereitung aus gk`);
	assert.ok(res.routines.some((r) => r.kind === 'ausdauer'), 'eigene Ausdauer-Routine');
	assert.ok(res.plan.every((e) => !e.routine || !templates.some((t) => t.id === e.routine)), 'Wochenplan verweist nie auf globale Vorlagen');
	assert.ok(res.plan.length >= 2);
	assert.equal(res.goals, null, 'ohne Ziele');
	assert.equal(res.ease, null, 'ohne Körperwerte keine Automatik');
});

// ---------- Standardplan nur ausdrücklich ----------

let db, calls;
function fakePb(record) {
	pb.authStore.save('token', { collectionId: '_pb_users_auth_', collectionName: 'users', ...record });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	db = [];
	calls = [];
	pb.collection = (name) => ({
		create: async (d) => {
			calls.push(['create', name, d.key]);
			const r = { id: `t${db.length}`, ...d };
			db.push(r);
			return r;
		},
		update: async (id, d) => {
			calls.push(['update', name, id, Object.keys(d).join(',')]);
			if (name === 'templates') Object.assign(db.find((r) => r.id === id) || {}, d);
			// wie das SDK: ein Update des angemeldeten Kontos landet im authStore
			if (name === 'users') pb.authStore.save(pb.authStore.token, { ...pb.authStore.record, ...d });
			return { id, ...d };
		},
		getOne: async () => ({ id: record.id }),
		getFullList: async () => []
	});
}
const load = async () => ({ exercises, templates: [...templates, ...db] });

beforeEach(() => localStorage.clear());

test('adoptStandardPlan: Bestandskonto bekommt still die Standardroutinen, ein neues Konto nie', async () => {
	fakePb(OLD);
	const old = await adoptStandardPlan({ load });
	assert.equal(old.created, true);
	assert.deepEqual(db.map((r) => r.key), ['gk.u.u1', 'mi.u.u1']);
	fakePb(NEW);
	const neu = await adoptStandardPlan({ load });
	assert.equal(neu.created, false);
	assert.deepEqual(calls.filter((c) => c[0] === 'create'), [], 'nichts angelegt');
	fakePb({ id: 'u3' }); // ohne created: wie ein Bestandskonto
	assert.equal((await adoptStandardPlan({ load })).created, true);
});

test('chooseStandardPlan: legt an, verknüpft den Wochenplan; Rückgängig archiviert und stellt Plan und Soll wieder her', async () => {
	fakePb(NEW);
	goalLog.set([{ from: '2026-11-30', kraft: 0, zone2: 0 }]);
	const prevGoal = goalLog.get();
	const res = await chooseStandardPlan({ load });
	assert.deepEqual(res.created.map((r) => r.key), ['gk.u.u2', 'mi.u.u2']);
	const linked = calls.filter((c) => c[1] === 'users' && c[3].includes('notify'));
	assert.ok(linked.length >= 1, 'Wochenplan mit den Routinen verknüpft');
	calls.length = 0;
	await res.undo();
	assert.deepEqual(calls.filter((c) => c[1] === 'templates').map((c) => [c[2], c[3]]), [['t0', 'archived,format'], ['t1', 'archived,format']]);
	assert.ok(calls.some((c) => c[1] === 'users' && c[3].includes('notify')), 'Wochenplan zurück');
	assert.deepEqual(goalLog.get(), prevGoal, 'Soll zurück');
});

test('chooseStandardPlan Rückgängig (A32): erst Wochenplan, dann archivieren; scheitert der Wochenplan, bleibt alles', async () => {
	fakePb(NEW);
	const res = await chooseStandardPlan({ load });
	calls.length = 0;
	const col = pb.collection;
	pb.collection = (name) => (name === 'users' ? { ...col(name), update: async () => { throw Object.assign(new Error('Netz'), { status: 0 }); } } : col(name));
	await assert.rejects(res.undo());
	assert.deepEqual(calls.filter((c) => c[1] === 'templates'), [], 'nichts archiviert, solange der Plan noch auf die Routinen zeigt');
	pb.collection = col;
	calls.length = 0;
	assert.deepEqual(await res.undo(), { kept: false });
	const order = calls.map((c) => c[1]);
	assert.ok(order.indexOf('users') < order.indexOf('templates'), 'Wochenplan vor dem Archivieren');
	// Archivieren scheitert nach dem Plan: ehrlich als Teilstand
	const res2 = await chooseStandardPlan({ load });
	pb.collection = (name) => (name === 'templates' ? { ...col(name), update: async () => { throw Object.assign(new Error('Netz'), { status: 0 }); } } : col(name));
	assert.deepEqual(await res2.undo(), { kept: true });
	pb.collection = col;
});

test('chooseStandardPlan: vorhandenes Soll (z. B. nach Rückgängig eines Vorschlags) folgt den Standardroutinen ab dieser Woche', async () => {
	fakePb(NEW);
	const past = new Date(Date.now() - 14 * 86400000);
	goalLog.set([{ from: dayKey(weekStart(past)), kraft: 3, zone2: 60 }]); // Soll eines verworfenen Vorschlags
	const res = await chooseStandardPlan({ load });
	const list = routines(res.catalog.templates);
	const plan = pb.authStore.record.notify.plan;
	assert.deepEqual(goalAt(goalLog.get(), new Date(), { templates: res.catalog.templates }), goalFromPlan(plan, list));
	assert.equal(goalAt(goalLog.get(), new Date()).kraft, 2, 'Standard: 2 Krafttage');
	assert.equal(goalAt(goalLog.get(), past).kraft, 3, 'vergangene Wochen behalten ihr Soll');
});

test('chooseStandardPlan: leerer Wochenplan (nach „Später“) bekommt Mo/Mi/Fr mit den neuen Routinen', async () => {
	fakePb({ ...NEW, notify: { rest: true, reminder: true, upload: true, weekly: true, plan: [] } });
	const res = await chooseStandardPlan({ load });
	const plan = pb.authStore.record.notify.plan;
	const [kraft, ausdauer] = res.created;
	assert.deepEqual(plan.map((e) => [e.day, e.time, e.kind, e.routine, e.optional]), [
		[1, '16:00', 'kraft', kraft.id, false],
		[3, '08:00', 'ausdauer', ausdauer.id, true],
		[5, '16:00', 'kraft', kraft.id, false]
	]);
	assert.ok(goalLog.get().length, 'Soll festgehalten');
	await res.undo();
	assert.deepEqual(pb.authStore.record.notify.plan, [], 'Rückgängig: wieder leer');
});

test('standardWeek: eigene Uhrzeiten und Bonus bleiben, Einträge ohne aktive Routine bekommen die neue ihrer Art', () => {
	const created = [{ id: 'k', kind: 'kraft' }, { id: 'a', kind: 'ausdauer' }];
	const list = [...created, { id: 'alt', kind: 'kraft', archived: true }, { id: 'eigen', kind: 'kraft' }];
	const res = standardWeek([
		{ day: 2, time: '18:00', kind: 'kraft' },
		{ day: 4, time: '07:00', kind: 'ausdauer', optional: false },
		{ day: 6, time: '09:00', kind: 'kraft', routine: 'alt', optional: false },
		{ day: 0, time: '10:00', kind: 'kraft', routine: 'eigen', optional: true }
	], list, created);
	assert.equal(res.changed, true);
	assert.deepEqual(res.plan.map((e) => [e.day, e.time, e.routine, e.optional]), [[2, '18:00', 'k', false], [4, '07:00', 'a', false], [6, '09:00', 'k', false], [0, '10:00', 'eigen', true]]);
	assert.equal(standardWeek([{ day: 1, time: '16:00', kind: 'kraft', routine: 'k', optional: false }], list, created).changed, false);
});

test('frameOf: Vorgabe der Minuten auf „Erfahrung und Zeit“ = Rahmen des Vorschlags für ein leeres Konto', () => {
	const gk = templates.find((t) => t.key === 'gk' && !t.user);
	const current = { list: [gk], plan: [] };
	const frame = frameOf({ coach: {}, exercises, current, phaseKey: 'a' });
	const res = suggestPlan({ coach: {}, profile: {}, body: [], exercises, entries: [], current, phaseKey: 'a', now: new Date('2026-12-06T10:00:00Z'), legacy: false });
	assert.equal(frame.minutes, res.frame.minutes);
	assert.equal(frame.ausdauer, res.frame.ausdauer);
	const page = readFileSync(new URL('../../src/routes/willkommen/+page.svelte', import.meta.url), 'utf8');
	assert.match(page, /minutesView = \$derived\(Number\(form\.minutes\) \|\| frameNow\.minutes\)/, 'die Frage zeigt dieselbe Vorgabe');
	assert.match(page, /frameOf\(\{[\s\S]{0,120}current, phaseKey: phaseKey\(\)/);
});

test('chooseStandardPlan: scheitert die zweite Routine, wird die erste archiviert und der Fehler geht weiter', async () => {
	fakePb(NEW);
	let n = 0;
	const base = pb.collection;
	pb.collection = (name) => {
		const c = base(name);
		return { ...c, create: async (d) => { if (++n === 2) { const e = new Error('kaputt'); e.status = 500; throw e; } return c.create(d); } };
	};
	await assert.rejects(chooseStandardPlan({ load }), /kaputt/);
	assert.deepEqual(calls.filter((c) => c[0] === 'update' && c[1] === 'templates').map((c) => [c[2], c[3]]), [['t0', 'archived,format']]);
});
