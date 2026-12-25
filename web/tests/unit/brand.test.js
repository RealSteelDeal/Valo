// R6 Logo und Name „Valo“ (design.md 2, Entscheidung 6. 12. 2026): Manifest, Icons, Favicon, Startbilder,
// Wortmarke und sichtbare Texte. Die Bilder erzeugt `npm run brand` (scripts/brand.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { ICONS, APP_ICON_1024, IOS_APP_ICON, IOS_SPLASH, iosSplashMark, SPLASH, splashFile, splashLinks, ICON_BG, APP_NAME as ASSET_NAME, MARK_BOX, inSafeZone, MAIL_HEAD } from '../../scripts/brand/assets.mjs';
import { decodePng, encodePng, pixel, encodeIco } from '../../scripts/brand/png.mjs';
import { APP_NAME, NATIVE_APP_NAME } from '../../src/lib/brand.js';
import { precacheFiles } from '../../src/lib/swCache.js';
import { exportFileName } from '../../src/lib/exportData.js';
import { photoFileNames } from '../../src/lib/photos.js';
import { RECOVERY_FILE, recoveryFileText } from '../../src/lib/vaultSetup.js';
import { FONTS } from '../../src/lib/licenses.js';
import { startSource } from '../helpers/startSource.js';
import { settingsSource } from '../helpers/settingsSource.js';

const WEB = new URL('../../', import.meta.url).pathname;
const ROOT = join(WEB, '..');
const read = (p) => readFileSync(join(WEB, p), 'utf8');
const bin = (p) => readFileSync(join(WEB, p));
const png = (p) => decodePng(bin(p));
/** Nur die Kopfdaten einer PNG (Breite, Höhe, Farbtyp), ohne zu dekodieren. */
const head = (p) => { const b = bin(p); return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), type: b[25] }; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const near = (a, b, tol = 2) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
const manifest = JSON.parse(read('static/manifest.webmanifest'));

test('Name: Valo überall gleich, Manifest mit Name und Kurzname', () => {
	assert.equal(APP_NAME, 'Valo');
	assert.equal(ASSET_NAME, APP_NAME);
	assert.equal(manifest.name, APP_NAME);
	assert.equal(manifest.short_name, APP_NAME);
	const html = read('src/app.html');
	assert.match(html, /<title>Valo<\/title>/);
	assert.match(html, /<meta name="apple-mobile-web-app-title" content="Valo" \/>/);
});

test('iPhone-App heißt Valo: Anzeigename, Capacitor, Erlaubnis-Texte; die Bundle-ID bleibt', () => {
	assert.equal(NATIVE_APP_NAME, APP_NAME);
	const plist = read('ios/App/App/Info.plist');
	assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>Valo<\/string>/);
	assert.doesNotMatch(plist, /Trainingslog/);
	const usage = [...plist.matchAll(/<key>NS\w+UsageDescription<\/key>\s*<string>([^<]*)<\/string>/g)].map((m) => m[1]);
	assert.ok(usage.length >= 3);
	for (const text of usage) assert.match(text, /^Valo /, text);
	const cap = JSON.parse(read('capacitor.config.json'));
	assert.equal(cap.appName, APP_NAME);
	assert.equal(cap.appId, 'at.schuetters.trainingslog');
	assert.match(read('ios/App/App.xcodeproj/project.pbxproj'), /PRODUCT_BUNDLE_IDENTIFIER = at\.schuetters\.trainingslog;/);
});

test('iPhone-App: AppIcon gleich dem erzeugten 1024er, Startbild mit dem Zeichen auf Studio dunkel', () => {
	assert.ok(readFileSync(join(WEB, IOS_APP_ICON)).equals(readFileSync(join(ROOT, 'design/logo', APP_ICON_1024.file))));
	const contents = JSON.parse(read('ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json'));
	assert.deepEqual(contents.images.map((i) => i.filename), [IOS_APP_ICON.split('/').pop()]);
	const set = JSON.parse(read(`${IOS_SPLASH.dir}/Contents.json`));
	assert.deepEqual(set.images.map((i) => i.filename).sort(), [...IOS_SPLASH.files].sort());
	const first = readFileSync(join(WEB, IOS_SPLASH.dir, IOS_SPLASH.files[0]));
	for (const file of IOS_SPLASH.files) assert.ok(readFileSync(join(WEB, IOS_SPLASH.dir, file)).equals(first), file);
	const img = decodePng(first);
	const { size } = IOS_SPLASH;
	assert.deepEqual([img.width, img.height, img.channels], [size, size, 3]);
	const bg = [0x14, 0x14, 0x13];
	assert.equal(ICON_BG, '#141413');
	assert.deepEqual(pixel(img, 4, 4).slice(0, 3), bg);
	// Zeichen mittig: so breit wie im Startbild der Web-App auf dem iPhone 12 (30 % der sichtbaren Breite)
	const mark = iosSplashMark();
	assert.ok(Math.abs(mark / (size * 390 / 844) - 0.3) < 1e-9);
	const y = size / 2, left = Math.round(size / 2 - mark / 2), right = Math.round(size / 2 + mark / 2);
	assert.notDeepEqual(pixel(img, left + 12, y).slice(0, 3), bg, 'äußere Scheibe links');
	assert.notDeepEqual(pixel(img, right - 12, y).slice(0, 3), bg, 'äußere Scheibe rechts');
	assert.deepEqual(pixel(img, left - 12, y).slice(0, 3), bg);
	assert.deepEqual(pixel(img, right + 12, y).slice(0, 3), bg);
});

test('Manifest: Icons erreichbar, PNGs in angegebener Größe, maskable getrennt', () => {
	for (const icon of manifest.icons) {
		const file = join('static', icon.src);
		assert.ok(existsSync(join(WEB, file)), icon.src);
		if (icon.type === 'image/png') {
			const [w, h] = icon.sizes.split('x').map(Number);
			const { width, height } = head(file);
			assert.deepEqual([width, height], [w, h], icon.src);
		}
	}
	const maskable = manifest.icons.filter((i) => i.purpose === 'maskable').map((i) => i.sizes);
	assert.deepEqual(maskable, ['192x192', '512x512']);
	assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && !i.purpose), 'normales 512er Icon');
	// SVG im Manifest = volles App-Icon, Favicon = kleine Variante (design.md 2.1/2.2)
	assert.equal(read('static/icon.svg'), readFileSync(join(ROOT, 'design/logo/a-app-icon.svg'), 'utf8'));
	assert.equal(read('static/favicon.svg'), readFileSync(join(ROOT, 'design/logo/a-klein-favicon.svg'), 'utf8'));
});

test('Icons: Größen wie in assets.mjs, App-Icons deckend auf Studio dunkel, Favicons mit runden Ecken', () => {
	const bg = rgb(ICON_BG);
	for (const icon of ICONS) {
		const { width, height, type } = head(join('static', icon.file));
		assert.deepEqual([width, height], [icon.size, icon.size], icon.file);
		if (icon.transparent) assert.equal(type, 6, `${icon.file} mit Alphakanal`);
		else {
			assert.equal(type, 2, `${icon.file} ohne Alphakanal`);
			const img = png(join('static', icon.file));
			assert.ok(near(pixel(img, 0, 0), [...bg, 255]), `${icon.file}: Ecke = ${ICON_BG}`);
		}
	}
	const fav = png('static/favicon-32.png');
	assert.equal(pixel(fav, 0, 0)[3], 0, 'Ecke durchsichtig');
	assert.ok(pixel(fav, 16, 2)[3] > 200, 'Fläche deckend');
	const badge = png('static/badge-96.png');
	assert.equal(pixel(badge, 0, 0)[3], 0);
	assert.ok(pixel(badge, 10, 48)[3] > 200, 'Scheibe deckend');
	const ios = decodePng(readFileSync(join(ROOT, 'design/logo', APP_ICON_1024.file)));
	assert.deepEqual([ios.width, ios.height, ios.channels], [1024, 1024, 3], 'iOS-AppIcon 1024 ohne Alphakanal');
});

test('Maskable: Generator prüft den Sicherheitskreis vor dem Rendern (gleiche Quelle wie das App-Icon)', () => {
	assert.ok(inSafeZone(MARK_BOX), 'Bildmarke A passt in den Kreis');
	assert.ok(!inSafeZone({ x: 100, y: 300, w: 824, h: 424 }), 'größeres Zeichen fällt durch');
	assert.ok(!inSafeZone({ x: 80, y: 80, w: 100, h: 100 }), 'Zeichen in der Ecke fällt durch');
	for (const icon of ICONS.filter((i) => i.maskable)) assert.equal(icon.src, 'a-app-icon.svg', icon.file);
	assert.match(read('scripts/brand.mjs'), /inSafeZone\(MARK_BOX\)/);
});

test('Maskable: das Zeichen liegt ganz im Sicherheitskreis (r = 40 % der Kante)', () => {
	for (const file of ['static/icon-maskable-192.png', 'static/icon-maskable-512.png']) {
		const img = png(file), c = img.width / 2, r = 0.4 * img.width, bg = rgb(ICON_BG);
		let far = 0, marked = 0;
		for (let y = 0; y < img.height; y++) {
			for (let x = 0; x < img.width; x++) {
				if (near(pixel(img, x, y).slice(0, 3), bg, 6)) continue;
				marked++;
				if (Math.hypot(x + 0.5 - c, y + 0.5 - c) > r + 1) far++;
			}
		}
		assert.ok(marked > img.width * 4, `${file}: Zeichen vorhanden`);
		assert.equal(far, 0, `${file}: Pixel außerhalb des Sicherheitskreises`);
	}
});

test('Favicon: favicon.ico enthält 16 und 32 px, app.html verweist auf ico, svg und apple-touch-icon', () => {
	const ico = bin('static/favicon.ico');
	assert.equal(ico.readUInt16LE(2), 1);
	assert.equal(ico.readUInt16LE(4), 2);
	assert.deepEqual([ico[6], ico[22]], [16, 32]);
	assert.deepEqual(ico, encodeIco([16, 32].map((size) => ({ size, png: bin(`static/favicon-${size}.png`) }))));
	const html = read('src/app.html');
	for (const href of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'manifest.webmanifest']) assert.match(html, new RegExp(`href="%sveltekit.assets%/${href.replace('.', '\\.')}"`), href);
	assert.equal(head('static/apple-touch-icon.png').width, 180);
});

test('Startbilder: je Gerät ein Bild in Pixelgröße, Links in app.html, nicht im Vorab-Cache', () => {
	const html = read('src/app.html');
	assert.ok(html.includes(splashLinks()), 'Links in app.html wie scripts/brand.mjs');
	const files = readdirSync(join(WEB, 'static/splash')).sort();
	assert.deepEqual(files, SPLASH.map((d) => splashFile(d).slice('splash/'.length)).sort(), 'keine fehlenden oder übrigen Startbilder');
	assert.equal(new Set(files).size, SPLASH.length);
	for (const d of SPLASH) {
		const { width, height, type } = head(join('static', splashFile(d)));
		assert.deepEqual([width, height, type], [d.w * d.dpr, d.h * d.dpr, 2], splashFile(d));
	}
	// Bildmarke mittig mit 30 % der kurzen Kante auf Studio dunkel (design.md 2.2), am Referenzgerät nachgemessen
	const ref = SPLASH.find((d) => d.w === 390 && d.h === 844);
	const img = png(join('static', splashFile(ref))), bg = rgb(ICON_BG), y = Math.round(img.height / 2);
	assert.ok(near(pixel(img, 0, 0).slice(0, 3), bg) && near(pixel(img, img.width - 1, img.height - 1).slice(0, 3), bg));
	let left = -1, right = -1;
	for (let x = 0; x < img.width; x++) if (!near(pixel(img, x, y).slice(0, 3), bg, 6)) { if (left < 0) left = x; right = x; }
	const markW = right - left + 1, want = 0.3 * img.width;
	assert.ok(Math.abs(markW - want) <= want * 0.12, `Zeichenbreite ${markW} statt etwa ${want}`);
	assert.ok(Math.abs((left + right) / 2 - img.width / 2) <= 2, 'mittig');
	assert.deepEqual(precacheFiles(['/icon-192.png', '/splash/splash-1170x2532.png', '/media/bp/1.svg', '/mail/kopf.png', '/favicon.ico']), ['/icon-192.png', '/favicon.ico']);
});

test('Kopf der Mails: Zeichen und Wortmarke als Bild, doppelt scharf, auf Studio dunkel, Größe wie in mails.go', () => {
	const { width, height } = head(join('static', MAIL_HEAD.file));
	assert.deepEqual([width, height], [MAIL_HEAD.w * 2, MAIL_HEAD.h * 2]);
	const img = png(join('static', MAIL_HEAD.file));
	assert.ok(near(pixel(img, 0, 0).slice(0, 3), rgb(ICON_BG)));
	assert.ok(read('../backend/admin/mails.go').includes(`/${MAIL_HEAD.file}" width="${MAIL_HEAD.w}" height="${MAIL_HEAD.h}"`));
});

test('PNG-Werkzeug: kodieren und dekodieren ergibt dieselben Pixel', () => {
	const data = Buffer.from(Array.from({ length: 5 * 3 * 4 }, (_, i) => (i * 37) % 256));
	const img = { width: 5, height: 3, channels: 4, data };
	assert.deepEqual(decodePng(encodePng(img)).data, data);
	const rgbImg = { width: 3, height: 2, channels: 3, data: Buffer.from([1, 2, 3, 250, 251, 252, 9, 8, 7, 0, 0, 0, 255, 255, 255, 128, 64, 32]) };
	assert.deepEqual(decodePng(encodePng(rgbImg)), rgbImg);
});

test('Wortmarke „VALO“: Pfad aus design/logo, im Lockup mit Bildmarke A, Lizenzzeile nennt Valo', () => {
	const svelte = read('src/lib/Wordmark.svelte');
	const text = readFileSync(join(ROOT, 'design/logo/wortmarke-text.svg'), 'utf8');
	const d = text.match(/ d="([^"]+)"/)[1], width = Number(text.match(/viewBox="0 -700 (\d+) 700"/)[1]);
	assert.ok(svelte.includes(`const D = '${d}';`), 'Pfad wie wortmarke-text.svg (design/logo/wortmarke.py)');
	assert.ok(svelte.includes(`const WIDTH = ${width};`));
	assert.equal((svelte.match(/aria-label="Valo"/g) || []).length, 2);
	assert.match(text, /aria-label="Valo"><title>Valo<\/title>/);
	assert.ok(readFileSync(join(ROOT, 'design/logo/wortmarke-a.svg'), 'utf8').includes(d), 'Lockup mit demselben Pfad');
	// Vier Buchstaben: vier Teilpfade, die mit M beginnen, plus die Innenform des A und des O
	assert.equal((d.match(/M/g) || []).length, 6);
	assert.match(FONTS.find((f) => f.name === 'Barlow Condensed').use, /Wortmarke „Valo“/);
	assert.match(startSource(), /<h1 class="brand"><Wordmark mark \/><\/h1>/);
});

test('Dateinamen beim Herunterladen beginnen mit valo-, das Export-Format bleibt trainingslog-export', () => {
	assert.equal(exportFileName(new Date(2026, 11, 6)), 'valo-export-2026-12-06.json');
	assert.equal(photoFileNames([{ date: '2026-12-06', pose: 'vorne' }])[0], 'valo-foto-2026-12-06-vorne.jpg');
	assert.equal(RECOVERY_FILE, 'valo-wiederherstellung.txt');
	assert.match(recoveryFileText('7KQ4M2XD7KQ4M2XD7KQ4M2XD'), /^Valo – Wiederherstellungscode\n/);
	assert.match(read('src/lib/DataExport.svelte'), /csvName\('valo'\)/); // Kalendertag in Ortszeit (A44)
	const go = readFileSync(join(ROOT, 'backend/account/export.go'), 'utf8');
	assert.match(go, /filename="valo-export-`/);
	assert.match(go, /ExportFormat\s+= "trainingslog-export"/);
	assert.match(read('src/lib/exportData.js'), /EXPORT_FORMAT = 'trainingslog-export'/);
});

test('Mitteilungen und Texte nennen Valo; „Trainingslog“ nur in begründeten Ausnahmen', () => {
	assert.match(read('src/lib/notifyText.js'), /test: \{ title: '👋 Valo meldet sich'/);
	// Upload-Hinweis und „Blockiert“ ohne festen Namen: eine vor R6 installierte Web-App heißt auf dem
	// Home-Bildschirm und in den iOS-Mitteilungen weiter wie beim Hinzufügen
	assert.match(read('src/lib/notifyText.js'), /Öffne die App kurz mit Netz/);
	assert.match(settingsSource(), /Mitteilungen → \{isNative\(\) \? NATIVE_APP_NAME : `Name der App auf deinem Home-Bildschirm \(meist „\$\{APP_NAME\}“\)`\}/);
	assert.match(read('src/service-worker.js'), /n\.title \|\| 'Valo'/);
	assert.match(readFileSync(join(ROOT, 'backend/push/texts.go'), 'utf8'), /testText\s+= text\{"👋 Valo meldet sich"/);
	// Ausnahme: der unterschriebene Einwilligungstext a1 (die iPhone-App heißt seit der iOS-Phase 25. 12. 2026 ebenfalls Valo); die Zweckangabe „Wofür“
	// auf „Deine Daten“ (`ONBOARDING_FACTS`) nennt seit Fassung 15 den Zweck ohne den alten Namen
	const ALLOWED = {
		'src/lib/consent.js': /für Trainingslog, Auswertung, Planvorschläge und Tipps/
	};
	const walk = (dir) => readdirSync(join(WEB, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
	const found = [];
	for (const file of walk('src').filter((f) => ['.js', '.svelte', '.html'].includes(extname(f)) && !f.endsWith('media.data.js'))) {
		for (const line of read(file).split('\n')) {
			if (!/Trainingslog/.test(line)) continue;
			if (ALLOWED[file]?.test(line.trim())) continue;
			found.push(`${file}: ${line.trim().slice(0, 100)}`);
		}
	}
	assert.deepEqual(found, []);
});

// 13. 12. 2026 (Nutzer): Die Pulslinie schnitt mit ihren runden Enden einen Halbkreis in die inneren Scheiben. Jetzt
// endet sie gerade, mit 8 Einheiten Abstand wie die Fuge zwischen den Scheiben (kleine Variante ebenso), und liegt
// hinter den Scheiben. Gilt für jede Fassung der Bildmarke A.
test('Bildmarke A: Pulslinie mit Abstand und geraden Enden, überall', () => {
	const root = new URL('../../../', import.meta.url);
	const read = (p) => readFileSync(new URL(p, root), 'utf8');
	const files = [
		...readdirSync(new URL('design/logo/', root)).filter((f) => /^(a-.*|wortmarke-a)\.svg$/.test(f)).map((f) => `design/logo/${f}`),
		'web/static/icon.svg', 'web/static/favicon.svg', 'web/src/lib/Wordmark.svelte', 'design/musterbuch.html'
	];
	assert.ok(files.length >= 10);
	for (const f of files) {
		const s = read(f);
		const re = /<path d="M(?:328|280) 512H|<g (?:fill|class)="[^"]*">\s*<rect/g;
		const seq = [...s.matchAll(re)].map((m) => (m[0].startsWith('<path') ? 'L' : 'P'));
		assert.ok(seq.length >= 2, f);
		assert.doesNotMatch(s, /M(?:320|272) 512H/, `${f}: alte Linie ohne Abstand`);
		for (const m of s.matchAll(/<path d="M(?:328|280) 512H[^>]*>/g)) assert.match(m[0], /stroke-linecap="butt"/, `${f}: gerade Enden`);
		for (let i = 0; i + 1 < seq.length; i += 2) assert.deepEqual(seq.slice(i, i + 2), ['L', 'P'], `${f}: Linie vor den Scheiben`);
	}
});
