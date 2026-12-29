import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { keepRange } from '../../src/lib/format.js';
import { netOnly, UNDO_NOTE, OTHER_DATA_ASK, WORD_KEEP_EDITING } from '../../src/lib/words.js';
import { conflictText } from '../../src/lib/liveMerge.js';
import { failReason } from '../../src/lib/safeSend.js';
import { editSource } from '../helpers/editSource.js';

// Vereinheitlichen (Prüfung Oberfläche 23. 12. 2026, Entscheidung Lukas 24. 12. 2026): Rückfragen, Netz-Texte und
// Umbrüche sind je ein Muster. Diese Tests halten die Muster fest, damit neue Stellen nicht wieder abweichen.
const SRC = new URL('../../src', import.meta.url).pathname;
const files = (ext) => readdirSync(SRC, { recursive: true }).filter((f) => ext.some((e) => f.endsWith(e)) && !f.includes('components/ui'));
const read = (f) => readFileSync(join(SRC, f), 'utf8');
const strip = (src) => src.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

// Alle Tags <Name …> einer Komponente samt Attributen; geschweifte Klammern und Anführungszeichen dürfen „>“ enthalten.
function tags(src, name) {
	const out = [];
	let at = 0;
	for (;;) {
		const i = src.indexOf(`<${name}`, at);
		if (i < 0) return out;
		let depth = 0;
		let quote = '';
		let j = i + name.length + 1;
		for (; j < src.length; j++) {
			const c = src[j];
			if (quote) { if (c === quote) quote = ''; continue; }
			if (depth === 0 && (c === '"' || c === "'")) { quote = c; continue; }
			if (c === '{') depth++;
			else if (c === '}') depth--;
			else if (c === '>' && depth === 0) break;
		}
		out.push(src.slice(i, j + 1));
		at = j + 1;
	}
}
const attr = (tag, name) => {
	const m = new RegExp(`\\s${name}=("([^"]*)"|\\{([\\s\\S]*?)\\}(?=\\s+[a-zA-Z:]+[=\\s/>]|\\s*/?>))`).exec(tag);
	return m ? (m[2] ?? `{${m[3]}}`) : null;
};

test('Rückfragen: jede ConfirmSheet nennt ihren Knopf mit Verb und Gegenstand, nie „Ja“ oder ein Wort allein (M-14)', () => {
	assert.doesNotMatch(read('lib/ConfirmSheet.svelte'), /confirmLabel\s*=\s*['"]/, 'kein Standardtext für den Bestätigungsknopf');
	let count = 0;
	for (const f of files(['.svelte'])) {
		if (f.endsWith('ConfirmSheet.svelte')) continue;
		for (const tag of tags(strip(read(f)), 'ConfirmSheet')) {
			count++;
			const label = attr(tag, 'confirmLabel');
			assert.ok(label, `${f}: confirmLabel fehlt in ${tag.slice(0, 80)}`);
			if (!label.startsWith('{')) {
				assert.ok(label.trim().split(/\s+/).length >= 2, `${f}: „${label}“ nennt nur ein Wort`);
				assert.doesNotMatch(label, /^(Ja|Ok|OK|Trotzdem)\b/, `${f}: „${label}“`);
			}
		}
	}
	assert.ok(count >= 15, `nur ${count} Rückfragen gefunden, der Leser greift nicht`);
});

test('Rückfragen: wer Eingaben verwerfen lässt, bietet „Weiter bearbeiten“ als Gegenknopf', () => {
	assert.equal(WORD_KEEP_EDITING, 'Weiter bearbeiten');
	for (const f of files(['.svelte'])) {
		for (const tag of tags(strip(read(f)), 'ConfirmSheet')) {
			const title = attr(tag, 'title') ?? '';
			if (!/^(Änderungen|Eingaben?|Entwurf) verwerfen\?$/.test(title)) continue;
			assert.match(attr(tag, 'cancelLabel') ?? '', /WORD_KEEP_EDITING|^Korrigieren$/, `${f}: „${title}“ ohne „Weiter bearbeiten“ (bzw. „Korrigieren“ bei einem Feldfehler)`);
		}
	}
	const bs = read('lib/BottomSheet.svelte');
	assert.match(bs, /class="secondary bs-keep"/); // gleicher Rahmenknopf wie in ConfirmSheet
});

test('Rückfragen im offenen Sheet: ein Baustein, Gefahr-Knopf oben, Gegenknopf mit Fokus', () => {
	const ask = read('lib/SheetAsk.svelte');
	assert.match(ask, /data-sheet-ask/);
	assert.match(ask, /class="danger".*data-confirm/);
	assert.match(ask, /class="secondary".*data-cancel/);
	assert.ok(ask.indexOf('data-confirm>') < ask.indexOf('data-cancel>'), 'Bestätigen steht über dem Gegenknopf');
	const users = files(['.svelte']).filter((f) => /<SheetAsk[\s>]/.test(strip(read(f)))).sort();
	assert.deepEqual(users, ['routes/koerper/EditSheet.svelte', 'routes/koerper/fotos/+page.svelte', 'routes/plan/RoutineMenu.svelte', 'routes/plan/routine/MenuSheet.svelte']);
	for (const f of users) for (const tag of tags(strip(read(f)), 'SheetAsk')) assert.ok(attr(tag, 'label'), `${f}: label fehlt`);
});

test('Rückfragen: Hinweis auf Rückgängig und die Frage zu wartenden Daten stehen einmal in words.js', () => {
	assert.equal(UNDO_NOTE, 'Das kannst du danach kurz rückgängig machen.');
	assert.deepEqual(Object.keys(OTHER_DATA_ASK), ['title', 'text', 'label']);
	assert.equal(OTHER_DATA_ASK.label, 'Wartende Daten verwerfen');
	for (const f of ['lib/start/LoginView.svelte', 'routes/registrieren/+page.svelte']) {
		const src = read(f);
		assert.match(src, /OTHER_DATA_ASK/, f);
		assert.doesNotMatch(src, /Auf diesem Gerät warten Daten/, `${f}: Text nur aus words.js`);
	}
	// Löschen ohne Rückgängig verspricht keines
	assert.doesNotMatch(tags(strip(read('routes/koerper/EditSheet.svelte')), 'SheetAsk').join(''), /UNDO_NOTE/);
});

test('Netz-Texte: vor der Aktion „<Verb> geht nur mit Netz.“, nach einem Fehlschlag „Keine Verbindung – …“', () => {
	assert.equal(netOnly('Einladen'), 'Einladen geht nur mit Netz.');
	assert.equal(netOnly('Kopieren und Löschen', true), 'Kopieren und Löschen gehen nur mit Netz.');
	assert.match(failReason({ status: 0 }), /^Keine Verbindung/);
	// Freie Schreibweisen von früher; erlaubt bleiben die Markierungen „Braucht Netz“/„Datei braucht Netz“ der Einstellungen
	// (Akkordeon-Teaser, Konzept freunde.md) als Bezeichner ohne Satzpunkt.
	const old = [/Braucht Netz\./, /[„"'`>]Nur mit Netz/, /Kein Netz –/, /Kein Netz\. /, /[>'`]\s*Geht nur mit Netz/, /Verbindung zum Server/, /brauchen Netz/, /Wieder online/, /ohne Netz nicht möglich/i];
	for (const f of files(['.svelte', '.js'])) {
		const src = strip(read(f));
		for (const re of old) assert.doesNotMatch(src, re, `${f}: ${re}`);
	}
});

test('Zwei Einheiten laufen: Hauptknopf setzt die Einheit dieses Geräts fort (Lukas 24. 12. 2026)', () => {
	const t = conflictText('other', { device: 'iPad' });
	assert.equal(t.first, 'local');
	assert.equal(t.primary, 'Einheit von diesem Gerät fortsetzen');
	assert.equal(t.secondary, 'Einheit vom iPad fortsetzen');
	const sheet = read('lib/LiveSyncSheet.svelte');
	assert.match(sheet, /view\.first/);
});

test('Umbrüche: Bereich „8–12“ bricht nicht nach dem Strich, Punktketten laufen über Dots', () => {
	assert.equal(keepRange('3×8–12'), '3×8–\u206012');
	assert.equal(keepRange('Mo – Fr'), 'Mo – Fr');
	assert.equal(keepRange(null), '');
	const dots = read('lib/Dots.svelte');
	assert.match(dots, /\{' · '\}/); // Trennpunkt bleibt Text (Vorlesen, Kopieren, Name des Sheets)
	assert.match(readFileSync(join(SRC, 'app.css'), 'utf8'), /\.tl-dot \{[^}]*inline-block/); // Regeln global, damit Ketten mit Auszeichnung sie von Hand nutzen
	for (const f of ['lib/BottomSheet.svelte', 'lib/PageHeader.svelte', 'lib/Disclosure.svelte', 'lib/PlanPreview.svelte', 'lib/SessionList.svelte', 'routes/einheit/SessionHeader.svelte', 'lib/start/TodayCards.svelte']) {
		assert.match(read(f), /<Dots[\s>]/, f);
	}
});

test('Abgewiesene Einheit: beim Ansehen erkennbar und dort neu hochladbar', () => {
	const page = editSource();
	assert.match(page, /nicht angenommen\. Angaben prüfen und erneut hochladen, oder die Einheit löschen\./);
	assert.match(page, /uploadErrorText\(st\)/); // abgelaufene Anmeldung oder Serverfehler heißen nicht „abgewiesen“
	assert.match(page, /Das lässt sich nicht rückgängig machen\./); // teilweise hochgeladen: Löschen ohne Rückgängig
	assert.match(page, /nicht hochgeladen/);
	assert.match(page, /retryUpload/);
	assert.match(page, /Erneut hochladen/);
	assert.ok(page.includes("netOnly(rejected ? 'Hochladen' : 'Bearbeiten')"));
});

test('Leiste mit der Hauptaktion: Seiten bauen keine eigene, sondern nutzen ActionBar (25. 12. 2026)', () => {
	// Erlaubt bleiben die Schrittleiste der Einheit (drei Symbole, eigene Form) und die Tab-Leiste.
	const own = { 'routes/einheit/+page.svelte': ['.stepnav'] };
	const bad = [];
	for (const f of files(['.svelte']).filter((f) => f.startsWith('routes/') || f === 'lib/SessionSummary.svelte')) {
		const css = (/<style[\s\S]*?<\/style>/.exec(read(f)) || [''])[0].replace(/\/\*[\s\S]*?\*\//g, '');
		for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
			const sel = m[1].trim();
			const body = m[2];
			const fixedBottom = /position:\s*fixed/.test(body) && /(inset:\s*auto 0 0|bottom:\s*0)/.test(body);
			const stickyBottom = /position:\s*sticky/.test(body) && /bottom:\s*0/.test(body);
			if ((fixedBottom || stickyBottom) && !(own[f] || []).includes(sel)) bad.push(`${f}: ${sel}`);
		}
	}
	assert.deepEqual(bad, []);
	const bar = read('lib/ActionBar.svelte');
	assert.match(bar, /max-width: var\(--page-max\)/);
	assert.match(bar, /var\(--nav-w, 0px\)/);
	assert.doesNotMatch(bar, /font-size/, 'Schrift der Hauptaktion kommt aus --btn-font');
	const app = read('app.css');
	assert.match(app, /main \{ max-width: var\(--page-max\); [^}]*padding: 16px var\(--page-pad\); \}/);
	for (const f of files(['.svelte']).filter((f) => f.startsWith('routes/'))) {
		const n = tags(strip(read(f)), 'ActionBar').length;
		if (n) assert.ok(/import ActionBar from/.test(read(f)), f);
	}
});
