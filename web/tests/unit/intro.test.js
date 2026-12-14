// Startanimation „Glut“ (src/lib/intro.js): steht wörtlich in app.html, entscheidet richtig, hält die Bewegungsregeln.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { INTRO_STYLE, INTRO_HEAD, INTRO_BODY, INTRO_ID, INTRO_KEY, INTRO_MS, INTRO_SAFETY_MS, INTRO_LOADING, INTRO_READY, INTRO_STEP, introTrack } from '../../src/lib/intro.js';
import { BOOT } from '../../src/lib/appearanceBoot.js';

const html = readFileSync(new URL('../../src/app.html', import.meta.url), 'utf8');
const icon = readFileSync(new URL('../../../design/logo/a-app-icon.svg', import.meta.url), 'utf8');

test('steht wörtlich in app.html: Stil und Entscheidung im Kopf nach der Darstellung, Fläche nach dem Svelte-Ziel', () => {
	assert.ok(html.includes(`<style>${INTRO_STYLE}</style>`));
	assert.ok(html.includes(`<script>${INTRO_HEAD}</script>`));
	assert.ok(html.includes(INTRO_BODY));
	assert.ok(html.indexOf(INTRO_HEAD) > html.indexOf(BOOT), 'nach dem Startskript der Darstellung');
	assert.ok(html.indexOf(INTRO_HEAD) < html.indexOf('%sveltekit.head%'));
	assert.ok(html.indexOf(INTRO_BODY) > html.indexOf('%sveltekit.body%</div>'), 'außerhalb des Svelte-Ziels');
	assert.ok(html.indexOf(INTRO_BODY) < html.indexOf('</body>'));
});

test('Bildmarke und Farben wie das App-Icon und das Startbild (Studio dunkel, 30 % der kurzen Kante)', () => {
	for (const m of icon.matchAll(/<rect x="[^"]+"[^>]*\/>/g)) assert.ok(INTRO_BODY.includes(m[0]), m[0]);
	assert.ok(INTRO_BODY.includes('<path d="M328 512H404L452 400L528 640L580 512H696" stroke="#f7f7f7" stroke-width="56" fill="none" stroke-linecap="butt"'));
	assert.ok(icon.includes('d="M328 512H404L452 400L528 640L580 512H696"'), 'gleiche Linie wie das App-Icon');
	assert.ok(INTRO_BODY.includes('viewBox="168 352 688 320"'), 'Ausschnitt = MARK_BOX');
	assert.match(INTRO_STYLE, /background:#141413/);
	assert.match(INTRO_STYLE, /#tl-intro \.m\{[^}]*width:calc\(30\*var\(--u\)\)/);
	assert.match(INTRO_STYLE, /#tl-intro\{display:none;--u:var\(--tl-intro-u,1vmin\);--dy:var\(--tl-intro-dy,0px\)\}/);
	assert.doesNotMatch(INTRO_STYLE.replace('--tl-intro-u,1vmin', ''), /vmin/, 'alle Maße über --u');
});

test('Linie mit geradem Ende vor den Scheiben, Puls darunter', () => {
	const mark = INTRO_BODY.match(/<svg class="m"[\s\S]*?<\/svg>/)[0];
	const line = mark.indexOf('<path d="M328 512H404');
	const plates = mark.indexOf('<g fill="#f97d14">');
	assert.ok(line > 0 && plates > line, 'weiße Linie vor (unter) den Scheiben');
	for (const m of mark.matchAll(/<path class="r [^"]*"/g)) assert.ok(mark.indexOf(m[0]) < plates, 'Puls auch darunter');
});

test('mit Wortmarke VALO wie Wordmark.svelte', () => {
	const wm = readFileSync(new URL('../../src/lib/Wordmark.svelte', import.meta.url), 'utf8').match(/const D = '([^']+)'/)[1];
	assert.ok(INTRO_BODY.includes(`<svg class="w" viewBox="0 -700 1850 700"><path fill="#f7f7f7" d="${wm}"/>`));
});

function head({ standalone = false, iosStandalone, seen = false, storageThrows = false, screen = { width: 393, height: 852 }, inner = [393, 852], theme = '#fcfcfc' } = {}) {
	const attrs = new Map();
	const style = new Map();
	const meta = theme === null ? null : { content: theme };
	const store = new Map(seen ? [[INTRO_KEY, '1']] : []);
	const win = {
		matchMedia: (q) => { assert.equal(q, '(display-mode: standalone)'); return { matches: standalone }; },
		navigator: iosStandalone === undefined ? {} : { standalone: iosStandalone },
		screen,
		innerWidth: inner[0],
		innerHeight: inner[1],
		sessionStorage: storageThrows
			? { getItem() { throw new Error('blockiert'); } }
			: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
	};
	const document = {
		querySelector: (q) => { assert.equal(q, 'meta[name=theme-color]'); return meta; },
		documentElement: { setAttribute: (k, v) => attrs.set(k, v), style: { setProperty: (k, v) => style.set(k, v) } }
	};
	vm.runInContext(INTRO_HEAD, vm.createContext({ window: win, document }));
	return { shown: attrs.has('data-intro'), store, attrs, style, meta };
}

test('nur in der installierten Web-App und einmal je Sitzung', () => {
	assert.equal(head().shown, false, 'Browser-Tab');
	assert.equal(head({ iosStandalone: false }).shown, false);
	const a = head({ standalone: true });
	assert.equal(a.shown, true);
	assert.equal(a.store.get(INTRO_KEY), '1');
	assert.equal(head({ iosStandalone: true }).shown, true, 'iOS Home-Bildschirm');
	assert.equal(head({ standalone: true, seen: true }).shown, false, 'Neuladen in derselben Sitzung');
	assert.equal(head({ standalone: true, storageThrows: true }).shown, false, 'Speicher gesperrt: lieber nichts');
});

function body(shown, { theme = '#141413', before = '#fcfcfc' } = {}) {
	const listeners = {};
	const timers = [];
	let removed = false;
	const attrs = new Map(shown ? [['data-intro', before]] : []);
	const style = new Map([['--tl-intro-u', '3.93px'], ['--tl-intro-dy', '-29.5px']]);
	const meta = { content: theme };
	const span = { textContent: INTRO_LOADING };
	const el = { remove: () => { removed = true; }, addEventListener: (t, f) => { listeners[t] = f; }, querySelector: (q) => { assert.equal(q, 'span'); return span; } };
	const win = {};
	const ctx = vm.createContext({
		window: win,
		document: {
			getElementById: (id) => { assert.equal(id, INTRO_ID); return el; },
			querySelector: (q) => { assert.equal(q, 'meta[name=theme-color]'); return meta; },
			documentElement: {
				hasAttribute: (k) => attrs.has(k),
				getAttribute: (k) => attrs.get(k) ?? null,
				removeAttribute: (k) => attrs.delete(k),
				style: { removeProperty: (k) => style.delete(k) }
			}
		},
		setTimeout: (f, ms) => timers.push({ f, ms })
	});
	vm.runInContext(INTRO_BODY.match(/<script>([\s\S]*)<\/script>/)[1], ctx);
	return { el, win, span, listeners, timers, removed: () => removed, attrs, style, meta };
}

test('räumt auf: sofort ohne Anzeige, sonst nach dem Ausblenden, beim Antippen und spätestens nach dem Sicherheits-Timer', () => {
	const off = body(false);
	assert.ok(off.removed());
	assert.equal(off.timers.length, 0);
	assert.equal(off.win.__tlIntro, undefined);

	const on = body(true);
	assert.ok(!on.removed());
	on.listeners.animationend({ animationName: 'tl-intro-run', target: on.el });
	assert.ok(!on.removed(), 'nur das Ausblenden der Fläche beendet');
	on.listeners.animationend({ animationName: 'tl-intro-out', target: {} });
	assert.ok(!on.removed(), 'nicht das Ausblenden eines Kinds');
	on.listeners.animationend({ animationName: 'tl-intro-out', target: on.el });
	assert.ok(on.removed());
	assert.ok(!on.attrs.has('data-intro'));
	assert.equal(on.win.__tlIntro, undefined);

	const tap = body(true);
	tap.listeners.pointerdown();
	assert.ok(tap.removed());

	const late = body(true);
	assert.deepEqual(late.timers.map((t) => t.ms), [INTRO_SAFETY_MS]);
	assert.ok(INTRO_SAFETY_MS > INTRO_MS);
	late.timers[0].f();
	assert.ok(late.removed());
});

test('steht wie das Startbild: Mitte des Bildschirms, Maß der kurzen Kante, Statusleiste dunkel', () => {
	// iPhone 15, Statusleiste „default“: Fenster 59 pt niedriger als der Bildschirm, Mitte 29,5 pt höher
	const a = head({ standalone: true, inner: [393, 793] });
	assert.equal(a.style.get('--tl-intro-dy'), '-29.5px');
	assert.equal(a.style.get('--tl-intro-u'), '3.93px');
	assert.equal(a.meta.content, '#141413', 'Statusleiste wie das Startbild');
	assert.equal(a.attrs.get('data-intro'), '#fcfcfc', 'bisherige Farbe gemerkt');

	// Fenster = Bildschirm (Statusleiste über dem Inhalt): nichts zu verschieben
	assert.equal(head({ standalone: true }).style.get('--tl-intro-dy'), '0px');
	// Querformat (iPad): Bildschirm meldet Hochformat-Maße
	const q = head({ standalone: true, screen: { width: 820, height: 1180 }, inner: [1180, 796] });
	assert.equal(q.style.get('--tl-intro-dy'), '-12px');
	assert.equal(q.style.get('--tl-intro-u'), '8.2px');
	// Fenster passt nicht zum Bildschirm (geteilte Ansicht, Zoom): Fenstermitte und vmin
	assert.equal(head({ standalone: true, inner: [320, 700] }).style.size, 0);
	assert.equal(head({ standalone: true, inner: [393, 600] }).style.size, 0);
	// ohne Anzeige nichts angefasst; ohne Meta kein Fehler
	const off = head({ inner: [393, 793] });
	assert.equal(off.meta.content, '#fcfcfc');
	assert.equal(off.style.size, 0);
	assert.equal(head({ standalone: true, theme: null }).shown, true);

	// Aufräumen: Farbe der Darstellung zurück, Maße weg
	const b = body(true);
	b.listeners.pointerdown();
	assert.equal(b.meta.content, '#fcfcfc');
	assert.equal(b.style.size, 0);
	// hat die Darstellung inzwischen selbst umgefärbt, bleibt ihre Farbe
	const c = body(true, { theme: '#0c0d19' });
	c.listeners.pointerdown();
	assert.equal(c.meta.content, '#0c0d19');
});

test('Ladezeile nennt den zuletzt begonnenen offenen Schritt, ohne offenen „Bereit“', async () => {
	assert.ok(INTRO_BODY.includes(`<span>${INTRO_LOADING}</span>`));
	const b = body(true);
	const f = b.win.__tlIntro;
	f(INTRO_STEP.auth, true);
	assert.equal(b.span.textContent, INTRO_STEP.auth);
	f(INTRO_STEP.plan, true);
	assert.equal(b.span.textContent, INTRO_STEP.plan);
	f(INTRO_STEP.plan, false);
	assert.equal(b.span.textContent, INTRO_STEP.auth);
	f(INTRO_STEP.auth, false);
	assert.equal(b.span.textContent, INTRO_READY);

	// introTrack meldet an und ab, gibt das Versprechen unverändert zurück; ohne Animation wirkungslos
	const calls = [];
	globalThis.window = { __tlIntro: (l, o) => calls.push([l, o]) };
	try {
		let done;
		const p = new Promise((r) => (done = r));
		assert.equal(introTrack(INTRO_STEP.sync, p), p);
		assert.deepEqual(calls, [[INTRO_STEP.sync, true]]);
		done(1);
		await p;
		await new Promise((r) => setTimeout(r));
		assert.deepEqual(calls, [[INTRO_STEP.sync, true], [INTRO_STEP.sync, false]]);
		const q = Promise.reject(new Error('x'));
		q.catch(() => {});
		introTrack(INTRO_STEP.auth, q);
		await new Promise((r) => setTimeout(r));
		assert.deepEqual(calls.at(-1), [INTRO_STEP.auth, false], 'auch bei Fehler ab');
		globalThis.window = {};
		assert.equal(introTrack('x', 5), 5);
	} finally {
		delete globalThis.window;
	}
});

test('Bewegungsregeln: nur transform, opacity, stroke-dashoffset; einmalig mit backwards; reduziert nur Ausblenden', () => {
	const allowed = new Set(['transform', 'opacity', 'stroke-dashoffset', 'animation-timing-function']);
	const frames = [...INTRO_STYLE.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)];
	assert.deepEqual(frames.map((m) => m[1]), ['tl-intro-out', 'tl-intro-in', 'tl-intro-up', 'tl-intro-amb', 'tl-intro-mark', 'tl-intro-run', 'tl-intro-flash', 'tl-intro-bar']);
	for (const m of frames) {
		const props = [...m[2].matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
		assert.deepEqual(props.filter((x) => !allowed.has(x)), [], m[1]);
	}
	assert.doesNotMatch(INTRO_STYLE, /infinite|iteration|forwards|\bboth\b|transition/);
	const anims = [...INTRO_STYLE.matchAll(/animation:([^;}]+)/g)].map((m) => m[1]);
	assert.ok(anims.length >= 4);
	for (const a of anims) assert.ok(a === 'none!important' || /backwards$/.test(a), a);
	// Ende = natürlicher Zustand der Fläche: unsichtbar, auch wenn das Entfernen ausbliebe
	assert.match(INTRO_STYLE, /\[data-intro\] #tl-intro\{[^}]*opacity:0;/);
	const reduced = INTRO_STYLE.match(/@media \(prefers-reduced-motion:reduce\)\{(.*)\}$/)[1];
	assert.match(reduced, /animation:tl-intro-out [^;]*backwards/);
	assert.match(reduced, /#tl-intro \*\{animation:none!important\}/);
	// Dauer: Ausblenden endet bei INTRO_MS
	const out = INTRO_STYLE.match(/animation:tl-intro-out ([\d.]+)s ease-in ([\d.]+)s/);
	assert.equal(Math.round((Number(out[1]) + Number(out[2])) * 1000), INTRO_MS);
	// Licht und Schatten: feste Ebenen, keine Filter, die je Bild neu rechnen
	assert.doesNotMatch(INTRO_STYLE + INTRO_BODY, /filter|blur|box-shadow/);
});

test('für Screenreader unsichtbar, fängt keine Fokus', () => {
	assert.match(INTRO_BODY, /^<div id="tl-intro" aria-hidden="true">/);
	assert.equal(INTRO_BODY.match(/<div id="tl-intro"/g).length, 1);
	assert.doesNotMatch(INTRO_BODY, /tabindex|<button|<a /);
});
