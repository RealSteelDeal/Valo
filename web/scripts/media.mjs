// Übungsbilder (Paket Übungsmedien, Teil 1): lädt die in scripts/media/selection.json gewählten Frames von
// raw.githubusercontent.com am festen Commit, färbt sie auf currentColor um (Darstellung in der Textfarbe der App,
// hell und dunkel), rundet die Pfade auf eine Nachkommastelle (Fehlerausgleich, Abweichung ≤ 0,05) und schreibt
//   static/media/<ordner>/<n>.svg   die Bilder (Nachweis als <metadata> in jeder Datei),
//   static/media/LICENSES.md        die Nachweise je Datei mit Lizenzen,
//   src/lib/media.data.js           Zuordnung Übung → Bilder und Nachweise für die App.
// Aufruf: node scripts/media.mjs [--cache <ordner>] (Netz nötig; mit --cache werden Downloads dort abgelegt).
// Nie von Hand ändern, sondern die Auswahl anpassen und neu erzeugen; tests/unit/media.test.js prüft den Stand.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSvg, svgBox, cropSvg } from './media/svg.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const SEL = JSON.parse(readFileSync(join(root, 'scripts/media/selection.json'), 'utf8'));
const TARGET = join(root, 'static/media');
const OUT_DIR = join(root, 'node_modules/.cache/media-neu'); // erst vollständig laden, dann tauschen (bricht ein Abruf ab, bleibt alles wie es war)
const DATA = join(root, 'src/lib/media.data.js');
const args = process.argv.slice(2);
const cacheDir = args.includes('--cache') ? args[args.indexOf('--cache') + 1] : null;

/** Unsere Änderungen je Quelle (Änderungsvermerk nach CC BY-SA 4.0, 3(a)(1)(B)). */
export const OUR_CHANGES = {
	wg: 'Farben geändert (weiße Linien in der Textfarbe der App, currentColor), leeren Rand beschnitten, Pfade auf eine Nachkommastelle gerundet, Größenangaben entfernt, Nachweis als Metadaten ergänzt.',
	ek: 'Farben geändert (weiße Flächen entfernt, dunkle Linien in der Textfarbe der App, currentColor), leeren Rand beschnitten, Pfade auf eine Nachkommastelle gerundet, Größenangaben entfernt, Nachweis als Metadaten ergänzt.',
	oea: 'Datei unverändert; die App zeigt sie in ihrer Textfarbe (currentColor ist in der Datei schon gesetzt).',
	valo: 'Gegen Hilfetext und Fehlerliste geprüft, vektorisiert, Linien an die Strichstärke der übrigen Bilder angeglichen, gemeinsamer Ausschnitt je Bildfolge, Linien in der Textfarbe der App (currentColor).'
};

// Eigene Quelle (`local`): Dateien liegen fertig im Repo (scripts/media/valo/), Nachweis verweist auf die ausgelieferte Datei.
const raw = (src, path) => `https://raw.githubusercontent.com/${src.repo}/${src.commit}/${path}`;
const blob = (src, path) => `https://github.com/${src.repo}/blob/${src.commit}/${path}`;
const sha = (text) => createHash('sha256').update(text).digest('hex');

async function get(url) {
	const file = cacheDir && join(cacheDir, url.replace(/^https:\/\//, '').replace(/[^\w.-]+/g, '_'));
	if (file && existsSync(file)) return readFileSync(file, 'utf8');
	const res = await fetch(url);
	if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
	const text = await res.text();
	if (file) { mkdirSync(cacheDir, { recursive: true }); writeFileSync(file, text); }
	return text;
}

/** Everkinetic-Vorlage aus dem Workout-Guide-Manifest auf den festen Everkinetic-Commit umgeschrieben. */
function upstreamOf(source) {
	if (!source) return null;
	const ek = SEL.sources.ek;
	const m = /github\.com\/everkinetic\/data\/blob\/[^/]+\/(.+)$/.exec(source.url || '');
	if (source.name !== 'Everkinetic' || !m) throw new Error(`unbekannte Vorlage ${JSON.stringify(source)}`);
	return {
		name: 'Everkinetic', author: ek.author, title: m[1].split('/').pop(), url: blob(ek, m[1]),
		license: ek.license, licenseUrl: ek.licenseUrl, licenseUrl2: ek.licenseUrl2, changes: source.changes
	};
}

function metaText(item, frame, src) {
	const parts = [`Übungsbild „${item.title}“ (${frame.label}) aus ${src.name}, ${frame.creator}, ${frame.sourceUrl}`];
	if (frame.upstream) parts.push(`nach Everkinetic (${frame.upstream.author}), ${frame.upstream.url}, frühere Änderungen: ${frame.upstream.changes}`);
	parts.push(`Änderungen für Valo: ${OUR_CHANGES[item.src]}`);
	parts.push('Lizenz: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ – ohne Gewähr (Abschnitt 5 der Lizenz). Nachweise: /media/LICENSES.md');
	return parts.join(' · ');
}

const EK_LABEL = { relaxation: 'Ausgangsstellung', tension: 'Endstellung' };

async function main() {
	const wgManifest = JSON.parse(await get(raw(SEL.sources.wg, SEL.sources.wg.manifest)));
	const wgBySlug = new Map(wgManifest.map((e) => [e.slug, e]));
	const ekList = JSON.parse(await get(raw(SEL.sources.ek, 'dist/exercises.json')).catch(() => '[]'));
	rmSync(OUT_DIR, { recursive: true, force: true });
	const items = {};
	for (const m of SEL.media) {
		const src = SEL.sources[m.src];
		const frames = [];
		let title = m.id;
		if (m.src === 'wg') title = wgBySlug.get(m.id)?.name || m.id;
		if (m.src === 'ek') title = ekList.find((e) => e.id === m.id)?.title || m.id;
		if (m.src === 'oea') title = m.id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
		if (src.local) title = m.title;
		for (const [i, f] of m.frames.entries()) {
			const path = m.src === 'wg' ? `${src.base}${m.id}/frame-${f}.svg` : m.src === 'ek' ? `${src.base}${m.id}-${f}.svg` : src.local ? `${src.base}${m.id}-${f}.svg` : `${src.base}${m.id}.svg`;
			const text = src.local ? readFileSync(join(root, path), 'utf8') : await get(raw(src, path));
			const n = i + 1;
			const frame = {
				file: `${m.dir}/${n}.svg`,
				label: m.src === 'ek' ? EK_LABEL[f] : src.local && m.frames.length === 2 ? ['Ausgangsstellung', 'Endstellung'][i] : m.frames.length > 1 ? `Bild ${n} von ${m.frames.length}` : 'Einzelbild',
				sourceFrame: m.src === 'wg' ? `frame-${f}` : m.src === 'ek' ? `${m.id}-${f}` : src.local ? `${m.id}-${f}` : m.id,
				sourceUrl: src.local ? `/media/${m.dir}/${n}.svg` : blob(src, path),
				creator: src.author,
				creatorUrl: src.authorUrl || null,
				license: src.license,
				licenseUrl: src.licenseUrl,
				upstream: null
			};
			if (m.src === 'wg') {
				const mf = wgBySlug.get(m.id)?.frames.find((x) => x.index === f);
				if (!mf) throw new Error(`Workout Guide: ${m.id} frame ${f} fehlt im Manifest`);
				if (mf.attribution.creator !== src.author || mf.attribution.license !== 'CC BY-SA 4.0') throw new Error(`Workout Guide: Nachweis ${m.id} ${f}`);
				frame.upstream = upstreamOf(mf.attribution.source);
			}
			if (m.src === 'oea') {
				frame.creator = 'Open Exercise Art / Alex Mollard';
				frame.aiGenerated = true;
				frame.upstream = { name: 'Vorlagen als Referenz', author: 'Everkinetic (Greg Priday), Workout Guide (Bryl Lim)', title: 'PROVENANCE.md', url: blob(src, 'PROVENANCE.md'), license: 'CC BY-SA 4.0', licenseUrl: src.licenseUrl, changes: 'KI-generiert und einzeln geprüft (laut PROVENANCE.md); Posen und Geräte der Vorlagen dienten als Referenz.' };
			}
			if (src.local) {
				frame.aiGenerated = true;
				const ek = SEL.sources.ek;
				const refs = (m.styleRefs || []).map((id) => ({ title: `${id}-relaxation.svg`, url: blob(ek, `${ek.base}${id}-relaxation.svg`) }));
				if (!refs.length) throw new Error(`${src.name}: ${m.id} ohne Stilvorlagen (styleRefs)`);
				frame.upstream = { name: 'Stilvorlage', author: src.styleRefs, title: '', url: '', refs, license: 'CC BY-SA 4.0', licenseUrl: src.licenseUrl, changes: `Mit KI erzeugt (${src.generator}). Everkinetic-Zeichnungen dienten als Bezugsbilder für den Zeichenstil, die Übung ist neu gezeichnet; vorsorglich wie die Vorlagen unter CC BY-SA 4.0.` };
			}
			let svg;
			if (m.src === 'oea' || src.local) {
				if (m.sha256?.length !== m.frames.length) throw new Error(`${src.name}: ${m.id} braucht je Bild eine Prüfsumme (sha256)`);
				if (sha(text) !== m.sha256[i]) throw new Error(`${src.name}: Prüfsumme ${m.id}`);
				svg = text;
			} else {
				svg = transformSvg(text, m.src, { meta: metaText({ ...m, title }, frame, src) });
			}
			frame.svg = svg;
			frames.push(frame);
		}
		// Gemeinsamer Ausschnitt der Bildfolge (Open Exercise Art und eigene Dateien bleiben unverändert)
		if (m.src !== 'oea' && !src.local) {
			const boxes = frames.map((f) => svgBox(f.svg));
			const box = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
			for (const f of frames) f.svg = cropSvg(f.svg, box);
		}
		for (const frame of frames) {
			mkdirSync(dirname(join(OUT_DIR, frame.file)), { recursive: true });
			writeFileSync(join(OUT_DIR, frame.file), frame.svg);
			frame.v = sha(frame.svg).slice(0, 10);
			frame.bytes = Buffer.byteLength(frame.svg);
			delete frame.svg;
		}
		items[m.dir] = { src: m.src, title, sourceId: m.id, frames };
	}
	const byKey = {}, byActivity = {};
	for (const m of SEL.media) {
		for (const k of m.keys) {
			const v = { dir: m.dir, fit: k.fit, ...(k.label ? { label: k.label } : {}), ...(k.note ? { note: k.note } : {}) };
			if (k.activity) byActivity[k.activity] = v;
			else byKey[k.key] = v;
		}
	}
	const sources = Object.fromEntries(Object.entries(SEL.sources).map(([id, s]) => [id, {
		name: s.name, author: s.author, ...(s.authorUrl ? { authorUrl: s.authorUrl } : {}),
		...(s.local ? { local: true, repo: '/media/LICENSES.md' } : { repo: `https://github.com/${s.repo}`, commit: s.commit }),
		license: s.license, licenseUrl: s.licenseUrl, ...(s.licenseUrl2 ? { licenseUrl2: s.licenseUrl2 } : {}), changes: OUR_CHANGES[id],
		licenseFiles: s.licenseFiles.map((f) => blob(s, f))
	}]));
	// Vorlagen: bei Workout Guide immer Everkinetic mit demselben Vermerk, bei Open Exercise Art die Herkunftsangabe.
	const ups = Object.values(items).flatMap((i) => i.frames).map((f) => f.upstream).filter(Boolean);
	for (const src of ['wg', 'oea', 'valo']) {
		const list = Object.values(items).filter((i) => i.src === src).flatMap((i) => i.frames).map((f) => f.upstream).filter(Boolean);
		if (!list.length) continue;
		const { name, author, license, licenseUrl, licenseUrl2, changes } = list[0];
		if (list.some((u) => u.changes !== changes || u.name !== name)) throw new Error(`${src}: Vorlagen mit unterschiedlichem Vermerk`);
		sources[src].upstream = { name, author, license, licenseUrl, ...(licenseUrl2 ? { licenseUrl2 } : {}), changes, ...(src === 'oea' ? { url: list[0].url } : {}) };
	}
	if (!ups.length) throw new Error('keine Vorlagen gefunden');
	const compact = Object.fromEntries(Object.entries(items).map(([dir, it]) => [dir, {
		src: it.src, title: it.title, ...(it.src === 'oea' || SEL.sources[it.src].local ? { ai: true } : {}),
		frames: it.frames.map((f) => ({
			file: f.file, v: f.v, label: f.label, frame: f.sourceFrame, url: f.sourceUrl,
			...(f.upstream && it.src === 'wg' ? { up: { title: f.upstream.title, url: f.upstream.url } } : {})
		}))
	}]));
	const js = `// Erzeugt von scripts/media.mjs aus scripts/media/selection.json – nicht von Hand ändern.\n`
		+ `// Übungsbilder: Ordner unter /media, Zuordnung je Übung (Key) bzw. Cardio-Aktivität, Lücken ohne Bild.\n`
		+ `export const MEDIA_SOURCES = ${JSON.stringify(sources, null, '\t')};\n\n`
		+ `export const MEDIA_ITEMS = ${JSON.stringify(compact)};\n\n`
		+ `export const MEDIA_BY_KEY = ${JSON.stringify(byKey, null, '\t')};\n\n`
		+ `export const MEDIA_BY_ACTIVITY = ${JSON.stringify(byActivity, null, '\t')};\n\n`
		+ `export const MEDIA_GAPS = ${JSON.stringify(SEL.gaps)};\n`;
	writeFileSync(DATA, js);
	writeFileSync(join(OUT_DIR, 'LICENSES.md'), licensesMd(items, sources, byKey, byActivity));
	rmSync(TARGET, { recursive: true, force: true });
	renameSync(OUT_DIR, TARGET);
	const total = Object.values(items).flatMap((i) => i.frames).reduce((s, f) => s + f.bytes, 0);
	console.log(`${Object.keys(items).length} Ordner, ${Object.values(items).flatMap((i) => i.frames).length} Bilder, ${(total / 1024).toFixed(0)} KB`);
}

function licensesMd(items, sources, byKey, byActivity) {
	const users = (dir) => [...Object.entries(byKey).filter(([, v]) => v.dir === dir).map(([k]) => `Übung \`${k}\``), ...Object.entries(byActivity).filter(([, v]) => v.dir === dir).map(([k]) => `Cardio-Aktivität \`${k}\``)];
	const lines = [
		'# Bildnachweise – Übungsbilder',
		'',
		'Die Bilder unter `/media/` sind eine Sammlung fremder Werke unter Creative-Commons-Lizenzen, ergänzt um wenige eigene, mit KI erzeugte Zeichnungen der App (Quelle „Valo“), die ebenfalls unter CC BY-SA 4.0 stehen. Jede Datei behält ihre Lizenz; die App selbst steht nicht unter dieser Lizenz. Alle Dateien sind bearbeitet bzw. unverändert übernommen wie je Datei angegeben und werden unter **CC BY-SA 4.0** weitergegeben (https://creativecommons.org/licenses/by-sa/4.0/legalcode.de). Everkinetic-Vorlagen führen opentraining und wger als CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/legalcode), das Repository everkinetic/data als CC BY-SA 4.0; Bearbeitungen von 3.0-Material dürfen nach 3.0 Abschnitt 4(b) unter 4.0 stehen.',
		'',
		'Ohne Gewähr: Die Lizenzgeber schließen Gewährleistung und Haftung nach Abschnitt 5 der Lizenz aus.',
		'',
		'## Quellen',
		''
	];
	for (const s of Object.values(sources)) {
		if (s.local) lines.push(`- **${s.name}**: eigene Zeichnungen der App, Dateien unter \`/media/\`, Lizenz ${s.license} (${s.licenseUrl}). Stilvorlage: ${s.upstream.author}. ${s.upstream.changes}`);
		else lines.push(`- **${s.name}** (${s.author}), ${s.repo}, Stand Commit \`${s.commit}\`, Lizenz ${s.license} (${s.licenseUrl}${s.licenseUrl2 ? `, ${s.licenseUrl2}` : ''}). Lizenzangaben der Quelle: ${s.licenseFiles.join(', ')}`);
		lines.push(`  - Unsere Änderungen: ${s.changes}`);
	}
	lines.push('', '## Je Datei', '');
	for (const [dir, it] of Object.entries(items)) {
		lines.push(`### ${dir} – „${it.title}“ (${sources[it.src].name})`, '', `Verwendet für: ${users(dir).join(', ')}`, '');
		for (const f of it.frames) {
			let line = `- \`${f.file}\` (${f.label}): „${it.title}“, ${f.sourceFrame}, von ${f.creator}${f.creatorUrl ? ` (${f.creatorUrl})` : ''}, ${f.sourceUrl}, ${f.license} (${f.licenseUrl})`;
			if (f.aiGenerated) line += it.src === 'oea' ? '. KI-generiert laut Quelle' : '. KI-erzeugt';
			if (f.upstream?.refs) line += `. Stilvorlage: Everkinetic (${SEL.sources.ek.author}), ${f.upstream.refs.map((r) => `${r.title} (${r.url})`).join(', ')}`;
			if (f.upstream && f.upstream.url) line += `. Vorlage: ${f.upstream.title} von ${f.upstream.name === 'Everkinetic' ? `Everkinetic (${f.upstream.author})` : f.upstream.author}, ${f.upstream.url}, ${f.upstream.license}; frühere Änderungen: ${f.upstream.changes}`;
			line += `. Unsere Änderungen: ${OUR_CHANGES[it.src]}`;
			lines.push(line);
		}
		lines.push('');
	}
	return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
