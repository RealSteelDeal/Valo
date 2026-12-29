import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../src/lib/color.js';
import * as E from '../../scripts/tokens/engine.mjs';
import { THEMES } from '../../scripts/tokens/themes.mjs';
import { tokensCss } from '../../scripts/tokens.mjs';

// Redesign R5: eigene Farben. Die Engine (lib/color.js) ist dieselbe wie im Token-Generator; jede Wahl – Palette,
// „Wie Akzent“ oder eine beliebige eigene Farbe – muss in jedem Theme und Modus alle Kontrastregeln erfüllen.
// Geprüft wird mit einer eigenen Umrechnung (Ottosson, WCAG 2.2), unabhängig von der Engine.

function linear(L, Cc, H) {
	const a = Cc * Math.cos((H * Math.PI) / 180), b = Cc * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((x) => Math.min(1, Math.max(0, x)));
}
const lum = (c) => { const [r, g, b] = linear(...c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };
const parse = (s) => { const m = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(s); assert.ok(m, s); return [+m[1], +m[2], +m[3]]; };

const ROLES = [
	['--primary', '--primary-foreground', '--primary-ink', '--primary-soft'],
	['--info', '--on-info', '--info-ink', '--info-soft'],
	['--icon-bg', '--on-icon', '--icon', '--icon-soft'],
	['--success', '--on-success', '--success-ink', '--success-soft'],
	['--destructive', '--destructive-foreground', '--destructive-ink', '--destructive-soft'],
	['--warning', '--on-warning', '--warning-ink', '--warning-soft'],
	['--record', '--on-record', '--record-ink', '--record-soft']
];
const SURFACES = ['--background', '--card', '--muted', '--surface-raised'];
const SOFTS = ROLES.map((r) => r[3]);
const TEXTS = ['--foreground', '--heading', '--muted-foreground', '--zone-below', '--zone-in', '--zone-above', ...ROLES.map((r) => r[2]).filter((k) => k !== '--icon')];

/** Alle Verstöße gegen die Kontrastregeln aus CLAUDE.md/themeColor.test.js in einem Satz fertiger Tokens. */
function violations(raw) {
	const tok = Object.fromEntries(Object.entries(raw).filter(([, v]) => /^oklch\([\d.]+ [\d.]+ [\d.]+\)$/.test(v)).map(([k, v]) => [k, parse(v)]));
	const bad = [];
	const need = (a, b, min) => { const r = ratio(tok[a], tok[b]); if (!(r >= min)) bad.push(`${a}/${b} ${r.toFixed(2)} < ${min}`); };
	need('--foreground', '--background', 7);
	for (const t of TEXTS) for (const s of [...SURFACES, ...SOFTS]) need(t, s, 4.5);
	for (const r of ROLES) need(r[1], r[0], 4.5);
	for (let i = 1; i <= 5; i++) need(`--on-chart-${i}`, `--chart-${i}`, 4.5);
	for (const r of ROLES) for (const s of [...SURFACES, ...SOFTS]) need(r[0], s, 3);
	for (const s of [...SURFACES, ...SOFTS]) { need('--icon', s, 3); need('--ring', s, 3); }
	for (let i = 1; i <= 5; i++) for (const s of ['--background', '--card', '--muted']) need(`--chart-${i}`, s, 3);
	for (const s of ['--background', '--card', '--muted']) need('--control-border', s, 3);
	return bad;
}

// Deterministischer Zufall (mulberry32), damit ein Fehlschlag wiederholbar ist
function rng(seed) {
	return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
// Ränder des Farbraums: Schwarz, Weiß, Grautöne, reine Primär- und Mischfarben, Gelb nahe Warnung/Bestwert, Grün nahe Erfolg, Rot nahe Fehler
const EDGES = ['#000000', '#ffffff', '#808080', '#1a1a1a', '#f2f2f2', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', '#e6c200', '#2e9e5b', '#d93025', '#ffa500', '#7f00ff'];

test('Generator und Browser nutzen dieselbe Engine (scripts/tokens/engine.mjs reicht lib/color.js weiter)', () => {
	for (const k of ['fitAgainst', 'deriveRoles', 'deriveRole', 'onColor', 'softOf', 'toGamut', 'contrast', 'deltaE', 'fromHex', 'toHex', 'fmt']) assert.equal(E[k], C[k], k);
	assert.equal(E.MARGIN, 0.04);
	// Die Vorgaben ergeben genau die ausgelieferten Tokens (tokens.css = Generator, Generator = colorTokens ohne Wahl)
	for (const t of Object.keys(THEMES)) for (const m of ['light', 'dark']) {
		assert.deepEqual(C.colorTokens(t, m, C.choiceOf(t, {})), C.colorTokens(t, m), `${t} ${m}`);
		assert.deepEqual(C.colorTokens(t, m, THEMES[t].defaults), C.colorTokens(t, m), `${t} ${m} Vorgaben`);
	}
	assert.ok(tokensCss().length > 40000);
});

test('Eigenschaftstest: jede Wahl erfüllt in jedem Theme und Modus alle Kontrastregeln', () => {
	const next = rng(20261206);
	const cases = [];
	for (const t of Object.keys(THEMES)) {
		const palette = THEMES[t].palette.map((p) => p.id);
		// jede Palettenfarbe in jeder Rolle, dazu „Wie Akzent“
		for (const role of C.COLOR_ROLES) for (const id of [...palette, ...(role.follow ? ['accent'] : [])]) cases.push([t, { [role.id]: id }]);
		// Randfarben als eigene Farbe in jeder Rolle
		for (const role of C.COLOR_ROLES) for (const h of EDGES) cases.push([t, { [role.id]: { custom: h } }]);
		// zufällige Kombinationen aller vier Rollen (eigene Farbe, Palette oder „Wie Akzent“ gemischt)
		for (let i = 0; i < 50; i++) {
			const pickFor = (role) => {
				const r = next();
				if (r < 0.6) return { custom: hex(Math.floor(next() * 0x1000000)) };
				if (role.follow && r < 0.75) return 'accent';
				return palette[Math.floor(next() * palette.length)];
			};
			cases.push([t, Object.fromEntries(C.COLOR_ROLES.map((role) => [role.id, pickFor(role)]))]);
		}
	}
	assert.ok(cases.length >= 400, `${cases.length} Fälle`);
	let worstText = Infinity;
	for (const [t, choice] of cases) {
		for (const m of ['light', 'dark']) {
			const tok = C.colorTokens(t, m, C.choiceOf(t, C.normalizeColors({ [t]: choice })[t]));
			assert.deepEqual(violations(tok), [], `${t} ${m} ${JSON.stringify(choice)}`);
			worstText = Math.min(worstText, C.tokensContrast(tok));
		}
	}
	assert.ok(worstText >= 4.5, `schlechtester Textkontrast ${worstText}`);
});

test('Wahl prüfen: nur gültige Werte, nur Abweichungen von der Vorgabe, Hex klein, „Wie Akzent“ nur bei Hinweisen und Icons', () => {
	assert.deepEqual(C.normalizeColors(null), {});
	assert.deepEqual(C.normalizeColors([1]), {});
	assert.deepEqual(C.normalizeColors({
		studio: { accent: 'orange', info: 'accent', icon: { custom: '#AABBCC' }, chart: 'accent' },
		puls: { accent: 'tinte', info: { custom: 'rot' }, chart: 'gold' },
		klar: { accent: { custom: '#123456', x: 1 }, icon: 'accent' },
		neon: { accent: 'blau' },
		__proto__: { accent: 'blau' }
	}), {
		studio: { info: 'accent', icon: { custom: '#aabbcc' } },
		puls: { chart: 'gold' },
		klar: { accent: { custom: '#123456' } }
	});
	assert.equal(C.validChoice('studio', 'accent', 'accent'), false);
	assert.equal(C.validChoice('studio', 'icon', 'accent'), true);
	assert.equal(C.validChoice('studio', 'chart', { custom: '#12345' }), false);
	assert.equal(C.validChoice('studio', 'toString', 'blau'), false);
	assert.equal(C.validChoice('constructor', 'accent', 'blau'), false);
});

test('Hinweise statt Sperre: #e6c200 ist in allen vier Rollen jedes Themes zu nah an Warnung/Bestwert', () => {
	const y = { custom: '#e6c200' };
	for (const t of Object.keys(THEMES)) {
		const notes = C.colorNotes(t, { accent: y, info: y, icon: y, chart: y });
		for (const role of C.COLOR_ROLES) {
			const sim = notes.filter((n) => n.role === role.id && n.kind === 'similar');
			assert.equal(sim.length, 1, `${t} ${role.id}`);
			assert.deepEqual(sim[0].targets, ['warning', 'record'], `${t} ${role.id}`);
			assert.equal(C.noteText(sim[0]), 'Ähnlich wie die Farbe für Warnung und Bestwert – besser eine andere wählen.');
		}
	}
});

test('Hinweise: nah an Erfolg bzw. Fehler, nachgeregelt heller/dunkler mit beiden Farben, Palette ohne Hinweis', () => {
	const ok = C.colorNotes('studio', { accent: { custom: '#3fa265' } });
	assert.ok(ok.some((n) => n.kind === 'similar' && n.targets.includes('success')), JSON.stringify(ok));
	assert.match(C.noteText(ok.find((n) => n.kind === 'similar')), /^Ähnlich wie die Farbe für Erledigt/);
	const red = C.colorNotes('puls', { chart: { custom: '#e0372d' } });
	assert.ok(red.some((n) => n.kind === 'similar' && n.targets.includes('destructive')), JSON.stringify(red));
	// sehr dunkel: im Dunkelmodus heller angepasst; sehr hell: im Hellmodus dunkler
	const dark = C.colorNotes('klar', { accent: { custom: '#1b1b3a' } }).find((n) => n.kind === 'adjusted' && n.mode === 'dark');
	assert.ok(dark && dark.lighter, 'dunkel nachgeregelt');
	assert.equal(C.noteText(dark), 'Für gute Lesbarkeit im Dunkelmodus heller angepasst.');
	assert.match(dark.from, /^#[0-9a-f]{6}$/);
	assert.notEqual(dark.from, dark.to);
	const light = C.colorNotes('studio', { info: { custom: '#c8f0ff' } }).find((n) => n.kind === 'adjusted' && n.mode === 'light');
	assert.equal(C.noteText(light), 'Für gute Lesbarkeit im Hellmodus dunkler angepasst.');
	// Palette und „Wie Akzent“ sind geprüft: kein Hinweis, auch wenn nachgeregelt wird
	for (const t of Object.keys(THEMES)) for (const p of THEMES[t].palette) assert.deepEqual(C.colorNotes(t, { accent: p.id, info: 'accent', icon: p.id, chart: p.id }), [], `${t} ${p.id}`);
	// Rolle folgt einem eigenen Akzent: nur der Akzent meldet
	assert.ok(C.colorNotes('studio', { accent: { custom: '#e6c200' }, icon: 'accent' }).every((n) => n.role === 'accent'));
});

test('Diagramme: Reihen, die der gewählten Reihe 1 zu ähnlich sind, tauschen gegen eine andere Palettenfarbe', () => {
	for (const t of Object.keys(THEMES)) for (const m of ['light', 'dark']) for (const id of THEMES[t].palette.map((p) => p.id)) {
		const tok = C.colorTokens(t, m, C.choiceOf(t, { chart: id }));
		const s1 = parse(tok['--chart-1']);
		for (let i = 2; i <= 5; i++) assert.ok(E.deltaE(parse(tok[`--chart-${i}`]), s1) >= 0.05, `${t} ${m} ${id}: Reihe ${i} ~ Reihe 1`);
	}
});

test('Cache-CSS (tl-appearance-css): nur geänderte Tokens je Theme und Modus, Heute-Karte in Studio, Vorschau der Theme-Karten', () => {
	assert.equal(C.appearanceCss({}), '');
	assert.equal(C.appearanceCss({ studio: { accent: 'orange' } }), '', 'Vorgabe = nichts');
	const css = C.appearanceCss({ studio: { accent: { custom: '#3366ff' } }, klar: { info: 'kupfer' } });
	assert.doesNotMatch(css, /[<>@]/, 'kein Tag, keine Ebene (gewinnt ungeschichtet gegen @layer tokens)');
	const blocks = Object.fromEntries([...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => [m[1], Object.fromEntries(m[2].split(';').map((d) => d.split(':')))]));
	const want = (t, m) => C.colorTokens(t, m, C.choiceOf(t, C.normalizeColors({ studio: { accent: { custom: '#3366ff' } }, klar: { info: 'kupfer' } })[t]));
	for (const [t, m] of [['studio', 'light'], ['studio', 'dark'], ['klar', 'light'], ['klar', 'dark']]) {
		const b = blocks[`:root[data-theme='${t}'][data-mode='${m}']`];
		assert.ok(b, `${t} ${m}`);
		const all = want(t, m), base = C.colorTokens(t, m);
		for (const [k, v] of Object.entries(all)) assert.equal(b[k], base[k] === v ? undefined : v, `${t} ${m} ${k}`);
	}
	assert.ok(!Object.keys(blocks).some((s) => s.includes("'puls'")), 'Puls ohne Wahl bleibt unberührt');
	// Heute-Karte in Studio hell = eigene Dunkel-Werte (Umkehrfläche), nur Studio
	assert.deepEqual(blocks[":root[data-theme='studio'][data-mode='light'] .tl-hero"], blocks[":root[data-theme='studio'][data-mode='dark']"]);
	assert.ok(!Object.keys(blocks).some((s) => s.includes("'klar'") && s.includes('.tl-hero')));
	// Vorschau der Theme-Karten: --pv-studio-primary in beiden Modi
	assert.ok(/:root\[data-mode='light'\]\{[^}]*--pv-studio-primary:oklch/.test(css));
	assert.ok(/:root\[data-mode='dark'\]\{[^}]*--pv-studio-primary:oklch/.test(css));
});

test('Kontrast-Badge, Swatches und Zahlen', () => {
	assert.equal(C.ratioText(5.26), '5,2 : 1');
	assert.equal(C.ratioText(4.5), '4,5 : 1');
	assert.equal(C.ratioText(4.549), '4,5 : 1');
	for (const t of Object.keys(THEMES)) for (const m of ['light', 'dark']) assert.ok(C.tokensContrast(C.colorTokens(t, m, C.choiceOf(t, {}))) >= 4.5, `${t} ${m}`);
	assert.match(C.swatchHex('studio', 'light', 'accent', 'orange', {}), /^#[0-9a-f]{6}$/);
	assert.equal(C.swatchHex('studio', 'dark', 'info', 'accent', { accent: 'blau' }), C.swatchHex('studio', 'dark', 'info', 'blau', {}));
	// gemerkt: „Wie Akzent“ folgt einer geänderten Akzentwahl, eigene Farben ohne Groß-/Kleinschreibung gleich
	assert.equal(C.swatchHex('studio', 'dark', 'info', 'accent', { accent: 'orange' }), C.swatchHex('studio', 'dark', 'info', 'orange', {}));
	assert.notEqual(C.swatchHex('studio', 'dark', 'info', 'accent', { accent: 'blau' }), C.swatchHex('studio', 'dark', 'info', 'accent', { accent: 'orange' }));
	assert.equal(C.swatchHex('puls', 'light', 'chart', { custom: '#E6C200' }, {}), C.swatchHex('puls', 'light', 'chart', { custom: '#e6c200' }, {}));
	assert.equal(C.swatchHex('studio', 'light', 'accent', 'accent', { accent: { custom: '#e6c200' } }), C.swatchHex('studio', 'light', 'accent', { custom: '#e6c200' }, {}));
	// computeMode gemerkt: gleiche Wahl = dasselbe Ergebnis, andere Wahl bzw. anderer Modus nicht
	const ch = C.choiceOf('klar', { accent: { custom: '#E6C200' } });
	assert.equal(C.computeMode('klar', 'dark', ch), C.computeMode('klar', 'dark', C.choiceOf('klar', { accent: { custom: '#e6c200' } })));
	assert.notEqual(C.computeMode('klar', 'dark', ch), C.computeMode('klar', 'light', ch));
	assert.notEqual(C.computeMode('klar', 'dark', ch).r.primary.fill.join(), C.computeMode('klar', 'dark').r.primary.fill.join());
	assert.equal(C.parseOklch('oklch(0.5 0.1 20)').join(), '0.5,0.1,20');
	assert.equal(C.parseOklch('oklch(1 0 0 / 0.9)'), null);
});
