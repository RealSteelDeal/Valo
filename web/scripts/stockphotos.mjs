// Stockfotos von Menschen beim Training (Nutzerentscheidung 18. 12. 2026, Konzept docs/konzepte/fotos.md): lädt die in
// scripts/stockphotos/selection.json gewählten Fotos von images.unsplash.com in fester Größe und als WebP und schreibt
//   static/fotos/<key>.webp       die Fotos,
//   static/fotos/LICENSES.md      Nachweis je Foto (Unsplash-Lizenz, Fotograf, Seite),
//   src/lib/stockPhotos.data.js     Zuordnung Stelle → Datei, Maße und bei Ausdauer-Fotos das Gerät (klein, steckt im Erstaufruf),
//   src/lib/stockPhotos.login.js    nur das Anmeldefoto (Startseite lädt es sofort),
//   src/lib/stockPhotos.credits.js  Nachweis je Foto (nur Bildnachweise),
//   scripts/stockphotos/checksums.json  Prüfsumme und Größe je Datei (nur Tests, nicht im Bundle).
// Aufruf: node scripts/stockphotos.mjs (Netz nötig). Nie von Hand ändern; tests/unit/stockPhotos.test.js prüft den Stand.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const SEL = JSON.parse(readFileSync(join(root, 'scripts/stockphotos/selection.json'), 'utf8'));
const OUT = join(root, 'static/fotos');
const DATA = join(root, 'src/lib/stockPhotos.data.js');
const CREDITS = join(root, 'src/lib/stockPhotos.credits.js');
const QUALITY = { hero: 58, wide: 60, routine: 70 };

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
export const photoUrl = (p, [w, h]) =>
	`https://images.unsplash.com/photo-${p.id}?w=${w}&h=${h}&fit=crop&crop=${p.focus === 'top' ? 'top' : 'center'}&fm=webp&q=${p.quality ?? QUALITY[p.size]}`;

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) rmSync(join(OUT, f));

const out = {};
const credits = {};
const sums = {};
const lines = [
	'# Fotos – Nachweise',
	'',
	`Alle Fotos stammen von Unsplash und stehen unter der ${SEL.license.name} (${SEL.license.url}): frei nutzbar, auch gewerblich, ohne Pflicht zur Nennung. Valo nennt die Fotografinnen und Fotografen trotzdem. Geändert: zugeschnitten, verkleinert, als WebP gespeichert.`,
	''
];
for (const p of SEL.photos) {
	const [w, h] = SEL.sizes[p.size];
	const res = await fetch(photoUrl(p, [w, h]));
	if (!res.ok) throw new Error(`${p.key}: HTTP ${res.status}`);
	const type = res.headers.get('content-type') || '';
	if (!type.includes('image/webp')) throw new Error(`${p.key}: kein WebP (${type})`);
	const buf = Buffer.from(await res.arrayBuffer());
	writeFileSync(join(OUT, `${p.key}.webp`), buf);
	const hash = sha(buf);
	out[p.key] = { src: `/fotos/${p.key}.webp?v=${hash.slice(0, 10)}`, w, h, ...(p.device ? { device: p.device } : {}) };
	credits[p.key] = { title: p.title, creator: p.creator, page: p.page };
	sums[p.key] = { sha256: hash, bytes: buf.length };
	lines.push(`- \`${p.key}.webp\` – „${p.title}“, Foto: ${p.creator}, ${p.page} · ${SEL.license.name}`);
	console.log(`${p.key}: ${Math.round(buf.length / 1024)} kB`);
}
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
