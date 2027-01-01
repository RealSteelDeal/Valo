import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	POLICY_VERSION, POLICY_DATE, E2E_STAGE, NEW_ACCOUNT_POINTS, DRAFT_NOTE, PENDING, PRIVACY_SUMMARY, CORE_POINTS, DATA_CATEGORIES, RECIPIENTS,
	RIGHTS, RETENTION, NOTIFY_TEXT, pbBackupDays, backupRetention, operatorLines, serverLocation, shortVersion, appBuild, fmtDate,
	LOADING, OFFLINE, aboutState, POLICY_CHANGES, POLICY_NOTE, ENCRYPTION, ONBOARDING_FACTS, CONSENT_A_REQUIRED, REVOKE_A, REVOKE_B,
	LEGACY_PLAIN_POINT, LEGACY_PLAIN_REST, corePoints
} from '../../src/lib/privacy.js';
import { PHOTO_STORAGE, PHOTO_PRIVATE, PHOTO_EMPTY, PHOTO_OFFLINE, PHOTO_LATER, PHOTO_VAULT, PHOTO_READABLE, photoTexts } from '../../src/lib/photos.js';
import { POLICY_VERSION as CONSENT_POLICY } from '../../src/lib/consent.js';
import { entryFor } from '../../src/lib/storageInfo.js';
import { pageSource } from '../helpers/pageSource.js';

// Freunde-Paket F3 (Konzept 6.3, D31): Kein Text verspricht mehr Verschlüsselung, als gebaut ist. Stand F-E4: Stufe 1
// (E2E_STAGE 1, freunde-e2e.md 8): Angaben zu Körper und Gesundheit und Fotos nur verschlüsselt, sobald eingerichtet;
// Trainings, Puls, Schulterwert und Notizen bleiben Klartext (Stufe 2 später).
// P4-6: Änderungsliste der Fassung 2 und die Texte der Fotos-Seite gehören dazu. P4-7: Die Texte zur Verschlüsselung
// der Fotos (PHOTO_VAULT) stehen nur bei Konten, deren Fotos der Server nur verschlüsselt annimmt (eigener Test unten).
const PHOTO_TEXTS = [PHOTO_STORAGE, PHOTO_PRIVATE.title, PHOTO_PRIVATE.text, PHOTO_EMPTY, PHOTO_OFFLINE, PHOTO_LATER, PHOTO_VAULT.setupPrivate.title, PHOTO_VAULT.setupPrivate.text];
const ALL = () => [PRIVACY_SUMMARY, ...CORE_POINTS, ...NEW_ACCOUNT_POINTS, ...ENCRYPTION, ...DATA_CATEGORIES.flatMap((c) => [c.text, c.why]), ...RECIPIENTS, ...RIGHTS.map((r) => r.way), ...RETENTION, NOTIFY_TEXT, ...Object.values(POLICY_CHANGES).flat(), POLICY_NOTE, ...PHOTO_TEXTS, ...ONBOARDING_FACTS.map((f) => f.text), LEGACY_PLAIN_POINT, CONSENT_A_REQUIRED, REVOKE_A, REVOKE_B];
const page = readFileSync(new URL('../../src/routes/datenschutz/+page.svelte', import.meta.url), 'utf8');
const photoPage = readFileSync(new URL('../../src/routes/koerper/fotos/+page.svelte', import.meta.url), 'utf8');
const welcomePage = pageSource('willkommen');
const consentPage = readFileSync(new URL('../../src/routes/einwilligung/+page.svelte', import.meta.url), 'utf8');
const layoutPage = readFileSync(new URL('../../src/routes/+layout.svelte', import.meta.url), 'utf8');

test('Stufe 1: „nur verschlüsselt“ nur mit „eingerichtet“, Trainings und Puls ehrlich unverschlüsselt', () => {
	assert.equal(E2E_STAGE, 1);
	const setUp = /einricht|Einricht|eingerichtet|Eingerichtet/;
	for (const t of ALL()) {
		// Das Versprechen „am Server nur verschlüsselt“ steht nie ohne die Bedingung, dass die Verschlüsselung eingerichtet ist
		if (/nur verschlüsselt/.test(t)) assert.match(t, setUp, t);
		// Trainings, Puls, Schulterwert, Aktivitäten: nie als verschlüsselt beschrieben (erst Stufe 2)
		for (const sentence of t.split(/(?<=[.;])\s+/)) {
			if (/\bTrainings\b|Puls|Schulterwert|Aktivitäten/.test(sentence)) {
				assert.doesNotMatch(sentence.replace(/unverschlüsselt/g, ''), /verschlüsselt(?!e Angaben speicherst)/, sentence);
			}
		}
	}
	// die Datenschutzseite trägt keinen eigenen Wortlaut mehr (früher „gibt es noch nicht“)
	assert.ok(page.includes('ENCRYPTION'));
	assert.doesNotMatch(page, /gibt es noch nicht/);
	assert.equal(PRIVACY_SUMMARY.split('. ').length, 1, 'ein Satz');
	assert.equal(CORE_POINTS.length, 3);
	assert.ok(CORE_POINTS.some((p) => /unverschlüsselt am Server/.test(p) && /Betreiber/.test(p)));
	assert.ok(CORE_POINTS.some((p) => /verschlüsselt die App auf deinem Gerät, sobald du die Verschlüsselung einrichtest/.test(p) && /4\.12\.2026/.test(p)));
	// Konzept 8 und 7.9: Tatsachen der Technik, je ein Satz
	const enc = ENCRYPTION.join(' ');
	assert.match(enc, /HTTPS/);
	assert.match(enc, /Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten, Notizen zu Übungen, Tipp-Einstellungen/);
	assert.match(enc, /Wochenrückblick/);
	assert.match(enc, /höchstens 14 Tage, unverschlüsselt am Server/);
	assert.match(enc, /Der Server sieht, dass und wann du verschlüsselte Angaben speicherst/);
	assert.match(enc, /Auf deinem Gerät speichert die App deine Angaben lesbar/, 'lokaler Cache (7.9)');
	assert.match(enc, /verloren – auch für den Betreiber/);
	assert.match(enc, /Sicherungen des Servers/, 'ältere Stände in Sicherungen (9)');
	assert.ok(enc.includes(PHOTO_READABLE.replace('Zeitpunkt des Hochladens', '')), 'lesbare Angaben der Fotos wie auf der Fotos-Seite');
});

test('Entwurf, Fassung, Pflichtangaben', () => {
	assert.equal(POLICY_VERSION, CONSENT_POLICY);
	assert.match(POLICY_DATE, /^\d{4}-\d{2}-\d{2}$/);
	assert.equal(fmtDate(POLICY_DATE), '1.1.2027');
	assert.match(DRAFT_NOTE, /Fachperson/);
	assert.match(DRAFT_NOTE, /ohne Rechtsberatung/);
	assert.ok(page.includes('DRAFT_NOTE') && page.includes('POLICY_VERSION'));
	// Passwort „als Hash“, nicht „verschlüsselt“ (Korrektur am Musterbuch, 3.7)
	assert.match(DATA_CATEGORIES[0].text, /Hash/);
	assert.ok(RIGHTS.some((r) => /Beschwerde/.test(r.title)));
	assert.ok(RETENTION.some((r) => /14 Tage/.test(r)) && RETENTION.some((r) => /5 Tage/.test(r)));
	assert.ok(RECIPIENTS.some((r) => /keine Werbung, keine Analyse, kein Tracking/.test(r)));
	assert.match(NOTIFY_TEXT, /keine Angaben aus Trainingsprofil oder Körperdaten/);
	// Keine Personendaten im Repo: Betreiber nur aus /api/about
	assert.ok(!/@|schuetters/i.test(ALL().join(' ')));
});

test('Sicherungen: längere Frist aus PocketBase und Hoster, sonst „Angaben folgen“', () => {
	assert.equal(pbBackupDays({ cron: '17 2 * * *', keep: 7 }), 7);
	assert.equal(pbBackupDays({ cron: '0 3 * * 0', keep: 4 }), 28);
	assert.equal(pbBackupDays({ cron: '', keep: 0 }), 0);
	assert.equal(pbBackupDays({ cron: '*/5 * * * *', keep: 3 }), null);
	assert.equal(pbBackupDays({ cron: '0 3 1 * *', keep: 3 }), null);
	assert.equal(pbBackupDays({ cron: '17 2 * * *', keep: 0 }), null);
	assert.equal(pbBackupDays(undefined), 0);
	const about = (host, backups = { cron: '17 2 * * *', keep: 7 }) => ({ backups, host_backup_days: host });
	assert.deepEqual(backupRetention(about(null)), { days: null, text: `Sicherungen: ${PENDING}.` });
	assert.equal(backupRetention(about(14)).days, 14);
	assert.match(backupRetention(about(14)).text, /spätestens 14 Tagen/);
	assert.equal(backupRetention(about(3)).days, 7);
	assert.equal(backupRetention(about(1, { cron: '', keep: 0 })).text.includes('1 Tag '), true);
	assert.equal(backupRetention(about(0, { cron: '', keep: 0 })).days, 0);
	assert.equal(backupRetention(about(14, { cron: '*/5 * * * *', keep: 3 })).days, null);
	assert.equal(backupRetention(null).days, null);
});

test('Betreiber, Standort, Version: ohne Werte „Angaben folgen“', () => {
	assert.deepEqual(operatorLines(null).map((o) => o.value), [PENDING, PENDING, PENDING]);
	assert.deepEqual(operatorLines({ operator: { name: ' A ', contact: 'b', place: '' } }).map((o) => o.value), ['A', 'b', PENDING]);
	assert.equal(serverLocation({ server_location: 'EU' }), 'EU');
	assert.equal(serverLocation({}), PENDING);
	assert.equal(shortVersion('0123456789abcdef0123456789abcdef01234567'), '0123456');
	assert.equal(shortVersion(''), PENDING);
	assert.equal(shortVersion('test'), 'test');
	assert.equal(appBuild(''), PENDING);
	assert.equal(appBuild('abc'), 'abc');
	assert.match(appBuild(String(new Date(2026, 11, 5, 14, 3).getTime())), /^5\.12\.2026, 14:03$/);
});

test('Empfänger und Speicherdauer: Push-Dienste lesen keine Inhalte, gesendete Mitteilungen bleiben 30 Tage', () => {
	// backend/push/push.go verschlüsselt den Inhalt für das Abo (RFC 8291); der Push-Dienst sieht nur Zeitpunkt und Größe.
	const push = RECIPIENTS.find((r) => /Push-Dienste/.test(r));
	assert.match(push, /nicht lesen/);
	assert.match(push, /Zeitpunkt und Größe/);
	// seit Fassung 22 kommen Erinnerungen der iPhone-App über Apple, vom Server verschlüsselt (Test „Fassung 22“)
	assert.match(push, /iPhone-App[^.]*Apples Push-Dienst/);
	assert.doesNotMatch(ALL().join(' '), /sehen Titel und Text|Geräthersteller/);
	// push_jobs räumt der Server nicht auf (nur mit dem Konto gelöscht): ehrlich benennen
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Mitteilungen').text, /geplante und gesendete Mitteilungen mit Titel und Text/);
	assert.ok(RETENTION.some((r) => /^Gesendete und abgesagte Mitteilungen \(Titel und Text\): 30 Tage/.test(r)));
});

test('Server-Angaben: „wird geladen …“ bis zur Antwort, ohne Netz eigener Text, „Angaben folgen“ nur nach einer Antwort', () => {
	assert.equal(aboutState(false, null), 'loading');
	assert.equal(aboutState(true, null), 'offline');
	assert.equal(aboutState(true, {}), 'ok');
	const full = { operator: { name: 'A', contact: 'b', place: 'c' }, server_location: 'EU', version: 'abcdef0123', backups: { cron: '17 2 * * *', keep: 7 }, host_backup_days: 14 };
	assert.deepEqual(operatorLines(null, 'loading').map((o) => o.value), [LOADING, LOADING, LOADING]);
	assert.deepEqual(operatorLines(null, 'offline').map((o) => o.value), [OFFLINE, OFFLINE, OFFLINE]);
	assert.deepEqual(operatorLines(full, 'ok').map((o) => o.value), ['A', 'b', 'c']);
	assert.equal(serverLocation(null, 'loading'), LOADING);
	assert.equal(serverLocation(null, 'offline'), OFFLINE);
	assert.equal(shortVersion(undefined, 'loading'), LOADING);
	assert.equal(shortVersion(undefined, 'offline'), OFFLINE);
	assert.equal(shortVersion(full.version, 'ok'), 'abcdef0');
	assert.deepEqual(backupRetention(null, 'loading'), { days: null, text: `Sicherungen: ${LOADING}` });
	assert.deepEqual(backupRetention(null, 'offline'), { days: null, text: `Sicherungen: ${OFFLINE}.` });
	assert.equal(backupRetention(full, 'ok').days, 14);
	for (const t of [LOADING, OFFLINE]) assert.notEqual(t, PENDING);
	// Beide Seiten zeigen bis zur Antwort nicht „Angaben folgen“ und ohne Netz den Hinweis
	const ueber = readFileSync(new URL('../../src/routes/ueber/+page.svelte', import.meta.url), 'utf8');
	for (const src of [page, ueber]) {
		assert.match(src, /aboutState\(loaded, about\)/);
		assert.match(src, /operatorLines\(about, state\)/);
		assert.match(src, /serverLocation\(about, state\)/);
		assert.match(src, /Diese Angaben kommen vom Server; ohne Netz stehen sie hier nicht\./);
	}
	assert.match(page, /backupRetention\(about, state\)/);
	assert.match(ueber, /shortVersion\(about\?\.version, state\)/);
});

test('Fassung 2 (P4-6): Änderungsliste mit Fotos, Aktivitäten und eigenen Messwerten, Kurztexte nennen sie', () => {
	const changes = POLICY_CHANGES[2];
	assert.ok(Array.isArray(changes) && changes.length === 3);
	const fotos = changes.find((c) => /Fortschrittsfotos/.test(c));
	assert.match(fotos, /unverschlüsselt/, 'Speicherort und Stand der Verschlüsselung');
	assert.match(fotos, /Sicherungen/);
	assert.match(fotos, /Alle Fotos sichern/, 'Übertragbarkeit');
	assert.match(fotos, /ohne Standort- und Kameradaten/);
	assert.ok(changes.some((c) => /Aktivitäten außerhalb des Studios/.test(c) && /Trainings/.test(c)));
	assert.ok(changes.some((c) => /Eigene Messwerte/.test(c) && /Körperdaten/.test(c)));
	// Kurztexte (Freunde 6.3): Fotos bei der Verschlüsselung, Aktivitäten bei „unverschlüsselt“ (seit Fassung 3)
	assert.ok(CORE_POINTS.some((p) => /Fortschrittsfotos/.test(p) && /einrichtest/.test(p)));
	assert.ok(CORE_POINTS.some((p) => /sonstige Aktivitäten/.test(p) && /unverschlüsselt/.test(p)), 'seit Fassung 8 „sonstige Aktivitäten“');
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Fortschrittsfotos'));
	assert.ok(DATA_CATEGORIES.some((c) => /eigene Messwerte/.test(c.text)));
	assert.ok(RIGHTS.some((r) => /Alle Fotos sichern/.test(r.way)));
	assert.ok(RETENTION.some((r) => /Fortschrittsfotos/.test(r)));
	assert.ok(page.includes('POLICY_CHANGES'), 'die Datenschutzseite zeigt die Änderungen');
	assert.ok(photoPage.includes('photoTexts(account)') && photoPage.includes('texts.private'), 'PHOTO_STORAGE über photoTexts');
});

test('Fassung 3 (F-E4): Verschlüsselung auf dem Gerät, Pflicht für neue Konten, Trainings bleiben Klartext', () => {
	const changes = POLICY_CHANGES[3];
	assert.equal(changes.length, 3);
	assert.ok(changes.some((c) => /Neu: Verschlüsselung auf deinem Gerät/.test(c) && /Einstellungen → Konto → Verschlüsselung/.test(c)));
	assert.ok(changes.some((c) => /4\.12\.2026/.test(c) && /erst nach dem Einrichten/.test(c) && /freiwillig/.test(c)));
	assert.ok(changes.some((c) => /Puls/.test(c) && /unverschlüsselt/.test(c)));
});

test('Fassung 4 (Erfolge EF-1): Pausen der Serie gehören zu den Trainings, nur Datum, kein Grund', () => {
	const changes = POLICY_CHANGES[4];
	const pause = changes.find((c) => /Serie pausieren/.test(c));
	assert.ok(pause, 'Änderung „Serie pausieren“ steht in der Liste');
	assert.match(pause, /nur Datum, kein Grund/);
	assert.match(pause, /Trainings/);
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Trainings' && /Pausen \(Beginn und Ende, je Woche die ausgesetzten Termine\)/.test(c.text)));
	// Fassung und Datum gehören zusammen (neue Fassung = neues Datum)
	assert.ok(POLICY_DATE >= '2026-12-07');
});

test('Fassung 11 (9. 12. 2026, Melden): Meldungen als eigene Kategorie, unverschlüsselt, nur für den Betreiber', () => {
	assert.ok(POLICY_VERSION >= 11);
	assert.ok(POLICY_DATE >= '2026-12-09');
	const c = POLICY_CHANGES[11].join(' ');
	assert.match(c, /^Neu: Melden\./);
	assert.match(c, /Was mitgeht, siehst du vor dem Senden/);
	assert.match(c, /Trainings-, Körper- und Gesundheitsdaten schickt die App dabei nicht mit/);
	assert.match(c, /was du selbst in den Text schreibst oder im Bild zeigst, geht mit/);
	assert.match(c, /unverschlüsselt am Server/, 'kein Versprechen von Verschlüsselung');
	assert.match(c, /nur der Betreiber liest sie/);
	assert.match(c, /Datenexport \(ohne das Bild\)/);
	const cat = DATA_CATEGORIES.find((x) => x.title === 'Meldungen');
	assert.ok(cat && /optional ein Bild/.test(cat.text) && /technische Angaben/.test(cat.text) && /Nur der Betreiber/.test(cat.why));
	const privacy = readFileSync(new URL('../../src/lib/privacy.js', import.meta.url), 'utf8');
	assert.match(privacy, /'Meldungen \(Text, Bild, technische Angaben\): bis der Betreiber sie löscht, spätestens bis dein Konto gelöscht wird/);
	assert.match(privacy, /Meldungen über „Melden“ \(Text, Bild, technische Angaben\) liegen am Server unverschlüsselt/);
	assert.match(privacy, /Meldungen stehen mit Text und technischen Angaben in der Datei, ohne das Bild/);
	// der Export am Server liefert genau das (Text und Angaben, vom Bild nur has_image)
	const exp = readFileSync(new URL('../../../backend/account/export.go', import.meta.url), 'utf8');
	assert.match(exp, /"reports":\s+\{"id", "kind", "text", "context", "created"\}/);
	assert.match(exp, /m\["has_image"\]/);
});

test('Fassung 10 (9. 12. 2026, Erfolge EF-5): Monatsaufgabe in der Kategorie Trainings, kein Versprechen', () => {
	assert.ok(POLICY_VERSION >= 10);
	assert.ok(POLICY_DATE >= '2026-12-09');
	const c = POLICY_CHANGES[10].join(' ');
	assert.match(c, /Monatsaufgabe/);
	assert.match(c, /Trainings/);
	assert.doesNotMatch(c, /verschlüsselt|Gewicht|Puls|Schulter|kcal/);
	assert.ok(DATA_CATEGORIES.some((x) => x.title === 'Trainings' && /Monatsaufgabe/.test(x.text)));
	assert.match(entryFor('tl-progress').purpose, /Monatsaufgabe/);
});

test('Fassung 9 (8. 12. 2026, Freunde F8): Konto mit Einladung, was die einladende Person sieht, Reset durch sie', () => {
	assert.ok(POLICY_VERSION >= 9);
	const changes = POLICY_CHANGES[9].join(' ');
	assert.match(changes, /Einladungscode/);
	assert.match(changes, /Namen bzw\. deine E-Mail und den Tag/);
	assert.match(changes, /Code zum Zurücksetzen/);
	assert.doesNotMatch(changes, /verschlüsselt/, 'kein Versprechen');
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Konto' && /optional ein Name/.test(c.text) && /wer eingeladen hat/.test(c.text)));
	assert.ok(RECIPIENTS.some((r) => /eingeladen hat/.test(r) && /keine Trainings-, Körper- oder Gesundheitsangaben/.test(r)));
});

test('Fassung 5 (Erfolge EF-2): gezeigte Meilensteine (nur Kennung und Datum) gehören zu den Trainings', () => {
	const [m] = POLICY_CHANGES[5];
	assert.match(m, /^Neu: Meilensteine\./);
	assert.match(m, /nur Kennung und Datum/);
	assert.match(m, /anderen Gerät/);
	assert.match(m, /Trainings/);
	assert.doesNotMatch(m, /verschlüsselt/, 'progress bleibt Klartext, kein Versprechen');
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Trainings' && /Pausen \(Beginn und Ende, je Woche die ausgesetzten Termine\)/.test(c.text) && /Meilensteine dir schon gezeigt wurden \(Kennung und Datum\)/.test(c.text)));
	// die Speicherliste „Auf deinem Gerät“ nennt beim Spiegel tl-progress dasselbe wie die Kategorie
	const mirror = entryFor('tl-progress');
	assert.match(mirror.purpose, /Pausen \(Beginn und Ende, je Woche die ausgesetzten Termine\)/);
	assert.match(mirror.purpose, /Meilensteine dir schon gezeigt wurden \(Kennung und Datum\)/);
	assert.ok(POLICY_DATE >= '2026-12-07');
});

test('Fassung 6 (Erfolge EF-3): Schalter „Erfolge zeigen“ (nur an/aus) gehört zu den Trainings, Momente nur auf dem Gerät', () => {
	assert.ok(POLICY_VERSION >= 6);
	const [m] = POLICY_CHANGES[6];
	assert.match(m, /^Neu: Schalter „Erfolge zeigen“\./);
	assert.match(m, /ob er an oder aus ist/);
	assert.match(m, /Trainings/);
	assert.match(m, /nur dein Gerät/);
	assert.doesNotMatch(m, /verschlüsselt/, 'progress bleibt Klartext, kein Versprechen');
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Trainings' && /ob dir Erfolge gezeigt werden \(an\/aus\)/.test(c.text)));
	assert.match(entryFor('tl-progress').purpose, /ob dir Erfolge gezeigt werden/);
	// gezeigte Momente der Startseite: Kontodaten nur auf dem Gerät, ohne Werte
	const moments = entryFor('tl-moments');
	assert.equal(moments.scope, 'konto');
	assert.doesNotMatch(moments.purpose, /Gewicht \d|kg|Schulter/);
	assert.ok(POLICY_DATE >= '2026-12-07');
});

test('Fassung 7 (Erfolge EF-4): „Dein Jahr“ – nur der Tag des letzten Öffnens am Konto, Kategorie Trainings', () => {
	assert.ok(POLICY_VERSION >= 7);
	const [m] = POLICY_CHANGES[7];
	assert.match(m, /^Neu: „Dein Jahr“/);
	assert.match(m, /nur Datum/);
	assert.match(m, /Trainings/);
	assert.doesNotMatch(m, /verschlüsselt|Gewicht|Puls|Schulter|kcal/, 'nur Datum, kein Versprechen, keine Körperwerte');
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Trainings' && /wann du „Dein Jahr“ zuletzt geöffnet hast \(nur Datum\)/.test(c.text)));
	assert.match(entryFor('tl-progress').purpose, /wann du „Dein Jahr“ zuletzt geöffnet hast \(nur Datum\)/);
	assert.ok(POLICY_DATE >= '2026-12-07');
});

test('Fassung 8 (7. 12. 2026): „sonstige Aktivitäten“ und Ausdauer als ein Wert, keine neuen Daten', () => {
	assert.ok(POLICY_VERSION >= 8);
	const changes = POLICY_CHANGES[8];
	assert.ok(changes.some((c) => /„sonstige Aktivitäten“/.test(c) && /dasselbe wie bisher/.test(c) && /Trainings/.test(c)));
	assert.ok(changes.some((c) => /Ausdauer/.test(c) && /Wochenrückblick/.test(c) && /Neue Daten werden dafür nicht gespeichert/.test(c)));
	assert.doesNotMatch(changes.join(' '), /verschlüsselt/, 'kein Versprechen');
	// die aktuellen Texte nennen den alten Namen nicht mehr (die Änderungslisten älterer Fassungen bleiben, wie sie waren)
	for (const t of [...CORE_POINTS, LEGACY_PLAIN_REST, ...DATA_CATEGORIES.map((c) => c.text), entryFor('tl-activity-outbox').purpose]) {
		assert.doesNotMatch(t, /Aktivitäten außerhalb des Studios/, t);
	}
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Trainings' && /sonstige Aktivitäten/.test(c.text)));
	assert.match(NOTIFY_TEXT, /Ausdauer-Minuten \(mit den zählenden sonstigen Aktivitäten\)/);
});

test('Stand: Rückfrage bei neuer Fassung versprochen, weil es sie seit F6 gibt (/einwilligung)', () => {
	assert.match(POLICY_NOTE, /fragt die App beim nächsten Start einmal nach/);
	assert.ok(page.includes('POLICY_NOTE'));
	assert.ok(consentPage.includes("'policy'") && consentPage.includes('changesSince'), '/einwilligung zeigt die Änderungen der Fassung');
	assert.ok(layoutPage.includes('consentGate'), 'das Layout führt hin');
});

test('Fotos (P4-7): Texte zur Verschlüsselung nur bei Konten, deren Fotos nur verschlüsselt gesichert werden', () => {
	const legacy = { id: 'u1', created: '2025-11-27 09:00:00.000Z' };
	const fresh = { id: 'u2', created: '2026-12-05 09:00:00.000Z' };
	// Bestandskonto ohne e2e_on: weiter „unverschlüsselt am Server“, kein Wort über Verschlüsselung der Fotos
	assert.equal(photoTexts(legacy).storage, PHOTO_STORAGE);
	assert.equal(photoTexts(legacy).wait, '');
	// Neues Konto ohne Einrichten: nichts geht unverschlüsselt zum Server (backend/photos, vault.MustEncrypt)
	assert.match(photoTexts(fresh).storage, /erst nach dem Einrichten der Verschlüsselung, dann nur verschlüsselt/);
	assert.equal(photoTexts(fresh).wait, 'Bis du die Verschlüsselung einrichtest, bleiben Fotos nur auf diesem Gerät.');
	// ohne Einrichten liegen Fotos noch nicht am Konto: das sagt der Satz über dem Raster (Review P4-7, L-T80)
	assert.match(photoTexts(fresh).wait, /nur auf diesem Gerät/);
	assert.equal(photoTexts(legacy).private, PHOTO_PRIVATE);
	assert.match(photoTexts({ ...legacy, e2e_on: true }).storage, /Am Server von Valo liegen sie nur verschlüsselt; lesbar sind Datum, Ansicht/);
	// was im Klartext bleibt, steht vollständig dabei (3.5: date, pose, width/height, Dateigröße, Anzahl; Review P4-7);
	// keine Aussage über andere Angaben
	for (const w of [/Datum/, /Ansicht/, /Bildmaße/, /Dateigröße/, /Anzahl/, /Zeitpunkt/]) assert.match(PHOTO_READABLE, w);
	for (const t of [PHOTO_VAULT.storage, PHOTO_VAULT.setupStorage]) {
		assert.ok(t.includes(PHOTO_READABLE));
		assert.doesNotMatch(t, /Gesundheitsangaben|Körperdaten|Trainingsprofil/);
	}
	// Die Seite holt alle Texte über photoTexts bzw. PHOTO_VAULT, nie als eigenen Wortlaut
	assert.ok(photoPage.includes('photoTexts(') && photoPage.includes('PHOTO_VAULT'));
	assert.ok(photoPage.includes('texts.private.text') && !photoPage.includes('PHOTO_PRIVATE.text'), 'Kasten je Weg über photoTexts');
});

test('Onboarding „Deine Daten“: verspricht nicht mehr als die Kernpunkte (E7)', () => {
	assert.deepEqual(ONBOARDING_FACTS.map((f) => f.label), ['Was', 'Wo', 'Wofür', 'Nie']);
	// „Deine Daten“ sehen nur neue Konten (ab Stichtag): wie die Kernpunkte nur verschlüsselt, sobald eingerichtet,
	// bis dahin nur auf dem Gerät (F-E4, Stufe 1); nie „nur du liest es“ ohne Bedingung
	const wo = ONBOARDING_FACTS.find((f) => f.label === 'Wo').text;
	assert.match(wo, /nur verschlüsselt, sobald du die Verschlüsselung einrichtest/);
	assert.match(wo, /nur auf diesem Gerät/);
	// seit F6 Pflicht: ohne A speichert die App nichts am Server, deshalb kein „auch ohne Einwilligung“ mehr
	assert.doesNotMatch(ONBOARDING_FACTS[0].text, /ohne Einwilligung/);
	// lokal speichert die App weiter, nur nicht am Server (Review F6: kein Widerspruch im selben Absatz)
	assert.match(CONSENT_A_REQUIRED, /Ohne deine Einwilligung speichert die App nichts am Server/);
	assert.match(CONSENT_A_REQUIRED, /bleibt nur auf diesem Gerät/);
	assert.doesNotMatch(CONSENT_A_REQUIRED, /kann die App nichts speichern/);
	assert.match(REVOKE_A, /Konto löschst/);
	assert.match(REVOKE_B, /in den Einstellungen unter „Daten und Datenschutz“/);
	// Widerruf B steht mit seinem Weg auch in den Rechten
	assert.ok(RIGHTS.some((r) => /Widerruf/.test(r.title) && /Einstellungen unter „Daten und Datenschutz“/.test(r.way)));
	// Bestandskonto ohne Verschlüsselung: zweiter Kernpunkt sagt „unverschlüsselt“ statt Verschlüsselung zu versprechen
	assert.equal(corePoints(true, false)[1], LEGACY_PLAIN_POINT);
	assert.match(LEGACY_PLAIN_POINT, /derzeit unverschlüsselt am Server/);
	// … und ohne Dublette darunter (Ebene 1 (8), Review F6): der Betreiber-Satz und „ältere Konten“ nur einmal
	assert.equal(corePoints(true, false)[2], LEGACY_PLAIN_REST);
	const legacyPoints = corePoints(true, false).join(' ');
	assert.equal(legacyPoints.match(/Betreiber des Servers kann sie technisch lesen/g).length, 1);
	assert.doesNotMatch(legacyPoints, /älterer Konten/);
	assert.match(LEGACY_PLAIN_REST, /Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten/);
	assert.deepEqual(corePoints(true, true), CORE_POINTS);
	assert.deepEqual(corePoints(false, false), CORE_POINTS);
	assert.ok(welcomePage.includes('ONBOARDING_FACTS'), '/willkommen nimmt die Texte aus privacy.js');
	// „Was“ nennt Trainings und Puls; die gehen ins CSV, in den Wochenrückblick und mit verbundenem Apple Health dorthin.
	// „Nie“ darf CSV und Apple Health deshalb nur für Trainingsprofil und Körperdaten bzw. nur mit Bedingung nennen
	// (Review F6: die Einwilligung A stützt sich auf diesen Text).
	const was = ONBOARDING_FACTS.find((f) => f.label === 'Was').text;
	const nie = ONBOARDING_FACTS.find((f) => f.label === 'Nie').text;
	assert.match(was, /\bTrainings\b/);
	assert.match(was, /Puls/);
	for (const sentence of nie.split(/(?<=[.;])\s+/)) {
		if (/\bTrainings\b|Puls/.test(sentence)) assert.match(sentence, /nur, wenn du/, `„Nie“ ohne Bedingung für Trainings: ${sentence}`);
		if (/CSV/.test(sentence)) assert.match(sentence, /nur, wenn du sie selbst exportierst/, sentence);
	}
	const never = nie.split(/(?<=[.;])\s+/)[0];
	assert.match(never, /^Trainingsprofil und Körperdaten in Mitteilungstexten oder in Apple Health/);
	assert.doesNotMatch(never, /CSV/);
	assert.doesNotMatch(welcomePage, /nur du liest/);
	assert.doesNotMatch(welcomePage, /Angaben zum Training[^']*nur mit deiner Einwilligung/);
});

// Freunde F7 (Review): Reset-Codes kann seit F7 jedes Konto mit `can_reset` für selbst eingeladene Konten erzeugen;
// eingeladene Konten gibt es erst, wenn F8 die Registrierung öffnet. Konzept 3.5 Punkt 4: „Die Datenschutzseite sagt
// es offen.“ Spätestens mit RegistrationOpen muss der Text zum Zurücksetzen die einladende Person nennen.
test('Zurücksetzen durch die einladende Person: spätestens mit offener Registrierung auf der Datenschutzseite', () => {
	const goInvite = readFileSync(new URL('../../../backend/account/invite.go', import.meta.url), 'utf8');
	const open = /var RegistrationOpen = true/.test(goInvite);
	assert.ok(open || /var RegistrationOpen = false/.test(goInvite), 'Schalter RegistrationOpen nicht gefunden');
	const resetText = ENCRYPTION.find((t) => /zurücksetzen/.test(t));
	assert.ok(resetText, 'Text zum Zurücksetzen fehlt');
	if (open) assert.match(resetText, /einlad/i, 'Registrierung offen: Text muss die einladende Person mit Reset-Recht nennen');
});

test('Rechte: Export der Fotos wie exportFields.body_photos beschrieben (A39)', () => {
	const go = readFileSync(new URL('../../../backend/account/export.go', import.meta.url), 'utf8');
	const fields = go.match(/"body_photos":\s*\{([^}]*)\}/)[1].match(/"(\w+)"/g).map((f) => f.slice(1, -1));
	const way = RIGHTS.find((r) => /Auskunft/.test(r.title)).way;
	const words = { date: 'Datum', pose: 'Ansicht', width: 'Bildmaße', height: 'Bildmaße', created: 'Zeitpunkte', updated: 'Zeitpunkte' };
	for (const f of fields.filter((f) => f !== 'id')) assert.ok(words[f] && way.includes(words[f]), `${f} fehlt im Text`);
	assert.ok(/"encrypted"/.test(go) && way.includes('ob verschlüsselt'));
	assert.ok(way.includes('ohne die Bilder'));
});

test('Fassung 12 (13. 12. 2026, Sicherung außerhalb): Cloudflare als Empfänger, nur verschlüsselt, keine neuen Daten', () => {
	assert.ok(POLICY_VERSION >= 12);
	const c = POLICY_CHANGES[12].join(' ');
	assert.match(c, /^Neu: Sicherungen auch außerhalb des Servers\./);
	assert.match(c, /verschlüsselt jede Sicherung, bevor/);
	assert.match(c, /Cloudflare bekommt sie nur in verschlüsselter Form; den Schlüssel hat nur der Betreiber/);
	assert.match(c, /in der EU/);
	assert.match(c, /Neue Daten werden dafür nicht gespeichert/);
	const r = RECIPIENTS.find((x) => /^Cloudflare, Inc\. \(USA\) als Auftragsverarbeiter/.test(x));
	assert.ok(r, 'Cloudflare steht unter den Empfängern');
	assert.match(r, /verschlüsselt sie, bevor sie ihn verlassen/);
	assert.match(r, /Data Privacy Framework/);
	// Die unterschriebene Einwilligung a1 bleibt wahr: keine Angaben lesbar an andere Dienste
	assert.match(ONBOARDING_FACTS.find((f) => f.label === 'Nie').text, /keine deiner Angaben lesbar an andere Dienste/);
});

test('Fassung 13 (13. 12. 2026, Passkeys W2): Schlüssel, Name und letzte Benutzung am Konto, Export ohne Schlüssel', () => {
	assert.ok(POLICY_VERSION >= 13);
	const c = POLICY_CHANGES[13].join(' ');
	assert.match(c, /^Neu: Anmelden mit Passkey/);
	assert.match(c, /Gesicht oder Fingerabdruck verlassen dein Gerät nie/);
	assert.match(c, /in den Einstellungen unter „Anmeldung“/);
	assert.match(c, /nicht der Schlüssel/);
	const konto = DATA_CATEGORIES.find((d) => d.title === 'Konto').text;
	assert.match(konto, /je Passkey ein öffentlicher Schlüssel, eine Kennung, ein Name und wann er zuletzt benutzt wurde/);
	// Export wie exportFields.passkeys (ohne cred_id und Schlüssel)
	const go = readFileSync(new URL('../../../backend/account/export.go', import.meta.url), 'utf8');
	assert.match(go, /"passkeys":\s*\{[^}]*"name"[^}]*\}/);
	assert.doesNotMatch(/"passkeys":\s*\{[^}]*\}/.exec(go)[0], /cred_id|"data"/);
});

test('Fassung 14 (14. 12. 2026, laufende Einheit geräteübergreifend): Stand am Server, Geräteart, Ende, Export, Löschen', () => {
	assert.ok(POLICY_VERSION >= 14);
	const c = POLICY_CHANGES[14].join(' ');
	assert.match(c, /^Neu: Eine laufende Einheit auf einem anderen Gerät fortsetzen\./);
	assert.match(c, /unverschlüsselt wie deine gespeicherten Einheiten/);
	assert.match(c, /Art des Geräts/);
	assert.match(c, /Kennungen der letzten 20 beendeten Einheiten/);
	assert.match(c, /im Datenexport und wird mit dem Konto gelöscht/);
	assert.match(c, /Ohne deine Einwilligung bleibt die laufende Einheit nur auf dem Gerät/);
	assert.doesNotMatch(c, /→/, 'keine Pfeilketten (Wortliste U3)');
	assert.match(DATA_CATEGORIES.find((d) => d.title === 'Trainings').text, /die laufende Einheit, solange sie läuft/);
	assert.match(ENCRYPTION.join(' '), /und die laufende Einheit, solange sie läuft/, 'ehrlich: unverschlüsselt');
	// Grenze wie MaxEnded in backend/live, Export wie exportFields.live_sessions (ohne wid)
	const live = readFileSync(new URL('../../../backend/live/live.go', import.meta.url), 'utf8');
	assert.match(live, /MaxEnded\s*=\s*20\b/);
	const go = readFileSync(new URL('../../../backend/account/export.go', import.meta.url), 'utf8');
	assert.doesNotMatch(/"live_sessions":\s*\{[^}]*\}/.exec(go)[0], /"wid"/);
});

test('Fassung 15 (14. 12. 2026, verständlichere Texte, Prüfung K4/K9/K36): gleicher Inhalt, kein „nur du“, keine Pfeilketten, Kernpunkte für neue Konten', () => {
	assert.ok(POLICY_VERSION >= 15);
	assert.match(POLICY_CHANGES[15].join(' '), /^Verständlicher formuliert, inhaltlich gleich/);
	// „nur du siehst sie“ widersprach dem Satz, dass der Betreiber unverschlüsselte Trainings lesen kann (K4)
	assert.doesNotMatch(CORE_POINTS[0], /nur du/);
	assert.match(CORE_POINTS[0], /Andere Konten sehen sie nicht\./);
	// aktuelle Texte ohne Pfeilketten (ältere Fassungen in POLICY_CHANGES bleiben, wie sie unterschrieben wurden)
	const current = ALL().filter((t) => !Object.values(POLICY_CHANGES).flat().includes(t));
	for (const t of [...current, ...RIGHTS.map((r) => r.way)]) assert.doesNotMatch(t, /→/, t.slice(0, 60));
	// Wortliste: Ausdauer-Puls statt Pulszonen; Zweck ohne den alten Namen
	assert.doesNotMatch(ALL().filter((t) => !Object.values(POLICY_CHANGES).flat().includes(t)).join(' '), /Pulszonen|Trainingslog/);
	// neue Konten: ohne die Regeln für ältere Konten, aber ehrlich zum Unverschlüsselten
	const fresh = NEW_ACCOUNT_POINTS.join(' ');
	assert.doesNotMatch(fresh, /ältere|älterer/);
	assert.match(fresh, /unverschlüsselt am Server/);
	assert.match(fresh, /Betreiber des Servers kann sie technisch lesen/);
	assert.match(readFileSync(new URL('../../src/routes/registrieren/+page.svelte', import.meta.url), 'utf8'), /NEW_ACCOUNT_POINTS/);
});

test('Fassung 16 (15. 12. 2026, Bedienung B4, G30 A): „Wo“ vollständig, Einheiten statt Trainings, Passkey-Weg als Satz', () => {
	assert.ok(POLICY_VERSION >= 16);
	assert.match(POLICY_CHANGES[16].join(' '), /^Klarstellung, inhaltlich gleich/);
	assert.match(POLICY_CHANGES[16].join(' '), /Neue Daten werden nicht gespeichert/);
	// L-T73: „Wo“ nennt alles Unverschlüsselte (Einheiten mit Puls, Schulterwert und Notiz, sonstige Aktivitäten)
	const wo = ONBOARDING_FACTS.find((f) => f.label === 'Wo').text;
	for (const w of ['Einheiten', 'Puls', 'Schulterwert', 'Notiz', 'sonstige Aktivitäten', 'unverschlüsselt am Server', 'sobald du die Verschlüsselung einrichtest', 'Trainingsprofil', 'nur auf diesem Gerät']) assert.ok(wo.includes(w), w);
	// L-Z21: Kurzpunkte sagen „Einheiten mit Puls“
	for (const p of [CORE_POINTS[2], NEW_ACCOUNT_POINTS[2], LEGACY_PLAIN_REST]) assert.match(p, /^Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten/);
	// L-Z20: kein Pfad mit Pfeilen in der Änderungsliste der Fassung 13
	assert.doesNotMatch(POLICY_CHANGES[13].join(' '), /→/);
});

test('Fassung 17 (16. 12. 2026, Bedienung C2, L-E40): Ø Puls bei sonstigen Aktivitäten benannt, nie in Mitteilungen oder Health', () => {
	const ch = POLICY_CHANGES[17].join(' ');
	assert.match(ch, /^Neu: Ø Puls bei sonstigen Aktivitäten/);
	assert.match(ch, /unverschlüsselt am Server/);
	assert.match(ch, /nie in Mitteilungen, in den Wochenrückblick oder nach Apple Health/);
	// Gegenprüfung F14: auch der selbst eingetragene Ø Puls je Ausdauer-Teil (cardio_logs.avg_hr)
	assert.match(ch, /Neu: Ø Puls je Ausdauer-Teil einer Einheit .*unverschlüsselt am Server .*nie in Mitteilungen, in den Wochenrückblick oder nach Apple Health/);
	// Kategorie und Speicherort nennen den Puls der Aktivität
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Körper und Puls').text, /bei einer sonstigen Aktivität selbst einträgst/);
	assert.ok(ENCRYPTION.some((t) => t.includes('sonstige Aktivitäten (Bewegung außerhalb deines Wochenplans) mit Puls und Notiz')));
});

test('Fassung 17 auch für C1 und C4 (Zusammenführen 16. 12. 2026): Ende der laufenden Einheit, Erinnerung ans Wiegen, Foto-Löschen', () => {
	const ch = POLICY_CHANGES[17].join(' ');
	// C1 (L-E21): live_sessions.last_end – Geräteart, Zeit, gespeichert/verworfen bis zum nächsten Ende
	assert.match(ch, /Wo deine letzte Einheit endete/);
	assert.match(ch, /Art von Gerät .*gespeichert oder verworfen/);
	assert.match(ch, /im Datenexport und wird mit dem Konto gelöscht/);
	assert.match(DATA_CATEGORIES.find((d) => d.title === 'Trainings').text, /bis zum nächsten Ende, auf welcher Art von Gerät und wann sie endete/);
	assert.ok(RETENTION.some((r) => /^Wo deine letzte laufende Einheit endete/.test(r) && /bis zum nächsten Ende/.test(r)));
	assert.match(ENCRYPTION.join(' '), /danach bis zum nächsten Ende, auf welcher Art von Gerät und wann sie endete; länger bleiben die Kennungen von bis zu 40 früheren Einheiten/);
	const live = readFileSync(new URL('../../../backend/live/live.go', import.meta.url), 'utf8');
	assert.match(live, /r\.Set\("last_end", LastEnd\{Sid: b\.Sid, Device: b\.Device, Saved: b\.Saved, At:/, 'genau diese Angaben');
	const go = readFileSync(new URL('../../../backend/account/export.go', import.meta.url), 'utf8');
	assert.match(/"live_sessions":\s*\{[^}]*\}/.exec(go)[0], /"last_end"/);
	// C4 (L-W04): nur Tage und Uhrzeit, keine Werte
	assert.match(ch, /Erinnerung ans Wiegen\..*nur die gewählten Tage und die Uhrzeit, kein Gewicht\..*keine Werte/);
	assert.match(DATA_CATEGORIES.find((d) => d.title === 'Mitteilungen').text, /ans Wiegen erinnert \(ohne Werte\)/);
	assert.match(go, /"weigh_remind"/);
	// C4 (Fotos löschen mit Rückgängig): am Server erst nach den 5 s bzw. mit Netz
	assert.match(ch, /Fortschrittsfoto.*erst, wenn die Zeit zum Rückgängigmachen um ist \(5 Sekunden\), ohne Netz sobald wieder Netz da ist/);
	assert.match(RETENTION.find((r) => r.startsWith('Fortschrittsfotos')), /nach den 5 Sekunden zum Rückgängigmachen/);
});

test('Seite Verschlüsselung (L-T63): Grenze des Unverschlüsselten vollständig und sichtbar, nur die Liste in einer Disclosure', async () => {
	const { VAULT_PLAIN } = await import('../../src/lib/vaultSetup.js');
	for (const w of ['Einheiten', 'Puls', 'Schulterwert', 'Notiz', 'sonstige Aktivitäten', 'unverschlüsselt']) assert.ok(VAULT_PLAIN.includes(w), w);
	const vaultPage = readFileSync(new URL('../../src/routes/einstellungen/sicherheit/+page.svelte', import.meta.url), 'utf8');
	assert.match(vaultPage, /data-vault-plain>\{VAULT_PLAIN\}/);
	// Einbahn-Folge und alte iPhone-App bleiben sichtbar vor dem Knopf (M-03)
	assert.match(vaultPage, /Ausschalten nur über Zurücksetzen, dann sind die Angaben weg\./);
	assert.match(vaultPage, /Ältere Fassungen der iPhone-App zeigen diese Angaben danach leer\.<\/p>/);
	assert.match(vaultPage, /<Disclosure summary="Was wird verschlüsselt\?"/);
});

test('Fassung 18 (20. 12. 2026, Wochenplanung und Pause): Erinnerung „Woche planen“ und Pausen mit Abzügen benannt', () => {
	assert.ok(POLICY_VERSION >= 18);
	assert.ok(POLICY_DATE >= '2026-12-20');
	const ch = POLICY_CHANGES[18].join(' ');
	assert.match(ch, /Woche planen/);
	assert.match(ch, /Pausen sind jetzt tagesgenau/);
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Mitteilungen').text, /Woche planen/);
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Trainings').text, /Pausen \(Beginn und Ende, je Woche die ausgesetzten Termine\)/);
});

test('Fassung 19 (22. 12. 2026, Pausengrund): freiwilliger Grund, nur verschlüsselt bzw. nur auf dem Gerät, nie in Mitteilungen, CSV, Health', async () => {
	assert.ok(POLICY_VERSION >= 19);
	assert.ok(POLICY_DATE >= '2026-12-22');
	const ch = POLICY_CHANGES[19].join(' ');
	assert.match(ch, /Krank, Urlaub, Viel los oder Anderes/);
	assert.match(ch, /am Server nur verschlüsselt, auch bei älteren Konten; bis du die Verschlüsselung einrichtest, bleibt er nur auf diesem Gerät/);
	assert.match(ch, /nie in Mitteilungen, in eine CSV-Datei oder nach Apple Health/);
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Trainings').text, /ihr freiwilliger Grund \(Krank, Urlaub, Viel los oder Anderes\)/);
	assert.match(ENCRYPTION.join(' '), /Tipp-Einstellungen, Grund einer Pause\)/);
	assert.match(ENCRYPTION.join(' '), /nur den Grund einer Pause lädt die App auch dann erst nach dem Einrichten hoch/);
	assert.match(ONBOARDING_FACTS.find((f) => f.label === 'Was').text, /Pausen mit freiwilligem Grund/);
	const { CONSENT_TEXTS, CURRENT_TEXT } = await import('../../src/lib/consent.js');
	assert.equal(CURRENT_TEXT.a, 'a2');
	assert.match(CONSENT_TEXTS.a2.text, /Pausen mit freiwilligem Grund wie „krank“/);
	assert.match(entryFor('tl-break_notes').purpose, /Am Server nur verschlüsselt; bis die Verschlüsselung eingerichtet ist, nur auf diesem Gerät/);
	const exp = readFileSync(new URL('../../../backend/account/export.go', import.meta.url), 'utf8');
	assert.match(exp, /"break_notes"/);
	assert.match(exp, /"enc_break_notes"/);
});

test('Fassung 20 (23. 12. 2026, Abgleich): Protokolle auch in Sicherungen, Kennungen beendeter Einheiten benannt', () => {
	assert.ok(POLICY_VERSION >= 20);
	assert.ok(POLICY_DATE >= '2026-12-23');
	const ch = POLICY_CHANGES[20].join(' ');
	assert.match(ch, /Protokolle des Servers .* auch in seinen Sicherungen/);
	assert.match(ch, /Gesendete und abgesagte Mitteilungen \(Titel und Text\) löscht der Server nach 30 Tagen/);
	assert.match(ch, /Kennungen von bis zu 40 früheren Einheiten \(beendet oder durch eine neue ersetzt\)/);
	// Frist am Server und Hinweis auf die Sicherungen in einem Satz (backend/account/deletedlist.go: _logs steckt in jeder Sicherung)
	assert.match(RETENTION.find((r) => r.startsWith('Protokolle des Servers')), /5 Tage am Server; Sicherungen des Servers enthalten sie/);
	assert.ok(RETENTION.some((r) => /^Kennungen von bis zu 40 früheren Einheiten \(meist mit Startzeitpunkt\)/.test(r)));
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Trainings').text, /Kennungen von bis zu 40 früheren Einheiten, beendet oder durch eine neue ersetzt \(eine Kennung enthält meist den Startzeitpunkt\)/);
	// 40 = zwei Listen des Servers (`ended`, `stale`) mit je höchstens MaxEnded
	const live = readFileSync(new URL('../../../backend/live/live.go', import.meta.url), 'utf8');
	assert.match(live, /MaxEnded\s+= 20\b/);
});

test('Fassung 21 (24. 12. 2026): „Was gespeichert wird“ nennt die Angaben aus dem Abgleich, Mailversand und Passkeys beim Zurücksetzen', () => {
	const ch = POLICY_CHANGES[21].join(' ');
	assert.match(ch, /Klarstellung, keine neuen Daten: „Was gespeichert wird“ nennt jetzt auch/);
	assert.match(ch, /entfernt der Server die Passkeys deines Kontos/);
	const cat = (t) => DATA_CATEGORIES.find((c) => c.title === t).text;
	// Abgleich Code und Doku (23. 12. 2026): Angaben, die im Export stehen, aber in keiner Kategorie standen
	assert.match(cat('Konto'), /welche Schritte der Einrichtung du schon gesehen hast/); // users.onboarding
	assert.match(cat('Konto'), /wie viele Einladungen du vergeben darfst und je Code seine Art, sein Ablauf, .* für welches Konto er gilt \(den Code selbst nur als Hash\), sowie ob du solche Codes erzeugen darfst/); // inviters, invites
	assert.match(cat('Trainings'), /dein Soll je Woche und ab wann welches galt/); // users.goal_log
	assert.match(cat('Trainings'), /welche Scheiben du hast und in welchen Schritten du je Übung steigerst/); // users.plates, users.load_steps
	assert.match(cat('Körper und Puls'), /ein Schlüssel für den Kurzbefehl \(am Server nur als Hash, mit Kennung und letzter Benutzung\) und je Import Zeitraum, Anzahl der Werte und Quelle/); // hr_keys, hr_imports
	assert.match(cat('Mitteilungen'), /die Adresse der App, über die es entstand, und wie oft die Zustellung zuletzt scheiterte/); // push_subscriptions.origin, failures
	assert.match(cat('Mitteilungen'), /welche Mitteilungen an sind, deine Zeitzone und wie viele Minuten vor der Einheit die Erinnerung kommt/); // users.notify, users.remind_lead
	assert.match(cat('Konto'), /dein Schlüssel in verpackter Form, die nur deine Passphrase oder dein Wiederherstellungscode öffnet/); // users.crypt
	assert.match(cat('Trainings'), /Beginn und Ende sowie die Gerätewerte eines Ausdauer-Teils/); // sessions, cardio_logs
	assert.match(cat('Trainingsprofil'), /deine Notizen zu Übungen und deine Tipp-Einstellungen/); // users.ex_notes, users.tips
	assert.ok(RECIPIENTS.some((r) => /^Der Mail-Dienst des Betreibers stellt als Auftragsverarbeiter E-Mails des Servers zu/.test(r)));
	const go = readFileSync(new URL('../../../backend/account/account.go', import.meta.url), 'utf8');
	assert.match(go, /const PolicyVersion = 24\b/);
	// Der Server entfernt die Passkeys wirklich (sonst verspräche der Text mehr als gebaut)
	const reset = readFileSync(new URL('../../../backend/account/reset.go', import.meta.url), 'utf8');
	assert.match(reset, /FindRecordsByFilter\("passkeys", "user = \{:u\}"/);
	// Der Link von PocketBase, der sie stehen ließe, ist gesperrt; der Code aus der Mail geht über dieselbe Route
	assert.match(readFileSync(new URL('../../../backend/account/email.go', import.meta.url), 'utf8'), /"confirm-password-reset"/);
});

test('Fassung 22 (25. 12. 2026): Server-Mitteilungen der iPhone-App über Apple, verschlüsselt; nicht mehr „nur auf dem Gerät“', () => {
	const ch = POLICY_CHANGES[22].join(' ');
	assert.match(ch, /Apple sieht nur einen neutralen Ersatztext, den Zeitpunkt und die Größe/);
	assert.match(ch, /löscht die App Adresse und Schlüssel am Server/);
	// dieselbe Fassung trägt die übrigen nativen Teile (Thread „Native Funktionen“): alles davon bleibt auf dem Gerät
	assert.equal(POLICY_CHANGES[22].length, 6);
	assert.match(ch, /Ort und Standort bleiben auf deinem Gerät und gehen nie an den Server/);
	assert.match(ch, /Widget „Valo heute“[^.]*Live-Aktivität[^.]*\. Beides bleibt auf dem iPhone/);
	assert.match(ch, /Passkeys gehen jetzt auch in der iPhone-App/);
	const push = RECIPIENTS.find((r) => r.startsWith('Die Push-Dienste'));
	assert.doesNotMatch(push, /In der iPhone-App entstehen Mitteilungen nur auf dem Gerät/);
	// nicht mehr versprochen als gebaut: Der Schlüssel liegt auch am Server (push_subscriptions.auth)
	assert.match(push, /mit einem Schlüssel, den nur dein iPhone und der Server haben/);
	assert.match(push, /Pause, Timer, Hochladen und Wiegen entstehen dort weiter nur auf dem Gerät/);
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Mitteilungen').text, /die Adresse deines iPhones bei Apple und der Schlüssel, mit dem der Server Mitteilungen für dieses Gerät verschlüsselt/);
	// Der Server hält sich daran: Apple bekommt nur den Ersatztext, die Arten am Gerät gehen nie über Apple
	const apns = readFileSync(new URL('../../../backend/push/apns.go', import.meta.url), 'utf8');
	assert.match(apns, /deviceOnly = map\[string\]bool\{"rest": true, "timer": true, "upload": true, "weigh": true\}/);
	assert.match(apns, /"alert":\s+map\[string\]string\{"title": apnsFallback\.Title, "body": apnsFallback\.Body\}/);
});

test('Fassung 23 (1. 1. 2027): Kraftziele je Übung am Konto, im Export, nie in Mitteilungen', () => {
	assert.match(POLICY_CHANGES[23].join(' '), /Kraftziele.*liegt es an deinem Konto.*rechnet die App auf deinem Gerät/);
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Trainings').text, /deine Ziele je Übung \(Gewicht, Wiederholungen oder Sekunden\)/);
	const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
	assert.match(read('../../../backend/account/export.go'), /"lift_goals"/);
	for (const f of ['localNotify.js', 'push.js', 'notifyText.js', 'stats.js', 'health.js']) assert.doesNotMatch(read(`../../src/lib/${f}`), /lift_?goal/i, f);
});

test('Fassung 24 (1. 1. 2027, Ø Puls aus Health): nur auf Tipp, nur die Zeit der Aktivität, nur der Durchschnitt am Konto', () => {
	assert.equal(POLICY_VERSION, 24);
	assert.equal(POLICY_DATE, '2027-01-01');
	const ch = POLICY_CHANGES[24].join(' ');
	assert.match(ch, /nur, wenn du auf „Aus Health holen“ tippst, und nur für die Zeit der Aktivität/);
	assert.match(ch, /Die einzelnen Werte bleiben auf deinem iPhone.*der Durchschnitt .*unverschlüsselt am Server/);
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Körper und Puls').text, /für eine sonstige Aktivität aus Apple Health holst/);
	assert.ok(RECIPIENTS.some((r) => /^Puls aus Apple Health kommt nur, wenn du ihn selbst holst/.test(r)));
	assert.ok(!RECIPIENTS.some((r) => /nur über einen Kurzbefehl/.test(r)));
	// Die App hält sich daran: Der Knopf heißt so, und nach der Minutenliste bleibt nur der Mittelwert
	assert.match(readFileSync(new URL('../../src/routes/koerper/aktivitaet/HealthPulse.svelte', import.meta.url), 'utf8'), /'Aus Health holen'/);
	assert.doesNotMatch(readFileSync(new URL('../../src/lib/health.js', import.meta.url), 'utf8'), /console\.|pb\.|fetch\(/);
});

test('Fassung 24 (1. 1. 2027): Kalender beim Planen nur als belegte Zeiten, nichts am Server', () => {
	assert.equal(POLICY_VERSION, 24);
	assert.equal(POLICY_DATE, '2027-01-01');
	assert.match(POLICY_CHANGES[24].join(' '), /Titel, Orte und andere Teilnehmer deiner Termine verwendet sie nicht.*schickt sie nicht an den Server/);
	const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
	// Das Modul gibt nur Beginn und Ende heraus; die Seite schickt, speichert und protokolliert die Zeiten nicht
	const swift = read('../../ios/App/App/CalendarPlugin.swift');
	assert.doesNotMatch(swift, /\.(title|notes|location|url|structuredLocation|organizer)\b|print\(|NSLog|os_log/);
	assert.deepEqual([...swift.matchAll(/"(\w+)": \w+\.timeIntervalSince1970/g)].map((m) => m[1]), ['start', 'end']);
	assert.doesNotMatch(read('../../src/lib/calendar.js'), /pb\.js|userField|fetch\(|console\./);
	assert.equal([...read('../../src/lib/calendar.js').matchAll(/setItem\(/g)].length, 1, 'nur der Schalter');
	for (const f of ['localNotify.js', 'push.js', 'notifyText.js', 'stats.js', 'report.js']) assert.doesNotMatch(read(`../../src/lib/${f}`), /calendar\.js|__tlCalendar/, f);
});
