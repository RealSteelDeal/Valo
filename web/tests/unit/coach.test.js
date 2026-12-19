import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { loadSeed } from '../helpers/seed.js';
import {
	asksShoulder,
	validCoach, coach, hasCoach, restrictionsDecided, restrictionsOf, hasSavedArea, avoidTags, askTags, exerciseFlags, ageOf, defaultKraftDays,
	coachSummary, saveCoach, clearCoach, setEase, easeState, clearRestrictions, setRestrictions, restrictionsState, restoreRestrictions, legacyOpen, showLegacyCard, toCoachForm, fromCoachForm, validateCoachForm, coachTeasers, changedQuestions,
	LEGACY_AVOID, LEGACY_SHOULDER, LEGACY_BEFORE, STRESS_TAGS, AREAS, isLegacyAccount, legacyAccount, parsePbDate
} from '../../src/lib/coach.js';
import { stressWarning } from '../../src/lib/exercises.js';

const { exercises } = loadSeed();
const ex = (key) => exercises.find((e) => e.key === key);
let server;

beforeEach(() => {
	localStorage.clear();
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	server = {};
	pb.collection = () => ({
		getOne: async () => structuredClone(server),
		update: async (_id, d) => { Object.assign(server, structuredClone(d)); return server; }
	});
	// Vor dem Hochladen von Einschränkungen holt coach den Einwilligungsstand (Freunde F6): Bestandskonto ohne Eintrag
	pb.send = async (path) => (path === '/api/account/consent' ? { policy: 5, a: null, b: null } : {});
});

test('validCoach: Müll, Enums, Bereiche, unbekannte Schlüssel bleiben', () => {
	for (const bad of [null, 'x', 3, []]) assert.deepEqual(validCoach(bad), {});
	const v = validCoach({
		v: 1, experience: 'profi', activity: 'etwas', work: 'sitzend', sit_hours: 17, days: { kraft: 7, ausdauer: 2 }, minutes: 50,
		equipment: 'studio', missing: ['bp', 'bp', 3, 'x'.repeat(61)], goals: [{ key: 'gesundheit', weight: 3 }, { key: 'gesundheit', weight: 1 }, { key: 'fliegen', weight: 2 }, { key: 'kraft', weight: 4 }],
		focus: ['ruecken', 'ganzkoerper', 'brust', 'arme', 'beine'], medical_clearance: 'vielleicht', prefs: { split: 'egal', supersets: 'ja', likes: ['bp'], extra: 1 },
		plan_applied: '2026-12-01', cleared: 'ja', zukunft: { a: 1 }
	});
	assert.deepEqual(v, {
		v: 1, activity: 'etwas', work: 'sitzend', days: { ausdauer: 2 }, equipment: 'studio', missing: ['bp'],
		goals: [{ key: 'gesundheit', weight: 3 }], focus: ['ruecken', 'brust', 'arme'], prefs: { split: 'egal', likes: ['bp'], extra: 1 },
		plan_applied: '2026-12-01', zukunft: { a: 1 }
	});
	assert.equal('v' in validCoach({ experience: 'lt6m' }), false, 'ohne v bleibt ohne v');
	assert.equal(validCoach({ missing: Array.from({ length: 120 }, (_, i) => `k${i}`) }).missing.length, 100);
});

test('validCoach: Einschränkungen – bekannte Tags, Meiden gewinnt, höchstens 10, Notiz 200', () => {
	const r = validCoach({ restrictions: [
		{ area: 'schulter', side: 'x', kind: 'op', avoid: ['dips', 'overhead', 'quatsch'], ask: ['overhead', 'abd_er'], note: `  ${'n'.repeat(250)}  ` },
		{ area: 'mond', avoid: [], ask: [] },
		'kaputt'
	] }).restrictions;
	assert.equal(r.length, 1);
	assert.deepEqual(r[0].avoid, ['dips', 'overhead']);
	assert.deepEqual(r[0].ask, ['abd_er']);
	assert.equal(r[0].side, '');
	assert.equal(r[0].note.length, 200);
	assert.equal(validCoach({ restrictions: Array.from({ length: 12 }, () => ({ area: 'knie', avoid: [], ask: [] })) }).restrictions.length, 10);
	assert.equal('restrictions' in validCoach({ restrictions: 'nein' }), false);
	assert.deepEqual(validCoach({ restrictions: [] }).restrictions, []);
	assert.ok(AREAS.every((a) => [...a.avoid, ...a.ask].every((t) => STRESS_TAGS.some((s) => s.key === t))));
});

test('Einschränkungen: ohne Entscheidung nur die bisherige Meiden-Regel, Speichern anderer Felder entscheidet nichts', () => {
	assert.deepEqual(restrictionsOf({}), [LEGACY_AVOID]);
	assert.deepEqual(LEGACY_AVOID.ask, []);
	assert.deepEqual(restrictionsOf({ v: 1, experience: 'lt6m' }), [LEGACY_AVOID]);
	assert.deepEqual(restrictionsOf({ v: 1, restrictions: [] }), []);
	assert.deepEqual(restrictionsOf({ v: 1, restrictions: [LEGACY_SHOULDER] }), [LEGACY_SHOULDER]);
	assert.equal(restrictionsDecided({}), false);
	assert.equal(hasSavedArea('schulter', {}), false, 'der Rückfall ist keine gespeicherte Einschränkung');
	assert.equal(hasSavedArea('schulter', { restrictions: [LEGACY_SHOULDER] }), true);
	assert.deepEqual([...avoidTags({})].sort(), [...LEGACY_SHOULDER.avoid].sort());
	assert.deepEqual([...askTags({})], []);
	assert.deepEqual([...askTags({ restrictions: [LEGACY_SHOULDER, { area: 'knie', avoid: ['overhead'], ask: ['impact'] }] })].sort(), ['abd_er', 'impact']);
});

test('exerciseFlags: Latzug ohne Entscheidung ohne Hinweis, mit Schulter-Einschränkung „mit dem Behandlungsteam klären“', () => {
	assert.deepEqual(exerciseFlags(ex('lz'), {}), { avoid: [], ask: [] });
	assert.deepEqual(exerciseFlags(ex('lz'), { restrictions: [LEGACY_SHOULDER] }), { avoid: [], ask: [{ tag: 'overhead', area: 'schulter' }] });
	assert.deepEqual(exerciseFlags({ name: 'Dips am Barren', kind: 'kraft' }, {}), { avoid: [{ tag: 'dips', area: 'schulter' }], ask: [] });
	assert.deepEqual(exerciseFlags({ name: 'Dips am Barren', kind: 'kraft' }, { restrictions: [] }), { avoid: [], ask: [] });
	assert.deepEqual(exerciseFlags(ex('hy'), { restrictions: [{ area: 'ruecken', side: '', kind: 'chronisch', avoid: [], ask: ['loaded_flexion'] }] }).ask, [{ tag: 'loaded_flexion', area: 'ruecken' }]);
});

test('Vorgabe Krafttage, Alter, Kurzfassung', () => {
	assert.equal(defaultKraftDays({}), 2);
	assert.equal(defaultKraftDays({ experience: 'none' }), 2);
	assert.equal(defaultKraftDays({ experience: 'lt6m' }), 2);
	assert.equal(defaultKraftDays({ experience: '6m_2y' }), 3);
	assert.equal(defaultKraftDays({ experience: 'gt2y' }), 3);
	assert.equal(defaultKraftDays({ experience: 'gt2y', days: { kraft: 2 } }), 2);
	assert.equal(ageOf({ birth_year: 1990 }, new Date(2026, 11, 4)), 36);
	assert.equal(ageOf({ birth_year: '' }), null);
	assert.equal(ageOf({}), null);
	assert.equal(coachSummary({}), 'Noch nicht ausgefüllt');
	assert.equal(coachSummary({ v: 1, days: { kraft: 2 }, minutes: 60, prefs: { split: 'ganzkoerper' }, restrictions: [LEGACY_SHOULDER] }), '2× Kraft · 60\u00a0min · Ganzkörper · 1 Einschränkung');
	assert.equal(coachSummary({ v: 1, days: { kraft: 1 }, prefs: { split: 'egal' } }), '1× Kraft');
	assert.equal(coachSummary({ v: 1, experience: 'lt6m' }), 'Ausgefüllt');
	assert.equal(coachSummary({ v: 1, cleared: true, restrictions: [] }), 'Noch nicht ausgefüllt');
});

test('Formular: Rundlauf, Einschränkungen nur wenn berührt, Prüfung', () => {
	const c = validCoach({
		v: 1, experience: '6m_2y', activity: 'etwas', work: 'sitzend', sit_hours: 8, days: { kraft: 2, ausdauer: 1 }, minutes: 60, equipment: 'studio_klein',
		missing: ['bp'], goals: [{ key: 'gesundheit', weight: 3 }, { key: 'ruecken', weight: 2 }], focus: ['ruecken'], medical_clearance: 'nein',
		prefs: { split: 'ganzkoerper', supersets: false, likes: ['ru'], dislikes: ['lse'], zukunft: 1 }, plan_applied: '2026-12-01', zukunft: 2,
		restrictions: [LEGACY_SHOULDER]
	});
	const form = toCoachForm(c);
	assert.deepEqual(fromCoachForm(form, c), c);
	// ohne gespeicherten Stand und ohne berührte Einschränkungen: kein restrictions-Schlüssel
	const fresh = fromCoachForm({ ...toCoachForm({}), experience: 'lt6m' });
	assert.equal('restrictions' in fresh, false);
	assert.deepEqual(fresh, { experience: 'lt6m', prefs: { supersets: true } });
	assert.deepEqual(fromCoachForm({ ...form, restrictions: [], restrictionsTouched: true }, c).restrictions, []);
	// Stunden Sitzen nur bei sitzender Arbeit, leere Felder fallen weg
	const g = fromCoachForm({ ...form, work: 'stehend', minutes: '', focus: [] }, c);
	assert.equal('sit_hours' in g, false);
	assert.equal('minutes' in g, false);
	assert.equal('focus' in g, false);
	assert.deepEqual(validateCoachForm(form), {});
	assert.deepEqual(validateCoachForm({ ...form, kraft: 7, ausdauer: -1, sit_hours: 20, minutes: 50, focus: ['a', 'b', 'c', 'd'] }), {
		kraft: '1 bis 6 Tage', ausdauer: '0 bis 6 Tage', sit_hours: '0 bis 16 Stunden', minutes: 'Dauer wählen', focus: 'Höchstens 3'
	});
});

test('Speichern: lokal sofort, v 1, gespeicherte Einschränkungen bleiben unberührt', async () => {
	assert.equal(hasCoach(), false);
	assert.equal(showLegacyCard(), true);
	saveCoach({ ...toCoachForm({}), experience: 'lt6m', kraft: 2 });
	await coach.sync();
	assert.equal(server.coach.v, 1);
	assert.equal(server.coach.experience, 'lt6m');
	assert.equal('restrictions' in server.coach, false);
	assert.equal(showLegacyCard(), true, 'Speichern anderer Felder entscheidet nicht über Einschränkungen');
	setRestrictions([LEGACY_SHOULDER]);
	await coach.sync();
	assert.deepEqual(server.coach.restrictions, [LEGACY_SHOULDER]);
	saveCoach({ ...toCoachForm(coach.get()), minutes: 45 });
	assert.deepEqual(coach.get().restrictions, [LEGACY_SHOULDER]);
	assert.equal(coach.get().experience, 'lt6m');
	assert.equal(showLegacyCard(), false);
});

test('Löschen: ganzes Profil hinterlässt einen Grabstein, die Regel kommt nicht zurück; nur Einschränkungen löschen', async () => {
	saveCoach({ ...toCoachForm({}), experience: 'gt2y', minutes: 60 });
	setRestrictions([LEGACY_SHOULDER]);
	clearRestrictions();
	assert.deepEqual(coach.get().restrictions, []);
	assert.equal(coach.get().experience, 'gt2y');
	clearCoach();
	const c = coach.get();
	assert.deepEqual(Object.keys(c).sort(), ['cleared', 'restrictions', 'updated', 'v']);
	assert.deepEqual([c.v, c.cleared, c.restrictions], [1, true, []]);
	assert.deepEqual(restrictionsOf(), []);
	assert.equal(showLegacyCard(), false);
	assert.equal(hasCoach(), false);
	await coach.sync();
	assert.deepEqual({ ...server.coach, updated: undefined }, { v: 1, cleared: true, restrictions: [], updated: undefined });
	// Erneut ausfüllen: Grabstein weg, Entscheidung „keine Einschränkungen“ bleibt
	saveCoach({ ...toCoachForm(coach.get()), experience: 'lt6m' });
	assert.equal(hasCoach(), true);
	assert.deepEqual(coach.get().restrictions, []);
});

test('Rückgängig einer Einschränkung nach „Trainingsprofil löschen“ stellt den Grabstein wieder her (A33)', () => {
	saveCoach({ ...toCoachForm(coach.get()), experience: 'lt6m' });
	clearCoach();
	assert.equal(hasCoach(), false);
	const before = restrictionsState();
	setRestrictions([{ area: 'knie', side: '', kind: 'op', avoid: [], ask: [] }]);
	assert.equal(coach.get().cleared, undefined);
	restoreRestrictions(before);
	assert.equal(coach.get().cleared, true);
	assert.deepEqual(coach.get().restrictions, []);
	assert.equal(hasCoach(), false);
});

test('Andere Einschränkung entscheidet nicht über den Schulter-Vorschlag: Karte und Meiden-Regel bleiben', async () => {
	const knie = { area: 'knie', side: '', kind: 'op', avoid: [], ask: ['deep_knee'] };
	const dips = { name: 'Dips am Barren', kind: 'kraft' };
	assert.equal(showLegacyCard(), true);
	const before = restrictionsState();
	setRestrictions([knie]);
	await coach.sync();
	assert.deepEqual(server.coach.restrictions, [knie]);
	assert.equal(server.coach.legacy_open, true);
	assert.equal(showLegacyCard(), true, 'Vorschlagskarte bleibt');
	assert.equal(legacyOpen(), true);
	assert.equal(hasSavedArea('schulter'), false);
	assert.deepEqual(restrictionsOf(), [knie, LEGACY_AVOID]);
	assert.deepEqual(exerciseFlags(dips).avoid, [{ tag: 'dips', area: 'schulter' }], 'Meiden-Rückfall wirkt weiter');
	assert.deepEqual([...askTags()], ['deep_knee'], 'keine Schulter-Hinweise ohne Entscheidung');
	assert.equal(coachSummary(coach.get()), '1 Einschränkung');
	// Bearbeiten der Knie-Einschränkung lässt den Vorschlag offen
	setRestrictions([{ ...knie, kind: 'chronisch' }]);
	assert.equal(showLegacyCard(), true);
	// Übernehmen hängt die Schulter an und schließt den Vorschlag; Rückgängig stellt den offenen Stand her
	const open = restrictionsState();
	assert.deepEqual(open, { list: [{ ...knie, kind: 'chronisch' }], open: true });
	setRestrictions([...open.list, LEGACY_SHOULDER], { open: false });
	assert.equal(showLegacyCard(), false);
	assert.equal('legacy_open' in coach.get(), false);
	assert.deepEqual(restrictionsOf(), [{ ...knie, kind: 'chronisch' }, LEGACY_SHOULDER]);
	restoreRestrictions(open);
	assert.equal(showLegacyCard(), true);
	// Nicht übernehmen: Liste bleibt, Meiden-Regel entfällt
	setRestrictions(open.list, { open: false });
	assert.equal(showLegacyCard(), false);
	assert.deepEqual(exerciseFlags(dips).avoid, []);
	restoreRestrictions(before);
	assert.equal(restrictionsDecided(), false);
	assert.equal('legacy_open' in coach.get(), false);
});

test('Schulter-Vorschlag offen: eigene Schulter-Einschränkung und „Einschränkungen löschen“ entscheiden, validCoach räumt auf', () => {
	setRestrictions([{ area: 'knie', side: '', kind: 'op', avoid: [], ask: [] }]);
	assert.equal(legacyOpen(), true);
	setRestrictions([...coach.get().restrictions, { area: 'schulter', side: 'l', kind: 'chronisch', avoid: ['dips'], ask: [] }]);
	assert.equal(legacyOpen(), false, 'eigene Schulter-Einschränkung ersetzt den Vorschlag');
	setRestrictions([{ area: 'knie', side: '', kind: 'op', avoid: [], ask: [] }], { open: true });
	clearRestrictions();
	assert.equal(legacyOpen(), false);
	assert.deepEqual(coach.get().restrictions, []);
	assert.equal('legacy_open' in validCoach({ legacy_open: true }), false, 'ohne Liste kein offener Vorschlag');
	assert.equal('legacy_open' in validCoach({ legacy_open: 'ja', restrictions: [] }), false);
	assert.equal(validCoach({ legacy_open: true, restrictions: [] }).legacy_open, true);
	assert.equal('legacy_open' in validCoach({ legacy_open: true, restrictions: [], cleared: true }), false);
});

const OLD = '2026-11-20 08:15:00.123Z';
const NEW = '2026-12-04 10:00:00.123Z';
const login = (created) => pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', ...(created === undefined ? {} : { created }) });

test('parsePbDate: PocketBase-Format mit Leerzeichen, ISO, Müll', () => {
	assert.equal(parsePbDate(NEW), Date.UTC(2026, 11, 4, 10, 0, 0, 123));
	assert.equal(parsePbDate('2026-12-04T10:00:00Z'), Date.UTC(2026, 11, 4, 10));
	assert.equal(parsePbDate(' 2026-12-03 23:59:59.999Z '), Date.UTC(2026, 11, 3, 23, 59, 59, 999));
	for (const bad of [undefined, null, '', '   ', 'gestern', 3, {}]) assert.ok(Number.isNaN(parsePbDate(bad)), String(bad));
});

test('isLegacyAccount: vor dem Stichtag oder ohne created = Bestandskonto, ab dem Stichtag neu', () => {
	assert.equal(LEGACY_BEFORE, '2026-12-04T00:00:00Z');
	assert.equal(isLegacyAccount({ created: OLD }), true);
	assert.equal(isLegacyAccount({ created: '2026-12-03 23:59:59.999Z' }), true);
	assert.equal(isLegacyAccount({ created: '2026-12-04 00:00:00.000Z' }), false, 'genau der Stichtag ist neu');
	assert.equal(isLegacyAccount({ created: NEW }), false);
	assert.equal(isLegacyAccount({ created: '2026-12-04T10:00:00Z' }), false);
	for (const r of [undefined, null, {}, { created: '' }, { created: 'kaputt' }]) assert.equal(isLegacyAccount(r), true, `konservativ: ${JSON.stringify(r)}`);
	// angemeldetes Konto, auch offline aus dem gespeicherten authStore
	login(NEW);
	assert.equal(legacyAccount(), false);
	login(OLD);
	assert.equal(legacyAccount(), true);
	login(undefined);
	assert.equal(legacyAccount(), true);
});

test('Bestandskonto ohne Entscheidung: Meiden-Rückfall und Vorschlagskarte wie bisher', () => {
	login(OLD);
	const dips = { name: 'Dips am Barren', kind: 'kraft' };
	assert.deepEqual(restrictionsOf({}), [LEGACY_AVOID]);
	assert.equal(showLegacyCard({}), true);
	assert.deepEqual(exerciseFlags(dips, {}).avoid, [{ tag: 'dips', area: 'schulter' }]);
	assert.equal(stressWarning(['dips'], {}).length, 1);
	assert.deepEqual(restrictionsOf({}, true), [LEGACY_AVOID], 'explizit übergeben');
});

test('Neues Konto ohne Entscheidung: keine Meiden-Regel, keine Vorschlagskarte; eigene Einschränkungen und Hinweise wirken', async () => {
	login(NEW);
	const dips = { name: 'Dips am Barren', kind: 'kraft' };
	assert.deepEqual(restrictionsOf({}), []);
	assert.deepEqual(restrictionsOf({ v: 1, experience: 'lt6m' }), []);
	assert.deepEqual([...avoidTags({})], []);
	assert.deepEqual([...askTags({})], []);
	assert.equal(legacyOpen({}), false);
	assert.equal(showLegacyCard({}), false);
	assert.equal(showLegacyCard(), false);
	assert.deepEqual(exerciseFlags(dips, {}), { avoid: [], ask: [] });
	assert.deepEqual(stressWarning(['dips', 'overhead'], {}), []);
	assert.deepEqual(restrictionsOf({}, false), [], 'explizit übergeben');
	assert.deepEqual(restrictionsOf({}, true), [LEGACY_AVOID], 'explizit Bestandskonto');
	// Eine Knie-Einschränkung öffnet keinen Schulter-Vorschlag
	const knie = { area: 'knie', side: '', kind: 'op', avoid: [], ask: ['deep_knee'] };
	setRestrictions([knie]);
	await coach.sync();
	// Seit F-E4 lädt ein neues Konto ohne eingerichtete Verschlüsselung nichts hoch (bleibt auf dem Gerät)
	assert.ok(!server.coach?.restrictions?.length, 'nicht im Klartext am Server');
	assert.equal('legacy_open' in coach.get(), false);
	assert.deepEqual(restrictionsOf(), [knie]);
	assert.deepEqual([...askTags()], ['deep_knee']);
	// Ein (fremd gesetztes) legacy_open wirkt bei neuen Konten nicht
	assert.deepEqual(restrictionsOf({ restrictions: [knie], legacy_open: true }), [knie]);
	assert.equal(showLegacyCard({ restrictions: [knie], legacy_open: true }), false);
	setRestrictions([knie], { open: true });
	assert.equal('legacy_open' in coach.get(), false);
	// Eigene Schulter-Einschränkung: Meiden und Hinweise wie bei jedem Konto
	setRestrictions([LEGACY_SHOULDER]);
	assert.deepEqual(exerciseFlags(dips).avoid, [{ tag: 'dips', area: 'schulter' }]);
	assert.deepEqual(exerciseFlags(ex('lz')).ask, [{ tag: 'overhead', area: 'schulter' }]);
	assert.equal(hasSavedArea('schulter'), true);
});

test('Ausrüstung: validCoach nur bekannte Keys, eindeutig, [] bleibt; Formular-Rundlauf; zuhause nur Heimgeräte; Kurzfassung einzeilig', () => {
	assert.deepEqual(validCoach({ v: 1, equipment: 'zuhause', gear: ['band', 'band', 'raumschiff', 3, 'kurzhantel'] }).gear, ['band', 'kurzhantel']);
	assert.deepEqual(validCoach({ v: 1, equipment: 'zuhause', gear: [] }).gear, []);
	assert.equal('gear' in validCoach({ v: 1, equipment: 'zuhause' }), false);
	assert.deepEqual(validCoach({ v: 1, gear: 'band' }).gear, []);
	assert.equal(validCoach({ v: 1, gear: ['band'], zukunft: 1 }).zukunft, 1, 'unbekannte Schlüssel bleiben');
	const c = validCoach({ v: 1, equipment: 'zuhause', gear: ['kurzhantel', 'band'], prefs: { supersets: true } });
	const form = toCoachForm(c);
	assert.deepEqual(form.gear, ['kurzhantel', 'band']);
	assert.deepEqual(fromCoachForm(form, c), c);
	assert.equal(toCoachForm({}).gear, null);
	assert.equal('gear' in fromCoachForm(toCoachForm({})), false, 'nicht beantwortet = kein Schlüssel');
	assert.deepEqual(fromCoachForm({ ...toCoachForm({}), equipment: 'zuhause', gear: [] }).gear, []);
	assert.equal(coachSummary({ v: 1, equipment: 'zuhause' }), 'Zuhause · ohne Gerät');
	assert.equal(coachSummary({ v: 1, equipment: 'zuhause', gear: ['band'] }), 'Zuhause · 1 Gerät');
	assert.equal(coachSummary({ v: 1, equipment: 'zuhause', gear: ['kurzhantel', 'kettlebell', 'band', 'stange', 'bank'] }), 'Zuhause · 5 Geräte', 'einzeilig: nur die Zahl');
	assert.equal(coachSummary({ v: 1, equipment: 'zuhause', gear: ['kurzhantel', 'kabel', 'maschine'] }), 'Zuhause · 1 Gerät', 'Kabelzug und Maschinen zählen zuhause nicht');
	// Zuhause speichert nur Geräte für daheim (Rest aus „Kleines Studio“), das kleine Studio alles
	assert.deepEqual(fromCoachForm({ ...toCoachForm({}), equipment: 'zuhause', gear: ['kurzhantel', 'kabel', 'band', 'maschine'] }).gear, ['kurzhantel', 'band']);
	assert.deepEqual(fromCoachForm({ ...toCoachForm({}), equipment: 'studio_klein', gear: ['kabel', 'maschine'] }).gear, ['kabel', 'maschine']);
	assert.equal(coachSummary({ v: 1, equipment: 'studio', gear: ['band'] }), 'Ausgefüllt');
});

test('exerciseFlags Katalog 3: Meiden der bisherigen Schulterregel, Hinweise nur mit übernommener Einschränkung', () => {
	for (const key of ['lh_bank', 'kh_schulter', 'eg_dips', 'ma_butterfly', 'eg_pike', 'kt_getup']) {
		assert.ok(exerciseFlags(ex(key), {}, true).avoid.length > 0, `${key}: Bestandskonto ohne Entscheidung meidet`);
		assert.deepEqual(exerciseFlags(ex(key), {}, false), { avoid: [], ask: [] }, `${key}: neues Konto ohne Einschränkung`);
	}
	const taken = { restrictions: [LEGACY_SHOULDER] };
	assert.deepEqual(exerciseFlags(ex('lh_kniebeuge'), taken, true).ask, [{ tag: 'abd_er', area: 'schulter' }]);
	assert.deepEqual(exerciseFlags(ex('eg_klimmzug'), taken, true).ask, [{ tag: 'overhead', area: 'schulter' }]);
	assert.deepEqual(exerciseFlags(ex('eg_ls_ab'), taken, true).ask, [{ tag: 'overhead', area: 'schulter' }]);
	assert.deepEqual(exerciseFlags(ex('lh_kniebeuge'), {}, true).ask, [], 'Rückfall ohne Hinweise');
});

test('E6 „Was fällt schwer?“: validCoach nur Bool, setEase sofort mit Rückgängig, Formular und Speichern berühren es nicht', async () => {
	assert.deepEqual(validCoach({ v: 1, prefs: { floor: true, impact: 'ja' } }).prefs, { floor: true });
	assert.deepEqual(validCoach({ v: 1, prefs: { floor: false, impact: 1 } }).prefs, { floor: false });
	saveCoach({ ...toCoachForm({}), experience: 'gt2y' });
	assert.deepEqual(easeState(), { floor: undefined, impact: undefined });
	setEase({ floor: true });
	assert.deepEqual(coach.get().prefs.floor, true);
	assert.equal(coach.get().experience, 'gt2y');
	const prev = easeState();
	setEase({ floor: false, impact: false });
	assert.deepEqual([coach.get().prefs.floor, coach.get().prefs.impact], [false, false]);
	setEase(prev); // Rückgängig: impact wieder nicht festgelegt
	assert.deepEqual(easeState(), { floor: true, impact: undefined });
	assert.ok(!('impact' in coach.get().prefs));
	// unverändertes Formular und „Speichern“ unten schreiben floor/impact nicht
	const form = toCoachForm(coach.get());
	assert.equal('floor' in form || 'impact' in form, false);
	assert.deepEqual(fromCoachForm(form, coach.get()).prefs.floor, true);
	assert.ok(!('impact' in fromCoachForm(form, coach.get()).prefs));
	assert.ok(!('floor' in fromCoachForm(toCoachForm({}), {}).prefs));
	saveCoach({ ...form, supersets: false });
	assert.deepEqual([coach.get().prefs.floor, coach.get().prefs.supersets, 'impact' in coach.get().prefs], [true, false, false]);
	await coach.sync();
	assert.equal(server.coach.prefs.floor, true);
});

test('E6: nur „Was fällt schwer?“ gesetzt gilt nicht als ausgefülltes Trainingsprofil', () => {
	coach.set({});
	setEase({ floor: false, impact: false }); // „Nicht nötig“ ohne Trainingsprofil
	assert.equal(coach.get().v, 1);
	assert.equal(hasCoach(), false);
	assert.equal(coachSummary(), 'Noch nicht ausgefüllt');
	setEase({ floor: true });
	assert.equal(hasCoach(), false);
	// jede weitere Angabe macht es zum Profil
	assert.equal(hasCoach({ ...coach.get(), experience: 'none' }), true);
	assert.equal(hasCoach({ ...coach.get(), prefs: { ...coach.get().prefs, supersets: true } }), true);
	assert.equal(hasCoach({ ...coach.get(), restrictions: [] }), true);
});

test('E6: Trainingsprofil löschen behält nur ein gesetztes „nicht nötig“ (A15)', () => {
	saveCoach({ ...toCoachForm({}), experience: 'gt2y' });
	setEase({ floor: true, impact: false });
	clearCoach();
	assert.deepEqual({ ...coach.get(), updated: undefined }, { v: 1, cleared: true, restrictions: [], prefs: { impact: false }, updated: undefined });
	assert.equal(hasCoach(), false);
	setEase({ floor: true });
	assert.equal(coach.get().cleared, true, 'Grabstein bleibt');
	setEase({ floor: undefined, impact: undefined });
	clearCoach();
	assert.deepEqual(Object.keys(coach.get()).sort(), ['cleared', 'restrictions', 'updated', 'v']);
});

test('coachTeasers (N15): Antwort als Kurzfassung, leer = noch offen, Vorgaben getrennt genannt', () => {
	const empty = coachTeasers(toCoachForm({}));
	for (const k of ['exp', 'time', 'goal', 'med', 'day', 'focus', 'eq', 'pref']) assert.equal(empty[k], '', k);
	assert.equal(empty.timeDefault, 'Vorgabe 2× Kraft');
	assert.equal(empty.prefDefault, 'Vorgabe Supersätze an');
	assert.equal(coachTeasers(toCoachForm({}), { kraftDefault: 3 }).timeDefault, 'Vorgabe 3× Kraft');
	const form = toCoachForm({
		experience: 'lt6m', days: { kraft: 2, ausdauer: 1 }, minutes: 60, goals: [{ key: 'gesundheit', weight: 1 }, { key: 'muskel', weight: 3 }],
		medical_clearance: 'ja', work: 'sitzend', sit_hours: 8, activity: 'etwas', focus: ['ruecken'], equipment: 'studio_klein', gear: ['kh', 'band', 'bank'],
		missing: ['bp', 'lz'], prefs: { split: 'ober_unter', supersets: false, likes: ['kr'], dislikes: [] }
	});
	const t = coachTeasers(form);
	assert.equal(t.exp, 'Weniger als 6 Monate');
	assert.equal(t.time, '2× Kraft · 1× Ausdauer · 60\u00a0min');
	assert.equal(t.goal, 'Muskelaufbau · Gesundheit', 'nach Gewicht');
	assert.equal(t.med, 'Gesundheitliche Gründe genannt', 'bei „Ja“ trägt die Markierung „Ärztlich klären“, der Teaser wiederholt sie nicht');
	assert.equal(coachTeasers({ medical_clearance: 'nein' }).med, 'Nichts ärztlich zu klären');
	assert.equal(coachTeasers({ medical_clearance: 'geklaert' }).med, 'Ärztlich geklärt');
	assert.equal(t.day, 'Sitzend · 8\u00a0h Sitzen · Bewegung: etwas');
	assert.match(t.focus, /^Rücken/);
	assert.equal(t.eq, 'Kleines Studio · 3 Geräte · 2 Übungen ausgeschlossen');
	assert.equal(coachTeasers({ equipment: 'zuhause', gear: [] }).eq, 'Zuhause · ohne Gerät');
	assert.equal(coachTeasers({ equipment: 'studio_klein', gear: null }).eq, 'Kleines Studio', 'ohne Antwort zur Ausrüstung keine Zahl');
	assert.equal(t.pref, 'Ober-/Unterkörper · Supersätze aus · 1 Lieblingsübung', 'ohne Umbruch-Zeichen');
	assert.ok(!/\u200b/.test(JSON.stringify(t)));
	// Keine Körperwerte, kein BMI im Teaser
	assert.ok(!/BMI|kg/.test(JSON.stringify(t)));
});

test('changedQuestions: markiert nur die Fragen, deren Antwort sich gegenüber dem gespeicherten Stand geändert hat', () => {
	const base = toCoachForm({ experience: 'lt6m', days: { kraft: 2 }, goals: [{ key: 'gesundheit', weight: 2 }] });
	assert.deepEqual(changedQuestions(structuredClone(base), base), []);
	const form = structuredClone(base);
	form.kraft = 3;
	form.goals.kraft = 2;
	form.likes = ['kr'];
	assert.deepEqual(changedQuestions(form, base), ['time', 'goal', 'pref']);
	form.kraft = 2; // zurückgesetzt: nicht mehr geändert
	assert.deepEqual(changedQuestions(form, base), ['goal', 'pref']);
});

test('asksShoulder: Schulter-Abfrage nur mit Schulter-Einschränkung (auch Rückfall des offenen Vorschlags)', () => {
	assert.equal(asksShoulder({ v: 1, restrictions: [] }, false), false);
	assert.equal(asksShoulder({ v: 1, restrictions: [{ area: 'knie', avoid: [], ask: [] }] }, false), false);
	assert.equal(asksShoulder({ v: 1, restrictions: [{ area: 'schulter', avoid: [], ask: [] }] }, false), true);
	assert.equal(asksShoulder({}, true), true); // Bestandskonto ohne Entscheidung: Rückfall Schulter
	assert.equal(asksShoulder({}, false), false);
});
