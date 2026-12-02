import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
