import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { effortText, rirLabel } from '../../src/lib/sets.js';
import { historyLine } from '../../src/lib/exNotes.js';
import { startSource } from '../helpers/startSource.js';
import { einheitSource } from '../helpers/einheitSource.js';
import { editSource } from '../helpers/editSource.js';
import { settingsSource } from '../helpers/settingsSource.js';

// Einfach & Onboarding E1: Wortliste (eine Sache, ein Wort), Schulter-Beschriftung, Dubletten in der Einheit.
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const einheit = einheitSource();
const edit = editSource();

test('Wortliste: „2 in Reserve“ auf Satzknöpfen und im Verlauf, die CSV-Spalte „RIR“ bleibt bei rirLabel', () => {
	assert.equal(effortText({ rpe: 8 }), '2 in Reserve');
	assert.equal(historyLine([{ kg: 60, reps: 12, rpe: 6 }]), '60\u00a0kg\u00a0×\u00a012 (4+ in Reserve)');
	assert.equal(rirLabel(8), '2');
	assert.match(read('src/lib/stats.js'), /rirLabel\(s\.rpe\)/);
	// Erklärung nur auf Ebene 2, mit Quelle [13] Helms 2016
	const rir = read('src/lib/RirPicker.svelte');
	assert.match(rir, /summary="Was heißt das\?"/);
	assert.match(rir, /englisch RIR\).*\[13\]/s);
});

test('Wortliste (7. 12. 2026): ein Topf „Ausdauer“, „Kraft“, „Sonstige Aktivitäten“ – kein „Weiteres Cardio“, „Weitere Einheiten“, „Ausdauer zusammen“', () => {
	const chart = read('src/lib/WeekChart.svelte');
	assert.doesNotMatch(chart, /Aufwärmen/);
	assert.match(chart, /<i class="sw z2"><\/i>Ausdauer</);
	assert.match(chart, /Ausdauer: \$\{k\.zone2\} von \$\{k\.soll\}\\u00a0min/);
	assert.match(chart, /davon sonstige Aktivitäten: \{k\.outside\}&nbsp;min/);
	const auswertung = read('src/routes/verlauf/+page.svelte');
	assert.match(read('src/lib/WeekTable.svelte'), /<th>KW<\/th><th>Kraft<\/th><th>Ausdauer<\/th><th>Last<\/th>/);
	assert.match(auswertung, /label: 'Kraft', value/);
	assert.match(auswertung, /label: 'Ausdauer', value/);
	assert.match(auswertung, /min sonstige Aktivitäten/);
	const activity = read('src/routes/koerper/aktivitaet/+page.svelte'); // A45: auch die Erklärung bei den Aktivitäten
	const strip = (src) => src.replace(/<style[\s\S]*<\/style>/, '').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
	for (const src of [auswertung, chart, activity]) {
		assert.doesNotMatch(strip(src), /Summe/);
		assert.doesNotMatch(strip(src), /Weiteres Cardio|Weitere Einheiten|Ausdauer zusammen|Zone 2|Zone&nbsp;2/);
	}
	assert.match(activity, /zählen zur Ausdauer und zum Soll/);
	const start = startSource();
	assert.doesNotMatch(start, />Extra</);
	// Satzzeile der Woche (V12 b): nur Kraft und Ausdauer
	assert.match(start, /weekLine\(week\)/);
	assert.doesNotMatch(read('src/lib/today.js'), /'weitere Einheit'/);
});

test('Wortliste: „Anstrengung 7/10“ in Listen, Abschluss und Bearbeiten', () => {
	// Start zeigt seit E3 neu (V12 b) nur noch „Zuletzt“ als eine Zeile ohne Anstrengung; die Liste behält sie
	assert.doesNotMatch(startSource(), /Anstrengung/);
	assert.match(read('src/lib/SessionList.svelte'), /`Anstrengung \$\{r\.rpe\}\/10`/);
	// Abschluss 19. 12. 2026: ein Regler (EffortField) in Abschluss und Bearbeiten, Wert „7/10 · <Wort>“
	const effort = read('src/lib/EffortField.svelte');
	assert.match(effort, /`Anstrengung \$\{v\}\/10 · \$\{rpeLabel\(v\)\}`/);
	assert.match(einheit, /<EffortField bind:value=\{s\.fin\.rpe\}/);
	assert.match(edit, /<EffortField bind:value=\{form\.rpe\}/);
});

test('Schulter: eine Beschriftung mit Skala und Info-Knopf (N10) in Abschluss und Bearbeiten, Listen unverändert', () => {
	const field = read('src/lib/ShoulderField.svelte');
	assert.match(field, /Schulter \(0 = keine, 10 = stark\)/);
	assert.match(field, /<InfoButton label="Warum: Schulter" controls=/);
	assert.match(field, /class="tl-bubble[^"]*"/);
	assert.doesNotMatch(field, /<Disclosure|>Warum\?</); // kein sichtbares „Warum?“ mehr
	// Regler statt Knopfraster (19. 12. 2026), benannt mit der sichtbaren Beschriftung
	assert.match(field, /<span class="sh-lbl" id="\{uid\}-lbl">/);
	assert.match(field, /<ScaleSlider bind:value min=\{0\} max=\{10\} label="Schulter \(0 = keine, 10 = stark\)"/);
	assert.match(field, /Keine Diagnose\./);
	for (const [name, src] of [['Abschluss', einheit], ['Bearbeiten', edit]]) {
		assert.match(src, /\{#if [^}]*\}<ShoulderField bind:value=/, name); // nur mit Schulter im Profil (19. 12. 2026)
		assert.doesNotMatch(src, /Schulter heute|' \/ 10'/, name);
	}
	assert.match(read('src/lib/SessionList.svelte'), /`Schulter \$\{r\.shoulder\}`/); // „nicht angegeben“ fehlt in der Zeile (UX-Prüfung E2)
	assert.match(startSource(), /`Schulter \$\{last\.shoulder\}`/);
	assert.match(field, /Noch offen\. Zum Angeben antippen oder schieben\./); // startet leer (UX-Prüfung E2) // Zeile „Zuletzt“ behält den Schulterwert
});

test('Dubletten in der Einheit: kein Schrittzähler im Kopf, Übersicht ohne doppelten Bereichsnamen', () => {
	assert.doesNotMatch(einheit, /`Schritt \$\{stepIdx \+ 1\}/);
	assert.match(einheit, /aria-label="\{stepIdx \+ 1\}\/\{steps\.length\} Übersicht: Schritt \{stepIdx \+ 1\} von \{steps\.length\}"/);
	// ruhige Einheit (18. 12. 2026): die Zeile unter dem Titel nennt den Bereich nur, wenn er nicht schon der Titel ist
	assert.match(einheit, /crumbName\(cur, head\)/);
	// Übersicht wie Skizze komplett-10: kurze Namen, Stand rechts, keine Bereichszeile mehr
	assert.match(einheit, /status = n \|\| done \? `\$\{n\} von/);
	// Hinweise stehen nicht mehr als Text auf der Karte (Block hinter dem i, Übung im ⋯): keine Dublette möglich
	assert.doesNotMatch(einheit, /class="bhint"/);
});

test('Nachtragen/Bearbeiten: Fehler erst nach Versuch bzw. Verlassen, Datum und Dauer sofort', () => {
	assert.match(edit, /const show = \(k\) => \(tried \|\| left\[k\] \|\| LIVE\.includes\(k\)\) && errors\[k\];/);
	assert.match(edit, /const LIVE = \['started', 'duration_min'\];/);
	assert.match(edit, /<main onfocusout=\{leave\}>/);
	assert.equal(edit.match(/if \(!valid\) return showFirstError\(\);/g)?.length, 2); // Nachtragen und Bearbeiten
	for (const k of ['sec', 'kg', 'reps']) assert.match(edit, new RegExp(`data-field=\\{\`${k}\\.\\$\\{i\\}\\.\\$\\{j\\}\`\\}`), k);
});

test('Rückgängig-Hinweis: über der Oberkante eines offenen Sheets, nie unter der Statusleiste', () => {
	const toast = read('src/lib/UndoToast.svelte');
	assert.match(toast, /\[data-slot="sheet-content"\]\[data-state="open"\]/);
	assert.match(toast, /\.toast\.over \{ bottom: min\(var\(--toast-lift\), calc\(100dvh - env\(safe-area-inset-top\)/);
	assert.match(toast, /pointer-events: auto/);
});

test('Wortliste: „mit dem Behandlungsteam klären“ statt „Arzt oder Physio“ (A34)', async () => {
	const { readdirSync } = await import('node:fs');
	const files = (dir) => readdirSync(new URL(`../../${dir}`, import.meta.url), { withFileTypes: true, recursive: true })
		.filter((d) => d.isFile() && /\.(js|svelte)$/.test(d.name))
		.map((d) => `${d.parentPath ?? d.path}/${d.name}`);
	for (const f of files('src')) {
		if (f.endsWith('sources.js')) continue; // Titel der Quellen
		const src = readFileSync(f, 'utf8');
		assert.doesNotMatch(src, /Arzt oder Physio|Physio oder Trainer/, f);
	}
	assert.match(read('src/lib/tips.js'), /Bei anhaltenden Beschwerden mit dem Behandlungsteam klären\./);
});

// Korrektur B2: Wortliste und Datumsschreibweise in den Oberflächentexten (Kommentare zählen nicht)
const sourceFiles = async () => {
	const { readdirSync } = await import('node:fs');
	return readdirSync(new URL('../../src', import.meta.url), { withFileTypes: true, recursive: true })
		.filter((d) => d.isFile() && /\.(js|svelte)$/.test(d.name) && !d.name.endsWith('.data.js'))
		.map((d) => `${d.parentPath ?? d.path}/${d.name}`);
};
const withoutComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');

// Gegenprüfung 19. 12. 2026: zwischen Zahl und Einheit ein geschütztes Leerzeichen, auch in Mitteilungen; das CSV
// behält normale Leerzeichen (Tabellenprogramme), Stepper-Attribute wie `min={1}` sind keine Einheit.
const UNIT_SPACE = /\} (min|kg|km|kcal|cm|Wdh)\b(?![=-])/g;
const UNIT_SPACE_ALLOW = {
	// Datei (relativ zu src/) → Grund
	'lib/csv.js': 'CSV-Export, normale Leerzeichen für Tabellenprogramme'
};
test('Zahl und Einheit: `${…} min`, `{…} kg` usw. nie mit normalem Leerzeichen (Gegenprüfung 19. 12. 2026)', async () => {
	const bad = [];
	for (const f of await sourceFiles()) {
		const rel = f.slice(f.indexOf('/src/') + 5);
		if (UNIT_SPACE_ALLOW[rel]) continue;
		const src = withoutComments(readFileSync(f, 'utf8'));
		for (const m of src.matchAll(UNIT_SPACE)) bad.push(`${rel}: …${src.slice(Math.max(0, m.index - 30), m.index + 6)}`);
	}
	assert.deepEqual(bad, []);
});

test('Wortliste: „Mitteilungen“, „Wochenplan“, „Datum und Startzeit“, Schulter „0 = keine, 10 = stark“ (B21)', async () => {
	for (const f of await sourceFiles()) {
		const src = withoutComments(readFileSync(f, 'utf8'));
		assert.doesNotMatch(src, /Benachrichtigung|Trainingsplan|Datum und Uhrzeit|keine Beschwerden|im Verlauf unter „Körper“/, f);
	}
});

test('Datum: Tag und Monat ohne führende Null und ohne Leerzeichen (B19)', async () => {
	for (const f of await sourceFiles()) {
		// einzige Ausnahme: das CSV behält zweistellige Werte (`csvDate` in stats.js)
		const src = withoutComments(readFileSync(f, 'utf8')).split('\n').filter((l) => !/const csvDate = /.test(l)).join('\n');
		assert.doesNotMatch(src, /(day|month): ['"]2-digit['"]/, f);
		assert.doesNotMatch(src, /getDate\(\)\}\. \$\{|\$\{d\}\. \$\{m\}\. /, f);
		// von Hand gebaute Daten mit führender Null („07.12.“): auf zwei Stellen aufgefüllt, dann ein Punkt
		assert.doesNotMatch(src, /padStart\(2, '0'\)\}\.|\bpad\((?:[^()]|\([^)]*\))*\)\}\./, f);
		// feste Daten in Texten ebenso („4.12.2026“, nicht „4. 12. 2026“)
		assert.doesNotMatch(src, /\b\d{1,2}\. \d{1,2}\. \d{4}\b/, f);
	}
});

test('L-Z21: ein Wort für eine Sache in Profil, Onboarding und Mitteilungen', () => {
	const files = ['src/routes/einstellungen/+page.svelte', 'src/routes/einstellungen/ProfileSettings.svelte', 'src/routes/einstellungen/PulseSettings.svelte', 'src/routes/einstellungen/GearSettings.svelte', 'src/routes/einstellungen/NotifySettings.svelte', 'src/routes/einstellungen/training/+page.svelte', 'src/routes/willkommen/+page.svelte', 'src/lib/coach.js', 'src/lib/suggest.js', 'src/lib/notifyText.js', '../backend/push/texts.go'];
	for (const f of files) {
		const src = read(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
		assert.doesNotMatch(src, /Trainingserinnerung|Trainings-kcal|An Trainingstagen|außerhalb des Trainings|'Ober\/Unter|dein Training ruft|vor intensivem Training/, f);
	}
	assert.match(read('src/lib/coach.js'), /label: 'Ober-\/\\u200bUnterkörper'/);
	assert.match(read('src/routes/willkommen/+page.svelte'), /label: 'Ober-\/Unterkörper'/);
	assert.match(settingsSource(), /'Erinnerung an die Einheit'/);
});

test('L-T17/L-T83: Zeile „Als Nächstes“ mit Tag einmal, Uhrzeit immer zweistellig (Lukas 20. 12. 2026), Titel ohne „Krafttag“', async () => {
	const { nextLine } = await import('../../src/lib/today.js');
	assert.equal(nextLine({ entry: { time: '08:00' }, routine: { name: 'Mittwoch · Ausdauertag' }, label: 'Mi 08:00' }), 'Mi 08:00 · Ausdauer');
	assert.equal(nextLine({ entry: { time: '16:00' }, routine: { name: 'Ganzkörper · Krafttag' }, label: 'Morgen 16:00' }), 'morgen 16:00 · Ganzkörper · Kraft');
	assert.equal(nextLine({ entry: {}, routine: { name: 'Ausdauertag' }, label: 'Mi ' }), 'Mi · Ausdauer');
	assert.ok(read('src/lib/SessionSummary.svelte').includes('<Dots text={`${routineLabel(sum.name)} · ${date}`} />'));
});

test('L-G03: Zurückkommen frischt die Anmeldung auf und lädt hoch; abgelaufen mit wartenden Einheiten ein Satz', async () => {
	const layout = read('src/routes/+layout.svelte');
	assert.match(layout, /const r = await refreshAuth\(\);/);
	assert.match(layout, /if \(r === 'ok'\) \{ flush\(\); syncUserFields\(\); runDueDeletes\(\); /);
	assert.match(layout, /r === 'expired' && !live\.s/);
	const start = startSource();
	assert.match(start, /title=\{expiredTitle\(outbox\.length\)\} text="Neu anmelden, dann lädt die App sie hoch\."/);
	const { expiredTitle } = await import('../../src/lib/account.js');
	assert.equal(expiredTitle(1), 'Anmeldung abgelaufen · 1 Einheit wartet');
	assert.equal(expiredTitle(2), 'Anmeldung abgelaufen · 2 Einheiten warten');
});

// Landkarte 19. 12. 2026: auch feste Zahlen („1–3 Wdh“, „150 min“, „−15 s“, „40–59 %“) und Endungen in Bedingungen
// („' s'“) mit geschütztem Leerzeichen, in Skript-Texten `\u00a0`, im Markup `&nbsp;`. Nicht geprüft: Kommentare, CSS,
// CSV (`lib/csv.js`), Rechnungen wie `x % 7` (Ziffer danach) und Attribute wie `min={1}`.
const blank = (m) => m.replace(/[^\n]/g, ' ');
const codeOnly = (src) => src.replace(/<style[\s\S]*?<\/style>/g, blank).replace(/\/\*[\s\S]*?\*\//g, blank).replace(/<!--[\s\S]*?-->/g, blank)
	.replace(/^[ \t]*\/\/.*$/gm, blank).replace(/[ \t]\/\/ .*$/gm, blank);
const UNITS = 'min|kg|km|kcal|cm|Wdh|s|m|h|W|%|km\\/h|bpm';
const FIXED_UNIT = [
	new RegExp(`\\d (${UNITS})(?![\\w=\\-])(?! ?\\d)`, 'g'), // feste Zahl: „150 min“
	new RegExp(`\\} (${UNITS})(?![\\w=\\-])(?! ?\\d)`, 'g'), // Ausdruck: „{p} %“
	new RegExp(`['"\`] (${UNITS})(?=['"\`\\s.,)])`, 'g') // Endung als eigener Text: „' s'“
];
const FIXED_UNIT_ALLOW = {
	// Datei (relativ zu src/) → Grund
	'lib/csv.js': 'CSV-Export, normale Leerzeichen für Tabellenprogramme'
};
test('Zahl und Einheit: auch feste Zahlen und Endungen mit geschütztem Leerzeichen (Landkarte 19. 12. 2026)', async () => {
	const bad = [];
	for (const f of await sourceFiles()) {
		const rel = f.slice(f.indexOf('/src/') + 5);
		if (FIXED_UNIT_ALLOW[rel]) continue;
		const src = codeOnly(readFileSync(f, 'utf8'));
		for (const re of FIXED_UNIT) for (const m of src.matchAll(re)) bad.push(`${rel}: …${src.slice(Math.max(0, m.index - 30), m.index + 8).replace(/\s+/g, ' ')}`);
	}
	assert.deepEqual(bad, []);
	// das Muster selbst: findet die typischen Fälle, lässt Rechnungen und Attribute stehen
	const hit = (t) => FIXED_UNIT.some((re) => [...t.matchAll(re)].length);
	assert.ok(hit("'1–3 Wdh Reserve'") && hit('>−15 s<') && hit('`${p} % deiner`') && hit("time ? ' s' : ''"));
	assert.ok(!hit('i % 7') && !hit('x = 15 % 1440') && !hit('min={1}') && !hit("'1–3\u00a0Wdh'"));
});

test('L-N04: Vorlauf als eigenes Kontofeld, Segment „Wann“ unter der Erinnerung', () => {
	assert.match(read('src/routes/+layout.svelte'), /import '\$lib\/remindLead';/);
	const s = settingsSource();
	assert.match(s, /<span class="leadlabel" id="lead-label">Wann<\/span>/);
	assert.match(s, /help=\{key === 'reminder' \? reminderHint\(leadV\) : hint\}/);
	assert.match(read('src/lib/storageInfo.js'), /'tl-remind_lead'/);
});

test('Diagramme: geschütztes Leerzeichen zwischen Zahl und Einheit (B7, Landkarte 19. 12. 2026)', () => {
	for (const f of ['src/lib/LineChart.svelte', 'src/lib/WeekChart.svelte']) {
		const src = read(f);
		assert.doesNotMatch(src, /` \$\{unit\}`|\} (min|kg|Wdh|kcal|cm)\b/, f);
	}
});

// Offene Punkte 19. 12. 2026: Hinweis- und Hilfetexte der globalen Übungen (Katalog aus den Migrationen, wie die
// E2E-Tests ihn laden) mit geschütztem Leerzeichen zwischen Zahl und Einheit (1798819701_exercise_text_nbsp.js); down
// stellt den alten Stand wieder her. „1 × 15“ und „1,5 × schulterbreit“ sind Faktoren, keine Einheiten.
test('Übungskatalog: Zahl und Einheit in Hinweis und Hilfe mit geschütztem Leerzeichen, Migration umkehrbar', async () => {
	const { loadSeed, fakeApp, runMigration } = await import('../helpers/seed.js');
	const SPACE = /\d (kg|s|%|min|Minuten|Sekunden|Wiederholungen|Wdh|cm|m)(?![\wäöüß])/;
	const texts = (ex) => { const out = []; const walk = (v) => (typeof v === 'string' ? out.push(v) : v && typeof v === 'object' && Object.values(v).forEach(walk)); walk(ex.hint); walk(ex.help); return out; };
	const seed = loadSeed();
	const global = seed.exercises.filter((e) => !e.user);
	assert.ok(global.length >= 132);
	const bad = global.flatMap((e) => texts(e).filter((t) => SPACE.test(t)).map((t) => `${e.key}: ${t}`));
	assert.deepEqual(bad, []);
	assert.ok(global.find((e) => e.key === 'gb').hint.includes('0\u00a0kg'));
	runMigration('1798819701_exercise_text_nbsp.js', fakeApp(seed), { down: true });
	const back = seed.exercises.filter((e) => !e.user).flatMap((e) => texts(e).filter((t) => SPACE.test(t)));
	assert.equal(back.length, 24);
	assert.equal(seed.exercises.find((e) => e.key === 'gb').hint, 'Ohne Zusatzgewicht 0 kg eintragen');
});

test('Kopieren gescheitert: überall „Kopieren ging nicht.“ und der nächste Schritt (20. 12. 2026)', async () => {
	let n = 0;
	for (const f of await sourceFiles()) {
		for (const m of readFileSync(f, 'utf8').matchAll(/Kopieren ging nicht[^'`<\n]*/g)) {
			n++;
			assert.match(m[0], /^Kopieren ging nicht\. [A-ZÄÖÜ][^–!]*\.$/, f);
		}
	}
	assert.ok(n >= 6, `nur ${n} Meldungen gefunden`);
});

test('Uhrzeit immer zweistellig „09:05“ (Lukas 20. 12. 2026)', async () => {
	for (const f of await sourceFiles()) {
		const src = withoutComments(readFileSync(f, 'utf8'));
		assert.doesNotMatch(src, /hour: ['"]numeric['"]/, f);
		assert.doesNotMatch(src, /\$\{\w+\.getHours\(\)\}:/, f);
		assert.doesNotMatch(src, /\.replace\(\/\^0\/, ''\)/, f);
	}
	const { nextLine } = await import('../../src/lib/today.js');
	assert.equal(nextLine({ entry: { time: '07:30' }, routine: { name: 'Ausdauertag' }, label: 'Mo 07:30' }), 'Mo 07:30 · Ausdauer');
});
