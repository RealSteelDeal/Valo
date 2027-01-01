import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readWait, hiddenIds, deletedHere, pendingDeletes, WAIT_KEY } from '../../src/lib/deleteHidden.js';
import { scheduleDelete } from '../../src/lib/deleteWait.js';
import { buildActivities, knownEntries } from '../../src/lib/stats.js';
import { readDraft, writeDraft, clearDraft, pruneDrafts, draftText, DRAFT_MAX_AGE } from '../../src/lib/editDraft.js';
import { readFileSync } from 'node:fs';
import { backOf, withFrom, periodFrom, START_SHEET_HREF } from '../../src/lib/backTarget.js';
import { STORAGE } from '../../src/lib/storageInfo.js';

beforeEach(() => localStorage.clear());

test('Löschen mit Rückgängig (L-W05): vorgemerkt ist sofort ausgeblendet, Rückgängig holt es zurück', () => {
	const undo = scheduleDelete('session', 's1', 60_000);
	assert.ok(hiddenIds().has('s1'));
	assert.equal(pendingDeletes(), 1);
	assert.ok(deletedHere('s1'));
	const data = { at: '2026-12-01T00:00:00Z', sessions: [{ id: 's1', kind: 'kraft', started: '2026-11-30T16:00:00Z', duration_min: 60 }, { id: 's2', kind: 'kraft', started: '2026-11-29T16:00:00Z', duration_min: 60 }], sets: [], cardio: [], activities: [{ id: 'a1', started: '2026-11-28T10:00:00Z', duration_min: 30, type: 'gehen' }] };
	const catalog = { exercises: [], templates: [] };
	assert.deepEqual(knownEntries(data, catalog, { outbox: [], uploaded: [] }).map((e) => e.id), ['s2']);
	assert.equal(undo(), true);
	assert.equal(hiddenIds().size, 0);
	assert.equal(localStorage.getItem(WAIT_KEY), null, 'leere Liste = kein Schlüssel');
	assert.equal(undo(), false, 'zweimal nichts');
	scheduleDelete('activity', 'a1', 60_000);
	assert.deepEqual(buildActivities(data, [], []).map((a) => a.id), []);
	assert.deepEqual(readWait().wait.map((x) => x.kind), ['activity']);
});

test('Entwurf (L-V05): höchstens 7 Tage, je Einheit, Text mit Uhrzeit', () => {
	const now = Date.UTC(2026, 11, 14, 8, 12);
	writeDraft('s1', { form: { note: 'x' } }, now);
	assert.equal(readDraft('s1', now + 1000).form.note, 'x');
	assert.equal(readDraft('s1', now + DRAFT_MAX_AGE + 1), null);
	assert.equal(localStorage.getItem('tl-edit-draft:s1'), null, 'zu alt = gelöscht');
	writeDraft('', { form: {} }, now);
	assert.ok(readDraft('', now));
	clearDraft('');
	assert.equal(readDraft('', now), null);
	writeDraft('a', { form: {} }, now - DRAFT_MAX_AGE - 10);
	localStorage.setItem('tl-edit-draft:kaputt', '{'); // unlesbar: weg, ohne die übrigen aufzuhalten (SYNC-13)
	localStorage.setItem('tl-edit-draft:0', 'x');
	pruneDrafts(now);
	assert.equal(localStorage.getItem('tl-edit-draft:a'), null);
	assert.equal(localStorage.getItem('tl-edit-draft:kaputt'), null);
	assert.equal(localStorage.getItem('tl-edit-draft:0'), null);
	const at = new Date(2026, 11, 14, 9, 5);
	assert.equal(draftText(at, new Date(2026, 11, 14, 12)), 'Nicht gespeicherte Änderungen von heute, 09:05');
	assert.equal(draftText(at, new Date(2026, 11, 15, 12)), 'Nicht gespeicherte Änderungen vom 14.12., 09:05');
});

test('Herkunft (L-V03): von= nennt Ziel und Text, sonst Verlauf; Speicherorte stehen auf der Datenschutzseite', () => {
	assert.deepEqual(backOf('?id=1&von=start'), { key: 'start', from: 'von=start', href: '/', text: 'Start' });
	assert.deepEqual(backOf('?von=koerper'), { key: 'koerper', from: 'von=koerper', href: '/koerper', text: 'Körper' });
	assert.equal(backOf('?von=boese').href, '/verlauf?tab=einheiten');
	assert.equal(withFrom('/einheiten/bearbeiten?id=1', 'plan'), '/einheiten/bearbeiten?id=1&von=plan');
	assert.equal(withFrom('/x', 'unbekannt'), '/x');
	// Gegenprüfung F10: „Alte Einträge prüfen“ in den Einstellungen führt auf „Scheiben und Gewichte“ zurück
	assert.deepEqual(backOf('?id=1&von=einstellungen'), { key: 'einstellungen', from: 'von=einstellungen', href: '/einstellungen/scheiben', text: 'Gewichte' });
	assert.match(readFileSync(new URL('../../src/routes/einstellungen/scheiben/+page.svelte', import.meta.url), 'utf8'), /<LoadRefReview [^>]*von="einstellungen"/);
	assert.equal(START_SHEET_HREF, '/?starten');
	const keys = STORAGE.map((i) => i.key);
	assert.ok(keys.includes('tl-edit-draft:') && keys.includes('tl-delete-wait'));
});

test('Fotos löschen mit Rückgängig (C4): gleiche Warteliste, Datei erst nach Ablauf über removeServerPhotoById', async () => {
	const undo = scheduleDelete('photo', 'p1', 60_000);
	assert.ok(hiddenIds().has('p1'));
	assert.deepEqual(readWait().wait.map((x) => x.kind), ['photo']);
	assert.equal(undo(), true);
	const { readFileSync } = await import('node:fs');
	const src = readFileSync(new URL('../../src/lib/deleteWait.js', import.meta.url), 'utf8');
	assert.match(src, /photo: removePhoto/);
	assert.match(src, /await import\('\.\/photos\.js'\)/, 'photos.js erst beim Ausführen laden');
});

test('SYNC-09: endgültig abgelehntes Löschen (403) kommt zurück in die Listen, ohne Netz bleibt es vorgemerkt', async () => {
	const { runDueDeletes, onDeleteRefused, refusedText } = await import('../../src/lib/deleteWait.js');
	const { pb } = await import('../../src/lib/pb.js');
	let status = 0;
	pb.collection = () => ({ delete: async () => { throw Object.assign(new Error('x'), { status }); } });
	scheduleDelete('session', 's7', 60_000);
	await runDueDeletes({ force: true });
	assert.equal(pendingDeletes(), 1, 'Status 0: später noch einmal');
	status = 503;
	await runDueDeletes({ force: true });
	assert.equal(pendingDeletes(), 1);
	status = 403;
	const told = [];
	const off = onDeleteRefused((kind) => told.push(kind));
	await runDueDeletes({ force: true });
	off();
	assert.deepEqual(told, ['session'], 'nur die endgültige Ablehnung meldet sich');
	assert.equal(refusedText('session'), 'Einheit nicht gelöscht: Der Server hat es abgelehnt, der Eintrag ist wieder da.');
	assert.equal(pendingDeletes(), 0);
	assert.equal(hiddenIds().has('s7'), false);
	assert.equal(deletedHere('s7'), false, 'gilt nicht als gelöscht');
});

test('EINHEIT-04: hängendes Puls-Modul hält das Speichern höchstens die Frist auf', async () => {
	const { samplesWithin } = await import('../../src/lib/hr.js');
	assert.deepEqual(await samplesWithin(20, () => new Promise(() => {})), null, 'Frist um: nicht gelesen');
	assert.deepEqual(await samplesWithin(20, async () => [{ t: 1, bpm: 120 }]), [{ t: 1, bpm: 120 }]);
	assert.deepEqual(await samplesWithin(20, async () => { throw new Error('x'); }), null);
	assert.deepEqual(await samplesWithin(20, async () => []), [], 'gelesen, aber leer');
});

test('EINHEIT-03: saveSummary gibt die Zusammenfassung auch bei vollem Speicher zurück', async () => {
	const { saveSummary, readSummary } = await import('../../src/lib/summary.js');
	saveSummary({ name: 'Alt' });
	const real = localStorage.setItem;
	localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
	try {
		const shown = saveSummary({ name: 'Neu', kcal: undefined });
		assert.equal(shown.name, 'Neu');
		assert.ok(shown.at);
		assert.equal(readSummary().name, 'Alt', 'im Speicher steht noch die vorige');
	} finally {
		localStorage.setItem = real;
	}
});

test('Zurück in den gezeigten Zeitraum: Monat, Woche oder Jahr stehen in der Adresse, Ungültiges fällt auf den Verlauf', () => {
	for (const [z, d] of [['woche', '2026-12-07'], ['monat', '2026-11'], ['jahr', '2026']]) {
		const href = withFrom('/einheiten/bearbeiten?id=1', periodFrom(z, d));
		assert.equal(href, `/einheiten/bearbeiten?id=1&von=zeitraum&z=${z}&d=${d}`);
		const b = backOf(href.slice(href.indexOf('?')));
		assert.deepEqual([b.href, b.text, b.from], [`/verlauf?tab=woche&z=${z}&d=${d}`, 'Verlauf', periodFrom(z, d)]);
	}
	for (const q of ['?von=zeitraum', '?von=zeitraum&z=monat&d=2026-12-07', '?von=zeitraum&z=constructor&d=2026', '?von=zeitraum&z=jahr&d=2026%26tab=x']) assert.equal(backOf(q).href, '/verlauf?tab=einheiten', q);
	assert.equal(withFrom('/x', 'von=boese'), '/x');
});
