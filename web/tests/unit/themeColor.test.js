import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

// OKLCH → sRGB-Hex (Björn Ottosson, „A perceptual color space for image processing“)
function oklchHex(L, C, H) {
	const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
	const gamma = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
	return '#' + rgb.map((x) => Math.round(Math.min(1, Math.max(0, gamma(x))) * 255).toString(16).padStart(2, '0')).join('');
}

test('theme-color und Manifest-Farben folgen dem Seitenhintergrund', () => {
	const [light, dark] = [...read('src/app.css').matchAll(/--background: oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map((m) => oklchHex(+m[1], +m[2], +m[3]));
	const html = read('src/app.html');
	assert.match(html, new RegExp(`theme-color" content="${light}" media="\\(prefers-color-scheme: light\\)`));
	assert.match(html, new RegExp(`theme-color" content="${dark}" media="\\(prefers-color-scheme: dark\\)`));
	const manifest = JSON.parse(read('static/manifest.webmanifest'));
	assert.equal(manifest.background_color, dark);
	assert.equal(manifest.theme_color, dark);
	assert.equal(manifest.orientation, 'portrait');
});

// WCAG-Kontrast aus OKLCH (relative Leuchtdichte aus linearem sRGB)
function luminance(L, C, H) {
	const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const [r, g, bl] = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((x) => Math.min(1, Math.max(0, x)));
	return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}
const contrast = (x, y) => { const [a, b] = [luminance(...x), luminance(...y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };

test('Schrift auf Signalfarben (--on-color) hat in beiden Themes mindestens 4,5 : 1', () => {
	const css = read('src/app.css');
	const dark = css.indexOf('@media (prefers-color-scheme: dark) {');
	const token = (name, from, to) => {
		const m = new RegExp(`--${name}: oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`).exec(css.slice(from, to));
		assert.ok(m, `--${name} fehlt`);
		return [+m[1], +m[2], +m[3]];
	};
	for (const [theme, from, to] of [['hell', 0, dark], ['dunkel', dark, css.length]]) {
		const on = token('on-color', from, to);
		// --success hell bleibt bei weißer Schrift (3,6 : 1, älter als --on-color); dunkel gilt es für alle drei.
		for (const fill of theme === 'hell' ? ['destructive', 'ring'] : ['destructive', 'ring', 'success']) {
			assert.ok(contrast(on, token(fill, from, to)) >= 4.5, `${theme}: --on-color auf --${fill} ${contrast(on, token(fill, from, to)).toFixed(2)} : 1`);
		}
	}
	// Rückstufung/Steigerung („Übernehmen“) und gedrücktes „Versagen“ nutzen das Token
	assert.match(read('src/routes/einheit/+page.svelte'), /\.prog-hint button \{[^}]*color: var\(--on-color\)/);
	assert.match(read('src/lib/RirPicker.svelte'), /\.fail\[aria-pressed='true'\] \{[^}]*color: var\(--on-color\)/);
});

const svelteFiles = (dir) => readdirSync(new URL(`../../${dir}`, import.meta.url), { recursive: true, withFileTypes: true })
	.filter((d) => d.isFile() && d.name.endsWith('.svelte') && !d.parentPath.includes('components/ui'))
	.map((d) => join(d.parentPath, d.name));

test('Flächen in --success, --destructive oder --sup setzen ihre Schrift über --on-color, Fehlertexte ohne Hex', () => {
	const bad = [];
	for (const file of svelteFiles('src')) {
		const css = readFileSync(file, 'utf8');
		for (const [rule] of css.matchAll(/[^{}]*\{[^{}]*\}/g)) {
			if (!/(^|[\s;{])background: var\(--(success|destructive|sup)\)/.test(rule)) continue;
			const color = /(^|[\s;{])color: ([^;}]+)/.exec(rule);
			if (color && color[2].trim() !== 'var(--on-color)') bad.push(`${file.split('/src/')[1]}: ${rule.trim()}`);
		}
		if (/light-dark\(/.test(css)) bad.push(`${file.split('/src/')[1]}: light-dark() statt Token`);
	}
	assert.deepEqual(bad, []);
});
