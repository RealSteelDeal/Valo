import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showsTabs, showsSideNav, sideTab, activeTab, parentTab, normPath, TAB_PATHS, verlaufTabs, legacyTarget, shallowGoto } from '../../src/lib/nav.js';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';

test('Tabs (Verschlanken V20 b): Start · Plan · Verlauf · Körper · Einstellungen; Schulter bleibt als Segment', () => {
	assert.deepEqual(TAB_PATHS, ['/', '/plan', '/verlauf', '/koerper', '/einstellungen']);
	assert.deepEqual(verlaufTabs(true).map(([, l]) => l), ['Überblick', 'Übungen', 'Ausdauer', 'Schulter', 'Einheiten']);
	assert.deepEqual(verlaufTabs(false).map(([, l]) => l), ['Überblick', 'Übungen', 'Ausdauer', 'Einheiten']); // ohne Einschränkung (31. 12. 2026)
});

test('Tab-Leiste: Tab-Seiten, Unterseiten und alte Pfade, nicht im Routineneditor und in der Einheit', () => {
	for (const p of ['/', '/plan', '/plan/', '/verlauf', '/verlauf/', '/koerper', '/einstellungen', '/einstellungen/puls', '/einstellungen/darstellung/farben', '/plan/uebungen', '/koerper/fotos', '/koerper/fotos/', '/einheiten/', '/auswertung']) assert.equal(showsTabs(p), true, p);
	for (const p of ['/plan/routine', '/plan/aktualisieren', '/plan/aktualisieren/', '/einheit', '/einheiten/bearbeiten', '/einstellungen/training', '/einstellungen/sicherheit', '/koerper/aktivitaet', '/intervall', '/planx', '/verlaufx', '/datenschutz', '/ueber', '/ueber/lizenzen', '/einstellungen/bildnachweise']) assert.equal(showsTabs(p), false, p);
});

test('Aktiver Tab: Tab-Seite selbst, alte Pfade „Verlauf“, Unterseite ihr Eltern-Tab (S20/V39)', () => {
	assert.equal(normPath('/einheiten/'), '/einheiten');
	assert.equal(activeTab('/koerper'), '/koerper');
	assert.equal(activeTab('/plan'), '/plan');
	assert.equal(activeTab('/plan', '/einstellungen'), '/plan');
	assert.equal(activeTab('/verlauf/', '/'), '/verlauf');
	assert.equal(activeTab('/einheiten/', '/'), '/verlauf');
	assert.equal(activeTab('/auswertung'), '/verlauf');
	assert.equal(activeTab('/plan/uebungen/'), '/plan');
	assert.equal(activeTab('/plan/uebungen'), '/plan');
	assert.equal(activeTab('/plan/routine'), null);
	assert.equal(activeTab('/plan/aktualisieren'), null);
	// Fortschrittsfotos: auch direkt geöffnet „Körper“ (vorher „Start“, Prüfung 14. 12. 2026)
	assert.equal(activeTab('/koerper/fotos'), '/koerper');
	assert.equal(parentTab('/einstellungen/training'), '/einstellungen');
	for (const p of SETTINGS_PAGES) assert.equal(activeTab(p), '/einstellungen', p);
	assert.equal(parentTab('/planx'), '/');
});

test('Weiterleitung alter Pfade: /einheiten und /auswertung bleiben gültig (Links älterer Stände, Mitteilungen)', () => {
	// Wochenrückblick (Web Push in push/scheduled.go, lokale Mitteilung in localNotify.js) öffnet /auswertung
	assert.equal(legacyTarget('/auswertung'), '/verlauf');
	assert.equal(legacyTarget('/auswertung', '?tab=woche'), '/verlauf');
	assert.equal(legacyTarget('/auswertung', '?tab=uebung&u=bp'), '/verlauf?tab=uebung&u=bp');
	assert.equal(legacyTarget('/auswertung', '?tab=schulter'), '/verlauf?tab=schulter');
	assert.equal(legacyTarget('/auswertung', '?tab=unbekannt'), '/verlauf');
	assert.equal(legacyTarget('/auswertung', '?tab=gewicht'), '/koerper');
	assert.equal(legacyTarget('/auswertung', '?tab=export'), '/einstellungen/daten#export');
	assert.equal(legacyTarget('/auswertung/', '', '#saetze'), '/verlauf#saetze');
	assert.equal(legacyTarget('/einheiten/'), '/verlauf?tab=einheiten');
	assert.equal(legacyTarget('/einheiten/', '?gespeichert'), '/verlauf?tab=einheiten&gespeichert');
	assert.equal(legacyTarget('/einheiten/', '?aktivitaet=wartet'), '/verlauf?tab=einheiten&aktivitaet=wartet');
	assert.equal(legacyTarget('/einheiten', '?tab=schulter&geloescht'), '/verlauf?tab=einheiten&geloescht');
	assert.equal(legacyTarget('/plan'), null);
});

test('Breites Fenster: Navigation links auf jeder Seite außer Einheit und den Wegen vor der App', () => {
	for (const p of ['/', '/plan/routine', '/plan/woche', '/plan/aktualisieren', '/einheiten/bearbeiten', '/koerper/aktivitaet', '/intervall', '/einstellungen/training', '/einstellungen/sicherheit', '/ueber', '/ueber/lizenzen', '/datenschutz']) assert.equal(showsSideNav(p), true, p);
	for (const p of ['/einheit', '/einheit/', '/willkommen', '/einwilligung', '/registrieren']) assert.equal(showsSideNav(p), false, p);
	assert.equal(sideTab('/plan/routine'), '/plan');
	assert.equal(sideTab('/einheiten/bearbeiten'), '/verlauf');
	assert.equal(sideTab('/koerper/aktivitaet'), '/koerper');
	assert.equal(sideTab('/einstellungen/training'), '/einstellungen');
	assert.equal(sideTab('/ueber/lizenzen'), '/einstellungen');
	assert.equal(sideTab('/unbekannt'), null);
});

test('shallowGoto: nur `goto` mit `shallow` gilt nicht als Seitenwechsel, Zurück und echte Wechsel schon', () => {
	assert.equal(shallowGoto({ type: 'goto', shallow: true }), true);
	assert.equal(shallowGoto({ type: 'goto' }), false);
	assert.equal(shallowGoto({ type: 'goto', shallow: false }), false);
	assert.equal(shallowGoto({ type: 'popstate', shallow: true }), false);
	assert.equal(shallowGoto({ type: 'link' }), false);
});
