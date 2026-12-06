import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import { DEVICE_KEYS, clearAccountData } from '../../src/lib/account.js';
import {
	POLICY_VERSION, CONSENT_KEY, CONSENT_TEXTS, CURRENT_TEXT, CONSENT_SOURCES, normalizeConsent, readConsent, consentStatus, hasA, hasB, loadConsent, setConsent
} from '../../src/lib/consent.js';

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
	// Fassung 5 war schon ausgeliefert), EF-4 auf 7 („Dein Jahr“ zuletzt geöffnet; Fassung 6 war schon ausgeliefert).
	assert.equal(POLICY_VERSION, 7);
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
