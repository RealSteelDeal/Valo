// Ton bei Pausen- und Timer-Ende, solange die Einheit im Vordergrund offen ist (im Hintergrund meldet
// sich die Mitteilung). Web Audio ohne Datei: iOS gibt den Kontext erst nach einer Berührung frei, daher
// entsperrt `unlockAudio()` bei jedem Tipp. `audioSession.type = 'ambient'` (Safari ab 16.4): mischt
// sich in laufende Musik und hält sich an den Stummschalter. Schalter sind Gerätedaten (account.js).

const ON = 'tl-sound';
const WARN = 'tl-sound-warn';

const read = (k, d) => {
	try {
		const v = JSON.parse(localStorage.getItem(k));
		return typeof v === 'boolean' ? v : d;
	} catch { return d; }
};
const write = (k, v) => {
	try { localStorage.setItem(k, JSON.stringify(!!v)); } catch { /* voll oder gesperrt */ }
};

export const soundEnabled = () => read(ON, true) === true;
export const warnEnabled = () => read(WARN, false) === true;
export const setSound = (on) => write(ON, on);
export const setWarn = (on) => write(WARN, on);

/** Ende: zwei kurze hohe Töne; Vorwarnung: ein tieferer. `at`/`ms` in Millisekunden. */
export const TONES = {
	end: [{ f: 880, at: 0, ms: 150, gain: 0.3 }, { f: 880, at: 250, ms: 150, gain: 0.3 }],
	warn: [{ f: 660, at: 0, ms: 100, gain: 0.2 }]
};

/** Vorwarnung fällig: nur bei Pausen/Timern ab 10 s und mit einem Rest in (2 s, 3 s]. */
export const warnDue = (leftSec, totalSec) => totalSec >= 10 && leftSec > 2 && leftSec <= 3;

/**
 * Ende gerade erst erreicht (weniger als 2 s her)? Das Intervall der Seite tickt alle 500 ms; ein älteres Ende
 * ist abgelaufen, während JS ausgesetzt war (Bildschirmsperre, Hintergrund, Neuladen) – dafür kam die Mitteilung,
 * ein Ton oder eine Vibration beim Zurückkommen wäre ein Signal ohne Bezug.
 */
export const endFresh = (lateSec) => lateSec >= 0 && lateSec < 2;

let ctx = null;
function context() {
	if (ctx) return ctx;
	try {
		const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
		if (!AC) return null;
		try { if (globalThis.navigator?.audioSession) globalThis.navigator.audioSession.type = 'ambient'; } catch { /* älteres Safari */ }
		ctx = new AC();
	} catch { ctx = null; }
	return ctx;
}

/** Bei einer Berührung aufrufen: Kontext anlegen bzw. fortsetzen und einen stillen Puffer spielen (iOS). */
export function unlockAudio() {
	if (!soundEnabled()) return;
	try {
		const c = context();
		if (!c) return;
		if (c.state === 'suspended') c.resume?.()?.catch?.(() => {});
		const buf = c.createBuffer(1, 1, 22050);
		const src = c.createBufferSource();
		src.buffer = buf;
		src.connect(c.destination);
		src.start(0);
	} catch { /* ohne Ton weiter */ }
}

function play(tones) {
	const c = context();
	if (!c) return;
	// Ohne Berührung bleibt der Kontext angehalten (iOS, Autoplay-Sperre) und seine Uhr steht: geplante Töne
	// kämen erst beim nächsten Tipp, verspätet. Dann lieber still (die Haptik meldet sich trotzdem).
	if (c.state !== 'running') {
		if (c.state === 'suspended') c.resume?.()?.catch?.(() => {});
		return;
	}
	const t0 = c.currentTime;
	for (const t of tones) {
		const start = t0 + t.at / 1000;
		const end = start + t.ms / 1000;
		const osc = c.createOscillator();
		const gain = c.createGain();
		osc.type = 'sine';
		osc.frequency.value = t.f;
		// 10 ms Anstieg, dann exponentiell abklingen: kein Knacken
		gain.gain.setValueAtTime(0.0001, start);
		gain.gain.linearRampToValueAtTime(t.gain, start + 0.01);
		gain.gain.exponentialRampToValueAtTime(0.001, end);
		osc.connect(gain);
		gain.connect(c.destination);
		osc.start(start);
		osc.stop(end + 0.02);
	}
}

/** kind: 'end' | 'warn'. Prüft die Schalter; der Test-Hook globalThis.__tlSound(kind) ersetzt nur die Ausgabe. */
export function beep(kind = 'end') {
	if (!soundEnabled() || (kind === 'warn' && !warnEnabled())) return;
	const tones = TONES[kind];
	if (!tones) return;
	try {
		if (globalThis.__tlSound) return globalThis.__tlSound(kind);
		play(tones);
	} catch { /* ohne Ton weiter */ }
}
