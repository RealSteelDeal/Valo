import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tokensCss, backgroundHex } from '../../scripts/tokens.mjs';
import { THEME_COLORS } from '../../src/lib/appearanceBoot.js';
import { ICON_BG } from '../../scripts/brand/assets.mjs';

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

/** Farb-Tokens eines Modus aus der ausgelieferten tokens.css (nur deckende oklch-Werte). */
function tokensOf(mode) {
	const dark = css.indexOf('@media (prefers-color-scheme: dark)');
	const part = mode === 'light' ? css.slice(0, dark) : css.slice(dark, css.indexOf('\n\t}\n', dark));
	return Object.fromEntries([...part.matchAll(/(--[\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);/g)].map((m) => [m[1], [+m[2], +m[3], +m[4]]]));
}
const MODES = { light: tokensOf('light'), dark: tokensOf('dark') };

test('src/tokens.css ist der aktuelle Stand des Generators (npm run tokens)', () => {
	assert.equal(css, tokensCss());
});

test('theme-color und Manifest-Farben = Hex von --background (Manifest: dunkel)', () => {
	const light = hex(MODES.light['--background']), dark = hex(MODES.dark['--background']);
	assert.deepEqual(backgroundHex(), { light, dark });
	// Startskript setzt theme-color je aufgelöstem Modus; die beiden Metas in app.html sind nur der Rückfall ohne Skript
	assert.deepEqual(THEME_COLORS.studio, { light, dark });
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

test('Modus: data-mode erzwingt Hell/Dunkel, ohne Attribut gilt das System (gleiche Werte je Modus)', () => {
	const body = (sel) => {
		const i = css.indexOf(`${sel} {`);
		assert.ok(i >= 0, `${sel} fehlt`);
		return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)).replace(/\s+/g, ' ').trim();
	};
	assert.equal(body(":root[data-mode='dark']"), body(":root:not([data-mode='light'])"));
	assert.equal(body(":root[data-mode='light'] .tl-hero"), body(":root:not([data-mode='dark']) .tl-hero"));
	assert.match(body(":root[data-mode='dark']"), /color-scheme: dark;/);
	assert.match(css, /@media \(prefers-color-scheme: dark\) \{\s+:root:not\(\[data-mode='light'\]\) \{/);
	assert.match(css, /@media not \(prefers-color-scheme: dark\) \{\s+:root:not\(\[data-mode='dark'\]\) \.tl-hero \{/);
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
	['lib/NumStepper.svelte', '.row'], ['routes/einheit/+page.svelte', '.pp'], ['routes/einheit/+page.svelte', '.clock'], ['routes/einheit/+page.svelte', '.row'],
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
	const style = rules(styleOf(read('src/routes/einheit/+page.svelte')));
	const rc = (sel) => /--rc: var\(--([\w-]+)\)/.exec(style.find((x) => x.sel === sel).body)[1];
	assert.equal(rc('.timer'), 'c-warm');
	assert.equal(rc(".timer[data-zone2='true']"), 'c-z2');
	const alias = (k) => new RegExp(`--${k}: var\\(--([\\w-]+)\\)`).exec(css)[1];
	for (const tok of Object.values(MODES)) assert.notDeepEqual(tok[`--${alias('c-warm')}`], tok[`--${alias('c-z2')}`]);
});

test('Altnamen --acc, --sup und --on-color sind ersetzt', () => {
	const bad = [...SVELTE, ...files('src', '.css'), ...files('src', '.js')].filter((f) => /var\(--(acc|sup|on-color)\)|--(acc|sup|on-color):/.test(readFileSync(f, 'utf8'))).map(rel);
	assert.deepEqual(bad, []);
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

// Fortschrittsbalken der Einheit: offene Segmente (Spur --soft = --muted) sind auf --background kaum zu sehen
// (≈ 1,06 : 1), deshalb trägt jedes Segment einen Rahmen in --control-border (≥ 3 : 1 gegen den Grund).
test('Fortschrittsbalken der Einheit: Segmente mit Rahmen in --control-border (≥ 3 : 1 gegen --background)', () => {
	const seg = rules(styleOf(read('src/routes/einheit/+page.svelte'))).find((r) => r.sel === '.prog .seg');
	assert.ok(seg, '.prog .seg fehlt');
	assert.match(seg.body, /box-shadow: inset 0 0 0 1px var\(--control-border\)/);
	for (const tok of Object.values(MODES)) assert.ok(contrast(tok['--control-border'], tok['--background']) >= 3);
});

// Review E8: Im Sheet „+“ ist der Grund einer gesperrten Option („ab 20 kg im Gewichtsfeld“) die eigentliche Information.
// button:disabled dimmt global auf 0,5 (≈ 2 : 1); deshalb dort opacity 1 und nur Titel und Icon gedimmt.
test('„+“-Sheet: Grund einer gesperrten Option voll lesbar (--muted-foreground ≥ 4,5 : 1 auf --card)', () => {
	const list = rules(styleOf(read('src/routes/einheit/+page.svelte')));
	const dis = list.find((r) => r.sel === '.plusopt:disabled');
	assert.ok(dis, '.plusopt:disabled fehlt');
	assert.match(dis.body, /opacity: 1/);
	assert.ok(!list.some((r) => /\.plusopt:disabled[^,]*small/.test(r.sel) && /opacity/.test(r.body)), 'Grund nicht abschwächen');
	assert.match(list.find((r) => r.sel === '.plusopt small')?.body || '', /color: var\(--mute\)/);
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
	assert.match(tab, /\.ind-pill \{[^}]*background: var\(--tab-pill-bg\)/);
	const app = read('src/app.css');
	assert.match(app, /input\.switch::before \{[^}]*var\(--primary\)/);
	assert.match(app, /\.tl-ok-mark::after \{[^}]*var\(--success\)/);
	assert.match(app, /\.tl-skeleton \{[^}]*background: var\(--muted\)/);
	assert.match(app, /:is\(a\.card, a\[data-slot='card'\], \.tl-press-card\)::before \{[^}]*box-shadow: inset 0 0 0 2px var\(--primary\)/);
	for (const [mode, tok] of Object.entries(MODES)) {
		const need = (a, b, min) => assert.ok(contrast(tok[a], tok[b]) >= min, `${mode}: ${a} auf ${b} ${contrast(tok[a], tok[b]).toFixed(2)} < ${min}`);
		need('--background', '--foreground', 3); // Restzeit-Balken auf dem Hinweis (Umkehrfläche --ink)
		need('--primary', '--tabbar-bg' in tok ? '--tabbar-bg' : '--background', 3); // gleitender Balken der Tab-Leiste
		for (const s of ['--card', '--background']) { need('--primary', s, 3); need('--success', s, 3); } // Druckrand (F5 b), Ring (D8 b)
		need('--foreground', '--muted', 4.5); // Text neben einem Lade-Gerüst bleibt lesbar
	}
});
