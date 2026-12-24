import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UNDO_MS, UNDO_SET_MS, stamp, expired, remaining, admit } from '../../src/lib/undoClock.js';
import { routineLabel } from '../../src/lib/routineName.js';
import { unit, times } from '../../src/lib/format.js';
import { netOnly, loadRefUnit, sinceText, WORD_LATER, WORD_SKIP_TODAY, WORD_NOT_DONE } from '../../src/lib/words.js';
import { liveState, lastInput, canStart, blockedLabel, FORGOTTEN_MS } from '../../src/lib/liveGate.js';
import { suspiciousSet, checkText } from '../../src/lib/suspicious.js';
import { startHints, bottomBars } from '../../src/lib/priority.js';
import { rangeError, rangeText, notSaved, missingText, submitState, parseNum, RANGES } from '../../src/lib/fieldCheck.js';

// Gemeinsame Muster M-01 bis M-14 aus dem Lösungskatalog „Bedienung“ (Paket B0, 15. 12. 2026).
const NB = ' ';
const SRC = new URL('../../src', import.meta.url).pathname;
const files = (ext) => readdirSync(SRC, { recursive: true }).filter((f) => ext.some((e) => f.endsWith(e)) && !f.includes('components/ui')).map((f) => join(SRC, f));
const read = (f) => readFileSync(f, 'utf8');
const strip = (src) => src.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

test('M-01: Frist nach Uhrzeit, 5 s bzw. 30 s, abgelaufen = weg', () => {
	assert.equal(UNDO_MS, 5000);
	assert.equal(UNDO_SET_MS, 30000);
	const t = stamp({ text: 'x', undo: () => {} }, 1000);
	assert.deepEqual([t.at, t.until, t.ms, t.kind], [1000, 6000, 5000, 'undo']);
	assert.equal(expired(t, 5999), false);
	assert.equal(expired(t, 6000), true);
	// 3 min im Hintergrund: beim Zurückkommen abgelaufen, keine Restzeit
	assert.equal(remaining(t, 1000 + 180000), 0);
	const set = stamp({ text: 'Satz', ms: UNDO_SET_MS }, 0);
	assert.equal(expired(set, 20000), false);
	assert.equal(expired(set, 30000), true);
});

test('M-07: ein Hinweisplatz, Rückgängig vor „prüfen“ vor Bestwert', () => {
	const undo = stamp({ kind: 'undo' }, 0);
	const check = stamp({ kind: 'check' }, 0);
	assert.equal(admit(null, { kind: 'record' }), 'show');
	assert.equal(admit(undo, { kind: 'undo' }, { now: 1 }), 'show'); // ein neuer ersetzt den alten
	assert.equal(admit(undo, { kind: 'check' }, { now: 1 }), 'queue');
	assert.equal(admit(undo, { kind: 'record' }, { now: 1 }), 'drop');
	assert.equal(admit(check, { kind: 'undo' }, { now: 1 }), 'show');
	assert.equal(admit(undo, { kind: 'check' }, { now: 6000 }), 'show'); // abgelaufen
	assert.equal(admit(null, { kind: 'record' }, { waiting: { kind: 'check' } }), 'drop');
	assert.deepEqual(startHints(['welcome_back', 'missed', 'unlock']), { first: 'unlock', rest: ['missed', 'welcome_back'], moreText: 'Noch 2 Hinweise' });
	assert.equal(startHints(['start_plan']).moreText, '');
	assert.deepEqual(startHints(['away', 'media_missing', 'missed']), { first: 'missed', rest: ['media_missing', 'away'], moreText: 'Noch 2 Hinweise' }); // Bilder für heute nach „ausgefallen“, vor „länger nicht da“
	assert.deepEqual(startHints(['month_review', 'welcome_back']), { first: 'welcome_back', rest: ['month_review'], moreText: 'Noch 1 Hinweis' });
	assert.deepEqual(bottomBars({ undo: true, upload: true, live: true, banner: true }, { start: true }), ['undo', 'upload']);
	assert.deepEqual(bottomBars({ undo: true, upload: true, live: true, banner: true }), ['undo', 'upload', 'live']);
	assert.deepEqual(bottomBars({ live: true, banner: true }), ['live', 'banner']);
	assert.deepEqual(bottomBars({ live: true }, { start: true }), []);
});

test('M-13: Routinenname im Satz – „· Kraft“ statt „· Krafttag“, ohne Art, wenn sie schon im Satz steht', () => {
	assert.equal(routineLabel('Ganzkörper · Krafttag'), 'Ganzkörper · Kraft');
	assert.equal(routineLabel('Mittwoch · Ausdauertag'), 'Mittwoch · Ausdauer');
	assert.equal(routineLabel('Ganzkörper · Krafttag', { kind: false }), 'Ganzkörper');
	assert.equal(routineLabel('Krafttag'), 'Kraft');
	assert.equal(routineLabel('Beine'), 'Beine');
	assert.equal(routineLabel('Mittwoch · Ausdauer'), 'Mittwoch · Ausdauer');
	// schon kurze Endung fällt mit { kind: false } ebenso weg; { day } streicht den Wochentag, der daneben steht
	assert.equal(routineLabel('Mittwoch · Ausdauer', { kind: false }), 'Mittwoch');
	assert.equal(routineLabel('Mittwoch · Ausdauer', { kind: false, day: 'Mittwoch' }), '');
	assert.equal(routineLabel('Mittwoch · Ausdauer', { kind: false, day: 'Montag' }), 'Mittwoch');
	assert.equal(routineLabel('Ganzkörper · Rücken', { kind: false, day: 'Montag' }), 'Ganzkörper · Rücken');
	assert.equal(routineLabel('Ausdauer', { kind: false }), 'Ausdauer');
});

test('M-13: dieselben Fälle wie RoutineLabel in Go (backend/push/testdata/routine_labels.json)', () => {
	const cases = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/routine_labels.json', import.meta.url), 'utf8'));
	assert.ok(cases.length >= 10);
	for (const c of cases) {
		const opts = {};
		if (c.kind === false) opts.kind = false;
		if (c.day) opts.day = c.day;
		assert.equal(routineLabel(c.name, opts), c.want, JSON.stringify(c));
	}
});

test('Zahl und Einheit bleiben zusammen (L-V21-Helfer)', () => {
	assert.equal(unit(76, 'min'), `76${NB}min`);
	assert.equal(unit(308, 'kcal', { approx: true }), `≈${NB}308${NB}kcal`);
	assert.equal(unit(62.5, 'kg'), `62,5${NB}kg`);
	assert.equal(unit(16, 'kg je Hantel'), `16${NB}kg${NB}je${NB}Hantel`);
	assert.equal(times(2, 'Kraft'), `2×${NB}Kraft`);
});

test('M-06, M-08, M-09, M-02: gemeinsame Wörter', () => {
	assert.equal(netOnly('Löschen'), 'Löschen geht nur mit Netz.');
	assert.equal(netOnly('Kopieren und Löschen', true), 'Kopieren und Löschen gehen nur mit Netz.');
	assert.equal(loadRefUnit('per_dumbbell'), 'kg je Hantel');
	assert.equal(loadRefUnit('assist'), 'kg Gegengewicht');
	assert.equal(loadRefUnit('?'), 'kg');
	assert.deepEqual([WORD_LATER, WORD_SKIP_TODAY, WORD_NOT_DONE], ['Später', 'Heute weglassen', 'nicht gemacht']);
	assert.equal(sinceText(12), 'seit 0:12');
	assert.equal(sinceText(75), 'seit 1:15');
	for (const f of files(['.js', '.svelte'])) assert.doesNotMatch(strip(read(f)), /je Hand\b/, f);
});

test('M-11: laufende Einheit sperrt den zweiten Start, nach 3 h gilt sie als vergessen', () => {
	const start = '2026-12-15T10:00:00Z';
	assert.equal(liveState(null), 'none');
	assert.equal(canStart(null), true);
	assert.equal(canStart({ startedAt: start }), false);
	const s = { startedAt: start, touched: Date.parse('2026-12-15T11:00:00Z') };
	assert.equal(lastInput(s), Date.parse('2026-12-15T11:00:00Z'));
	assert.equal(liveState(s, Date.parse('2026-12-15T13:59:00Z')), 'running');
	assert.equal(liveState(s, Date.parse('2026-12-15T14:01:00Z')), 'forgotten');
	assert.equal(FORGOTTEN_MS, 3 * 3600 * 1000);
	// ohne Zeitstempel: Beginn plus Planlänge
	assert.equal(lastInput({ startedAt: start, plan: { minutes: 60 } }), Date.parse('2026-12-15T11:00:00Z'));
	assert.equal(blockedLabel('Ganzkörper'), 'Ganzkörper – Erst die laufende Einheit beenden');
});

test('M-12: auffällige Sätze (Sprung, Wdh, 0 kg) werden markiert, Zusatzgewicht nicht', () => {
	assert.deepEqual(suspiciousSet({ kg: 32, reps: 10 }, { lastKg: 16 }).kind, 'up');
	assert.deepEqual(suspiciousSet({ kg: 9, reps: 10 }, { lastKg: 16 }).kind, 'down');
	assert.equal(suspiciousSet({ kg: 18, reps: 10 }, { lastKg: 16, maxReps: 12 }), null);
	assert.equal(suspiciousSet({ kg: 18, reps: 25 }, { lastKg: 16, maxReps: 12 }).kind, 'reps');
	assert.equal(suspiciousSet({ kg: 10, reps: 26 }, { range: '12–15' }).kind, 'reps');
	assert.equal(suspiciousSet({ kg: 10, reps: 25 }, { range: '12–15' }), null);
	assert.equal(suspiciousSet({ kg: 0, reps: 10 }, { loadRef: 'per_dumbbell' }).kind, 'nokg');
	assert.equal(suspiciousSet({ kg: 0, reps: 10 }, { loadRef: 'added' }), null);
	assert.equal(suspiciousSet({ kg: 0, reps: 10 }, { tracking: 'bodyweight' }), null);
	assert.equal(checkText({ kind: 'up' }, { kg: 32, unit: 'kg je Hantel' }), `32${NB}kg${NB}je${NB}Hantel prüfen`);
	assert.equal(checkText({ kind: 'nokg' }), 'ohne Gewicht · prüfen');
});

test('G08: Feldprüfung nennt Feld und Bereich, Hauptknopf nach der Mischregel', () => {
	assert.equal(rangeText(RANGES.bodyKg), `Körpergewicht 30–250${NB}kg`);
	assert.equal(rangeError('300', 'bodyKg'), `Körpergewicht 30–250${NB}kg`);
	assert.equal(rangeError('80,5', 'bodyKg'), '');
	assert.equal(rangeError('', 'bodyKg'), '');
	assert.equal(rangeError('', 'bodyKg', { required: true }), `Körpergewicht 30–250${NB}kg`);
	assert.equal(rangeError('1200', 'setKg'), `Satzgewicht 0–1000${NB}kg`);
	assert.equal(rangeError('abc', 'pulse'), `Puls 30–230${NB}/min`);
	assert.equal(notSaved('pulse'), `Puls nicht gespeichert: außerhalb 30–230${NB}/min`);
	assert.equal(rangeText(RANGES.minutes), 'Minuten 1–180');
	assert.ok(Number.isNaN(parseNum('x')));
	assert.deepEqual([missingText(0), missingText(1), missingText(2)], ['', '1 Angabe fehlt', '2 Angaben fehlen']);
	assert.deepEqual(submitState({ missing: 2 }), { disabled: false, reason: '' });
	assert.deepEqual(submitState({ missing: 1, singleChoice: true, reason: 'Wähle einen Tag.' }), { disabled: true, reason: 'Wähle einen Tag.' });
});

test('M-14: kein Knopf beginnt mit „Ja, …“ (außer Antworten auf echte Ja/Nein-Fragen im Trainingsprofil)', () => {
	const bad = [];
	for (const f of files(['.svelte'])) {
		const src = strip(read(f));
		for (const m of src.matchAll(/(?:confirmLabel=["{']+|<button[^>]*>(?:\s*<[^>]+>)*\s*)(Ja, [^<"'}]*)/g)) if (!/^Ja, ist geklärt/.test(m[1])) bad.push(`${f}: ${m[1]}`);
	}
	assert.deepEqual(bad, []);
	assert.match(read(join(SRC, 'lib/ConfirmSheet.svelte')), /close=\{false\}/);
});

test('M-05/G37: Sheet-Kopf mit × „Schließen“, Zurück links, Rückfrage im selben Sheet', () => {
	const bs = read(join(SRC, 'lib/BottomSheet.svelte'));
	assert.match(bs, /aria-label="Schließen"/);
	assert.match(bs, /Änderungen verwerfen\?/);
	assert.match(bs, /class="secondary bs-keep".*\{WORD_KEEP_EDITING\}/); // Rahmenknopf wie in ConfirmSheet (K-008)
	assert.match(bs, /Deine Eingaben sind noch nicht gespeichert\./);
	assert.match(bs, /ChevronLeft/);
	assert.doesNotMatch(strip(bs), /ConfirmSheet/); // keine gestapelten Sheets
	// kein zweiter reiner Ausgang „Schließen“ im Fuß eines Sheets
	for (const f of files(['.svelte'])) assert.doesNotMatch(strip(read(f)), />Schließen<\/button>/, f);
});

test('M-05 (Landkarte 19. 12. 2026): Sheets mit Eingaben haben einen Ausgang (×), kein zusätzliches „Abbrechen“', () => {
	// `cancel` am BottomSheet nutzt kein Sheet mehr; Fuß-„Abbrechen“ neben dem × gibt es in diesen Sheets nicht
	for (const f of files(['.svelte'])) assert.doesNotMatch(strip(read(f)), /<BottomSheet[^>]*\scancel[\s=>]/, f);
	for (const f of ['lib/RestrictionSheet.svelte', 'lib/BudgetSheet.svelte', 'lib/DropSheet.svelte', 'lib/ExerciseForm.svelte', 'routes/einheit/PlusSheet.svelte']) {
		assert.doesNotMatch(strip(read(join(SRC, f))), />Abbrechen</, f);
	}
	// die Rückfrage „Änderungen verwerfen?“ bleibt (dirty)
	assert.match(read(join(SRC, 'lib/RestrictionSheet.svelte')), /\{dirty\}/);
	// Gegenprüfung 19. 12. 2026: kein Sheet zeigt „Abbrechen“ neben dem ×. Ein Sheet mit „Abbrechen“ im Inhalt (Rückfrage
	// als Zustand im Sheet) blendet das × aus (`close={false}` bzw. `close={!delAsk}` u. Ä.); der Prop `cancel` ist weg.
	const bs = read(join(SRC, 'lib/BottomSheet.svelte'));
	assert.doesNotMatch(bs, /oncancel|bs-cancel|cancel = false/);
	const sheets = (src) => {
		const out = [];
		for (let i = src.indexOf('<BottomSheet'); i >= 0; i = src.indexOf('<BottomSheet', i + 1)) {
			let j = i + 12;
			for (let d = 0; j < src.length; j++) {
				if (src[j] === '{') d++;
				else if (src[j] === '}') d--;
				else if (src[j] === '>' && d === 0) break;
			}
			const end = src.indexOf('</BottomSheet>', j);
			out.push({ attrs: src.slice(i, j), body: src.slice(j + 1, end < 0 ? j + 1 : end) });
		}
		return out;
	};
	const bad = [];
	for (const f of files(['.svelte'])) {
		for (const { attrs, body } of sheets(strip(read(f)))) {
			if (!/\sclose=/.test(attrs) && />[^<>{}]*Abbrechen[^<>]*</.test(body)) bad.push(`${f}: ${attrs.slice(0, 80)}`);
		}
	}
	assert.deepEqual(bad, []);
});

test('M-03/L-T00: Info-Knopf mit „Info:“/„Warum:“, Blase mit Kurztitel, Schrift über Token', () => {
	const ib = read(join(SRC, 'lib/InfoButton.svelte'));
	assert.match(ib, /kind === 'info' \? 'Info' : 'Warum'/);
	assert.match(ib, /addEventListener\('click', outside\)/);
	const css = read(join(SRC, 'app.css'));
	assert.match(css, /\.tl-bubble \{[^}]*var\(--fs-md\)/);
	assert.match(css, /\.tl-bubble-title/);
	assert.doesNotMatch(strip(read(join(SRC, 'lib/WhySheet.svelte'))) + strip(read(join(SRC, 'lib/WhyContent.svelte'))), /Fertig/);
});

test('Texte B0: Pflichthinweis, Sheet-Titel, Meldung, Code, Monatsaufgabe', () => {
	for (const f of files(['.svelte', '.js'])) assert.doesNotMatch(strip(read(f)), /Allgemeine Hinweise, nicht fachlich geprüft/, f);
	assert.match(read(join(SRC, 'lib/ExerciseInfo.svelte')), /Allgemeines Trainingswissen, nicht fachlich geprüft\. Im Zweifel mit dem Behandlungsteam klären\./);
	assert.match(read(join(SRC, 'lib/BudgetSheet.svelte')), /title="Wie viel Zeit hast du\?"/);
	assert.doesNotMatch(strip(read(join(SRC, 'lib/MonthSheet.svelte'))) + strip(read(join(SRC, 'lib/monthTask.js'))), /Krafttraining/);
	assert.match(read(join(SRC, 'routes/registrieren/+page.svelte')), /Code aus deiner Einladung eingeben\./);
});

test('L-T06/L-T12: Text-Migrationen im Mock; Hilfetext „warm“ ohne Gedankenstrich, down stellt ihn wieder her', async () => {
	const { loadSeed, fakeApp, runMigration } = await import('../helpers/seed.js');
	const out = loadSeed();
	const geraet = () => { const h = out.exercises.find((e) => e.key === 'warm').help; return (typeof h === 'string' ? JSON.parse(h) : h).geraet; };
	assert.equal(geraet(), 'Crosstrainer, Fahrrad-Ergometer oder Laufband, was gerade frei ist.');
	assert.equal(out.exercises.find((e) => e.key === 'z2').hint, 'Locker: Du kannst noch in ganzen Sätzen sprechen');
	runMigration('1798646400_texts_help_punct.js', fakeApp(out), { down: true });
	assert.equal(geraet(), 'Crosstrainer, Fahrrad-Ergometer oder Laufband – was gerade frei ist.');
});

test('Gegenprüfung 19. 12. 2026: Routinenname ohne Art nur mit Tag und Ersatz, Drop-Satz und Picker-Formular fragen nach', () => {
	// `routineLabel(…, { kind: false })` ohne `day` zeigt bei „Mittwoch · Ausdauer“ nur „Mittwoch“: nur mit Tag und mit
	// der Art als Ersatz (`|| KIND…`) erlaubt
	const bad = [];
	for (const f of files(['.svelte', '.js'])) {
		for (const m of strip(read(f)).matchAll(/routineLabel\([^)]*\{ kind: false(?![^}]*day)[^}]*\}\)/g)) bad.push(`${f}: ${m[0]}`);
	}
	assert.deepEqual(bad, []);
	assert.match(read(join(SRC, 'lib/DropForm.svelte')), /dirty = \$bindable\(false\)/);
	assert.match(read(join(SRC, 'lib/DropSheet.svelte')), /<BottomSheet \{open\} \{onclose\} dirty=/);
	assert.match(read(join(SRC, 'routes/einheit/PlusSheet.svelte')), /<BottomSheet \{open\} \{onclose\} dirty=/);
	assert.match(read(join(SRC, 'lib/ExercisePicker.svelte')), /dirty=\{!!editing && formDirty\} backAsks=/);
});
