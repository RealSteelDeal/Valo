// Startanimation „Puls“ (src/lib/intro.js): steht wörtlich in app.html, entscheidet richtig, hält die Bewegungsregeln.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { INTRO_STYLE, INTRO_HEAD, INTRO_BODY, INTRO_ID, INTRO_KEY, INTRO_MS, INTRO_SAFETY_MS } from '../../src/lib/intro.js';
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
	assert.ok(INTRO_BODY.includes('d="M320 512H404L452 400L528 640L580 512H704"'));
	assert.ok(INTRO_BODY.includes('viewBox="168 352 688 320"'), 'Ausschnitt = MARK_BOX');
	assert.match(INTRO_STYLE, /background:#141413/);
	assert.match(INTRO_STYLE, /svg\{width:30vmin/);
});

function head({ standalone = false, iosStandalone, seen = false, storageThrows = false } = {}) {
	const attrs = new Map();
	const store = new Map(seen ? [[INTRO_KEY, '1']] : []);
	const win = {
		matchMedia: (q) => { assert.equal(q, '(display-mode: standalone)'); return { matches: standalone }; },
		navigator: iosStandalone === undefined ? {} : { standalone: iosStandalone },
		sessionStorage: storageThrows
			? { getItem() { throw new Error('blockiert'); } }
			: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
	};
	const ctx = vm.createContext({ window: win, document: { documentElement: { setAttribute: (k, v) => attrs.set(k, v) } } });
	vm.runInContext(INTRO_HEAD, ctx);
	return { shown: attrs.has('data-intro'), store };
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

function body(shown) {
	const listeners = {};
	const timers = [];
	let removed = false;
	const attrs = new Set(shown ? ['data-intro'] : []);
	const el = { remove: () => { removed = true; }, addEventListener: (t, f) => { listeners[t] = f; } };
	const ctx = vm.createContext({
		document: {
			getElementById: (id) => { assert.equal(id, INTRO_ID); return el; },
			documentElement: { hasAttribute: (k) => attrs.has(k), removeAttribute: (k) => attrs.delete(k) }
		},
		setTimeout: (f, ms) => timers.push({ f, ms })
	});
	vm.runInContext(INTRO_BODY.match(/<script>([\s\S]*)<\/script>/)[1], ctx);
	return { listeners, timers, removed: () => removed, attrs };
}

test('räumt auf: sofort ohne Anzeige, sonst nach dem Ausblenden, beim Antippen und spätestens nach dem Sicherheits-Timer', () => {
	const off = body(false);
	assert.ok(off.removed());
	assert.equal(off.timers.length, 0);

	const on = body(true);
	assert.ok(!on.removed());
	on.listeners.animationend({ animationName: 'tl-intro-run' });
	assert.ok(!on.removed(), 'nur das Ausblenden der Fläche beendet');
	on.listeners.animationend({ animationName: 'tl-intro-out' });
	assert.ok(on.removed());
	assert.ok(!on.attrs.has('data-intro'));

	const tap = body(true);
	tap.listeners.pointerdown();
	assert.ok(tap.removed());

	const late = body(true);
	assert.deepEqual(late.timers.map((t) => t.ms), [INTRO_SAFETY_MS]);
	assert.ok(INTRO_SAFETY_MS > INTRO_MS);
	late.timers[0].f();
	assert.ok(late.removed());
});

test('Bewegungsregeln: nur transform, opacity, stroke-dashoffset; einmalig mit backwards; reduziert nur Ausblenden', () => {
	const allowed = new Set(['transform', 'opacity', 'stroke-dashoffset', 'animation-timing-function']);
	const frames = [...INTRO_STYLE.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)];
	assert.deepEqual(frames.map((m) => m[1]), ['tl-intro-out', 'tl-intro-mark', 'tl-intro-run']);
	for (const m of frames) {
		const props = [...m[2].matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
		assert.deepEqual(props.filter((x) => !allowed.has(x)), [], m[1]);
	}
	assert.doesNotMatch(INTRO_STYLE, /infinite|iteration|forwards|\bboth\b|transition/);
	const anims = [...INTRO_STYLE.matchAll(/animation:([^;}]+)/g)].map((m) => m[1]);
	assert.ok(anims.length >= 4);
	for (const a of anims) assert.ok(a === 'none' || /backwards$/.test(a), a);
	// Ende = natürlicher Zustand der Fläche: unsichtbar, auch wenn das Entfernen ausbliebe
	assert.match(INTRO_STYLE, /\[data-intro\] #tl-intro\{[^}]*opacity:0;/);
	const reduced = INTRO_STYLE.match(/@media \(prefers-reduced-motion:reduce\)\{(.*)\}$/)[1];
	assert.match(reduced, /animation:tl-intro-out [^;]*backwards/);
	assert.match(reduced, /svg,#tl-intro \.r\{animation:none\}/);
	// Dauer: Ausblenden endet bei INTRO_MS
	const out = INTRO_STYLE.match(/animation:tl-intro-out \.(\d)s ease-in \.(\d)s/);
	assert.equal(Number(out[1]) * 100 + Number(out[2]) * 100, INTRO_MS);
});

test('für Screenreader unsichtbar, fängt keine Fokus', () => {
	assert.match(INTRO_BODY, /^<div id="tl-intro" aria-hidden="true">/);
	assert.doesNotMatch(INTRO_BODY, /tabindex|<button|<a /);
});
