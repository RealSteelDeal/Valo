import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showsTabs, activeTab, normPath } from '../../src/lib/nav.js';

test('Tab-Leiste: Tab-Seiten, /plan und /plan/uebungen, nicht im Routineneditor und in der Einheit', () => {
	for (const p of ['/', '/einheiten/', '/koerper', '/auswertung', '/einstellungen', '/plan', '/plan/', '/plan/uebungen', '/koerper/fotos', '/koerper/fotos/']) assert.equal(showsTabs(p), true, p);
	for (const p of ['/plan/routine', '/plan/aktualisieren', '/plan/aktualisieren/', '/einheit', '/einheiten/bearbeiten', '/einstellungen/training', '/einstellungen/sicherheit', '/koerper/aktivitaet', '/planx', '/datenschutz', '/ueber', '/ueber/lizenzen', '/einstellungen/bildnachweise']) assert.equal(showsTabs(p), false, p);
});

test('Aktiver Tab: Tab-Seite selbst, Unterseite nach Herkunft, sonst Start', () => {
	assert.equal(normPath('/einheiten/'), '/einheiten');
	assert.equal(activeTab('/koerper'), '/koerper');
	assert.equal(activeTab('/einheiten/', '/'), '/einheiten');
	assert.equal(activeTab('/plan', '/einstellungen'), '/einstellungen');
	assert.equal(activeTab('/plan/uebungen/', '/einstellungen'), '/einstellungen');
	assert.equal(activeTab('/plan', '/'), '/');
	assert.equal(activeTab('/plan'), '/');
	assert.equal(activeTab('/plan', '/plan/routine'), '/');
	assert.equal(activeTab('/plan/routine', '/einstellungen'), null);
	assert.equal(activeTab('/plan/aktualisieren', '/einstellungen'), null);
	// Fortschrittsfotos: von Körper aus „Körper“, direkt geöffnet „Start“ (Konzept koerper-p4.md 3.4.1)
	assert.equal(activeTab('/koerper/fotos', '/koerper'), '/koerper');
	assert.equal(activeTab('/koerper/fotos'), '/');
});
