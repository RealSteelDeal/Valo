import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardLine, nextSet, lastLabel, lastHint, plusOptions, plusWhy, blockHintParts } from '../../src/lib/cardline.js';
import { exerciseFlag, LEGACY_SHOULDER } from '../../src/lib/coach.js';
import { einheitSource } from '../helpers/einheitSource.js';

// Einheit, Übungskarte (Verschlanken V15 b, Regel N18) und Abschluss (V16 b, N19)
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = einheitSource();

test('Hinweiszeile: Vorrang Reserve-Frage → Steigerung/Rückstufung → Tipp → Letztes Mal', () => {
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
	// unter dem Namen der Karte, vor der Hinweiszeile; als Kurzwort am Ende der Planzeile (die Karte wird nicht höher), volles Label in der Blase
	assert.match(page, /\{planLine\(it\)\}\{#if flag\}\{' '\}<!--[^]*?-->\s*<button class="tl-flag exflag" class:tl-flag--avoid=\{flag\.tone === 'avoid'\} class:tl-flag--ask=\{flag\.tone !== 'avoid'\}/);
	const own = read('src/routes/einheit/+page.svelte');
	assert.ok(own.indexOf('class="tl-flag exflag"') < own.indexOf('<SetsCard {it} />'));
	assert.match(read('src/routes/einheit/SetsCard.svelte'), /<div class="hl" data-line=\{line\}>/);
	// ruhige Einheit (18. 12. 2026): nur das Schild, der Name nennt Meiden bzw. Klären; auch am Reiter im Supersatz
	assert.match(page, /\{#if flag\.tone === 'avoid'\}<ShieldExclamationPoint aria-hidden="true" \/>\{:else\}<ShieldQuestionMark aria-hidden="true" \/>\{\/if\}<\/button>/);
	assert.match(page, /aria-label=\{flag\.tone === 'avoid' \? flag\.text : `Klären – \$\{flag\.text\}`\}/);
	assert.match(page, /<span class="tabflag"><span class="sr-only">, \{gf\.tone === 'avoid' \? 'Meiden' : 'Klären'\}<\/span>/);
	assert.match(page, /\{flag\.tone === 'avoid' \? `\$\{flag\.text\}: steht in deinem Trainingsprofil\.` : flag\.title\}/);
	assert.match(page, /Alternative wählen<\/button>/); // nächster Schritt in der Blase (UX-Prüfung E24)
	assert.match(page, /\.exflag \{ display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; min-height: 44px; min-width: 44px;/);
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

test('Hinweis unter den Kacheln: „Letztes Mal Satz n“, sonst der letzte Satz; ohne Verlauf „Erstes Mal …“ bzw. „Notiz zur Übung“', () => {
	const format = (x) => `${x.kg} kg × ${x.reps}`;
	const sets = [{ kg: 30, reps: 10 }, { kg: 32.5, reps: 8 }];
	assert.deepEqual(lastHint({ sets, index: 0, format }), { lead: 'Letztes Mal Satz 1:', value: '30 kg × 10' });
	assert.deepEqual(lastHint({ sets, index: 1, format }), { lead: 'Letztes Mal Satz 2:', value: '32.5 kg × 8' });
	// heute ein Satz mehr als letztes Mal: nur der letzte Satz, nicht die ganze Reihe (Prüfung 18. 12. 2026, E4)
	assert.deepEqual(lastHint({ sets, index: 2, format }), { lead: 'Letztes Mal:', value: '32.5 kg × 8' });
	assert.equal(lastHint({ sets: [], index: 0, format }), null);
	assert.equal(lastHint(), null);
	// ohne Verlauf: Einstiegshilfe mit ausgeschriebenem Wort (E13), sonst nur die Notiz (Scheiben und Schritt im Menü ⋯)
	assert.equal(lastLabel({ tracking: 'weight_reps', reps: '12-15' }), 'Erstes Mal: Gewicht für 12–\u206015\u00a0Wiederholungen wählen');
	assert.equal(lastLabel({ tracking: 'assisted', reps: 10 }), 'Erstes Mal: Gegengewicht für 10\u00a0Wiederholungen wählen');
	assert.equal(lastLabel({ tracking: 'weight_reps' }), 'Notiz zur Übung');
	assert.equal(lastLabel({ tracking: 'assisted' }), 'Notiz zur Übung');
	assert.equal(lastLabel({ tracking: 'bodyweight', reps: 12 }), 'Notiz zur Übung');
	assert.equal(lastLabel({ tracking: 'time' }), 'Notiz zur Übung');
	assert.doesNotMatch(read('src/lib/cardline.js'), /zuletzt \$\{|Notiz und (Scheiben|Gewichtsschritt)/);
	assert.match(page, /\{@const ls = lastHint\(\{ sets: lastOf\(it\)\.sets, /);
	assert.match(page, /lastLabel\(\{ tracking: it\.tracking, reps: it\.reps \}\)/);
});

test('„+“ am Satzraster: Aufwärmsätze vor dem ersten Satz ab 20 kg, Drop-Satz ab dem ersten Satz', () => {
	assert.equal(plusOptions({ tracking: 'bodyweight' }), null);
	assert.equal(plusOptions({ tracking: 'time' }), null);
	const warm = [{ kg: 30, reps: 10 }];
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm, kg: 60, work: 0 }), { warm: { ok: true, why: '' }, drop: { ok: false, why: 'nach dem ersten Satz' }, none: false });
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm: [], kg: 10, work: 0 }).warm, { ok: false, why: 'ab 20\u00a0kg im Gewichtsfeld' });
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm: [], work: 0 }).warm, { ok: false, why: 'ab 20\u00a0kg im Gewichtsfeld' });
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm, work: 0, warmed: 2 }).warm, { ok: false, why: 'schon angelegt' });
	assert.deepEqual(plusOptions({ tracking: 'weight_reps', warm: [], work: 1 }), { warm: { ok: false, why: 'nur vor dem ersten Satz' }, drop: { ok: true, why: '' }, none: false });
	// Gegengewicht: nur Drop-Satz (Aufwärmsätze gibt es nur bei Gewicht × Wdh)
	assert.deepEqual(plusOptions({ tracking: 'assisted', work: 1 }), { drop: { ok: true, why: '' }, none: false });
	assert.equal(plusOptions({ tracking: 'assisted', work: 0 }).none, true);
});

test('„+“: Scheiben-Übung mit 20 kg (Vorschlag rundet aufs Leergewicht) nennt nicht „ab 20 kg“; nichts möglich → Blase statt Sheet', () => {
	// warmupSets liefert bei 20 kg und Leergewicht 20 kg keinen Vorschlag unter dem Arbeitsgewicht
	const o = plusOptions({ tracking: 'weight_reps', warm: [], kg: 20, work: 0 });
	assert.deepEqual(o.warm, { ok: false, why: 'kein leichteres Gewicht möglich' });
	assert.equal(o.none, true);
	assert.equal(plusOptions({ tracking: 'weight_reps', warm: [], kg: '62,5'.replace(',', '.'), work: 0 }).warm.why, 'kein leichteres Gewicht möglich');
	assert.equal(plusWhy(plusOptions({ tracking: 'weight_reps', warm: [], kg: 0, work: 0 })), 'Aufwärmsätze: ab 20\u00a0kg im Gewichtsfeld. Drop-Satz: nach dem ersten Satz.');
	assert.equal(plusWhy(plusOptions({ tracking: 'assisted', work: 0 })), 'Drop-Satz: nach dem ersten Satz.');
	// ruhige Einheit (18. 12. 2026): der Grund steht im Menü ⋯ statt des Knopfs
	assert.match(page, /if \(opts\.none\) return;/);
	assert.match(page, /plusWhy=\{moreView\?\.type === 'sets' && !s\.ended && plusOf\(moreView\)\?\.none \? plusWhy\(plusOf\(moreView\)\) : ''\}/);
	assert.match(read('src/routes/einheit/MoreSheet.svelte'), /\{:else if plusWhy\}\s*<p class="mute why">/);
	// gesperrte Optionen im Sheet: Grund voll lesbar, nur Titel und Icon gedimmt
	const plus = read('src/routes/einheit/PlusSheet.svelte');
	assert.match(plus, /\.plusopt:disabled \{ opacity: 1; cursor: not-allowed; \}/);
	assert.match(plus, /\.plusopt:disabled b, \.plusopt:disabled > :global\(svg\) \{ opacity: \.45; \}/);
});

test('Blockhinweis: „<Übung>: 30 s je Seite.“ gehört an die Übung, der Rest bleibt; in späteren Schritten über den Info-Knopf', () => {
	const hint = 'Supersätze: Übung 1 → direkt Übung 2 → Pause → wieder von vorn. Seitstütz: 30 s je Seite. Pallof Press: 10 je Seite.';
	const p = blockHintParts(hint, ['Beinpresse', 'Latzug', 'Seitstütz', 'Pallof Press']);
	assert.equal(p.rest, 'Supersätze: Übung 1 → direkt Übung 2 → Pause → wieder von vorn.');
	assert.deepEqual([...p.sides], ['Seitstütz', 'Pallof Press']);
	// Übung nicht im Block: Satz bleibt im Hinweis
	assert.equal(blockHintParts('Seitstütz: 30 s je Seite.', ['Latzug']).rest, 'Seitstütz: 30 s je Seite.');
	assert.deepEqual(blockHintParts('', ['x']), { rest: '', sides: new Set() });
	assert.equal(blockHintParts('Zone 2. Nach der Hälfte darfst du das Gerät wechseln.', []).rest, 'Zone 2. Nach der Hälfte darfst du das Gerät wechseln.');
	// Planzeile mit „je Seite“, Blockhinweis im ersten Schritt als Text, sonst Info-Knopf
	// ruhige Einheit (18. 12. 2026): „je Seite“ in der Planzeile, Blockhinweis nur hinter dem i an der Zeile unter dem Titel
	assert.match(page, /const side = hintParts\.sides\.has\(it\.name\) \? ' je Seite' : '';/);
	assert.match(page, /<InfoButton small class="bhinfo" label="Hinweis: \{cur\.blockName \|\| 'Block'\}"/);
	assert.match(page, /\{#if bh && bhOpen\[cur\.id\] && \(cur\.kind !== 'check' \|\| bh\.length > 40\) && \(cur\.kind !== 'sets' \|\| !solo\)\}<p class="tl-bubble bhbub"/);
	assert.doesNotMatch(page, /class="bhint"/);
	// Skizze komplett-02/05 (Lukas 18. 12. 2026): Dehnen/Vorbereitung „1 von 3 · Hinweis“, Kraft ohne Zeile, Hinweis im ⋯
	assert.match(page, /<b>\{ckDone\} von \{ckAll\.length\}<\/b>\{#if bh && bh\.length <= 40\}/);
	assert.match(page, /blockHint=\{moreView && cur\?\.kind === 'sets' && solo && moreView\.id === solo\.id && bh/);
	assert.match(read('src/routes/einheit/MoreSheet.svelte'), /\{#if blockHint\}<p class="mute why bhint"><Info aria-hidden="true" \/>\{blockHint\}<\/p>\{\/if\}/);
});

test('Übungskarte: Hilfe im Menü ⋯, keine Knöpfe „Aufwärmsätze“/„Drop-Satz“ auf der Karte, Stepper mit Einheit im Feld', () => {
	assert.match(page, /aria-label="Mehr zu \{it\.name\}"/);
	assert.match(page, /aria-label="Mehr zu \{solo\.name\}"/);
	assert.match(read('src/routes/einheit/MoreSheet.svelte'), /aria-label="Anleitung: \{view\.name\}" onclick=\{\(\) => onhelp\(\)\}/);
	assert.match(page, /onhelp=\{\(\) => moreHelp\(moreView\)\}/);
	assert.doesNotMatch(page, /class="warmbtn"|class="dropbtn"/);
	// ruhige Einheit (18. 12. 2026): „Aufwärm-/Drop-Satz“ im Menü ⋯
	assert.match(read('src/routes/einheit/MoreSheet.svelte'), /aria-label="Aufwärm-\/Drop-Satz zu \{view\.name\}"/);
	assert.doesNotMatch(page, /aria-label="Aufwärm-\/Drop-Satz zu/);
	assert.match(page, /<RirPicker compact reveal/);
	assert.match(page, /:global\(\.it\) \.st, :global\(\.it\) \.fld \{ min-height: 0; height: 56px; \}/);
	// Zeitübung wie die Kraftkarte (Prüfung 18. 12. 2026, E2): Beschriftung unter dem Feld, keine Einheit im Feld
	assert.doesNotMatch(page, /<span class="unit"|class="addkg"|\bUNIT\b/);
	assert.match(page, /onstep=\{\(d\) => step\(it, 'sec', d\)\} cap="Sekunden" \/>/);
	assert.match(page, /<p class="cap" id=\{capId\} aria-hidden=\{capId \? undefined : 'true'\}>\{cap\}<\/p>/);
	assert.match(page, /cap=\{dropLabel\(exByKey\[it\.key\] \?\? it, it\.tracking\)\} capId="ll-\{it\.id\}"/);
	assert.match(page, /<div class="addrow timerow">\s*<button class="addset watch"/);
	// Sheet „Satz n ändern“ wie die Karte (E3): Gewicht mit Bezug, Beschriftung unter dem Feld
	assert.match(page, /cap=\{dropLabel\(exByKey\[editView\.it\.key\] \?\? editView\.it, t\)\} capId="edit-kg-cap"/);
	assert.doesNotMatch(page, /class="stepper"|class="lbl"/);
	// die Reserve-Frage liegt in der Hinweiszeile unter den Kacheln (Skizze komplett-05/06)
	// Reserve-Frage im Pausen-Panel (Umkehrfläche --foreground): Text und Knöpfe in --background, sonst unlesbar (Vergleich mit der Skizze 18. 12. 2026)
	assert.match(page, /\.rrir :global\(\.rt\) \{ color: var\(--background\);/);
	assert.match(page, /return short === headSplit\.main \?/);
	const card = read('src/routes/einheit/SetsCard.svelte');
	assert.ok(card.indexOf('<RirPicker compact') > card.indexOf('<div class="setrow"'));
	// Wischen bleibt auf Satzraster und „+“ aus
	assert.match(page, /closest\?\.\('input, textarea, select, \.sets, \.setrow'\)/);
	// Satz 1 ohne Gewicht: „Ändern“ im Hinweis selbst (der Satz liegt dann oft unter Pausen-Panel und Hinweis)
	assert.match(page, /showToast\('Satz 1 ohne Gewicht erfasst', undo, \{ label: 'Ändern', run: \(\) => tapSet\(it, 0\) \}, undefined, UNDO_SET_MS\)/);
	// Hinweis oben, wenn er unten den nächsten Satz verdecken würde
	assert.match(page, /top=\{toastTop\}/);
	assert.match(read('src/lib/UndoToast.svelte'), /\.toast\.attop \{ bottom: auto; top: var\(--toast-top\); \}/);
	// Kopf der Karte: Name und ⋯, mit eigenem Bild links davon (ruhige Einheit 18. 12. 2026)
	assert.match(page, /\.it\.sc \.head \{ display: grid; grid-template-columns: minmax\(0, 1fr\) auto; grid-template-areas: 'name more';/);
	assert.match(page, /grid-template-areas: 'thumb name more'; \}/);
	// Zone 2 im Abschluss ganzzahlig
	assert.match(page, /const z2 = Math\.round\(sections\.filter/);
	assert.match(page, /z2 > 0 \? \[`Ausdauer \$\{z2\}\\u00a0min`\]/);
});

test('Kompakte Reserve-Frage: „Was heißt das?“ als Info-Knopf mit Blase, Erklärung mit [13] bleibt', () => {
	const rir = read('src/lib/RirPicker.svelte');
	assert.match(rir, /<InfoButton small label="Was heißt das\?" controls=/);
	assert.match(rir, /\{#if info\}<div class="tl-bubble"/);
	assert.match(rir, /summary="Was heißt das\?"/); // Satz-Sheet behält den Aufklapp-Bereich
});

test('Timer-Karte: Gerät als Titel mit „Gerät ändern“, Dauer erst nach Tipp auf den Ring („von X min“ als Text), „Weiteres Gerät“ im ⋯', () => {
	// ruhige Einheit (18. 12. 2026): ohne Gerät gleich die Kacheln mit Bild („Welches Gerät?“), mit Gerät die Zeile „Gerät ändern“
	assert.match(page, /\{#if !p\.device \|\| actsOpen\[it\.id\]\}/);
	assert.match(page, /\{#if !p\.device\}<p class="askdev" id="askdev-\{it\.id\}">\{outdoorItem\(it\) \? 'Welche Aktivität\?' : 'Welches Gerät\?'\}<\/p>\{\/if\}/);
	assert.match(page, /<ActivityThumb deco small key=\{a\.key\} label=\{a\.label\} \/>/);
	assert.match(page, /const cardTitle = \(it\) => \(devOf\(it\) \? activityLabel\(devOf\(it\)\)/);
	assert.match(page, /<button class="tl-textbtn devchange"[^\n]*>\{actsOpen\[solo\.id\] \? 'Fertig' : outdoorItem\(solo\) \? 'Aktivität ändern' : 'Gerät ändern'\}<\/button>/);
	assert.ok(page.indexOf('<ActivityThumb key={soloDev}') < page.indexOf('<h2 id="step-title"'), 'Bild links vom Titel');
	assert.match(page, /<span class="tot">von \{mins\}&nbsp;min<\/span>/);
	assert.match(page, /aria-label="Anpassen – Dauer \{sectionLabel\(it\.id\)\}, \{mins\}&nbsp;min"[^\n]*><span class="sr-only">Anpassen<\/span><\/button>/);
	assert.match(page, /\{#if durOpen\[it\.id\]\}\s*<div class="dur"/);
	assert.doesNotMatch(page, />\+ Weiteres Gerät</);
	assert.match(read('src/routes/einheit/MoreSheet.svelte'), /<Plus aria-hidden="true" \/>Weiteres Gerät/);
});

test('Abschluss (N19): Kennzahlenzeile, Anstrengung vor Schulter, Teile und Notiz als Akkordeon, feste Leiste', () => {
	const fin = page.slice(page.indexOf('<section class="card fin"'), page.indexOf('<ActionBar class="finbar"') + 500);
	assert.match(fin, /<p class="kpis">/);
	assert.ok(fin.indexOf('<EffortField') < fin.indexOf('<ShoulderField'), 'Anstrengung zuerst');
	assert.match(fin, /<EffortField bind:value=\{s\.fin\.rpe\} suggested=\{Math\.max\(0, s\.fin\.rpeSug \|\| 0\)\} onchange=\{effortChanged\}/); // Regler mit Vorschlag (19. 12. 2026)
	assert.match(fin, /\{#if asksShoulder\(coachV\)\}<ShoulderField/); // nur mit Schulter im Profil
	assert.match(fin, /\.\.\.\(p\.device \|\| !\(partMinutes\(id\) > 0\) \? \[\] : \[\{ text: 'Gerät wählen', tone: 'info' \}\]\)/); // nicht gemacht: keine Aufforderung (UX-Prüfung E21)
	// Überzeit: Rückfrage „20 statt 15 min?“ als Markierung, bis sie beantwortet ist
	assert.match(fin, /oq && !s\.fin\.overOk\?\.\[id\] \? \[\{ text: `\$\{oq\.ran\} statt \$\{oq\.plan\}\\u00a0min\?`, tone: 'info' \}\]/);
	assert.match(fin, /variant="teaser" title=\{freeBlocks && !freeSaved \? 'Notiz und mehr' : 'Notiz'\}/);
	// „Heute anders“ offen als Karte vor dem Akkordeon (Lukas 20. 12. 2026, Skizze A), nie im Akkordeon
	assert.ok(fin.indexOf('<TakeCard testid="heute-anders"') > 0 && fin.indexOf('<TakeCard') < fin.indexOf('<Disclosure class="notepart"'));
	assert.match(fin, /<button class="secondary" disabled=\{e\.saving\} onclick=\{resumeTraining\} aria-label="Zurück zur Einheit">Zurück<\/button>/);
	assert.match(fin, /<button class="primary save"/);
	assert.equal(fin.match(/class="primary/g).length, 1, 'genau eine Hauptaktion');
	assert.match(page, /min < 1 \? '< 1\\u00a0min'/);
});

// Korrektur A10: gleiche Zerlegung wie vorher mit Lookbehind, aber ohne – WebKit kennt `(?<=…)`/`(?<!…)` erst ab
// iOS 16.4, ein Lookbehind im Bundle wirft unter iOS 15 schon beim Laden der Einheit einen SyntaxError.
test('blockHintParts ohne Lookbehind wie vorher; kein Lookbehind in web/src', async () => {
	const names = ['Beinpresse', 'Seitstütz'];
	const old = (hint) => {
		const rest = [];
		const sides = new Set();
		for (const sentence of String(hint || '').split(/(?<=\.)\s+/)) {
			const name = names.find((n) => sentence.startsWith(`${n}: `) && /\bje Seite\.?$/.test(sentence));
			if (name) sides.add(name);
			else if (sentence.trim()) rest.push(sentence.trim());
		}
		return { rest: rest.join(' '), sides };
	};
	for (const hint of ['', 'Ein Satz.', 'Ohne Punkt', 'Zone 2. Nach der Hälfte wechseln.', 'Erst A.  Dann B. ', 'Seitstütz: 30 s je Seite. Supersatz: abwechselnd.', 'v. a. locker. 1.5 kg. Ende', 'Ende.\nNeu']) {
		assert.deepEqual(blockHintParts(hint, names), old(hint), JSON.stringify(hint));
	}
	const { readdirSync, readFileSync, statSync } = await import('node:fs');
	const { join } = await import('node:path');
	const root = new URL('../../src', import.meta.url).pathname;
	const files = [];
	const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|svelte|ts)$/.test(f)) files.push(p); } };
	walk(root);
	const hits = files.filter((f) => /\(\?<[=!]/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(root.length));
	assert.deepEqual(hits, [], 'Lookbehind in web/src');
});

test('Prüfung ruhige Einheit 18. 12.: Danach im Supersatz, Anleitung am Bild, eine Zeile „Gleich“, nicht gemacht, Weglassen, Aufräumen', () => {
	const more = read('src/routes/einheit/MoreSheet.svelte');
	// E5: keine eigene Zeile „Danach gleich …“, sondern die Zeile „Danach“ mit Buchstabe des Reiters; Tipp wechselt den Reiter
	assert.doesNotMatch(page, /grpnext|nextInGroup/);
	assert.match(page, /const grpThen = \$derived\.by\(/);
	assert.match(page, /if \(restDue\(live, solo, logged,/);
	assert.match(page, /<button class="then" onclick=\{\(\) => showGroup\(cur, grpThen\.it\)\}>/);
	// E-012 (Prüfung 23. 12. 2026): „ohne Pause“ steht als eigenes, nie gekürztes Glied hinter dem Namen
	assert.ok(page.includes("{grpThen.letter}{' '}{tabName(cur, grpThen.it)}</b>{' '}<span class=\"nopause\">· ohne Pause</span>"));
	assert.match(page, /\{#if grpThen\}[^]*?\{:else if thenIdx >= 0/);
	// E11: das Bild am Namen heißt wie der Eintrag im Menü ⋯
	assert.doesNotMatch(page, /help="(Bild|Hilfe) zu/);
	assert.equal(page.match(/help="Anleitung: \{(solo|it)\.name\}"/g).length, 3);
	// E6: eine Reserve-Frage überall
	assert.doesNotMatch(page, /Wdh in Reserve\?/);
	assert.equal(page.match(/title="[^"]*Satz \{[^}]+\}: \{RIR_ASK\}"/g).length, 3);
	assert.match(read('src/lib/SetDetailSheet.svelte'), /<RirPicker title=\{RIR_ASK\}/);
	// E14: eine Zeile „Gleich: …“ im Pausen-Panel, im Lauf und im Vorlauf
	assert.match(page, /\{:else if restNextName\}<p class="rnext" class:sr-only=\{restNextShown\}>Gleich: <b>\{restNextName\}<\/b><\/p>\{\/if\}/);
	assert.doesNotMatch(page, /<p class="rnext">Weiter mit/);
	// G1: weggelassene Haken auf Karte, Übersicht und im Abschluss mit demselben Wort
	assert.doesNotMatch(page.replace(/\/\/[^\n]*|<!--[^]*?-->/g, ''), />nicht gemacht<|} nicht gemacht`|: nicht gemacht</);
	assert.ok(page.match(/WORD_NOT_DONE/g).length >= 5);
	// C1: Übung und Block lassen sich beide weglassen, wenn beides geht
	assert.doesNotMatch(more, /\{:else if canDrop\}/);
	assert.ok(more.indexOf('{#if canDrop}') < more.indexOf('{#if blockSkip}'));
	// C7: Verlauf ohne zweites Argument, ein Warntext für Übung, Menü und Block
	assert.match(more, /onclick=\{\(\) => onhistory\(\)\}/);
	assert.match(page, /onhistory=\{\(\) => openHistory\(moreView\)\}/);
	assert.equal(page.match(/fällt heute weg/g).length, 1);
	assert.match(page, /text=\{prepWarnText\(sb\.name\)\}/);
	// Prüfung 23. 12. 2026 (E-009): eine einzelne Übung warnt mit eigenem Satz, der Blocktext nur, wenn der ganze Block wegfällt
	assert.match(page, /prepWarn=\{moreView && prepItem\(moreView\) \? prepItemWarn\(moreView\) : ''\}/);
	assert.match(page, /text=\{prepItemWarn\(it\)\}/);
	// C3: kein toter Code und keine toten Regeln mehr
	assert.doesNotMatch(page, /dh\.hint|\{@const dh /);
	assert.doesNotMatch(page, /^\t\.(badge|tap|danger|block|addkg|unit|stepper|lbl|grpnext) \{/m);
	assert.doesNotMatch(page, /header\.bar \.sub|\.endhead/);
	// „z. B.“ mit geschütztem Leerzeichen, Haltezeit mit geschütztem Leerzeichen
	assert.match(page, /placeholder="z\.&nbsp;B\. /);
	assert.match(page, /\$\{it\.hold\}\\u00a0s halten/);
});
