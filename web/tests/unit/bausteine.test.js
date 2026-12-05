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
	// Touch-Ziele: Segment-Feld und Chip mindestens 44 px, Radio-Karte und Einstellungszeile mit Untertitel 52 px (Verschlanken N1)
	assert.match(app, /\.tl-seg > button \{[^}]*min-height: var\(--touch\)/);
	assert.match(app, /\.tl-chip \{[^}]*min-height: var\(--touch\)/);
	assert.match(app, /\.tl-choice \{[^}]*min-height: var\(--row-min-sub\)/);
	assert.match(app, /\.tl-setting \{[^}]*min-height: var\(--row-min-sub\)/);
	assert.match(tokens, /--touch: 44px;/);
});

test('Meldungen: Fehler als alert, Status und OK als status, Warnbox nur für Schulter-Hinweis und weggelassene Vorbereitung', () => {
	const msg = read('src/lib/Message.svelte');
	assert.match(msg, /kind === 'error' \? 'alert'/);
	assert.match(msg, /kind === 'status' \|\| kind === 'ok' \? 'status'/);
	const warn = files('src', '.svelte').filter((f) => /<Message[^>]*kind="warning"/.test(read(`src/${f}`)));
	assert.deepEqual(warn.sort(), ['lib/BudgetSheet.svelte', 'lib/ExerciseForm.svelte']); // Konzept 11.4
	// Warnungen in der Warnrolle, nicht in der Fehlerfarbe
	assert.doesNotMatch(read('src/lib/BudgetSheet.svelte'), /destructive/);
});

test('Knopf-Varianten: eine Definition je Variante, shadcn-Knöpfe tragen ihre Variante (Großschrift nur bei Aktionen)', () => {
	for (const v of ['primary', 'secondary', 'danger', 'danger-out']) assert.match(app, new RegExp(`\\.${v} \\{ background:`), v);
	assert.match(app, /\[data-slot='button'\]:not\(\[data-variant='ghost'\], \[data-variant='link'\], \[data-variant='secondary'\]\)/);
	assert.match(read('src/lib/components/ui/button/button.svelte'), /data-slot="button" data-variant=\{variant\}/);
	assert.ok(existsSync(new URL('../../src/lib/Wordmark.svelte', import.meta.url)));
});

// Nachprüfung nach dem Release von R2
test('shadcn-Karte: Rand wie .card statt des ring-Schattens, den --card-shadow sonst ersetzt', () => {
	const rule = /\[data-slot='card'\] \{([^}]*)\}/.exec(app)[1];
	assert.match(rule, /border: var\(--card-border-width\) solid var\(--line\)/);
	assert.match(rule, /box-shadow: var\(--card-shadow\)/);
	assert.match(tokens, /--card-border-width: 1px;/);
	// Die Hervorhebungskarte steht danach und setzt ihren eigenen Rand
	assert.ok(app.indexOf('.tl-hero {') > app.indexOf("[data-slot='card'] {"));
});

test('Schriftgrößen: Unterseiten-Titel ≥ 1,25 × Abschnittstitel, Tab-Beschriftung ≥ 10,3 px, keine automatische Silbentrennung im Segment', () => {
	const val = (k) => new RegExp(`${k}: ([^;]+);`).exec(tokens)[1];
	const sub = parseFloat(val('--page-title-sub-size'));
	assert.match(val('--page-title-sub-size'), /^[\d.]+px$/, 'feste Größe, gilt auch bei 360 px');
	assert.ok(sub >= 1.25 * parseFloat(val('--section-title-size')), `${sub}`);
	assert.match(app, /\.tl-page-head--sub \.tl-page-title \{ font-size: var\(--page-title-sub-size\); font-stretch: var\(--page-title-sub-stretch\); \}/);
	const tab = /font-size: clamp\(([\d.]+)px, [\d.]+cqi, 11px\)/.exec(read('src/lib/TabBar.svelte'));
	assert.ok(tab && parseFloat(tab[1]) >= 10.3);
	const seg = /\.tl-seg > button \{([^}]*)\}/.exec(app)[1];
	assert.doesNotMatch(seg, /hyphens: auto|overflow-wrap: anywhere/);
});

test('KindIcon folgt --radius (Studio eckig), Routineneditor hat genau einen Seitentitel', () => {
	assert.match(read('src/lib/KindIcon.svelte'), /border-radius: calc\(var\(--radius\) \* 0\.9\)/);
	const ed = read('src/routes/plan/routine/+page.svelte');
	assert.equal(ed.match(/<h1/g).length, 1);
	assert.match(ed, /<h1 class="sr-only">\{form\.name \|\| 'Routine'\}<\/h1>/);
	assert.match(ed, /\.ename \{[^}]*var\(--font-heading\)/);
});

// Verschlanken S1 (V1 b, V2 b, V3 b): Grundstufe eine Stufe kleiner und Titeltreppe nur über Tokens
const tok = (k) => { const m = new RegExp(`${k}: ([^;]+);`).exec(tokens); assert.ok(m, k); return m[1]; };

test('Grundstufe (N1): Abschnitte 24 px, Titel → Inhalt 8 px, Polster 12 px, Zeilen 48/52 px, Kennzahl 22 px, Kalendertag 34 px, Hauptaktion 48 px', () => {
	for (const [k, v] of [['--section-gap', '24px'], ['--section-head-gap', '8px'], ['--card-pad', '12px'], ['--row-min', '48px'], ['--row-min-sub', '52px'],
		['--num-md', '22px'], ['--day-size', '34px'], ['--btn-height', '48px'], ['--touch', '44px']]) assert.equal(tok(k), v, k);
	// Zeilen und Hauptaktion nie unter der Trefferfläche; der Kalendertag ist kein Bedienelement, er bleibt nur lesbar groß
	for (const k of ['--row-min', '--row-min-sub', '--btn-height']) assert.ok(parseFloat(tok(k)) >= parseFloat(tok('--touch')), k);
	assert.ok(parseFloat(tok('--day-size')) >= 34, '--day-size');
	assert.match(app, /\.tl-section \{ margin-top: var\(--section-gap\); \}/);
	assert.match(app, /\.tl-section-head \{[^}]*margin: 0 0 var\(--section-head-gap\)/);
	assert.match(app, /\.card \{[^}]*padding: var\(--card-pad\)/);
	// Seiten nutzen die Tokens statt fester Abstände und Größen
	const start = read('src/routes/+page.svelte');
	assert.match(start, /\.dm \{[^}]*width: var\(--day-size\); height: var\(--day-size\)/);
	assert.match(start, /\.kpi b \{ font: 700 var\(--num-md\)/);
	assert.doesNotMatch(start, /h-14/, 'Hauptaktion außerhalb der Einheit 48 px, auch „Starten“');
	for (const f of ['routes/koerper/+page.svelte', 'routes/auswertung/+page.svelte', 'lib/SessionSummary.svelte']) assert.match(read(`src/${f}`), /var\(--num-md\)/, f);
	for (const f of files('src', '.svelte')) {
		const src = read(`src/${f}`);
		// Abschnittsabstand nur über --section-gap (N1); Ausnahme die Einheit (N2, im Training groß) und die Unterabschnitte der Übungshilfe im Sheet
		if (!/routes\/einheit\/|ExerciseInfo/.test(f)) {
			assert.doesNotMatch(src, /(^|[\s,}>+~])section[.:\w-]*(\s[^{]*)?\{[^}]*margin(-top)?: *\d/, `${f}: section mit festem Abstand statt var(--section-gap)`);
			assert.doesNotMatch(src, /\.reprec \{[^}]*margin-top: *\d/, f);
		}
		if (!/routes\/einheit\/|BlockCard|PlateSheet/.test(f)) assert.doesNotMatch(src, /min-height: 6[04]px/, f);
	}
});

test('Unterüberschriften in Karten unter einem Abschnittstitel sind Stufe 3 (Einstellungen)', () => {
	// Abschnitts- und Kartentitel sind beide 18 px: Eine Kartenüberschrift direkt unter einem SectionTitle sähe aus wie ein
	// eigener Abschnitt. Darum dort die Gruppenbeschriftung (Inter 12 px versal), nicht .tl-card-title.
	const page = read('src/routes/einstellungen/+page.svelte');
	assert.doesNotMatch(page, /class="tl-card-title"/);
	for (const t of ['Hell oder dunkel', 'Pulsgurt', 'Verfügbare Scheiben', 'Scheiben-Übungen']) assert.match(page, new RegExp(`<h3[^>]*class="tl-group-label">${t}</h3>`), t);
});

test('Titeltreppe (N3–N5): Seitentitel 24 px, Abschnitt 18 px ohne Kachel, Linie und Balken, Gruppenbeschriftung 12 px', () => {
	assert.equal(tok('--page-title-size'), '24px');
	assert.equal(tok('--page-title-sub-size'), '24px');
	assert.equal(tok('--heading-stretch'), '112.5%');
	assert.equal(tok('--page-title-sub-stretch'), '100%');
	assert.equal(tok('--heading-leading'), '1.05');
	assert.equal(tok('--section-title-size'), '18px');
	assert.equal(tok('--card-title-size'), '18px');
	for (const k of ['--page-title-size', '--page-title-sub-size']) assert.ok(parseFloat(tok(k)) >= 1.25 * parseFloat(tok('--section-title-size')), k);
	// Icon frei in --icon, keine Kachel, keine Linie, kein Balken
	assert.equal(tok('--section-title-tile'), '20px');
	assert.equal(tok('--section-title-tile-bg'), 'transparent');
	assert.equal(tok('--section-title-tile-fg'), 'var(--icon)');
	assert.equal(tok('--section-title-line'), '0 solid transparent');
	assert.equal(tok('--section-title-bar-w'), '0px');
	assert.equal(tok('--section-title-pad'), '0px');
	assert.match(app, /\.tl-section-title \{[^}]*padding-bottom: var\(--section-title-pad\); border-bottom: var\(--section-title-line\)/);
	// Sheet-Titel und Heute-Karte bleiben eigene Größen
	assert.equal(tok('--sheet-title-size'), '23px');
	assert.match(read('src/lib/BottomSheet.svelte'), /font-size: var\(--sheet-title-size\)/);
	assert.match(read('src/routes/+page.svelte'), /:global\(\.tpl\) h3 \{[^}]*22px/);
	// Stufe 3: Gruppenbeschriftung
	const label = /\.tl-group-label \{([^}]*)\}/.exec(app)[1];
	assert.match(label, /font: 700 12px\/1\.2 var\(--font-sans\)/);
	assert.match(label, /text-transform: uppercase/);
	assert.match(label, /color: var\(--muted-foreground\)/);
});
