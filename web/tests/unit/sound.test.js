import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { soundEnabled, warnEnabled, setSound, setWarn, beep, warnDue, endFresh, unlockAudio, TONES } from '../../src/lib/sound.js';

beforeEach(() => {
	localStorage.clear();
	delete globalThis.__tlSound;
});

test('Schalter: Ton an, Vorwarnung an als Vorgabe (L-E01)', () => {
	assert.equal(soundEnabled(), true);
	assert.equal(warnEnabled(), true);
	setSound(false);
	setWarn(false);
	assert.equal(soundEnabled(), false);
	assert.equal(warnEnabled(), false);
	setWarn(true);
	assert.equal(localStorage.getItem('tl-sound'), 'false');
	localStorage.setItem('tl-sound', 'kaputt');
	assert.equal(soundEnabled(), true);
});

test('beep ruft den Test-Hook nur bei passendem Schalter', () => {
	const calls = [];
	globalThis.__tlSound = (k) => calls.push(k);
	beep('end');
	setWarn(false);
	beep('warn'); // Vorwarnung aus
	setWarn(true);
	beep('warn');
	setSound(false);
	beep('end');
	beep('warn');
	assert.deepEqual(calls, ['end', 'warn']);
});

test('Vorwarnung fällig: Rest in (2 s, 3 s], nur ab 60 s Gesamtdauer (L-E01)', () => {
	assert.equal(warnDue(3, 60), true);
	assert.equal(warnDue(2.5, 90), true);
	assert.equal(warnDue(2.5, 45), false);
	assert.equal(warnDue(2, 60), false);
	assert.equal(warnDue(3.1, 60), false);
	assert.equal(warnDue(3, 9), false);
});

test('Ende nur frisch: höchstens knapp 2 s her, nicht nach Sperre oder Neuladen', () => {
	assert.equal(endFresh(0), true);
	assert.equal(endFresh(0.6), true);
	assert.equal(endFresh(1.9), true);
	assert.equal(endFresh(2), false);
	assert.equal(endFresh(240), false);
	assert.equal(endFresh(-1), false);
});

test('Ohne AudioContext: unlockAudio und beep werfen nicht', () => {
	delete globalThis.AudioContext;
	assert.doesNotThrow(() => unlockAudio());
	assert.doesNotThrow(() => beep('end'));
});

test('Töne laut TONES: Anzahl, Frequenzen und Start-Offsets; stiller Puffer beim Entsperren', () => {
	const oscs = [];
	let buffers = 0;
	let inst = null;
	const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
	globalThis.AudioContext = class {
		constructor() { this.state = 'suspended'; this.currentTime = 10; this.destination = {}; inst = this; }
		resume() { this.state = 'running'; return Promise.resolve(); }
		createBuffer() { buffers++; return {}; }
		createBufferSource() { return { connect() {}, start() {} }; }
		createGain() { return { gain: param(), connect() {} }; }
		createOscillator() {
			const o = { frequency: param(), connect() {}, start(t) { o.at = t; }, stop(t) { o.end = t; } };
			oscs.push(o);
			return o;
		}
	};
	unlockAudio();
	assert.equal(buffers, 1);
	beep('end');
	assert.deepEqual(oscs.map((o) => [o.frequency.value, Math.round((o.at - 10) * 1000)]), TONES.end.map((t) => [t.f, t.at]));
	assert.deepEqual(TONES.end.map((t) => t.f), [880, 880]);
	oscs.length = 0;
	setWarn(true);
	beep('warn');
	assert.deepEqual(oscs.map((o) => o.frequency.value), [660]);
	assert.ok(oscs[0].end > oscs[0].at + 0.1);

	// Angehalten und ohne Berührung nicht fortsetzbar (iOS nach Sperre/Neuladen): nichts einplanen, sonst
	// stünden die Töne in der Warteschlange und kämen erst beim nächsten Tipp.
	oscs.length = 0;
	let resumes = 0;
	inst.state = 'suspended';
	inst.resume = () => { resumes++; return Promise.reject(new Error('keine Geste')); };
	beep('end');
	beep('warn');
	assert.equal(oscs.length, 0);
	assert.equal(resumes, 2);
	inst.state = 'interrupted'; // Safari bei Anruf oder Siri
	beep('end');
	assert.equal(oscs.length, 0);
	assert.equal(resumes, 3, 'auch nach einer Unterbrechung fortsetzen (SW-11)');
	inst.state = 'closed';
	beep('end');
	assert.equal(resumes, 3, 'ein geschlossener Kontext wird nicht fortgesetzt');
	inst.state = 'running';
	beep('end');
	assert.equal(oscs.length, 2);
	delete globalThis.AudioContext;
});
