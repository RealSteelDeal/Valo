import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import { FIELD_NAMES, deviceRows, deviceNote, syncedText } from '../../src/lib/deviceData.js';
import { syncUserFields, syncedAt, waitingUserFields, pendingUserFields, onUserFields } from '../../src/lib/userField.js';
import { breakNotes } from '../../src/lib/breakNotes.js';
import { setLoadStep } from '../../src/lib/loadsteps.js';

// „Nur auf diesem Gerät“ unter „Daten und Datenschutz“ (30. 12. 2026)

const users = pb.collection.bind(pb);
Object.defineProperty(pb.authStore, 'isValid', { get: () => !!pb.authStore.record, configurable: true });
beforeEach(() => { pb.collection = users; localStorage.clear(); pb.authStore.clear(); });
const login = (rec = {}) => pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', created: '2026-01-01 00:00:00.000Z', ...rec });
const brief = (rows) => rows.map((r) => [r.key, r.title, r.value, r.auto]);

test('jedes Kontofeld hat einen Alltagsnamen', () => {
	const dir = new URL('../../src/lib/', import.meta.url);
	const found = readdirSync(dir).filter((f) => f.endsWith('.js')).flatMap((f) => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/(?<!function )\buserField\('(\w+)'/g)].map((m) => m[1]));
	assert.ok(found.length >= 15, String(found.length));
	assert.deepEqual([...new Set(found)].sort(), Object.keys(FIELD_NAMES).sort());
});

test('nichts wartet: keine Zeile, kein Satz', () => {
	assert.deepEqual(deviceRows(), []);
	assert.equal(deviceNote([], { online: false }), '');
});

test('je Art eine Zeile mit Anzahl und Weg dorthin', () => {
	const rows = deviceRows({
		live: 'net',
		units: [{ client_id: 'a 1' }],
		activities: [{ client_id: 'x' }, { client_id: 'y' }],
		photos: [{ client_id: 'p' }],
		fields: [{ field: 'plates' }, { field: 'remind_lead' }, { field: 'weigh_remind' }, { field: 'coach', secret: true }],
		deletes: 2
	});
	assert.deepEqual(brief(rows), [
		['live', 'Laufende Einheit', '', true],
		['units', '1\u00a0Einheit', '', true],
		['activities', '2\u00a0sonstige Aktivitäten', '', true],
		['photos', '1\u00a0Fortschrittsfoto', '', true],
		['fields', 'Angaben', 'Scheiben, Erinnerungen, Trainingsprofil', true],
		['deletes', '2\u00a0gelöschte Einträge', '', true]
	]);
	assert.equal(rows[1].href, '/einheiten/bearbeiten?pending=a%201');
	assert.equal(rows[2].href, '/verlauf?tab=einheiten');
	assert.equal(rows[5].flags[0].text, 'Stehen am Server noch');
	assert.equal(deviceNote(rows), '');
	assert.equal(deviceNote(rows, { online: false }), 'Lädt mit Netz von selbst.');
	assert.match(deviceNote(rows, { held: true }), /^Erst einwilligen/);
});

test('Abgewiesenes nennt den Grund und führt zum betroffenen Eintrag', () => {
	const [u, p] = deviceRows({ units: [{ client_id: 'a' }, { client_id: 'b', error: 'x', errorStatus: 400 }], photos: [{ error: 'zu groß' }] });
	assert.equal(u.href, '/einheiten/bearbeiten?pending=b');
	assert.deepEqual(u.flags.map((f) => f.tone), ['error']);
	assert.match(u.flags[0].text, /nicht angenommen/);
	assert.equal(u.auto, true, 'die andere lädt noch');
	assert.equal(deviceRows({ units: [{ error: 'x', errorStatus: 400 }] })[0].auto, false, 'endgültig abgewiesen');
	for (const errorStatus of [0, 401, 429, 503]) assert.equal(deviceRows({ units: [{ error: 'x', errorStatus }] })[0].auto, true, String(errorStatus));
	assert.equal(deviceRows({ activities: [{ error: 'x' }] })[0].auto, false);
	assert.equal(p.auto, false, 'ein abgewiesenes Foto lädt nicht von selbst wieder hoch');
	assert.equal(deviceRows({ photos: [{ error: 'x' }, {}] })[0].auto, true);
	assert.match(deviceRows({ photos: null })[0].flags[0].text, /nicht prüfen/);
	const auto = (live) => deviceRows({ live })[0].auto;
	assert.deepEqual(['net', 'conflict', 'ended', 'blocked', 'hr'].map(auto), [true, true, true, false, false]);
});

test('Verschlüsselung fehlt bzw. gesperrt: eigene Zeile mit Weg zur Verschlüsselung, kein Versprechen übers Netz', () => {
	const fields = [{ field: 'profile', secret: true }, { field: 'plates' }];
	const rows = deviceRows({ fields, photos: [{}], sealed: true, vault: 'needed' });
	assert.deepEqual(brief(rows), [['photos', '1\u00a0Fortschrittsfoto', '', false], ['fields', 'Angaben', 'Scheiben', true], ['sealed', 'Geschützte Angaben', 'Körperprofil', false]]);
	assert.equal(rows[2].href, '/einstellungen/sicherheit');
	assert.equal(rows[2].flags[0].text, 'Erst die Verschlüsselung einrichten');
	const locked = deviceRows({ fields: fields.slice(0, 1), vault: 'locked' });
	assert.deepEqual([locked[0].title, locked[0].flags[0].text], ['Angaben', 'Erst dieses Gerät entsperren']);
	assert.equal(deviceNote(locked, { online: false }), '');
	// Pausengrund am Bestandskonto: nur hier, solange die freiwillige Verschlüsselung fehlt
	const note = deviceRows({ fields: [{ field: 'break_notes', secret: true, localOnly: true }], vault: 'off' });
	assert.deepEqual([note[0].value, note[0].auto], ['Gründe deiner Pausen', false]);
});

test('letzter Abgleich in Worten: heute, gestern, Datum ohne führende Null', () => {
	const now = new Date(2026, 11, 30, 10, 0);
	const at = (...a) => new Date(...a).toISOString();
	assert.equal(syncedText(at(2026, 11, 30, 9, 5), now), 'Zuletzt abgeglichen: heute, 09:05');
	assert.equal(syncedText(at(2026, 11, 29, 23, 59), now), 'Zuletzt abgeglichen: gestern, 23:59');
	assert.equal(syncedText(at(2026, 11, 6, 7, 0), now), 'Zuletzt abgeglichen: 6.12., 07:00');
	assert.equal(syncedText(at(2025, 0, 6, 7, 0), now), 'Zuletzt abgeglichen: 6.1.2025, 07:00');
	assert.equal(syncedText('', now), '');
	assert.equal(syncedText('kaputt', now), '');
});

test('Zeitpunkt nur, wenn der Server für alle Felder geantwortet hat; Änderungen melden sich', async () => {
	login();
	let down = true;
	const offline = Object.assign(new Error('offline'), { status: 0 });
	const rec = {};
	pb.collection = () => ({
		getOne: async () => { if (down) throw offline; return { ...rec }; },
		update: async (id, data) => { if (down) throw offline; return Object.assign(rec, data); }
	});
	let seen = 0;
	const off = onUserFields(() => seen++);
	setLoadStep('bp', 5);
	assert.ok(seen > 0);
	await syncUserFields();
	assert.equal(syncedAt(), '', 'ohne Verbindung kein Abgleich');
	assert.deepEqual(waitingUserFields().map((f) => f.field), ['load_steps']);
	down = false;
	await syncUserFields();
	assert.ok(Date.now() - +new Date(syncedAt()) < 5000);
	assert.deepEqual(waitingUserFields(), []);
	off();
	const before = seen;
	await syncUserFields();
	assert.equal(seen, before, 'abgemeldet');
});

test('Pausengrund ohne Verschlüsselung: nur auf dem Gerät; wieder gelöscht wartet nichts mehr', async () => {
	login();
	pb.collection = () => ({ getOne: async () => ({}), update: async () => ({}) });
	breakNotes.set({ '2026-12-18': 'krank' });
	await breakNotes.sync();
	assert.deepEqual(waitingUserFields().map((f) => [f.field, f.localOnly]), [['break_notes', true]]);
	breakNotes.set({});
	await breakNotes.sync();
	assert.deepEqual(waitingUserFields(), []);
	assert.equal(pendingUserFields(), 0);
});

test('neues Konto ohne Verschlüsselung: Notiz angelegt wartet, wieder gelöscht nicht mehr', async () => {
	const { exNotes } = await import('../../src/lib/exNotes.js');
	login({ created: '2026-12-05 09:00:00.000Z' });
	pb.collection = () => ({ getOne: async () => ({}), update: async () => ({}) });
	exNotes.set({ bp: 'Sitz 4' });
	assert.deepEqual(waitingUserFields().map((f) => f.field), ['ex_notes']);
	exNotes.set({});
	assert.deepEqual(waitingUserFields(), []);
});
