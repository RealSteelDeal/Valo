import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import {
	REPORT_KINDS, MAX_TEXT, MAX_CONTEXT_BYTES, MAX_IMAGE_BYTES, MAX_ERRORS, MAX_MESSAGE, CONTEXT_KEYS, IMAGE_EDGE, REPORT_NOTE,
	scrubMessage, plainPath, stackPlace, noteError, noteThrown, recentErrors, clearErrors, installErrorLog,
	buildContext, contextRows, checkReport, reportForm, reportErrorText, sendReport
} from '../../src/lib/report.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const go = read('../../../backend/report/report.go');
const migration = read('../../../backend/pb_migrations/1798041600_reports.js');

test('Grenzen und Arten wie im Go-Paket und in der Migration', () => {
	const num = (name) => Number(new RegExp(`${name}\\s*=\\s*(\\d+)`).exec(go)[1]);
	assert.equal(num('MaxText'), MAX_TEXT);
	assert.equal(num('MaxContextBytes'), MAX_CONTEXT_BYTES);
	assert.equal(num('MaxImageBytes'), MAX_IMAGE_BYTES);
	assert.match(migration, new RegExp(`name: "text", required: true, max: ${MAX_TEXT} `));
	assert.match(migration, new RegExp(`name: "image", maxSelect: 1, maxSize: ${MAX_IMAGE_BYTES}, protected: true`));
	assert.match(migration, new RegExp(`name: "context", maxSize: ${MAX_CONTEXT_BYTES} `));
	assert.match(migration, /values: \["bug", "idea"\]/);
	assert.deepEqual(REPORT_KINDS.map((k) => k.key), ['bug', 'idea']);
	// Schlüssel von context: Client und Server gleich
	const keys = [.../"(\w+)": true/g[Symbol.matchAll](/contextKeys = map\[string\]bool\{([^}]*)\}/.exec(go)[1])].map((m) => m[1]);
	assert.deepEqual(keys.sort(), [...CONTEXT_KEYS].sort());
	// Bild kleiner als die Kante, die der Server zulässt (photos.MaxEdge 2048)
	assert.ok(IMAGE_EDGE <= 2048);
	// keine API-Regeln
	for (const rule of ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']) assert.match(migration, new RegExp(`${rule}: null`));
});

test('scrubMessage: keine Eingaben, E-Mail-Adressen oder Kennungen im Fehlertext', () => {
	assert.equal(scrubMessage('Cannot read properties of undefined (reading \'kg\')'), 'Cannot read properties of undefined (reading […])');
	assert.equal(scrubMessage('Konto lukas@example.com nicht gefunden'), 'Konto [E-Mail] nicht gefunden');
	assert.equal(scrubMessage('Record abcdefghij12345 fehlt'), 'Record [ID] fehlt');
	assert.equal(scrubMessage('Notiz „Schulter zwickt links“ zu lang'), 'Notiz […] zu lang');
	assert.equal(scrubMessage('  a\n  b  '), 'a b');
	assert.equal(scrubMessage('x'.repeat(14) + ' ' + 'y '.repeat(200)).length, MAX_MESSAGE);
	assert.equal(scrubMessage(null), '');
});

test('plainPath: ohne Abfrage, Anker und IDs', () => {
	assert.equal(plainPath('/einheiten/bearbeiten?id=abc123#x'), '/einheiten/bearbeiten');
	assert.equal(plainPath('http://x/api/collections/sessions/records/abcdefghij12345?expand=1'), '/api/collections/sessions/records/:id');
	assert.equal(plainPath('https://fremd.example/a/b?token=geheim'), 'fremd.example/a/b');
	assert.equal(plainPath(''), '/');
	assert.equal(plainPath('http://['), '');
});

test('stackPlace: nur Datei und Zeile', () => {
	const stack = 'TypeError: x\n    at save (https://training.example/_app/immutable/nodes/5.DfDhD0zn.js?v=1:12:3456)\n    at b (https://training.example/_app/immutable/chunks/a.js:1:1)';
	assert.equal(stackPlace(stack), '5.DfDhD0zn.js:12');
	assert.equal(stackPlace('at capacitor://localhost/_app/immutable/chunks/abc.js:7:9'), 'abc.js:7');
	assert.equal(stackPlace(''), '');
});

test('Fehlerliste: höchstens 10, bereinigt, Server-Antworten nur mit Status und Pfad', () => {
	clearErrors();
	for (let i = 0; i < MAX_ERRORS + 3; i++) noteError({ message: `Fehler ${i}`, path: '/plan?x=1' });
	const list = recentErrors();
	assert.equal(list.length, MAX_ERRORS);
	assert.equal(list[0].message, 'Fehler 3');
	assert.equal(list[0].path, '/plan');
	clearErrors();
	const err = Object.assign(new Error('Failed to create record.'), { name: 'ClientResponseError', status: 400, url: 'http://x/api/collections/sessions/records?expand=a', response: { data: { note: { message: 'Schulter zwickt' } } } });
	const e = noteThrown(err, 'promise', '/einheit');
	assert.deepEqual({ type: e.type, status: e.status, message: e.message, path: e.path }, { type: 'request', status: 400, message: '/api/collections/sessions/records', path: '/einheit' });
	assert.ok(!JSON.stringify(e).includes('Schulter'));
	const js = noteThrown(new TypeError("x is not a function near 'gewicht 82,4'"), 'page', '/koerper');
	assert.equal(js.type, 'page');
	assert.equal(js.name, 'TypeError');
	assert.ok(!js.message.includes('82,4'));
	assert.equal(noteThrown('nur Text', 'promise', '/').message, 'nur Text');
	clearErrors();
});

test('installErrorLog: schreibt error und unhandledrejection mit, nur einmal je Fenster', () => {
	clearErrors();
	const handlers = {};
	const win = { location: { pathname: '/verlauf' }, addEventListener: (name, f) => { (handlers[name] ||= []).push(f); } };
	installErrorLog(win);
	installErrorLog(win);
	assert.equal(handlers.error.length, 1);
	assert.equal(handlers.unhandledrejection.length, 1);
	handlers.error[0]({ error: new RangeError('zu groß'), message: 'zu groß' });
	handlers.error[0]({}); // Ladefehler eines Bilds: kein Eintrag
	handlers.unhandledrejection[0]({ reason: new Error('abgelehnt') });
	const list = recentErrors();
	assert.deepEqual(list.map((e) => [e.type, e.name, e.message, e.path]), [['error', 'RangeError', 'zu groß', '/verlauf'], ['promise', 'Error', 'abgelehnt', '/verlauf']]);
	clearErrors();
});

const RAW = {
	tech: { app: '1797955200000', at: '2026-12-09T18:00:00.000Z', path: '/einheiten/bearbeiten?id=abc', platform: 'pwa', ua: 'Mozilla/5.0', lang: 'de-AT', screen: '390×844', dpr: 3, theme: 'studio', mode: 'dark', ownColors: false, reducedMotion: true, online: true, sw: true, notify: 'granted' },
	state: {
		updateReady: false, waitingSessions: 2, failedSessions: 1, failedStatus: [400], waitingActivities: 0, waitingPhotos: 1, consent: 'ok', legacy: true, e2e: false,
		live: { kind: 'kraft', minutes: 12.4, paused: false, ended: false, resting: true, blocks: 5, budget: false }
	},
	errors: [{ type: 'error', at: '2026-12-09T17:59:00.000Z', path: '/plan', name: 'TypeError', message: 'x' }]
};

test('buildContext: feste Liste, nichts anderes geht mit', () => {
	const ctx = buildContext({
		...RAW,
		tech: { ...RAW.tech, email: 'a@b.c', token: 'geheim' },
		state: { ...RAW.state, weight: 82.4, shoulder: 4, note: 'Schulter', live: { ...RAW.state.live, name: 'Beine', sets: { bp: [{ kg: 60 }] }, fin: { shoulder: 3, note: 'zwickt' } } },
		body_log: [{ kg: 82.4 }]
	});
	assert.deepEqual(Object.keys(ctx).sort(), [...CONTEXT_KEYS].sort());
	assert.deepEqual(Object.keys(ctx.tech), ['app', 'at', 'path', 'platform', 'ua', 'lang', 'screen', 'dpr', 'theme', 'mode', 'own_colors', 'reduced_motion', 'online', 'sw', 'notify']);
	assert.deepEqual(Object.keys(ctx.state), ['update_ready', 'waiting_sessions', 'failed_sessions', 'failed_status', 'waiting_activities', 'waiting_photos', 'consent', 'legacy', 'e2e', 'live']);
	assert.deepEqual(ctx.state.live, { kind: 'kraft', minutes: 12, paused: false, ended: false, resting: true, blocks: 5, budget: false });
	assert.equal(ctx.tech.path, '/einheiten/bearbeiten');
	const json = JSON.stringify(ctx);
	for (const secret of ['82.4', 'Schulter', 'zwickt', 'Beine', 'a@b.c', 'geheim', '"kg"', 'shoulder', 'note']) assert.ok(!json.includes(secret), secret);
	// unbekannte Werte fallen auf eine feste Kennung zurück
	const odd = buildContext({ tech: { platform: 'x', theme: '<b>', mode: 1, notify: 'x', screen: 'groß' }, state: { consent: 'x', waitingSessions: -3, live: { kind: 'yoga' } } });
	assert.deepEqual([odd.tech.platform, odd.tech.theme, odd.tech.mode, odd.tech.notify, odd.tech.screen], ['web', '', '', 'none', '']);
	assert.deepEqual([odd.state.consent, odd.state.waiting_sessions, odd.state.live.kind], ['none', 0, '']);
	assert.equal(buildContext({}).state.live, null);
});

test('buildContext: bleibt unter der Grenze des Servers, älteste Fehler fallen zuerst weg', () => {
	const errors = Array.from({ length: MAX_ERRORS }, (_, i) => ({ type: 'error', at: 't', path: '/p', message: `${i}`, where: 'w'.repeat(3000) }));
	const ctx = buildContext({ ...RAW, errors });
	assert.ok(JSON.stringify(ctx).length <= MAX_CONTEXT_BYTES);
	assert.ok(ctx.errors.length > 0 && ctx.errors.length < MAX_ERRORS);
	assert.equal(ctx.errors.at(-1).message, String(MAX_ERRORS - 1));
});

test('contextRows: zeigt genau, was gesendet wird', () => {
	const ctx = buildContext(RAW);
	const groups = contextRows(ctx, { appText: () => '9.12.2026, 18:00', timeText: () => '9.12.2026, 19:00' });
	assert.deepEqual(groups.map((g) => g.title), ['Technik', 'Zustand der App', 'Letzte Fehler']);
	const flat = Object.fromEntries(groups.flatMap((g) => g.rows).map((r) => [r.label, r.value]));
	assert.equal(flat['Stand der App'], '9.12.2026, 18:00');
	assert.equal(flat['Seite'], '/einheiten/bearbeiten');
	assert.equal(flat['Gerät'], 'Web-App (installiert)');
	assert.equal(flat['Bildschirm'], '390×844, 3-fach');
	assert.equal(flat['Darstellung'], 'studio, dunkel, Bewegung reduziert');
	assert.equal(flat['Wartende Einheiten'], '2, davon 1 mit Fehler (400)');
	assert.equal(flat['Laufende Einheit'], 'Kraft, 12\u00a0min, 5 Blöcke, in der Pause');
	assert.equal(flat['Fehler'], 'TypeError · x · auf /plan');
	// jeder gesendete Wert hat eine Zeile: Technik und Zustand vollständig
	assert.equal(groups[0].rows.length, 11);
	assert.equal(groups[1].rows.length, 8);
	const empty = contextRows(buildContext({}));
	assert.equal(empty[2].rows.length, 0);
	assert.match(empty[2].empty, /Keine/);
	assert.equal(empty[1].rows.find((r) => r.label === 'Laufende Einheit').value, 'keine');
});

test('checkReport: Art und Text', () => {
	assert.equal(checkReport({ kind: 'bug', text: 'Knopf tot' }), null);
	assert.equal(checkReport({ kind: 'lob', text: 'x' }).field, 'kind');
	assert.equal(checkReport({ kind: 'idea', text: '   ' }).field, 'text');
	assert.equal(checkReport({ kind: 'idea', text: 'ä'.repeat(MAX_TEXT) }), null);
	assert.match(checkReport({ kind: 'idea', text: 'ä'.repeat(MAX_TEXT + 1) }).text, /höchstens 2000 Zeichen, das sind 2001/);
});

test('reportForm und sendReport: Felder wie die Route, Bild als JPEG mit neutralem Namen', async () => {
	const ctx = buildContext(RAW);
	const fd = reportForm({ kind: 'bug', text: '  Knopf tot  ', context: ctx, image: new Uint8Array([0xff, 0xd8, 0xff]).buffer });
	assert.equal(fd.get('kind'), 'bug');
	assert.equal(fd.get('text'), 'Knopf tot');
	assert.deepEqual(JSON.parse(fd.get('context')), ctx);
	assert.equal(fd.get('image').type, 'image/jpeg');
	assert.equal(fd.get('image').name, 'bild.jpg');
	const bare = reportForm({ kind: 'idea', text: 'x' });
	assert.equal(bare.has('context'), false);
	assert.equal(bare.has('image'), false);
	const calls = [];
	await sendReport({ kind: 'idea', text: 'x' }, { client: { send: async (path, opts) => { calls.push([path, opts.method, opts.body instanceof FormData]); return {}; } } });
	assert.deepEqual(calls, [['/api/report', 'POST', true]]);
});

test('reportErrorText: deutscher Text, nie der rohe SDK-Text', () => {
	assert.equal(reportErrorText({ status: 0 }), 'Keine Verbindung – nicht gesendet. Mit Netz noch einmal versuchen.');
	assert.match(reportErrorText({ status: 401 }), /neu anmelden/);
	assert.match(reportErrorText({ status: 429, message: 'Too many' }), /Höchstens 10 Meldungen je Stunde/);
	assert.match(reportErrorText({ status: 503 }), /Server gerade nicht erreichbar/);
	assert.match(reportErrorText({ status: 413 }), /Bild ist zu groß/);
	assert.equal(reportErrorText({ status: 400, response: { data: { image: { code: 'report_image_meta', message: 'Das Bild enthält Metadaten.' } } } }), 'Das Bild enthält Metadaten.');
	assert.match(reportErrorText({ status: 403, response: { data: { consent: { code: 'consent_required', message: 'Ohne deine Einwilligung speichert die App nichts.' } } } }), /Einwilligung/);
	assert.equal(reportErrorText({ status: 400, message: 'Something went wrong.', response: { data: {} } }), 'Nicht gesendet: Der Server hat die Meldung nicht angenommen. In ein paar Minuten noch einmal senden.');
});

test('Die Meldung liest nie Trainings-, Körper- oder Profildaten', () => {
	const sheet = read('../../src/lib/ReportSheet.svelte');
	const lib = read('../../src/lib/report.js');
	for (const src of [sheet, lib]) {
		assert.doesNotMatch(src, /from '\.\/(body|bodyMore|profile|coach|tips|exNotes|data|stats|health|hr|records)(\.js)?'/);
		assert.doesNotMatch(src, /body_log|body_more|enc_|\.sets\b|\.inputs\b|\.fin\b|shoulder|hr_series/);
		assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB/, 'kein Gerätespeicher: Entwurf und Fehlerliste nur im Speicher');
	}
	// von der laufenden Einheit nur Art, Dauer, Zustand und Anzahl der Blöcke
	const liveLine = /live: s \? \{([^}]*)\}/.exec(sheet)[1];
	assert.deepEqual([...liveLine.matchAll(/(\w+):/g)].map((m) => m[1]), ['kind', 'minutes', 'paused', 'ended', 'resting', 'blocks', 'budget']);
	assert.equal(REPORT_NOTE, 'Geht nur an den Betreiber, ohne Daten zu Einheiten, Körper und Gesundheit.'); // L-T43: nichts weniger zugesagt als vorher
});

test('Sprechblase auf jeder Seite: PageHeader, Einheit, Routineneditor, Zusammenfassung, Fehlerseite; Sheet einmal im Layout', () => {
	for (const p of ['../../src/lib/PageHeader.svelte', '../../src/routes/einheit/ControlSheet.svelte', '../../src/routes/plan/routine/EditorHead.svelte', '../../src/lib/SessionSummary.svelte', '../../src/routes/+error.svelte']) {
		assert.match(read(p), /<ReportButton\b/, p);
	}
	assert.match(read('../../src/routes/+layout.svelte'), /<ReportSheet\b/);
	// jede Seite hat damit einen Knopf: PageHeader, eigener Kopf oder Weiterleitung
	const pages = [];
	const walk = (dir) => { for (const e of readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) { if (e.isDirectory()) walk(`${dir}${e.name}/`); else if (e.name === '+page.svelte') pages.push(`${dir}${e.name}`); } };
	walk('../../src/routes/');
	assert.ok(pages.length >= 20);
	for (const p of pages) {
		const src = read(p);
		if (p.endsWith('/plan/routine/+page.svelte')) { assert.match(src, /<EditorHead \/>/); continue; } // eigener Kopf als Teil, oben geprüft
		assert.ok(/<PageHeader\b|<ReportButton\b|<ControlSheet\b|legacyTarget\(/.test(src), `${p}: weder PageHeader noch ReportButton`);
	}
	const btn = read('../../src/lib/ReportButton.svelte');
	assert.match(btn, /aria-label="Fehler oder Idee melden"/);
	assert.match(btn, /aria-haspopup="dialog"/);
	assert.match(btn, /'\/einwilligung', '\/willkommen', '\/registrieren'/);
});
