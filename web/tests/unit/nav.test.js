import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showsTabs, activeTab, normPath, TAB_PATHS, VERLAUF_TABS, verlaufHref, legacyTarget } from '../../src/lib/nav.js';

test('Tabs (Verschlanken V20 b): Start · Plan · Verlauf · Körper · Einstellungen; Schulter bleibt als Segment', () => {
	assert.deepEqual(TAB_PATHS, ['/', '/plan', '/verlauf', '/koerper', '/einstellungen']);
	assert.deepEqual(VERLAUF_TABS.map(([, l]) => l), ['Überblick', 'Übungen', 'Ausdauer', 'Schulter', 'Einheiten']);
});

test('Tab-Leiste: Tab-Seiten, Unterseiten und alte Pfade, nicht im Routineneditor und in der Einheit', () => {
	for (const p of ['/', '/plan', '/plan/', '/verlauf', '/verlauf/', '/koerper', '/einstellungen', '/plan/uebungen', '/koerper/fotos', '/koerper/fotos/', '/einheiten/', '/auswertung']) assert.equal(showsTabs(p), true, p);
	for (const p of ['/plan/routine', '/plan/aktualisieren', '/plan/aktualisieren/', '/einheit', '/einheiten/bearbeiten', '/einstellungen/training', '/einstellungen/sicherheit', '/koerper/aktivitaet', '/planx', '/verlaufx', '/datenschutz', '/ueber', '/ueber/lizenzen', '/einstellungen/bildnachweise']) assert.equal(showsTabs(p), false, p);
});

test('Aktiver Tab: Tab-Seite selbst, alte Pfade „Verlauf“, Unterseite nach Herkunft, sonst Start', () => {
	assert.equal(normPath('/einheiten/'), '/einheiten');
	assert.equal(activeTab('/koerper'), '/koerper');
	assert.equal(activeTab('/plan'), '/plan');
	assert.equal(activeTab('/plan', '/einstellungen'), '/plan');
	assert.equal(activeTab('/verlauf/', '/'), '/verlauf');
	assert.equal(activeTab('/einheiten/', '/'), '/verlauf');
	assert.equal(activeTab('/auswertung'), '/verlauf');
	assert.equal(activeTab('/plan/uebungen/', '/plan'), '/plan');
	assert.equal(activeTab('/plan/uebungen'), '/');
	assert.equal(activeTab('/plan/routine', '/plan'), null);
	assert.equal(activeTab('/plan/aktualisieren', '/plan'), null);
	// Fortschrittsfotos: von Körper aus „Körper“, direkt geöffnet „Start“ (Konzept koerper-p4.md 3.4.1)
	assert.equal(activeTab('/koerper/fotos', '/koerper'), '/koerper');
	assert.equal(activeTab('/koerper/fotos'), '/');
});

test('verlaufHref: Segment und Hinweis-Parameter ohne Wert', () => {
	assert.equal(verlaufHref(), '/verlauf');
	assert.equal(verlaufHref('einheiten'), '/verlauf?tab=einheiten');
	assert.equal(verlaufHref('einheiten', { gespeichert: '' }), '/verlauf?tab=einheiten&gespeichert');
	assert.equal(verlaufHref('uebung', { u: 'bp' }), '/verlauf?tab=uebung&u=bp');
});

test('Weiterleitung alter Pfade: /einheiten und /auswertung bleiben gültig (Links älterer Stände, Mitteilungen)', () => {
	// Wochenrückblick (Web Push in push/scheduled.go, lokale Mitteilung in localNotify.js) öffnet /auswertung
	assert.equal(legacyTarget('/auswertung'), '/verlauf');
	assert.equal(legacyTarget('/auswertung', '?tab=woche'), '/verlauf');
	assert.equal(legacyTarget('/auswertung', '?tab=uebung&u=bp'), '/verlauf?tab=uebung&u=bp');
	assert.equal(legacyTarget('/auswertung', '?tab=schulter'), '/verlauf?tab=schulter');
	assert.equal(legacyTarget('/auswertung', '?tab=unbekannt'), '/verlauf');
	assert.equal(legacyTarget('/auswertung', '?tab=gewicht'), '/koerper');
	assert.equal(legacyTarget('/auswertung', '?tab=export'), '/einstellungen#daten');
	assert.equal(legacyTarget('/auswertung/', '', '#saetze'), '/verlauf#saetze');
	assert.equal(legacyTarget('/einheiten/'), '/verlauf?tab=einheiten');
	assert.equal(legacyTarget('/einheiten/', '?gespeichert'), '/verlauf?tab=einheiten&gespeichert');
	assert.equal(legacyTarget('/einheiten/', '?aktivitaet=wartet'), '/verlauf?tab=einheiten&aktivitaet=wartet');
	assert.equal(legacyTarget('/einheiten', '?tab=schulter&geloescht'), '/verlauf?tab=einheiten&geloescht');
	assert.equal(legacyTarget('/plan'), null);
});
