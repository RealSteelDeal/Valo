import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// Redesign R2: Schrift, Form-Tokens und Grundbausteine (PageHeader, SectionTitle, Segment, Chip, ChoiceCard, SettingRow, Message)
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const files = (dir, ext) => readdirSync(new URL(`../../${dir}`, import.meta.url), { recursive: true, withFileTypes: true })
	.filter((d) => d.isFile() && d.name.endsWith(ext)).map((d) => `${d.parentPath ?? d.path}/${d.name}`.split('/src/')[1]);
const app = read('src/app.css');
const tokens = read('src/tokens.css');

test('Schriften: Inter und Archivo selbst gehostet mit Lizenz, Barlow nur noch als Pfad in der Wortmarke', () => {
	const fonts = readdirSync(new URL('../../static/fonts', import.meta.url));
	for (const f of ['archivo-800-latin.woff2', 'archivo-800-latin-ext.woff2', 'OFL-archivo.txt', 'inter-latin.woff2', 'inter-latin-ext.woff2']) assert.ok(fonts.includes(f), f);
	assert.deepEqual(fonts.filter((f) => /barlow/i.test(f)), []);
	assert.match(read('static/fonts/OFL-archivo.txt'), /SIL OPEN FONT LICENSE/i);
	assert.match(app, /font-family: 'Archivo'; font-style: normal; font-weight: 800; font-stretch: 75% 125%/);
	assert.match(tokens, /--font-heading: 'Archivo'/);
	// keine externen Schrift-Anfragen
	for (const f of [...files('src', '.svelte'), ...files('src', '.css'), 'app.html']) {
		assert.doesNotMatch(read(`src/${f}`), /fonts\.(googleapis|gstatic)\.com/, f);
	}
	assert.doesNotMatch(app + tokens, /Barlow/);
});

test('Jede in den Grundbausteinen genutzte Variable ist als Token definiert', () => {
	const layer = /@layer components \{([\s\S]*?)\n\}/.exec(app)[1];
	const used = new Set([...layer.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]));
	const defined = new Set([...tokens.matchAll(/--([\w-]+):/g)].map((m) => m[1]));
	// Spaltenzahl setzt das Segment selbst (style:--seg-cols), mit Rückfall 2
	assert.match(read('src/lib/Segment.svelte'), /style:--seg-cols=/);
	defined.add('seg-cols');
	assert.deepEqual([...used].filter((k) => !defined.has(k)), []);
});

test('Studio-Formen kommen aus Tokens: eckig, Hervorhebungskarte, Tab-Leiste mit Balken', () => {
	for (const [k, v] of [['--radius', '0px'], ['--card-radius', '4px'], ['--card-hero-radius', '20px'], ['--chip-radius', '0px'], ['--tab-bar-h', '3px'], ['--heading-case', 'uppercase']]) {
		assert.match(tokens, new RegExp(`${k}: ${v};`), k);
	}
	const tab = read('src/lib/TabBar.svelte');
	assert.match(tab, /height: var\(--tab-bar-h\)/);
	assert.match(tab, /container-type: inline-size/);
	assert.match(read('src/routes/+page.svelte'), /today-card[^"]*tl-hero/);
});

test('Seitenkopf: Seiten nutzen PageHeader und haben kein eigenes h1', () => {
	const pages = ['routes/einheiten/+page.svelte', 'routes/einheiten/bearbeiten/+page.svelte', 'routes/koerper/+page.svelte', 'routes/auswertung/+page.svelte',
		'routes/einstellungen/+page.svelte', 'routes/einstellungen/training/+page.svelte', 'routes/plan/+page.svelte', 'routes/plan/uebungen/+page.svelte', 'routes/plan/aktualisieren/+page.svelte'];
	for (const p of pages) {
		const src = read(`src/${p}`);
		assert.match(src, /<PageHeader /, p);
		assert.doesNotMatch(src, /<h1/, p);
	}
	const head = read('src/lib/PageHeader.svelte');
	assert.equal(head.match(/<h1/g).length, 1);
	assert.match(head, /aria-label=\{backLabel\}/);
});

test('Abschnittstitel: immer mit Icon (aria-hidden) und echtem Überschriften-Element, keine .sec-Kopien mehr', () => {
	const st = read('src/lib/SectionTitle.svelte');
	assert.match(st, /class="tl-section-tile" aria-hidden="true"><Icon aria-hidden="true" \/>/);
	assert.match(st, /this=\{'h' \+ level\}/);
	for (const f of files('src', '.svelte')) {
		const src = read(`src/${f}`);
		assert.doesNotMatch(src, /<h2 class="sec"/, f);
		for (const m of src.matchAll(/<SectionTitle\b[^>]*>/g)) assert.match(m[0], /icon=\{/, `${f}: ${m[0]}`);
	}
});

test('Segment, Chip, ChoiceCard und SettingRow behalten die Semantik, auf die sich Bedienung und Tests stützen', () => {
	const seg = read('src/lib/Segment.svelte');
	assert.match(seg, /role="radiogroup"/);
	assert.match(seg, /role="radio" data-key=\{keyOf\(o\)\} aria-checked=/);
	assert.match(seg, /ArrowRight/);
	const chip = read('src/lib/Chip.svelte');
	assert.match(chip, /aria-pressed=/);
	assert.match(chip, /role=\{checked !== undefined \? 'radio' : undefined\}/);
	assert.match(read('src/lib/ChoiceCard.svelte'), /role="radio" aria-checked=\{checked\}/);
	assert.match(read('src/lib/SettingRow.svelte'), /<label class="tl-setting[^"]*">[\s\S]*type="checkbox" role="switch" class="switch"/);
	// Touch-Ziele: Segment-Feld und Chip mindestens 44 px, Radio-Karte und Einstellungszeile 60 px
	assert.match(app, /\.tl-seg > button \{[^}]*min-height: var\(--touch\)/);
	assert.match(app, /\.tl-chip \{[^}]*min-height: var\(--touch\)/);
	assert.match(app, /\.tl-choice \{[^}]*min-height: 60px/);
	assert.match(app, /\.tl-setting \{[^}]*min-height: 60px/);
	assert.match(tokens, /--touch: 44px;/);
});

test('Meldungen: Fehler als alert, Status und OK als status, Warnfläche nur im Übungsformular', () => {
	const msg = read('src/lib/Message.svelte');
	assert.match(msg, /kind === 'error' \? 'alert'/);
	assert.match(msg, /kind === 'status' \|\| kind === 'ok' \? 'status'/);
	const warn = files('src', '.svelte').filter((f) => /<Message[^>]*kind="warning"/.test(read(`src/${f}`)));
	assert.deepEqual(warn, ['lib/ExerciseForm.svelte']);
});

test('Knopf-Varianten: eine Definition je Variante, shadcn-Knöpfe tragen ihre Variante (Großschrift nur bei Aktionen)', () => {
	for (const v of ['primary', 'secondary', 'danger', 'danger-out']) assert.match(app, new RegExp(`\\.${v} \\{ background:`), v);
	assert.match(app, /\[data-slot='button'\]:not\(\[data-variant='ghost'\], \[data-variant='link'\], \[data-variant='secondary'\]\)/);
	assert.match(read('src/lib/components/ui/button/button.svelte'), /data-slot="button" data-variant=\{variant\}/);
	assert.ok(existsSync(new URL('../../src/lib/Wordmark.svelte', import.meta.url)));
});
