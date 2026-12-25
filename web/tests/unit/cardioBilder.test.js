import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIVITIES } from '../../src/lib/cardio.js';
import { ACTIVITY_ICONS, ICON_KEYS, LUCIDE_ICONS, PICTOGRAMS, iconOf } from '../../src/lib/activityIcons.js';
import { MEDIA_BY_ACTIVITY, MEDIA_BY_KEY, MEDIA_GAPS, MEDIA_ITEMS, activityMediaFor, activityThumb, exerciseThumb, thumbAlt, initialChoice, mediaChoices } from '../../src/lib/media.js';
import { einheitSource } from '../helpers/einheitSource.js';
import { editSource } from '../helpers/editSource.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const LUCIDE_DIR = join(root, 'node_modules/@lucide/svelte/dist/icons');

test('Icons: jede Aktivität aus cardio.js, die Altwerte laufband/gemischt und „keine Vorgabe“ haben ein Icon', () => {
	assert.deepEqual(ICON_KEYS, [...ACTIVITIES.map((a) => a.key), 'laufband', 'gemischt', '']);
	assert.deepEqual(Object.keys(ACTIVITY_ICONS).sort(), [...ICON_KEYS].sort());
	for (const key of ICON_KEYS) {
		const name = iconOf(key);
		if (name.startsWith('lucide:')) assert.ok(LUCIDE_ICONS.includes(name.slice(7)), `${key}: ${name}`);
		else assert.ok(PICTOGRAMS[name], `${key}: ${name}`);
	}
	// Altwert „laufband“ wie Laufband gehen, unbekannte Werte eines neueren Stands allgemein Cardio
	assert.equal(iconOf('laufband'), iconOf('laufband_gehen'));
	assert.equal(iconOf('gemischt'), 'lucide:heart-pulse');
	assert.equal(iconOf('neu_xyz'), 'lucide:heart-pulse');
	assert.equal(iconOf(undefined), 'lucide:rotate-ccw');
	// Jede Aktivität hat ein eigenes Icon (keine zwei gleich aussehenden Knöpfe)
	const own = ACTIVITIES.map((a) => iconOf(a.key));
	assert.equal(new Set(own).size, own.length);
});

test('Icons: nur existierende Lucide-Dateien (1.89.0), Einzelimport in ActivityIcon.svelte', () => {
	const src = read('src/lib/ActivityIcon.svelte');
	for (const name of LUCIDE_ICONS) {
		assert.ok(existsSync(join(LUCIDE_DIR, `${name}.svelte`)), name);
		assert.ok(src.includes(`from '@lucide/svelte/icons/${name}'`), name);
	}
	assert.match(src, /aria-hidden="true"/);
});

test('Piktogramme: eigene Zeichnungen im 24er-Raster, nur Linien und Kreise, keine Farben, Lizenzvermerk', () => {
	for (const [name, nodes] of Object.entries(PICTOGRAMS)) {
		assert.ok(nodes.length >= 3, name);
		for (const [tag, attrs] of nodes) {
			assert.ok(tag === 'circle' || tag === 'path', `${name}: ${tag}`);
			assert.deepEqual(Object.keys(attrs).sort(), tag === 'circle' ? ['cx', 'cy', 'r'] : ['d'], name);
			const nums = tag === 'circle' ? [attrs.cx, attrs.cy] : (attrs.d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
			if (tag === 'circle') for (const n of nums) assert.ok(n >= 0 && n <= 24, `${name}: ${n}`);
			// Pfade: absolute Punkte (Großbuchstaben) liegen im Raster
			if (tag === 'path') for (const [, x, y] of attrs.d.matchAll(/[MLH]\s*(-?\d+(?:\.\d+)?)[\s,]*(-?\d+(?:\.\d+)?)?/g)) {
				assert.ok(+x >= 0 && +x <= 24, `${name}: ${attrs.d}`);
				if (y !== undefined) assert.ok(+y >= 0 && +y <= 24, `${name}: ${attrs.d}`);
			}
		}
	}
	const src = read('src/lib/activityIcons.js');
	assert.match(src, /Eigene Zeichnungen für Valo/);
	assert.match(src, /eigene Zeichnung, keine fremde Vorlage/);
	assert.doesNotMatch(src, /#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
});

test('Bilder: Zuordnung Aktivität → Bild vollständig, draußen und „gemischt“ bewusst ohne Bild', () => {
	const WITH = ['rad', 'crosstrainer', 'laufband_gehen', 'laufband_laufen', 'rudern', 'stepper'];
	const WITHOUT = ['gehen', 'laufen', 'gemischt', ''];
	assert.deepEqual([...WITH, ...WITHOUT.slice(0, 2)].sort(), ACTIVITIES.map((a) => a.key).sort());
	for (const k of Object.keys(MEDIA_BY_ACTIVITY)) assert.ok(ACTIVITIES.some((a) => a.key === k), k);
	for (const k of WITH) {
		const m = activityMediaFor(k);
		assert.ok(m && MEDIA_ITEMS[m.dir], k);
		const t = activityThumb(k);
		assert.equal(t.frame, MEDIA_ITEMS[m.dir].frames[0]);
		assert.match(t.url, new RegExp(`^/media/${m.dir}/1\\.svg\\?v=[0-9a-f]{10}$`));
	}
	for (const k of WITHOUT) {
		assert.equal(activityMediaFor(k), null, k);
		assert.equal(activityThumb(k), null, k);
	}
	// Altwert „laufband“: das Laufband im Gehen
	assert.equal(activityMediaFor('laufband').dir, 'cardio-laufband-gehen');
	assert.equal(activityThumb('laufband').url, activityThumb('laufband_gehen').url);
});

test('Vorschaubild: Namen der Fläche deutsch je Zustand', () => {
	assert.equal(thumbAlt('Rad', 'bild', 'Abgebildet ist ein Indoor-Rad, kein Ergometer.'), 'Rad: Strichzeichnung – Abgebildet ist ein Indoor-Rad, kein Ergometer.');
	assert.equal(thumbAlt('Rudern', 'bild'), 'Rudern: Strichzeichnung');
	assert.equal(thumbAlt('Rudern', 'offline'), 'Rudern: Piktogramm, Bild noch nicht geladen – es braucht einmal Netz.');
	assert.equal(thumbAlt('Rudern', 'missing'), 'Rudern: Piktogramm, Bild gerade nicht verfügbar.');
	assert.equal(thumbAlt('Gehen (draußen)', 'piktogramm'), 'Gehen (draußen): Piktogramm');
	assert.equal(thumbAlt('Rad', 'laden'), 'Rad: Piktogramm');
});

test('Übungshilfe aus der Timer-Karte: das gewählte Gerät ist im Bild vorausgewählt', () => {
	const warm = mediaChoices({ key: 'warm', kind: 'cardio', name: 'Aufwärmen' });
	assert.equal(initialChoice(warm, 'rad'), 'rad');
	assert.equal(initialChoice(warm, 'rudern'), 'rudern');
	// Aufwärmen zeigt selbst den Crosstrainer: dann das eigene Bild
	assert.equal(initialChoice(warm, 'crosstrainer'), 'own');
	assert.equal(initialChoice(warm, ''), 'own');
	assert.equal(initialChoice(warm, 'gehen'), 'own');
	const z2 = mediaChoices({ key: 'z2', kind: 'cardio', name: 'Zone 2' });
	assert.equal(initialChoice(z2, 'laufband'), 'laufband_gehen');
	assert.equal(initialChoice([], 'rad'), 'own');
});

test('Oberflächen: Piktogramme in jeder Aktivitätswahl, Vorschaubild auf der Timer-Karte, Nachweis-Seite nennt die Piktogramme', () => {
	const einheit = einheitSource();
	// Eine Gerätewahl (DevicePick) für Timer-Karte und Abschluss
	assert.equal((einheit.match(/<ActivityIcon key=\{a\.key\} \/>/g) || []).length, 1);
	assert.equal((einheit.match(/<DevicePick /g) || []).length, 2);
	// Seit der ruhigen Einheit (18. 12. 2026) im Titel des Schritts: Gerät der gezeigten Ausdauer-Karte (`solo`)
	assert.match(einheit, /<ActivityThumb key=\{soloDev\}/);
	// Ohne Hilfe-Knopf nur bei Draußen-Vorgabe des Blocks; ein gewähltes Gerät ohne Bild öffnet die Hilfe ohne Gerät
	assert.match(einheit, /onopen=\{withImage \|\| !outdoorItem\(solo\) \? \(\) => openHelp\(solo, exByKey\[solo\.key\], withImage \? soloDev : ''\) : null\}/);
	// Als Knopf erkennbar (Info-Symbol), die bloße Anzeige ohne
	const thumb = read('src/lib/ActivityThumb.svelte');
	assert.match(thumb, /<button [^>]*class="thumb"[^>]*>\{@render inner\(\)\}<span class="tap" aria-hidden="true"><Info \/><\/span><\/button>/);
	assert.doesNotMatch(thumb.split('{:else}').pop(), /class="tap"/);
	assert.match(read('src/lib/CardioBlockSheet.svelte'), /<ActivityIcon key=\{a\.key\} \/>/);
	assert.match(editSource(), /<ActivityIcon key=\{c\.device\} \/>/);
	const credits = read('src/routes/einstellungen/bildnachweise/+page.svelte');
	assert.match(credits, /Piktogramme/);
	assert.match(credits, /eigene Zeichnungen/);
});

// Ausdehnung eines Piktogramms (Punkte der Pfade und Kreise, ohne Strichbreite) für B29
function extent(nodes) {
	const xs = [], ys = [];
	for (const [tag, a] of nodes) {
		if (tag === 'circle') { xs.push(a.cx - a.r, a.cx + a.r); ys.push(a.cy - a.r, a.cy + a.r); continue; }
		let x = 0, y = 0, cmd = '', first = true;
		const toks = a.d.match(/[a-zA-Z]|-?\d*\.?\d+/g);
		for (let i = 0; i < toks.length;) {
			if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
			const rel = cmd === cmd.toLowerCase() && !first, C = cmd.toUpperCase();
			if (C === 'M' || C === 'L') { const nx = +toks[i++], ny = +toks[i++]; x = rel ? x + nx : nx; y = rel ? y + ny : ny; if (C === 'M') cmd = cmd === 'm' ? 'l' : 'L'; }
			else if (C === 'H') { const n = +toks[i++]; x = rel ? x + n : n; }
			else if (C === 'V') { const n = +toks[i++]; y = rel ? y + n : n; }
			else throw new Error(`${cmd} in ${a.d}`);
			first = false;
			xs.push(x); ys.push(y);
		}
	}
	return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

test('Piktogramme gleich groß: größte Ausdehnung mindestens 19 von 24 px, auch die Figuren (B29)', () => {
	for (const [name, nodes] of Object.entries(PICTOGRAMS)) {
		const { w, h } = extent(nodes);
		assert.ok(Math.max(w, h) >= 19, `${name}: ${w.toFixed(1)} × ${h.toFixed(1)}`);
	}
});

test('exerciseThumb: erstes Bild jeder Übung mit Bild, Lücken und leerer Key ohne Bild (ruhige Einheit 18. 12. 2026)', () => {
	const keys = Object.keys(MEDIA_BY_KEY);
	assert.ok(keys.length > 100);
	for (const k of keys) {
		const t = exerciseThumb(k);
		const dir = MEDIA_BY_KEY[k].dir;
		assert.equal(t.frame, MEDIA_ITEMS[dir].frames[0], k);
		assert.match(t.url, new RegExp(`^/media/${dir}/1\\.svg\\?v=[0-9a-f]{10}$`), k);
	}
	for (const k of MEDIA_GAPS) assert.equal(exerciseThumb(k), null, k);
	assert.equal(exerciseThumb(''), null);
	assert.equal(exerciseThumb(undefined), null);
});
