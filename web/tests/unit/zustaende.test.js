import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { bannerKind, bannerText, reloadWait, uploadErrorText, BACK_ONLINE_MS } from '../../src/lib/banner.js';
import { errorKind, ERROR_TEXTS, errorDetails } from '../../src/lib/errorPage.js';
import { reloadBlocker } from '../../src/lib/appUpdate.js';

// Redesign R7 (Querschnitt): Hinweisleiste, Fehlerseite, Bestätigungsdialog, Leerzustand und Ladegerüst.
const SRC = new URL('../../src/', import.meta.url).pathname;
const files = (dir) => readdirSync(dir).flatMap((f) => {
	const p = join(dir, f);
	return statSync(p).isDirectory() ? files(p) : /\.(js|svelte)$/.test(f) ? [p] : [];
});
const sources = files(SRC).map((p) => ({ p: p.replace(SRC, ''), src: readFileSync(p, 'utf8') }));
// Kommentare entfernen, damit ein Hinweis wie „statt window.confirm“ nicht zählt
const code = (src) => src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

test('Hinweisleiste: Vorrang offline > wieder online > Upload-Fehler > neue Version, sonst nichts', () => {
	assert.equal(bannerKind({}), null);
	assert.equal(bannerKind({ online: false, back: true, failed: true, update: true }), 'offline');
	assert.equal(bannerKind({ back: true, failed: true, update: true }), 'online');
	assert.equal(bannerKind({ failed: true, update: true }), 'failed');
	assert.equal(bannerKind({ update: true }), 'update');
	// Update-Hinweis nie während einer laufenden Einheit und nie in der iPhone-App
	assert.equal(bannerKind({ update: true, running: true }), null);
	assert.equal(bannerKind({ update: true, native: true }), null);
	// offline gilt auch während einer Einheit (Status, keine Aktion)
	assert.equal(bannerKind({ online: false, running: true }), 'offline');
	assert.equal(BACK_ONLINE_MS, 2000);
});

test('Hinweisleiste: Texte deutsch, offline nur „Kein Netz“ (K30)', () => {
	assert.equal(bannerText('offline'), 'Kein Netz');
	assert.equal(bannerText('online'), 'Netz ist wieder da');
	assert.equal(bannerText('failed'), 'Hochladen hat nicht geklappt');
	assert.equal(bannerText('update'), 'Neue Version bereit');
	assert.equal(bannerText(null), '');
});

test('Hinweisleiste: Upload-Fehler deutsch nach Status, nie der rohe (englische) Text des SDK', () => {
	assert.equal(uploadErrorText(400), 'Der Server hat die Einheit nicht angenommen. Im Verlauf öffnen und neu speichern.');
	assert.equal(uploadErrorText(404), 'Der Server hat die Einheit nicht angenommen. Im Verlauf öffnen und neu speichern.');
	assert.equal(uploadErrorText(401), 'Anmeldung abgelaufen – bitte neu anmelden.');
	assert.equal(uploadErrorText(429), 'Gerade zu viele Anfragen – gleich noch einmal versuchen.');
	assert.equal(uploadErrorText(500), 'Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.');
	assert.equal(uploadErrorText(503), 'Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.');
	// Eintrag eines älteren Stands ohne Status bzw. Fehler ohne HTTP-Antwort
	assert.equal(uploadErrorText(undefined), 'Mit Netz noch einmal versuchen.');
	assert.equal(uploadErrorText(0), 'Mit Netz noch einmal versuchen.');
	const banner = code(readFileSync(join(SRC, 'lib/AppBanner.svelte'), 'utf8'));
	assert.doesNotMatch(banner, /failedItem\??\.error\}/, 'AppBanner zeigt den Fehlertext des Outbox-Eintrags nicht roh');
	assert.match(banner, /status: failedItem\?\.errorStatus/, 'der Status geht an uploadBar und uploadErrorText');
});

test('„Neu laden“ von Hand: wartet auf Speichern und Eingaben, nicht auf Sheet, Fokus oder Rückgängig', () => {
	const base = { native: false, path: '/', running: false, uploading: false, saving: false, sheet: false, typing: false, unsaved: false, toast: false };
	assert.equal(reloadWait(reloadBlocker(base)), '');
	assert.match(reloadWait(reloadBlocker({ ...base, uploading: true })), /gespeichert/);
	assert.match(reloadWait(reloadBlocker({ ...base, saving: true })), /gespeichert/);
	assert.match(reloadWait(reloadBlocker({ ...base, unsaved: true })), /Eingabe/);
	assert.equal(reloadWait('sheet'), '');
	assert.equal(reloadWait('typing'), '');
	assert.equal(reloadWait('toast'), '');
});

test('Fehlerseite: 404, ohne Netz nicht geladene Seite, unerwarteter Fehler', () => {
	assert.equal(errorKind({ status: 404, message: 'Not Found' }), 'missing');
	assert.equal(errorKind({ status: 404, online: false }), 'missing');
	assert.equal(errorKind({ status: 500, message: 'Failed to fetch dynamically imported module: /_app/immutable/nodes/5.js' }), 'offline');
	assert.equal(errorKind({ status: 500, message: 'Importing a module script failed.' }), 'offline'); // Safari
	assert.equal(errorKind({ status: 500, message: 'Unable to preload CSS for /_app/immutable/assets/5.css' }), 'offline'); // Vite 8: Stile vor dem Skript
	assert.equal(errorKind({ status: 500, message: 'Internal Error', online: false }), 'offline');
	assert.equal(errorKind({ status: 500, message: 'Internal Error' }), 'error');
	for (const k of ['missing', 'offline', 'error']) {
		assert.ok(ERROR_TEXTS[k].title && ERROR_TEXTS[k].text && ERROR_TEXTS[k].action, k);
		assert.doesNotMatch(ERROR_TEXTS[k].text, /Oops|Error|Trainingslog/i, k);
	}
	assert.match(ERROR_TEXTS.error.text, /laufende Einheit und Einträge, die aufs Hochladen warten, sind sicher/);
	const d = errorDetails({ status: 500, message: 'x'.repeat(500), path: '/plan', version: '1' });
	assert.ok(d.length < 340, 'Meldung gekürzt');
	assert.match(d, /bei \/plan · Stand 1$/);
});

test('kein window.confirm, alert oder prompt mehr: Rückfragen als ConfirmSheet bzw. Sheet', () => {
	for (const { p, src } of sources) {
		const c = code(src);
		assert.doesNotMatch(c, /\bwindow\.(confirm|alert|prompt)\s*\(/, p);
		assert.doesNotMatch(c, /(^|[^.\w])(confirm|alert|prompt)\s*\(\s*['"`]/m, p);
	}
	const guarded = ['routes/einstellungen/training/+page.svelte', 'routes/einheiten/bearbeiten/+page.svelte', 'routes/koerper/aktivitaet/+page.svelte'];
	for (const p of guarded) {
		const src = sources.find((s) => s.p === p).src;
		assert.match(src, /leaveGuard\(/, `${p}: Verlassen über leaveGuard`);
		assert.match(src, /<ConfirmSheet open=\{guard\.open\}/, `${p}: Rückfrage als ConfirmSheet`);
	}
});

test('Ladezustände: Gerüst statt „… geladen …“ als einziger Hinweis auf den Seiten', () => {
	for (const { p, src } of sources) {
		if (!p.endsWith('.svelte') || p.endsWith('Skeleton.svelte')) continue;
		// sichtbarer Text „Wird geladen …“, „Lädt …“ bzw. „… werden geladen …“ in einem Element (nicht als Gerüst-Beschriftung)
		const visible = code(src).replace(/label="[^"]*"/g, '');
		assert.doesNotMatch(visible, />\s*(Wird geladen|Lädt|[A-ZÄÖÜ][a-zäöüß]+ werden geladen) …\s*</, p);
	}
});

test('Leerzustand und Gerüst: nur Tokens, Gerüst für Screenreader beschriftet', () => {
	const empty = sources.find((s) => s.p === 'lib/EmptyState.svelte').src;
	const skel = sources.find((s) => s.p === 'lib/Skeleton.svelte').src;
	const css = readFileSync(join(SRC, 'app.css'), 'utf8');
	for (const sel of ['.tl-empty {', '.tl-empty-icon {', '.tl-empty--sm {', '.tl-skel-row {']) assert.ok(css.includes(sel), sel);
	assert.match(skel, /aria-busy="true"/);
	assert.match(skel, /class="sr-only">\{label\}/);
	assert.match(empty, /aria-hidden="true"><Icon \/>/);
	for (const src of [empty, skel]) assert.doesNotMatch(src, /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
});

// Korrektur A41: Auf Seiten mit Hinweisleiste (Tab-Seiten) sagt nur sie „Offline“; die Seite nennt nur die Folge.
test('Kein zweites „Offline“ neben der Hinweisleiste', () => {
	const onTabPages = ['lib/DataExport.svelte', 'lib/SessionList.svelte', 'lib/JsonExport.svelte', 'routes/+page.svelte', 'lib/start/LoginView.svelte', 'lib/start/TodayCards.svelte', 'lib/start/StartHints.svelte', 'lib/start/WeekCard.svelte', 'lib/start/QuickSection.svelte', 'routes/einstellungen/ProfileSettings.svelte', 'routes/einstellungen/PulseSettings.svelte', 'routes/einstellungen/GearSettings.svelte', 'routes/einstellungen/NotifySettings.svelte', 'routes/koerper/+page.svelte', 'routes/koerper/fotos/+page.svelte', 'routes/einheiten/+page.svelte', 'routes/verlauf/+page.svelte', 'routes/einstellungen/+page.svelte', 'routes/plan/+page.svelte', 'routes/plan/uebungen/+page.svelte'];
	for (const p of onTabPages) {
		const f = sources.find((x) => x.p === p);
		assert.ok(f, p);
		assert.equal(/(['"`>]|\s)Offline\b/.test(code(f.src)), false, p);
	}
});

// Korrektur A43: Rückfragen „… löschen?“ bzw. „… widerrufen?“ nur über ConfirmSheet (Fokus auf „Abbrechen“).
// Ausnahme: Rückfragen als zweiter Schritt im selben Sheet (Passwort bzw. Foto-Detail), dort mit eigenem Fokus auf „Abbrechen“.
const SAME_SHEET = ['lib/DeleteAccountSheet.svelte', 'routes/koerper/fotos/+page.svelte'];
test('Rückfragen zum Löschen und Widerrufen nur über ConfirmSheet', () => {
	for (const { p, src } of sources) {
		if (SAME_SHEET.includes(p)) continue;
		const c = code(src);
		for (const m of c.matchAll(/<BottomSheet\b[^>]*title=\{?[^>]*?(löschen|widerrufen)\?/g)) assert.fail(`${p}: ${m[0].slice(0, 80)}`);
	}
	const training = sources.find((x) => x.p === 'routes/einstellungen/training/+page.svelte').src;
	assert.match(training, /<ConfirmSheet[\s\S]*?'Trainingsprofil löschen\?'/);
	assert.match(sources.find((x) => x.p === 'lib/HrImportSettings.svelte').src, /<ConfirmSheet[\s\S]*?'Schlüssel widerrufen\?'/);
});
