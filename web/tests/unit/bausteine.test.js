import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { startSource } from '../helpers/startSource.js';
import { einheitSource } from '../helpers/einheitSource.js';
import { settingsSource } from '../helpers/settingsSource.js';
import { editSource } from '../helpers/editSource.js';
import { pageSource } from '../helpers/pageSource.js';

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
	// ebenso die Spaltenzahl der Kennzahlenzeile (KpiRow, Verschlanken N13)
	assert.match(read('src/lib/KpiRow.svelte'), /style="--kpi-cols: \{[^}]+\}; --kpi-cols-wide: \{[^}]+\}"/);
	defined.add('kpi-cols');
	defined.add('kpi-cols-wide');
	assert.deepEqual([...used].filter((k) => !defined.has(k)), []);
});

test('Studio-Formen kommen aus Tokens: eckig, Hervorhebungskarte, Tab-Leiste mit Balken', () => {
	for (const [k, v] of [['--radius', '0px'], ['--card-radius', '4px'], ['--card-hero-radius', '20px'], ['--chip-radius', '0px'], ['--tab-bar-h', '3px'], ['--heading-case', 'uppercase']]) {
		assert.match(tokens, new RegExp(`${k}: ${v};`), k);
	}
	const tab = read('src/lib/TabBar.svelte');
	assert.match(tab, /height: var\(--tab-bar-h\)/);
	assert.match(tab, /container-type: inline-size/);
	assert.match(startSource(), /today-card[^"]*tl-hero/);
});

test('Seitenkopf: Seiten nutzen PageHeader und haben kein eigenes h1', () => {
	const pages = ['routes/verlauf/+page.svelte', 'routes/einheiten/bearbeiten/+page.svelte', 'routes/koerper/+page.svelte',
		'routes/einstellungen/+page.svelte', 'routes/einstellungen/training/+page.svelte', 'routes/plan/+page.svelte', 'routes/plan/uebungen/+page.svelte', 'routes/plan/aktualisieren/+page.svelte'];
	for (const p of pages) {
		const src = p === 'routes/einheiten/bearbeiten/+page.svelte' ? editSource() : p === 'routes/einstellungen/+page.svelte' ? settingsSource() : /^routes\/(verlauf|koerper|plan)\/\+page/.test(p) ? pageSource(p.split('/')[1]) : read(`src/${p}`);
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
	assert.match(seg, /nextIndex\(e\.key/);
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
	assert.deepEqual(warn.sort(), ['lib/BudgetSheet.svelte', 'lib/ExerciseForm.svelte', 'routes/einheit/+page.svelte', 'routes/einheit/ControlSheet.svelte', 'routes/einheit/MoreSheet.svelte']); // Konzept 11.4; Einheit: weggelassene Vorbereitung (UX-Prüfung E20, „Heute weglassen“ L-E11), offene Schulter-Vorbereitung beim Beenden (Skizze komplett-11)
	// Warnungen in der Warnrolle, nicht in der Fehlerfarbe
	assert.doesNotMatch(read('src/lib/BudgetSheet.svelte'), /destructive/);
});

test('Knopf-Varianten: eine Definition je Variante, shadcn-Knöpfe tragen ihre Variante', () => {
	for (const v of ['primary', 'secondary', 'danger', 'danger-out']) assert.match(app, new RegExp(`\\.${v} \\{ background:`), v);
	assert.match(read('src/lib/components/ui/button/button.svelte'), /data-slot="button" data-variant=\{variant\}/);
	assert.ok(existsSync(new URL('../../src/lib/Wordmark.svelte', import.meta.url)));
});

// Verschlanken S2 (V4 b, N6): Großschrift und 48 px nur an der Hauptaktion, Nebenaktionen in Satzschrift 44 px
test('Großschrift nur an der Hauptaktion (N6): .primary, .danger und shadcn default; Nebenaktionen in Satzschrift', () => {
	const rule = (sel) => new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(app)?.[1];
	const main = rule(".primary, .danger, [data-slot='button'][data-variant='default']");
	assert.ok(main, 'Regel der Hauptaktion fehlt');
	assert.match(main, /text-transform: var\(--btn-case\)/);
	assert.match(main, /font: var\(--btn-font\)/);
	const side = rule(".secondary, .danger-out, [data-slot='button']:is([data-variant='outline'], [data-variant='destructive'])");
	assert.ok(side, 'Regel der Nebenaktionen fehlt');
	assert.match(side, /font: var\(--btn-secondary-font\)/);
	assert.match(side, /text-transform: none/);
	// --btn-case steht genau einmal in app.css und in keiner Komponente
	assert.equal(app.match(/var\(--btn-case\)/g).length, 1);
	for (const f of files('src', '.svelte')) assert.doesNotMatch(read(`src/${f}`), /--btn-case/, f);
	// Korrektur B2: die Höhen nicht in :where() (Spezifität 0) – sonst gewinnt `button, .btn { min-height: 44px }` in
	// derselben Ebene und die Hauptaktion bleibt 44 px statt 48
	assert.match(app, /\n\t\.primary, \.danger \{ min-height: max\(var\(--touch\), var\(--btn-height\)\)/);
	assert.match(app, /\n\t\.secondary, \.danger-out \{ min-height: max\(var\(--touch\), var\(--btn-secondary-height\)\)/);
	assert.doesNotMatch(app, /:where\([^)]*\.(primary|danger|secondary)[^)]*\)[^{]*\{[^}]*min-height/);
	// … und keine Sonderhöhe 52 px für Speicher- und Aktionsleisten außerhalb der Einheit (Einheit und Abschluss bleiben groß, N2)
	const inSession = (f) => f.startsWith('routes/einheit/') || f === 'lib/SessionSummary.svelte';
	for (const f of files('src', '.svelte').filter((x) => !inSession(x))) assert.doesNotMatch(read(`src/${f}`), /min-height: 52px; font-size: 17px/, f);
	const val = (k) => new RegExp(`${k}: ([^;]+);`).exec(tokens)[1];
	assert.equal(val('--btn-height'), '48px');
	assert.equal(val('--btn-secondary-height'), '44px');
	assert.equal(val('--btn-secondary-font'), '600 15px/1.2 var(--font-sans)');
	assert.equal(val('--btn-secondary-border'), '1px');
	assert.equal(val('--btn-secondary-line'), 'var(--control-border)');
	assert.match(rule('.secondary'), /border: var\(--btn-secondary-border\) solid var\(--btn-secondary-line\)/);
	// Textknopf: leichte Aktion ohne Fläche, Ziel ≥ 44 px; in Tipps in --info-ink
	const text = rule('.tl-textbtn');
	assert.match(text, /min-height: var\(--touch\)/);
	assert.match(text, /background: transparent/);
	assert.match(text, /color: var\(--primary-ink\)/);
	assert.match(app, /\.tl-textbtn--info \{ color: var\(--info-ink\); \}/);
	assert.match(read('src/lib/TipCard.svelte'), /class="tc-ok tl-textbtn tl-textbtn--info".*>Verstanden<\/button>/);
	// Startseite: „Eintragen“ ist Nebenaktion, nur „Starten“ bzw. „fortsetzen“ ist gefüllt
	const start = startSource();
	assert.match(start, /<button class="secondary">Eintragen<\/button>/);
	assert.doesNotMatch(start, /class="primary">Eintragen/);
});

// Korrektur B12: leichte Aktionen als .tl-textbtn in --primary-ink; eigene Textknopf-Klassen in --info-ink nur in einem
// Hinweis-Kontext (z. B. „Nicht nötig“ in der Automatik-Zeile), nie als allgemeiner Seiten-Textknopf
test('Textknöpfe: keine eigene allgemeine Klasse in --info-ink außerhalb von Hinweisen und Tipps', () => {
	const styleOf = (src) => [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
	const rulesOf = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
	const bad = [];
	for (const f of files('src', '.svelte')) {
		if (/TipCard|TipLine|InfoButton|LockedNote|Message/.test(f)) continue;
		for (const r of rulesOf(styleOf(read(`src/${f}`)))) {
			if (r.sel.split(',').some((x) => /^\.[\w-]*textbtn[\w-]*$/.test(x.trim()) && !x.includes('tl-textbtn')) && /color: var\(--info-ink\)/.test(r.body)) bad.push(`${f}: ${r.sel}`);
		}
	}
	assert.deepEqual(bad, []);
	assert.match(read('src/routes/plan/aktualisieren/+page.svelte'), /<a class="tl-textbtn tb" href=\{NEW_PLAN_PATH\}>Ganz neuen Plan vorschlagen<\/a>/);
});

// Verschlanken S2 (V4 b, N7): gewählte Chips, Segmente, erledigte Kalendertage, erfasste Sätze und gewählte Werte in
// Rastern sind getönt (--*-soft, Rand in der Rollenfarbe, Schrift -ink), nie die gefüllte Fläche einer Aktion.
test('Gewählt ist nie eine Aktionsfläche (N7): getönte Zustände statt Füllung', () => {
	const own = files('src', '.svelte').filter((f) => !f.includes('components/ui'));
	const styleOf = (src) => [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
	const rulesOf = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
	const chosen = /\[aria-(pressed|checked|selected)='true'\]|\[data-kind=/;
	const filled = /background(-color)?: var\(--(primary|info|ink|destructive|success|foreground)\)/;
	const bad = [];
	for (const [name, css] of [['app.css', app], ...own.map((f) => [f, styleOf(read(`src/${f}`))])]) {
		for (const r of rulesOf(css)) if (chosen.test(r.sel) && filled.test(r.body)) bad.push(`${name}: ${r.sel}`);
	}
	assert.deepEqual(bad, []);
	const body = (css, sel) => rulesOf(css).find((r) => r.sel === sel)?.body || '';
	const tinted = (b, role = 'primary') => b.includes(`var(--${role}-soft)`) && b.includes(`var(--${role}-ink)`) && b.includes(`var(--${role})`);
	assert.ok(tinted(body(app, ".tl-chip[aria-pressed='true'], .tl-chip[aria-checked='true']")), 'Chip');
	assert.ok(tinted(body(app, ".tl-seg > button[aria-checked='true']")), 'Segment');
	assert.ok(tinted(body(app, "[aria-pressed='true']")), 'Grundform');
	// Wochenleiste auf Start und Plan (WeekStrip, 18. 12. 2026)
	const strip = styleOf(read('src/lib/WeekStrip.svelte'));
	assert.ok(tinted(body(strip, "[data-state='done'][data-tone='kraft'] .dm")), 'Kalender Kraft');
	assert.ok(tinted(body(strip, "[data-state='done'][data-tone='ausdauer'] .dm"), 'info'), 'Kalender Ausdauer');
	const unit = styleOf(einheitSource());
	for (const sel of [".set[aria-pressed='true']", ".box[aria-pressed='true']", ".acts button[aria-checked='true']"]) assert.ok(tinted(body(unit, sel)), sel);
	const rir = styleOf(read('src/lib/RirPicker.svelte'));
	assert.ok(tinted(body(rir, ".rgrid button[aria-checked='true']")), 'RIR');
	assert.ok(tinted(body(rir, ".rgrid .fail[aria-pressed='true']"), 'destructive'), 'Versagen');
	assert.ok(tinted(body(styleOf(read('src/lib/DaySheet.svelte')), ".opt[aria-checked='true']")), 'Routine im Tag-Sheet (B37)');
	assert.ok(tinted(body(styleOf(read('src/lib/DaySheet.svelte')), ".dchip[aria-checked='true']")), 'Tageschip im Tag-Sheet');
	// Häkchen bzw. Auswahlmarke: erledigte Tage und erfasste Sätze tragen ein Häkchen, Mehrfach-Chips ebenso
	assert.match(read('src/lib/WeekStrip.svelte'), /\{#if st\.state === 'done' \|\| st\.state === 'early'\}<Check /);
	assert.match(einheitSource(), /\{:else\}<Check class="setok"/);
	assert.match(read('src/lib/Chip.svelte'), /\{#if check && on\}<Check/);
	// Prüfung S2: ein erledigter Tag bleibt durchgezogen, auch wenn er geplant war (geplant = gestrichelt)
	// (WeekStrip: gestrichelt nur im Zustand „geplant“; ein erledigter Tag hat den Zustand „done“)
	assert.match(body(strip, "[data-state='planned'] .dm"), /border-style: dashed/);
	assert.ok(!rulesOf(strip).some((r) => /dashed/.test(r.body) && !r.sel.includes("[data-state='planned']")), 'gestrichelt nur bei geplant');
	// Leerwert eines Segments (Ziele „–“ = keine Angabe) gewählt neutral, ohne Tönung
	const neutral = body(app, ".tl-seg > button[aria-checked='true'][data-neutral]");
	assert.match(neutral, /background: var\(--card\)/);
	assert.ok(!/-soft|--primary/.test(neutral), neutral);
	assert.match(read('src/lib/Segment.svelte'), /data-neutral=\{o\.neutral \|\| undefined\}/);
	// Ziele seit E2 (Konzept Einfach 3.7): gewählt über Chips mit Häkchen, das Gewichten kennt keinen Leerwert mehr –
	// „keine Angabe“ ist ein abgewählter Chip, nie ein getöntes Feld.
	const training = read('src/routes/einstellungen/training/+page.svelte');
	assert.match(training, /GOAL_OPTIONS = GOAL_WEIGHTS\.filter\(\(w\) => w\.key > 0\)/);
	assert.match(training, /<Chip check pressed=\{form\.goals\[g\.key\] > 0\}/);
});

// Nachprüfung nach dem Release von R2
test('shadcn-Karte: Rand wie .card statt des ring-Schattens, den --card-shadow sonst ersetzt', () => {
	const rule = /\[data-slot='card'\] \{([^}]*)\}/.exec(app)[1];
	assert.match(rule, /border: var\(--card-border-width\) solid var\(--border\)/);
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
	const ed = pageSource('plan/routine');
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
	const start = startSource();
	assert.match(read('src/lib/WeekStrip.svelte'), /\.dm \{[^}]*width: var\(--day-size\); height: var\(--day-size\)/);
	// Woche auf Start seit E3 neu als Satzzeile statt Kacheln (V12 b, N16)
	assert.doesNotMatch(start, /class="kpis?"/);
	assert.match(start, /class="wline"/);
	assert.doesNotMatch(start, /h-14/, 'Hauptaktion außerhalb der Einheit 48 px, auch „Starten“');
	assert.match(read('src/lib/SessionSummary.svelte'), /var\(--num-md\)/);
	// Körper und Auswertung zeigen ihre Kennzahlen als Kennzahlenzeile (N13, --kpi-value-size; Auswertung seit E3 neu, V17 b)
	assert.match(pageSource('koerper'), /<KpiRow items=\{kpis\}/);
	assert.match(pageSource('verlauf'), /<KpiRow items=\{weekKpis\}/);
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

test('Kartentitel ohne Icon (Titeltreppe, Korrektur B2, B39)', () => {
	const bad = files('src', '.svelte').filter((f) => /tl-card-title[^"]*"[^>]*>\s*(\{[^}]*\})?\s*<[A-Z]/.test(read(`src/${f}`)));
	assert.deepEqual(bad, []);
});

test('Unterüberschriften in Karten unter einem Abschnittstitel sind Stufe 3 (Einstellungen)', () => {
	// Abschnitts- und Kartentitel sind beide 18 px: Eine Kartenüberschrift direkt unter einem SectionTitle sähe aus wie ein
	// eigener Abschnitt. Darum dort die Gruppenbeschriftung (Inter 12 px versal), nicht .tl-card-title.
	const page = settingsSource();
	assert.doesNotMatch(page, /class="tl-card-title"/);
	// Seit 28. 12. 2026 je Thema eine Seite: Gruppen darauf sind Stufe 2, Überschriften in der Karte Stufe 3, nichts tiefer
	for (const t of ['Hell oder dunkel', 'Pulsgurt', 'Apple Health', 'Verfügbare Scheiben', 'Übungen', 'Auf diesem Gerät', 'Was soll sich melden?']) assert.match(page, new RegExp(`<h2[^>]*class="tl-group-label[^"]*"[^>]*>${t.replace('?', '\\?')}</h2>`), t);
	assert.match(page, /title="Scheiben und Gewichte"/);
	assert.doesNotMatch(page, /<h4/);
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
	assert.match(startSource(), /:global\(\.tpl\) h3 \{[^}]*22px/);
	// Stufe 3: Gruppenbeschriftung
	const label = /\.tl-group-label \{([^}]*)\}/.exec(app)[1];
	assert.match(label, /font: 700 12px\/1\.2 var\(--font-sans\)/);
	assert.match(label, /text-transform: uppercase/);
	assert.match(label, /color: var\(--muted-foreground\)/);
});

// Verschlanken S3: Bausteine Akkordeon mit Teaser (N8/N9), Info-Knopf (N10), Tipp (N11), Feldhöhe (N12), Kennzahlenzeile (N13)
test('Akkordeon mit Teaser (N8/N9): Variante teaser, Teaser höchstens 2 Zeilen, Markierungen nie abgeschnitten, Anker und Feldfehler öffnen', () => {
	const d = read('src/lib/Disclosure.svelte');
	assert.match(d, /variant === 'teaser'/);
	assert.match(d, /class="dc-teaser"/);
	assert.match(d, /\.dc-teaser \{[^}]*-webkit-line-clamp: 2;[^}]*line-clamp: 2;/);
	// Markierungen (Meiden in --destructive-ink, Klären in --info-ink) stehen außerhalb des abgeschnittenen Teasers
	assert.match(d, /<span class="tl-flags">/);
	assert.ok(d.indexOf('class="tl-flags"') > d.indexOf('class="dc-teaser"'));
	assert.match(app, /\.tl-flag--avoid \{ color: var\(--destructive-ink\); \}/);
	assert.match(app, /\.tl-flag--ask \{ color: var\(--info-ink\); \}/);
	assert.match(d, /location\.hash === `#\$\{id\}`/);
	assert.match(d, /addEventListener\('hashchange'/);
	assert.match(d, /oninvalidcapture=\{\(\) => \(open = true\)\}/);
	assert.match(d, /\.dc-title \{[^}]*font: var\(--acc-title-font\)/);
	assert.match(tokens, /--acc-title-font: 600 16px\/1\.25 var\(--font-sans\);/);
	assert.match(tokens, /--acc-teaser-size: 13px;/);
	assert.match(tokens, /--acc-row-min: 60px;/);
	// keine neue Bewegung (A3 kommt mit dem Animationen-Paket): nur die bisherige Drehung des Chevrons
	assert.equal((d.match(/transition:/g) || []).length, 2);
	assert.doesNotMatch(d, /@keyframes|animation:/);
});

test('Info-Knopf (N10): Punkt 22 px, Trefferfläche 44 × 44, Name „Warum: …“, Blase oder WhySheet, kein sichtbares „Warum?“', () => {
	const b = read('src/lib/InfoButton.svelte');
	assert.match(tokens, /--info-dot: 22px;/);
	assert.match(tokens, /--info-dot-sm: 20px;/);
	assert.match(app, /\.tl-info \{[^}]*width: var\(--touch\); height: var\(--touch\); min-height: var\(--touch\);/);
	assert.match(app, /margin: calc\(\(var\(--info-dot\) - var\(--touch\)\) \/ 2\)/);
	assert.match(b, /aria-label=\{label\}/);
	assert.match(b, /aria-expanded=\{controls \? !!open : undefined\}/);
	// bind:open an einen noch leeren Zustand (whyOpen[key]) darf nicht an einer Vorgabe scheitern (props_invalid_value)
	assert.match(b, /open = \$bindable\(\)/);
	assert.match(b, /aria-haspopup=\{controls \? undefined : 'dialog'\}/);
	assert.match(b, /stroke-width="3"/);
	assert.match(b, /e\.key === 'Escape'/);
	// Kein sichtbares „Warum?“ mehr an den umgestellten Stellen; der zugängliche Name nennt den Titel
	for (const f of ['lib/CheckItems.svelte', 'lib/ChangeList.svelte', 'lib/TipCard.svelte', 'lib/TipLine.svelte', 'lib/PlanPreview.svelte', 'lib/ShoulderField.svelte',
		'lib/RestrictionSheet.svelte', 'routes/plan/aktualisieren/+page.svelte', 'routes/einstellungen/training/+page.svelte']) {
		const src = read(`src/${f}`);
		assert.match(src, /<InfoButton /, f);
		assert.doesNotMatch(src, />Warum\?</, f);
		assert.doesNotMatch(src, /summary="Warum/, f);
		for (const m of src.matchAll(/<InfoButton [^>]*label="([^"]+)"/g)) assert.match(m[1], /^Warum: /, `${f}: ${m[1]}`);
	}
	// Trainingsprofil und Einschränkung: Blase mit Quellnamen über CiteText (keine Sheets, Text über why(…))
	const coach = read('src/routes/einstellungen/training/+page.svelte');
	assert.match(coach, /<div class="tl-bubble why" id="why-\{key\}"><b>Wozu braucht die App das\?<\/b> <CiteText \{text\} \/><\/div>/);
	assert.equal((coach.match(/\{@render info\('/g) || []).length, 8);
	assert.equal((coach.match(/\{@render why\('/g) || []).length, 8);
	// L-T54: Einschränkungen mit eigenem Info-Knopf „Wer sieht das?“, Quelle [51] bleibt in der Blase
	assert.match(coach, /<InfoButton kind="info" title="Wer sieht das\?" controls="why-res"/);
	assert.match(coach, /Behandlungsteam \[51\]/);
	assert.match(read('src/lib/RestrictionSheet.svelte'), /class="tl-bubble rwhy"[^>]*><b>Wozu braucht die App das\?<\/b> <CiteText /);
});

test('Tipp (N11): keine Karte, Kante links, Überzeile „Tipp · <Kategorie>“, Kachel, Info-Knopf am Titel, „Verstanden“ als Textknopf', () => {
	const t = read('src/lib/TipCard.svelte');
	assert.match(t, /<article class="tipcard \{cls\}"/);
	assert.match(t, /<p class="tc-eyebrow"><Lightbulb aria-hidden="true" \/>Tipp\{#if catLabel\}\{' · '\}\{catLabel\}\{\/if\}<\/p>/);
	assert.match(t, /<InfoButton label="Warum: \{tip\.title\}"/);
	assert.match(t, /class="tc-ok tl-textbtn tl-textbtn--info"/);
	assert.match(t, /aria-label="Weitere Optionen zum Tipp"/);
	assert.match(t, /\.tc-ico \{[^}]*width: var\(--tip-icon\); height: var\(--tip-icon\)/);
	assert.match(tokens, /--tip-edge: 4px;/);
	assert.match(tokens, /--tip-icon: 32px;/);
	const l = read('src/lib/TipLine.svelte');
	assert.match(l, /<InfoButton label="Warum: \{tip\.title\}"/);
	assert.doesNotMatch(l, /border-top/);
});

test('Gleiche Feldhöhe (N12): Eingaben über --control-h, Datumsfelder ohne WebKit-Innenmaße, Körper mit Datums-Chip', () => {
	assert.match(tokens, /--control-h: 44px;/);
	assert.match(tokens, /--control-h-lg: 48px;/);
	assert.match(app, /input:not\(\[type='checkbox'\], \[type='radio'\], \[type='range'\], \[type='file'\], \[type='color'\]\), select \{ height: var\(--control-h\); line-height: 1\.2; \}/);
	assert.match(app, /input:is\(\[type='date'\], \[type='datetime-local'\], \[type='time'\]\) \{ -webkit-appearance: none; appearance: none;/);
	assert.match(app, /input::-webkit-date-and-time-value \{ margin: 0; text-align: left; \}/);
	assert.ok(parseFloat(tok('--control-h')) >= parseFloat(tok('--touch')));
	const k = pageSource('koerper');
	// Datum als Chip; das echte Feld heißt weiter „Tag“ und liegt unsichtbar darüber (16 px, kein iOS-Zoom)
	assert.match(k, /<input type="date" class="dateinput" bind:value=\{\(\) => fDate, \(v\) => \(bd\.fDate = v\)\} max=\{today\(\)\} aria-label="Tag"/);
	assert.match(k, /\.dateinput \{[^}]*opacity: 0;[^}]*font-size: 16px;/);
	// Feld und Hauptaktion einer Zeile gleich hoch (--control-h-lg), Einheit im Feld
	assert.match(k, /\.kgfield :global\(input\) \{ height: var\(--control-h-lg\)/);
	assert.match(k, /\.wrow \.primary \{[^}]*height: var\(--control-h-lg\); min-height: var\(--control-h-lg\)/);
	assert.match(k, /<UnitField id="f-kg" unit="kg"/);
	// K-016 (1. 1. 2027): Einheit überall im Feld über `UnitField`, nirgends mehr nachgebaut oder in Klammern in der Beschriftung
	for (const f of ['src/routes/willkommen/StepAbout.svelte', 'src/routes/willkommen/StepGoals.svelte', 'src/routes/einstellungen/koerper/+page.svelte', 'src/routes/koerper/GoalSheet.svelte', 'src/routes/koerper/EditSheet.svelte', 'src/routes/koerper/AddMeasureSheet.svelte', 'src/routes/koerper/EntryCard.svelte', 'src/lib/start/QuickSection.svelte', 'src/routes/einheiten/bearbeiten/CardioEdit.svelte']) {
		const s = read(f);
		assert.match(s, /<UnitField /, f);
		assert.doesNotMatch(s, /<label[^>]*>[^<]*\((cm|kg|\/min|%)\)|class="(ob-unit|kgunit|unit)"/, f);
	}
	assert.match(k, /<button class="primary"[^>]*>Eintragen<\/button>/);
	// „Körperfett, Umfänge und mehr“ als Textknopf mit aria-expanded (Ausnahme von der Disclosure-Regel, N12)
	assert.match(k, /class="tl-textbtn moretoggle" aria-expanded=\{moreOpen\} aria-controls="more-fields"/);
});

test('Kennzahlenzeile (N13): ohne Icons, nie „–“, Wert 20 px in der Überschriftenschrift, Rest in „Weitere Werte“', () => {
	const r = read('src/lib/KpiRow.svelte').replace(/<!--[\s\S]*?-->/, '');
	assert.doesNotMatch(r, /@lucide|<svg|–/);
	assert.match(r, /\.slice\(0, 4\)/);
	assert.match(app, /\.tl-kpi-value \{[^}]*font-family: var\(--font-heading\);[^}]*font-size: var\(--kpi-value-size\)/);
	assert.match(app, /\.tl-kpi-label \{ font: var\(--kpi-label-font\);/);
	assert.match(tokens, /--kpi-value-size: 20px;/);
	assert.match(tokens, /--kpi-label-font: 600 12px\/1\.2 var\(--font-sans\);/);
	const k = pageSource('koerper');
	const body = k.slice(k.indexOf('<main>'), k.indexOf('</main>'));
	assert.match(body, /<KpiRow items=\{kpis\} \/>/);
	assert.match(body, /<Disclosure variant="teaser" class="xvals" id="weitere-werte" icon=\{Gauge\} title="Weitere Werte"/);
	// keine Kachel mit „–“ mehr; leere Werte nur als Handlung
	assert.doesNotMatch(body, /'–'|>–</);
	for (const a of ['Größe eintragen', 'Taille messen', 'Körperfett eintragen']) assert.match(body, new RegExp(`class="tl-textbtn xact"[^\\n]*>${a}</button>`), a);
	assert.match(k, /action: 'Ziel festlegen'/);
	// Ziel ohne Gewicht (L-V09): die Ziel-Karte bleibt mit „Ändern“ Einstieg ins Sheet; „kg“ in Unterzeilen nie allein in einer Zeile
	assert.match(body, /onclick=\{openGoal\} aria-label="Ändern: Größe und Ziel"/);
	assert.match(k, /Erst Gewicht eintragen/);
	assert.doesNotMatch(k.slice(k.indexOf('const kpis'), k.indexOf('].filter(Boolean)', k.indexOf('const kpis'))), / kg`/);
	assert.match(app, /\.tl-kpi-cell \{[^}]*justify-content: start;[^}]*height: 100%/);
	// Einordnungen (BMI, Taille/Größe) nur im Akkordeon mit Info-Knopf
	assert.match(body, /<InfoButton small label="Warum: BMI"/);
	assert.match(body, /<InfoButton small label="Warum: Taille\/Größe"/);
});

test('KindIcon: Flächen und Farben nur über --kind-*-Tokens, Klar ohne Kachel auch für Aktivitäten außerhalb (B30)', async () => {
	const src = read('src/lib/KindIcon.svelte');
	const css = src.slice(src.indexOf('<style>'));
	for (const [, prop, val] of css.matchAll(/(background|color):\s*([^;]+);/g)) assert.match(val, /^var\(--kind-[a-z-]+\)$/, `${prop}: ${val}`);
	const { FORM } = await import('../../scripts/tokens/themes.mjs');
	assert.equal(FORM.klar['--kind-outside-bg'], 'transparent');
	for (const t of ['studio', 'puls']) assert.equal(FORM[t]['--kind-outside-bg'], 'var(--muted)', t);
});

test('Schleier unter der Statusleiste (iPadOS/iOS 26, Web-App vom Home-Bildschirm): feste Kopfleisten rücken um --veil-pad tiefer', () => {
	assert.match(app, /:root \{ --veil-pad: 0px; \}/);
	assert.match(app, /@media \(display-mode: standalone\) \{ @supports \(-webkit-touch-callout: none\) \{ :root \{ --veil-pad: 16px; \} \} \}/);
	for (const [p, re] of [
		['src/routes/einheit/SessionHeader.svelte', /\.bar \{[^}]*padding: calc\(8px \+ var\(--veil-pad\) \+ env\(safe-area-inset-top\)\)/],
		['src/routes/einheit/SessionHeader.svelte', /\.bar\.compact \{ padding-top: calc\(4px \+ var\(--veil-pad\)/],
		['src/routes/plan/routine/EditorHead.svelte', /\.ehead \{[^}]*padding: calc\(8px \+ var\(--veil-pad\)/],
		['src/routes/verlauf/+page.svelte', /top: calc\(env\(safe-area-inset-top\) \+ var\(--veil-pad\) \+ var\(--mini-bar-h\)\)/],
		['src/app.css', /\.tl-mini-bar \{[^}]*height: calc\(env\(safe-area-inset-top\) \+ var\(--veil-pad\)/],
	]) assert.match(read(p), re, p);
});

// Info-Blase (19. 12. 2026): steht sie als span in einem Absatz (Plan, Soll), zeigte sie den Hintergrund nur hinter den Zeilen
test('Info-Blase ist immer ein Block', () => {
	assert.match(read('src/app.css'), /\.tl-bubble \{ display: block;/);
});
