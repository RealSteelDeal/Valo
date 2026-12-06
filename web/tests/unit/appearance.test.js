import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { BOOT, THEME_COLORS } from '../../src/lib/appearanceBoot.js';
import { normalizeAppearance, readAppearance, setMode, setTheme, themePref, appearanceSummary, modePref, resolvedMode, applyNative, modeSummary, themeColor, MODES, MODE_CHOICES, THEMES, THEME_CHOICES, APPEARANCE_KEY } from '../../src/lib/appearance.js';
import { DEVICE_KEYS, clearAccountData, claimDevice } from '../../src/lib/account.js';

const html = readFileSync(new URL('../../src/app.html', import.meta.url), 'utf8');

/** Minimaler Browser für das Startskript: <html>, zwei theme-color-Metas, matchMedia mit umschaltbarem System. */
function browser({ stored, systemDark = false, storageThrows = false, noMatchMedia = false } = {}) {
	const attrs = new Map();
	const meta = (content, media) => {
		const a = new Map([['content', content], ['media', media]]);
		const m = { removed: false, setAttribute: (k, v) => a.set(k, String(v)), getAttribute: (k) => a.get(k) ?? null, removeAttribute: (k) => a.delete(k), remove: () => { m.removed = true; } };
		return m;
	};
	const metas = [meta('#fcfcfc', '(prefers-color-scheme: light)'), meta('#141413', '(prefers-color-scheme: dark)')];
	const listeners = [];
	const mq = { matches: systemDark, addEventListener: (t, f) => listeners.push(f) };
	const events = [];
	const frames = [];
	const doc = {
		documentElement: { setAttribute: (k, v) => attrs.set(k, String(v)), getAttribute: (k) => attrs.get(k) ?? null, hasAttribute: (k) => attrs.has(k), removeAttribute: (k) => attrs.delete(k) },
		querySelectorAll: (sel) => (sel === 'meta[name=theme-color]' ? metas.filter((m) => !m.removed) : [])
	};
	const store = new Map(stored === undefined ? [] : [['tl-appearance', typeof stored === 'string' ? stored : JSON.stringify(stored)]]);
	const win = {
		document: doc,
		localStorage: storageThrows ? { getItem() { throw new Error('blockiert'); } } : { getItem: (k) => store.get(k) ?? null },
		dispatchEvent: (e) => events.push(e.type),
		requestAnimationFrame: (f) => frames.push(f),
		Event: class { constructor(type) { this.type = type; } }
	};
	if (!noMatchMedia) win.matchMedia = (q) => { assert.equal(q, '(prefers-color-scheme: dark)'); return mq; };
	const ctx = vm.createContext({ ...win, window: win });
	ctx.window = ctx;
	vm.runInContext(BOOT, ctx);
	const live = () => metas.filter((m) => !m.removed);
	return {
		ctx, attrs, events,
		metas: live,
		color: () => live()[0]?.getAttribute('content'),
		system(dark) { mq.matches = dark; listeners.forEach((f) => f()); },
		/** Abfrage ändert sich ohne change-Ereignis (WKWebView nach overrideUserInterfaceStyle, nicht garantiert). */
		silent(dark) { mq.matches = dark; },
		flush() { while (frames.length) frames.shift()(); }
	};
}

test('Startskript steht wörtlich in app.html vor %sveltekit.head% und bleibt unter 1 KB', () => {
	assert.ok(html.includes(`<script>${BOOT}</script>`));
	assert.ok(html.indexOf(BOOT) < html.indexOf('%sveltekit.head%'));
	assert.ok(html.indexOf(BOOT) > html.lastIndexOf('name="theme-color"'), 'Metas müssen vor dem Skript stehen');
	assert.ok(new TextEncoder().encode(BOOT).length < 1024);
});

test('Ohne Wahl: Automatisch folgt dem System (hell bzw. dunkel), eine theme-color-Meta ohne media', () => {
	const b = browser();
	assert.equal(b.attrs.get('data-mode'), 'light');
	assert.equal(b.attrs.get('data-theme'), 'studio');
	assert.equal(b.metas().length, 1);
	assert.equal(b.color(), THEME_COLORS.studio.light);
	assert.equal(b.metas()[0].getAttribute('media'), null);
	assert.equal(b.ctx.__tlAppearance.pref(), 'auto');
	assert.ok(!b.attrs.has('data-theme-switching')); // beim Start ist noch nichts gemalt (auch mit angehaltener Uhr)
	const d = browser({ systemDark: true });
	assert.equal(d.attrs.get('data-mode'), 'dark');
	assert.equal(d.color(), THEME_COLORS.studio.dark);
});

test('Hell bzw. Dunkel erzwingen den Modus gegen das System', () => {
	const l = browser({ stored: { v: 1, mode: 'light' }, systemDark: true });
	assert.equal(l.attrs.get('data-mode'), 'light');
	assert.equal(l.color(), '#fcfcfc');
	const d = browser({ stored: { v: 1, mode: 'dark' } });
	assert.equal(d.attrs.get('data-mode'), 'dark');
	assert.equal(d.color(), '#141413');
});

test('Systemwechsel wirkt nur bei Automatisch, live', () => {
	const a = browser();
	a.system(true);
	assert.equal(a.attrs.get('data-mode'), 'dark');
	assert.equal(a.color(), '#141413');
	a.system(false);
	assert.equal(a.attrs.get('data-mode'), 'light');
	const f = browser({ stored: { mode: 'light' } });
	f.system(true);
	assert.equal(f.attrs.get('data-mode'), 'light');
});

test('set() wechselt sofort, meldet „tl-mode“ und schaltet Übergänge für einen Frame ab', () => {
	const b = browser();
	assert.equal(b.ctx.__tlAppearance.set('dark'), 'dark');
	assert.equal(b.attrs.get('data-mode'), 'dark');
	assert.equal(b.ctx.__tlAppearance.pref(), 'dark');
	assert.ok(b.attrs.has('data-theme-switching'));
	b.flush();
	assert.ok(!b.attrs.has('data-theme-switching'));
	assert.deepEqual(b.events, ['tl-mode', 'tl-mode']);
	b.system(true); b.system(false);
	assert.equal(b.attrs.get('data-mode'), 'dark'); // erzwungen, System egal
	assert.equal(b.ctx.__tlAppearance.set('unsinn'), 'light'); // unbekannt = Automatisch
	assert.equal(b.ctx.__tlAppearance.pref(), 'auto');
});

test('Defekte oder fremde Daten: Vorgabe Automatisch/Studio, kein Absturz', () => {
	for (const stored of ['{kaputt', 'null', '5', '"dark"', JSON.stringify({ mode: 'blau', theme: 'constructor' }), JSON.stringify({ theme: '__proto__', mode: 'dark' })]) {
		const b = browser({ stored });
		assert.equal(b.attrs.get('data-theme'), 'studio', stored);
		assert.ok(['light', 'dark'].includes(b.attrs.get('data-mode')), stored);
		assert.match(b.color(), /^#[0-9a-f]{6}$/, stored);
	}
	const t = browser({ storageThrows: true, systemDark: true });
	assert.equal(t.attrs.get('data-mode'), 'dark');
	const n = browser({ noMatchMedia: true, stored: { mode: 'auto' } });
	assert.equal(n.attrs.get('data-mode'), 'light');
	assert.equal(n.ctx.__tlAppearance.set('dark'), 'dark');
});

beforeEach(() => {
	localStorage.clear();
	delete globalThis.__tlAppearance;
	delete globalThis.__tlAppearancePlugin;
});

test('normalizeAppearance: Modus und Theme geprüft, unbekannte Felder (Farben ab R5) bleiben', () => {
	assert.deepEqual(normalizeAppearance(null), { v: 1, theme: 'studio', mode: 'auto' });
	assert.deepEqual(normalizeAppearance([1]), { v: 1, theme: 'studio', mode: 'auto' });
	assert.deepEqual(normalizeAppearance({ mode: 'dark', theme: 'toString' }), { v: 1, theme: 'studio', mode: 'dark' });
	const colors = { studio: { accent: 'blau' } };
	assert.deepEqual(normalizeAppearance({ v: 1, theme: 'studio', mode: 'light', colors }), { v: 1, theme: 'studio', mode: 'light', colors });
	assert.deepEqual(MODES, MODE_CHOICES.map((c) => c.key));
	assert.deepEqual(MODE_CHOICES.map((c) => c.label), ['Automatisch', 'Hell', 'Dunkel']);
});

test('Modus lesen und schreiben: tl-appearance auf dem Gerät, Anwenden über das Startskript', () => {
	assert.equal(modePref(), 'auto');
	localStorage.setItem(APPEARANCE_KEY, '{kaputt');
	assert.equal(readAppearance().mode, 'auto');
	localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ v: 1, theme: 'studio', mode: 'light', colors: { studio: { accent: 'blau' } } }));
	assert.equal(modePref(), 'light');
	const calls = [];
	globalThis.__tlAppearance = { set: (m) => { calls.push(m); return m === 'auto' ? 'light' : m; }, pref: () => calls.at(-1) ?? 'light' };
	assert.equal(setMode('dark'), 'dark');
	assert.deepEqual(calls, ['dark']);
	assert.deepEqual(JSON.parse(localStorage.getItem(APPEARANCE_KEY)), { v: 1, theme: 'studio', mode: 'dark', colors: { studio: { accent: 'blau' } } });
	assert.equal(modePref(), 'dark');
	setMode('quatsch');
	assert.equal(readAppearance().mode, 'auto');
});

test('Ohne Startskript (z. B. Test) setzt setMode data-mode selbst', () => {
	const attrs = new Map();
	globalThis.document = { documentElement: { setAttribute: (k, v) => attrs.set(k, v), getAttribute: (k) => attrs.get(k) ?? null } };
	try {
		assert.equal(setMode('dark'), 'dark');
		assert.equal(attrs.get('data-mode'), 'dark');
		assert.equal(resolvedMode(), 'dark');
		setMode('light');
		assert.equal(resolvedMode(), 'light');
	} finally { delete globalThis.document; }
});

test('F1 c: zwei schnelle Wechsel – der zuletzt gewählte Modus gewinnt, obwohl der Kreis erst im nächsten Frame wechselt', async () => {
	const attrs = new Map([['data-mode', 'dark']]);
	const open = [];
	globalThis.document = {
		documentElement: { setAttribute: (k, v) => attrs.set(k, v), getAttribute: (k) => attrs.get(k) ?? null, dataset: {}, animate() {} },
		activeElement: { getBoundingClientRect: () => ({ left: 10, top: 10, width: 20, height: 20 }) },
		// Wie im Browser: Der Update-Callback läuft verzögert; eine neue Transition überspringt die offene, deren
		// Callback läuft dann vorher. Abgebrochen weist `finished` zurück (darf nicht unbehandelt bleiben).
		startViewTransition(cb) {
			const vt = { cb, ready: Promise.resolve(), finished: Promise.reject(new Error('übersprungen')) };
			open.push(vt);
			return vt;
		}
	};
	const unhandled = [];
	const onUnhandled = (e) => unhandled.push(e);
	process.on('unhandledRejection', onUnhandled);
	try {
		setMode('light');
		assert.equal(attrs.get('data-mode'), 'dark', 'Kreis: Wechsel erst im Callback');
		setMode('dark'); // vorher: verglich mit dem alten data-mode, setzte sofort dunkel, dann überschrieb der Callback hell
		for (const vt of open.splice(0)) vt.cb();
		assert.equal(attrs.get('data-mode'), 'dark');
		assert.equal(readAppearance().mode, 'dark');
		// Hell gewählt, dann ohne Ausgangspunkt (sofort) Dunkel: der ausstehende Callback setzt nicht mehr hell
		globalThis.document.activeElement = null;
		setMode('light');
		assert.equal(open.length, 0, 'ohne Ausgangspunkt sofort');
		assert.equal(attrs.get('data-mode'), 'light');
		await new Promise((r) => setTimeout(r, 10));
		assert.deepEqual(unhandled, [], 'keine unbehandelte Zurückweisung aus vt.finished');
	} finally {
		process.off('unhandledRejection', onUnhandled);
		delete globalThis.document;
	}
});

test('F1 c: ein ausstehender Kreis wendet den zuletzt gewählten Modus an, auch wenn dieser sofort lief', () => {
	const attrs = new Map([['data-mode', 'dark']]);
	const open = [];
	const el = { getBoundingClientRect: () => ({ left: 10, top: 10, width: 20, height: 20 }) };
	globalThis.document = {
		documentElement: { setAttribute: (k, v) => attrs.set(k, v), getAttribute: (k) => attrs.get(k) ?? null, dataset: {}, animate() {} },
		activeElement: el,
		startViewTransition(cb) { const vt = { cb, ready: Promise.resolve(), finished: Promise.resolve() }; open.push(vt); return vt; }
	};
	try {
		setMode('light');
		globalThis.document.activeElement = null; // z. B. Systemwechsel bzw. kein Tipp: sofort
		setMode('dark');
		assert.equal(attrs.get('data-mode'), 'dark');
		for (const vt of open.splice(0)) vt.cb();
		assert.equal(attrs.get('data-mode'), 'dark', 'Callback des ersten Wechsels überschreibt nicht');
	} finally { delete globalThis.document; }
});

test('R4: läuft der Kreis noch, wechselt ein weiterer Wechsel ohne zweite View Transition (Chromium-Absturz)', async () => {
	const attrs = new Map([['data-mode', 'light'], ['data-theme', 'studio']]);
	const open = [];
	let finish;
	globalThis.document = {
		documentElement: { setAttribute: (k, v) => attrs.set(k, v), getAttribute: (k) => attrs.get(k) ?? null, dataset: {}, animate() {} },
		activeElement: { getBoundingClientRect: () => ({ left: 10, top: 10, width: 20, height: 20 }) },
		startViewTransition(cb) {
			const vt = { cb, ready: Promise.resolve(), finished: new Promise((r) => { finish = r; }) };
			open.push(vt);
			return vt;
		}
	};
	try {
		setTheme('puls');
		assert.equal(open.length, 1);
		open[0].cb(); // Update-Callback gelaufen, der Kreis animiert noch
		assert.equal(attrs.get('data-theme'), 'puls');
		setTheme('klar');
		assert.equal(open.length, 1, 'keine zweite View Transition, solange die erste läuft');
		assert.equal(attrs.get('data-theme'), 'klar', 'sofort angewendet');
		finish();
		await new Promise((r) => setTimeout(r, 0));
		setTheme('studio');
		assert.equal(open.length, 2, 'danach wieder mit Kreis');
		open[1].cb();
		assert.equal(attrs.get('data-theme'), 'studio');
		finish();
		await new Promise((r) => setTimeout(r, 0));
	} finally { delete globalThis.document; }
});

test('iPhone-App: Modus und Theme-Hintergründe an das native Plugin „Appearance“', async () => {
	assert.equal(await applyNative(), false); // Browser: kein Plugin
	globalThis.Capacitor = { isNativePlatform: () => true };
	try {
		assert.equal(await applyNative(), false); // App ohne Plugin-Kopfzeile (älterer Build): @capacitor/core bleibt ungeladen
	} finally { delete globalThis.Capacitor; }
	const got = [];
	globalThis.__tlAppearancePlugin = { set: async (o) => { got.push(o); } };
	setMode('dark');
	await new Promise((r) => setTimeout(r, 0));
	assert.deepEqual(got, [{ mode: 'dark', light: '#fcfcfc', dark: '#141413' }]);
	globalThis.__tlAppearancePlugin = { set: async () => { throw new Error('UNIMPLEMENTED'); } };
	assert.equal(await applyNative(), false); // älterer App-Stand ohne Plugin: still
});

// Nachprüfung nach dem Release von R3
test('iPhone-App: „Automatisch“ wird nach dem nativen Rückweg neu aufgelöst, auch ohne change-Ereignis', async () => {
	const tick = () => new Promise((r) => setTimeout(r, 0));
	for (const [forced, system] of [['light', true], ['dark', false]]) {
		// WebView noch auf den vorigen Modus gezwungen: prefers-color-scheme meldet ihn statt des Systems
		const b = browser({ stored: { v: 1, theme: 'studio', mode: forced }, systemDark: forced === 'dark' });
		globalThis.__tlAppearance = b.ctx.__tlAppearance;
		const calls = [];
		globalThis.__tlAppearancePlugin = { set: async (o) => { calls.push(o.mode); if (o.mode === 'auto') b.silent(system); } };
		const first = setMode('auto');
		assert.equal(first, forced, 'vor dem nativen Rückweg noch der alte Stand');
		const events = b.events.length;
		await tick();
		const want = system ? 'dark' : 'light';
		assert.deepEqual(calls, ['auto']);
		assert.equal(b.attrs.get('data-mode'), want, forced);
		assert.equal(b.color(), THEME_COLORS.studio[want]);
		assert.ok(b.events.length > events, '„tl-mode“ meldet den neuen Stand (Hinweis „gerade …“)');
		delete globalThis.__tlAppearance;
	}

	// Inzwischen „Dunkel“ gewählt: der späte Rückweg von „Automatisch“ überschreibt das nicht
	const b = browser({ stored: { v: 1, theme: 'studio', mode: 'light' } });
	globalThis.__tlAppearance = b.ctx.__tlAppearance;
	let release;
	globalThis.__tlAppearancePlugin = { set: (o) => (o.mode === 'auto' ? new Promise((r) => { release = () => { b.silent(false); r(); }; }) : Promise.resolve()) };
	setMode('auto');
	await tick();
	setMode('dark');
	release();
	await tick();
	assert.equal(b.attrs.get('data-mode'), 'dark');

	// Ohne Plugin (Browser) bleibt es beim einen Aufruf
	delete globalThis.__tlAppearancePlugin;
	const w = browser({ stored: { v: 1, theme: 'studio', mode: 'light' } });
	globalThis.__tlAppearance = w.ctx.__tlAppearance;
	const sets = [];
	const orig = w.ctx.__tlAppearance.set;
	globalThis.__tlAppearance = { ...w.ctx.__tlAppearance, set: (m) => { sets.push(m); return orig(m); } };
	setMode('auto');
	await tick();
	assert.deepEqual(sets, ['auto']);
});

test('theme-color je Modus und Kurzfassung', () => {
	assert.equal(themeColor('studio', 'dark'), '#141413');
	assert.equal(themeColor('unbekannt', 'light'), '#fcfcfc');
	assert.equal(modeSummary('auto', 'dark'), 'Automatisch (gerade dunkel)');
	assert.equal(modeSummary('light', 'dark'), 'Hell');
	assert.equal(modeSummary('dark', 'dark'), 'Dunkel');
});

test('Darstellung ist Gerätedaten: bleibt beim Abmelden und beim Kontowechsel', () => {
	assert.ok(DEVICE_KEYS.has('tl-appearance'));
	assert.ok(DEVICE_KEYS.has('tl-appearance-css'));
	localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: 'studio', mode: 'dark' }));
	localStorage.setItem('tl-appearance-css', '{}');
	localStorage.setItem('tl-stats', '1');
	localStorage.setItem('tl-owner', 'u1');
	assert.equal(claimDevice('u2'), true);
	clearAccountData();
	assert.equal(localStorage.getItem('tl-stats'), null);
	assert.equal(readAppearance().mode, 'dark');
	assert.equal(localStorage.getItem('tl-appearance-css'), '{}');
});

// Redesign R4: Theme Studio | Puls | Klar als Gerätedaten (tl-appearance.theme), vor dem ersten Rendern gesetzt
test('Startskript: gespeichertes Theme setzt data-theme und theme-color je Theme und Modus vor dem ersten Rendern', () => {
	for (const t of ['studio', 'puls', 'klar']) {
		for (const dark of [false, true]) {
			const b = browser({ stored: { v: 1, theme: t, mode: 'auto' }, systemDark: dark });
			assert.equal(b.attrs.get('data-theme'), t);
			assert.equal(b.attrs.get('data-mode'), dark ? 'dark' : 'light');
			assert.equal(b.color(), THEME_COLORS[t][dark ? 'dark' : 'light'], `${t} ${dark}`);
			assert.equal(b.ctx.__tlAppearance.theme(), t);
			b.system(!dark);
			assert.equal(b.color(), THEME_COLORS[t][dark ? 'light' : 'dark'], `${t} Systemwechsel`);
		}
	}
	const b = browser({ stored: { v: 1, theme: 'puls', mode: 'dark' } });
	assert.equal(b.ctx.__tlAppearance.set('light', 'klar'), 'light');
	assert.equal(b.attrs.get('data-theme'), 'klar');
	assert.equal(b.color(), '#f7f8fa');
	assert.ok(b.attrs.has('data-theme-switching'), 'Wechsel ohne Übergänge');
	b.flush();
	b.ctx.__tlAppearance.set('dark'); // ohne Theme bleibt das gewählte
	assert.equal(b.attrs.get('data-theme'), 'klar');
	assert.equal(b.color(), '#0f1112');
	b.ctx.__tlAppearance.set('dark', 'hasOwnProperty'); // Unbekanntes ändert nichts
	assert.equal(b.attrs.get('data-theme'), 'klar');
	assert.deepEqual(b.events.length, 4);
});

test('setTheme: speichert das Theme auf dem Gerät, behält Modus und Farben, wendet über das Startskript an', () => {
	localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ v: 1, theme: 'studio', mode: 'dark', colors: { puls: { accent: 'azur' } } }));
	const calls = [];
	let theme = 'studio';
	globalThis.__tlAppearance = { set: (m, t) => { calls.push([m, t]); if (t) theme = t; return m; }, pref: () => 'dark', theme: () => theme };
	assert.equal(themePref(), 'studio');
	assert.equal(setTheme('puls'), 'dark');
	assert.deepEqual(calls, [['dark', 'puls']]);
	assert.deepEqual(JSON.parse(localStorage.getItem(APPEARANCE_KEY)), { v: 1, theme: 'puls', mode: 'dark', colors: { puls: { accent: 'azur' } } });
	assert.equal(themePref(), 'puls');
	setTheme('neon');
	assert.equal(readAppearance().theme, 'studio');
	setMode('light');
	assert.deepEqual(calls.at(-1), ['light', 'studio']);
	assert.deepEqual(THEMES, ['studio', 'puls', 'klar']);
	assert.deepEqual(THEME_CHOICES.map((c) => c.label), ['Studio', 'Puls', 'Klar']);
	assert.deepEqual(normalizeAppearance({ theme: 'klar' }), { v: 1, theme: 'klar', mode: 'auto' });
});

test('Ohne Startskript setzt setTheme data-theme selbst; Kurzfassung und theme-color je Theme', () => {
	const attrs = new Map();
	globalThis.document = { documentElement: { setAttribute: (k, v) => attrs.set(k, v), getAttribute: (k) => attrs.get(k) ?? null } };
	try {
		setTheme('klar');
		assert.equal(attrs.get('data-theme'), 'klar');
	} finally { delete globalThis.document; }
	assert.equal(appearanceSummary('puls', 'auto', 'dark'), 'Puls · Automatisch (gerade dunkel)');
	assert.equal(appearanceSummary('klar', 'light', 'light'), 'Klar · Hell');
	assert.equal(appearanceSummary('x', 'dark', 'dark'), 'Studio · Dunkel');
	assert.equal(themeColor('puls', 'dark'), '#0c0d19');
	assert.equal(themeColor('klar', 'light'), '#f7f8fa');
});

test('iPhone-App: das Plugin bekommt die Hintergründe des gewählten Themes', async () => {
	const got = [];
	globalThis.__tlAppearancePlugin = { set: async (o) => { got.push(o); } };
	assert.equal(await applyNative({ v: 1, theme: 'puls', mode: 'dark' }), true);
	assert.deepEqual(got, [{ mode: 'dark', light: '#f6f6fb', dark: '#0c0d19' }]);
});
