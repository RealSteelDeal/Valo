// Code-Review 23. 12. 2026 (TEST-02): Die Testdaten (`loadSeed`) müssen dem Stand aller Migrationen entsprechen.
// Fehlt eine Daten-Migration in `FILES` (seed.js), prüfen Unit- und E2E-Tests einen Stand, den es am Server nicht
// mehr gibt (so geschehen mit `routine_names` und `cardio_five`). Dieser Test lässt jede Migration im Nachbau laufen,
// die dort ohne Fehler durchgeht (Schema-Migrationen brauchen Collections, die der Nachbau nicht kennt), und vergleicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { loadSeed, fakeApp, runMigration, FILES } from '../helpers/seed.js';

const all = readdirSync(new URL('../../../backend/pb_migrations/', import.meta.url)).filter((f) => f.endsWith('.js')).sort();
// Legen je Konto Daten an bzw. rechnen Kontodaten um; die Tests führen sie gezielt aus (`presetRoutines`, migration.test.js).
const PER_ACCOUNT = ['1796745800_routines_data.js'];
// Schema- und Einstellungs-Migrationen, die der Nachbau nicht ausführen kann (brauchen Collections, `app.db` oder Einstellungen).
const SKIPPED = [
	'1764230400_init_schema.js',
	'1796054400_push.js',
	'1796140800_enable_batch.js',
	'1796918900_hr_import.js',
	'1797005100_trusted_proxy.js',
	'1797177600_activities.js',
	'1797264000_invites.js',
	'1797264100_inviters.js',
	'1797264200_consent_log.js',
	'1797264300_users_auth_hardening.js',
	'1797523200_body_photos.js',
	'1797868800_push_ua_cleared.js',
	'1798041600_reports.js',
	'1798128000_offsite.js',
	'1798214400_passkeys.js',
	'1798560100_live_sessions.js',
	'1798992401_batch_body_size.js'
];

test('Testdaten = alle Migrationen: Übungen und Vorlagen wie am Server', () => {
	const out = { exercises: [], templates: [] };
	const app = fakeApp(out);
	const ran = [];
	const skipped = [];
	for (const f of all) {
		if (PER_ACCOUNT.includes(f)) continue;
		const before = structuredClone(out);
		try {
			runMigration(f, app);
			ran.push(f);
		} catch {
			skipped.push(f);
			// Nachbau kann diese Migration nicht (Schema): Stand davor wiederherstellen
			out.exercises = before.exercises;
			out.templates = before.templates;
		}
	}
	// Feste Liste: Eine neue Migration, die der Nachbau nicht ausführen kann, fällt hier auf, statt still zu fehlen.
	// Ändert sie Vorlagen oder Übungen, den Nachbau (`fakeApp`) erweitern; sonst hier eintragen.
	assert.deepEqual(skipped, SKIPPED, 'Migration läuft im Nachbau nicht (oder wieder): Liste SKIPPED prüfen');
	for (const f of FILES) assert.ok(all.includes(f), `${f} gibt es nicht mehr`);
	for (const f of FILES) assert.ok(ran.includes(f), `${f} läuft im Nachbau nicht`);
	const seed = loadSeed();
	assert.ok(seed.exercises.length >= 132);
	assert.deepEqual(seed.templates, out.templates, 'Vorlagen: eine Daten-Migration fehlt in FILES (tests/helpers/seed.js)');
	assert.deepEqual(seed.exercises, out.exercises, 'Übungen: eine Daten-Migration fehlt in FILES (tests/helpers/seed.js)');
});

test('loadSeed({ before }): Stand unmittelbar vor einer Migration', () => {
	const old = loadSeed({ before: '1798819801_routine_names.js' });
	assert.deepEqual(old.templates.map((t) => t.name), ['Ganzkörper · Krafttag', 'Mittwoch · Ausdauer']);
	assert.deepEqual(loadSeed().templates.map((t) => t.name), ['Ganzkörper · Kraft', 'Ausdauer']);
});
