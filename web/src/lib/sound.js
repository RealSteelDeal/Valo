// Ton bei Pausen- und Timer-Ende, solange die Einheit im Vordergrund offen ist (im Hintergrund meldet
// sich die Mitteilung). Web Audio ohne Datei: iOS gibt den Kontext erst nach einer Berührung frei, daher
// entsperrt `unlockAudio()` bei jedem Tipp. `audioSession.type = 'ambient'` (Safari ab 16.4): mischt
// sich in laufende Musik und hält sich an den Stummschalter. Schalter sind Gerätedaten (account.js).
// Sprachansage (W1, 13. 12. 2026): `speechSynthesis` sagt am Ende einer Pause bzw. eines Timers an, wie es
// weitergeht; Vorgabe aus. iOS spricht erst nach einer Berührung, daher entsperrt `unlockAudio()` auch sie.

const ON = 'tl-sound';
const WARN = 'tl-sound-warn';
const SPEECH = 'tl-speech';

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
// Vorwarnung 3 s vor dem Ende ab Werk an (L-E01, Pausen ab 60 s und Timer); der Schalter in den Einstellungen bleibt.
export const warnEnabled = () => read(WARN, true) === true;
export const setSound = (on) => write(ON, on);
export const setWarn = (on) => write(WARN, on);
export const speechEnabled = () => read(SPEECH, false) === true;
export const setSpeech = (on) => write(SPEECH, on);
export const speechSupported = () => !!globalThis.speechSynthesis && typeof globalThis.SpeechSynthesisUtterance === 'function';

/** Ende: zwei kurze hohe Töne; Vorwarnung: ein tieferer. `at`/`ms` in Millisekunden. */
export const TONES = {
	end: [{ f: 880, at: 0, ms: 150, gain: 0.3 }, { f: 880, at: 250, ms: 150, gain: 0.3 }],
	warn: [{ f: 660, at: 0, ms: 100, gain: 0.2 }],
	// L-E27: Ende einer Halterunde beim Dehnen, das Signal vom Pausenende in klein (ein kurzer, leiser Ton)
	hold: [{ f: 880, at: 0, ms: 120, gain: 0.15 }]
};

/** Vorwarnung fällig: nur bei Pausen/Timern ab 60 s (L-E01, G) und mit einem Rest in (2 s, 3 s]. */
export const WARN_MIN_SEC = 60;
export const warnDue = (leftSec, totalSec) => totalSec >= WARN_MIN_SEC && leftSec > 2 && leftSec <= 3;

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

/** Ansage am Pausenende: wie die Mitteilung („Weiter mit Bankdrücken.“). */
export const restSpeech = (rest) => (rest?.body || (rest?.next ? `Weiter mit ${rest.next}.` : 'Zeit für den nächsten Satz.'));
/** Ansage am Timer-Ende (Sollzeit erreicht). */
export const timerSpeech = (name) => (name ? `${name}: Zeit ist um.` : 'Zeit ist um.');

let speechOpen = false;
/** iOS: Die erste Ansage muss aus einer Berührung kommen; eine stumme Äußerung gibt die Sprachausgabe frei. */
function unlockSpeech() {
	if (speechOpen || !speechEnabled() || !speechSupported()) return;
	try {
		globalThis.speechSynthesis.getVoices?.(); // Safari lädt die Stimmen erst auf Anfrage
		const u = new globalThis.SpeechSynthesisUtterance(' ');
		u.volume = 0;
		globalThis.speechSynthesis.speak(u);
		speechOpen = true;
	} catch { /* ohne Ansage weiter */ }
}

// Nur Stimmen des Geräts (`localService`): Online-Stimmen (z. B. „Google Deutsch“ in Chrome am Computer) schicken
// den Text an einen anderen Dienst; das bräche die Zusage, dass keine Angaben lesbar an andere Dienste gehen.
// Ohne Gerätestimme bleibt es still. iOS hat nur Gerätestimmen.
export function localVoice(voices = []) {
	const local = voices.filter((v) => v && v.localService !== false);
	return local.find((v) => /^de[-_]AT/i.test(v.lang)) || local.find((v) => /^de\b/i.test(v.lang)) || local.find((v) => v.default) || local[0] || null;
}

/** Ansage auf Deutsch; ersetzt eine noch laufende. Prüft den Schalter; der Test-Hook globalThis.__tlSpeech(text) ersetzt nur die Ausgabe. */
export function say(text) {
	if (!speechEnabled() || !text) return;
	try {
		if (globalThis.__tlSpeech) return globalThis.__tlSpeech(text);
		if (!speechSupported()) return;
		const v = localVoice(globalThis.speechSynthesis.getVoices?.() || []);
		if (!v) return;
		const u = new globalThis.SpeechSynthesisUtterance(text);
		u.lang = 'de-AT';
		u.voice = v;
		globalThis.speechSynthesis.cancel();
		globalThis.speechSynthesis.speak(u);
	} catch { /* ohne Ansage weiter */ }
}

// WebKit kennt neben 'suspended' auch 'interrupted' (Anruf, Siri, anderes Audio): alles außer laufend und geschlossen
// braucht resume(), sonst bliebe der Ton danach stumm (SW-11).
export const needsResume = (c) => c.state !== 'running' && c.state !== 'closed';

/** Bei einer Berührung aufrufen: Kontext anlegen bzw. fortsetzen und einen stillen Puffer spielen (iOS). */
export function unlockAudio() {
	unlockSpeech();
	if (!soundEnabled()) return;
	try {
		const c = context();
		if (!c) return;
		if (needsResume(c)) c.resume?.()?.catch?.(() => {});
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
		if (needsResume(c)) c.resume?.()?.catch?.(() => {});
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
