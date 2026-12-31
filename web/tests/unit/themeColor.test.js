import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tokensCss, backgroundHex } from '../../scripts/tokens.mjs';
import { THEME_COLORS } from '../../src/lib/appearanceBoot.js';
import { ICON_BG } from '../../scripts/brand/assets.mjs';
import { einheitSource } from '../helpers/einheitSource.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const css = read('src/tokens.css');

// OKLCH → lineares sRGB (Björn Ottosson, „A perceptual color space for image processing“), unabhängig vom Generator
function linear(L, C, H) {
	const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((x) => Math.min(1, Math.max(0, x)));
}
const hex = (c) => '#' + linear(...c).map((x) => Math.round((x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055) * 255).toString(16).padStart(2, '0')).join('');
// WCAG 2.2: relative Leuchtdichte aus linearem sRGB
const luminance = (c) => { const [r, g, b] = linear(...c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (x, y) => { const [a, b] = [luminance(x), luminance(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };

/** Rumpf eines Blocks in tokens.css über seinen Selektor (genau so geschrieben, am Zeilenanfang nach Tabs). */
function bodyOf(sel) {
	const m = new RegExp(`\\n\\t+${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{\\n([^}]*)\\}`).exec(css);
	assert.ok(m, `${sel} fehlt`);
	return m[1];
}
const oklchOf = (body) => Object.fromEntries([...body.matchAll(/(--[\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);/g)].map((m) => [m[1], [+m[2], +m[3], +m[4]]]));
const root = (t, extra = '') => (t === 'studio' ? `:root${extra}` : `:root[data-theme='${t}']${extra}`);
/** Farb-Tokens eines Themes und Modus aus der ausgelieferten tokens.css (nur deckende oklch-Werte). Der erste :root-Block
 *  ist Studio hell; jedes Theme bringt je Modus alle Farben selbst mit. */
function tokensOf(t, mode) {
	return oklchOf(bodyOf(mode === 'light' ? root(t) : root(t, "[data-mode='dark']")));
}
const THEMES = ['studio', 'puls', 'klar'];
const MODES = Object.fromEntries(THEMES.flatMap((t) => ['light', 'dark'].map((m) => [`${t} ${m}`, tokensOf(t, m)])));

test('src/tokens.css ist der aktuelle Stand des Generators (npm run tokens)', () => {
	assert.equal(css, tokensCss());
});

test('theme-color je Theme und Modus und Manifest-Farben = Hex von --background (Manifest: Studio dunkel)', () => {
	// Startskript setzt theme-color je Theme und aufgelöstem Modus (R4: drei Themes, Tabelle 4.3)
	assert.deepEqual(Object.keys(THEME_COLORS), THEMES);
	for (const t of THEMES) {
		const want = { light: hex(MODES[`${t} light`]['--background']), dark: hex(MODES[`${t} dark`]['--background']) };
		assert.deepEqual(backgroundHex(t), want, t);
		assert.deepEqual(THEME_COLORS[t], want, t);
	}
	assert.deepEqual(THEME_COLORS.puls, { light: '#f6f6fb', dark: '#0c0d19' });
	assert.deepEqual(THEME_COLORS.klar, { light: '#f7f8fa', dark: '#0f1112' });
	const { light, dark } = THEME_COLORS.studio;
	// die beiden Metas in app.html sind nur der Rückfall ohne Skript (Studio)
	const html = read('src/app.html');
	assert.match(html, new RegExp(`theme-color" content="${light}" media="\\(prefers-color-scheme: light\\)`));
	assert.match(html, new RegExp(`theme-color" content="${dark}" media="\\(prefers-color-scheme: dark\\)`));
	const manifest = JSON.parse(read('static/manifest.webmanifest'));
	assert.equal(manifest.background_color, dark);
	assert.equal(manifest.theme_color, dark);
	assert.equal(manifest.orientation, 'portrait');
	// R6: App-Icon, Startbilder und Favicon-Fläche = Studio dunkel wie das Manifest (ein App-Icon für alle Themes)
	assert.equal(ICON_BG, dark);
	for (const f of ['a-app-icon.svg', 'a-klein-favicon.svg']) assert.match(readFileSync(new URL(`../../../design/logo/${f}`, import.meta.url), 'utf8'), new RegExp(`fill="${dark}"`), f);
});

test('Modus: data-mode erzwingt Hell/Dunkel, ohne Attribut gilt das System (gleiche Werte je Modus, je Theme)', () => {
	const flat = (sel) => bodyOf(sel).replace(/\s+/g, ' ').trim();
	for (const t of THEMES) {
		assert.equal(flat(root(t, "[data-mode='dark']")), flat(root(t, ":not([data-mode='light'])")), t);
		assert.match(flat(root(t, "[data-mode='dark']")), /color-scheme: dark;/, t);
		assert.match(flat(root(t)), /color-scheme: light;/, t);
		const sys = t === 'studio' ? ":root:not\\(\\[data-mode='light'\\]\\)" : `:root\\[data-theme='${t}'\\]:not\\(\\[data-mode='light'\\]\\)`;
		assert.match(css, new RegExp(`@media \\(prefers-color-scheme: dark\\) \\{\\s+${sys} \\{`), t);
	}
	// Umkehrfläche der Heute-Karte nur in Studio (Konzept 3.1): nicht, wenn Puls oder Klar gewählt ist
	const heroF = ":root:not([data-theme='puls'], [data-theme='klar'])[data-mode='light'] .tl-hero";
	const heroS = ":root:not([data-theme='puls'], [data-theme='klar']):not([data-mode='dark']) .tl-hero";
	assert.equal(flat(heroF), flat(heroS));
	assert.match(css, /@media not \(prefers-color-scheme: dark\) \{\s+:root:not\(\[data-theme='puls'\], \[data-theme='klar'\]\):not\(\[data-mode='dark'\]\) \.tl-hero \{/);
	// Gewähltes Theme: Blöcke hinter Studio und mindestens gleich spezifisch (gewinnen in der Kaskade)
	assert.ok(css.indexOf(`${root('puls')} {`) > css.indexOf(":root[data-mode='dark'] {"));
	assert.ok(css.indexOf(`${root('klar')} {`) > css.indexOf(`${root('puls', "[data-mode='dark']")} {`));
	// Tailwinds dark:-Variante folgt dem Attribut, nicht mehr der Media Query
	assert.match(read('src/app.css'), /@custom-variant dark \(&:where\(\[data-mode='dark'\], \[data-mode='dark'\] \*\)\);/);
	assert.doesNotMatch(read('src/app.css'), /prefers-color-scheme/);
});

// Vierer je Rolle: Fläche, Schrift darauf, Text/Icon in der Farbe, getönte Fläche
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

for (const [mode, tok] of Object.entries(MODES)) {
	test(`Kontrast ${mode}: alle Rollen vollständig`, () => {
		for (const k of [...SURFACES, ...TEXTS, ...ROLES.flat(), '--border', '--control-border', '--ring']) assert.ok(tok[k], `${k} fehlt`);
		for (let i = 1; i <= 5; i++) assert.ok(tok[`--chart-${i}`] && tok[`--on-chart-${i}`], `--chart-${i} fehlt`);
	});

	test(`Kontrast ${mode}: Text auf allen Flächen und Tönungen aller Rollen ≥ 4,5 : 1 (Kreuzpaare)`, () => {
		const bad = [];
		for (const t of TEXTS) for (const s of [...SURFACES, ...SOFTS]) if (contrast(tok[t], tok[s]) < 4.5) bad.push(`${t} auf ${s}: ${contrast(tok[t], tok[s]).toFixed(2)}`);
		assert.ok(contrast(tok['--foreground'], tok['--background']) >= 7, '--foreground auf --background < 7 : 1');
		assert.deepEqual(bad, []);
	});

	test(`Kontrast ${mode}: Schrift auf Farbflächen ≥ 4,5 : 1`, () => {
		const bad = [];
		const pairs = [...ROLES.map((r) => [r[1], r[0]]), ...[1, 2, 3, 4, 5].map((i) => [`--on-chart-${i}`, `--chart-${i}`])];
		for (const [on, fill] of pairs) if (contrast(tok[on], tok[fill]) < 4.5) bad.push(`${on} auf ${fill}: ${contrast(tok[on], tok[fill]).toFixed(2)}`);
		assert.deepEqual(bad, []);
	});

	test(`Kontrast ${mode}: Flächen, Icons, Diagramme, Rahmen und Fokus ≥ 3 : 1`, () => {
		const bad = [];
		const need = (a, b) => { if (contrast(tok[a], tok[b]) < 3) bad.push(`${a} gegen ${b}: ${contrast(tok[a], tok[b]).toFixed(2)}`); };
		for (const r of ROLES) for (const s of [...SURFACES, ...SOFTS]) need(r[0], s);
		for (const s of [...SURFACES, ...SOFTS]) need('--icon', s);
		need('--switch-thumb-on', '--primary'); // Schalter „an“: Knopf gegen Spur (U-026)
		for (let i = 1; i <= 5; i++) for (const s of ['--background', '--card', '--muted']) need(`--chart-${i}`, s);
		for (const s of ['--background', '--card', '--muted']) need('--control-border', s);
		for (const s of [...SURFACES, ...SOFTS]) need('--ring', s);
		assert.deepEqual(bad, []);
	});
}

// P4-2 Nachprüfung: Der Art-Punkt am Kalendertag ist neutral (keine Art-Farbe) und hohl; sein Rand in --foreground
// hebt sich ≥ 3 : 1 vom Ring in --card ab, der Ring ≥ 3 : 1 von den Tagesflächen --primary (Kraft) und --info (Ausdauer).
test('Art-Punkt: neutral, Rand ≥ 3 : 1 gegen --card, Ring --card ≥ 3 : 1 gegen die Tagesflächen', () => {
	const rule = /\.tl-art-dot \{([^}]*)\}/.exec(read('src/app.css'))?.[1] || '';
	assert.match(rule, /border: 2px solid var\(--foreground\)/);
	assert.match(rule, /background: var\(--card\)/);
	assert.match(rule, /box-shadow: 0 0 0 2px var\(--card\)/);
	assert.ok(!/--icon|--primary|--info|--kind-/.test(rule), rule);
	for (const tok of Object.values(MODES)) {
		assert.ok(contrast(tok['--foreground'], tok['--card']) >= 3);
		for (const s of ['--primary', '--info']) assert.ok(contrast(tok['--card'], tok[s]) >= 3, s);
		// seit Verschlanken S2 sind erledigte Tage getönt (N7): der Rand des Punkts hebt sich auch davon ab
		for (const s of ['--primary-soft', '--info-soft', '--muted']) assert.ok(contrast(tok['--foreground'], tok[s]) >= 3, s);
	}
});

// Verschlanken S2 (N7): Gewählt ist getönt – Rand in der Rollenfarbe auf der eigenen Tönung und auf den Flächen, auf
// denen Chips, Segmente, Kalendertage und Raster stehen, ≥ 3 : 1; Schrift -ink auf der Tönung ≥ 4,5 : 1.
test('Gewählt getönt (N7): Rand --primary auf --primary-soft ≥ 3 : 1, Schrift -ink ≥ 4,5 : 1', () => {
	for (const [mode, tok] of Object.entries(MODES)) {
		for (const role of ['primary', 'info', 'destructive']) {
			const fill = `--${role}`, soft = `--${role}-soft`, ink = `--${role}-ink`;
			assert.ok(contrast(tok[fill], tok[soft]) >= 3, `${mode}: ${fill} auf ${soft} ${contrast(tok[fill], tok[soft]).toFixed(2)}`);
			assert.ok(contrast(tok[ink], tok[soft]) >= 4.5, `${mode}: ${ink} auf ${soft}`);
			for (const s of SURFACES) assert.ok(contrast(tok[fill], tok[s]) >= 3, `${mode}: ${fill} auf ${s}`);
		}
	}
});

// Korrektur B4: Das Pausen-Panel ist eine Umkehrfläche (--foreground = --foreground). „Weiter“ und Restzeit-Balken heben sich
// je Theme und Modus ≥ 3 : 1 davon ab (Klar: --primary liegt bei 1,1 : 1), Schrift darauf ≥ 4,5 : 1 – auch mit eigenen Farben.
test('Pausen-Panel: Akzent ≥ 3 : 1 gegen die Panel-Fläche, Schrift darauf ≥ 4,5 : 1 (alle Themes, eigene Farben)', async () => {
	for (const [mode, tok] of Object.entries(MODES)) {
		assert.ok(contrast(tok['--rest-accent'], tok['--foreground']) >= 3, `${mode}: --rest-accent auf --foreground ${contrast(tok['--rest-accent'], tok['--foreground']).toFixed(2)}`);
		assert.ok(contrast(tok['--on-rest-accent'], tok['--rest-accent']) >= 4.5, `${mode}: --on-rest-accent`);
	}
	const { colorTokens, parseOklch } = await import('../../src/lib/color.js');
	for (const t of THEMES) for (const m of ['light', 'dark']) for (const custom of ['#111111', '#f4f4f4', '#e6c200']) {
		const k = colorTokens(t, m, { accent: { custom } });
		const [acc, fg, on] = ['--rest-accent', '--foreground', '--on-rest-accent'].map((x) => parseOklch(k[x]));
		assert.ok(contrast(acc, fg) >= 3, `${t} ${m} ${custom}: ${contrast(acc, fg).toFixed(2)}`);
		assert.ok(contrast(on, acc) >= 4.5, `${t} ${m} ${custom}: Schrift`);
	}
	const unit = styleOf(einheitSource());
	const body = (sel) => rules(unit).find((r) => r.sel === sel)?.body || '';
	assert.match(body('.rest'), /background: var\(--foreground\)/);
	assert.match(body('.rest .skip'), /background: var\(--rest-accent\)/);
	assert.match(body('.rest .skip'), /color: var\(--on-rest-accent\)/);
	// Restzeit-Balken seit 18. 12. 2026 in den Countdown-Stufen auf eigener dunkler Spur (in jedem Modus gleich)
	assert.match(body('.rb'), /background: var\(--count-track\)/);
	assert.match(read('src/routes/einheit/+page.svelte'), /class="rb"><span[^>]*style:background-color="var\(--count-\{restStage\}-bright\)"/);
	for (const [mode, tok] of Object.entries(MODES)) for (const n of [1, 2, 3]) {
		const c = contrast(tok[`--count-${n}-bright`], tok['--count-track']);
		assert.ok(c >= 3, `${mode}: --count-${n}-bright auf --count-track ${c.toFixed(2)}`);
	}
});

// Korrektur B7: Platzhalter tragen Information (letzter Wert) – Farbe über --muted-foreground (≥ 4,5 : 1 auf allen Flächen,
// siehe TEXTS), nicht die Browser-Vorgabe (Chromium #757575, gemessen 4,1–4,5 : 1)
test('Platzhalter aller Eingaben in --muted-foreground mit voller Deckkraft', () => {
	assert.match(read('src/app.css'), /input::placeholder, textarea::placeholder \{ color: var\(--muted-foreground\); opacity: 1; \}/);
	for (const tok of Object.values(MODES)) for (const s of SURFACES) assert.ok(contrast(tok['--muted-foreground'], tok[s]) >= 4.5, s);
});

// Korrektur B11: Supersatz-Buchstabe im Routineneditor in derselben Gruppenfarbe wie in der Einheit, nicht in --primary
test('Supersatz-Buchstaben: Routineneditor und Einheit nutzen --group-a…d mit ihrem --on-Token', () => {
	// Die Einheit zeigt den Supersatz seit der ruhigen Einheit (18. 12. 2026) als Reiter mit Namen, ohne Buchstaben
	for (const f of ['src/lib/BlockCard.svelte']) {
		const r = rules(styleOf(read(f)));
		for (const g of ['a', 'b', 'c', 'd']) {
			const hit = r.find((x) => x.sel.includes(`[data-g='${g.toUpperCase()}']`));
			assert.ok(hit, `${f}: Gruppe ${g}`);
			assert.match(hit.body, new RegExp(`background: var\\(--group-${g}\\); color: var\\(--on-group-${g}\\)`), f);
		}
	}
	const letter = rules(styleOf(read('src/lib/BlockCard.svelte'))).find((x) => x.sel === '.letter');
	assert.ok(letter && !/--primary/.test(letter.body), 'BlockCard: .letter ohne --primary');
	assert.match(read('src/lib/BlockCard.svelte'), /class="letter" data-g=\{letterOf\(it\)\}/);
});

test('Fokusring ist von den Hinweisen getrennt', () => {
	for (const tok of Object.values(MODES)) assert.notDeepEqual(tok['--ring'], tok['--info']);
	assert.match(read('src/app.css'), /:focus-visible \{ outline: 3px solid var\(--ring\)/);
});

const files = (dir, ext) => readdirSync(new URL(`../../${dir}`, import.meta.url), { recursive: true, withFileTypes: true })
	.filter((d) => d.isFile() && d.name.endsWith(ext))
	.map((d) => join(d.parentPath, d.name));
const rel = (f) => f.split('/src/')[1];
const styleOf = (src) => [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
const rules = (style) => [...style.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const SVELTE = files('src', '.svelte');
const OWN = SVELTE.filter((f) => !f.includes('components/ui'));

test('Komponenten und app.css ohne feste Farben (Hex, rgb, hsl) – nur Tokens', () => {
	const bad = [];
	const fixed = /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/;
	for (const f of SVELTE) {
		const src = readFileSync(f, 'utf8');
		if (fixed.test(styleOf(src))) bad.push(`${rel(f)}: ${fixed.exec(styleOf(src))[0]} im Style`);
		const attr = /\b(fill|stroke|color|background(-color)?|stop-color)\s*[=:]\s*["']?\s*(#[0-9a-fA-F]{3,8}\b|(rgba?|hsla?)\()/.exec(src.replace(/<style[^>]*>[\s\S]*?<\/style>/g, ''));
		if (attr) bad.push(`${rel(f)}: ${attr[0]} im Markup`);
	}
	if (fixed.test(read('src/app.css'))) bad.push(`app.css: ${fixed.exec(read('src/app.css'))[0]}`);
	assert.deepEqual(bad, []);
});

// Flächenfarben sind als Textfarbe zu schwach (nur ≥ 3 : 1); Text in einer Rollenfarbe nutzt ihr -ink-Token.
const FILLS = ['primary', 'info', 'icon-bg', 'success', 'destructive', 'warning', 'record', 'chart-[1-5]', 'group-[a-d]', 'c-z2', 'c-line', 'c-warm', 'acc', 'sup'];
const ON = { primary: 'primary-foreground', info: 'on-info', 'icon-bg': 'on-icon', success: 'on-success', destructive: 'destructive-foreground', warning: 'on-warning', record: 'on-record' };
const onOf = (fill) => ON[fill] || fill.replace(/^(chart|group)-/, 'on-$1-');

test('Text nie in einer Flächenfarbe, Schrift auf einer Farbfläche über ihr --on-Token', () => {
	const bad = [];
	const asText = new RegExp(`(^|[\\s;])color:\\s*var\\(--(${FILLS.join('|')})\\)`);
	for (const f of OWN) {
		for (const { sel, body } of rules(styleOf(readFileSync(f, 'utf8')))) {
			if (asText.test(body)) bad.push(`${rel(f)}: ${sel} → ${asText.exec(body)[0].trim()}`);
			const bg = /(^|[\s;])background(-color)?:\s*var\(--(primary|info|icon-bg|success|destructive|warning|record|chart-[1-5]|group-[a-d])\)/.exec(body);
			const color = /(^|[\s;])color:\s*([^;]+)/.exec(body);
			if (bg && color && color[2].trim() !== `var(--${onOf(bg[3])})`) bad.push(`${rel(f)}: ${sel} → auf --${bg[3]} gehört var(--${onOf(bg[3])}), nicht ${color[2].trim()}`);
		}
	}
	assert.deepEqual(bad, []);
});

test('Eingaben und Schalter haben Rahmen bzw. Spur mit ≥ 3 : 1 (--control-border), nicht die dekorative Linie', () => {
	const bad = [];
	const sources = [['app.css', read('src/app.css')], ...OWN.map((f) => [rel(f), styleOf(readFileSync(f, 'utf8'))])];
	for (const [name, style] of sources) {
		for (const { sel, body } of rules(style)) {
			if (!/(^|[\s,>])(input|select|textarea)\b(?![^,]*(::after|::before|\[type='range'\]))/.test(sel)) continue;
			if (/(^|[\s;])(border(-color)?|background(-color)?):[^;]*var\(--(line|border|soft|muted)\)/.test(body)) bad.push(`${name}: ${sel}`);
		}
	}
	assert.deepEqual(bad, []);
	const app = read('src/app.css');
	assert.match(app, /input, select, textarea \{[^}]*border: 1px solid var\(--control-border\)/);
	assert.match(app, /input\.switch \{[^}]*background: var\(--switch-track-off\)/);
});

// Knöpfe, Chips, Stepper und Auswahlkreise sind Bedienelemente: Rand über --control-border (≥ 3 : 1), nicht die dekorative Linie
// Chips, Radio-Karten und ihre Auswahlmarke sind seit R2 Grundbausteine (Chip.svelte, ChoiceCard.svelte) mit Regeln in app.css.
const CONTROLS = [
	['app.css', '.tl-chip'], ['app.css', '.tl-choice'], ['app.css', '.tl-choice-mark'], ['lib/ExercisePicker.svelte', '.mark'],
	['lib/NumStepper.svelte', '.row'], ['routes/einheit/SessionHeader.svelte', '.clock'], ['routes/einheit/StepperCol.svelte', '.row'],
	['lib/ActivityThumb.svelte', 'button.thumb']
];

test('Knöpfe, Chips und Stepper haben einen Rand mit ≥ 3 : 1 (--control-border)', () => {
	const bad = [];
	const weak = /(^|[\s;])border(-color)?:[^;]*var\(--(line|border)\)/;
	for (const f of OWN) {
		for (const { sel, body } of rules(styleOf(readFileSync(f, 'utf8')))) {
			if (/(^|[\s,>(])(button\b|\.m?chip span)/.test(sel) && weak.test(body)) bad.push(`${rel(f)}: ${sel}`);
		}
	}
	for (const [file, sel] of CONTROLS) {
		const src = read(`src/${file}`);
		const r = rules(file.endsWith('.css') ? src : styleOf(src)).filter((x) => x.sel === sel && /(^|[\s;])border:/.test(x.body));
		if (!r.length) bad.push(`${file}: ${sel} ohne Rand`);
		for (const x of r) if (!/border: \d+px solid var\(--control-border\)/.test(x.body)) bad.push(`${file}: ${sel} → ${/border:[^;]*/.exec(x.body)[0]}`);
	}
	// shadcn-Knopf „outline“: in beiden Modi --input (= --control-border), nicht --border
	const outline = /outline: "([^"]*)"/.exec(read('src/lib/components/ui/button/button.svelte'))[1].split(' ');
	if (!outline.includes('border-input') || outline.some((c) => /(^|:)border-border$/.test(c))) bad.push(`button.svelte outline: ${outline.filter((c) => c.includes('border-')).join(' ')}`);
	assert.deepEqual(bad, []);
	assert.match(css, /--input: var\(--control-border\)/);
});

test('Zone-2-Timer ist vom Aufwärm-Timer unterscheidbar (Ring wie im Wochendiagramm)', () => {
	const style = rules(styleOf(einheitSource()));
	const rc = (sel) => /--rc: var\(--([\w-]+)\)/.exec(style.find((x) => x.sel === sel).body)[1];
	assert.equal(rc('.timer'), 'chart-2');
	assert.equal(rc(".timer[data-zone2='true']"), 'chart-1');
	for (const tok of Object.values(MODES)) assert.notDeepEqual(tok['--chart-2'], tok['--chart-1']);
});

// Altnamen: --acc, --sup, --on-color (R1) und seit 19. 12. 2026 --bg, --ink, --mute, --line, --soft, --c-line, --c-z2,
// --c-warm, --disp – weder verwendet noch erzeugt (semantische Namen gleichen Werts)
const OLD_NAMES = 'acc|sup|on-color|bg|ink|mute|line|soft|c-line|c-z2|c-warm|disp';
test('Altnamen sind ersetzt und nicht mehr erzeugt', () => {
	const re = new RegExp(`var\\(--(${OLD_NAMES})[,)]|(^|[^\\w-])--(${OLD_NAMES}):`, 'm');
	const bad = [...SVELTE, ...files('src', '.css'), ...files('src', '.js')].filter((f) => re.test(readFileSync(f, 'utf8'))).map(rel);
	assert.deepEqual(bad, []);
});

// Ungenutzte Bewegungs-Tokens (19. 12. 2026 entfernt): kommen nicht zurück, ohne dass sie jemand verwendet
test('Keine ungenutzten Bewegungs-Tokens (--dur-fast, --dur-celebrate, --dur-theme, --ease-spring)', () => {
	for (const k of ['--dur-fast', '--dur-celebrate', '--dur-theme', '--ease-spring', '--count-1-ink']) assert.ok(!css.includes(`${k}:`), k);
});

test('Plan-Check, Tipps und Planvorschlag ohne --warning (Hinweise bleiben neutral)', () => {
	for (const name of ['PlanCheck', 'CheckItems', 'WhySheet', 'TipCard', 'TipLine', 'PlanPreview']) {
		assert.doesNotMatch(read(`src/lib/${name}.svelte`), /--warning/, name);
	}
});

test('Kein light-dark() und kein prefers-color-scheme in Komponenten', () => {
	const bad = SVELTE.filter((f) => /light-dark\(|prefers-color-scheme/.test(readFileSync(f, 'utf8'))).map(rel);
	assert.deepEqual(bad, []);
});

// Fortschrittsbalken der Einheit: offene Segmente (Spur --muted) sind auf --background kaum zu sehen
// (≈ 1,06 : 1), deshalb trägt jedes Segment einen Rahmen in --control-border (≥ 3 : 1 gegen den Grund).
test('Fortschrittsbalken der Einheit: Segmente mit Rahmen in --control-border (≥ 3 : 1 gegen --background)', () => {
	const seg = rules(styleOf(einheitSource())).find((r) => r.sel === '.prog .seg');
	assert.ok(seg, '.prog .seg fehlt');
	assert.match(seg.body, /box-shadow: inset 0 0 0 1px var\(--control-border\)/);
	for (const tok of Object.values(MODES)) assert.ok(contrast(tok['--control-border'], tok['--background']) >= 3);
});

// Review E8: Im Sheet „+“ ist der Grund einer gesperrten Option („ab 20 kg im Gewichtsfeld“) die eigentliche Information.
// button:disabled dimmt global auf 0,5 (≈ 2 : 1); deshalb dort opacity 1 und nur Titel und Icon gedimmt.
test('„+“-Sheet: Grund einer gesperrten Option voll lesbar (--muted-foreground ≥ 4,5 : 1 auf --card)', () => {
	const list = rules(styleOf(read('src/routes/einheit/PlusSheet.svelte')));
	const dis = list.find((r) => r.sel === '.plusopt:disabled');
	assert.ok(dis, '.plusopt:disabled fehlt');
	assert.match(dis.body, /opacity: 1/);
	assert.ok(!list.some((r) => /\.plusopt:disabled[^,]*small/.test(r.sel) && /opacity/.test(r.body)), 'Grund nicht abschwächen');
	assert.match(list.find((r) => r.sel === '.plusopt small')?.body || '', /color: var\(--muted-foreground\)/);
	for (const [mode, tok] of Object.entries(MODES)) assert.ok(contrast(tok['--muted-foreground'], tok['--card']) >= 4.5, mode);
});

// Verschlanken S2, Prüfung: Auf einer Tönung erreicht -ink nur knapp 4,5 : 1. Text, der im Grundzustand über die
// Deckkraft abgeschwächt ist (z. B. „62,5 × 12“ und „2 in Reserve“ im Satzknopf), braucht im getönten Gewählt-Zustand
// eine Regel mit opacity: 1, sonst fällt er unter 4,5 : 1.
test('Gewählt getönt (N7): Text darin nie über opacity < 1 abgeschwächt', () => {
	const bad = [];
	const STATE = /\[aria-(pressed|checked|current|selected)=['"]?true['"]?\]/;
	const sels = (r) => r.sel.split(',').map((x) => x.trim());
	const check = (name, style) => {
		const list = rules(style);
		const tinted = list.flatMap((r) => (/background:\s*var\(--[\w-]+-soft\)/.test(r.body) ? sels(r).filter((s) => STATE.test(s)) : []));
		for (const t of tinted) {
			const base = t.replace(STATE, '');
			for (const r of list) {
				const op = /(^|[;\s])opacity:\s*([\d.]+)/.exec(r.body);
				if (!op || +op[2] >= 1) continue;
				for (const s of sels(r).filter((x) => x.startsWith(base + ' '))) {
					const child = s.slice(base.length);
					if (!list.some((o) => /opacity:\s*1\s*(;|$)/.test(o.body) && sels(o).includes(t + child))) bad.push(`${name}: ${s} (opacity ${op[2]}) in ${t}`);
				}
			}
		}
	};
	for (const f of OWN) check(rel(f), styleOf(readFileSync(f, 'utf8')));
	check('app.css', read('src/app.css'));
	assert.deepEqual(bad, []);
	for (const tok of Object.values(MODES)) assert.ok(contrast(tok['--foreground'], tok['--card']) >= 4.5, 'neutraler Leerwert im Segment');
});

// Verschlanken S3 (N10, N11): Info-Punkt und abgehobener Tipp nur über Rollen-Tokens; die Paare explizit je Modus.
test('Info-Knopf (N10) und Tipp (N11): Tönungen und Rand mit genug Kontrast, nur Rollen-Tokens', () => {
	const app = read('src/app.css');
	const dot = /\.tl-info-dot \{([^}]*)\}/.exec(app)?.[1] || '';
	assert.match(dot, /background: var\(--info-dot-surface\)/);
	assert.match(dot, /border: 1px solid var\(--control-border\)/);
	assert.match(dot, /color: var\(--info-ink\)/);
	assert.match(css, /--info-dot-surface: var\(--info-soft\);/);
	assert.match(app, /\.tl-info\[aria-expanded='true'\] \.tl-info-dot, \.tl-info\[data-open\] \.tl-info-dot \{ background: var\(--info\); border-color: var\(--info\); color: var\(--on-info\); \}/);
	assert.match(app, /\.tl-bubble \{[^}]*background: var\(--muted\); color: var\(--foreground\)/);
	const tip = styleOf(read('src/lib/TipCard.svelte'));
	assert.match(tip, /border-left: var\(--tip-edge\) solid var\(--info\)/);
	assert.match(tip, /\.tc-ico \{[^}]*background: var\(--info\); color: var\(--on-info\)/);
	assert.match(tip, /\.tc-eyebrow \{[^}]*color: var\(--info-ink\)/);
	assert.match(tip, /\.tc-text \{[^}]*color: var\(--foreground\)/);
	assert.doesNotMatch(read('src/lib/TipCard.svelte'), /class="card /, 'Tipp ohne Kartenfläche');
	assert.match(styleOf(read('src/lib/TipLine.svelte')), /border-left: var\(--tip-edge\) solid var\(--info\)/);
	for (const [mode, tok] of Object.entries(MODES)) {
		const need = (a, b, min) => assert.ok(contrast(tok[a], tok[b]) >= min, `${mode}: ${a} auf ${b} ${contrast(tok[a], tok[b]).toFixed(2)} < ${min}`);
		for (const s of ['--info-soft', '--card', '--background', '--muted']) need('--info-ink', s, 4.5); // „i“, Überzeile, Textknopf
		need('--on-info', '--info', 4.5); // „i“ im offenen Punkt, Icon in der Tipp-Kachel
		for (const s of ['--background', '--card', '--muted']) need('--control-border', s, 3); // Rand des Punkts
		for (const s of ['--background', '--card']) need('--info', s, 3); // Kante des Tipps, offener Punkt
		need('--foreground', '--muted', 4.5); // Blase
		need('--foreground', '--background', 4.5); // Tipp-Text ohne Kartenfläche
	}
});

// Bewegung, Schnitt M1 (docs/konzepte/animationen.md): neue Farbverwendungen nur über Rollen-Tokens, je Modus geprüft.
test('Bewegung (M1): Restzeit, Leuchten, Tab-Anzeiger und Lade-Gerüst nur über Rollen-Tokens mit genug Kontrast', () => {
	const toast = styleOf(read('src/lib/UndoToast.svelte'));
	assert.match(toast, /\.left \{[^}]*background: var\(--background\)/, 'Restzeit in der Gegenfarbe des Hinweises');
	assert.doesNotMatch(toast, /\.left \{[^}]*--primary/, 'Orange hat auf der Umkehrfläche zu wenig Kontrast');
	const tab = styleOf(read('src/lib/TabBar.svelte'));
	assert.match(tab, /\.ind::before \{[^}]*background: var\(--primary\)/);
	assert.match(tab, /\.ind-pill \{[^}]*background: var\(--tab-pill-bg\); box-shadow: var\(--tab-pill-ring\)/);
	const app = read('src/app.css');
	assert.match(app, /input\.switch::before \{[^}]*var\(--primary\)/);
	assert.match(app, /\.tl-ok-mark::after \{[^}]*var\(--success\)/);
	assert.match(app, /\.tl-skeleton \{[^}]*background: var\(--muted\)/);
	assert.match(app, /:is\(a\.card, a\[data-slot='card'\], \.tl-press-card\)::before \{[^}]*box-shadow: inset 0 0 0 2px var\(--primary\)/);
	for (const [mode, tok] of Object.entries(MODES)) {
		const need = (a, b, min) => assert.ok(contrast(tok[a], tok[b]) >= min, `${mode}: ${a} auf ${b} ${contrast(tok[a], tok[b]).toFixed(2)} < ${min}`);
		need('--background', '--foreground', 3); // Restzeit-Balken auf dem Hinweis (Umkehrfläche --foreground)
		need('--primary', '--tabbar-bg' in tok ? '--tabbar-bg' : '--background', 3); // gleitender Balken der Tab-Leiste
		for (const s of ['--card', '--background']) { need('--primary', s, 3); need('--success', s, 3); } // Druckrand (F5 b), Ring (D8 b)
		need('--foreground', '--muted', 4.5); // Text neben einem Lade-Gerüst bleibt lesbar
	}
});

// Redesign R4: drei Themes. Jedes legt alle Komponenten-Tokens selbst fest (keine Lücke „wie Studio“), die Regeln der
// Titeltreppe, Grundstufe und Trefferflächen gelten in jedem; die Vorschau der Theme-Karten zeigt die echten Farben.
test('R4: Puls und Klar legen alle Komponenten-Tokens fest, Regeln der Grundstufe gelten je Theme', async () => {
	const { FORM, THEMES: RAW, SEMANTIC } = await import('../../scripts/tokens/themes.mjs');
	const keys = Object.keys(FORM.studio).sort();
	const px = (v) => +/^([\d.]+)px$/.exec(v)?.[1];
	for (const t of THEMES) {
		assert.deepEqual(Object.keys(FORM[t]).sort(), keys, t);
		const f = FORM[t];
		// Titeltreppe (N3–N5): Seitentitel ≥ 1,25 × Abschnittstitel, Abschnitt ohne Kachel, Linie, Balken
		assert.ok(px(f['--page-title-sub-size']) >= 1.25 * px(f['--section-title-size']), t);
		assert.equal(f['--section-title-tile-bg'], 'transparent', t);
		assert.equal(f['--section-title-bar-w'], '0px', t);
		assert.equal(f['--section-title-line'], '0 solid transparent', t);
		// Hauptaktion 48 px (N6), Felder 44/48 (N12), Zeilen 48/52 (N1), Trefferflächen ≥ 44
		assert.equal(f['--btn-height'], '48px', t);
		assert.equal(f['--control-h'], '44px', t);
		assert.equal(f['--control-h-lg'], '48px', t);
		assert.ok(px(f['--btn-secondary-height']) >= 44 && px(f['--row-min']) >= 48 && px(f['--acc-row-min']) >= 44, t);
		// Kennzahl-Zelle nie getönt (getönt heißt „gewählt“, N7)
		assert.doesNotMatch(f['--kpi-bg'], /-soft\)/, t);
		// Standardfarben weit genug von Erfolg/Fehler (ΔE_OK ≥ 0,08) und Warnung/Bestwert (≥ 0,05), jede Palettenfarbe von Erfolg/Fehler
		const dE = (x, y) => { const ab = (c) => [c[0], c[1] * Math.cos((c[2] * Math.PI) / 180), c[1] * Math.sin((c[2] * Math.PI) / 180)]; const [p, q] = [ab(x), ab(y)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
		const th = RAW[t];
		for (const m of ['light', 'dark']) {
			for (const p of th.palette) for (const k of ['success', 'destructive']) assert.ok(dE(p.c || p[m], SEMANTIC[k].c) >= 0.08, `${t} ${m} ${p.id} ~ ${k}`);
			for (const role of ['accent', 'info', 'chart']) {
				const p = th.palette.find((x) => x.id === th.defaults[role]);
				for (const k of ['warning', 'record']) assert.ok(dE(p.c || p[m], SEMANTIC[k].c) >= 0.05, `${t} ${m} ${role} ~ ${k}`);
			}
		}
	}
	// Puls: Karten über Schatten statt Rand, Tab-Leiste aus Glas mit fertiger Farbe (kein color-mix, Safari < 16.2)
	assert.equal(FORM.puls['--card-border-width'], '0px');
	assert.equal(FORM.puls['--tabbar-bg'], 'var(--glass)');
	assert.doesNotMatch(css, /color-mix\(/);
	assert.match(bodyOf(root('puls')), /--glass: oklch\(1 0 0 \/ 0\.9\);/);
	// Klar: Akzent „Tinte“ (Fläche fast wie die Schrift), Punkt am aktiven Tab
	assert.equal(FORM.klar['--tab-dot'], '5px');
	assert.equal(FORM.studio['--tab-dot'], '0px');
});

test('R4: Vorschau der Theme-Karten = Farben des jeweiligen Themes im Modus', () => {
	// alle Blöcke von :root bzw. :root[data-mode='dark'] zusammen (Studio-Farben, danach die Vorschau aller Themes)
	const all = (sel) => oklchOf([...css.matchAll(new RegExp(`\\n\\t${sel} \\{\\n([^}]*)\\}`, 'g'))].map((m) => m[1]).join('\n'));
	const pvLight = all(':root'), pvDark = all(":root\\[data-mode='dark'\\]");
	for (const t of THEMES) {
		for (const k of ['--background', '--card', '--foreground', '--primary', '--primary-foreground', '--icon']) {
			assert.deepEqual(pvLight[`--pv-${t}-${k.slice(2)}`], MODES[`${t} light`][k], `${t} hell ${k}`);
			assert.deepEqual(pvDark[`--pv-${t}-${k.slice(2)}`], MODES[`${t} dark`][k], `${t} dunkel ${k}`);
		}
	}
	const picker = read('src/lib/ThemePicker.svelte');
	assert.match(picker, /aria-hidden="true"/);
	assert.match(picker, /role="radiogroup"/);
});

// Tab-Leiste (19. 12. 2026, WCAG 1.4.11): Die Pille des aktiven Tabs (Ring bzw. Fläche) hebt sich ≥ 3 : 1 von der Leiste ab (Glas = Karte
// mit 90 % Deckkraft über dem Hintergrund, deshalb gegen beide), das Icon darauf ≥ 4,5 : 1. Themes ohne Pille zeigen den
// aktiven Tab über Balken (Studio) bzw. Punkt (Klar), ebenfalls ≥ 3 : 1; die Beschriftung bleibt ≥ 4,5 : 1 auf der Leiste.
test('Tab-Leiste: Pille ≥ 3 : 1 gegen die Leiste, Icon darauf ≥ 4,5 : 1 (alle Themes, beide Modi)', async () => {
	const { FORM } = await import('../../scripts/tokens/themes.mjs');
	const ref = (v) => /^var\((--[\w-]+)\)$/.exec(v)?.[1];
	const bad = [];
	for (const t of THEMES) for (const m of ['light', 'dark']) {
		const tok = MODES[`${t} ${m}`], f = { ...FORM.studio, ...FORM[t] };
		const need = (a, b, min, what) => { const c = contrast(tok[a], tok[b]); if (c < min) bad.push(`${t} ${m} ${what}: ${a} gegen ${b} ${c.toFixed(2)}`); };
		const pill = f['--tab-pill-bg'];
		for (const bar of ['--card', '--background']) {
			need(ref(f['--tab-active-fg']), bar, 4.5, 'Beschriftung');
			if (pill === 'transparent') {
				assert.ok(f['--tab-bar-h'] !== '0px' || f['--tab-dot'] !== '0px', `${t}: ohne Pille braucht der aktive Tab Balken oder Punkt`);
				if (f['--tab-bar-h'] !== '0px') need('--primary', bar, 3, 'Balken');
				if (f['--tab-dot'] !== '0px') need(ref(f['--tab-active-icon']), bar, 3, 'Punkt');
			} else {
				assert.ok(ref(pill), `${t}: --tab-pill-bg verweist auf ein Farb-Token`);
				const ring = /^inset 0 0 0 2px var\((--[\w-]+)\)$/.exec(f['--tab-pill-ring'] || '')?.[1];
				need(ring || ref(pill), bar, 3, ring ? 'Ring der Pille' : 'Pille');
			}
		}
		if (pill !== 'transparent') {
			need(ref(f['--tab-active-icon']), ref(pill), 4.5, 'Icon auf der Pille');
			// N7: gewählt ist nie eine Aktionsfläche, die Pille bleibt getönt
			assert.notEqual(pill, 'var(--primary)', `${t}: Pille nicht in der Farbe der Hauptaktion`);
		}
	}
	assert.deepEqual(bad, []);
});
