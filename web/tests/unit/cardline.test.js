import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardLine, nextSet, lastLabel, plusOptions } from '../../src/lib/cardline.js';
import { exerciseFlag, LEGACY_SHOULDER } from '../../src/lib/coach.js';

// Einheit, Übungskarte (Verschlanken V15 b, Regel N18) und Abschluss (V16 b, N19)
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = read('src/routes/einheit/+page.svelte');

test('Hinweiszeile: Vorrang Reserve-Frage → Steigerung/Rückstufung → Tipp → zuletzt', () => {
	const hint = { type: 'up', kg: 22.5 };
	const tip = { id: 'stagnation' };
	assert.equal(cardLine({ ask: true, hint, tip }), 'rir');
	assert.equal(cardLine({ ask: false, hint, tip }), 'load');
	assert.equal(cardLine({ ask: false, hint: { type: 'down', kg: 20 }, tip }), 'load');
	assert.equal(cardLine({ ask: false, hint: null, tip }), 'tip');
	assert.equal(cardLine({ ask: false, hint: null, tip: null }), 'last');
	assert.equal(cardLine(), 'last');
	// genau eine Zeile: jede Kombination ergibt genau einen Wert
	for (const ask of [true, false]) for (const h of [hint, null]) for (const t of [tip, null]) {
		assert.ok(['rir', 'load', 'tip', 'last'].includes(cardLine({ ask, hint: h, tip: t })));
	}
});

test('Meiden/Klären nie in der Hinweiszeile, sondern als Markierung am Namen', () => {
	assert.doesNotMatch(read('src/lib/cardline.js'), /avoid|ask_tag|Meiden'/);
	const dips = { key: 'dips', name: 'Dips', kind: 'kraft', pattern: 'drueck_h', stress: ['dips'] };
	const restrictions = [{ ...LEGACY_SHOULDER }];
	const f = exerciseFlag(dips, { v: 1, restrictions }, false);
	assert.equal(f?.tone, 'avoid');
	assert.match(f.text, /^Meiden \(/);
	const lz = { key: 'lz', name: 'Latzug', kind: 'kraft', stress: ['overhead'] };
	assert.equal(exerciseFlag(lz, { v: 1, restrictions }, false)?.tone, 'ask');
	assert.equal(exerciseFlag({ key: 'bp', name: 'Beinpresse', kind: 'kraft', stress: [] }, { v: 1, restrictions: [] }, false), null);
	// am Namen der Karte, vor der Hinweiszeile
	assert.match(page, /<h3>\{cardName\(it\)\}<\/h3>\s*\{#if flag\}/);
	assert.ok(page.indexOf('class="tl-flag tl-flag--{flag.tone} exflag"') < page.indexOf('<div class="hl" data-line={line}>'));
});

test('Nächster Satz in Supersatz-Reihenfolge: nach „Beinpresse · Satz 1“ kommt „Latzug · Satz 1“', () => {
	const items = [{ id: 'bp', sets: 3 }, { id: 'lz', sets: 3 }];
	const n = (done) => (it) => done[it.id] || 0;
	assert.deepEqual(nextSet(items, n({})), { id: 'bp', index: 0 });
	assert.deepEqual(nextSet(items, n({ bp: 1 })), { id: 'lz', index: 0 });
	assert.deepEqual(nextSet(items, n({ bp: 1, lz: 1 })), { id: 'bp', index: 1 });
	assert.deepEqual(nextSet(items, n({ bp: 3, lz: 2 })), { id: 'lz', index: 2 });
	assert.equal(nextSet(items, n({ bp: 3, lz: 3 })), null);
	// ungleiche Satzzahl: die fertige Übung fällt heraus
	assert.deepEqual(nextSet([{ id: 'a', sets: 1 }, { id: 'b', sets: 3 }], n({ a: 1, b: 1 })), { id: 'b', index: 1 });
});

test('„zuletzt …“ und was das Sheet dahinter sonst noch hat', () => {
	assert.equal(lastLabel({ last: '20 kg × 12' }), 'zuletzt 20 kg × 12');
	assert.equal(lastLabel({ tracking: 'weight_reps', plates: true }), 'Notiz und Scheiben');
	assert.equal(lastLabel({ tracking: 'weight_reps' }), 'Notiz und Gewichtsschritt');
	assert.equal(lastLabel({ tracking: 'assisted' }), 'Notiz und Gewichtsschritt');
	assert.equal(lastLabel({ tracking: 'bodyweight' }), 'Notiz zur Übung');
	assert.equal(lastLabel({ tracking: 'time' }), 'Notiz zur Übung');
});

test('„+“ am Satzraster: Aufwärmsätze vor dem ersten Satz ab 20 kg, Drop-Satz ab dem ersten Satz', () => {
	assert.equal(plusOptions({ tracking: 'bodyweight' }), null);
	assert.equal(plusOptions({ tracking: 'time' }), null);
	const warm = [{ kg: 30, reps: 10 }];
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm, work: 0 }), { warm: { ok: true, why: '' }, drop: { ok: false, why: 'nach dem ersten Satz' } });
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm: [], work: 0 }).warm, { ok: false, why: 'ab 20 kg im Gewichtsfeld' });
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm, work: 0, warmed: 2 }).warm, { ok: false, why: 'schon angelegt' });
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm: [], work: 1 }), { warm: { ok: false, why: 'nur vor dem ersten Satz' }, drop: { ok: true, why: '' } });
	// Gegengewicht: nur Drop-Satz (Aufwärmsätze gibt es nur bei Gewicht × Wdh)
	assert.deepEqual(plusOptions({ tracking: 'assisted', work: 1 }), { drop: { ok: true, why: '' } });
});

test('Übungskarte: Hilfe im Menü ⋯, keine Knöpfe „Aufwärmsätze“/„Drop-Satz“ auf der Karte, Stepper mit Einheit im Feld', () => {
	assert.match(page, /aria-label="Mehr zu \{it\.name\}"/);
	assert.match(page, /aria-label="Hilfe zu \{it\.name\}" onclick=\{\(\) => moreHelp\(it\)\}/);
	assert.doesNotMatch(page, /class="warmbtn"|class="dropbtn"/);
	assert.match(page, /aria-label="Aufwärm- oder Drop-Satz zu \{it\.name\}"/);
	assert.match(page, /<RirPicker compact reveal/);
	assert.match(page, /\.it \.st, \.it \.fld \{ min-height: 0; height: 44px; \}/);
	assert.match(page, /<span class="unit" aria-hidden="true">\{UNIT\.reps\}<\/span>/);
	// die Reserve-Frage liegt in der Hinweiszeile, nicht mehr unter dem Raster
	assert.ok(page.indexOf('<RirPicker compact') < page.indexOf('<div class="setrow"'));
	// Wischen bleibt auf Satzraster und „+“ aus
	assert.match(page, /closest\?\.\('input, textarea, select, \.sets, \.setrow'\)/);
	// Satz 1 ohne Gewicht: sagen, wie man es ändert
	assert.match(page, /'Satz 1 ohne Gewicht erfasst – antippen zum Ändern'/);
	// Supersatz-Erklärung nur im ersten Schritt eines Blocks
	assert.match(page, /cur\.hint && !skipped\(cur\.blockId\) && firstOfBlock\(stepIdx\)/);
});

test('Kompakte Reserve-Frage: „Was heißt das?“ als Info-Knopf mit Blase, Erklärung mit [13] bleibt', () => {
	const rir = read('src/lib/RirPicker.svelte');
	assert.match(rir, /<InfoButton small label="Was heißt das\?" controls=/);
	assert.match(rir, /\{#if info\}<div class="tl-bubble"/);
	assert.match(rir, /summary="Was heißt das\?"/); // Satz-Sheet behält den Aufklapp-Bereich
});

test('Timer-Karte: Aktivität als Zeile mit „Ändern“, Dauer erst nach „von X min“, „Weiteres Gerät“ mit Lucide-Plus', () => {
	assert.match(page, /\{#if p\.device && !actsOpen\[it\.id\]\}/);
	assert.match(page, />Ändern<\/button>/);
	assert.match(page, /aria-label="von \{mins\} min – Dauer \{sectionLabel\(it\.id\)\} ändern"/);
	assert.match(page, /\{#if durOpen\[it\.id\]\}\s*<div class="dur"/);
	assert.doesNotMatch(page, />\+ Weiteres Gerät</);
	assert.match(page, /<Plus aria-hidden="true" \/>Weiteres Gerät/);
});

test('Abschluss (N19): Kennzahlenzeile, Anstrengung vor Schulter, Teile und Notiz als Akkordeon, feste Leiste', () => {
	const fin = page.slice(page.indexOf('<section class="card fin"'), page.indexOf('<div class="finbar"') + 400);
	assert.match(fin, /<p class="kpis">/);
	assert.ok(fin.indexOf('class="rpegrid"') < fin.indexOf('<ShoulderField'), 'Anstrengung zuerst');
	assert.match(fin, /Anstrengung <b>\{`\$\{s\.fin\.rpe\}\/10 · \$\{rpeLabel/);
	assert.match(fin, /flags=\{p\.device \? \[\] : \[\{ text: 'Gerät wählen', tone: 'info' \}\]\}/);
	assert.match(fin, /variant="teaser" title="Notiz"/);
	assert.match(fin, /<button class="secondary" onclick=\{resumeTraining\} aria-label="Zurück zum Training">Zurück<\/button>/);
	assert.match(fin, /<button class="primary save"/);
	assert.equal(fin.match(/class="primary/g).length, 1, 'genau eine Hauptaktion');
	assert.match(page, /min < 1 \? '< 1 min'/);
});
