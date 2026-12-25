// Erzeugt die Bilder der Marke (R6, design.md 2.2) aus design/logo: PWA-Icons, maskable, apple-touch-icon,
// Favicons (16/32 aus der kleinen Variante, dazu favicon.ico), Mitteilungs-Badge, Kopf der Mails (Zeichen und Wortmarke), Startbilder für das iPhone und
// App-Icon samt Startbild der iPhone-App (web/ios, seit 25. 12. 2026). Gerendert mit dem Chromium von Playwright (vorhandene Abhängigkeit),
// danach ohne Alphakanal neu kodiert, wo das Bild deckend ist. Schreibt außerdem die Startbild-Links in app.html.
//
//   node scripts/brand.mjs            (danach die Dateien einchecken; der Unit-Test prüft Größen und Links)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { ICONS, APP_ICON_1024, IOS_APP_ICON, IOS_SPLASH, iosSplashMark, SPLASH, splashFile, splashLinks, MARK_BOX, ICON_BG, MAIL_HEAD, inSafeZone } from './brand/assets.mjs';
import { decodePng, encodePng, dropOpaqueAlpha, encodeIco } from './brand/png.mjs';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOGO = join(WEB, '..', 'design', 'logo');
const STATIC = join(WEB, 'static');

const svgOf = (name) => readFileSync(join(LOGO, name), 'utf8');
/** Inneres eines SVG (ohne Titel), für das Startbild neu zusammengesetzt. */
const inner = (svg) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<title>.*?<\/title>/, '');

function splashSvg({ w, h, dpr, mark: markWidth }) {
	const W = w * dpr, H = h * dpr, s = (markWidth ?? 0.3 * Math.min(W, H)) / MARK_BOX.w;
	const x = W / 2 - (MARK_BOX.x + MARK_BOX.w / 2) * s, y = H / 2 - (MARK_BOX.y + MARK_BOX.h / 2) * s;
	// Zeichen aus dem App-Icon ohne dessen Fläche
	const mark = inner(svgOf('a-app-icon.svg')).replace(/<rect width="1024" height="1024"[^>]*\/>/, '');
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${ICON_BG}"/><g transform="translate(${x} ${y}) scale(${s})">${mark}</g></svg>`;
}

async function render(page, svg, w, h, { transparent = false, color } = {}) {
	await page.setViewportSize({ width: w, height: h });
	const sized = svg.replace(/^<svg /, `<svg width="${w}" height="${h}" `);
	await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block${color ? `;color:${color}` : ''}}</style>${sized}`);
	const shot = await page.screenshot({ omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
	return encodePng(dropOpaqueAlpha(decodePng(shot)));
}

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const page = await browser.newPage({ deviceScaleFactor: 1 });
const written = [];
const out = (path, buf) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, buf); written.push(path); };

// Maskable-Icons rendern dieselbe Quelle; MARK_BOX beschreibt das Zeichen in a-app-icon.svg
for (const icon of ICONS.filter((i) => i.maskable)) {
	if (icon.src !== 'a-app-icon.svg' || !inSafeZone(MARK_BOX)) {
		throw new Error(`${icon.file}: Zeichen liegt nicht im Sicherheitskreis – a-app-icon.svg bzw. MARK_BOX anpassen`);
	}
}

const bySize = {};
for (const icon of ICONS) {
	const png = await render(page, svgOf(icon.src), icon.size, icon.size, icon);
	out(join(STATIC, icon.file), png);
	if (icon.src === 'a-klein-favicon.svg') bySize[icon.size] = png;
}
out(join(STATIC, 'favicon.ico'), encodeIco([16, 32].map((size) => ({ size, png: bySize[size] }))));
{
	const png = await render(page, svgOf(APP_ICON_1024.src), 1024, 1024);
	out(join(LOGO, APP_ICON_1024.file), png);
	out(join(WEB, IOS_APP_ICON), png);
}

// Kopf der Mails (backend/admin/mails.go, 17. 12. 2026): Zeichen und Wortmarke als ein Bild auf Studio dunkel, doppelt
// scharf; als Text las das Postfach „VALO“ in die Vorschauzeile.
{
	const w = 578, h = 160;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect x="-8" y="-8" width="${w + 16}" height="${h + 16}" fill="${ICON_BG}"/>${inner(svgOf('wortmarke-a.svg'))}</svg>`;
	out(join(STATIC, MAIL_HEAD.file), await render(page, svg, MAIL_HEAD.w * 2, MAIL_HEAD.h * 2, { color: '#f7f7f7' }));
}

rmSync(join(STATIC, 'splash'), { recursive: true, force: true });
for (const d of SPLASH) out(join(STATIC, splashFile(d)), await render(page, splashSvg(d), d.w * d.dpr, d.h * d.dpr));
{
	const { size, dir, files } = IOS_SPLASH;
	const png = await render(page, splashSvg({ w: size, h: size, dpr: 1, mark: iosSplashMark() }), size, size);
	for (const file of files) out(join(WEB, dir, file), png);
}
await browser.close();

// SVG-Icons: volles App-Icon fürs Manifest, kleine Variante als Favicon
copyFileSync(join(LOGO, 'a-app-icon.svg'), join(STATIC, 'icon.svg'));
copyFileSync(join(LOGO, 'a-klein-favicon.svg'), join(STATIC, 'favicon.svg'));

const appHtml = join(WEB, 'src', 'app.html');
const html = readFileSync(appHtml, 'utf8');
const next = html.replace(/(<!-- startbild:start[^>]*-->)[\s\S]*?(\n\t\t<!-- startbild:end -->)/, `$1\n${splashLinks()}$2`);
if (next === html && !html.includes(splashLinks())) throw new Error('app.html: Markierungen startbild fehlen');
writeFileSync(appHtml, next);

console.log(`${written.length} Bilder, ${readdirSync(join(STATIC, 'splash')).length} Startbilder`);
