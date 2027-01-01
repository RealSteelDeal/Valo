// Stockfotos von Menschen beim Training (Nutzerentscheidung 18. 12. 2026, Konzept docs/konzepte/fotos.md): lädt die in
// scripts/stockphotos/selection.json gewählten Fotos von images.unsplash.com in fester Größe und als WebP und schreibt
//   static/fotos/<key>.webp       die Fotos,
//   static/fotos/LICENSES.md      Nachweis je Foto (Unsplash-Lizenz, Fotograf, Seite),
//   src/lib/stockPhotos.data.js     Zuordnung Stelle → Datei, Maße und bei Ausdauer-Fotos das Gerät (klein, steckt im Erstaufruf),
//   src/lib/stockPhotos.login.js    nur das Anmeldefoto (Startseite lädt es sofort),
//   src/lib/stockPhotos.credits.js  Nachweis je Foto (nur Bildnachweise),
//   scripts/stockphotos/checksums.json  Prüfsumme und Größe je Datei (nur Tests, nicht im Bundle).
// `exp` hellt ein dunkles Foto auf (imgix, Blendenstufen). Mit --only=key,key lädt es nur diese neu: Unsplash kodiert ein
// unverändertes Foto später anders, alles neu zu laden änderte also jede Datei. Misst die Helligkeit der oberen Hälfte (`light`).
// Aufruf: node scripts/stockphotos.mjs [--only=…] (Netz und Playwright-Chromium nötig, ggf. PW_CHROMIUM_PATH). Nie von Hand ändern; tests/unit/stockPhotos.test.js prüft den Stand.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const SEL = JSON.parse(readFileSync(join(root, 'scripts/stockphotos/selection.json'), 'utf8'));
const OUT = join(root, 'static/fotos');
const DATA = join(root, 'src/lib/stockPhotos.data.js');
const CREDITS = join(root, 'src/lib/stockPhotos.credits.js');
const QUALITY = { hero: 58, wide: 60, routine: 70 };

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
// `focus`: 'top', 'center' oder [x, y] bzw. [x, y, Zoom], wenn der Mensch im ganzen Bild klein und unten steht
const cropOf = (f) => (Array.isArray(f) ? `crop=focalpoint&fp-x=${f[0]}&fp-y=${f[1]}&fp-z=${f[2] ?? 1}` : `crop=${f === 'top' ? 'top' : 'center'}`);
export const photoUrl = (p, [w, h]) =>
	`https://images.unsplash.com/photo-${p.id}?w=${w}&h=${h}&fit=crop&${cropOf(p.focus)}&fm=webp&q=${p.quality ?? QUALITY[p.size]}${p.exp ? `&exp=${p.exp}` : ''}`;

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null;
const keep = (p) => only && !only.includes(p.key) && existsSync(join(OUT, `${p.key}.webp`));

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const page = await browser.newPage();
/** Mittlere Helligkeit (0–255) der oberen Hälfte, wo auf der Heute-Karte der Mensch zu sehen ist. */
const lightOf = (buf) => page.evaluate(async (b64) => {
	const img = new Image();
	img.src = `data:image/webp;base64,${b64}`;
	await img.decode();
	const c = Object.assign(document.createElement('canvas'), { width: img.width, height: Math.floor(img.height / 2) });
	const g = c.getContext('2d');
	g.drawImage(img, 0, 0);
	const d = g.getImageData(0, 0, c.width, c.height).data;
	let sum = 0;
	for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
	return Math.round(sum / (d.length / 4));
}, buf.toString('base64'));

async function load(p, size) {
	const res = await fetch(photoUrl(p, size));
	if (!res.ok) throw new Error(`${p.key}: HTTP ${res.status}`);
	const type = res.headers.get('content-type') || '';
	if (!type.includes('image/webp')) throw new Error(`${p.key}: kein WebP (${type})`);
	return Buffer.from(await res.arrayBuffer());
}

// Erst alles laden, dann den Ordner anfassen: Bricht ein Abruf ab, bleibt der bisherige Stand
mkdirSync(OUT, { recursive: true });
const bufs = new Map();
for (const p of SEL.photos) bufs.set(p.key, keep(p) ? readFileSync(join(OUT, `${p.key}.webp`)) : await load(p, SEL.sizes[p.size]));
for (const f of readdirSync(OUT)) rmSync(join(OUT, f));
for (const [key, buf] of bufs) writeFileSync(join(OUT, `${key}.webp`), buf);

const out = {};
const credits = {};
const sums = {};
const lines = [
	'# Fotos – Nachweise',
	'',
	`Alle Fotos stammen von Unsplash und stehen unter der ${SEL.license.name} (${SEL.license.url}): frei nutzbar, auch gewerblich, ohne Pflicht zur Nennung. Valo nennt die Fotografinnen und Fotografen trotzdem. Geändert: zugeschnitten, verkleinert, als WebP gespeichert, einzelne aufgehellt.`,
	''
];
for (const p of SEL.photos) {
	const [w, h] = SEL.sizes[p.size];
	const buf = bufs.get(p.key);
	const hash = sha(buf);
	out[p.key] = { src: `/fotos/${p.key}.webp?v=${hash.slice(0, 10)}`, w, h, ...(p.device ? { device: p.device } : {}) };
	credits[p.key] = { title: p.title, creator: p.creator, page: p.page };
	sums[p.key] = { sha256: hash, bytes: buf.length, light: await lightOf(buf) };
	lines.push(`- \`${p.key}.webp\` – „${p.title}“, Foto: ${p.creator}, ${p.page} · ${SEL.license.name}`);
	console.log(`${p.key}: ${Math.round(buf.length / 1024)} kB`);
}
await browser.close();
writeFileSync(join(OUT, 'LICENSES.md'), lines.join('\n') + '\n');
// app.html lädt das Anmeldefoto früh (LCP): Adresse mit Prüfsumme nachziehen
const APP = join(root, 'src/app.html');
writeFileSync(APP, readFileSync(APP, 'utf8').replace(/\/fotos\/login\.webp\?v=[0-9a-f]+/, out.login.src));
const HEAD = `// Erzeugt von scripts/stockphotos.mjs aus scripts/stockphotos/selection.json – nicht von Hand ändern.\n`;
writeFileSync(DATA, HEAD + `export const PHOTOS = ${JSON.stringify(out, null, '\t')};\n`);
writeFileSync(join(root, 'scripts/stockphotos/checksums.json'), JSON.stringify(sums, null, '\t') + '\n');
// Anmeldefoto einzeln: die Startseite braucht es sofort (LCP, kein Springen), den Rest lädt sie nach (Bundle-Budget)
writeFileSync(join(root, 'src/lib/stockPhotos.login.js'), HEAD + `export const LOGIN_PHOTO = ${JSON.stringify(out.login)};\n`);
writeFileSync(
	CREDITS,
	HEAD + `export const PHOTO_LICENSE = ${JSON.stringify(SEL.license)};\n` + `export const PHOTO_CREDITS = ${JSON.stringify(credits, null, '\t')};\n`
);
