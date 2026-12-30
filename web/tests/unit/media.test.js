import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeApp, runMigration, loadSeed } from '../helpers/seed.js';
import { MEDIA_ITEMS, MEDIA_BY_KEY, MEDIA_BY_ACTIVITY, MEDIA_GAPS, MEDIA_SOURCES, mediaOf, activityMediaOf, mediaChoices, mediaUrl, creditLine, altText, safeSvg, loadSvg, creditEntries, plainChanges, creditIndex, originalOf, frameCredit, upstreamNoteLabel, loadProblem } from '../../src/lib/media.js';
import { ACTIVITIES } from '../../src/lib/cardio.js';
import { roundPath, absolutePoints, parsePath, serializePath, transformSvg, svgBox, cropSvg } from '../../scripts/media/svg.mjs';
import { MEDIA_CACHE, precacheFiles, isMediaPath, cachesToDelete, mediaResponse, cacheableMedia } from '../../src/lib/swCache.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const MEDIA = join(root, 'static/media');
const SEL = JSON.parse(readFileSync(join(root, 'scripts/media/selection.json'), 'utf8'));
const frames = Object.entries(MEDIA_ITEMS).flatMap(([dir, it]) => it.frames.map((f) => ({ dir, it, f })));

function walk(dir) {
	return readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		return statSync(p).isDirectory() ? walk(p) : [p.slice(MEDIA.length + 1)];
	});
}

// Übungen vor Katalog 3 (die „bisherigen“ 38): Teil 1 der Übungsmedien, Katalog 3 (94) Teil 2
function oldKeys() {
	const out = { exercises: [], templates: [] };
	const app = fakeApp(out);
	for (const f of ['1764230500_seed_plan.js', '1795795200_exercise_help.js', '1796227200_cardio_alternatives.js', '1796745700_exercise_catalog.js', '1796918400_exercise_traits.js', '1796918500_exercise_catalog_2.js']) runMigration(f, app);
	return out.exercises.map((e) => e.key);
}

test('Medien: jede Datei der Zuordnung existiert, Prüfsumme im Query passt zur Datei', () => {
	assert.ok(frames.length >= 90);
	for (const { f } of frames) {
		const p = join(MEDIA, f.file);
		assert.ok(existsSync(p), f.file);
		assert.equal(createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 10), f.v, `${f.file}: neu erzeugen (node scripts/media.mjs)`);
		assert.equal(mediaUrl(f), `/media/${f.file}?v=${f.v}`);
	}
});

test('Medien: keine Datei ohne Nachweis – jede Datei unter static/media ist zugeordnet und steht in LICENSES.md', () => {
	const listed = new Set(frames.map(({ f }) => f.file));
	const files = walk(MEDIA);
	const licenses = readFileSync(join(MEDIA, 'LICENSES.md'), 'utf8');
	for (const file of files) {
		if (file === 'LICENSES.md') continue;
		assert.ok(listed.has(file), `${file} ohne Nachweis`);
		assert.ok(licenses.includes(`\`${file}\``), `${file} fehlt in LICENSES.md`);
	}
	assert.equal(files.length, listed.size + 1);
	// Eigene KI-Zeichnungen nennen je Datei die Everkinetic-Bezugsbilder mit festem Commit
	const getup = licenses.split('\n').find((l) => l.startsWith('- `kt_getup/1.svg`'));
	assert.match(getup, /KI-erzeugt\. Stilvorlage: Everkinetic \(Greg Priday\), 0070-relaxation\.svg \(https:\/\/github\.com\/everkinetic\/data\/blob\/[0-9a-f]{40}\//);
});

test('Medien: Nachweis vollständig (Urheber, Titel/Quelle mit festem Commit, Lizenz mit Link, Änderungsvermerk)', () => {
	for (const [id, s] of Object.entries(MEDIA_SOURCES)) {
		assert.ok(s.name && s.author, id);
		assert.match(s.license, /^CC BY-SA /);
		assert.match(s.licenseUrl, /^https:\/\/creativecommons\.org\/licenses\/by-sa\/[34]\.0\/$/);
		assert.ok(s.changes.length > 20, `${id}: Änderungsvermerk`);
		if (s.local) {
			assert.equal(s.repo, '/media/LICENSES.md');
			assert.match(s.upstream.author, /^Everkinetic/);
			continue;
		}
		assert.match(s.repo, /^https:\/\/github\.com\/[\w-]+\/[\w-]+$/);
		assert.match(s.commit, /^[0-9a-f]{40}$/);
		assert.match(s.license, /^CC BY-SA /);
		assert.match(s.licenseUrl, /^https:\/\/creativecommons\.org\/licenses\/by-sa\/[34]\.0\/$/);
		assert.ok(s.changes.length > 20, `${id}: Änderungsvermerk`);
		assert.ok(s.licenseFiles.every((u) => u.includes(`/blob/${s.commit}/`)));
		assert.equal(SEL.sources[id].commit, s.commit);
	}
	// Vorlagen: Everkinetic bei Workout Guide (Vermerk aus dem Manifest), Herkunftsangabe bei Open Exercise Art
	assert.equal(MEDIA_SOURCES.wg.upstream.name, 'Everkinetic');
	assert.match(MEDIA_SOURCES.wg.upstream.changes, /vector-traced/);
	assert.match(MEDIA_SOURCES.wg.upstream.license, /3\.0\/4\.0/);
	assert.ok(MEDIA_SOURCES.oea.upstream.url.includes('PROVENANCE.md'));
	for (const { dir, it, f } of frames) {
		const s = MEDIA_SOURCES[it.src];
		assert.ok(it.title, dir);
		assert.ok(f.label && f.frame, f.file);
		assert.ok(s.local ? f.url === `/media/${f.file}` : f.url.startsWith(`${s.repo}/blob/${s.commit}/`), f.file);
		if (f.up) {
			assert.equal(it.src, 'wg');
			assert.ok(f.up.title.endsWith('.svg'));
			assert.ok(f.up.url.startsWith(`${MEDIA_SOURCES.ek.repo}/blob/${MEDIA_SOURCES.ek.commit}/`));
		}
	}
	// Workout Guide: genau die Frames 1 haben eine Everkinetic-Vorlage; seit 18. 12. 2026 zeigen 43 dieser Folgen das Everkinetic-Original (einheitliche Strichstärke), seit 30. 12. 2026 vier weitere eigene Zeichnungen, übrig 4
	const withUp = new Set(frames.filter(({ f }) => f.up).map(({ dir }) => dir));
	assert.deepEqual([...withUp].sort(), ['gb', 'kh_fly', 'lh_kreuz', 'ma_hack']);
	assert.ok(frames.filter(({ f }) => f.up).every(({ f }) => f.frame === 'frame-1'));
});

test('Medien: SVGs nur mit currentColor, viewBox, ohne Skript und ohne externe Verweise; Nachweis als Metadaten', () => {
	for (const { it, f } of frames) {
		const svg = readFileSync(join(MEDIA, f.file), 'utf8');
		assert.match(svg, /<svg[^>]*viewBox="/, f.file);
		assert.doesNotMatch(svg, /<script|\son\w+=|href="(?!#)|<image/i, f.file);
		assert.doesNotMatch(svg, /fill="#|stroke="#|fill:#/i, `${f.file}: feste Farbe`);
		assert.match(svg, /fill="currentColor"/, f.file);
		if (it.src !== 'oea') {
			assert.doesNotMatch(svg.match(/<svg[^>]*>/)[0], /\s(width|height)="/, `${f.file}: Größenangabe`);
			assert.match(svg, /<metadata>[\s\S]*CC.?BY.?SA/i, f.file);
			assert.match(svg, /Änderungen für Valo/, f.file);
		}
		assert.ok(safeSvg(svg), `${f.file}: safeSvg lehnt ab`);
	}
	// Open Exercise Art bleibt byte-genau wie an der Quelle (Prüfsumme aus der Auswahl), jede Datei
	const oea = SEL.media.filter((m) => m.src === 'oea');
	assert.deepEqual(oea.map((m) => m.dir).sort(), ['ar', 'br', 'kh_rudern_sb', 'rsm']);
	// Eigene KI-Zeichnungen: Datei im Repo (scripts/media/valo) und ausgelieferte Datei byte-gleich, Prüfsumme aus der Auswahl
	const own = SEL.media.filter((m) => SEL.sources[m.src].local);
	assert.deepEqual(own.map((m) => m.dir).sort(), ['ba_druck', 'bpk', 'dh_ge', 'eg_klimmzug', 'eg_superman', 'eg_trizeps', 'kb_crossover', 'kb_crunch', 'kt_getup', 'lz']);
	for (const m of own) assert.equal(m.sha256.length, m.frames.length, m.dir);
	for (const m of own) m.frames.forEach((f, i) => {
		const repoFile = readFileSync(join(root, SEL.sources[m.src].base, `${m.id}-${f}.svg`));
		assert.ok(repoFile.equals(readFileSync(join(MEDIA, `${m.dir}/${i + 1}.svg`))), m.dir);
		assert.equal(createHash('sha256').update(repoFile).digest('hex'), m.sha256[i], m.dir);
	});
	for (const m of oea) {
		assert.equal(m.sha256.length, m.frames.length, m.dir);
		m.frames.forEach((_, i) => assert.equal(createHash('sha256').update(readFileSync(join(MEDIA, `${m.dir}/${i + 1}.svg`))).digest('hex'), m.sha256[i], m.dir));
	}
});

test('Medien: Zuordnung deckt alle globalen Übungen ab (Bild oder bewusste Lücke), Cardio-Aktivitäten mit Bild', () => {
	const old = oldKeys();
	assert.equal(old.length, 38);
	const seed = loadSeed().exercises;
	const all = new Set(seed.map((e) => e.key));
	assert.equal(all.size, 132);
	for (const k of Object.keys(MEDIA_BY_KEY)) assert.ok(all.has(k), `unbekannte Übung ${k}`);
	for (const k of MEDIA_GAPS) assert.ok(all.has(k) && !MEDIA_BY_KEY[k], `Lücke ${k}`);
	assert.deepEqual([...Object.keys(MEDIA_BY_KEY), ...MEDIA_GAPS].sort(), [...all].sort());
	// Teil 1 (die bisherigen 38) und Teil 2 (Katalog 3, 94 Übungen) mit ihren Lücken; seit 16. 12. 2026 haben br, rsm, dh_bb und ma_bauch ein Bild, seit 18. 12. 2026 rf (Ordner kh_revfly, ähnlich)
	// seit 18. 12. 2026 (zweite Runde) bpk, eg_superman und kt_getup, danach eg_trizeps, ba_druck und dh_ge mit eigenen KI-Zeichnungen (Quelle valo): keine Lücke mehr
	assert.deepEqual(MEDIA_GAPS, []);
	assert.equal(mediaOf('rf').dir, 'kh_revfly');
	assert.equal(Object.keys(MEDIA_BY_KEY).filter((k) => !old.includes(k)).length, 94);
	for (const a of ACTIVITIES.filter((x) => !['gehen', 'laufen'].includes(x.key))) assert.ok(activityMediaOf(a.key), a.key);
	// Draußen gehen/laufen bewusst ohne Bild: Workout Guide zeigt dafür ein Laufband
	assert.equal(activityMediaOf('gehen'), null);
	assert.equal(activityMediaOf('laufen'), null);
	for (const v of [...Object.values(MEDIA_BY_KEY), ...Object.values(MEDIA_BY_ACTIVITY)]) {
		assert.ok(MEDIA_ITEMS[v.dir], v.dir);
		assert.ok(['genau', 'ähnlich'].includes(v.fit));
		if (v.fit === 'ähnlich') assert.ok(v.note, `${v.dir}: Hinweis bei ähnlicher Ausführung`);
	}
	// Ausschlüsse der Auswahl (schulterkritische Frames) sind nicht im Bild
	const frameIds = (dir) => MEDIA_ITEMS[dir].frames.map((f) => f.frame);
	assert.deepEqual(frameIds('fp'), ['frame-2', 'frame-3']);
	assert.deepEqual(frameIds('kz'), ['frame-1', 'frame-2']);
	assert.deepEqual(frameIds('db'), ['frame-3']);
	assert.deepEqual(frameIds('pp'), ['frame-1', 'frame-3']);
	// Teil 2: Hanteln unter der Körperlinie, Arm über bzw. auf Schulterhöhe, ganz ausgehängt, Arme über Kopf
	assert.deepEqual(frameIds('kh_fly'), ['frame-1', 'frame-3']);
	assert.deepEqual(frameIds('kh_seit'), ['frame-3']);
	assert.deepEqual(frameIds('kb_seit'), ['frame-3', 'frame-2']);
	assert.deepEqual(frameIds('eg_klimm_neg'), ['frame-3', 'frame-1']);
	assert.deepEqual(frameIds('eg_hollow'), ['frame-2', 'frame-3']);
	assert.deepEqual(frameIds('eg_burpee'), ['frame-2', 'frame-1']);
	assert.deepEqual(frameIds('kt_swing'), ['frame-3', 'frame-2']);
	assert.deepEqual(frameIds('ba_fp'), ['frame-3', 'frame-2']);
	assert.equal(mediaOf('lzk').dir, 'lz');
	assert.equal(mediaOf('warm').dir, 'cardio-crosstrainer');
	// Ordner aus Teil 1 bzw. innerhalb von Teil 2 geteilt; ähnliche Ausführung mit Hinweis
	assert.deepEqual(['sz_scott', 'ba_pa', 'ba_ar', 'ba_trizeps', 'eg_tischrudern', 'ba_seit'].map((k) => mediaOf(k).dir), ['bim', 'pa', 'ar', 'tr', 'eg_rudern', 'kb_seit']);
	assert.equal(mediaOf('ba_ar').fit, 'ähnlich');
	assert.match(mediaOf('kh_seit').note, /knapp unter Schulterhöhe/);
	// Bild widerspricht sonst der Ausführung (Hände an den Schläfen, „Am Kopf ziehen“ als Fehler): ähnlich mit Hinweis
	assert.equal(mediaOf('eg_radcrunch').fit, 'ähnlich');
	assert.match(mediaOf('eg_radcrunch').note, /Händen hinter dem Kopf.*Schläfen/);
	assert.equal(mediaOf('eg_crunch').fit, 'ähnlich');
	// Superman (Arme neben dem Körper), Brustpresse am Kabelturm, Get-up, Trizeps an der Tischkante und Brustdrücken (Band): keine freie Quelle passte, seit 18. 12. 2026 eigene KI-Zeichnungen
	// Seit 30. 12. 2026 auch Latzug eng, Klimmzüge, Crossover und Crunch kniend (vorher stark ungleiche Strichstärke)
	for (const k of ['eg_superman', 'bpk', 'kt_getup', 'eg_trizeps', 'ba_druck', 'lz', 'eg_klimmzug', 'kb_crossover', 'kb_crunch']) {
		assert.equal(mediaOf(k).dir, k);
		assert.equal(mediaOf(k).fit, k === 'kt_getup' ? 'ähnlich' : 'genau');
		assert.equal(MEDIA_ITEMS[k].src, 'valo');
		assert.deepEqual(MEDIA_ITEMS[k].frames.map((f) => f.label), ['Ausgangsstellung', 'Endstellung']);
	}
	// Get-up: nur Anfang und Ende, Zwischenschritte im Hinweis
	assert.match(mediaOf('kt_getup').note, /Kniestand/);
	// Gesäß-Dehnung: ein Bild von oben (Ausgangsstellung), ähnlich mit Hinweis aufs Heranziehen
	assert.equal(mediaOf('dh_ge').dir, 'dh_ge');
	assert.equal(mediaOf('dh_ge').fit, 'ähnlich');
	assert.match(mediaOf('dh_ge').note, /Von oben.*Oberschenkel sanft heranziehen/);
	assert.equal(MEDIA_ITEMS.dh_ge.src, 'valo');
	assert.equal(MEDIA_ITEMS.dh_ge.frames.length, 1);
	assert.ok(!MEDIA_GAPS.includes('dh_ge') && !MEDIA_GAPS.includes('eg_trizeps') && !MEDIA_GAPS.includes('ba_druck') && !MEDIA_GAPS.includes('bp') && !MEDIA_GAPS.includes('lh_bank'));
	// Lücken geschlossen (16. 12. 2026): Brustpresse genau, die anderen drei ähnlich mit Hinweis
	assert.equal(mediaOf('br').fit, 'genau');
	assert.ok(!MEDIA_GAPS.includes('br') && !MEDIA_GAPS.includes('rsm') && !MEDIA_GAPS.includes('dh_bb') && !MEDIA_GAPS.includes('ma_bauch'));
	for (const k of ['rsm', 'dh_bb', 'ma_bauch']) assert.equal(mediaOf(k).fit, 'ähnlich', k);
	assert.match(mediaOf('rsm').note, /Bank.*statt.*Maschine/);
	assert.match(mediaOf('dh_bb').note, /aufrechten Sitz/);
	assert.match(mediaOf('ma_bauch').note, /Kabelzug statt.*Bauchmaschine/);
	assert.deepEqual(MEDIA_ITEMS.dh_bb.frames.map((f) => f.frame), ['frame-3']);
	assert.equal(MEDIA_ITEMS.ma_bauch.frames.length, 2);
});

test('Medien: Auswahl in der Hilfe – Cardio-Übung je Gerät ohne Doppel, Kraftübung nur ihr Bild', () => {
	const warm = mediaChoices({ key: 'warm', kind: 'cardio', name: 'Aufwärmen' });
	assert.deepEqual(warm.map((c) => c.label), ['Crosstrainer', 'Rad', 'Laufband gehen', 'Laufband laufen', 'Rudern', 'Stepper']);
	assert.equal(new Set(warm.map((c) => c.dir)).size, warm.length);
	const z2 = mediaChoices({ key: 'z2', kind: 'cardio', name: 'Zone 2' });
	assert.equal(z2[0].label, 'Laufband mit Steigung');
	assert.equal(z2.length, 7);
	assert.deepEqual(mediaChoices({ key: 'bp', kind: 'kraft', name: 'Beinpresse' }).map((c) => c.dir), ['bp']);
	assert.deepEqual(mediaChoices({ key: 'dh_ge', kind: 'dehnen' }).map((c) => c.dir), ['dh_ge']);
	assert.deepEqual(mediaChoices({ key: 'zz_gap', kind: 'kraft' }), []);
	assert.deepEqual(mediaChoices({ key: 'bpk', kind: 'kraft' }).map((c) => c.dir), ['bpk']);
	assert.deepEqual(mediaChoices({ key: 'br', kind: 'kraft' }).map((c) => c.dir), ['br']);
	assert.deepEqual(mediaChoices({ key: 'x1.u.abc', kind: 'kraft', user: 'u' }), []);
	assert.deepEqual(mediaChoices(null), []);
});

test('Medien: Kurz-Nachweis und Alt-Text', () => {
	const hack = MEDIA_ITEMS.ma_hack;
	assert.equal(creditLine(hack, hack.frames[0]), 'Bild: Bryl Lim (Workout Guide), nach Everkinetic (Greg Priday) · CC BY-SA 4.0 · Farben geändert');
	assert.equal(creditLine(hack, hack.frames[1]), 'Bild: Bryl Lim (Workout Guide) · CC BY-SA 4.0 · Farben geändert');
	assert.equal(creditLine(MEDIA_ITEMS.bp, MEDIA_ITEMS.bp.frames[0]), 'Bild: Greg Priday (Everkinetic) · CC BY-SA 4.0 · Farben geändert');
	assert.equal(creditLine(MEDIA_ITEMS.ar, MEDIA_ITEMS.ar.frames[0]), 'Bild: Alex Mollard (Open Exercise Art), KI-generiert · CC BY-SA 4.0 · unverändert');
	assert.equal(creditLine(MEDIA_ITEMS.tpe, MEDIA_ITEMS.tpe.frames[0]), 'Bild: Greg Priday (Everkinetic) · CC BY-SA 4.0 · Farben geändert');
	assert.equal(creditLine(MEDIA_ITEMS.bpk, MEDIA_ITEMS.bpk.frames[0]), 'Bild: Valo, KI-erzeugt · CC BY-SA 4.0 · nachbearbeitet');
	assert.equal(altText('Hackenschmidt-Kniebeuge', hack, hack.frames[1]), 'Hackenschmidt-Kniebeuge: Strichzeichnung, Bild 2 von 3');
	assert.equal(altText('Trizeps-Pushdown', MEDIA_ITEMS.tpe, MEDIA_ITEMS.tpe.frames[0]), 'Trizeps-Pushdown: Strichzeichnung, Ausgangsstellung');
	assert.equal(altText('Dead Bug', MEDIA_ITEMS.db, MEDIA_ITEMS.db.frames[0]), 'Dead Bug: Strichzeichnung, Einzelbild');
});

test('Medien: Nachweis je Bild im Sheet und Texte der Nachweis-Seite in Alltagssprache', () => {
	const bp = MEDIA_ITEMS.ma_hack;
	const c = frameCredit(bp, bp.frames[0]);
	assert.equal(c.author, 'Bryl Lim');
	assert.equal(c.source, 'Workout Guide');
	assert.equal(c.title, 'Hack Squat');
	assert.equal(c.original, '');
	assert.match(c.url, /^https:\/\/github\.com\/bryllim\/workout-guide\/blob\/[0-9a-f]{40}\//);
	assert.deepEqual({ ...c.up, url: undefined }, { file: c.up.file, url: undefined, name: 'Everkinetic', author: 'Greg Priday', license: 'CC BY-SA 3.0/4.0' });
	assert.match(c.up.file, /^\d{4}-\w+\.svg$/);
	assert.equal(frameCredit(bp, bp.frames[1]).up, null);
	assert.equal(c.licenseUrl, 'https://creativecommons.org/licenses/by-sa/4.0/');
	// Bild n der App ist ein anderes Bild der Quelle bzw. eine Datei mit Namen
	assert.equal(originalOf(MEDIA_ITEMS.fp.frames[0], 0), 'Originalbild 2');
	assert.equal(originalOf(MEDIA_ITEMS.pp.frames[1], 1), 'Originalbild 3');
	assert.equal(originalOf(MEDIA_ITEMS.tpe.frames[0], 0), 'Datei „0166-relaxation“');
	assert.equal(frameCredit(MEDIA_ITEMS.ar, MEDIA_ITEMS.ar.frames[0]).ai, true);
	// Eigene Zeichnung: kein fremder Urheber, kein Link auf eine Quelle, Stilvorlage genannt
	const own = frameCredit(MEDIA_ITEMS.eg_superman, MEDIA_ITEMS.eg_superman.frames[1]);
	assert.deepEqual([own.local, own.ai, own.url, own.original, own.up], [true, true, '', '', null]);
	assert.match(own.style, /^Everkinetic \(Greg Priday\)/);
	assert.equal(originalOf(MEDIA_ITEMS.eg_superman.frames[0], 0, MEDIA_ITEMS.eg_superman), '');
	// „currentColor“ nur in LICENSES.md und den Metadaten, nicht im Nutzertext
	for (const s of Object.values(MEDIA_SOURCES)) {
		assert.match(s.changes, /currentColor/);
		assert.doesNotMatch(plainChanges(s.changes), /currentColor|\(\s*\)|,\s*\)/);
	}
	assert.ok(plainChanges(MEDIA_SOURCES.wg.changes).startsWith('Farben geändert (weiße Linien in der Textfarbe der App), '));
	assert.equal(plainChanges(MEDIA_SOURCES.oea.changes), 'Datei unverändert; die App zeigt sie in ihrer Textfarbe.');
	assert.equal(upstreamNoteLabel('wg'), 'Änderungsvermerk der Vorlage (englisch)');
	const page = readFileSync(join(root, 'src/routes/einstellungen/bildnachweise/+page.svelte'), 'utf8');
	assert.doesNotMatch(page, /\(\{f\.frame\}\)/);
	// Änderungsvermerk einmal je Quelle statt auf jeder Karte (Dublette auf einem Bildschirm)
	assert.match(page, /plainChanges\(s\.changes\)/);
	assert.doesNotMatch(page, /plainChanges\(e\.source\.changes\)|Weitergabe unter CC BY-SA 4\.0, ohne Gewähr/);
});

test('Medien: Nachweis-Seite listet jeden Ordner mit Verwendung (Katalogname, Cardio-Aktivität)', () => {
	const list = creditEntries({ bp: 'Beinpresse', lz: 'Latzug eng', lzk: 'Latzug Kabelturm', warm: 'Aufwärmen' });
	assert.equal(list.length, Object.keys(MEDIA_ITEMS).length);
	assert.deepEqual(list.find((e) => e.dir === 'lz').users, ['Latzug eng', 'Latzug Kabelturm']);
	assert.deepEqual(list.find((e) => e.dir === 'cardio-crosstrainer').users, ['Aufwärmen', 'Ausdauer: Crosstrainer']);
	assert.ok(list.every((e) => e.users.length && e.source));
	// Sprungliste: deutsch sortiert, je Anfangsbuchstabe (Umlaut wie Grundbuchstabe) der erste Ordner
	const idx = creditIndex([
		{ dir: 'b', users: ['Übung'] }, { dir: 'a', users: ['Beinpresse'] }, { dir: 'c', users: ['Aufwärmen', 'Cardio: Rad'] },
		{ dir: 'd', users: ['Bizeps-Curls'] }, { dir: 'e', users: ['90/90'] }, { dir: 'f', users: ['Ausfallschritt'] }
	]);
	assert.deepEqual(idx.sorted.map((e) => e.dir), ['e', 'c', 'f', 'a', 'd', 'b']);
	assert.deepEqual(idx.letters, [{ letter: '#', dir: 'e' }, { letter: 'A', dir: 'c' }, { letter: 'B', dir: 'a' }, { letter: 'U', dir: 'b' }]);
	const all = creditIndex(creditEntries({}));
	assert.equal(all.sorted.length, Object.keys(MEDIA_ITEMS).length);
	assert.equal(new Set(all.letters.map((l) => l.letter)).size, all.letters.length);
});

test('Medien: safeSvg setzt nur unbedenkliche SVGs ein, loadSvg merkt sich Ergebnisse', async () => {
	assert.equal(safeSvg('<svg viewBox="0 0 1 1"><script>x</script></svg>'), '');
	assert.equal(safeSvg('<svg viewBox="0 0 1 1" onload="x()"></svg>'), '');
	assert.equal(safeSvg('<svg viewBox="0 0 1 1"><image href="https://x/y.png"/></svg>'), '');
	assert.equal(safeSvg('<html></html>'), '');
	// Prüfung C4: Verweise in jeder Schreibweise, Links, Animationen, javascript:
	for (const bad of ["<svg><image href='https://x/y.png'/></svg>", '<svg><image href=https://x/y.png /></svg>', '<svg><image xlink:href="https://x"/></svg>', '<svg><a href="#a"><path/></a></svg>', '<svg><set attributeName="onclick" to="x()"/></svg>', '<svg><animate attributeName="href"/></svg>', '<svg><path style="x:url(javascript:1)"/></svg>']) assert.equal(safeSvg(bad), '', bad);
	assert.ok(safeSvg('<svg><use href="#a"/><use xlink:href=\'#b\'/></svg>'), 'innere Verweise bleiben erlaubt');
	assert.equal(safeSvg('<?xml version="1.0"?>\n<svg viewBox="0 0 1 1"><title>T</title><path d="M0 0"/></svg>'), '<svg aria-hidden="true" focusable="false" viewBox="0 0 1 1"><path d="M0 0"/></svg>');
	let calls = 0;
	const fetcher = async () => { calls++; return { ok: true, text: async () => '<svg viewBox="0 0 1 1"></svg>' }; };
	assert.match(await loadSvg('/media/t/1.svg?v=1', fetcher), /^<svg aria-hidden/);
	await loadSvg('/media/t/1.svg?v=1', fetcher);
	assert.equal(calls, 1);
	// Fehlt das Bild bzw. ist es ungültig: „missing“; ohne Netz bleibt der TypeError von fetch: „offline“
	await assert.rejects(loadSvg('/media/t/2.svg?v=1', async () => ({ ok: false, status: 404 })), (e) => loadProblem(e) === 'missing');
	await assert.rejects(loadSvg('/media/t/3.svg?v=1', async () => ({ ok: true, text: async () => '<!doctype html><html></html>' })), (e) => loadProblem(e) === 'missing');
	await assert.rejects(loadSvg('/media/t/4.svg?v=1', async () => { throw new TypeError('Failed to fetch'); }), (e) => loadProblem(e) === 'offline');
});

test('SVG-Pfade: Bogen-Flags ohne Trenner, kurze Schreibweise, Runden ohne aufsummierten Fehler', () => {
	assert.deepEqual(parsePath('M1 2a5 5 0 011 1z').map((c) => c.args), [[1, 2], [5, 5, 0, 0, 1, 1, 1], []]);
	assert.equal(serializePath(parsePath('M 0.5 -0.25 L 3 .5 .25 .75'), 2), 'M.5-.25L3 .5.25.75');
	// 400 relative Schritte à 0,04: einzeln gerundet wäre das 0 (Fehler 16), mit Ausgleich höchstens 0,05
	const d = `M0 0${'l.04 .04'.repeat(400)}z`;
	const a = absolutePoints(d), b = absolutePoints(roundPath(d, 1));
	assert.equal(a.length, b.length);
	assert.ok(a.every((p, i) => Math.abs(p[0] - b[i][0]) <= 0.0500001 && Math.abs(p[1] - b[i][1]) <= 0.0500001));
	const curve = 'M10.123 20.456c1.111 2.222 3.333 4.444 5.555 6.666s1.234-5.678 9.876 5.432h-3.21v4.56H100.04V3.333q1.11 2.22 3.33 4.44t5.55 6.66a3.3 3.3 0 0 1 4.44 5.55L1 1Z';
	const ca = absolutePoints(curve), cb = absolutePoints(roundPath(curve, 1));
	assert.ok(ca.every((p, i) => Math.abs(p[0] - cb[i][0]) <= 0.0500001 && Math.abs(p[1] - cb[i][1]) <= 0.0500001));
	assert.throws(() => parsePath('M0 0 X1 1'));
});

test('SVG umfärben: Workout Guide weiß → currentColor, Everkinetic ohne weiße Fläche, unerwartete Farben brechen ab', () => {
	const wg = transformSvg('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><path fill="#fff" d="M10.04 10.04h2.06"/></svg>', 'wg', { meta: 'Nachweis & Lizenz' });
	assert.equal(wg, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><metadata>Nachweis &amp; Lizenz</metadata><path fill="currentColor" d="M10 10h2.1"/></svg>\n');
	const ek = transformSvg('<svg width="203pt" height="275pt" viewBox="0 0 203 275" xmlns="http://www.w3.org/2000/svg"><g fill="#FFF"><path d="M0 0h203v275H0V0"/></g><g fill="#333"><path d="M1 1h5"/></g></svg>', 'ek');
	assert.doesNotMatch(ek, /#FFF|#333|width=/);
	assert.match(ek, /<g fill="currentColor"><path d="M1 1h5"\/><\/g>/);
	assert.throws(() => transformSvg('<svg viewBox="0 0 1 1"><path fill="#f00" d="M0 0"/></svg>', 'wg'));
	assert.throws(() => transformSvg('<svg viewBox="0 0 1 1"><path fill="#fff" d="M0 0"/><script/></svg>', 'wg'));
	assert.throws(() => transformSvg('<svg><path fill="#fff" d="M0 0"/></svg>', 'wg'));
	// Rand beschneiden: Rechteck der Punkte plus Rand, nie über die ursprüngliche Fläche hinaus
	const svg = '<svg viewBox="0 0 512 512"><path d="M100 100h100v50"/></svg>';
	assert.deepEqual(svgBox(svg), [100, 100, 200, 150]);
	assert.match(cropSvg(svg, svgBox(svg)), /viewBox="96 96 108 58"/);
	assert.match(cropSvg(svg, [0, 0, 512, 512]), /viewBox="0 0 512 512"/);
});

test('Service Worker: Übungsbilder nicht im Vorab-Cache, eigener Cache bleibt über Stände, alte ?v= fallen weg', async () => {
	assert.deepEqual(precacheFiles(['/icon.svg', '/media/bp/1.svg', '/media/LICENSES.md', '/fonts/a.woff2']), ['/icon.svg', '/fonts/a.woff2']);
	assert.ok(isMediaPath('/media/bp/1.svg') && !isMediaPath('/mediaplayer.js'));
	assert.deepEqual(cachesToDelete(['shell-1', 'shell-2', MEDIA_CACHE, 'fremd'], 'shell-2').sort(), ['fremd']);
	const store = new Map();
	const key = (r) => r.url;
	const cache = {
		match: async (r) => store.get(key(r)),
		keys: async (r, { ignoreSearch }) => [...store.keys()].filter((k) => (ignoreSearch ? k.split('?')[0] === r.url.split('?')[0] : k === r.url)).map((url) => ({ url })),
		delete: async (r) => store.delete(key(r)),
		put: async (r, res) => store.set(key(r), res)
	};
	const storage = { open: async (name) => { assert.equal(name, MEDIA_CACHE); return cache; } };
	let fetches = 0;
	const svgHeaders = { get: (h) => (h === 'content-type' ? 'image/svg+xml' : null) };
	const fetcher = async (r) => { fetches++; return { ok: true, url: r.url, headers: svgHeaders, clone() { return this; } }; };
	await mediaResponse(storage, { url: 'https://x/media/bp/1.svg?v=a' }, fetcher);
	await mediaResponse(storage, { url: 'https://x/media/bp/1.svg?v=a' }, fetcher);
	assert.equal(fetches, 1);
	await mediaResponse(storage, { url: 'https://x/media/bp/1.svg?v=b' }, fetcher);
	assert.deepEqual([...store.keys()], ['https://x/media/bp/1.svg?v=b']);
	await assert.rejects(mediaResponse(storage, { url: 'https://x/media/bp/2.svg?v=a' }, async () => { throw new TypeError('offline'); }));
	// SPA-Fallback (index.html mit 200) für ein fehlendes Bild: weitergeben, aber nie merken
	const html = { ok: true, headers: { get: () => 'text/html; charset=utf-8' }, clone() { return this; } };
	assert.equal(await mediaResponse(storage, { url: 'https://x/media/xy/3.svg?v=alt' }, async () => html), html);
	assert.deepEqual([...store.keys()], ['https://x/media/bp/1.svg?v=b']);
	assert.equal(cacheableMedia('/media/bp/1.svg', { ok: false, headers: svgHeaders }), false);
	assert.equal(cacheableMedia('/media/bp/1.svg', { ok: true, headers: { get: () => null } }), false);
	assert.equal(cacheableMedia('/media/LICENSES.md', { ok: true, headers: { get: () => 'text/markdown; charset=utf-8' } }), true);
	assert.equal(cacheableMedia('/media/LICENSES.md', { ok: true, headers: { get: () => 'text/html' } }), false);
	const sw = readFileSync(join(root, 'src/service-worker.js'), 'utf8');
	assert.match(sw, /precacheFiles\(files\)/);
	assert.match(sw, /mediaResponse\(caches, req, fetch\)/);
});

test('Medien: Namen der Nachweis-Seite fest im Code, gleich den Migrationen, Seite lädt keinen Katalog', async () => {
	// Die Seite ist ohne Anmeldung erreichbar (über /ueber); die Übungs-API liefert dann nichts (Review F3).
	const { EXERCISE_NAMES } = await import('../../src/lib/exerciseNames.js');
	const seed = Object.fromEntries(loadSeed().exercises.filter((e) => !e.user).map((e) => [e.key, e.name]));
	const keys = [...new Set([...Object.keys(MEDIA_BY_KEY), ...MEDIA_GAPS])].sort();
	assert.deepEqual(Object.keys(EXERCISE_NAMES).sort(), keys);
	for (const k of keys) assert.equal(EXERCISE_NAMES[k], seed[k], k);
	const list = creditEntries(EXERCISE_NAMES);
	assert.ok(list.every((e) => e.users.every((u) => !/^[a-z0-9_]+$/.test(u))), 'keine Keys als Verwendung');
	const page = readFileSync(join(root, 'src/routes/einstellungen/bildnachweise/+page.svelte'), 'utf8');
	assert.doesNotMatch(page, /loadCatalog|cachedCatalog/);
	assert.match(page, /EXERCISE_NAMES/);
});

test('Platzhalter ohne Bild: Symbol je Bewegung ohne Pfeile (Landkarte 20. 12. 2026)', () => {
	const src = readFileSync(join(root, 'src/lib/patternIcons.js'), 'utf8');
	// Ein Pfeil im Kasten wirkt wie ein Knopf („nach unten“); Katalog-Vorschau und Anleitung zeigen dasselbe Symbol
	assert.doesNotMatch(src, /icons\/(?:move|arrow|chevron)/);
	for (const f of ['src/lib/ExerciseThumb.svelte', 'src/lib/ExerciseMedia.svelte']) {
		assert.match(readFileSync(join(root, f), 'utf8'), /patternIcon\(ex\)/, f);
	}
});

// Code-Review 23. 12. 2026, SW-07: voller oder gesperrter Cache kostet nie das Bild
test('Service Worker: Bild kommt auch, wenn der Cache nicht geht', async () => {
	const res = { ok: true, headers: { get: () => 'image/svg+xml' }, clone() { return this; } };
	const fetcher = async () => res;
	const req = { url: 'https://x/media/bp/1.svg?v=a' };
	const full = { match: async () => undefined, keys: async () => [], delete: async () => true, put: async () => { throw new Error('QuotaExceededError'); } };
	assert.equal(await mediaResponse({ open: async () => full }, req, fetcher), res);
	assert.equal(await mediaResponse({ open: async () => { throw new Error('SecurityError'); } }, req, fetcher), res);
});

// Code-Review 23. 12. 2026, BAUST-05
test('Medien: safeSvg lehnt Ereignisse ohne Leerzeichen davor und CSS-Verweise nach außen ab', () => {
	for (const bad of [
		'<svg viewBox="0 0 1 1"><path d="M0 0"onload="x()"/></svg>',
		'<svg viewBox="0 0 1 1"><path d="M0 0"/onclick=x></svg>',
		'<svg viewBox="0 0 1 1"><path style="fill:url(https://x.example/a)"/></svg>',
		'<svg viewBox="0 0 1 1"><style>@import "https://x.example/a.css";</style></svg>',
		"<svg viewBox=\"0 0 1 1\"><path fill=\"url('//x.example/a')\"/></svg>"
	]) assert.equal(safeSvg(bad), '', bad);
	assert.ok(safeSvg('<svg viewBox="0 0 1 1"><defs><clipPath id="c"><path d="M0 0"/></clipPath></defs><path clip-path="url(#c)" d="M0 0"/></svg>'));
});

test('safeSvg: Zeichen-Verweise, CSS-Escapes und image-set gehen nicht durch (Gegenprüfung Paket F)', () => {
	for (const bad of ['<svg><rect style="fill:&#117;rl(https://x.example/a)"/></svg>', '<svg><style>a{fill:\\75rl(https://x.example/a)}</style></svg>', '<svg><style>@\\69mport "https://x.example/a.css";</style></svg>', "<svg><rect style=\"background:image-set('https://x.example/a.png' 1x)\"/></svg>"]) {
		assert.equal(safeSvg(bad), '', bad);
	}
});
