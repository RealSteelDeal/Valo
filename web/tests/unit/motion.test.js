import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
	navTransition, tabsStay, countValue, easeOut, celebrationAllowed, CELEBRATE_SHOULDER_MAX, countUp, play, createMoments,
	MOMENT_ORDER, MOMENT_GAP, FEIER_KINDS, isFeier, popNumber, POP_MS, queuePop, POP_LATE_MS, staggerDelay, offlinePlacement, circleRadius, glowOnce, glowWhen, listOut, listIn, listFlip, traceBorder,
	tapPoint, drawIcon, pressWave, WAVE_MS, staggerIn, ENTER_STEP, glideBetween, GLIDE_MS, segmentGlow, SEG_GLOW_MS, REST_END_MS, TIMER_GLOW_MS
} from '../../src/lib/motion.js';
import { SPARK_MS, CONFETTI_MS, sparks, confetti, recordShine, RECORD_MS, flipSet, coinIn } from '../../src/lib/fx.js';
import { reducedMotion as gestureReduced } from '../../src/lib/gesture.js';
import { reducedMotion } from '../../src/lib/motion.js';
import { einheitSource } from '../helpers/einheitSource.js';

// Bewegung (Konzept docs/konzepte/animationen.md, Schnitt M1): reine Regeln in motion.js und eine Prüfung über alle
// Komponenten (Prinzipien 4, 9, 10 und harte Grenzen aus der Entscheidung vom 5. 12. 2026).

test('A1 c: vorwärts gleiten, zurück zur Tab-Seite bzw. flacheren Ebene rückwärts; Tab ↔ Tab, popstate sofort', () => {
	const base = { supported: true };
	assert.equal(navTransition({ ...base, from: '/', to: '/koerper/fotos', type: 'link' }), 'fwd');
	assert.equal(navTransition({ ...base, from: '/plan', to: '/plan/uebungen', type: 'link' }), 'fwd');
	assert.equal(navTransition({ ...base, from: '/einstellungen', to: '/einstellungen/training', type: 'goto' }), 'fwd');
	assert.equal(navTransition({ ...base, from: '/plan', to: '/plan/routine', type: 'link' }), 'fwd');
	assert.equal(navTransition({ ...base, from: '/plan/routine', to: '/plan', type: 'goto' }), 'back', 'flachere Ebene');
	assert.equal(navTransition({ ...base, from: '/koerper/fotos', to: '/koerper', type: 'link' }), 'back', 'Ziel ist eine Tab-Seite');
	assert.equal(navTransition({ ...base, from: '/einheit', to: '/', type: 'goto' }), 'back', 'nach dem Speichern zurück zum Start');
	assert.equal(navTransition({ ...base, from: '/', to: '/koerper', type: 'link' }), null, 'Tab → Tab: nur die Leiste gleitet (D7 b)');
	assert.equal(navTransition({ ...base, from: '/', to: '/plan', type: 'link' }), null, 'Plan ist ein Tab (V20 b)');
	assert.equal(navTransition({ ...base, from: '/', to: '/verlauf/', type: 'link' }), null, 'Schrägstrich am Ende zählt nicht');
	assert.equal(navTransition({ ...base, from: '/einheiten/', to: '/verlauf', type: 'goto' }), null, 'Weiterleitung eines alten Pfads gleitet nicht');
	assert.equal(navTransition({ ...base, from: '/einstellungen', to: '/auswertung', type: 'link' }), null, 'alter Pfad zählt als Tab „Verlauf“');
	assert.equal(navTransition({ ...base, from: '/plan', to: '/plan/', type: 'link' }), null, 'gleiche Seite (nur Query/Schrägstrich)');
	assert.equal(navTransition({ ...base, from: '/plan', to: '/', type: 'popstate' }), null, 'Zurück im Browser bzw. Wischgeste');
	assert.equal(navTransition({ ...base, from: '/plan', to: '/plan/routine', type: 'link', willUnload: true }), null);
	assert.equal(navTransition({ supported: false, from: '/plan', to: '/plan/routine', type: 'link' }), null, 'ohne View Transitions (vor iOS 18) sofort');
	assert.equal(navTransition({ ...base, from: undefined, to: '/plan/routine', type: 'enter' }), null, 'erster Aufruf');
	// Die Tab-Leiste steht still, wenn beide Seiten sie zeigen, sonst gleitet sie mit ihrer Seite
	assert.equal(tabsStay('/einstellungen', '/plan'), true);
	assert.equal(tabsStay('/', '/einheit'), false);
	assert.equal(tabsStay('/plan', '/plan/routine'), false);
});

test('Hochzählen: weich aus, endet genau auf dem Endwert, Nachkommastellen wie der Endwert', () => {
	assert.equal(easeOut(0), 0);
	assert.equal(easeOut(1), 1);
	assert.equal(easeOut(2), 1);
	assert.ok(easeOut(0.5) > 0.5, 'schnell los');
	assert.equal(countValue(0, 62, 1), 62);
	assert.equal(countValue(0, 62, 0), 0);
	assert.equal(countValue(0, 7.5, 1, 1), 7.5);
	const mid = countValue(0, 100, 0.3);
	assert.ok(Number.isInteger(mid) && mid > 0 && mid < 100);
});

test('countUp: Zähltext aria-hidden, Endwert als verborgener Text (kein aria-label an span/b), am Ende nur der Endwert', () => {
	const frames = [];
	globalThis.requestAnimationFrame = (f) => frames.push(f);
	globalThis.cancelAnimationFrame = () => {};
	const el = () => ({ attrs: {}, className: '', textContent: '', setAttribute(k, v) { this.attrs[k] = v; } });
	const make = () => {
		let text = '18';
		let kids = [];
		return {
			ownerDocument: { createElement: el },
			replaceChildren(...c) { kids = c; text = null; },
			get textContent() { return text ?? kids.map((k) => k.textContent).join(''); },
			set textContent(v) { kids = []; text = v; },
			get kids() { return kids; }
		};
	};
	try {
		const node = make();
		countUp(node, { to: 18, ms: 100 });
		const [shown, said] = node.kids;
		assert.equal(node.kids.length, 2);
		assert.equal(shown.attrs['aria-hidden'], 'true');
		assert.equal(shown.textContent, '0');
		assert.equal(said.className, 'sr-only');
		assert.equal(said.textContent, '18', 'Screenreader lesen sofort den Endwert');
		assert.equal(said.attrs['aria-hidden'], undefined);
		frames.shift()(1000);
		frames.shift()(1050);
		const mid = Number(shown.textContent);
		assert.ok(mid > 0 && mid < 18, 'zählt sichtbar hoch');
		assert.equal(said.textContent, '18');
		frames.shift()(1100);
		assert.equal(frames.length, 0, 'endet');
		assert.equal(node.kids.length, 0);
		assert.equal(node.textContent, '18');
		const other = make();
		const a = countUp(other, { to: 7.5, digits: 1, format: (v) => `${v} kg`, label: '7,5 Kilogramm' });
		assert.equal(other.kids[1].textContent, '7,5 Kilogramm');
		a.destroy();
		assert.equal(other.textContent, '7.5 kg', 'beim Entfernen steht der Endwert');
	} finally {
		delete globalThis.requestAnimationFrame;
		delete globalThis.cancelAnimationFrame;
	}
});

test('Prinzip 12: keine Feier bei Schulterwert ab 4 oder steigendem Schulterwert (G)', () => {
	assert.equal(CELEBRATE_SHOULDER_MAX, 4);
	assert.equal(celebrationAllowed({ shoulder: 3 }), true);
	assert.equal(celebrationAllowed({ shoulder: 4 }), false);
	assert.equal(celebrationAllowed({ shoulder: '7' }), false);
	assert.equal(celebrationAllowed({ shoulder: 0, shoulderRise: true }), false);
	assert.equal(celebrationAllowed(), true);
	// Erfolge J3: gesperrtes Trainingsprofil (Meiden unbekannt) und Meiden-Übung feiern nie
	assert.equal(celebrationAllowed({ locked: true }), false);
	assert.equal(celebrationAllowed({ avoid: true }), false);
	assert.equal(celebrationAllowed({ shoulder: 2, locked: false, avoid: false }), true);
});

/** Zeitgeber zum Weiterdrehen von Hand. */
function clock() {
	let now = 0;
	let jobs = [];
	return {
		schedule: (f, ms) => { const j = { f, at: now + ms }; jobs.push(j); return j; },
		cancel: (j) => { jobs = jobs.filter((x) => x !== j); },
		advance(ms) {
			const end = now + ms;
			for (;;) {
				jobs.sort((a, b) => a.at - b.at);
				const j = jobs[0];
				if (!j || j.at > end) break;
				jobs.shift();
				now = j.at;
				j.f();
			}
			now = end;
		},
		get now() { return now; }
	};
}

test('Momente: Reihenfolge Bestwert > Wochenziel > Meilenstein > Zone 2 > Erledigt > Upload > Gewicht > Heute > Schritt > Timer > Pause, nacheinander, je Art einmal', () => {
	// Meilenstein (C3 d, Erfolge EF-2) nach dem Wochenziel: Er folgt oft aus derselben Woche, ist aber seltener.
	// EF-3/M3a: Zone 2 allein (D9 b) nach den Feiern, der Trainingstag (D3 b) als Einladung zuletzt.
	// M2 (Einheit): Schritt fertig (D5 c), Timer-Ende (D12 b) und Pausenende (B3 d) sind Rückmeldungen, nach dem Bestwert.
	assert.deepEqual(MOMENT_ORDER, ['bestwert', 'wochenziel', 'meilenstein', 'jahr', 'zone2', 'erledigt', 'upload', 'gewicht', 'heute', 'bereich', 'schritt', 'timer', 'pause', 'licht']);
	for (const k of ['schritt', 'timer', 'pause', 'licht']) assert.equal(isFeier(k), false, `${k}: Rückmeldung, auch bei „Erfolge zeigen“ aus`);
	assert.deepEqual(FEIER_KINDS, ['bestwert', 'wochenziel', 'meilenstein', 'jahr', 'zone2']);
	assert.equal(isFeier('upload'), false, 'Upload-Status ist Rückmeldung, nie versteckt');
	const c = clock();
	const q = createMoments({ schedule: c.schedule, cancel: c.cancel });
	const log = [];
	const m = (kind, ms = 500) => ({ kind, play: () => { log.push(`${kind}@${c.now}`); return ms; }, end: () => log.push(`${kind}:ende`) });
	q.add(m('gewicht'));
	q.add(m('upload'));
	q.add(m('bestwert', 700));
	q.add(m('erledigt'));
	q.add(m('erledigt')); // gleiche Art: der frühere endet still, nur einer leuchtet
	c.advance(0);
	assert.deepEqual(log, ['erledigt:ende', 'bestwert@0'], 'ein Leuchten zur Zeit, höchste Stufe zuerst');
	c.advance(5000);
	assert.deepEqual(log.filter((x) => x.includes('@')), ['bestwert@0', `erledigt@${700 + MOMENT_GAP}`, `upload@${700 + 500 + 2 * MOMENT_GAP}`, `gewicht@${700 + 1000 + 3 * MOMENT_GAP}`]);
	assert.equal(q.size, 0);
});

test('Momente: Seitenwechsel beendet Wartende ohne Leuchten (Endzustand); ausgeschaltet läuft nichts', () => {
	const c = clock();
	const q = createMoments({ schedule: c.schedule, cancel: c.cancel });
	const log = [];
	q.add({ kind: 'wochenziel', play: () => { log.push('w'); return 1000; }, end: () => log.push('w:ende') });
	q.add({ kind: 'gewicht', play: () => { log.push('g'); return 500; }, end: () => log.push('g:ende') });
	c.advance(0);
	q.clear();
	c.advance(5000);
	assert.deepEqual(log, ['w', 'g:ende']);
	const off = createMoments({ schedule: c.schedule, cancel: c.cancel, enabled: () => false });
	const l2 = [];
	off.add({ kind: 'bestwert', play: () => { l2.push('play'); return 1; }, end: () => l2.push('ende') });
	c.advance(100);
	assert.deepEqual(l2, ['ende'], 'Schalter „Erfolge zeigen“ aus (ab EF): nur Endzustand');
	// K1: über setEnabled nur Feiern aus, Rückmeldungen laufen weiter
	const sel = createMoments({ schedule: c.schedule, cancel: c.cancel });
	sel.setEnabled((k) => !isFeier(k));
	const l4 = [];
	sel.add({ kind: 'wochenziel', play: () => { l4.push('w'); return 1; }, end: () => l4.push('w:ende') });
	sel.add({ kind: 'upload', play: () => { l4.push('u'); return 1; }, end: () => l4.push('u:ende') });
	c.advance(1000);
	assert.deepEqual(l4, ['w:ende', 'u']);
	sel.setEnabled(null);
	sel.add({ kind: 'bestwert', play: () => { l4.push('b'); return 1; } });
	c.advance(1000);
	assert.deepEqual(l4.at(-1), 'b');
	// ein Moment, dessen Abspielen scheitert, hält die Schlange nicht an
	const l3 = [];
	q.add({ kind: 'bestwert', play: () => { throw new Error('weg'); }, end: () => l3.push('b:ende') });
	q.add({ kind: 'upload', play: () => { l3.push('u'); return 0; } });
	c.advance(1000);
	assert.deepEqual(l3, ['b:ende', 'u']);
});

test('E7 b, F6 c, F1 c: Versatz, Lage des Offline-Hinweises, Kreis deckt die ganze Fläche', () => {
	assert.deepEqual([0, 1, 5, 6, 20].map(staggerDelay), [0, 60, 300, null, null], 'höchstens 6 Zeilen, zusammen ≤ 300 ms');
	assert.equal(offlinePlacement({ tabs: true }), 'bottom');
	assert.equal(offlinePlacement({ tabs: true, actionBar: true }), 'top');
	assert.equal(offlinePlacement({ tabs: false }), 'top');
	assert.equal(circleRadius(0, 0, 300, 400), 500);
	assert.equal(circleRadius(150, 200, 300, 400), 250);
	assert.equal(circleRadius(300, 400, 300, 400), 500);
});

test('ohne Web Animations bzw. bei „Bewegung reduzieren“ bleibt es beim sofortigen Wechsel', () => {
	assert.equal(play(null, [], {}), null);
	assert.equal(play({}, [], {}), null);
	assert.equal(gestureReduced, reducedMotion, 'gesture.js reicht dieselbe Abfrage weiter');
	globalThis.matchMedia = () => ({ matches: true });
	try {
		assert.equal(reducedMotion(), true);
		const node = { textContent: '12', setAttribute() { throw new Error('reduziert: kein aria-label nötig'); } };
		assert.deepEqual(countUp(node, { to: 12 }), {});
		assert.equal(node.textContent, '12');
		assert.equal(listOut({}).duration, 0, 'A2 c reduziert: kein Weg');
		assert.equal(listIn({}).duration, 0);
		assert.equal(listFlip({}, { from: { top: 0 }, to: { top: 0 } }).duration, 0);
	} finally {
		delete globalThis.matchMedia;
	}
	assert.equal(reducedMotion(), false);
	const out = listOut({});
	assert.equal(out.duration, 200);
	assert.match(out.css(0.5, 0.5), /translateX\(-50%\); opacity: 0\.5/, 'nach links hinaus');
});

test('Leuchten einmal: Klasse mit Ton und Dauer, wird wieder entfernt; glowWhen nie beim ersten Stand', async () => {
	const classes = new Set();
	const el = { offsetWidth: 1, style: { setProperty: (k, v) => (el.vars[k] = v) }, vars: {}, classList: { add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)) } };
	const stop = glowOnce(el, { tone: 'ok', ms: 10 });
	assert.ok(classes.has('tl-glow') && classes.has('tl-glow--ok'));
	assert.equal(el.vars['--glow-ms'], '10ms');
	await new Promise((r) => setTimeout(r, 80));
	assert.equal(classes.size, 0);
	stop();
	const a = glowWhen(el, { on: true, tone: 'ok', ms: 10 });
	a.update({ on: true, tone: 'ok', ms: 10 });
	assert.equal(classes.size, 0, 'schon verbunden beim Öffnen: kein Leuchten');
	a.update({ on: false });
	a.update({ on: true, tone: 'ok', ms: 10 });
	assert.ok(classes.has('tl-glow--ok'), 'Wechsel auf verbunden leuchtet');
	a.destroy();
	assert.equal(classes.size, 0);
	// Rand-Licht reduziert: nur kurzer Schein
	globalThis.matchMedia = () => ({ matches: true });
	try { const s = traceBorder(el); assert.ok(classes.has('tl-glow')); s(); } finally { delete globalThis.matchMedia; }
});

// Prüfung über alle Komponenten und app.css
const SRC = new URL('../../src/', import.meta.url).pathname;
function files(dir) {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		return statSync(p).isDirectory() ? files(p) : /\.(svelte|css)$/.test(f) && !p.includes('/components/ui/') && !p.endsWith('tokens.css') ? [p] : [];
	});
}
const sources = files(SRC).map((p) => ({ p: p.replace(SRC, ''), src: readFileSync(p, 'utf8') }));
const styleOf = ({ p, src }) => (p.endsWith('.css') ? src : [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n'));

test('nie transition: all; keine Übergänge auf Breite, Höhe, Lage oder Ränder (Ausnahmen benannt)', () => {
	// Keine Ausnahme mehr: der Füllstand des Fortschrittssegments der Einheit läuft seit M2 über scaleX (D5 c).
	// stroke-width ist keine Layout-Eigenschaft (nur der Ring des Countdowns, 6 → 7,5 px in 600 ms, Lukas 18. 12. 2026)
	const LAYOUT = /(?:^|[;{\s])transition(?:-property)?\s*:[^;]*\b(?<!stroke-)(width|height|top|left|right|bottom|inset|margin[a-z-]*|padding[a-z-]*)\b/m;
	for (const f of sources) {
		const css = styleOf(f);
		assert.ok(!/transition(?:-property)?\s*:\s*all\b/.test(css), `${f.p}: transition: all`);
		const bad = css.split('\n').filter((l) => LAYOUT.test(l));
		assert.deepEqual(bad, [], `${f.p}: Übergang auf Layout-Eigenschaften`);
	}
});

test('Keyframes bewegen nur transform, opacity und stroke-dashoffset (Umriss nur tl-invalid, E5 c)', () => {
	const allowed = new Set(['transform', 'opacity', 'stroke-dashoffset', 'outline', 'outline-offset']);
	for (const f of sources) {
		for (const m of styleOf(f).matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)) {
			const props = [...m[2].replace(/var\([^)]*\)/g, '').matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
			const other = props.filter((x) => !allowed.has(x));
			assert.deepEqual(other, [], `${f.p}: @keyframes ${m[1]} bewegt ${other.join(', ')}`);
			if (props.some((x) => x.startsWith('outline'))) assert.equal(m[1], 'tl-invalid', 'Umriss nur für E5 c');
		}
	}
	// Web Animations in motion.js: transform, opacity, stroke-dashoffset; clip-path nur für den Theme-Kreis (F1 c)
	const motion = readFileSync(new URL('../../src/lib/motion.js', import.meta.url), 'utf8');
	assert.doesNotMatch(motion, /\b(width|height|top|left|margin)\s*:\s*\[/);
	const app = readFileSync(new URL('../../src/lib/appearance.js', import.meta.url), 'utf8');
	assert.match(app, /clipPath: \[`circle\(0px/);
});

test('nichts läuft in Schleife (WCAG 2.2.2); einzige Wiederholung: Lade-Schimmer genau dreimal (A4 c)', () => {
	const REPEAT = new Set(['tl-shimmer']);
	for (const f of sources) {
		const css = styleOf(f);
		assert.ok(!/\binfinite\b/.test(css), `${f.p}: infinite`);
		assert.ok(!/animation-iteration-count\s*:\s*(?!1\b)/.test(css), `${f.p}: Wiederholung`);
		for (const m of css.matchAll(/animation\s*:\s*([\w-]+)[^;]*?\s(\d+)\s*;/g)) {
			if (Number(m[2]) > 1) assert.ok(REPEAT.has(m[1]) && Number(m[2]) <= 3, `${f.p}: ${m[1]} ${m[2]}×`);
		}
	}
	for (const { p, src } of sources.filter((f) => f.p.endsWith('.svelte'))) assert.ok(!/iterations\s*:\s*Infinity/.test(src), `${p}: Web Animation in Schleife`);
	assert.match(readFileSync(new URL('../../src/app.css', import.meta.url), 'utf8'), /animation: tl-shimmer [^;]* 3;/);
});

test('jede Datei mit eigener Animation hat einen Zweig für „Bewegung reduzieren“', () => {
	for (const f of sources) {
		const css = styleOf(f);
		const own = /@keyframes/.test(css) || /animation\s*:\s*(?!tl-|none)[a-z]/.test(css);
		if (!own) continue;
		assert.ok(/prefers-reduced-motion/.test(css) || /reducedMotion|prefersReducedMotion/.test(f.src), `${f.p}: kein reduzierter Zweig`);
	}
	// app.css: jede eigene Animation hat im reduzierten Block ein Gegenstück
	const app = readFileSync(new URL('../../src/app.css', import.meta.url), 'utf8');
	const reduced = app.slice(app.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
	for (const sel of ['.tl-draw', '.tl-glow::after', 'input.switch.tl-switch-glow::before', '.tl-ok-mark.tl-ok-run::after', '.tl-choice-mark.tl-spring svg', ".tl-msg--error", '.tl-skeleton', '.tl-stagger', '.tl-mini-bar']) {
		assert.ok(reduced.includes(sel), `reduziert fehlt: ${sel}`);
	}
});

test('Web Animations und Hochzählen fragen „Bewegung reduzieren“ ab', () => {
	for (const { p, src } of sources.filter((f) => f.p.endsWith('.svelte'))) {
		if (!/\bplay\(|\.animate\(/.test(src)) continue;
		assert.ok(/reducedMotion\(\)/.test(src), `${p}: Web Animation ohne reducedMotion()`);
	}
	const motion = readFileSync(new URL('../../src/lib/motion.js', import.meta.url), 'utf8');
	for (const fn of ['countUp', 'traceBorder', 'listOut', 'listIn', 'popNumber']) assert.ok(new RegExp(`export function ${fn}[\\s\\S]*?reducedMotion\\(\\)`).test(motion), `${fn} ohne reducedMotion()`);
	const app = readFileSync(new URL('../../src/lib/appearance.js', import.meta.url), 'utf8');
	assert.match(app, /reducedMotion\(\)\) return applyWeb\(next\.mode, next\.theme\)/, 'F1 c reduziert sofort');
	const layout = readFileSync(new URL('../../src/routes/+layout.svelte', import.meta.url), 'utf8');
	assert.match(layout, /reducedMotion\(\) \? null : navTransition/, 'A1 c reduziert sofort');
});

test('Bausteine: Zahlen mit Endwert für Screenreader, Leuchten nur über Deckkraft, Farben nur Rollen-Tokens', () => {
	const motion = readFileSync(new URL('../../src/lib/motion.js', import.meta.url), 'utf8');
	// Endwert als verborgener Text neben dem aria-hidden-Zähltext; aria-label an span/b/strong wäre unwirksam (ARIA 1.2)
	assert.match(motion, /shown\.setAttribute\('aria-hidden', 'true'\)/);
	assert.match(motion, /said\.className = 'sr-only';\s+said\.textContent = label;/);
	assert.doesNotMatch(motion.slice(motion.indexOf('export function countUp'), motion.indexOf('export const STAGGER_STEP')), /aria-label/);
	const app = readFileSync(new URL('../../src/app.css', import.meta.url), 'utf8');
	assert.match(app, /\.tl-glow--record \{ --glow: var\(--record\); \}/, 'Gold nur über --record');
	assert.match(app, /\.tl-glow--ok \{ --glow: var\(--success\); \}/);
	// Leuchten = feste Schattenebene, deren Deckkraft sich ändert (kein animierter box-shadow)
	assert.match(app, /@keyframes tl-glow \{ 0% \{ opacity: 0; \} 30% \{ opacity: 1; \} 100% \{ opacity: 0; \} \}/);
	// Stepper sofort (E2 a): NumStepper und Stepper ohne eigene Animation
	for (const f of ['src/lib/NumStepper.svelte', 'src/lib/Stepper.svelte']) assert.doesNotMatch(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), /@keyframes|animation:|transition:/, f);
});

test('einmalige Animationen enden im natürlichen Zustand ohne „fill both/forwards“ (bleiben sonst in getAnimations() hängen)', () => {
	// Erlaubt: Bilder der View Transition (verschwinden mit ihr) und die Restzeit am Rückgängig-Hinweis (endet mit ihm, E9 b)
	const allowed = [/undo-left var\(--undo-ms, 5s\) linear var\(--undo-delay, 0ms\) both/]; // Frist nach Uhrzeit (M-01)
	const bad = [];
	for (const { p, src } of sources) {
		for (const m of src.matchAll(/animation:[^;{}]*\b(both|forwards)\b[^;{}]*;/g)) {
			if (!allowed.some((r) => r.test(m[0]))) bad.push(`${p}: ${m[0].trim()}`);
		}
	}
	assert.deepEqual(bad, []);
});

test('„Dein Jahr“ (EF-4): Zahl einmal 0,9 → 1 nur über transform/opacity, reduziert und ohne Element nichts; Feier hinter dem Schalter', () => {
	assert.equal(popNumber(null), 0);
	const calls = [];
	const el = { animate: (frames, opts) => { calls.push({ frames, opts }); return {}; } };
	assert.equal(popNumber(el), POP_MS);
	assert.equal(POP_MS, 300);
	assert.deepEqual(calls[0].frames, [{ opacity: 0.4, transform: 'scale(0.9)' }, { opacity: 1, transform: 'scale(1)' }]);
	globalThis.matchMedia = () => ({ matches: true });
	try { assert.equal(popNumber(el), 0); assert.equal(calls.length, 1, 'reduziert: Endzustand sofort'); } finally { delete globalThis.matchMedia; }
	assert.equal(isFeier('jahr'), true, 'Schalter „Erfolge zeigen“ aus → keine Bewegung');
	// die Seite spielt die Zahl nur über den Moment `jahr`
	const sheet = readFileSync(new URL('../../src/lib/YearSheet.svelte', import.meta.url), 'utf8');
	assert.match(sheet, /queuePop\(moments, numEl/);
	assert.doesNotMatch(sheet, /\.animate\(|\bplay\(/);
});

test('„Dein Jahr“ (Review EF-4): schnell weitergetippt beendet die laufende Bewegung, keine verspätete zweite', () => {
	assert.equal(POP_LATE_MS, 50);
	let now = 0;
	const clock = () => now;
	const timers = [];
	const q = createMoments({ schedule: (f, ms) => { timers.push({ f, at: now + ms }); return timers.length; }, cancel: () => {} });
	const run = (until) => {
		for (;;) {
			const t = timers.filter((x) => !x.done && x.at <= until).sort((a, b) => a.at - b.at)[0];
			if (!t) break;
			t.done = true;
			now = t.at;
			t.f();
		}
		now = until;
	};
	const anims = [];
	const el = {
		animate(frames) { const a = { frames, cancel() { a.cancelled = true; } }; anims.push(a); return a; },
		getAnimations: () => anims.filter((a) => !a.cancelled && !a.done)
	};
	let idx = 0;
	queuePop(q, el, { current: () => idx === 0, clock });
	run(0);
	assert.equal(anims.length, 1, 'erste Karte wächst');
	// nach 100 ms weiter: die laufende Bewegung endet sofort, die neue käme erst nach 300 ms dran → entfällt
	run(100);
	idx = 1;
	queuePop(q, el, { current: () => idx === 1, clock });
	assert.equal(anims[0].cancelled, true, 'vorige Bewegung im Endzustand');
	run(1000);
	assert.equal(anims.length, 1, 'keine verspätete zweite Bewegung');
	// in Ruhe weiter: die nächste Karte wächst sofort einmal
	idx = 2;
	queuePop(q, el, { current: () => idx === 2, clock });
	run(1000);
	assert.equal(anims.length, 2);
	assert.deepEqual(anims[1].frames[0], { opacity: 0.4, transform: 'scale(0.9)' });
	// eine Karte, die nicht mehr gezeigt wird, spielt nie
	anims[1].done = true;
	queuePop(q, el, { current: () => false, clock });
	run(2000);
	assert.equal(anims.length, 2);
	// ohne Schlange oder Element nichts
	assert.doesNotThrow(() => { queuePop(null, el); queuePop(q, null); });
});

// M2 (Einheit, Abschluss): Helfer mit einem Schein-DOM, das jede Web Animation mitschreibt
function fakeDom() {
	const log = [];
	const classes = new Set();
	const doc = {
		createElement: () => {
			const el = { className: '', style: {}, children: [], attrs: {}, setAttribute: (k, v) => (el.attrs[k] = v), append: (c) => el.children.push(c), remove: () => (el.removed = true) };
			el.ownerDocument = doc;
			el.animate = (frames, opts) => { log.push({ el, frames, opts }); return { finished: new Promise(() => {}), cancel() {} }; };
			return el;
		}
	};
	const host = {
		ownerDocument: doc, dataset: {}, style: { setProperty() {} }, offsetWidth: 1, clientLeft: 0, clientTop: 0, kids: [],
		classList: { add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)), contains: (c) => classes.has(c) },
		getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 56 }),
		prepend: (c) => host.kids.unshift(c), append: (c) => host.kids.push(c), querySelector: () => null,
		animate: (frames, opts) => { log.push({ el: host, frames, opts }); return { finished: new Promise(() => {}), cancel() {} }; }
	};
	return { log, classes, host, doc };
}
const propsOf = (log) => [...new Set(log.flatMap((a) => a.frames.flatMap(Object.keys)))];

test('M2 D1 c: Tipp-Punkt der Welle relativ zum Knopf, Tastatur von der Mitte', () => {
	const rect = { left: 10, top: 20, width: 200, height: 56 };
	assert.deepEqual(tapPoint({ clientX: 60, clientY: 30, detail: 1 }, rect), { x: 50, y: 10 });
	assert.deepEqual(tapPoint({ clientX: 0, clientY: 0, detail: 0 }, rect), { x: 100, y: 28 }, 'Tastatur (Enter/Leertaste): Mitte');
	assert.deepEqual(tapPoint(null, rect), { x: 100, y: 28 });
});

test('M2 B1 c/E1 b: Häkchen zeichnet sich über stroke-dashoffset mit fill: backwards', () => {
	const { log, doc } = fakeDom();
	const path = doc.createElement('path');
	path.getTotalLength = () => 18.2;
	const svg = { querySelectorAll: () => [path] };
	assert.equal(drawIcon(svg, { ms: 250, delay: 120 }), 370);
	assert.deepEqual(log[0].frames.map((f) => f.strokeDashoffset), [19, 0]);
	assert.equal(log[0].opts.fill, 'backwards', 'vor dem Start leer, danach natürlicher Zustand');
	assert.equal(drawIcon(null), 0);
});

test('M2 D1 c: Welle vom Tipp-Punkt (550 ms) plus Leuchten nach außen; B2 d: Pokal, Glanz und Gold-Leuchten', () => {
	let d = fakeDom();
	pressWave(d.host, { clientX: 100, clientY: 28, detail: 1 });
	assert.equal(WAVE_MS, 550);
	assert.deepEqual(propsOf(d.log).sort(), ['opacity', 'transform']);
	assert.equal(d.log[0].opts.duration, 550);
	assert.ok(d.classes.has('tl-glow'), 'Leuchten nach außen');
	d = fakeDom();
	const icon = d.doc.createElement('svg');
	assert.equal(recordShine(d.host, icon), RECORD_MS);
	assert.equal(RECORD_MS, 700);
	// seit 18. 12. 2026 Funken statt Glanz: Pokal 300 ms, Welle 520 ms, 14 Funken je SPARK_MS
	assert.deepEqual(d.log.map((a) => a.opts.duration), [300, 520, ...Array(14).fill(SPARK_MS)], 'Pokal, Welle, Funken');
	assert.deepEqual(d.log[0].frames.map((f) => f.transform), ['scale(0.6)', 'scale(1)']);
	assert.ok(d.classes.has('tl-glow--record'), 'Gold-Leuchten --record');
	assert.deepEqual(propsOf(d.log).sort(), ['opacity', 'transform']);
});

test('Funken (Bereich fertig, Ziel, Bestwert) und Konfetti (Einheit fertig): einmal, nur transform/opacity, danach weg', async () => {
	let d = fakeDom();
	assert.equal(sparks(d.host), SPARK_MS);
	assert.equal(SPARK_MS, 620);
	const layer = d.host.kids[0];
	assert.equal(layer.className, 'tl-sparks');
	assert.equal(layer.attrs['aria-hidden'], 'true');
	assert.equal(layer.children.filter((k) => k.className === 'tl-spark').length, 14);
	assert.equal(layer.children[0].className, 'tl-spark-wave');
	assert.deepEqual(propsOf(d.log).sort(), ['opacity', 'transform']);
	assert.ok(d.log.every((a) => a.opts.fill === 'backwards'), 'einmalig, kein Endzustand');
	assert.equal(sparks(null), 0);
	d = fakeDom();
	const body = { kids: [], append: (c) => body.kids.push(c) };
	const doc = { ...d.doc, body, defaultView: { innerHeight: 844 } };
	assert.equal(confetti(doc), CONFETTI_MS);
	assert.equal(body.kids[0].className, 'tl-confetti');
	assert.equal(body.kids[0].children.length, 44);
	assert.deepEqual(propsOf(d.log).filter((k) => k !== 'offset').sort(), ['opacity', 'transform']);
	assert.ok(d.log.every((a) => a.opts.duration + a.opts.delay < CONFETTI_MS), 'alles fällt, bevor die Ebene verschwindet');
	assert.equal(confetti({}), 0, 'ohne Seite nichts');
});

test('M2 C1 c: Zeilen 50 ms versetzt, D6 c: Fläche gleitet 320 ms, D5 c: Segment grün, dann das nächste', () => {
	let d = fakeDom();
	const rows = [0, 1, 2].map(() => d.doc.createElement('p'));
	assert.equal(staggerIn(rows), 2 * ENTER_STEP + 250);
	assert.deepEqual(d.log.map((a) => a.opts.delay), [0, 50, 100]);
	assert.ok(d.log.every((a) => a.opts.fill === 'backwards'));
	d = fakeDom();
	const a = { dataset: {}, getBoundingClientRect: () => ({ left: 3, top: 3, width: 60, height: 44 }) };
	const b = { dataset: {}, getBoundingClientRect: () => ({ left: 66, top: 3, width: 60, height: 44 }) };
	assert.equal(glideBetween(d.host, a, b), GLIDE_MS);
	assert.equal(GLIDE_MS, 320);
	assert.equal(d.log[0].frames[0].transform, 'translate(-63px, 0px) scale(1, 1)');
	assert.equal(d.log[0].opts.easing, 'cubic-bezier(0.77, 0, 0.175, 1)', '--ease-in-out');
	assert.ok('glide' in b.dataset, 'neues Feld zeigt seine Tönung erst am Ende');
	assert.equal(glideBetween(d.host, a, a), 0, 'gleiches Feld: nichts');
	const glows = [];
	const seg = (name) => ({ name, offsetWidth: 1, style: { setProperty() {} }, classList: { add: (...c) => glows.push(`${name}:${c.join(' ')}`), remove() {} } });
	const later = [];
	assert.equal(segmentGlow(seg('fertig'), seg('naechstes'), { schedule: (f, ms) => later.push([f, ms]) }), 2 * SEG_GLOW_MS);
	assert.deepEqual(glows, ['fertig:tl-glow tl-glow--ok']);
	assert.equal(later[0][1], 450);
	later[0][0]();
	assert.deepEqual(glows.at(-1), 'naechstes:tl-glow tl-glow--primary');
	assert.equal(segmentGlow(seg('letztes'), null), SEG_GLOW_MS, 'ohne offenen Schritt danach nur das fertige');
	assert.equal(REST_END_MS, 600);
	assert.equal(TIMER_GLOW_MS, 1000);
});

test('M2 reduziert: Endzustand sofort, Leuchten höchstens als kurzer Schein', () => {
	globalThis.matchMedia = () => ({ matches: true });
	try {
		const d = fakeDom();
		assert.equal(flipSet(d.host), 0, 'Satz: nur die Farbe wechselt');
		assert.equal(coinIn(d.host), 0, 'Medaille steht');
		assert.equal(drawIcon({ querySelectorAll: () => [d.doc.createElement('path')] }), 0);
		assert.equal(staggerIn([d.doc.createElement('p')]), 0);
		assert.equal(glideBetween(d.host, {}, {}), 0, 'Segment springt');
		assert.equal(segmentGlow(d.host, d.host), 0, 'Schritt: nur die Farbe wechselt');
		pressWave(d.host, {});
		assert.equal(d.log.length, 0, 'keine Welle, kein Kreis, kein Zeichnen');
		assert.ok(d.classes.has('tl-glow'), 'Starten/Speichern: nur ein kurzer Schein');
		d.classes.clear();
		assert.equal(recordShine(d.host, null), 400, 'Bestwert: kurzer Schein (CSS kürzt auf 400 ms)');
		assert.ok(d.classes.has('tl-glow--record'));
		assert.equal(d.log.length, 0);
	} finally {
		delete globalThis.matchMedia;
	}
});

test('Licht nach dem Öffnen weicht: ein späterer Moment beendet es sofort statt zu warten', () => {
	const log = [], q = [];
	const m = createMoments({ schedule: (f, ms) => { q.push({ f, ms }); return q.length; }, cancel: (t) => { q[t - 1].off = true; } });
	m.add({ kind: 'licht', yields: true, play: () => { log.push('licht'); return 1300; }, end: () => log.push('licht aus') });
	q[0].f();
	m.add({ kind: 'jahr', play: () => { log.push('jahr'); return 300; } });
	assert.equal(q[1].off, true);
	assert.equal(q[2].ms, 0);
	q[2].f();
	assert.deepEqual(log, ['licht', 'licht aus', 'jahr']);
	m.add({ kind: 'gewicht', play: () => log.push('gewicht') });
	assert.equal(q.length, 4, 'ein gewöhnlicher Moment läuft zu Ende');
});

test('M2 Einheit: Moment je Leuchten, kein Breiten-Übergang, Fortschritt über scaleX, Stepper ohne Bewegung', () => {
	const page = einheitSource();
	assert.ok(!/seg-done|class:flash/.test(page), 'altes Aufleuchten (scaleY) ersetzt durch D5 c');
	assert.match(page, /style:transform="scaleX\(\{p\.frac\}\)"/);
	for (const kind of ['bestwert', 'schritt', 'timer', 'pause']) assert.match(page, new RegExp(`kind: '${kind}'`), `Moment ${kind}`);
	assert.match(page, /startTransition\(stepIndexOf\(it\), was, feier\)/, 'Bestwert schließt den Schritt: nur der Satz leuchtet');
	assert.match(page, /startTransition\(stepIndexOf\(it\), false, !!dial\)/, 'Timer schließt den Schritt: nur der Ring leuchtet (ohne Ring im Bild das Segment)');
	assert.match(page, /if \(dial\) moments\.add\(\{ kind: 'timer'/, 'Ring-Moment nur, wenn der Ring gerendert ist');
	assert.match(page, /liveFeier\(/, 'Bestwert live hinter Schalter, J3 und Meiden');
	assert.ok(!/width:\{s\.rest/.test(page), 'Pausenbalken über scaleX');
	for (const f of ['lib/Stepper.svelte', 'lib/NumStepper.svelte']) assert.ok(!/flipSet|pressWave|glowOnce|animate\(/.test(readFileSync(join(SRC, f), 'utf8')), `${f}: E2 a, Stepper bleiben sofort`);
});

test('BAUST-01: countUp behält den Textknoten von Svelte im DOM; ein inzwischen neu gesetzter Wert bleibt stehen', () => {
	const frames = [];
	globalThis.requestAnimationFrame = (f) => frames.push(f);
	globalThis.cancelAnimationFrame = () => {};
	const el = () => ({ attrs: {}, className: '', kids: [], text: '', setAttribute(k, v) { this.attrs[k] = v; }, append(c) { this.kids.push(c); c.parent = this; }, set textContent(v) { this.text = v; }, get textContent() { return this.text; } });
	const make = (value) => {
		const text = { nodeType: 3, data: value, parent: null };
		const node = { ownerDocument: { createElement: el }, childNodes: [text], get firstChild() { return this.childNodes[0]; }, replaceChildren(...c) { this.childNodes = c; for (const k of c) k.parent = k.parent || this; if (c.length === 1) c[0].parent = this; } };
		text.parent = node;
		return { node, text };
	};
	try {
		const a = make('150');
		countUp(a.node, { to: 150, ms: 100 });
		assert.equal(a.text.data, '0');
		assert.equal(a.node.childNodes[0].kids[0], a.text, 'umgehängt, nicht ersetzt');
		frames.shift()(1000);
		frames.shift()(1050);
		assert.ok(Number(a.text.data) > 0 && Number(a.text.data) < 150);
		frames.shift()(1100);
		assert.deepEqual(a.node.childNodes, [a.text], 'am Ende wieder einziges Kind');
		assert.equal(a.text.data, '150');
		const b = make('150');
		countUp(b.node, { to: 150, ms: 100 });
		frames.shift()(1000);
		b.text.data = '30'; // Svelte schreibt mitten im Zählen einen neuen Wert
		frames.shift()(1050);
		assert.equal(b.text.data, '30');
		assert.deepEqual(b.node.childNodes, [b.text]);
		assert.equal(frames.length, 0);
	} finally {
		delete globalThis.requestAnimationFrame;
		delete globalThis.cancelAnimationFrame;
	}
});
