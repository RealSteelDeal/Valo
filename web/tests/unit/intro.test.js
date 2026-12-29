// Startanimation „Glut“ (src/lib/intro.js): steht wörtlich in app.html, entscheidet richtig, hält die Bewegungsregeln.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { INTRO_STYLE, INTRO_HEAD, INTRO_BODY, INTRO_ID, INTRO_KEY, INTRO_MIN_MS, INTRO_READ_MS, INTRO_SHOW_MS, INTRO_MAX_MS, INTRO_OUT_MS, INTRO_LOADING, INTRO_READY, INTRO_STEP, INTRO_BRIDGE, INTRO_NATIVE_U, INTRO_WAIT_MS, introTrack, introBooted } from '../../src/lib/intro.js';
import { IOS_SPLASH, iosSplashMark } from '../../scripts/brand/assets.mjs';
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

function head({ standalone = false, iosStandalone, seen = false, storageThrows = false, screen = { width: 393, height: 852 }, inner = [393, 852], theme = '#fcfcfc', app = false } = {}) {
	const attrs = new Map();
	const style = new Map();
	const meta = theme === null ? null : { content: theme };
	const store = new Map(seen ? [[INTRO_KEY, '1']] : []);
	const win = {
		matchMedia: (q) => { assert.equal(q, '(display-mode: standalone)'); return { matches: standalone }; },
		navigator: iosStandalone === undefined ? {} : { standalone: iosStandalone },
		...(app && { webkit: { messageHandlers: { [INTRO_BRIDGE]: {} } } }),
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
	assert.equal(head({ app: true }).shown, true, 'iPhone-App');
	assert.equal(head({ app: true, seen: true }).shown, false, 'iPhone-App, Neuladen in derselben Sitzung');
	assert.equal(head({ standalone: true }).attrs.has('data-intro-wait'), false, 'nur die iPhone-App wartet auf ihr Startbild');
});

function body(shown, { theme = '#141413', before = '#fcfcfc', app = false } = {}) {
	const listeners = {};
	let timers = [];
	let id = 0;
	let now = 1000;
	let removed = false;
	const classes = new Set();
	const attrs = new Map(shown ? [['data-intro', before], ...(app ? [['data-intro-wait', '']] : [])] : []);
	const posted = [];
	let frames = [];
	const style = new Map([['--tl-intro-u', '3.93px'], ['--tl-intro-dy', '-29.5px']]);
	const meta = { content: theme };
	const span = { textContent: INTRO_LOADING, className: '' };
	const bar = { style: {} };
	const el = {
		remove: () => { removed = true; },
		addEventListener: (t, f) => { listeners[t] = f; },
		classList: { add: (c) => classes.add(c) },
		querySelector: (q) => { assert.ok(q === 'span' || q === 'i', q); return q === 'span' ? span : bar; }
	};
	const win = { requestAnimationFrame: (f) => frames.push(f) };
	if (app) win.webkit = { messageHandlers: { [INTRO_BRIDGE]: { postMessage: (m) => posted.push(m) } } };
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
		Date: { now: () => now },
		setTimeout: (f, ms) => { timers.push({ id: ++id, f, at: now + ms, ms }); return id; },
		clearTimeout: (k) => { timers = timers.filter((t) => t.id !== k); }
	});
	vm.runInContext(INTRO_BODY.match(/<script>([\s\S]*)<\/script>/)[1], ctx);
	/** Uhr vorstellen und fällige Timer der Reihe nach ausführen. */
	const advance = (ms) => {
		const end = now + ms;
		for (;;) {
			const next = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
			if (!next) break;
			timers = timers.filter((t) => t !== next);
			now = next.at;
			next.f();
		}
		now = end;
	};
	/** Ein Bild `ms` nach dem vorigen. */
	const frame = (ms = 16) => { advance(ms); const run = frames; frames = []; run.forEach((f) => f(now)); };
	return { posted, frame, el, win, span, bar, listeners, timers: () => timers, advance, fading: () => classes.has('o'), removed: () => removed, attrs, style, meta };
}

test('räumt auf: sofort ohne Anzeige, sonst nach dem Ausblenden, beim Antippen und spätestens nach dem Sicherheits-Timer', () => {
	const off = body(false);
	assert.ok(off.removed());
	assert.equal(off.timers().length, 0);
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

	// bleibt animationend aus, entfernt ein Timer die Fläche nach dem Ausblenden
	const late = body(true);
	late.win.__tlIntro(INTRO_LOADING, false);
	late.advance(INTRO_MIN_MS);
	assert.ok(late.fading());
	assert.ok(!late.removed());
	late.advance(INTRO_OUT_MS + 150);
	assert.ok(late.removed());
});

test('bleibt stehen, bis die App bereit ist: jeder Schritt der Reihe nach lesbar, frühestens MIN, spätestens MAX', () => {
	// Start aus dem Cache (iPhone, 14. 12. 2026): alle Schritte sind nach 200 ms fertig – trotzdem steht jeder der Reihe
	// nach INTRO_READ_MS lang da, sobald die Zeile lesbar ist, dann „Bereit“
	const fast = body(true);
	const f = fast.win.__tlIntro;
	fast.advance(50);
	f(INTRO_STEP.auth, true);
	f(INTRO_STEP.sync, true);
	fast.advance(10);
	f(INTRO_STEP.auth, false);
	f(INTRO_STEP.sync, false);
	f(INTRO_STEP.plan, true);
	f(INTRO_LOADING, false);
	fast.advance(140);
	f(INTRO_STEP.plan, false);
	assert.equal(fast.span.textContent, INTRO_LOADING, 'noch nicht lesbar: nichts wechselt');
	const seen = [];
	let at = INTRO_SHOW_MS;
	fast.advance(at - 200);
	for (const label of [INTRO_STEP.auth, INTRO_STEP.sync, INTRO_STEP.plan, INTRO_READY]) {
		assert.equal(fast.span.textContent, label, `${label} ab ${at} ms`);
		seen.push([fast.span.className, fast.bar.style.transform]);
		fast.advance(INTRO_READ_MS - 1);
		assert.equal(fast.span.textContent, label, `${label} lesbar`);
		assert.ok(!fast.fading());
		fast.advance(1);
		at += INTRO_READ_MS;
	}
	assert.ok(fast.fading(), 'nach „Bereit“ ausgeblendet');
	assert.deepEqual(seen, [['k1', 'scaleX(0.25)'], ['k0', 'scaleX(0.5)'], ['k1', 'scaleX(0.75)'], ['k0 y', 'scaleX(1)']], 'jeder Wechsel steigt neu auf, Balken wächst');

	// gar kein Schritt: „Bereit“, ausgeblendet frühestens nach INTRO_MIN_MS
	const none = body(true);
	none.win.__tlIntro(INTRO_LOADING, false);
	none.advance(INTRO_MIN_MS - 1);
	assert.equal(none.span.textContent, INTRO_READY);
	assert.ok(!none.fading());
	none.advance(1);
	assert.ok(none.fading());

	// Schritt läuft länger: bleibt stehen, bis er fertig ist, dann der nächste
	const slow = body(true);
	const g = slow.win.__tlIntro;
	g(INTRO_STEP.auth, true);
	g(INTRO_STEP.plan, true);
	g(INTRO_LOADING, false);
	slow.advance(2000);
	assert.equal(slow.span.textContent, INTRO_STEP.auth);
	g(INTRO_STEP.plan, false);
	assert.equal(slow.span.textContent, INTRO_STEP.auth, 'nie zurück, nie übersprungen');
	g(INTRO_STEP.auth, false);
	assert.equal(slow.span.textContent, INTRO_STEP.plan);
	slow.advance(INTRO_READ_MS);
	assert.equal(slow.span.textContent, INTRO_READY);
	slow.advance(INTRO_READ_MS - 1);
	assert.ok(!slow.fading(), '„Bereit“ lesbar');
	slow.advance(1);
	assert.ok(slow.fading());

	// ohne Meldung des Layouts bzw. bei hängendem Schritt: spätestens INTRO_MAX_MS
	const stuck = body(true);
	stuck.win.__tlIntro(INTRO_STEP.sync, true);
	stuck.advance(INTRO_MAX_MS - 1);
	assert.ok(!stuck.fading());
	stuck.advance(1);
	assert.ok(stuck.fading());
	assert.ok(INTRO_SHOW_MS + 4 * INTRO_READ_MS < INTRO_MAX_MS, 'drei Schritte und „Bereit“ passen hinein');
	assert.ok(INTRO_MIN_MS < INTRO_MAX_MS && INTRO_READ_MS < INTRO_MIN_MS);
});

test('iPhone-App: steht im ersten Bild, bis die App das Startbild weggenommen hat und die Bilder flüssig kommen', () => {
	const a = body(true, { app: true });
	a.frame();
	assert.deepEqual(a.posted, [], 'erster Frame: noch nicht gezeichnet');
	a.frame();
	assert.deepEqual(a.posted, ['shown']);
	a.win.__tlIntro(INTRO_LOADING, false);
	a.advance(INTRO_MAX_MS + 500);
	assert.ok(a.attrs.has('data-intro-wait') && !a.fading(), 'die Uhr steht, solange das Startbild darüber liegt');
	a.win.__tlIntroGo();
	a.frame();
	a.frame(300);
	assert.ok(a.attrs.has('data-intro-wait'), 'die App rechnet noch: weiter warten');
	a.frame(16);
	assert.ok(!a.attrs.has('data-intro-wait'), 'läuft los');
	a.advance(INTRO_MIN_MS - 1);
	assert.ok(!a.fading());
	assert.deepEqual(a.posted, ['shown']);
	a.advance(1);
	assert.ok(a.fading());
	assert.deepEqual(a.posted, ['shown', 'done'], 'Statusleiste zurück, sobald sie ausblendet');
	a.advance(INTRO_OUT_MS + 150);
	assert.ok(a.removed());
	assert.equal(a.win.__tlIntroGo, undefined);
	assert.deepEqual(a.posted, ['shown', 'done'], 'nur einmal');

	// ruckelt es durchgehend, läuft sie nach 20 Bildern trotzdem
	const jerky = body(true, { app: true });
	jerky.win.__tlIntroGo();
	for (let i = 0; i < 21; i++) jerky.frame(80);
	assert.ok(!jerky.attrs.has('data-intro-wait'));

	// weder Bilder noch Antwort der App (im Hintergrund gestartet): räumt sich selbst weg, ein später Frame stört nicht
	const late = body(true, { app: true });
	late.advance(INTRO_WAIT_MS + INTRO_MAX_MS + INTRO_OUT_MS + 150);
	assert.ok(late.removed());
	assert.ok(!late.attrs.has('data-intro-wait'));
	late.frame();
	late.frame();
	assert.deepEqual(late.posted, ['shown', 'done']);
	assert.equal(late.timers().length, 0);

	// Neuladen in derselben Sitzung: keine Animation, aber beides gemeldet
	const again = body(false, { app: true });
	again.frame();
	again.frame();
	assert.deepEqual(again.posted, ['shown', 'done']);
	const web = body(true);
	assert.deepEqual([web.posted, web.win.__tlIntroGo], [[], undefined], 'Web-App meldet nichts und wartet nicht');
	assert.match(INTRO_STYLE, /\[data-intro-wait\] #tl-intro \*\{animation-play-state:paused!important\}/);
});

test('iPhone-App: Maß wie das Startbild (Quadrat, das den Bildschirm füllt), Gegenstück in Swift', () => {
	const a = head({ app: true });
	assert.equal(a.style.get('--tl-intro-u'), INTRO_NATIVE_U);
	assert.equal(a.style.has('--tl-intro-dy'), false, 'WebView deckt den ganzen Bildschirm');
	assert.equal(a.attrs.get('data-intro'), '#fcfcfc');
	const per = Number(INTRO_NATIVE_U.match(/^max\(([\d.]+)vw,\1vh\)$/)[1]);
	for (const [w, h] of [[390, 844], [375, 667], [440, 956], [820, 1180], [1180, 820]]) {
		const splash = (iosSplashMark() / IOS_SPLASH.size) * Math.max(w, h);
		assert.ok(Math.abs((30 * per * Math.max(w, h)) / 100 - splash) < 0.05, `${w} × ${h}`);
	}
	const ios = (f) => readFileSync(new URL(`../../ios/App/App/${f}`, import.meta.url), 'utf8');
	const swift = ios('MainViewController.swift');
	assert.ok(swift.includes(`static let channel = "${INTRO_BRIDGE}"`));
	for (const m of ['shown', 'done']) assert.ok(swift.includes(`case "${m}":`), m);
	assert.ok(swift.includes('window.__tlIntroGo()'));
	assert.match(ios('Info.plist'), /<key>UIStatusBarStyle<\/key>\s*<string>UIStatusBarStyleLightContent</);
	assert.match(ios('Base.lproj/LaunchScreen.storyboard'), /contentMode="scaleAspectFill"[^>]*image="Splash"/);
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

test('Ladezeile nennt die Schritte in fester Reihenfolge, ohne offenen „Bereit“', async () => {
	assert.ok(INTRO_BODY.includes(`<span>${INTRO_LOADING}</span>`));
	const b = body(true);
	const f = b.win.__tlIntro;
	f(INTRO_STEP.plan, true);
	f(INTRO_STEP.auth, true);
	f(INTRO_STEP.auth, true);
	b.advance(INTRO_SHOW_MS);
	assert.equal(b.span.textContent, INTRO_STEP.auth, 'Anmeldung zuerst, auch wenn die Startseite früher meldet');
	f(INTRO_STEP.sync, true);
	f(INTRO_STEP.auth, false);
	f(INTRO_STEP.sync, false);
	b.advance(INTRO_READ_MS);
	assert.equal(b.span.textContent, INTRO_STEP.sync, 'ein später gemeldeter Schritt rückt nach seinem Platz ein');
	b.advance(INTRO_READ_MS);
	assert.equal(b.span.textContent, INTRO_STEP.plan);
	f(INTRO_STEP.plan, false);
	b.advance(INTRO_READ_MS);
	assert.equal(b.span.textContent, INTRO_STEP.plan, 'wartet, bis das Layout seine Schritte gemeldet hat');
	f(INTRO_LOADING, false);
	assert.equal(b.span.textContent, INTRO_READY);
	assert.equal(b.span.className, 'k0 y');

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
		introBooted();
		assert.deepEqual(calls.at(-1), [INTRO_LOADING, false]);
		globalThis.window = {};
		assert.equal(introTrack('x', 5), 5);
		introBooted();
	} finally {
		delete globalThis.window;
	}
});

test('Bewegungsregeln: nur transform, opacity, stroke-dashoffset; einmalig mit backwards; reduziert nur Ausblenden', () => {
	const allowed = new Set(['transform', 'opacity', 'stroke-dashoffset', 'animation-timing-function']);
	const frames = [...INTRO_STYLE.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)];
	assert.deepEqual(frames.map((m) => m[1]), ['tl-intro-out', 'tl-intro-in', 'tl-intro-up', 'tl-intro-k0', 'tl-intro-k1', 'tl-intro-amb', 'tl-intro-mark', 'tl-intro-run', 'tl-intro-flash']);
	for (const m of frames) {
		const props = [...m[2].matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
		assert.deepEqual(props.filter((x) => !allowed.has(x)), [], m[1]);
	}
	assert.doesNotMatch(INTRO_STYLE, /infinite|iteration|forwards|\bboth\b/);
	// einziger Übergang: der Balken der Ladezeile, nur über transform
	assert.deepEqual([...INTRO_STYLE.matchAll(/transition:([a-z-]+)/g)].map((m) => m[1]).filter((p) => p !== 'none'), ['transform']);
	const anims = [...INTRO_STYLE.matchAll(/animation:([^;}]+)/g)].map((m) => m[1]);
	assert.ok(anims.length >= 4);
	for (const a of anims) assert.ok(a === 'none!important' || /backwards$/.test(a), a);
	// Ende = natürlicher Zustand der ausblendenden Fläche: unsichtbar, auch wenn das Entfernen ausbliebe
	assert.match(INTRO_STYLE, /\[data-intro\] #tl-intro\.o\{opacity:0;animation:tl-intro-out [^;}]*backwards\}/);
	const reduced = INTRO_STYLE.match(/@media \(prefers-reduced-motion:reduce\)\{(.*)\}$/)[1];
	assert.match(reduced, /animation:tl-intro-out [^;]*backwards/);
	assert.match(reduced, /#tl-intro \*\{animation:none!important;transition:none!important\}/);
	// Dauer des Ausblendens = INTRO_OUT_MS
	const out = INTRO_STYLE.match(/animation:tl-intro-out ([\d.]+)s ease-in backwards/);
	assert.equal(Math.round(Number(out[1]) * 1000), INTRO_OUT_MS);
	// Licht und Schatten: feste Ebenen, keine Filter, die je Bild neu rechnen
	assert.doesNotMatch(INTRO_STYLE + INTRO_BODY, /filter|blur|box-shadow/);
});

test('für Screenreader unsichtbar, fängt keine Fokus', () => {
	assert.match(INTRO_BODY, /^<div id="tl-intro" aria-hidden="true">/);
	assert.equal(INTRO_BODY.match(/<div id="tl-intro"/g).length, 1);
	assert.doesNotMatch(INTRO_BODY, /tabindex|<button|<a /);
});
