import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import { DEVICE_KEYS, clearAccountData } from '../../src/lib/account.js';
import {
	POLICY_VERSION, CONSENT_KEY, CONSENT_TEXTS, CURRENT_TEXT, CONSENT_SOURCES, normalizeConsent, readConsent, consentStatus, hasA, hasB, loadConsent, setConsent,
	requiresA, uploadsHeld, bDenied, bAllowed, B_DERIVED_KEYS, isDerivedB, hasBData, stripB, withoutDerivedB, consentGate, changesSince, coachForUpload, onConsent
} from '../../src/lib/consent.js';
import { coach, LEGACY_SHOULDER, restrictionsOf } from '../../src/lib/coach.js';
import { tipsState } from '../../src/lib/tips.js';
import { revokeHealth, undoRevoke, HealthLockedError } from '../../src/lib/healthConsent.js';
import { onboarding, markPrivacyAsked, validOnboarding } from '../../src/lib/onboarding.js';
import { userField } from '../../src/lib/userField.js';
import { flush, readOutbox } from '../../src/lib/outbox.js';
import { POLICY_CHANGES } from '../../src/lib/privacy.js';
import { CHECKS } from '../../src/lib/plancheck.js';

const goSrc = (f) => readFileSync(new URL(`../../../backend/account/${f}`, import.meta.url), 'utf8');
const entry = (o = {}) => ({ given: true, text: 'a1', policy: POLICY_VERSION, source: 'register', at: '2026-12-05T10:00:00Z', ...o });

let calls;
const login = (id) => pb.authStore.save('token', { id, collectionId: '_pb_users_auth_', collectionName: 'users' });
beforeEach(() => {
	localStorage.clear();
	login('u1');
	calls = [];
	pb.send = async (path, opts) => {
		calls.push({ path, ...opts });
		if (opts.method === 'POST') return { policy: POLICY_VERSION, a: null, b: { given: opts.body.given, text: opts.body.text, policy: opts.body.policy, source: opts.body.source, at: '2026-12-05T10:00:00Z' } };
		return { policy: POLICY_VERSION, a: entry(), b: null };
	};
});

test('Fassung, Kennungen und Herkunft wie im Go-Paket', () => {
	assert.equal(Number(/const PolicyVersion = (\d+)/.exec(goSrc('account.go'))[1]), POLICY_VERSION);
	// P4-6 erhöht die Fassung einmal (Fotos, Aktivitäten, eigene Messwerte; koerper-p4.md 4, Entscheidung 24).
	// F-E4 erhöht sie auf 3 (Verschlüsselung), Erfolge EF-1 auf 4 (Pausen der Serie in der Kategorie Trainings, erfolge.md 7),
	// EF-2 auf 5 (gezeigte Meilensteine; Fassung 4 war schon ausgeliefert), EF-3 auf 6 (Schalter „Erfolge zeigen“;
	// Fassung 5 war schon ausgeliefert), EF-4 auf 7 („Dein Jahr“ zuletzt geöffnet; Fassung 6 war schon ausgeliefert),
	// der eine Topf Kraft/Ausdauer auf 8 („sonstige Aktivitäten“, Ausdauer im Wochenrückblick; 7. 12. 2026), die
	// Registrierung mit Einladung auf 9 (Freunde F8: Name, wer eingeladen hat, Reset durch die einladende Person), die
	// Monatsaufgabe auf 10 (Erfolge EF-5: gewählte Aufgabe am Konto), Melden auf 11 (Meldungen als eigene Kategorie), die Sicherung außerhalb des Servers auf 12 (Cloudflare als Empfänger), Passkeys auf 13 (Schlüssel, Name, letzte Benutzung am Konto), die laufende Einheit auf 14, verständlichere Texte auf 15 (Prüfung 14. 12. 2026), Bedienung B4 auf 16, Ø Puls bei sonstigen Aktivitäten auf 17 (C2, L-E40), Server-Mitteilungen der iPhone-App über Apple auf 22, Kraftziele auf 23, Ø Puls aus Health und Kalender beim Planen auf 24.
	assert.equal(POLICY_VERSION, 24);
	// Der E2E-Mock meldet dieselbe Fassung wie /api/about.
	const mock = readFileSync(new URL('../helpers/mock-api.js', import.meta.url), 'utf8');
	assert.match(mock, new RegExp(`server_location: '', policy: ${POLICY_VERSION},`));
	const go = goSrc('consent.go');
	const pairs = [.../"([a-z][a-z0-9]*)": "([ab])"/g[Symbol.matchAll](/consentTexts = map\[string\]string\{([^}]*)\}/.exec(go)[1])].map((m) => [m[1], m[2]]);
	assert.deepEqual(Object.fromEntries(pairs), Object.fromEntries(Object.entries(CONSENT_TEXTS).map(([k, v]) => [k, v.kind])));
	const sources = [.../"([a-z]+)": true/g[Symbol.matchAll](/clientSources = map\[string\]bool\{([^}]*)\}/.exec(go)[1])].map((m) => m[1]);
	assert.deepEqual(sources.sort(), [...CONSENT_SOURCES].sort());
	for (const [kind, id] of Object.entries(CURRENT_TEXT)) assert.equal(CONSENT_TEXTS[id].kind, kind);
});

test('Wortlaut: A nennt Gesundheitsdaten, B Einschränkungen und ärztliche Klärung', () => {
	assert.match(CONSENT_TEXTS.a1.text, /Gesundheitsdaten/);
	assert.match(CONSENT_TEXTS.a1.text, /Pulswerte/);
	assert.match(CONSENT_TEXTS.b1.text, /Einschränkungen/);
	assert.match(CONSENT_TEXTS.b1.text, /ärztlichen Klärung/);
});

test('normalizeConsent: nur gültige Einträge, falsche Art oder Kennung = keiner', () => {
	assert.equal(normalizeConsent(null), null);
	assert.equal(normalizeConsent('x'), null);
	assert.deepEqual(normalizeConsent({}), { policy: POLICY_VERSION, a: null, b: null });
	const st = normalizeConsent({ policy: POLICY_VERSION, a: entry(), b: entry({ text: 'b1', given: false, source: 'settings' }) });
	assert.equal(st.a.given, true);
	assert.equal(st.b.given, false);
	for (const bad of [entry({ text: 'b1' }), entry({ given: 'ja' }), entry({ policy: 0 }), entry({ policy: 1.5 }), entry({ source: 'dashboard' }), entry({ at: 'gestern' }), 'a1']) {
		assert.equal(normalizeConsent({ a: bad }).a, null, JSON.stringify(bad));
	}
});

test('consentStatus: unbekannt, ohne A, ältere Fassung, gültig', () => {
	assert.equal(consentStatus(null), 'unknown');
	assert.equal(consentStatus({ policy: POLICY_VERSION, a: null, b: null }), 'none');
	assert.equal(consentStatus({ policy: POLICY_VERSION, a: entry({ given: false }), b: null }), 'none');
	assert.equal(consentStatus({ policy: POLICY_VERSION, a: entry(), b: null }), 'ok');
	assert.equal(consentStatus({ policy: POLICY_VERSION, a: { ...entry(), policy: POLICY_VERSION - 1 }, b: null }), 'outdated');
	assert.equal(hasA({ a: entry() }), true);
	assert.equal(hasB({ b: entry({ text: 'b1', given: false }) }), false);
	assert.equal(hasB(null), false);
});

test('loadConsent holt den Stand und spiegelt ihn in tl-consent', async () => {
	assert.equal(readConsent(), null);
	const st = await loadConsent();
	assert.deepEqual(calls.map((c) => [c.path, c.method]), [['/api/account/consent', 'GET']]);
	assert.equal(st.a.text, 'a1');
	assert.deepEqual(readConsent(), st);
	localStorage.setItem(CONSENT_KEY, '{kaputt');
	assert.equal(readConsent(), null);
});

test('setConsent schickt Kennung und Fassung, A nie widerrufen, nur bekannte Herkunft', async () => {
	const st = await setConsent('b', true, 'onboarding');
	assert.deepEqual(calls[0].body, { kind: 'b', given: true, text: 'b1', policy: POLICY_VERSION, source: 'onboarding' });
	assert.equal(calls[0].method, 'POST');
	assert.equal(st.b.given, true);
	assert.deepEqual(readConsent(), st);
	await setConsent('b', false, 'settings');
	assert.equal(calls[1].body.given, false);
	await assert.rejects(setConsent('a', false, 'settings'));
	await assert.rejects(setConsent('c', true, 'settings'));
	await assert.rejects(setConsent('b', true, 'register'));
	assert.equal(calls.length, 2);
});

test('Spiegel gehört einem Konto: Antwort nach Kontowechsel wird nicht gespiegelt, fremder Spiegel = unbekannt', async () => {
	await loadConsent();
	assert.equal(JSON.parse(localStorage.getItem(CONSENT_KEY)).user, 'u1');
	assert.equal(consentStatus(readConsent()), 'ok');
	login('u2');
	assert.equal(readConsent(), null, 'Spiegel von u1 gilt nicht für u2');
	pb.authStore.clear();
	assert.equal(readConsent(), null, 'abgemeldet');

	// Antwort für u1 kommt erst an, nachdem u2 angemeldet ist (claimDevice hat die Kontodaten schon gelöscht).
	localStorage.clear();
	login('u1');
	let release;
	pb.send = (path, opts) => new Promise((res) => { calls.push({ path, ...opts }); release = () => res({ policy: POLICY_VERSION, a: entry(), b: null }); });
	const pending = loadConsent();
	login('u2');
	localStorage.clear();
	release();
	const st = await pending;
	assert.equal(st.a.given, true, 'der Aufrufer bekommt die Antwort');
	assert.equal(localStorage.getItem(CONSENT_KEY), null, 'aber nichts im Spiegel');
	assert.equal(consentStatus(readConsent()), 'unknown');

	login('u1');
	const posting = setConsent('b', true, 'settings');
	login('u2');
	release();
	await posting;
	assert.equal(localStorage.getItem(CONSENT_KEY), null);
});

test('Spiegel ohne Konto-ID (älterer Stand) gilt als unbekannt', () => {
	localStorage.setItem(CONSENT_KEY, JSON.stringify({ policy: POLICY_VERSION, a: entry(), b: null }));
	assert.equal(readConsent(), null);
});

test('tl-consent ist Kontodaten: geht beim Kontowechsel mit', () => {
	assert.equal(DEVICE_KEYS.has(CONSENT_KEY), false);
	localStorage.setItem(CONSENT_KEY, JSON.stringify({ policy: POLICY_VERSION, a: entry(), b: null }));
	clearAccountData();
	assert.equal(localStorage.getItem(CONSENT_KEY), null);
});


// ---------- Freunde F6 (Konzept freunde.md 3.6, D8–D10, D30) ----------

const LEGACY = '2026-11-01 08:00:00.000Z';
const NEW = '2026-12-05 08:00:00.000Z';
const rec = (created, id = 'u1') => ({ id, collectionId: '_pb_users_auth_', collectionName: 'users', ...(created ? { created } : {}) });
const st = (a, b) => ({ policy: POLICY_VERSION, a: a === undefined ? null : a, b: b === undefined ? null : b });
const A = entry();
const B = (given = true) => entry({ text: 'b1', given });

test('requiresA und uploadsHeld: nur Konten ab dem Stichtag ohne A halten an; unbekannter Stand hält an', () => {
	assert.equal(requiresA(rec(LEGACY)), false);
	assert.equal(requiresA(rec(undefined)), false, 'fehlendes created = Bestandskonto');
	assert.equal(requiresA(rec(NEW)), true);
	assert.equal(requiresA(null), false);
	assert.equal(uploadsHeld(rec(LEGACY), null), false, 'Bestandskonto nie (D10)');
	assert.equal(uploadsHeld(rec(NEW), null), true, 'Stand unbekannt');
	assert.equal(uploadsHeld(rec(NEW), st()), true);
	assert.equal(uploadsHeld(rec(NEW), st(A)), false);
	assert.equal(uploadsHeld(rec(NEW), st(entry({ policy: 1 }))), false, 'ältere Fassung: kein Block (D9)');
});

test('bDenied/bAllowed: Widerruf, neues Konto ohne B, Bestandskonto ohne Eintrag frei', () => {
	assert.equal(bDenied(null, false), false, 'unbekannt: nicht entscheiden');
	assert.equal(bDenied(st(A), true), false, 'Bestandskonto „Nicht jetzt“');
	assert.equal(bDenied(st(A), false), true, 'neues Konto ohne B');
	assert.equal(bDenied(st(A, B(false)), true), true, 'widerrufen');
	assert.equal(bDenied(st(A, B()), false), false);
	assert.equal(bAllowed(null, true), true);
	assert.equal(bAllowed(null, false), false);
	assert.equal(bAllowed(st(A, B()), false), true);
	assert.equal(bAllowed(st(A, B(false)), true), false);
});

test('consentGate: Pflicht ohne A, Bestandskonto einmal, neue Fassung einmal je Fassung', () => {
	assert.equal(consentGate({ record: rec(NEW), st: null }), null, 'ohne Stand keine Entscheidung');
	assert.equal(consentGate({ record: rec(NEW), st: st() }), 'required');
	assert.equal(consentGate({ record: rec(NEW), st: st(), asked: POLICY_VERSION }), 'required', 'Pflicht kennt kein „Nicht jetzt“');
	assert.equal(consentGate({ record: rec(LEGACY), st: st() }), 'offer');
	assert.equal(consentGate({ record: rec(LEGACY), st: st(), asked: 1 }), null, 'einmal (D10)');
	assert.equal(consentGate({ record: rec(LEGACY), st: st(A) }), null);
	const old = st(entry({ policy: POLICY_VERSION - 1 }));
	for (const r of [rec(LEGACY), rec(NEW)]) {
		assert.equal(consentGate({ record: r, st: old }), 'policy');
		assert.equal(consentGate({ record: r, st: old, asked: POLICY_VERSION - 1 }), 'policy');
		assert.equal(consentGate({ record: r, st: old, asked: POLICY_VERSION }), null, 'je Fassung einmal');
	}
	assert.equal(consentGate({ record: null, st: st() }), null);
});

test('changesSince: Fassungen nach der erteilten bis zur aktuellen', () => {
	const list = changesSince(POLICY_VERSION - 2, POLICY_CHANGES);
	assert.deepEqual(list.map((x) => x.policy), [POLICY_VERSION - 1, POLICY_VERSION]);
	assert.ok(list.every((x) => x.items.length > 0));
	assert.deepEqual(changesSince(POLICY_VERSION, POLICY_CHANGES), []);
});

test('B_DERIVED_KEYS: Tipp „ärztlich klären“ und ausgeblendete Klären-Hinweise; avoid_tag ist nicht ausblendbar', () => {
	assert.deepEqual(B_DERIVED_KEYS, ['clearance', 'plan:ask_tag', 'upd:S1']);
	for (const k of ['clearance', 'clearance:x', 'plan:ask_tag', 'plan:ask_tag:dips', 'upd:S1:r1:kraft-bp-0']) assert.equal(isDerivedB(k), true, k);
	for (const k of ['clearance_x', 'plan:avoid_tag', 'plan:major_twice', 'stagnation:bp', 'upd:S10:r1:x', 'upd:S18v:r1', 'upd:S2:r1:x']) assert.equal(isDerivedB(k), false, k);
	assert.equal(CHECKS.find((c) => c.id === 'avoid_tag')?.hideable, undefined, 'avoid_tag hat keinen Eintrag');
	const tips = { v: 1, on: true, seen: { clearance: { state: 'ok' }, 'plan:ask_tag:dips': { state: 'never' }, 'plan:order': { state: 'never' }, 'upd:S1:r1:kraft-dips-0': { state: 'never' }, 'upd:S10:r1:x': { state: 'ok' } } };
	const { tips: out, removed } = withoutDerivedB(tips);
	assert.deepEqual(Object.keys(out.seen).sort(), ['plan:order', 'upd:S10:r1:x']);
	assert.deepEqual(Object.keys(removed).sort(), ['clearance', 'plan:ask_tag:dips', 'upd:S1:r1:kraft-dips-0'], 'A37: abgelehnte S1-Zeile ist eine Spur von B');
	assert.equal(out.on, true);
});

test('stripB: restrictions [] (entschieden), Klärung und offener Vorschlag weg; ohne Angaben unverändert', () => {
	const c = { v: 1, experience: 'lt6m', restrictions: [LEGACY_SHOULDER], medical_clearance: 'ja', legacy_open: true };
	assert.equal(hasBData(c), true);
	assert.deepEqual(stripB(c), { v: 1, experience: 'lt6m', restrictions: [] });
	const plain = { v: 1, experience: 'lt6m' };
	assert.equal(stripB(plain), plain, 'nichts gesetzt: derselbe Wert');
	assert.equal(hasBData({ restrictions: [] }), false);
	assert.deepEqual(stripB(plain, { force: true }), { v: 1, experience: 'lt6m', restrictions: [] }, 'Widerruf entscheidet immer');
	// Bestandskonto: „entschieden, keine“ hebt den Rückfall auf; ein fehlender Schlüssel brächte ihn zurück
	assert.deepEqual(restrictionsOf(stripB(c), true), []);
	assert.equal(restrictionsOf({ v: 1 }, true).length, 1);
});

test('coachForUpload: veralteter Spiegel „B erteilt“, Server sagt widerrufen → ohne Einschränkungen hoch', async () => {
	login('u1');
	localStorage.setItem(CONSENT_KEY, JSON.stringify({ user: 'u1', ...st(A, B()) }));
	const c = { v: 1, experience: 'gt2y', restrictions: [LEGACY_SHOULDER], medical_clearance: 'geklaert' };
	pb.send = async () => st(A, B(false));
	assert.deepEqual(await coachForUpload(c, { record: rec(LEGACY) }), { v: 1, experience: 'gt2y', restrictions: [] });
	assert.equal(hasB(readConsent()), false, 'Spiegel ist danach aktuell');
});

test('coachForUpload: Bestandskonto mit „Nicht jetzt“ behält Einschränkungen, Entscheidung und offenen Vorschlag', async () => {
	const c = { v: 1, restrictions: [{ ...LEGACY_SHOULDER, area: 'knie' }], legacy_open: true };
	pb.send = async () => st();
	assert.equal(await coachForUpload(c, { record: rec(LEGACY) }), c);
	pb.send = async () => st(A);
	assert.equal(await coachForUpload(c, { record: rec(LEGACY) }), c);
});

test('coachForUpload: Stand unbekannt → kein Upload; ohne B-Angaben keine Anfrage; neues Konto ohne B strippt', async () => {
	const c = { v: 1, medical_clearance: 'ja' };
	pb.send = async () => { throw Object.assign(new Error('offline'), { status: 0 }); };
	assert.equal(await coachForUpload(c, { record: rec(NEW) }), null);
	calls = [];
	pb.send = async (path) => { calls.push(path); return st(); };
	const plain = { v: 1, minutes: 45 };
	assert.equal(await coachForUpload(plain, { record: rec(NEW) }), plain);
	assert.deepEqual(calls, []);
	assert.deepEqual(await coachForUpload(c, { record: rec(NEW) }), { v: 1, restrictions: [] });
	assert.deepEqual(await coachForUpload(c, { record: rec(NEW) }), { v: 1, restrictions: [] });
	pb.send = async () => st(A, B());
	assert.equal(await coachForUpload(c, { record: rec(NEW) }), c);
});

function fakeUsers(server) {
	const updates = [];
	pb.collection = () => ({
		getOne: async (_id, { fields } = {}) => Object.fromEntries((fields || '').split(',').map((f) => [f, server[f] ?? null])),
		update: async (_id, d) => { updates.push(structuredClone(d)); Object.assign(server, structuredClone(d)); return server; }
	});
	return updates;
}

test('Trainingsprofil hochladen: Strip mit frischem Stand, Stand unbekannt bleibt wartend', async () => {
	pb.authStore.save('token', rec(LEGACY));
	Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.record, configurable: true });
	const server = { coach: null };
	const updates = fakeUsers(server);
	localStorage.setItem(CONSENT_KEY, JSON.stringify({ user: 'u1', ...st(A, B()) }));
	pb.send = async () => { throw Object.assign(new Error('offline'), { status: 0 }); };
	coach.set({ v: 1, restrictions: [LEGACY_SHOULDER] });
	await coach.sync();
	assert.deepEqual(updates, [], 'Stand unbekannt: coach bleibt wartend');
	assert.equal(coach.pending(), true);
	pb.send = async () => st(A, B(false));
	await coach.sync();
	assert.deepEqual(server.coach.restrictions, []);
	assert.deepEqual(coach.get().restrictions, [], 'lokal ebenso');
	assert.equal(coach.pending(), false);
});

test('Ohne A (Konto ab dem Stichtag): Kontofelder und Outbox halten an, mit A geht es weiter', async () => {
	pb.authStore.save('token', rec(NEW));
	Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.record, configurable: true });
	const server = {};
	const updates = fakeUsers(server);
	const notes = userField('x_consent_test', {}, (v) => v ?? {});
	notes.set({ a: 1 });
	await notes.sync();
	assert.deepEqual(updates, []);
	assert.equal(notes.pending(), true);
	localStorage.setItem('tl-outbox', JSON.stringify([{ clientId: 'c1', session: { started: NEW, kind: 'kraft' }, sets: [], cardio: [] }]));
	await flush();
	assert.equal(readOutbox().length, 1, 'Einheit wartet auf dem Gerät');
	localStorage.setItem(CONSENT_KEY, JSON.stringify({ user: 'u1', ...st(A) }));
	await notes.sync();
	assert.deepEqual(updates, [{ x_consent_test: { a: 1 } }]);
});

test('Widerruf B: Protokoll, Trainingsprofil ohne B-Angaben (entschieden), Tipp-Spuren weg; Rückgängig stellt her', async () => {
	pb.authStore.save('token', rec(LEGACY));
	const server = {};
	fakeUsers(server);
	const posted = [];
	let b = B();
	pb.send = async (path, opts) => {
		if (opts.method === 'POST') { posted.push(`${opts.body.kind}:${opts.body.given}:${opts.body.source}`); b = B(opts.body.given); }
		return st(A, b);
	};
	coach.set({ v: 1, experience: 'gt2y', restrictions: [LEGACY_SHOULDER], medical_clearance: 'ja', legacy_open: true });
	tipsState.set({ v: 1, seen: { clearance: { state: 'shown', first: '2026-12-01T00:00:00Z' }, 'plan:ask_tag:x': { state: 'never' }, 'plan:order': { state: 'never' } } });
	const prev = await revokeHealth();
	assert.deepEqual(posted, ['b:false:settings']);
	assert.deepEqual(coach.get(), { v: 1, experience: 'gt2y', restrictions: [] });
	assert.deepEqual(Object.keys(tipsState.get().seen), ['plan:order']);
	await undoRevoke(prev);
	assert.deepEqual(posted, ['b:false:settings', 'b:true:settings']);
	assert.deepEqual(coach.get().restrictions, [LEGACY_SHOULDER]);
	assert.equal(coach.get().medical_clearance, 'ja');
	assert.equal(coach.get().legacy_open, true);
	assert.deepEqual(Object.keys(tipsState.get().seen).sort(), ['clearance', 'plan:ask_tag:x', 'plan:order']);
	// ohne Netz: nichts geändert
	pb.send = async () => { throw Object.assign(new Error('offline'), { status: 0 }); };
	await assert.rejects(revokeHealth());
	assert.equal(coach.get().restrictions.length, 1);
});

test('Widerruf B auf gesperrtem Gerät: nichts geändert, Hinweis „entsperren“', async () => {
	pb.authStore.save('token', { ...rec(LEGACY), e2e_on: true });
	localStorage.removeItem('tl-coach');
	assert.equal(coach.locked(), true);
	const posted = [];
	pb.send = async (path, opts) => { posted.push(opts.method); return st(A, B()); };
	await assert.rejects(revokeHealth(), (e) => e instanceof HealthLockedError);
	assert.deepEqual(posted, []);
});

test('onConsent meldet geladene und gesetzte Stände; Onboarding merkt die gefragte Fassung', async () => {
	const seen = [];
	const off = onConsent((x) => seen.push(hasA(x)));
	await loadConsent();
	off();
	await loadConsent();
	assert.deepEqual(seen, [true]);
	assert.deepEqual(validOnboarding({ v: 1, privacy: 0 }), { v: 1 }, 'ungültige Fassung fällt weg');
	assert.deepEqual(validOnboarding({ v: 1, privacy: 3, state: 'done' }), { v: 1, privacy: 3, state: 'done' });
	pb.collection = () => ({ getOne: async () => ({}), update: async () => ({}) });
	markPrivacyAsked();
	assert.equal(onboarding.get().privacy, POLICY_VERSION);
	assert.equal(onboarding.get().state, undefined, 'kein Ablauf-Stand');
});

// Code-Review 23. 12. 2026, GEGEN-03
test('normalizeConsent: Kennung einer neueren Fassung zählt als Einwilligung ihrer Art', () => {
	const st = normalizeConsent({ policy: POLICY_VERSION + 1, a: entry({ text: 'a9', policy: POLICY_VERSION + 1 }), b: entry({ text: 'b7', given: true, source: 'settings' }) });
	assert.equal(hasA(st), true);
	assert.equal(st.a.text, 'a9');
	assert.equal(st.b.given, true);
	for (const bad of ['b9', 'a', 'a1x', 'xa3', 'a12345', 9]) assert.equal(normalizeConsent({ a: entry({ text: bad }) }).a, null, String(bad));
});
