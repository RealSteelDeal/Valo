// W1 (13. 12. 2026): Web-Plattform ausschöpfen – Ansage, Haptik in iOS-Safari, Wake Lock, App-Badge, dauerhafter Speicher.
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { speechEnabled, setSpeech, say, restSpeech, timerSpeech, unlockAudio, setSound, localVoice } from '../../src/lib/sound.js';
import { switchTick, haptic } from '../../src/lib/haptic.js';
import { keepAwake } from '../../src/lib/wakeLock.js';
import { pendingCount, showBadge } from '../../src/lib/badge.js';
import { persistStorage, resetPersistAsked } from '../../src/lib/persistStorage.js';
import { DEVICE_KEYS } from '../../src/lib/account.js';
import { entryFor } from '../../src/lib/storageInfo.js';

const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), 'utf8');

beforeEach(() => {
	localStorage.clear();
	delete globalThis.__tlSpeech;
	delete globalThis.__tlBadge;
	delete globalThis.speechSynthesis;
	delete globalThis.SpeechSynthesisUtterance;
});

test('Ansage: Vorgabe aus, Gerätedaten, Hook nur mit Schalter', () => {
	assert.equal(speechEnabled(), false);
	const said = [];
	globalThis.__tlSpeech = (t) => said.push(t);
	say('Weiter mit Rudern.');
	setSpeech(true);
	assert.equal(localStorage.getItem('tl-speech'), 'true');
	say('Weiter mit Rudern.');
	say('');
	assert.deepEqual(said, ['Weiter mit Rudern.']);
	assert.ok(DEVICE_KEYS.has('tl-speech'), 'bleibt beim Abmelden');
	assert.equal(entryFor('tl-speech')?.scope, 'geraet');
});

test('Ansage: Texte wie die Mitteilung', () => {
	assert.equal(restSpeech({ body: 'Weiter mit Bankdrücken.' }), 'Weiter mit Bankdrücken.');
	assert.equal(restSpeech({ next: 'Kniebeuge' }), 'Weiter mit Kniebeuge.');
	assert.equal(restSpeech(null), 'Zeit für den nächsten Satz.');
	assert.equal(timerSpeech('Plank'), 'Plank: Zeit ist um.');
	assert.equal(timerSpeech(''), 'Zeit ist um.');
});

test('Ansage: deutsche Stimme, ersetzt eine laufende; Berührung gibt iOS einmal frei', () => {
	const calls = [];
	globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
	globalThis.speechSynthesis = {
		getVoices: () => [{ lang: 'en-US' }, { lang: 'de-DE', name: 'Anna' }],
		speak: (u) => calls.push(['speak', u.text, u.lang, u.voice?.name, u.volume]),
		cancel: () => calls.push(['cancel'])
	};
	setSound(false);
	unlockAudio(); // Schalter aus: nichts
	setSpeech(true);
	unlockAudio();
	unlockAudio(); // nur einmal
	say('Weiter mit Rudern.');
	assert.deepEqual(calls, [['speak', ' ', undefined, undefined, 0], ['cancel'], ['speak', 'Weiter mit Rudern.', 'de-AT', 'Anna', undefined]]);
});

test('Ansage: nur Gerätestimmen, nie Online-Stimmen (Zusage: nichts lesbar an andere Dienste)', () => {
	const google = { lang: 'de-DE', name: 'Google Deutsch', localService: false };
	const anna = { lang: 'de-DE', name: 'Anna', localService: true };
	const at = { lang: 'de-AT', name: 'Helena', localService: true };
	assert.equal(localVoice([google, anna]), anna);
	assert.equal(localVoice([anna, at]), at);
	assert.equal(localVoice([google]), null);
	assert.equal(localVoice([]), null);
	assert.equal(localVoice([{ lang: 'en-US', localService: true, default: true, name: 'X' }]).name, 'X');
	const spoken = [];
	globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
	globalThis.speechSynthesis = { getVoices: () => [google], speak: (u) => spoken.push(u.text), cancel: () => {} };
	setSpeech(true);
	say('Weiter mit Rudern.');
	assert.deepEqual(spoken, [], 'ohne Gerätestimme still');
});

function fakeDoc() {
	const body = { kids: [], append(el) { this.kids.push(el); el.parent = this; } };
	const make = (tag) => ({
		tag, attrs: {}, style: {}, dataset: {}, kids: [], parent: null, isConnected: true,
		setAttribute(k, v) { this.attrs[k] = v; },
		append(el) { this.kids.push(el); },
		click() { const i = this.kids[0]; if (i) { i.checked = !i.checked; doc.clicks++; doc.activeElement = i; } },
		remove() { body.kids = body.kids.filter((k) => k !== this); }
	});
	const prev = { isConnected: true, focus() { doc.activeElement = prev; doc.refocus++; } };
	const doc = { body, clicks: 0, refocus: 0, activeElement: prev, createElement: make };
	return doc;
}

test('Haptik iOS-Safari: unsichtbarer Schalter wird umgeschaltet und wieder entfernt, Fokus bleibt', () => {
	const doc = fakeDoc();
	const before = doc.activeElement;
	assert.equal(switchTick(doc), true);
	assert.equal(doc.clicks, 1);
	assert.equal(doc.body.kids.length, 0, 'entfernt');
	assert.equal(doc.activeElement, before);
	assert.equal(doc.refocus, 1);
	assert.equal(switchTick({}), false, 'ohne body still');
	const h = src('lib/haptic.js');
	assert.match(h, /setAttribute\('switch', ''\)/);
	assert.match(h, /typeof globalThis\.navigator\?\.vibrate === 'function'[\s\S]*switchTick\(\)/, 'nur ohne Vibration');
});

test('Haptik: Test-Hook bleibt Vorrang', async () => {
	const got = [];
	globalThis.__tlHaptic = (k) => got.push(k);
	await haptic('success');
	delete globalThis.__tlHaptic;
	assert.deepEqual(got, ['success']);
});

test('Wake Lock: neu anfordern, wenn die Seite zurück in den Vordergrund kommt', async () => {
	const handlers = {};
	const doc = { visibilityState: 'visible', addEventListener: (k, f) => (handlers[k] = f), removeEventListener: (k) => delete handlers[k] };
	let requests = 0;
	const locks = [];
	const nav = { wakeLock: { request: () => { requests++; const l = { released: false, release: async () => { l.released = true; } }; locks.push(l); return Promise.resolve(l); } } };
	const stop = keepAwake(nav, doc);
	await Promise.resolve();
	assert.equal(requests, 1);
	locks[0].released = true; // Browser gibt beim Sperren frei
	doc.visibilityState = 'hidden';
	handlers.visibilitychange();
	assert.equal(requests, 1, 'im Hintergrund nicht');
	doc.visibilityState = 'visible';
	handlers.visibilitychange();
	await Promise.resolve();
	assert.equal(requests, 2);
	handlers.visibilitychange(); // Sperre hält noch: kein zweites Mal
	assert.equal(requests, 2);
	stop();
	await Promise.resolve();
	assert.equal(locks[1].released, true);
	assert.equal(handlers.visibilitychange, undefined);
	assert.equal(typeof keepAwake({}, doc), 'function', 'ohne API still');
	assert.match(src('routes/einheit/+page.svelte'), /keepAwake\(\)/);
});

test('Badge: Zahl aus allen drei Warteschlangen, 0 löscht', () => {
	assert.equal(pendingCount({ units: [1, 2], activities: [1], photos: [1, 2, 3] }), 6);
	assert.equal(pendingCount({}), 0);
	assert.equal(pendingCount({ units: null }), 0);
	const calls = [];
	const nav = { setAppBadge: async (n) => calls.push(['set', n]), clearAppBadge: async () => calls.push(['clear']) };
	showBadge(3, nav);
	showBadge(0, nav);
	showBadge(2, {}); // ohne API still
	assert.deepEqual(calls, [['set', 3], ['clear']]);
	const layout = src('routes/+layout.svelte');
	assert.match(layout, /installBadge\(/);
	assert.match(layout, /syncBadge\(authed\)/, 'Abmelden löscht die Zahl');
});

test('Speicher dauerhaft: einmal fragen, schon dauerhaft zählt', async () => {
	resetPersistAsked();
	let asks = 0;
	assert.equal(await persistStorage({ persisted: async () => true, persist: async () => { asks++; return true; } }), true);
	assert.equal(asks, 0);
	const st = { persisted: async () => false, persist: async () => { asks++; return false; } };
	assert.equal(await persistStorage(st), false);
	assert.equal(await persistStorage(st), false);
	assert.equal(asks, 1);
	assert.equal(await persistStorage(undefined), false);
	assert.match(src('routes/+layout.svelte'), /persistStorage\(\)/);
});
