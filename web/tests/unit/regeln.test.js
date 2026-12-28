import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'svelte/compiler';

// U7 „Regeln als Tests“ (Prüfung 14. 12. 2026): Regeln aus CLAUDE.md und docs/pruefkatalog.md, die sich statisch
// prüfen lassen. Gelesen werden die sichtbaren Texte aller Komponenten und Module unter src/ über den Svelte-Parser:
// Text im Markup, Werte sichtbarer Attribute und Zeichenketten im Skript. Kommentare (auch in <script>), <style>,
// Attribut- und Klassennamen, Import-Pfade, Objekt-Schlüssel und Vergleiche mit Kennungen (`x === 'kraft'`) zählen
// nicht. Ausnahmen stehen in Listen je Regel, mit Grund und nach Inhalt (Datei + Textstück), nie nach Zeile.

const SRC = new URL('../../src', import.meta.url).pathname;
const FILES = readdirSync(SRC, { recursive: true })
	.filter((f) => /\.(svelte|js)$/.test(f) && !f.endsWith('.data.js'))
	.map((f) => f.split('\\').join('/'))
	.sort();

/** Platzhalter für einen Ausdruck im Text („{n} kg“, `${n} kg`). */
const X = '⟨x⟩';
/** Attribute, deren Wert nicht als Text erscheint. */
const HIDDEN_ATTR = /^(class|id|href|src|srcset|style|for|name|type|role|inputmode|autocomplete|enterkeyhint|rel|target|method|action|accept|capture|viewBox|d|fill|stroke(-.*)?|transform|xmlns(:.*)?|points|cx|cy|rx|ry|r|x\d?|y\d?|width|height|tabindex|key|icon|variant|kind|size|pattern|step|min|max|value|data-.*|aria-(controls|describedby|labelledby|hidden|current|live|haspopup|expanded|checked|pressed|selected|orientation|valuenow|valuemin|valuemax|level|modal|atomic))$/;
/** Methoden, deren Zeichenketten-Argumente Kennungen, Selektoren oder Pfade sind. */
const ID_CALLS = new Set(['getItem', 'setItem', 'removeItem', 'querySelector', 'querySelectorAll', 'closest', 'matches', 'getAttribute',
	'setAttribute', 'removeAttribute', 'hasAttribute', 'toggleAttribute', 'addEventListener', 'removeEventListener', 'collection', 'send',
	'fetch', 'startsWith', 'endsWith', 'createElement', 'createElementNS', 'getElementById', 'getPropertyValue', 'setProperty']);
const COMPARE = new Set(['===', '!==', '==', '!=', 'in', 'instanceof']);
const ws = (s) => s.replace(/[ \t\r\n]+/g, ' ').trim(); // nur normaler Leerraum, \u00a0 bleibt stehen

function literal(e) {
	if (e?.type === 'Literal' && typeof e.value === 'string') return e.value;
	if (e?.type === 'TemplateLiteral' && !e.expressions.length) return e.quasis[0].value.cooked;
	return null;
}

/** Alle sichtbaren Texte einer Datei: { line, text, where } (where: 'markup', 'attr:<name>' oder 'js'). */
function texts(file) {
	let src = readFileSync(join(SRC, file), 'utf8');
	if (file.endsWith('.js')) src = `<script module>${src.replaceAll('</script', '<\\/script')}</script>`;
	const ast = parse(src, { modern: true });
	const lineOf = (i) => src.slice(0, i).split('\n').length;
	const out = [];
	const push = (text, start, where) => {
		const t = ws(text);
		if (/[A-Za-zÄÖÜäöüß→]/.test(t)) out.push({ line: lineOf(start), text: t, where });
	};
	const run = (nodes, where) => {
		let cur = '', start = 0;
		const flush = () => { if (cur) push(cur, start, where); cur = ''; };
		for (const n of nodes) {
			if (n.type === 'Text' || n.type === 'ExpressionTag') {
				if (!cur) start = n.start;
				cur += n.type === 'Text' ? n.data : (literal(n.expression) ?? X);
			} else flush();
		}
		flush();
	};
	const walk = (node, parent, ctx) => {
		if (!node || typeof node !== 'object') return;
		if (Array.isArray(node)) return node.forEach((n) => walk(n, parent, ctx));
		switch (node.type) {
			case 'Comment': case 'StyleSheet': case 'ClassDirective': case 'StyleDirective': case 'TransitionDirective': case 'AnimateDirective':
				return;
			case 'Fragment':
				run(node.nodes, 'markup');
				break;
			case 'Attribute':
				if (HIDDEN_ATTR.test(node.name)) return;
				if (Array.isArray(node.value)) run(node.value, `attr:${node.name}`);
				break;
			case 'ImportDeclaration': case 'ExportAllDeclaration':
				return;
			case 'ExportNamedDeclaration':
				return walk(node.declaration, node, ctx);
			case 'ImportExpression':
				return;
			case 'VariableDeclarator':
				// historische Fassungen der Datenschutzerklärung bleiben unverändert (privacy.js, Fassung < 15)
				if (node.id?.name === 'POLICY_CHANGES') ctx = { ...ctx, policy: true };
				break;
			case 'Property':
				if (ctx.policy && node.key?.type === 'Literal' && Number(node.key.value) < 15) return;
				if (!node.computed) return walk(node.value, node, ctx);
				break;
			case 'MemberExpression':
				walk(node.object, node, ctx);
				if (node.computed && !literal(node.property)) walk(node.property, node, ctx);
				return;
			case 'BinaryExpression':
				if (COMPARE.has(node.operator)) {
					for (const side of [node.left, node.right]) if (literal(side) === null) walk(side, node, ctx);
					return;
				}
				break;
			case 'SwitchCase':
				return walk(node.consequent, node, ctx);
			case 'CallExpression': {
				const name = node.callee?.property?.name ?? node.callee?.name;
				if (ID_CALLS.has(name)) {
					walk(node.callee, node, ctx);
					for (const a of node.arguments) if (literal(a) === null) walk(a, node, ctx);
					return;
				}
				break;
			}
			case 'Literal':
				if (typeof node.value === 'string') push(node.value, node.start, 'js');
				return;
			case 'TemplateLiteral':
				if (parent?.type !== 'TaggedTemplateExpression') push(node.quasis.map((q) => q.value.cooked).join(X), node.start, 'js');
				break;
		}
		for (const [k, v] of Object.entries(node)) {
			if (k === 'metadata' || k === 'css' || k === 'leadingComments' || k === 'trailingComments' || k === 'parent') continue;
			if (node.type === 'Fragment' && k === 'nodes') { for (const c of v) if (c.type !== 'Text' && c.type !== 'ExpressionTag') walk(c, node, ctx); else if (c.type === 'ExpressionTag' && literal(c.expression) === null) walk(c.expression, c, ctx); continue; }
			if (node.type === 'Attribute' && k === 'value' && Array.isArray(v)) { for (const c of v) if (c.type === 'ExpressionTag' && literal(c.expression) === null) walk(c.expression, c, ctx); continue; }
			if (v && typeof v === 'object') walk(v, node, ctx);
		}
	};
	walk(ast, null, {});
	return out;
}

const ALL = FILES.flatMap((file) => texts(file).map((t) => ({ file, ...t })));

/**
 * Funde einer Regel gegen ihre Ausnahmen: Ausnahme = [Datei, Textstück (String oder RegExp), Grund]. Ein Fund ist
 * erlaubt, wenn Datei gleich ist und das Textstück im Text vorkommt.
 */
function check(rule, allow = []) {
	const found = [];
	for (const t of ALL) {
		const hit = rule(t);
		if (!hit) continue;
		const ok = allow.some(([file, piece]) => file === t.file && (piece instanceof RegExp ? piece.test(t.text) : t.text.includes(piece)));
		if (!ok) found.push(`${t.file}:${t.line} [${t.where}] ${typeof hit === 'string' ? hit + ' · ' : ''}${t.text.slice(0, 140)}`);
	}
	return found;
}


const SOURCES = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(SRC, f), 'utf8')]));

test('Extraktion: Markup-Text, sichtbare Attribute und Skript-Texte, ohne Kommentare, Stile, Klassen und Kennungen', () => {
	const of = (file) => ALL.filter((t) => t.file === file).map((t) => t.text);
	const field = of('lib/ShoulderField.svelte');
	assert.ok(field.some((t) => t.includes('Schulter (0 = keine, 10 = stark)')), 'Markup-Text');
	assert.ok(field.includes('Warum: Schulter'), 'Attribut label');
	assert.ok(!field.some((t) => /sh-lbl|tl-bubble/.test(t)), 'keine Klassennamen');
	assert.ok(!of('lib/budget.js').some((t) => t.includes('Kopie, Sätze/Sekunden')), 'keine JSDoc-Kommentare');
	assert.ok(of('lib/budget.js').some((t) => t.startsWith('Kürzer: ⟨x⟩')), 'Vorlagen-Text mit Platzhalter');
	assert.ok(!of('lib/privacy.js').some((t) => t.includes('Einstellungen → Konto → Anmeldung')), 'Fassung 13 ist Geschichte');
	assert.ok(ALL.length > 5000, `zu wenige Texte gefunden (${ALL.length})`);
});

// ---------- 1. Schriftgrößen (CLAUDE.md „Schriftgrößen“, Prüfkatalog D2, Funde S36, E40, V29) ----------

/** Alle Schriftangaben in px: `font-size: …px`, Kurzform `font: … Npx …` und Tailwind `text-[Npx]`. */
function pxFonts(file) {
	const src = SOURCES[file].replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
	const out = [];
	for (const m of src.matchAll(/\bfont(-size)?:\s*([^;}"'`]+)/g)) {
		const px = [...m[2].matchAll(/(\d+(?:\.\d+)?)px/g)].map((p) => Number(p[1]));
		if (px.length) out.push({ decl: m[0].trim(), px });
	}
	for (const m of src.matchAll(/\btext-\[(\d+(?:\.\d+)?)px\]/g)) out.push({ decl: m[0], px: [Number(m[1])] });
	return out;
}

const FONT_ALLOW = [
	// feste 16 px an Eingaben (kein iOS-Zoom), so in CLAUDE.md festgelegt
	['lib/ReportSheet.svelte', 'font-size: 16px', 'Eingabe 16 px (iOS-Zoom)'],
	['routes/willkommen/+page.svelte', 'font-size: 16px', 'Eingabe 16 px (iOS-Zoom)'],
	['routes/koerper/+page.svelte', 'font-size: 16px', 'unsichtbare Datumseingabe 16 px (iOS-Zoom)'],
	['lib/HrImportSettings.svelte', 'font: 500 16px ui-monospace', 'Eingabe 16 px (iOS-Zoom), Schlüssel in Festbreite'],
	// Beschriftung der Tab-Leiste: einzige Ausnahme unter 12 px (--tab-label-font, wie iOS; bausteine.test.js prüft den Wert)
	['lib/TabBar.svelte', 'font-size: clamp(10.3px, 2.92cqi, 11px)', 'Tab-Beschriftung (Ausnahme laut CLAUDE.md)'],
	// kein CSS: Schrift im Canvas des Teilen-Bilds (1080 px breit) bzw. im Startbild-Overlay mit Untergrenze 12 px
	['lib/shareCard.js', 'font: `800 132px', 'Canvas-Bild, Pixel des Bilds'],
	['lib/intro.js', 'font:600 max(12px,3vmin)', 'Intro-Animation vor dem App-Start, mindestens 12 px'],
	// große Anzeigen aus einem Token abgeleitet
	['routes/einheit/ControlSheet.svelte', 'calc(var(--num-xl) - 4px)', 'große Zahl aus --num-xl abgeleitet'],
	['lib/ShoulderField.svelte', 'var(--sv-size, 28px)', 'große Zahl, Rückfallwert einer Variablen'],
	// TODO U5/U6 parallel: große Anzeigen (Titel, Uhr, Zahlen, Zeichen) mit festen px statt eigenem Token (E40: große
	// Zahlen bleiben Ausnahme, brauchen aber ein Token); nicht 1 : 1 auf die Skala abbildbar
	['lib/SessionSummary.svelte', 'font-size: 36px', 'TODO U5/U6 parallel: Haken-Zeichen, großes Token fehlt'],
	['lib/SessionSummary.svelte', 'font-size: 22px', 'TODO U5/U6 parallel: Titel „Bestwerte“, Titeltoken fehlt'],
	['lib/TabBar.svelte', 'font-size: 24px', 'TODO U5/U6 parallel: Wortmarke Desktop'],
	['lib/CodeSheet.svelte', 'font-size: 34px', 'TODO U5/U6 parallel: Code groß'],
	['lib/YearSheet.svelte', 'font-size: 72px', 'TODO U5/U6 parallel: Jahreszahl groß'],
	['lib/YearSheet.svelte', 'font: 700 22px/1.2', 'TODO U5/U6 parallel: Titel, Titeltoken fehlt'],
	['lib/PlateSheet.svelte', 'font: 700 26px/1.1', 'TODO U5/U6 parallel: große Zahl'],
	['lib/start/LoginView.svelte', 'font-size: 56px', 'TODO U5/U6 parallel: Wortmarke'],
	['routes/+page.svelte', 'font: var(--card-title-weight) 22px/1.05', 'TODO U5/U6 parallel: Vorlagentitel, Titeltoken fehlt'],
	['lib/start/TodayCards.svelte', 'font: var(--card-title-weight) 22px/1.05', 'TODO U5/U6 parallel: Vorlagentitel, Titeltoken fehlt'],
	['routes/einheit/+page.svelte', 'font-size: 22px', 'TODO U5/U6 parallel: Uhr kompakt'],
	['routes/einheit/+page.svelte', 'font-size: 26px', 'TODO U5/U6 parallel: Zeichen „‹“ der Schrittnavigation'],
	['routes/einheit/StepperCol.svelte', 'font-size: 24px', 'TODO U5/U6 parallel: Stepper-Zeichen'],
	['routes/einheit/+page.svelte', 'font-size: 19px', 'TODO U5/U6 parallel: Eingabe groß in der Einheit (über 16 px, kein Skalenwert)'],
	['routes/einheit/+page.svelte', 'font: var(--num-weight) 28px/1', 'TODO U5/U6 parallel: Uhr'],
	['routes/einheit/+page.svelte', 'font: 700 26px/1.1', 'TODO U5/U6 parallel: Schritt-Titel (ruhige Einheit 18. 12. 2026: 26 px)'],
	['routes/einheit/StepperCol.svelte', 'clamp(20px, 6.4vw, 26px)', 'TODO U5/U6 parallel: Regler-Eingabe groß (ruhige Einheit, über 16 px)'],
	['routes/einheit/+page.svelte', 'font: 700 22px var(--font-display)', 'TODO U5/U6 parallel: Buchstabe/Zahl groß'],
	['routes/einheit/TimerCard.svelte', 'font: 700 22px var(--font-display)', 'TODO U5/U6 parallel: Buchstabe/Zahl groß'],
	['routes/einheit/+page.svelte', 'font: var(--page-title-weight, 700) 22px/1.15', 'TODO U5/U6 parallel: Abschluss-Titel'],
	['routes/verlauf/+page.svelte', 'font-size: clamp(12px, 3.4vw, 14px)', 'TODO U5/U6 parallel: fließend zwischen --fs-xs und --fs-md'],
	// TODO U5/U6 parallel: Zähler wartender Einheiten an der Tab-Leiste mit 11 px, unter der Untergrenze (Fund V29/S36)
	['lib/TabBar.svelte', 'font: 700 11px/1', 'TODO U5/U6 parallel: unter 12 px, Zähler an der Tab-Leiste']
];

test('Schriftgrößen: keine px in font-size, font-Kurzform oder text-[Npx], nie unter 12 px (Ausnahme Tab-Beschriftung)', () => {
	const found = [];
	for (const file of FILES) {
		for (const { decl, px } of pxFonts(file)) {
			const allowed = FONT_ALLOW.find(([f, piece]) => f === file && decl.includes(piece));
			if (allowed) continue;
			found.push(`${file}: ${decl}${Math.min(...px) < 12 ? ' (unter 12 px)' : ''}`);
		}
	}
	assert.deepEqual(found, [], 'Schrift über die Skala --fs-xs … --fs-3xl bzw. ein eigenes Token');
});

test('Schriftgrößen-Prüfung erkennt auch Kurzform und Tailwind', () => {
	SOURCES['__probe'] = '<style>.a { font: 600 14px/1.2 var(--font-sans); } .b { font-size: var(--fs-md); }</style><p class="text-[11px]">x</p>';
	assert.deepEqual(pxFonts('__probe').map((x) => x.px[0]), [14, 11]);
	delete SOURCES['__probe'];
});

// ---------- 2. Keine Pfeilketten (CLAUDE.md Wortliste, Prüfkatalog B5) ----------

/**
 * Pfeil zwischen Wörtern („Einstellungen → Konto“) ist eine Pfeilkette. Erlaubt ist er als Änderung vorher → nachher
 * zwischen Zahlen bzw. Werten („10 → 5 min“, „Beinpresse → Kniebeuge“ als `${a} → ${b}`) und allein als Zeichen.
 */
const arrowChain = (text) => {
	const rest = text.replace(/(\d|⟨x⟩)[\s ]*→[\s ]*(?=\d|⟨x⟩)/g, '$1 ');
	return /[\p{L}“"?)][\s ]*→|→[\s ]*[\p{L}„"(]/u.test(rest) && 'Pfeilkette';
};
const ARROW_ALLOW = [
	// Wege in fremden Apps und in den iOS-Einstellungen: dorthin gibt es keinen Link, der Pfad ist die Anleitung
	['lib/HrShortcutGuide.svelte', /→/, 'Anleitung für die Kurzbefehle-App (fremde App, kein Link möglich)'],
	['lib/health.js', 'in der Health-App unter Teilen → Apps', 'Weg in der Health-App (kein Link möglich)'],
	['routes/einstellungen/puls/+page.svelte', 'in der Health-App unter Teilen → Apps', 'Weg in der Health-App (kein Link möglich)'],
	['routes/einstellungen/mitteilungen/+page.svelte', 'Erlauben unter iOS-Einstellungen → Mitteilungen →', 'Weg in den iOS-Einstellungen (kein Link möglich; brand.test.js)'],
	// Änderung vorher → nachher, links ein Routinenname
	['lib/PlanPreview.svelte', '⟨x⟩ → wird Ruhetag', 'Änderung im Wochenplan (vorher → nachher), keine Pfeilkette'],
	// TODO U5/U6 parallel: Mail-Text zum Zurücksetzen nennt den Weg in der App; besser mit Verb („In der App unter „Anmelden“ auf …“)
];

test('Keine Pfeilketten in sichtbaren Texten (historische Datenschutz-Fassungen ausgenommen)', () => {
	assert.ok(arrowChain('Einstellungen → Daten'));
	assert.ok(!arrowChain('Kürzer: ⟨x⟩ ⟨x⟩ → ⟨x⟩ min'));
	assert.ok(!arrowChain('⟨x⟩: 1 → 2 Sätze'));
	assert.ok(!arrowChain('→'));
	assert.deepEqual(check((t) => arrowChain(t.text), ARROW_ALLOW), []);
});

// ---------- 3. Wortliste (CLAUDE.md „Wortliste“, Prüfkatalog B6) ----------

const WORDS = [
	[/Krafttag/, '„Kraft“ statt „Krafttag“'],
	[/Wochenziel/, '„Soll“ statt „Wochenziel“'],
	[/\bRahmen ändern/, '„Soll“ statt „Rahmen“'],
	[/Benachrichtigung/, '„Mitteilungen“'],
	[/Trainingsplan/, '„Wochenplan“'],
	[/Zone[  ]2/, '„Ausdauer“ bzw. „Ausdauer-Puls“ statt „Zone 2“'],
	[/Weiteres Cardio|Weitere Einheiten|Ausdauer zusammen/, '„Ausdauer“ (ein Topf)'],
	[/Aktivitäten außerhalb/, '„Sonstige Aktivitäten“'],
	[/Gerät frei\b/, '„Gerät nach Wahl“'],
	[/\bUploads?\b/, '„Hochladen“ statt „Upload“'],
	[/\bBugs?\b/, '„Fehler oder Idee melden“ statt „Bug“'],
	[/Setzung|Gestaltungsentscheidung/, '„von der App festgelegt“'],
	[/\bTraining (starten|beenden|fortsetzen)/, '„Einheit starten/beenden“'],
	[/Datum und Uhrzeit/, '„Datum und Startzeit“'],
	// Vereinheitlichen der Wortliste (Prüfung Oberfläche 23. 12. 2026, Paket 4 vom 25. 12. 2026)
	[/\bCardio/, '„Ausdauer“ statt „Cardio“ (Art, Teil, Gerät)'],
	[/\b(Routinen-?)?Editor\b/, '„Routine bearbeiten“ statt „Editor“'],
	[/Zeitbudget/, '„Kürzer“ statt „Zeitbudget“'],
	[/Muskelversagen/, '„Versagen“ (Schalter „Bis zum Versagen“)'],
	[/\bLogin/, '„anmelden“ statt „Login“'],
	[/Wochen-Soll/, '„Soll“ statt „Wochen-Soll“'],
	[/Keine Vorgabe/, '„Gerät nach Wahl“'],
	[/\b[Aa]ktivier(en|t)\b/, '„einschalten“ statt „aktivieren“'],
	[/Pausen-Ende/, '„Pausenende“'],
	[/^Einverstanden$|^Zustimmen( geht|$)/, '„Einwilligen“ als Wort der Hauptaktion'],
	[/Ausdauer-Eintr|Cardio-Teil/, '„Ausdauer-Teil“'],
	[/kg (weniger |mehr )?(Hilfe|Unterstützung)|(Mehr|Weniger|Ohne) Unterstützung/, '„Gegengewicht“'],
	[/\bZug (waagrecht|senkrecht)|Zug- und Druck|Bein, Zug und Druck/, '„Ziehen“ und „Drücken“ (Bewegung)'],
	[/wird übertragen|Noch nicht übertragen/, '„hochladen“ statt „übertragen“'],
	// Lukas 25. 12. 2026: so, wie es ein Trainer sagt
	[/\bje Woche\b/, '„pro Woche“ statt „je Woche“']
];
const wordRule = (t) => {
	for (const [re, hint] of WORDS) if (re.test(t.text)) return hint;
	// „Kein Netz“ statt „Offline“ in Sätzen (ab vier Wörtern); als Kennung oder Kurzlabel bleibt es
	if (/\boffline\b/i.test(t.text) && t.text.split(' ').length >= 4) return '„Kein Netz“ statt „Offline“ im Satz';
	// „2 in Reserve“; „RIR“ nur in Erklärungen in Klammern
	if (/\bRIR\b/.test(t.text.replace(/\([^()]*\)/g, ''))) return '„RIR“ nur in Klammern';
	return false;
};
const WORD_ALLOW = [
	['lib/exerciseNames.js', 'Dead Bug', 'Name einer Übung'],
	['lib/routine.js', /^Zone 2$/, 'frühere automatische Blocknamen (AUTO_NAMES_OLD), nur zum Wiedererkennen alter Routinen'],
	['lib/stats.js', /^RIR$/, 'Spaltenkopf im CSV (einfach.test.js: rirLabel/CSV behält „RIR“)'],
	['lib/routine.js', /^Cardio$/, 'frühere automatische Blocknamen (AUTO_NAMES_OLD), nur zum Wiedererkennen alter Routinen'],
	['lib/privacy.js', 'Wochen-Soll', 'Datenschutzerklärung: Wortlaut der Fassung bleibt, bis eine neue Fassung ansteht'],
	['lib/storageInfo.js', 'Wochen-Soll', 'Liste „Was gespeichert wird“ gehört zur Datenschutzerklärung (gleiche Fassung)'],
	['lib/privacy.js', 'je Woche', 'Datenschutzerklärung: Wortlaut der Fassung bleibt; meint dort „für jede Woche einzeln“'],
	['lib/storageInfo.js', 'je Woche', 'Liste „Was gespeichert wird“ gehört zur Datenschutzerklärung (gleiche Fassung)']
];

test('Wortliste: verbotene Wörter in sichtbaren Texten', () => {
	assert.ok(wordRule({ text: 'Nächster Krafttag: Mo' }));
	assert.ok(wordRule({ text: 'Du bist gerade offline und kannst nichts senden.' }));
	assert.ok(!wordRule({ text: 'offline' }));
	assert.ok(wordRule({ text: 'RIR 2' }));
	assert.ok(!wordRule({ text: 'Reserve (englisch RIR)' }));
	assert.deepEqual(check(wordRule, WORD_ALLOW), []);
});

// ---------- 4. Floskeln (Prüfkatalog B2, B8; Mängelliste T3) ----------

const PHRASES = [
	[/\b(Ups|Oops|Lorem)\b/, 'Platzhalter bzw. Floskel'],
	[/^Super!$/, '„Super!“ allein: Lob nennt, was gut war (B3)'],
	[/\b(nahtlos|mühelos|Entdecke|optimal)/i, 'Werbesprache (B2)'],
	[/Hier kannst du|Diese Seite zeigt|Hier erscheinen/, 'erklärt, was man sieht (B2, T3)'],
	[/später erneut|versuche es später/i, '„noch einmal versuchen“ (Fehlertexte A3)'],
	[/später noch einmal versuchen/i, '„später noch einmal“ ohne Grund und Weg: Netz, Frist oder Handlung nennen (L-Z19)'],
	[/\bWeiter geht’s\.?$/, 'Rückfall-Floskel (G-T19)'],
	[/noch nicht getestet/i, 'interner Vermerk im Nutzertext (G-T10)'],
	[/nicht nur\b.*\bsondern auch/, '„nicht nur …, sondern auch“ (B2)'],
	[/\b(in der Regel|eventuell|individuell)/, 'Füllwort (B2)']
];
const phraseRule = (t) => {
	for (const [re, hint] of PHRASES) if (re.test(t.text)) return hint;
	// „Hinweis:“ als Vorspann eines Satzes (nicht als Name eines Info-Knopfs)
	if (t.where !== 'attr:label' && /^Hinweis:/.test(t.text)) return '„Hinweis:“ als Vorspann (B2)';
	// „Hat nicht geklappt“ nur mit nächstem Schritt oder Grund dahinter (CLAUDE.md Fehlertexte A3)
	if (/hat nicht geklappt/i.test(t.text) && !/versuch|noch einmal|prüf|tipp|öffne|melde|⟨x⟩|[:–] \S/i.test(t.text.replace(/^.*?hat nicht geklappt/i, ''))) return '„Hat nicht geklappt“ ohne nächsten Schritt';
	return false;
};
const PHRASE_ALLOW = [
	['lib/banner.js', 'Hochladen hat nicht geklappt', 'Titel der Leiste; Grund und „Erneut versuchen“ stehen darunter (AppBanner)'],
	['lib/suggest.js', 'gibt es eventuell einen kleinen Vorteil', 'Unsicherheit eines Studienbefunds ist Inhalt, keine Füllfloskel'],
	['routes/einstellungen/training/+page.svelte', 'individuelle, angenehme Pläne werden eher durchgehalten', 'Aussage der Quellen [1][3]']
];

test('Floskeln: keine Platzhalter, Werbesprache, Füllsätze und Fehler ohne nächsten Schritt', () => {
	assert.ok(phraseRule({ text: 'Teilen hat nicht geklappt.' }));
	assert.ok(!phraseRule({ text: 'Teilen hat nicht geklappt – bitte noch einmal versuchen.' }));
	assert.ok(!phraseRule({ text: 'Suche hat nicht geklappt: ⟨x⟩' }));
	assert.ok(phraseRule({ text: 'Bitte versuche es später erneut.' }));
	assert.ok(phraseRule({ text: 'Passkey gerade nicht möglich – später noch einmal versuchen.' }));
	assert.ok(!phraseRule({ text: 'Passkey hat nicht geklappt. Mit Netz noch einmal versuchen.' }));
	assert.ok(!phraseRule({ text: 'Hinweis: Beinpresse', where: 'attr:label' }));
	assert.deepEqual(check(phraseRule, PHRASE_ALLOW), []);
});

// ---------- 5. Geschütztes Leerzeichen zwischen Zahl und Einheit (CLAUDE.md „Texte“, Prüfkatalog B7) ----------

const UNIT = '(kg|min|s|km|km/h|kcal|%|cm|h)(?![\\p{L}\\d/])';
const digitUnit = (t) => new RegExp(`\\d ${UNIT}`, 'u').test(t.text) && 'Zahl und Einheit mit \\u00a0 bzw. &nbsp;';
const DIGIT_ALLOW = [
	// TODO U5/U6 parallel: Seiten, an denen U5/U6 gerade Texte und Markup ändern
	['lib/HrImportSettings.svelte', 'letzte 6 h', 'TODO U5/U6 parallel'],
	['lib/HrShortcutGuide.svelte', 'Lücken bis 60 s', 'TODO U5/U6 parallel'],
	['routes/+page.svelte', 'zwischen 30 und 250 kg', 'TODO U5/U6 parallel'],
	['routes/einheit/+page.svelte', /^[−+]15 s/, 'TODO U5/U6 parallel: Pausen-Knöpfe und ihr aria-label'],
	['routes/einheit/+page.svelte', '< 1 min', 'TODO U5/U6 parallel'],
	['routes/einheiten/bearbeiten/PulseCard.svelte', 'Lücken bis 60 s', 'TODO U5/U6 parallel'],
	['routes/einstellungen/PulseSettings.svelte', 'geschätzt nach Tanaka', 'TODO U5/U6 parallel'],
	['routes/einstellungen/PulseSettings.svelte', 'moderater Bereich nach ACSM', 'TODO U5/U6 parallel'],
	['routes/koerper/+page.svelte', 'liegen alle 2 kg zwischen', 'TODO U5/U6 parallel'],
	['routes/koerper/aktivitaet/+page.svelte', '150 min (WHO)', 'TODO U5/U6 parallel'],
	['routes/verlauf/+page.svelte', 'Zur Ausdauer zählen alle Minuten der Ausdauer-Teile', 'TODO U5/U6 parallel'],
	['routes/koerper/aktivitaet/+page.svelte', 'WHO-Richtwert 150 min', 'TODO U5/U6 parallel; einfach.test.js prüft den Satz']
];

test('Geschütztes Leerzeichen: feste Zahl und Einheit („60 s“, „150–300 min“)', () => {
	assert.ok(digitUnit({ text: 'WHO: 150–300 min' }));
	assert.ok(!digitUnit({ text: 'WHO: 150–300 min' }));
	assert.ok(!digitUnit({ text: '3 Sätze' }));
	assert.ok(digitUnit({ text: '0–30 km/h' }));
	assert.deepEqual(check(digitUnit, DIGIT_ALLOW), []);
});

/**
 * Ausdruck und Einheit (`${n} min`, „{n} min“): der Ausdruck ist fast immer eine Zahl, statisch aber nicht sicher.
 * Altbestand je Datei (Mängelliste G-T23, „rund 215 Stellen“); neue Dateien halten die Regel ein.
 * TODO U5/U6 parallel bzw. eigenes Paket: Altbestand umstellen und die Texte in Unit- und E2E-Tests mitziehen (H1).
 */
const exprUnit = (t) => new RegExp(`⟨x⟩ ${UNIT}`, 'u').test(t.text) && 'Ausdruck und Einheit mit \\u00a0 bzw. &nbsp;';
const EXPR_LEGACY = ['lib/BlockCard.svelte', 'lib/BudgetSheet.svelte', 'lib/ItemSheet.svelte', 'lib/PlanPreview.svelte', 'lib/SessionList.svelte',
	'lib/SessionSummary.svelte', 'lib/WarmupRow.svelte', 'lib/WeekChart.svelte', 'lib/activity.js', 'lib/budget.js', 'lib/coach.js', 'lib/coachGoals.js',
	'lib/exercises.js', 'lib/hrImport.js', 'lib/metrics.js', 'lib/notifyText.js', 'lib/plancheck.js', 'lib/planupdate.js', 'lib/planupdateView.js',
	'lib/profile.js', 'lib/progress.js', 'lib/report.js', 'lib/routine.js', 'lib/stats.js', 'lib/steps.js', 'lib/suggest.js', 'lib/tips.js', 'lib/today.js',
	'routes/+page.svelte', 'routes/einheit/+page.svelte', 'routes/einheit/OverviewSheet.svelte', 'routes/einheiten/bearbeiten/+page.svelte',
	'routes/einstellungen/+page.svelte', 'routes/koerper/+page.svelte', 'routes/koerper/aktivitaet/+page.svelte', 'routes/koerper/fotos/+page.svelte',
	'routes/plan/+page.svelte', 'routes/plan/routine/+page.svelte', 'routes/verlauf/+page.svelte', 'routes/willkommen/+page.svelte'];

test('Geschütztes Leerzeichen: Ausdruck und Einheit, Altbestand nur in den bekannten Dateien', () => {
	assert.ok(exprUnit({ text: 'Ausdauer ⟨x⟩ min' }));
	assert.ok(!exprUnit({ text: 'Ausdauer ⟨x⟩ min' }));
	assert.deepEqual(check(exprUnit, EXPR_LEGACY.map((f) => [f, /⟨x⟩/, 'Altbestand G-T23'])), []);
});

// ---------- 6. aria-label beginnt mit dem sichtbaren Text (CLAUDE.md Barrierefreiheit, WCAG 2.5.3, Prüfkatalog G1) ----------

const NAMED_BY_CONTENT = new Set(['button', 'a', 'summary']);
const CONTENT_ROLES = /^(button|link|tab|radio|checkbox|switch|menuitem|option)$/;
const attr = (el, name) => el.attributes?.find((a) => a.type === 'Attribute' && a.name === name);
const isHidden = (el) => { const h = attr(el, 'aria-hidden'); return h && (h.value === true || (Array.isArray(h.value) && h.value.map((v) => v.data).join('') === 'true')); };

/** Text eines Attributs bzw. Inhalts; Ausdrücke als `{quelltext}`. null = statisch nicht entscheidbar. */
function staticText(nodes, src) {
	let out = '';
	for (const n of nodes) {
		if (n.type === 'Text') out += n.data;
		else if (n.type === 'ExpressionTag') out += literal(n.expression) ?? `{${src.slice(n.expression.start, n.expression.end)}}`;
		else if (n.type === 'Comment') continue;
		else if ((n.type === 'RegularElement' || n.type === 'Component' || n.type === 'SvelteElement') && (isHidden(n) || n.name === 'svg')) continue;
		else if (n.type === 'RegularElement') {
			const inner = staticText(n.fragment.nodes, src);
			if (inner === null) return null;
			out += inner;
		} else return null; // Komponente, Block, {@html} …
	}
	return out;
}
const norm = (s) => s.replace(/[\s ]+/g, ' ').trim().toLowerCase();
/** Leerraum zählt beim Vergleich nicht (Kind-Elemente wie `<b>1/5</b><span>Übersicht</span>` stehen ohne Leerzeichen). */
const flat = (s) => s.replace(/[\s ]+/g, '').toLowerCase();
/**
 * true = passt oder ist statisch nicht entscheidbar. Entschieden wird, wenn der sichtbare Text mit festem Text beginnt
 * und das aria-label mindestens so weit festen Text hat; beginnt eines mit einem Ausdruck, nur bei gleichem Anfang.
 */
function startsWithVisible(visible, label) {
	const v = flat(visible), l = flat(label);
	if (!v || l.startsWith(v)) return true;
	const fixedV = v.split('{')[0], fixedL = l.split('{')[0];
	if (!fixedV || fixedL.length < fixedV.length) return true;
	return fixedL.startsWith(fixedV);
}

function ariaMismatches(file) {
	const src = SOURCES[file];
	const ast = parse(src, { modern: true });
	const found = [];
	const walk = (node) => {
		if (!node || typeof node !== 'object') return;
		if (Array.isArray(node)) return node.forEach(walk);
		if (node.type === 'RegularElement') {
			const label = attr(node, 'aria-label');
			const role = attr(node, 'role');
			const roleName = Array.isArray(role?.value) ? role.value.map((v) => v.data ?? '').join('') : '';
			if (label && (NAMED_BY_CONTENT.has(node.name) || CONTENT_ROLES.test(roleName))) {
				const visible = staticText(node.fragment.nodes, src);
				const l = label.value === true ? '' : staticText(Array.isArray(label.value) ? label.value : [label.value], src);
				if (visible !== null && l !== null && !startsWithVisible(visible, l)) {
					found.push(`${file}:${src.slice(0, node.start).split('\n').length} „${norm(visible).slice(0, 60)}“ ≠ aria-label „${norm(l).slice(0, 80)}“`);
				}
			}
		}
		for (const [k, v] of Object.entries(node)) if (k !== 'metadata' && v && typeof v === 'object') walk(v);
	};
	walk(ast.fragment);
	return found;
}
// Nach Datei und Anfang des aria-labels (klein geschrieben, wie im Fund). Alle: TODO U5/U6 parallel (Paket U6
// Barrierefreiheit, Funde S8, V19, E41, E42): sichtbaren Text voranstellen, z. B. „Verwerfen: Import vom …“.
const ARIA_ALLOW = [
	['lib/HrImportSettings.svelte', 'aria-label „import vom', 'TODO U5/U6 parallel'],
	['lib/WarmupRow.svelte', 'aria-label „aufwärm-vorschläge', 'TODO U5/U6 parallel'],
	['routes/einheit/+page.svelte', 'aria-label „werte von zuletzt übernehmen', 'TODO U5/U6 parallel'],
	['routes/einheit/+page.svelte', 'aria-label „dauer {sectionlabel(it.id)}', 'TODO U5/U6 parallel: −5/−1/+1/+5 an der Dauer'],
	['routes/einheiten/bearbeiten/+page.svelte', 'aria-label „routine ändern', 'TODO U5/U6 parallel'],
	['routes/einstellungen/+page.svelte', 'aria-label „scheibenrechner für', 'TODO U5/U6 parallel'],
	['routes/koerper/+page.svelte', 'aria-label „heutigen eintrag ändern', 'TODO U5/U6 parallel'],
	['routes/koerper/+page.svelte', 'aria-label „anderen tag eintragen', 'TODO U5/U6 parallel']
];

test('aria-label beginnt mit dem sichtbaren Text, wo beide statisch feststehen', () => {
	SOURCES['__probe.svelte'] = '<button aria-label="Pause kürzer">−15 s</button><button aria-label="−15 s: Pause kürzer">−15 s</button>'
		+ '<a href="/" aria-label="{n}/{m} Übersicht">{n}/{m}</a><button aria-label="Mehr"><X aria-hidden="true" /></button>';
	assert.equal(ariaMismatches('__probe.svelte').length, 1);
	delete SOURCES['__probe.svelte'];
	const found = FILES.filter((f) => f.endsWith('.svelte')).flatMap(ariaMismatches)
		.filter((line) => !ARIA_ALLOW.some(([file, piece]) => line.startsWith(`${file}:`) && line.includes(piece)));
	assert.deepEqual(found, []);
});

// ---------- 7. Tonlage (docs/konzepte/wording.md, E2; Prüfkatalog B12) ----------

/** Emoji (Bildzeichen), nicht © oder Pfeile. */
const EMOJI = /\p{Extended_Pictographic}/u;
const NOT_EMOJI = /[©®™↑↓←→↔]/gu;
const TONE_WORDS = [
	[/Vollgas|alles geben|Endspurt|nicht nachlassen|Gas geben/i, 'Ausdauer bleibt locker (wording.md, Regel 5)'],
	[/noch eine Wiederholung drauf|geh bis zum Versagen/i, 'Kraft bleibt in Reserve (Regel 6)'],
	[/quälen|Zähne zusammen|ohne Schmerz kein/i, 'kein Schmerz-Heroismus (Regel 7)'],
	[/\b(Gains|Beast|Slot|Playlist)\b/, 'kein Fitness-Englisch (Regel 11)'],
	[/\bverpasst\b|\bendlich\b|wieder mal\b/i, 'kein Druck, keine Schuld (Regel 9)']
];
/** Mitteilungen dürfen ein Emoji im Titel und höchstens ein „!“ tragen (wording.md), die Wortliste gilt auch dort. */
const PUSH_FILES = new Set(['lib/notifyText.js']);
const toneRule = (t) => {
	if (!PUSH_FILES.has(t.file)) {
		// Satzzeichen nach Wort, Zahl oder Klammer; „!important“, Tailwind „[&>svg]:size-3!“ und „(!x)“ zählen nicht
		if (/[\p{L}\p{N})]!(?=\s|$|[“”"'])/u.test(t.text.replace(/\S*:\S*!/g, ''))) return 'kein Ausrufezeichen in der App (E2)';
		if (EMOJI.test(t.text.replace(NOT_EMOJI, ''))) return 'kein Emoji in der App (E2)';
	}
	for (const [re, hint] of TONE_WORDS) if (re.test(t.text)) return hint;
	return false;
};
const TONE_ALLOW = [['lib/sources.js', 'Gains', 'englischer Titel einer Studie']];

test('Tonlage: kein Ausrufezeichen, kein Emoji, keine Druck- und Heldenwörter in App-Texten', () => {
	assert.ok(toneRule({ text: 'Ziel erreicht – stark!' }));
	assert.ok(toneRule({ text: 'Super 💪' }));
	assert.ok(!toneRule({ text: '© 2026 Valo' }));
	assert.ok(toneRule({ text: 'Endspurt. Noch 3 Minuten.' }));
	assert.ok(!toneRule({ text: 'Bis zum Ende in deinem Tempo.' }));
	assert.ok(toneRule({ text: '3 Sätze geschafft 2!' }), '„!“ nach einer Zahl');
	assert.ok(!toneRule({ text: 'Satz bis zum Versagen' }), 'Satzart „Versagen“ ist erlaubt');
	assert.ok(!toneRule({ file: 'lib/notifyText.js', text: '💪 Stark!' }), 'Mitteilungen dürfen Emoji und „!“');
	assert.ok(toneRule({ file: 'lib/notifyText.js', text: 'Endlich wieder da' }), 'Wortliste gilt auch in Mitteilungen');
	assert.deepEqual(check(toneRule, TONE_ALLOW), []);
});

// ---------- 8. „z. B.“ mit geschütztem Leerzeichen (CLAUDE.md „Texte“: „in ‚z. B.‘ ein geschütztes Leerzeichen“) ----------

/** „z. B.“ bricht sonst am Zeilenende zwischen „z.“ und „B.“; im Skript `z.\u00a0B.`, im Markup `z.&nbsp;B.`. */
const zbRule = (t) => /\bz\.( ?)B\./.test(t.text) && '„z.\\u00a0B.“ bzw. „z.&nbsp;B.“';

test('„z. B.“ immer mit geschütztem Leerzeichen, in allen Dateien unter src/ ohne Ausnahme', () => {
	assert.ok(zbRule({ text: 'z. B. Kniebeuge' }));
	assert.ok(zbRule({ text: 'etwa z.B. so' }));
	assert.ok(!zbRule({ text: 'z.\u00a0B. Kniebeuge' }));
	assert.deepEqual(check(zbRule), []);
});
