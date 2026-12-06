import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	POLICY_VERSION, POLICY_DATE, E2E_STAGE, DRAFT_NOTE, PENDING, PRIVACY_SUMMARY, CORE_POINTS, DATA_CATEGORIES, RECIPIENTS,
	RIGHTS, RETENTION, NOTIFY_TEXT, pbBackupDays, backupRetention, operatorLines, serverLocation, shortVersion, appBuild, fmtDate,
	LOADING, OFFLINE, aboutState, POLICY_CHANGES, POLICY_NOTE, ONBOARDING_FACTS
} from '../../src/lib/privacy.js';
import { PHOTO_STORAGE, PHOTO_PRIVATE, PHOTO_EMPTY, PHOTO_OFFLINE, PHOTO_LATER, PHOTO_VAULT, PHOTO_READABLE, photoTexts } from '../../src/lib/photos.js';
import { POLICY_VERSION as CONSENT_POLICY } from '../../src/lib/consent.js';

// Freunde-Paket F3 (Konzept 6.3, D31): Kein Text verspricht mehr Verschlüsselung, als gebaut ist. Stand: keine
// Ende-zu-Ende-Verschlüsselung (E2E_STAGE 0); erst F-E1–F-E5 bzw. F-E6 passen die Texte an.
// P4-6: Änderungsliste der Fassung 2 und die Texte der Fotos-Seite gehören dazu. P4-7: Die Texte zur Verschlüsselung
// der Fotos (PHOTO_VAULT) stehen nur bei Konten, deren Fotos der Server nur verschlüsselt annimmt (eigener Test unten).
const PHOTO_TEXTS = [PHOTO_STORAGE, PHOTO_PRIVATE.title, PHOTO_PRIVATE.text, PHOTO_EMPTY, PHOTO_OFFLINE, PHOTO_LATER, PHOTO_VAULT.setupPrivate.title, PHOTO_VAULT.setupPrivate.text];
const ALL = () => [PRIVACY_SUMMARY, ...CORE_POINTS, ...DATA_CATEGORIES.flatMap((c) => [c.text, c.why]), ...RECIPIENTS, ...RIGHTS.map((r) => r.way), ...RETENTION, NOTIFY_TEXT, ...Object.values(POLICY_CHANGES).flat(), POLICY_NOTE, ...PHOTO_TEXTS, ...ONBOARDING_FACTS.map((f) => f.text)];
const page = readFileSync(new URL('../../src/routes/datenschutz/+page.svelte', import.meta.url), 'utf8');
const photoPage = readFileSync(new URL('../../src/routes/koerper/fotos/+page.svelte', import.meta.url), 'utf8');
const welcomePage = readFileSync(new URL('../../src/routes/willkommen/+page.svelte', import.meta.url), 'utf8');

test('Kurzfassung und Kernpunkte: keine Verschlüsselung versprochen, solange es keine gibt', () => {
	assert.equal(E2E_STAGE, 0);
	for (const t of [...ALL(), page, photoPage, welcomePage]) {
		// „verschlüsselt“ nur als „unverschlüsselt“ bzw. für den Transport (HTTPS direkt dabei)
		for (const m of t.matchAll(/(\p{L}*)verschlüsselt/giu)) {
			const ok = /^un$/i.test(m[1]) || /HTTPS/.test(t.slice(m.index, m.index + 40));
			assert.ok(ok, `„${m[0]}“ ohne Einschränkung: ${t.slice(Math.max(0, m.index - 60), m.index + 60)}`);
		}
	}
	assert.equal(PRIVACY_SUMMARY.split('. ').length, 1, 'ein Satz');
	assert.ok(CORE_POINTS.some((p) => /unverschlüsselt am Server/.test(p) && /Betreiber/.test(p)));
	assert.equal(CORE_POINTS.length, 3);
	assert.ok(!/Gesundheitsangaben[^.]*verschlüsselt/i.test(ALL().join(' ').replace(/unverschlüsselt/g, '')));
});

test('Entwurf, Fassung, Pflichtangaben', () => {
	assert.equal(POLICY_VERSION, CONSENT_POLICY);
	assert.match(POLICY_DATE, /^\d{4}-\d{2}-\d{2}$/);
	assert.equal(fmtDate(POLICY_DATE), '5. 12. 2026');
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
	assert.match(appBuild(String(new Date(2026, 11, 5, 14, 3).getTime())), /^5\. 12\. 2026, 14:03$/);
});

test('Empfänger und Speicherdauer: Push-Dienste lesen keine Inhalte, gesendete Mitteilungen bleiben am Konto', () => {
	// backend/push/push.go verschlüsselt den Inhalt für das Abo (RFC 8291); der Push-Dienst sieht nur Zeitpunkt und Größe.
	const push = RECIPIENTS.find((r) => /Push-Dienste/.test(r));
	assert.match(push, /nicht lesen/);
	assert.match(push, /Zeitpunkt und Größe/);
	assert.match(push, /iPhone-App[^.]*nur auf dem Gerät/);
	assert.doesNotMatch(ALL().join(' '), /sehen Titel und Text|Geräthersteller/);
	// push_jobs räumt der Server nicht auf (nur mit dem Konto gelöscht): ehrlich benennen
	assert.match(DATA_CATEGORIES.find((c) => c.title === 'Mitteilungen').text, /geplante und gesendete Mitteilungen mit Titel und Text/);
	assert.ok(RETENTION.some((r) => /^Gesendete Mitteilungen[^:]*: bis dein Konto gelöscht wird/.test(r)));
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
	assert.equal(POLICY_VERSION, 2);
	const changes = POLICY_CHANGES[POLICY_VERSION];
	assert.ok(Array.isArray(changes) && changes.length === 3);
	const fotos = changes.find((c) => /Fortschrittsfotos/.test(c));
	assert.match(fotos, /unverschlüsselt/, 'Speicherort und Stand der Verschlüsselung');
	assert.match(fotos, /Sicherungen/);
	assert.match(fotos, /Alle Fotos sichern/, 'Übertragbarkeit');
	assert.match(fotos, /ohne Standort- und Kameradaten/);
	assert.ok(changes.some((c) => /Aktivitäten außerhalb des Studios/.test(c) && /Trainings/.test(c)));
	assert.ok(changes.some((c) => /Eigene Messwerte/.test(c) && /Körperdaten/.test(c)));
	// Kurztexte (Freunde 6.3): Fotos und Aktivitäts-Notizen bei „unverschlüsselt“ (Stufe 0; verschlüsselt erst P4-7)
	assert.ok(CORE_POINTS.some((p) => /Fortschrittsfotos/.test(p) && /Notizen zu Aktivitäten/.test(p) && /unverschlüsselt/.test(p)));
	assert.ok(DATA_CATEGORIES.some((c) => c.title === 'Fortschrittsfotos'));
	assert.ok(DATA_CATEGORIES.some((c) => /eigene Messwerte/.test(c.text)));
	assert.ok(RIGHTS.some((r) => /Alle Fotos sichern/.test(r.way)));
	assert.ok(RETENTION.some((r) => /Fortschrittsfotos/.test(r)));
	assert.ok(page.includes('POLICY_CHANGES'), 'die Datenschutzseite zeigt die Änderungen');
	assert.ok(photoPage.includes('photoTexts(account)') && photoPage.includes('texts.private'), 'PHOTO_STORAGE über photoTexts');
});

test('Stand: keine Rückfrage versprochen, solange es keine Einwilligungs-Bildschirme gibt (bis F6)', () => {
	// Fassung 2 ist aktiv, die App fragt aber noch nicht nach (Bildschirme ab F6/F8). Steht hier ein Versprechen,
	// muss es eine Rückfrage geben – sonst stimmt die Seite nicht.
	const asks = /fragt (die App )?(dich )?(erneut|noch einmal|nach)|wirst du erneut gefragt/i;
	for (const t of [...ALL(), page]) assert.doesNotMatch(t, asks);
	assert.ok(page.includes('POLICY_NOTE'));
	assert.match(POLICY_NOTE, /späteren Version/);
});

test('Fotos (P4-7): Texte zur Verschlüsselung nur bei Konten, deren Fotos nur verschlüsselt gesichert werden', () => {
	const legacy = { id: 'u1', created: '2025-11-27 09:00:00.000Z' };
	const fresh = { id: 'u2', created: '2026-12-05 09:00:00.000Z' };
	// Bestandskonto ohne e2e_on: weiter „unverschlüsselt am Server“, kein Wort über Verschlüsselung der Fotos
	assert.equal(photoTexts(legacy).storage, PHOTO_STORAGE);
	assert.equal(photoTexts(legacy).wait, '');
	// Neues Konto ohne Einrichten: nichts geht unverschlüsselt zum Server (backend/photos, vault.MustEncrypt)
	assert.match(photoTexts(fresh).storage, /erst nach dem Einrichten der Verschlüsselung, dann nur verschlüsselt/);
	assert.equal(photoTexts(fresh).wait, 'Fotos werden erst nach dem Einrichten der Verschlüsselung hochgeladen.');
	// ohne Einrichten liegen Fotos noch nicht am Konto: der Kasten sagt „auf diesem Gerät“ (Review P4-7)
	assert.match(photoTexts(fresh).private.text, /vorerst auf diesem Gerät/);
	assert.equal(photoTexts(legacy).private, PHOTO_PRIVATE);
	assert.match(photoTexts({ ...legacy, e2e_on: true }).storage, /Am Server von Trainingslog liegen sie nur verschlüsselt; lesbar sind Datum, Ansicht/);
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
	const wo = ONBOARDING_FACTS.find((f) => f.label === 'Wo').text;
	assert.match(wo, /unverschlüsselt/);
	assert.match(wo, /Betreiber/);
	// Antworten zum Training landen auch ohne Einwilligung im Trainingsprofil – der Text sagt es
	assert.match(ONBOARDING_FACTS[0].text, /auch ohne Einwilligung im Trainingsprofil/);
	assert.ok(welcomePage.includes('ONBOARDING_FACTS'), '/willkommen nimmt die Texte aus privacy.js');
	assert.doesNotMatch(welcomePage, /nur du liest/);
	assert.doesNotMatch(welcomePage, /Angaben zum Training[^']*nur mit deiner Einwilligung/);
});
