import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { soundEnabled, warnEnabled, setSound, setWarn, beep, warnDue, unlockAudio, TONES } from '../../src/lib/sound.js';

beforeEach(() => {
	localStorage.clear();
	delete globalThis.__tlSound;
});

test('Schalter: Ton an, Vorwarnung aus als Vorgabe', () => {
	assert.equal(soundEnabled(), true);
	assert.equal(warnEnabled(), false);
	setSound(false);
	setWarn(true);
	assert.equal(soundEnabled(), false);
	assert.equal(warnEnabled(), true);
	assert.equal(localStorage.getItem('tl-sound'), 'false');
	localStorage.setItem('tl-sound', 'kaputt');
	assert.equal(soundEnabled(), true);
});

test('beep ruft den Test-Hook nur bei passendem Schalter', () => {
	const calls = [];
	globalThis.__tlSound = (k) => calls.push(k);
	beep('end');
	beep('warn'); // Vorwarnung aus
	setWarn(true);
	beep('warn');
	setSound(false);
	beep('end');
	beep('warn');
	assert.deepEqual(calls, ['end', 'warn']);
});

test('Vorwarnung fällig: Rest in (2 s, 3 s], nur ab 10 s Gesamtdauer', () => {
	assert.equal(warnDue(3, 60), true);
	assert.equal(warnDue(2.5, 10), true);
	assert.equal(warnDue(2, 60), false);
	assert.equal(warnDue(3.1, 60), false);
	assert.equal(warnDue(3, 9), false);
});

test('Ohne AudioContext: unlockAudio und beep werfen nicht', () => {
	delete globalThis.AudioContext;
	assert.doesNotThrow(() => unlockAudio());
	assert.doesNotThrow(() => beep('end'));
});

test('Töne laut TONES: Anzahl, Frequenzen und Start-Offsets; stiller Puffer beim Entsperren', () => {
	const oscs = [];
	let buffers = 0;
	const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
	globalThis.AudioContext = class {
		constructor() { this.state = 'suspended'; this.currentTime = 10; this.destination = {}; }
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
	delete globalThis.AudioContext;
});
