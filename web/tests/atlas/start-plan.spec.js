import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, presetNewAccount, startRoutine, logSet } from '../helpers/mock-api.js';
import { shot } from './shot.js';
import { vaultPreset, vaultLogin, LOCKED, device, IPAD, slow, freezeMid } from './states.js';

// Landkarte, Bereich „start-plan“: Start (/), Plan (/plan), Routineneditor (/plan/routine), Plan aktualisieren
// (/plan/aktualisieren), Übungskatalog (/plan/uebungen). Uhr fest; Montag 14. 12. 2026 ist Trainingstag (Kraft 16:00),
// Dienstag Ruhetag, Mittwoch Ausdauer (Bonus) im Standard-Wochenplan von presetRoutines.
test.use({ actionTimeout: 8000, navigationTimeout: 15000 });
test.describe.configure({ timeout: 120_000 });
const B = 'start-plan';
const MON = '2026-12-14T16:55:00+01:00';
const TUE = '2026-12-15T10:00:00+01:00';
const WED = '2026-12-16T07:30:00+01:00';
const GK = 'Ganzkörper · Kraft';
const GKL = 'Ganzkörper · Kraft';

/** Startzeit (ISO) relativ zu `base`: Tage zurück, Uhrzeit fest. */
const at = (base, daysBack, hh = 17) => {
	const d = new Date(base);
	d.setUTCDate(d.getUTCDate() - daysBack);
	d.setUTCHours(hh - 1, 0, 0, 0);
	return d.toISOString();
};
const krSession = (started, extra = {}) => ({ started, kind: 'kraft', title: GK, template: 'own_gk', duration_min: 58, sets_planned: 14, shoulder: 1, sets: [{ key: 'bp', kg: 40, reps: 12 }, { key: 'bp', kg: 40, reps: 12 }], cardio: [{ phase: 'ausdauer', role: 'main', minutes: 20 }], ...extra });

async function open(page, { time = MON, preset = presetRoutines(), goto = null, newDevice = false, ...opts } = {}) {
	await page.clock.install({ time: new Date(time) });
	// sonst steht auf jedem Bild der Hinweis „Neues Gerät …“ (eigenes Bild in „start-neues-geraet“)
	if (!newDevice) await page.addInitScript(() => { if (localStorage.getItem('tl-sound') == null) localStorage.setItem('tl-sound', 'true'); });
	const db = await mockApi(page, { preset, ...opts });
	await login(page);
	if (goto) await page.goto(goto);
	return db;
}
const S = (page, testInfo, o) => shot(page, testInfo, { bereich: B, ...o });
const dialog = (page, name) => page.getByRole('dialog', { name });
/** Ganze Seite: Fenster so hoch wie der Inhalt (fullPage ließe die feste Tab-Leiste mitten im Bild stehen). */
async function full(page, ti, o) {
	const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
	await page.setViewportSize({ width: 390, height: Math.max(844, Math.ceil(h)) });
	await page.waitForTimeout(300);
	await S(page, ti, { ...o, full: true });
	await page.setViewportSize({ width: 390, height: 844 });
}
const closeSheet = async (page) => {
	await page.keyboard.press('Escape');
	await expect(page.locator('[role=dialog]')).toHaveCount(0);
};

// ───────────────────────── Start ─────────────────────────
const START = 'src/routes/+page.svelte';

test('Start: Trainingstag mit Heute-Karte und Foto, ganze Seite, Hinweis „Neues Gerät“', async ({ page }, ti) => {
	await open(page, { newDevice: true });
	await expect(page.locator('.today-card')).toBeVisible();
	await page.locator('.hero-photo img').waitFor().catch(() => {});
	await S(page, ti, { id: 'start-neues-geraet', titel: 'Start – Hinweis „Neues Gerät: Mitteilungen einrichten“', art: 'Hinweis', route: '/', quelle: 'src/lib/DeviceSetupHint.svelte', ausloeser: 'erste Anmeldung auf einem Gerät' });
	await page.getByRole('button', { name: 'Später' }).click().catch(() => {});
	await page.reload();
	await expect(page.locator('.today-card')).toBeVisible();
	await page.locator('.hero-photo img').waitFor().catch(() => {});
	await S(page, ti, { id: 'start-trainingstag', titel: 'Start – Trainingstag (Heute-Karte mit Foto)', art: 'Seite', route: '/', quelle: START, ausloeser: 'Anmelden › Start' });
	await full(page, ti, { id: 'start-trainingstag-ganz', titel: 'Start – Trainingstag, ganze Seite (Woche, Schnellzugriff)', art: 'Seite', route: '/', quelle: START, ausloeser: 'Start' });
});

test('Start: Trainingstag spät („Schaffst du es heute noch?“)', async ({ page }, ti) => {
	await open(page, { time: '2026-12-14T18:45:00+01:00' });
	await expect(page.getByTestId('late-note')).toBeVisible();
	await S(page, ti, { id: 'start-trainingstag-spaet', titel: 'Start – Heute · geplant 16:00, „Termin verschieben“', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start, 2 h nach der Planzeit' });
});

test('Start: Ruhetag mit „Als Nächstes“', async ({ page }, ti) => {
	await open(page, { time: TUE, preset: { ...presetRoutines(), ...presetSessions([krSession(at(TUE, 1))]) } });
	await expect(page.locator('.next-card')).toBeVisible();
	await S(page, ti, { id: 'start-ruhetag', titel: 'Start – Ruhetag (Als Nächstes)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start an einem Tag ohne Termin' });
	await full(page, ti, { id: 'start-ruhetag-ganz', titel: 'Start – Ruhetag, ganze Seite (Ringe, Zuletzt)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start an einem Tag ohne Termin' });
});

test('Start: Ausdauertag (Bonus)', async ({ page }, ti) => {
	await open(page, { time: WED, preset: { ...presetRoutines(), ...presetSessions([krSession(at(WED, 2))]) } });
	await expect(page.locator('section.heute')).toBeVisible();
	await page.locator('.hero-photo img').waitFor({ timeout: 3000 }).catch(() => {});
	await S(page, ti, { id: 'start-ausdauertag', titel: 'Start – Ausdauertag (Heute-Karte Ausdauer)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start am Mittwoch' });
});

test('Start: Heute erledigt, Woche geschafft mit Monatszeile', async ({ page }, ti) => {
	const sessions = [krSession(at(MON, 0, 15)), krSession(at(MON, 3)), krSession(at(MON, 5)), { started: at(MON, 4, 8), kind: 'ausdauer', title: 'Ausdauer', template: 'own_mi', duration_min: 45, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 40 }] }];
	await open(page, { preset: { ...presetRoutines(), ...presetSessions(sessions) } });
	await expect(page.locator('.today-done')).toBeVisible();
	await S(page, ti, { id: 'start-erledigt', titel: 'Start – Heute erledigt (Nochmal starten)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start nach gespeicherter Einheit' });
	await full(page, ti, { id: 'start-erledigt-ganz', titel: 'Start – erledigt, ganze Seite (Ringe, Serie, Monatszeile)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start nach gespeicherter Einheit' });
});

test('Start: neues Konto ohne Plan („Plan einrichten“)', async ({ page }, ti) => {
	await open(page, { preset: presetNewAccount({ onboarding: { state: 'later' } }) });
	await expect(page.locator('[data-setup]')).toBeVisible();
	await S(page, ti, { id: 'start-plan-einrichten', titel: 'Start – neues Konto, Karte „Plan einrichten“', art: 'Zustand', route: '/', quelle: START, ausloeser: 'neues Konto › Später einrichten › Start' });
});

test('Start: laufende Einheit („Einheit fortsetzen“)', async ({ page }, ti) => {
	await open(page);
	await startRoutine(page, GK);
	await page.waitForURL(/\/einheit/);
	await page.goto('/');
	await expect(page.getByRole('link', { name: /Einheit fortsetzen/ })).toBeVisible();
	await S(page, ti, { id: 'start-laufende-einheit', titel: 'Start – Einheit läuft („Einheit fortsetzen“)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Starten › Zum Start' });
});

test('Start: kein Netz und wartende Einheit', async ({ page }, ti) => {
	let off = false;
	await open(page, { offline: () => off });
	off = true;
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await expect(page.getByTestId('offline-bar')).toBeVisible();
	await S(page, ti, { id: 'start-kein-netz', titel: 'Start – kein Netz (Hinweisleiste unten)', art: 'Zustand', route: '/', quelle: 'src/lib/AppBanner.svelte', ausloeser: 'Start ohne Netz' });
	await startRoutine(page, GK);
	await page.waitForURL(/\/einheit/);
	await logSet(page);
	const { endTraining, saveSession } = await import('../helpers/mock-api.js');
	await endTraining(page);
	await saveSession(page);
	await expect(page.getByTestId('upload-bar')).toBeVisible();
	await S(page, ti, { id: 'start-upload-wartet', titel: 'Start – 1 Einheit wartet aufs Hochladen (Leiste Hochladen + Kein Netz)', art: 'Zustand', route: '/', quelle: 'src/lib/AppBanner.svelte', ausloeser: 'Einheit ohne Netz speichern › Start' });
});

test('Start: Woche geschafft (Samstag)', async ({ page }, ti) => {
	const SAT = '2026-12-19T10:00:00+01:00';
	const sessions = [krSession(at(SAT, 5)), { started: at(SAT, 3, 8), kind: 'ausdauer', title: 'Ausdauer', template: 'own_mi', duration_min: 50, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 45 }] }, krSession(at(SAT, 1))];
	await open(page, { time: SAT, preset: { ...presetRoutines(), ...presetSessions(sessions) } });
	await expect(page.getByTestId('week-line')).toBeVisible();
	await page.waitForTimeout(2500); // Soll-Moment (≤ 2 s) abgespielt
	await full(page, ti, { id: 'start-woche-geschafft', titel: 'Start – Woche geschafft (Ringe voll, Serie, Monatszeile)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start, Soll der Woche erreicht' });
});

test('Start: Tag-Sheet ohne Netz („Verschieben geht nur mit Netz“)', async ({ page }, ti) => {
	let off = false;
	await open(page, { offline: () => off });
	off = true;
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.locator('ol.days .dbtn').nth(0).click();
	const sheet = page.getByTestId('day-sheet');
	await expect(sheet).toBeVisible();
	await sheet.getByRole('button', { name: 'Verschieben …' }).click();
	await expect(sheet.locator('.tl-netonly')).toBeVisible();
	await S(page, ti, { id: 'start-tag-verschieben-offline', titel: 'Tag-Sheet – Verschieben ohne Netz („Verschieben geht nur mit Netz“)', art: 'Sheet', route: '/', quelle: 'src/lib/NetOnly.svelte', ausloeser: 'Start ohne Netz › Diese Woche › Mo › Verschieben …' });
});

test('Start: Termin schon erledigt („Schon erledigt“, Freitag)', async ({ page }, ti) => {
	const FRI = '2026-12-18T10:00:00+01:00';
	await open(page, { time: FRI, preset: { ...presetRoutines(), ...presetSessions([krSession(at(FRI, 4)), krSession(at(FRI, 1))]) } });
	await expect(page.locator('section.heute')).toBeVisible();
	await S(page, ti, { id: 'start-schon-erledigt', titel: 'Start – Termin schon an einem anderen Tag erledigt', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start am Freitag nach Kraft am Donnerstag' });
});

test('Start: Montag ausgefallen („Nachholen?“), Tag-Sheet ausgefallen', async ({ page }, ti) => {
	await open(page, { time: TUE });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nachholen?');
	await S(page, ti, { id: 'start-nachholen', titel: 'Start – Nachholen? (Montag ausgefallen)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start am Tag nach einem ausgefallenen Termin' });
	await page.getByTestId('catch-up').or(page.getByRole('button', { name: 'Verschieben oder auslassen' })).first().click();
	const sheet = page.getByTestId('day-sheet');
	await expect(sheet).toBeVisible();
	await S(page, ti, { id: 'start-tag-ausgefallen', titel: 'Tag-Sheet – Montag ausgefallen (Nur diese Woche verschieben)', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Start › Verschieben oder auslassen' });
	await sheet.locator('.dchips').getByRole('radio').nth(3).click();
	await S(page, ti, { id: 'start-tag-ausgefallen-gewaehlt', titel: 'Tag-Sheet – Tag gewählt („Gilt nur diese Woche“)', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Start › Verschieben oder auslassen › Do' });
	await sheet.getByRole('button', { name: 'Nur diese Woche verschieben' }).click();
	await expect(page.locator('.toast')).toBeVisible();
	await S(page, ti, { id: 'start-verschoben-rueckgaengig', titel: 'Hinweis „… verschoben, nur diese Woche“ mit Rückgängig', art: 'Popup', route: '/', quelle: 'src/lib/UndoToast.svelte', ausloeser: 'Tag-Sheet › Nur diese Woche verschieben' });
});

test('Start: Tag-Sheet heute, Verschieben, Jeden Montag, freier Tag', async ({ page }, ti) => {
	await open(page);
	const days = page.locator('ol.days .dbtn');
	await days.nth(0).click();
	const sheet = page.getByTestId('day-sheet');
	await expect(sheet).toBeVisible();
	await S(page, ti, { id: 'start-tag-heute', titel: 'Tag-Sheet – heute (Starten, Verschieben …, Später)', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Start › Diese Woche › Mo' });
	await sheet.getByRole('button', { name: 'Verschieben …' }).click();
	await S(page, ti, { id: 'start-tag-verschieben', titel: 'Tag-Sheet – Verschieben (Tag wählen)', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Tag-Sheet › Verschieben …' });
	await page.locator('.bs-back').click();
	await sheet.getByRole('button', { name: 'Im Wochenplan ändern' }).click();
	await expect(page.getByRole('dialog', { name: 'Jeden Montag' })).toBeVisible();
	await S(page, ti, { id: 'start-tag-jeden-montag', titel: 'Tag-Sheet – Jeden Montag (Routine, Uhrzeit, zählt zum Soll)', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Tag-Sheet › Im Wochenplan ändern' });
	await page.getByRole('dialog', { name: 'Jeden Montag' }).getByRole('radio', { name: /Ruhetag/ }).click();
	await S(page, ti, { id: 'start-tag-jeden-montag-ruhetag', titel: 'Tag-Sheet – Jeden Montag: Ruhetag gewählt', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Jeden Montag › Ruhetag' });
	await page.locator('[data-sheet-close]').click();
	await expect(page.getByRole('button', { name: 'Weiter bearbeiten' })).toBeVisible();
	await S(page, ti, { id: 'start-tag-verwerfen', titel: 'Rückfrage „Änderungen verwerfen?“ (im Sheet)', art: 'Rückfrage', route: '/', quelle: 'src/lib/BottomSheet.svelte', ausloeser: 'Jeden Montag › Ruhetag › ✕' });
	await page.getByRole('button', { name: 'Änderungen verwerfen', exact: true }).click();
	await expect(page.locator('[role=dialog]')).toHaveCount(0);
	await days.nth(1).click();
	await expect(sheet).toBeVisible();
	await S(page, ti, { id: 'start-tag-frei', titel: 'Tag-Sheet – freier Tag (Hierher holen, Einheit einplanen)', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Start › Diese Woche › Di' });
	await closeSheet(page);
	await days.nth(2).click();
	await S(page, ti, { id: 'start-tag-spaeter', titel: 'Tag-Sheet – späterer Termin (Nur diese Woche, Heute machen)', art: 'Sheet', route: '/', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Start › Diese Woche › Mi' });
});

test('Start: Kürzer (Wie viel Zeit hast du?)', async ({ page }, ti) => {
	await open(page);
	await page.getByRole('button', { name: `Kürzer: ${GKL} gekürzt starten` }).click();
	const sheet = dialog(page, 'Wie viel Zeit hast du?');
	await expect(sheet).toBeVisible();
	await S(page, ti, { id: 'start-kuerzer', titel: 'Wie viel Zeit hast du? (Einheit kürzen)', art: 'Sheet', route: '/', quelle: 'src/lib/BudgetSheet.svelte', ausloeser: 'Start › Heute-Karte › Kürzer' });
	const radios = sheet.getByRole('radio');
	if (await radios.count()) {
		await radios.first().click();
		await S(page, ti, { id: 'start-kuerzer-gewaehlt', titel: 'Wie viel Zeit hast du? – Zeit gewählt (was wegfällt)', art: 'Sheet', route: '/', quelle: 'src/lib/BudgetSheet.svelte', ausloeser: 'Kürzer › erste Zeit' });
	}
});

test('Start: Einheit starten (Start-Sheet)', async ({ page }, ti) => {
	await open(page);
	await page.getByTestId('other-routine').click();
	await expect(dialog(page, 'Einheit starten')).toBeVisible();
	await S(page, ti, { id: 'start-sheet', titel: 'Einheit starten (andere Routine oder ohne Routine)', art: 'Sheet', route: '/', quelle: 'src/lib/StartSheet.svelte', ausloeser: 'Start › Schnellzugriff › Andere Routine starten' });
});

test('Start: Schnellzugriff anpassen, Gewicht eintragen', async ({ page }, ti) => {
	await open(page);
	await page.getByRole('button', { name: 'Schnellzugriff anpassen' }).click();
	await expect(dialog(page, 'Schnellzugriff anpassen')).toBeVisible();
	await S(page, ti, { id: 'start-schnellzugriff-anpassen', titel: 'Schnellzugriff anpassen (Schalter, höchstens drei)', art: 'Sheet', route: '/', quelle: START, ausloeser: 'Start › Schnellzugriff anpassen' });
	const sw = dialog(page, 'Schnellzugriff anpassen').getByRole('switch');
	for (let i = 0; i < (await sw.count()); i++) if (!(await sw.nth(i).isChecked()) && (await sw.nth(i).isEnabled())) { await sw.nth(i).click(); break; }
	await S(page, ti, { id: 'start-schnellzugriff-voll', titel: 'Schnellzugriff anpassen – drei gewählt, Rest gesperrt', art: 'Sheet', route: '/', quelle: START, ausloeser: 'Schnellzugriff anpassen › dritten Schalter an' });
	await closeSheet(page);
	const form = page.locator('form.quick').filter({ has: page.locator('#quick-kg') });
	await form.scrollIntoViewIfNeeded();
	await form.locator('input').fill('12');
	await form.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.locator('.qerr').first()).toBeVisible();
	await S(page, ti, { id: 'start-gewicht-fehler', titel: 'Schnellzugriff – Gewicht außerhalb des Bereichs', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Schnellzugriff › Gewicht 12 › Eintragen' });
	await form.locator('input').fill('82,4');
	await form.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.getByText(/Heute/).filter({ hasText: '82,4' }).first()).toBeVisible();
	await page.waitForTimeout(1200);
	await S(page, ti, { id: 'start-gewicht-eingetragen', titel: 'Schnellzugriff – Gewicht heute eingetragen', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Schnellzugriff › 82,4 › Eintragen' });
});

test('Start: Tipp-Karte, Warum-Sheet, Optionen zum Tipp', async ({ page }, ti) => {
	const SH = [1, 1, 2, 1, 1, 2, 1, 1, 5];
	const p = presetRoutines({ phase: 'b' });
	const sessions = presetSessions(SH.map((v, i) => ({ started: at(MON, SH.length - i, 10), shoulder: v, sets: [{ key: 'bp', kg: 60, reps: 12 }] })));
	await open(page, { preset: { ...p, ...sessions } });
	await page.goto('/');
	const card = page.locator('article.tipcard');
	await expect(card).toBeVisible();
	await card.scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'start-tipp', titel: 'Start – Tipp-Karte (Schulter: zuletzt 5)', art: 'Zustand', route: '/', quelle: 'src/lib/TipCard.svelte', ausloeser: 'Start mit Auffälligkeit in den Daten' });
	await card.getByRole('button', { name: /^Warum: / }).click();
	await expect(page.locator('[role=dialog]')).toBeVisible();
	await S(page, ti, { id: 'start-tipp-warum', titel: 'Warum-Sheet zum Tipp (Daten, Quellen)', art: 'Sheet', route: '/', quelle: 'src/lib/WhySheet.svelte', ausloeser: 'Tipp-Karte › Warum' });
	await closeSheet(page);
	await card.getByRole('button', { name: 'Weitere Optionen zum Tipp' }).click();
	await expect(dialog(page, 'Optionen zum Tipp')).toBeVisible();
	await S(page, ti, { id: 'start-tipp-optionen', titel: 'Optionen zum Tipp (Nicht mehr zeigen …)', art: 'Menü', route: '/', quelle: 'src/lib/TipCard.svelte', ausloeser: 'Tipp-Karte › ⋯' });
});

// ───────────────────────── Plan ─────────────────────────
const PLAN = 'src/routes/plan/+page.svelte';

test('Plan: Seite, ganze Seite, Plan-Check aufgeklappt, Sätze je Muskelgruppe', async ({ page }, ti) => {
	await open(page, { goto: '/plan' });
	await expect(page.getByRole('heading', { name: 'Plan', level: 1 })).toBeVisible();
	await page.locator('#routinen').waitFor();
	await page.waitForTimeout(500);
	await S(page, ti, { id: 'plan', titel: 'Plan – erster Blick (Wochenplan, Soll)', art: 'Seite', route: '/plan', quelle: PLAN, ausloeser: 'Tab Plan' });
	await full(page, ti, { id: 'plan-ganz', titel: 'Plan – ganze Seite (Plan-Check, Routinen, Ohne Routine starten)', art: 'Seite', route: '/plan', quelle: PLAN, ausloeser: 'Tab Plan' });
	const info = page.locator('.goalrow button').first();
	if (await info.count()) {
		await info.click();
		await expect(page.locator('#who-bubble')).toBeVisible();
		await S(page, ti, { id: 'plan-soll-info', titel: 'Info-Blase „Warum … min Ausdauer?“', art: 'Popup', route: '/plan', quelle: 'src/routes/plan/ThisWeek.svelte', ausloeser: 'Plan › Soll › Info' });
		await info.click();
	}
	const pc = page.locator('details.pc-acc > summary, .pc-acc summary').first();
	await pc.scrollIntoViewIfNeeded();
	await pc.click();
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'plan-check-offen', titel: 'Plan-Check aufgeklappt', art: 'Akkordeon', route: '/plan', quelle: 'src/lib/PlanCheck.svelte', ausloeser: 'Plan › Plan-Check' });
	await page.locator('.pc-vol').click();
	await expect(dialog(page, 'Sätze je Muskelgruppe')).toBeVisible();
	await S(page, ti, { id: 'plan-check-saetze', titel: 'Sätze je Muskelgruppe (Plan-Check)', art: 'Sheet', route: '/plan', quelle: 'src/lib/PlanCheck.svelte', ausloeser: 'Plan-Check › Sätze je Woche' });
	await dialog(page, 'Sätze je Muskelgruppe').getByText('Wie wird gezählt?').click();
	await S(page, ti, { id: 'plan-check-saetze-wie', titel: 'Sätze je Muskelgruppe – „Wie wird gezählt?“ offen', art: 'Akkordeon', route: '/plan', quelle: 'src/lib/PlanCheck.svelte', ausloeser: 'Sätze je Muskelgruppe › Wie wird gezählt?' });
});

test('Plan: Tag-Sheet aus dem Wochenplan', async ({ page }, ti) => {
	await open(page, { goto: '/plan' });
	await page.locator('ol.agenda .dbtn').nth(4).click(); // Plan: Tagesliste (K3)
	await expect(page.getByTestId('day-sheet')).toBeVisible();
	await S(page, ti, { id: 'plan-tag', titel: 'Tag-Sheet aus dem Plan (Freitag)', art: 'Sheet', route: '/plan', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Plan › Diese Woche › Fr' });
	await page.getByTestId('day-sheet').getByRole('button', { name: 'Im Wochenplan ändern' }).click();
	await S(page, ti, { id: 'plan-tag-jeden', titel: 'Tag-Sheet – Jeden Freitag', art: 'Sheet', route: '/plan', quelle: 'src/lib/DaySheet.svelte', ausloeser: 'Tag-Sheet › Im Wochenplan ändern' });
});

test('Plan: Teilen (Bild und Text)', async ({ page }, ti) => {
	await open(page, { goto: '/plan' });
	await page.getByRole('button', { name: 'Teilen: Wochenplan' }).click();
	const sh = dialog(page, 'Teilen');
	await expect(sh).toBeVisible();
	await page.waitForTimeout(800);
	await S(page, ti, { id: 'plan-teilen', titel: 'Teilen – Wochenplan als Bild', art: 'Sheet', route: '/plan', quelle: 'src/lib/PlanShareSheet.svelte', ausloeser: 'Plan › Teilen' });
	const txt = sh.getByRole('radio', { name: /Text/ });
	if (await txt.count()) {
		await txt.click();
		await S(page, ti, { id: 'plan-teilen-text', titel: 'Teilen – als Text', art: 'Sheet', route: '/plan', quelle: 'src/lib/PlanShareSheet.svelte', ausloeser: 'Teilen › Text' });
	}
});

test('Plan: Pause einlegen, Pause-Karte auf Start', async ({ page }, ti) => {
	await open(page, { goto: '/plan' });
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	const sh = dialog(page, 'Pause einlegen');
	await expect(sh).toBeVisible();
	await S(page, ti, { id: 'plan-pause', titel: 'Pause einlegen (zwei Vorschläge)', art: 'Sheet', route: '/plan', quelle: 'src/lib/PauseSheet.svelte', ausloeser: 'Plan › Pause einlegen' });
	await sh.getByRole('radio').nth(1).click();
	await S(page, ti, { id: 'plan-pause-gewaehlt', titel: 'Pause einlegen – anderer Vorschlag gewählt', art: 'Sheet', route: '/plan', quelle: 'src/lib/PauseSheet.svelte', ausloeser: 'Pause einlegen › zweiter Vorschlag' });
	await sh.getByTestId('pause-go').click();
	await expect(page.locator('.toast')).toBeVisible();
	await S(page, ti, { id: 'plan-pause-hinweis', titel: 'Hinweis „Pause …“ mit Rückgängig', art: 'Popup', route: '/plan', quelle: 'src/lib/UndoToast.svelte', ausloeser: 'Pause einlegen › Pause …' });
	await page.locator('nav a[href="/"]').first().click();
	await expect(page.locator('.pause-card')).toBeVisible();
	await S(page, ti, { id: 'start-pause', titel: 'Start – Noch n Tage Pause (Pause heute beenden)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Plan › Pause einlegen › Start' });
	await page.locator('nav a[href="/plan"]').first().click();
	await page.getByRole('button', { name: 'Pause ändern' }).click();
	await expect(dialog(page, 'Deine Pause')).toBeVisible();
	await S(page, ti, { id: 'plan-pause-laeuft', titel: 'Deine Pause – Pause läuft (verlängern, beenden)', art: 'Sheet', route: '/plan', quelle: 'src/lib/PauseSheet.svelte', ausloeser: 'Plan › Pause ändern (während Pause)' });
});

test('Plan: Routinen-Menü ⋯, Umbenennen, Löschen-Rückfrage, Kürzer, Griffe', async ({ page }, ti) => {
	const p = presetRoutines();
	p.templates.push({ ...structuredClone(p.templates[0]), id: 'own_b', key: 'rbbbbbbbb.u.u1', name: 'Kraft B', sort: 3 });
	await open(page, { preset: p, goto: '/plan' });
	await page.getByRole('button', { name: `Mehr zu ${GKL}` }).click();
	const m = dialog(page, GKL);
	await expect(m).toBeVisible();
	await S(page, ti, { id: 'plan-routine-menue', titel: 'Menü ⋯ einer Routine (Kürzer, Umbenennen, Kopieren, Löschen)', art: 'Menü', route: '/plan', quelle: 'src/routes/plan/RoutineMenu.svelte', ausloeser: 'Plan › Routine › ⋯' });
	await m.getByRole('button', { name: 'Löschen', exact: true }).click();
	await S(page, ti, { id: 'plan-routine-loeschen', titel: 'Rückfrage „Routine löschen“ (mit Wochenplan-Tagen)', art: 'Rückfrage', route: '/plan', quelle: 'src/routes/plan/RoutineMenu.svelte', ausloeser: 'Routine › ⋯ › Löschen' });
	await page.locator('[role=dialog] [data-cancel]').click(); // Titel heißt während der Rückfrage „Routine löschen?“
	await m.getByRole('button', { name: 'Umbenennen' }).click();
	await expect(dialog(page, 'Umbenennen')).toBeVisible();
	await S(page, ti, { id: 'plan-routine-umbenennen', titel: 'Umbenennen', art: 'Sheet', route: '/plan', quelle: 'src/routes/plan/RoutineMenu.svelte', ausloeser: 'Routine › ⋯ › Umbenennen' });
	await closeSheet(page);
	await page.locator('#rg-unplanned').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'plan-sortieren', titel: 'Routinen „Nicht im Wochenplan“ mit Griffen zum Sortieren', art: 'Zustand', route: '/plan', quelle: 'src/lib/SortList.svelte', ausloeser: 'Plan › Routinen › Nicht im Wochenplan (ab zwei Routinen)' });
});

test('Plan: Neue Routine (Startpunkte, weitere Startpunkte)', async ({ page }, ti) => {
	await open(page, { goto: '/plan' });
	await page.getByRole('button', { name: 'Neu: Routine anlegen' }).click();
	const sh = dialog(page, 'Neue Routine');
	await expect(sh).toBeVisible();
	await S(page, ti, { id: 'plan-neue-routine', titel: 'Neue Routine (Name, Startpunkt)', art: 'Sheet', route: '/plan', quelle: 'src/routes/plan/CreateSheet.svelte', ausloeser: 'Plan › Routinen › Neu' });
	const more = sh.getByText('Weitere Startpunkte');
	if (await more.count()) {
		await more.click();
		await page.waitForTimeout(300);
		await S(page, ti, { id: 'plan-neue-routine-weitere', titel: 'Neue Routine – Weitere Startpunkte aufgeklappt', art: 'Akkordeon', route: '/plan', quelle: 'src/routes/plan/CreateSheet.svelte', ausloeser: 'Neue Routine › Weitere Startpunkte' });
	}
	await sh.getByRole('button', { name: /anlegen$/ }).click();
	await page.waitForTimeout(600);
	await S(page, ti, { id: 'plan-neue-routine-fehler', titel: 'Neue Routine – Fehler am Feld bzw. nächster Schritt', art: 'Zustand', route: '/plan', quelle: 'src/routes/plan/CreateSheet.svelte', ausloeser: 'Neue Routine › Routine anlegen (ohne Name)' });
});

test('Plan: laufende Einheit, kein Netz', async ({ page }, ti) => {
	let off = false;
	await open(page, { offline: () => off });
	await startRoutine(page, GK);
	await page.waitForURL(/\/einheit/);
	await page.goto('/plan');
	await expect(page.getByTestId('live-blocked')).toBeVisible();
	await full(page, ti, { id: 'plan-laufende-einheit', titel: 'Plan – Einheit läuft (Starten gesperrt)', art: 'Zustand', route: '/plan', quelle: PLAN, ausloeser: 'Einheit läuft › Tab Plan' });
	off = true;
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.getByRole('button', { name: `Mehr zu ${GKL}` }).click();
	await expect(dialog(page, GKL)).toBeVisible();
	await S(page, ti, { id: 'plan-routine-menue-offline', titel: 'Menü ⋯ einer Routine – kein Netz, Einheit läuft', art: 'Menü', route: '/plan', quelle: 'src/routes/plan/RoutineMenu.svelte', ausloeser: 'Plan › Routine › ⋯ (ohne Netz)' });
});

test('Plan: neues Konto ohne Plan', async ({ page }, ti) => {
	await open(page, { preset: presetNewAccount({ onboarding: { state: 'later' } }), goto: '/plan' });
	await page.waitForTimeout(800);
	await full(page, ti, { id: 'plan-leer', titel: 'Plan – neues Konto (Plan einrichten, Standardvorlagen)', art: 'Zustand', route: '/plan', quelle: PLAN, ausloeser: 'neues Konto › Tab Plan' });
});

// ───────────────────────── Routineneditor ─────────────────────────
const ED = 'src/routes/plan/routine/+page.svelte';
const edOpen = async (page, opts = {}) => {
	await open(page, { goto: '/plan/routine?id=own_gk', ...opts });
	await expect(page.locator('.bcard').first()).toBeVisible();
	await page.waitForTimeout(400);
};

test('Editor: Seite, ganze Seite, Sätze je Muskelgruppe, Sortieren', async ({ page }, ti) => {
	await edOpen(page);
	await S(page, ti, { id: 'editor', titel: 'Routine bearbeiten – erster Blick (Name, Werkzeugzeile, Blöcke)', art: 'Seite', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Plan › Routine' });
	await full(page, ti, { id: 'editor-ganz', titel: 'Routine bearbeiten – ganze Seite (alle Blöcke, Block hinzufügen, Speichern)', art: 'Seite', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Plan › Routine' });
	await page.locator('button.volbtn').click();
	await expect(page.locator('[role=dialog]')).toBeVisible();
	await S(page, ti, { id: 'editor-saetze', titel: 'Sätze je Muskelgruppe: Ganzkörper (Tabelle, Hinweise)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/routes/plan/routine/VolumeSheet.svelte', ausloeser: 'Routine bearbeiten › Sätze je Muskelgruppe' });
	await closeSheet(page);
	await page.locator('.esort').click();
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'editor-sortieren', titel: 'Routine bearbeiten im Modus „Sortieren“', art: 'Zustand', route: '/plan/routine?id=…', quelle: 'src/lib/BlockCard.svelte', ausloeser: 'Routine bearbeiten › Sortieren' });
});

test('Editor: Menü ⋯, Löschen-Rückfrage, Teilen', async ({ page }, ti) => {
	await edOpen(page);
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	const m = dialog(page, GKL);
	await expect(m).toBeVisible();
	await S(page, ti, { id: 'editor-menue', titel: 'Menü ⋯ der Routine (Art, Starten, Kopieren, Teilen, Verwerfen, Löschen)', art: 'Menü', route: '/plan/routine?id=…', quelle: 'src/routes/plan/routine/MenuSheet.svelte', ausloeser: 'Routine bearbeiten › ⋯' });
	await m.getByRole('button', { name: 'Löschen', exact: true }).click();
	await S(page, ti, { id: 'editor-loeschen', titel: 'Rückfrage „Routine löschen“ in „Routine bearbeiten“', art: 'Rückfrage', route: '/plan/routine?id=…', quelle: 'src/routes/plan/routine/MenuSheet.svelte', ausloeser: 'Routine bearbeiten › ⋯ › Löschen' });
	await page.locator('[role=dialog] [data-cancel]').click(); // Titel heißt während der Rückfrage „Routine löschen?“
	await m.getByRole('button', { name: 'Teilen' }).click();
	await expect(dialog(page, 'Teilen')).toBeVisible();
	await page.waitForTimeout(800);
	await S(page, ti, { id: 'editor-teilen', titel: 'Teilen – Routine als Bild', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/PlanShareSheet.svelte', ausloeser: 'Routine bearbeiten › ⋯ › Teilen' });
});

test('Editor: Block-Sheet, Cardio-Sheet, Block hinzufügen', async ({ page }, ti) => {
	await edOpen(page);
	const kraft = page.locator('.bcard').filter({ has: page.locator('.ibtn') }).first();
	await kraft.locator('.bmore').click();
	await expect(page.locator('[role=dialog]')).toBeVisible();
	await S(page, ti, { id: 'editor-block', titel: 'Block bearbeiten (Name, Hinweis, weglassbar, Duplizieren …)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/routes/plan/routine/BlockSheet.svelte', ausloeser: 'Routine bearbeiten › Block › ⋯' });
	await closeSheet(page);
	await page.locator('.crow').first().click();
	await expect(dialog(page, 'Ausdauer-Teil')).toBeVisible();
	await S(page, ti, { id: 'editor-cardio', titel: 'Ausdauer-Block (Rolle, Aktivität, Minuten)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/CardioBlockSheet.svelte', ausloeser: 'Routine bearbeiten › Ausdauer-Zeile' });
	await closeSheet(page);
	await page.locator('button.addblock').click();
	await expect(dialog(page, 'Block hinzufügen')).toBeVisible();
	await S(page, ti, { id: 'editor-block-hinzufuegen', titel: 'Block hinzufügen (Bausteine)', art: 'Sheet', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Routine bearbeiten › Block hinzufügen' });
});

test('Editor: Übungs-Sheet, Anleitung, Übung tauschen', async ({ page }, ti) => {
	await edOpen(page);
	await page.locator('.ibtn').first().click();
	const sh = page.locator('[role=dialog]');
	await expect(sh).toBeVisible();
	await S(page, ti, { id: 'editor-uebung', titel: 'Übung in der Routine (Sätze, Wdh, Pause, Supersatz)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ItemSheet.svelte', ausloeser: 'Routine bearbeiten › Übung' });
	await sh.getByRole('button', { name: 'Anleitung' }).click();
	await expect(page.locator('.extabs, .exsheet').first()).toBeVisible();
	await page.waitForTimeout(500);
	await S(page, ti, { id: 'editor-anleitung', titel: 'Anleitung der Übung (aus „Routine bearbeiten“)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExerciseSheet.svelte', ausloeser: 'Übung › Anleitung' });
	await closeSheet(page);
	await page.locator('.ibtn').first().click();
	await page.locator('[role=dialog]').getByRole('button', { name: 'Übung tauschen' }).click();
	await expect(dialog(page, 'Übung tauschen')).toBeVisible();
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'editor-tauschen', titel: 'Übung tauschen (Filter, Suche, Liste)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExercisePicker.svelte', ausloeser: 'Übung › Übung tauschen' });
});

test('Editor: Übungen hinzufügen (Picker, Filter, Anleitung, Auswahl, eigene Übung)', async ({ page }, ti) => {
	await edOpen(page);
	await page.locator('.bcard[aria-label="Block Kraft"] .addit').click();
	await expect(dialog(page, 'Übungen hinzufügen')).toBeVisible();
	const sh = page.locator('[role=dialog]');
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'editor-picker', titel: 'Übungen hinzufügen (Picker)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExercisePicker.svelte', ausloeser: 'Routine bearbeiten › Block Kraft › Übungen hinzufügen' });
	await sh.getByRole('button', { name: /Filter ändern$/ }).click();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'editor-picker-filter', titel: 'Übungen hinzufügen – Filter (Muskelgruppe, Art, Gerät)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExercisePicker.svelte', ausloeser: 'Picker › Filter' });
	await sh.getByRole('radiogroup', { name: 'Muskelgruppe' }).getByRole('radio').nth(1).click();
	await page.getByRole('button', { name: /Übungen? zeigen$/ }).click();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'editor-picker-gefiltert', titel: 'Übungen hinzufügen – gefiltert', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExercisePicker.svelte', ausloeser: 'Picker › Filter › Muskelgruppe' });
	await sh.locator('button.info').first().click();
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'editor-picker-anleitung', titel: 'Übungen hinzufügen – Anleitung einer Übung', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExercisePicker.svelte', ausloeser: 'Picker › ⓘ' });
	await sh.getByRole('button', { name: 'Zurück', exact: true }).click();
	const rows = sh.locator('li button:not(.info)');
	await rows.first().click();
	await rows.nth(2).click().catch(() => {});
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'editor-picker-auswahl', titel: 'Übungen hinzufügen – zwei gewählt (Reihenfolge, Hinzufügen)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExercisePicker.svelte', ausloeser: 'Picker › Übungen antippen' });
	await closeSheet(page).catch(async () => { await page.getByRole('button', { name: 'Änderungen verwerfen', exact: true }).click(); });
	await page.locator('.bcard[aria-label="Block Kraft"] .addit').click();
	await sh.getByRole('button', { name: 'Eigene Übung anlegen' }).click();
	await expect(dialog(page, 'Neue Übung')).toBeVisible();
	await S(page, ti, { id: 'editor-picker-neue-uebung', titel: 'Neue Übung aus dem Picker (Schritt 1)', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Picker › Eigene Übung anlegen' });
});

test('Editor: geändert (Speicherleiste), Entwurf nach Neuladen, leere Routine', async ({ page }, ti) => {
	await edOpen(page);
	await page.locator('input.ename').fill('Ganzkörper · Kraft neu');
	await page.locator('input.ename').blur();
	await S(page, ti, { id: 'editor-geaendert', titel: 'Routine bearbeiten – ungespeicherte Änderung (Speichern)', art: 'Zustand', route: '/plan/routine?id=…', quelle: 'src/routes/plan/routine/SaveBar.svelte', ausloeser: 'Routine bearbeiten › Name ändern' });
	await page.reload();
	await expect(page.locator('.banner').first()).toBeVisible();
	await S(page, ti, { id: 'editor-entwurf', titel: 'Routine bearbeiten – Entwurf gefunden („Nicht gespeicherte Änderungen von …“)', art: 'Hinweis', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Routine bearbeiten › ändern › neu laden' });
	await page.locator('.banner').getByRole('button', { name: 'Verwerfen' }).click();
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Neu: Routine anlegen' }).click();
	await dialog(page, 'Neue Routine').locator('input').first().fill('Kraft C');
	await dialog(page, 'Neue Routine').getByRole('button', { name: 'Routine anlegen' }).click();
	await expect(page.getByText('Diese Routine ist leer.')).toBeVisible();
	await S(page, ti, { id: 'editor-leer', titel: 'Routine bearbeiten – leere Routine (Block hinzufügen)', art: 'Zustand', route: '/plan/routine', quelle: ED, ausloeser: 'Plan › Neu › Leer › Routine anlegen' });
});

// ───────────────────────── Plan aktualisieren ─────────────────────────
const UPD = 'src/routes/plan/aktualisieren/+page.svelte';
const LZ = 'Latzug, enger neutraler Griff → Latzug am Kabelturm, V-Griff';
/** Wie planupdate.spec: Phase b, zweite Kraft-Routine, Latzug fehlt, Bonus-Ausdauer an den letzten 4 Mittwochen. */
function updPreset({ sessions = true, missing = ['lz'], plank = false, birthYear = null } = {}) {
	const p = presetRoutines({ phase: 'b' });
	const gk = p.templates.find((t) => t.id === 'own_gk');
	if (plank) gk.blocks.find((b) => b.id === 'kraft').items.push({ id: 'kraft-plk-7', exercise: 'plk', group: 'E', sets: 2, reps: '30', rest: 60 });
	p.templates.push({ ...structuredClone(gk), id: 'own_b', key: 'rbbbbbbbb.u.u1', name: 'Kraft B', sort: 3 });
	p.user.coach = { v: 1, missing };
	if (birthYear) p.user.profile = { sex: 'm', birth_year: birthYear, weight_kg: 80 };
	if (!sessions) return p;
	return { ...p, ...presetSessions([1, 2, 3, 4].map((k) => ({ started: at(MON, 7 * k - 2, 8), kind: 'ausdauer', template: 'own_mi', title: 'Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 }] }))) };
}

test('Plan aktualisieren: Vorschläge, Warum, Ebene 2, Übernehmen mit Ergebnis', async ({ page }, ti) => {
	await open(page, { preset: updPreset(), goto: '/plan/aktualisieren' });
	await expect(page.getByRole('checkbox', { name: `Übernehmen: ${LZ}` }).first()).toBeVisible();
	await S(page, ti, { id: 'aktualisieren', titel: 'Plan aktualisieren – erster Blick (Vorschläge je Routine)', art: 'Seite', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan › Plan aktualisieren' });
	await full(page, ti, { id: 'aktualisieren-ganz', titel: 'Plan aktualisieren – ganze Seite (Woche, Ohne Vorschläge, Ebene 2)', art: 'Seite', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan › Plan aktualisieren' });
	await page.getByRole('button', { name: `Warum: ${LZ}` }).first().click();
	await expect(dialog(page, 'Warum dieser Vorschlag?')).toBeVisible();
	await S(page, ti, { id: 'aktualisieren-warum', titel: 'Warum-Sheet eines Vorschlags (Nicht jetzt, Nicht mehr vorschlagen)', art: 'Sheet', route: '/plan/aktualisieren', quelle: 'src/lib/WhySheet.svelte', ausloeser: 'Vorschlag › Warum' });
	await closeSheet(page);
	for (const name of ['Plan-Check vorher/nachher', 'Sätze je Muskelgruppe: Jetzt | Mit Auswahl', 'Was die App ausgewertet hat']) {
		const sum = page.locator('summary', { hasText: name }).first();
		await sum.scrollIntoViewIfNeeded();
		await sum.click();
	}
	await page.waitForTimeout(400);
	await full(page, ti, { id: 'aktualisieren-ebene2', titel: 'Plan aktualisieren – Ebene 2 aufgeklappt (Plan-Check, Sätze, ausgewertet)', art: 'Akkordeon', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan aktualisieren › alle Aufklapper' });
	for (let n = 0; n < 10 && (await page.getByRole('checkbox', { checked: true }).count()); n++) await page.getByRole('checkbox', { checked: true }).first().click();
	await page.locator('[data-testid=pick-hint]').scrollIntoViewIfNeeded().catch(() => {});
	await S(page, ti, { id: 'aktualisieren-nichts-gewaehlt', titel: 'Plan aktualisieren – nichts angehakt („Hake an, was du übernehmen willst.“)', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'alle Haken weg' });
	await page.getByRole('checkbox', { name: `Übernehmen: ${LZ}` }).first().click();
	await page.getByRole('button', { name: /Änderung(en)? übernehmen$/ }).click();
	await expect(page.getByRole('region', { name: 'Ergebnis' })).toBeVisible();
	await S(page, ti, { id: 'aktualisieren-ergebnis', titel: 'Plan aktualisieren – Ergebnis mit Rückgängig', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: '1 Änderung übernehmen' });
});

test('Plan aktualisieren: Teilfehler mit „Erneut versuchen“', async ({ page }, ti) => {
	await open(page, { preset: updPreset() });
	await page.route(/\/api\/collections\/templates\/records\/own_b/, (route) => (route.request().method() === 'PATCH' ? route.fulfill({ status: 503, json: { message: 'Wartung' } }) : route.fallback()));
	await page.goto('/plan/aktualisieren');
	await page.getByRole('button', { name: /Änderung(en)? übernehmen$/ }).click();
	await expect(page.getByRole('region', { name: 'Ergebnis' }).getByRole('button', { name: 'Erneut versuchen' })).toBeVisible();
	await S(page, ti, { id: 'aktualisieren-teilfehler', titel: 'Plan aktualisieren – Teilfehler (Erneut versuchen)', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Änderungen übernehmen, Server antwortet 503' });
});

test('Plan aktualisieren: kein Netz', async ({ page }, ti) => {
	let off = false;
	await open(page, { preset: updPreset(), goto: '/plan/aktualisieren', offline: () => off });
	await expect(page.getByRole('checkbox').first()).toBeVisible();
	off = true;
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'aktualisieren-kein-netz', titel: 'Plan aktualisieren – kein Netz (Übernehmen gesperrt)', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan aktualisieren ohne Netz' });
});

test('Plan aktualisieren: Leerzustand (zu wenig Daten)', async ({ page }, ti) => {
	await open(page, { preset: updPreset({ missing: [], sessions: false, plank: true }), goto: '/plan/aktualisieren' });
	await expect(page.getByText('Noch zu wenig Einheiten seit der letzten Änderung.')).toBeVisible();
	await S(page, ti, { id: 'aktualisieren-leer', titel: 'Plan aktualisieren – Leerzustand („Noch zu wenig Einheiten …“)', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan aktualisieren ohne Einheiten' });
});

test('Plan aktualisieren: „Nur halten?“', async ({ page }, ti) => {
	await open(page, { preset: updPreset({ birthYear: 1985 }), goto: '/plan/aktualisieren' });
	const hold = page.getByRole('button', { name: /Nur halten/ }).first();
	await hold.scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'aktualisieren-nur-halten', titel: 'Plan aktualisieren – Knopf „Nur halten?“', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan aktualisieren mit Halteplan-Angebot' });
	await hold.click();
	await page.waitForTimeout(500);
	await S(page, ti, { id: 'aktualisieren-nur-halten-offen', titel: 'Plan aktualisieren – nach „Nur halten?“', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan aktualisieren › Nur halten?' });
});

// ───────────────────────── Übungskatalog ─────────────────────────
const CAT = 'src/routes/plan/uebungen/+page.svelte';

test('Übungen: Liste, ganze Seite, Muskelgruppen, Filter, Suche, leer', async ({ page }, ti) => {
	await open(page, { goto: '/plan/uebungen' });
	await expect(page.locator('ul.list').first()).toBeVisible();
	await page.waitForTimeout(600);
	await S(page, ti, { id: 'uebungen', titel: 'Übungen – Liste (erster Blick)', art: 'Seite', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Plan › Übungen' });
	await page.getByRole('radio', { name: 'Muskelgruppen' }).click();
	await page.waitForTimeout(800);
	await S(page, ti, { id: 'uebungen-gruppen', titel: 'Übungen – Muskelgruppen (Kacheln)', art: 'Zustand', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Übungen › Muskelgruppen' });
	await page.locator('button.tile').first().click();
	await page.waitForTimeout(600);
	await S(page, ti, { id: 'uebungen-gruppe', titel: 'Übungen – eine Muskelgruppe (aus der Kachel)', art: 'Zustand', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Muskelgruppen › Brust' });
	await page.goBack();
	await page.getByRole('radio', { name: 'Übungen' }).click();
	await page.getByRole('button', { name: /Filter ändern$/ }).click();
	const f = dialog(page, 'Filter');
	await expect(f).toBeVisible();
	await S(page, ti, { id: 'uebungen-filter', titel: 'Filter (Muskelgruppe, Art, Gerät)', art: 'Sheet', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Übungen › Filter' });
	await f.getByRole('radiogroup', { name: 'Gerät' }).getByRole('radio').nth(1).click();
	await S(page, ti, { id: 'uebungen-filter-gewaehlt', titel: 'Filter – Gerät gewählt (Filter zurücksetzen)', art: 'Sheet', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Filter › Gerät' });
	await closeSheet(page);
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'uebungen-gefiltert', titel: 'Übungen – gefiltert (Wahl am Filterknopf)', art: 'Zustand', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Filter › Gerät › schließen' });
	await page.getByRole('button', { name: /Filter ändern$/ }).click();
	await dialog(page, 'Filter').getByRole('button', { name: 'Filter zurücksetzen' }).click();
	await closeSheet(page);
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Rudern');
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'uebungen-suche', titel: 'Übungen – Suche „Rudern“', art: 'Zustand', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Übungen › Übung suchen' });
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Xylofon');
	await expect(page.getByTestId('uebungen-leer')).toBeVisible();
	await S(page, ti, { id: 'uebungen-keine', titel: 'Übungen – keine Treffer („… als eigene Übung anlegen“)', art: 'Zustand', route: '/plan/uebungen', quelle: 'src/lib/EmptyState.svelte', ausloeser: 'Übung suchen › kein Treffer' });
});

test('Übungen: Anleitung-Sheet mit Reitern Anleitung · Verlauf · Bestwerte', async ({ page }, ti) => {
	const sets = (kg) => [{ key: 'bp', kg, reps: 12 }, { key: 'bp', kg, reps: 10 }];
	const sessions = [1, 4, 8, 11, 15].map((d, i) => krSession(at(MON, d), { sets: sets(30 + i * 5) }));
	await open(page, { preset: { ...presetRoutines(), ...presetSessions(sessions) }, goto: '/plan/uebungen' });
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Beinpresse');
	await page.getByRole('button', { name: /^Beinpresse.*: Anleitung/ }).first().click();
	const sh = page.locator('[role=dialog]');
	await expect(sh.getByRole('tab').first()).toBeVisible();
	await page.waitForTimeout(600);
	await S(page, ti, { id: 'uebung-anleitung', titel: 'Anleitung – Reiter Anleitung (Bild, So geht’s)', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseSheet.svelte', ausloeser: 'Übungen › Beinpresse' });
	await sh.getByRole('tab', { name: 'Verlauf' }).click();
	await page.waitForTimeout(600);
	await S(page, ti, { id: 'uebung-verlauf', titel: 'Anleitung – Reiter Verlauf', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseTrend.svelte', ausloeser: 'Anleitung › Verlauf' });
	await sh.getByRole('tab', { name: 'Bestwerte' }).click();
	await page.waitForTimeout(600);
	await S(page, ti, { id: 'uebung-bestwerte', titel: 'Anleitung – Reiter Bestwerte', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseRecords.svelte', ausloeser: 'Anleitung › Bestwerte' });
	await closeSheet(page);
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Crosstrainer');
	await page.getByRole('button', { name: /: Anleitung/ }).first().click();
	await page.waitForTimeout(600);
	await S(page, ti, { id: 'uebung-anleitung-cardio', titel: 'Anleitung – Ausdauer (ohne Reiter)', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseSheet.svelte', ausloeser: 'Übungen › Ausdauer-Übung' });
});

test('Übungen: eigene Übung in drei Schritten, Rückfrage, Bearbeiten, Löschen', async ({ page }, ti) => {
	await open(page, { goto: '/plan/uebungen' });
	await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	const sh = page.locator('[role=dialog]');
	await expect(dialog(page, 'Neue Übung')).toBeVisible();
	await S(page, ti, { id: 'uebung-neu-1', titel: 'Neue Übung – Schritt 1 von 3 (Name, Art)', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Übungen › Neu' });
	await sh.getByRole('button', { name: 'Weiter' }).click();
	await S(page, ti, { id: 'uebung-neu-fehler', titel: 'Neue Übung – Fehler am Feld (Name fehlt)', art: 'Zustand', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Neue Übung › Weiter ohne Name' });
	await sh.locator('input').first().fill('Rudern am Baum');
	await sh.getByRole('button', { name: 'Weiter' }).click();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'uebung-neu-2', titel: 'Neue Übung – Schritt 2 (Muskelgruppe, Bewegung)', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Neue Übung › Weiter' });
	await sh.getByRole('radio', { name: /Rücken/ }).first().click();
	await sh.getByRole('button', { name: 'Weiter' }).click();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'uebung-neu-2-fehler', titel: 'Neue Übung – Schritt 2, „1 Angabe fehlt“ (Teil wählen)', art: 'Zustand', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Schritt 2 › Rücken › Weiter' });
	await sh.getByText('Latissimus', { exact: true }).click();
	await sh.getByRole('button', { name: 'Weiter' }).click();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'uebung-neu-3', titel: 'Neue Übung – Schritt 3 (Gerät, Erfassung)', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Neue Übung › Weiter › Weiter' });
	await sh.locator('summary', { hasText: 'Genauer einstellen' }).click();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'uebung-neu-3-genauer', titel: 'Neue Übung – Schritt 3, „Genauer einstellen“ offen (Bewegung, Erfassung)', art: 'Akkordeon', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Schritt 3 › Genauer einstellen' });
	await page.locator('[data-sheet-close]').click();
	await expect(page.getByRole('button', { name: 'Weiter bearbeiten' })).toBeVisible();
	await S(page, ti, { id: 'uebung-neu-verwerfen', titel: 'Rückfrage „Änderungen verwerfen?“ (Neue Übung)', art: 'Rückfrage', route: '/plan/uebungen', quelle: 'src/lib/BottomSheet.svelte', ausloeser: 'Neue Übung › ✕' });
	await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
	await expect(page.locator('[role=dialog]')).toHaveCount(0);
	await page.waitForTimeout(800);
	const edit = page.getByRole('button', { name: 'Rudern am Baum bearbeiten' });
	if (await edit.count()) {
		await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('');
		await edit.scrollIntoViewIfNeeded();
		await S(page, ti, { id: 'uebungen-eigene', titel: 'Übungen – Abschnitt „Eigene Übungen“ (Bearbeiten, Löschen)', art: 'Zustand', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Neue Übung speichern' });
		await edit.click();
		await expect(dialog(page, 'Übung bearbeiten')).toBeVisible();
		await page.waitForTimeout(300);
		await S(page, ti, { id: 'uebung-bearbeiten', titel: 'Übung bearbeiten (Übersicht mit einer Zeile je Angabe)', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Eigene Übung › Stift' });
		const form = dialog(page, 'Übung bearbeiten');
		await form.getByRole('button', { name: /^Muskeln/ }).click();
		await S(page, ti, { id: 'uebung-bearbeiten-angabe', titel: 'Übung bearbeiten – eine Angabe geöffnet (Muskeln)', art: 'Sheet', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Übung bearbeiten › Muskeln' });
		await closeSheet(page);
		await page.getByRole('button', { name: 'Rudern am Baum löschen' }).click();
		await page.waitForTimeout(300);
		await S(page, ti, { id: 'uebung-geloescht', titel: 'Eigene Übung gelöscht – Hinweis mit Rückgängig', art: 'Popup', route: '/plan/uebungen', quelle: 'src/lib/UndoToast.svelte', ausloeser: 'Eigene Übung › Papierkorb' });
	}
});

// ───────────────────────── Gegenprüfung 19. 12. 2026 und weitere Zustände ─────────────────────────
/** Hält die Uhr an, damit ein Hinweis mit Frist (UndoToast) im Bild bleibt; danach `page.clock.resume()`. */
async function hold(page) {
	const t = await page.evaluate(() => Date.now());
	await page.clock.pauseAt(t + 500);
}
const toast = async (page, o) => {
	await hold(page);
	await page.locator('[data-undo-toast]').waitFor();
	await S(page, o.ti, o);
	await page.clock.resume();
	await page.locator('[data-undo-toast]').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
};

test('Gegenprüfung: Plan-Check WhySheet, Routine kopiert', async ({ page }, ti) => {
	await open(page, { goto: '/plan' });
	await page.locator('#routinen').waitFor();
	const pc = page.locator('details.pc-acc > summary, .pc-acc summary').first();
	await pc.scrollIntoViewIfNeeded();
	await pc.click();
	await page.locator('.pc .ck-why').first().click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'plan-check-warum', titel: 'WhySheet eines Plan-Check-Hinweises', art: 'Sheet', route: '/plan', quelle: 'src/lib/PlanCheck.svelte', ausloeser: 'Plan › Plan-Check › Hinweis › Warum' });
	await closeSheet(page);
	await page.getByRole('button', { name: `Mehr zu ${GKL}` }).click();
	await dialog(page, GKL).getByRole('button', { name: 'Kopieren' }).click();
	await toast(page, { ti, id: 'plan-routine-kopiert', titel: 'Hinweis „Kopie angelegt“ mit Umbenennen und Rückgängig', art: 'Hinweis', route: '/plan', quelle: PLAN, ausloeser: 'Plan › Routine › ⋯ › Kopieren' });
});

test('Gegenprüfung: Editor – Warum zu den Sätzen (Übung mit 1 Satz)', async ({ page }, ti) => {
	const p = presetRoutines();
	const kr = p.templates.find((t) => t.id === 'own_gk').blocks.find((b) => b.id === 'kraft');
	kr.items[0].sets = 1;
	await edOpen(page, { preset: p });
	await page.locator('button.volbtn').click();
	const vs = page.locator('[role=dialog]');
	await expect(vs).toBeVisible();
	await vs.locator('.ck-why').first().click();
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'editor-saetze-warum', titel: 'Routine bearbeiten: Warum zu den Sätzen je Muskelgruppe', art: 'Sheet', route: '/plan/routine?id=…', quelle: 'src/lib/WhySheet.svelte (plan/routine/+page.svelte)', ausloeser: 'Routine › Sätze je Muskelgruppe › Hinweis › Warum' });
});

test('Gegenprüfung: Editor – dupliziert, Block entfernt, Kopie angelegt, ohne Netz', async ({ page, context }, ti) => {
	await edOpen(page);
	const kraft = page.locator('.bcard').filter({ has: page.locator('.ibtn') }).first();
	await kraft.locator('.bmore').click();
	await page.locator('[role=dialog]').getByRole('button', { name: 'Duplizieren' }).click();
	await expect(page.locator('[role=dialog]')).toHaveCount(0);
	await toast(page, { ti, id: 'editor-block-dupliziert', titel: 'Routine bearbeiten: „… dupliziert“', art: 'Hinweis', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Routine › Block › ⋯ › Duplizieren' });
	await kraft.locator('.bmore').click();
	await page.locator('[role=dialog]').getByRole('button', { name: 'Block löschen' }).click();
	await expect(page.locator('[role=dialog]')).toHaveCount(0);
	await toast(page, { ti, id: 'editor-block-entfernt', titel: 'Routine bearbeiten: „Block entfernt“ mit Rückgängig', art: 'Hinweis', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Routine › Block › ⋯ › Block löschen' });
	await page.goto('/plan/routine?id=own_gk');
	await page.locator('.banner').getByRole('button', { name: 'Verwerfen' }).click().catch(() => {});
	await expect(page.locator('.bcard').first()).toBeVisible();
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	await dialog(page, GKL).getByRole('button', { name: 'Kopieren' }).click();
	await toast(page, { ti, id: 'editor-kopieren-ohne-netz', titel: 'Routine bearbeiten: „Kopieren geht nur mit Netz.“', art: 'Hinweis', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Routine › ⋯ › Kopieren ohne Netz' });
	await page.locator('input.ename').fill('Ganzkörper · Kraft neu');
	await page.locator('input.ename').blur();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'editor-speichern-ohne-netz', titel: 'Routine bearbeiten: Speichern ohne Netz gesperrt', art: 'Zustand', route: '/plan/routine?id=…', quelle: 'src/routes/plan/routine/SaveBar.svelte', ausloeser: 'Routine ändern ohne Netz' });
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await page.locator('input.ename').fill('Ganzkörper · Kraft');
	await page.locator('input.ename').blur();
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	await dialog(page, GKL).getByRole('button', { name: 'Kopieren' }).click();
	await toast(page, { ti, id: 'editor-kopie-angelegt', titel: 'Routine bearbeiten: „Kopie angelegt“', art: 'Hinweis', route: '/plan/routine?id=…', quelle: ED, ausloeser: 'Routine › ⋯ › Kopieren' });
});

test('Editor: Routine nicht gefunden', async ({ page }, ti) => {
	await open(page, { goto: '/plan/routine?id=gibtsnicht' });
	await page.getByText(/nicht gefunden/).first().waitFor();
	await S(page, ti, { id: 'editor-nicht-gefunden', titel: 'Routine bearbeiten: „Routine nicht gefunden“', art: 'Zustand', route: '/plan/routine?id=falsch', quelle: ED, ausloeser: '/plan/routine?id=falsch' });
});

test('Gegenprüfung: Plan aktualisieren – Reihenfolge, Weitere Vorschläge', async ({ page }, ti) => {
	const p = updPreset({ missing: ['lz', 'br', 'bpk', 'ru', 'bi', 'tr'] });
	p.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 95, height_cm: 170 };
	await open(page, { preset: p, goto: '/plan/aktualisieren' });
	const line = page.locator('[data-ease-line]');
	await line.waitFor();
	await line.getByRole('button', { name: 'Warum: Reihenfolge der Übungen' }).click();
	await expect(dialog(page, 'Reihenfolge der Übungen')).toBeVisible();
	await page.waitForTimeout(300);
	await S(page, ti, { id: 'aktualisieren-reihenfolge-warum', titel: 'Plan aktualisieren: „Warum: Reihenfolge der Übungen“', art: 'Sheet', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan aktualisieren › Reihenfolge › Info' });
	await closeSheet(page);
	const more = page.locator('summary', { hasText: /^Weitere Vorschläge/ }).first();
	await more.scrollIntoViewIfNeeded();
	await more.click();
	await page.waitForTimeout(400);
	await more.evaluate((e) => e.scrollIntoView({ block: 'start' }));
	await S(page, ti, { id: 'aktualisieren-weitere-vorschlaege', titel: 'Plan aktualisieren: „Weitere Vorschläge (n)“ aufgeklappt', art: 'Akkordeon', route: '/plan/aktualisieren', quelle: 'src/lib/ChangeList.svelte', ausloeser: 'Plan aktualisieren › Weitere Vorschläge' });
});

test('Gegenprüfung: Neue Übung – Info „Bewegung“ und „Besondere Belastung“', async ({ page }, ti) => {
	await open(page, { goto: '/plan/uebungen' });
	await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	const sh = page.locator('[role=dialog]');
	await sh.locator('input').first().fill('Rudern am Baum');
	await sh.getByRole('button', { name: 'Weiter' }).click();
	await sh.getByRole('radio', { name: /Rücken/ }).first().click();
	await sh.getByText('Latissimus', { exact: true }).click();
	await sh.getByRole('button', { name: 'Weiter' }).click();
	await sh.locator('summary', { hasText: 'Genauer einstellen' }).click();
	await page.waitForTimeout(300);
	const mv = sh.getByRole('button', { name: 'Info: Bewegung' });
	await mv.click();
	await sh.locator('#xf-move').waitFor();
	await sh.locator('#xf-move').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await S(page, ti, { id: 'uebung-neu-bewegung-info', titel: 'Neue Übung: Info „Bewegung“', art: 'Popup', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Neue Übung › Schritt 3 › Info an Bewegung' });
	await mv.click();
	const st = sh.getByRole('button', { name: 'Info: Besondere Belastung' });
	await st.click();
	await sh.locator('#xf-stress-why').waitFor();
	await sh.locator('#xf-stress-why').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await S(page, ti, { id: 'uebung-neu-belastung-info', titel: 'Neue Übung: Info „Besondere Belastung“', art: 'Popup', route: '/plan/uebungen', quelle: 'src/lib/ExerciseForm.svelte', ausloeser: 'Neue Übung › Schritt 3 › Info an Besondere Belastung' });
});

test('Übungen: Suche mit Art („Weitere Übungen“)', async ({ page }, ti) => {
	await open(page, { goto: '/plan/uebungen' });
	await page.getByRole('button', { name: /Filter ändern$/ }).click();
	const f = dialog(page, 'Filter');
	await f.getByRole('radiogroup', { name: 'Art' }).getByRole('radio').nth(1).click();
	await closeSheet(page);
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Rad');
	await page.waitForTimeout(500);
	await page.getByText('Weitere Übungen').first().scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'uebungen-suche-weitere', titel: 'Übungen – Suche mit Art: „Weitere Übungen“', art: 'Zustand', route: '/plan/uebungen', quelle: CAT, ausloeser: 'Filter Art › Übung suchen' });
});

test('Start: Einheit abschließen, vergessen (über 3 Stunden)', async ({ page }, ti) => {
	await open(page);
	await startRoutine(page, GK);
	await page.waitForURL(/\/einheit/);
	await logSet(page, 'Beinpresse');
	await page.goto('/');
	await page.clock.fastForward('03:30:00');
	await page.reload();
	await expect(page.getByTestId('live-forgotten')).toBeVisible();
	await S(page, ti, { id: 'start-einheit-vergessen', titel: 'Start – „Seit über 3 Stunden keine Eingabe. Vergessen?“', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Einheit läuft über 3 h ohne Eingabe › Start' });
	await page.goto('/einheit?ende=letzte');
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	await page.goto('/');
	await expect(page.getByRole('link', { name: /Einheit abschließen/ })).toBeVisible();
	await S(page, ti, { id: 'start-einheit-abschliessen', titel: 'Start – „Einheit abschließen“ (beendete, nicht gespeicherte Einheit)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Einheit beenden › Start' });
});

test('Start: Hinweise – leere Einheit, Monatsrückblick, Noch n Hinweise, Willkommen zurück, Startplan', async ({ page }, ti) => {
	const DEC2 = '2026-12-02T10:00:00+01:00';
	const nov = [3, 5, 7, 10, 12, 14, 17, 19, 21, 24, 26].map((d) => krSession(`2026-11-${String(d).padStart(2, '0')}T16:00:00.000Z`));
	const empty = { started: '2026-11-30T16:00:00.000Z', kind: 'kraft', title: GK, template: 'own_gk', duration_min: 4, sets: [] };
	await open(page, { time: DEC2, preset: { ...presetRoutines(), ...presetSessions([...nov, empty]) } });
	const hints = page.getByTestId('start-hints');
	await hints.waitFor();
	await hints.scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'start-hinweis-leere-einheit', titel: 'Start – Hinweis „Einheit ohne Sätze vom …“ mit „Noch 1 Hinweis“', art: 'Hinweis', route: '/', quelle: START, ausloeser: 'Start nach einer Einheit ohne Sätze' });
	const more = hints.locator('.morehints');
	if (await more.count()) {
		await more.click();
		await page.waitForTimeout(300);
		await S(page, ti, { id: 'start-hinweise-mehr', titel: 'Start – „Noch n Hinweise“ aufgeklappt (Monatsrückblick)', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start › Noch 1 Hinweis' });
	}
});

test('Start: Monatsrückblick allein', async ({ page }, ti) => {
	const DEC1 = '2026-12-01T10:00:00+01:00';
	const nov = [3, 5, 7, 10, 12, 14, 17, 19, 21, 24, 30].map((d) => krSession(`2026-11-${String(d).padStart(2, '0')}T15:00:00.000Z`));
	// Monate davor, sonst steht nur ein Balken (6 px breit) und der Baustein MonthBars fehlt in den Teilen
	const before = ['2026-08-12', '2026-09-08', '2026-09-22', '2026-10-06', '2026-10-13', '2026-10-27'].map((d) => krSession(`${d}T15:00:00.000Z`));
	await open(page, { time: DEC1, preset: { ...presetRoutines(), ...presetSessions([...before, ...nov]) } });
	await page.getByTestId('month-review').waitFor();
	await page.getByTestId('month-review').scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'start-monatsrueckblick', titel: 'Start – Monatsrückblick „11 Einheiten im November“', art: 'Hinweis', route: '/', quelle: START, ausloeser: 'Start in der ersten Woche des Monats' });
});

test('Start: Willkommen zurück', async ({ page }, ti) => {
	await open(page, { preset: { ...presetRoutines(), ...presetSessions([krSession(at(MON, 20)), krSession(at(MON, 23))]) } });
	const h = page.locator('[data-hint="welcome_back"]');
	await page.getByTestId('start-hints').waitFor();
	const more = page.getByRole('button', { name: /^Noch \d Hinweis/ }); // nach Vorrang evtl. dahinter
	if (await more.isVisible()) await more.click();
	await h.waitFor();
	await h.scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'start-willkommen-zurueck', titel: 'Start – Hinweis „Willkommen zurück“ (über 14 Tage ohne Einheit)', art: 'Hinweis', route: '/', quelle: START, ausloeser: 'Start nach über 14 Tagen ohne Einheit' });
});

test('Start: Startplan-Hinweis (neues Konto mit Standardplan)', async ({ page }, ti) => {
	await open(page, { preset: presetNewAccount({ standard: true }) });
	const h = page.locator('[data-hint="start_plan"]');
	await page.getByTestId('start-hints').waitFor();
	const more = page.getByRole('button', { name: /^Noch \d Hinweis/ }); // nach Vorrang evtl. dahinter
	if (await more.isVisible()) await more.click();
	await h.waitFor();
	await h.scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'start-hinweis-startplan', titel: 'Start – Hinweis „Dein Startplan steht“', art: 'Hinweis', route: '/', quelle: START, ausloeser: 'neues Konto mit Standardplan › Start' });
});

// ───────────────────────── Offene Punkte 19. 12. 2026: Zustände mit vorbereiteten Daten ─────────────────────────

test('Start: „Zuletzt eingetragen auf …“ (Einheit läuft auf einem anderen Gerät)', async ({ browser }, ti) => {
	const ipad = await device(browser, ti, null, IPAD);
	const db = await mockApi(ipad.page, { preset: presetRoutines() });
	await login(ipad.page);
	await startRoutine(ipad.page, GK);
	const { goToStep } = await import('../helpers/mock-api.js');
	await goToStep(ipad.page, 'Beinpresse');
	await ipad.page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await ipad.page.locator('section.step .it', { hasText: 'Beinpresse' }).locator('.set[data-set$=":0"]').first().click();
	await expect.poll(() => Object.values(db.live?.state?.sets || {}).reduce((a, l) => a + l.length, 0)).toBe(1);
	const iphone = await device(browser, ti, db, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1');
	const { loginOnly } = await import('../helpers/mock-api.js');
	await loginOnly(iphone.page);
	await expect(iphone.page.getByTestId('live-from')).toBeVisible();
	await S(iphone.page, ti, { id: 'start-zuletzt-anderes-geraet', titel: 'Start – Einheit fortsetzen mit „Zuletzt am iPad · … · 1 Satz“', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Einheit am iPad begonnen › Start am iPhone' });
	await ipad.ctx.close();
	await iphone.ctx.close();
});

test('Start: „Alle Einheiten hochgeladen“ (Warteschlange leert sich)', async ({ page }, ti) => {
	let off = false;
	await open(page, { offline: () => off });
	off = true;
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await startRoutine(page, GK);
	await page.waitForURL(/\/einheit/);
	await logSet(page);
	const { endTraining, saveSession } = await import('../helpers/mock-api.js');
	await endTraining(page);
	await saveSession(page);
	await expect(page.getByTestId('upload-bar')).toBeVisible();
	off = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(page.getByTestId('uploaded-now')).toBeVisible();
	await page.evaluate(() => scrollTo(0, 0));
	await S(page, ti, { id: 'start-alle-hochgeladen', titel: 'Start – „Alle Einheiten hochgeladen“', art: 'Zustand', route: '/', quelle: START, ausloeser: 'wartende Einheit › Netz wieder da' });
});

test('Start: „Was zählt doppelt?“ (zügige Ausdauer in der Woche)', async ({ page }, ti) => {
	const sessions = [krSession(at(MON, 0, 9), { kind: 'ausdauer', title: 'Ausdauer', template: 'own_mi', sets: [], cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30, watts: 220 }] })];
	await open(page, { time: '2026-12-14T19:30:00+01:00', preset: { ...presetRoutines(), ...presetSessions(sessions) } });
	const info = page.getByTestId('week-line').getByRole('button', { name: /zügig zählt doppelt/ });
	await info.scrollIntoViewIfNeeded();
	await info.click();
	await expect(page.locator('#brisk-bubble')).toBeVisible();
	await page.locator('#brisk-bubble').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await S(page, ti, { id: 'start-zaehlt-doppelt', titel: 'Start – Blase „Was zählt doppelt?“ an der Wochenzeile', art: 'Popup', route: '/', quelle: START, ausloeser: 'Woche mit zügiger Ausdauer › Info an „Ausdauer“' });
});

test('Start: Schnellzugriff „auf diesem Gerät gesperrt“', async ({ page }, ti) => {
	await page.clock.install({ time: new Date(MON) });
	await page.addInitScript(() => { if (localStorage.getItem('tl-sound') == null) localStorage.setItem('tl-sound', 'true'); });
	await vaultLogin(page, vaultPreset(LOCKED()));
	const row = page.getByTestId('body-locked');
	await expect(row).toBeVisible();
	await row.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await S(page, ti, { id: 'start-gewicht-gesperrt', titel: 'Start – Schnellzugriff „Gewicht · auf diesem Gerät gesperrt“', art: 'Zustand', route: '/', quelle: START, ausloeser: 'verschlüsseltes Konto, Gerät ohne Schlüssel' });
});

test('Start: Hinweis „Aktivität gespeichert“', async ({ page }, ti) => {
	await open(page);
	await page.goto('/?aktivitaet=gespeichert&min=30');
	await expect(page.locator('.toast')).toBeVisible();
	await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500); // der Hinweis geht nach ein paar Sekunden von selbst
	await S(page, ti, { id: 'start-aktivitaet-gespeichert', titel: 'Start – Hinweis „Aktivität gespeichert, 30 Minuten zählen zum Soll“', art: 'Hinweis', route: '/', quelle: START, ausloeser: 'Schnellzugriff › Aktivität eintragen › Speichern' });
});

test('Start: „Standardplan übernommen“ (neues Konto)', async ({ page }, ti) => {
	await page.clock.install({ time: new Date(MON) });
	await page.addInitScript(() => { if (localStorage.getItem('tl-sound') == null) localStorage.setItem('tl-sound', 'true'); });
	await mockApi(page);
	await login(page);
	const msg = page.getByText('Standardplan übernommen – anpassbar im Tab „Plan“');
	await msg.scrollIntoViewIfNeeded();
	await expect(msg).toBeVisible();
	await S(page, ti, { id: 'start-standardplan-uebernommen', titel: 'Start – „Standardplan übernommen – anpassbar im Tab Plan“', art: 'Hinweis', route: '/', quelle: START, ausloeser: 'Konto ohne Wochenplan › erste Anmeldung' });
});

test('Start: Ladegerüst „Andere Routine starten“ (Routinen laden langsam)', async ({ page }, ti) => {
	await open(page);
	await page.evaluate(() => localStorage.removeItem('tl-catalog'));
	await slow(page, 'templates', 15000);
	await page.reload();
	const sk = page.getByTestId('routines-skeleton');
	await sk.waitFor({ timeout: 8000 });
	await sk.scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'start-routinen-laden', titel: 'Start – Ladegerüst „Routinen werden geladen …“ im Schnellzugriff', art: 'Zustand', route: '/', quelle: START, ausloeser: 'Start bei langsamem Netz ohne Zwischenspeicher' });
});

test('Start: Moment „Woche geschafft“ mitten in der Bewegung', async ({ page }, ti) => {
	const SAT = '2026-12-19T10:00:00+01:00';
	const sessions = [krSession(at(SAT, 5)), { started: at(SAT, 3, 8), kind: 'ausdauer', title: 'Ausdauer', template: 'own_mi', duration_min: 50, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 45 }] }, krSession(at(SAT, 1))];
	await open(page, { time: SAT, preset: { ...presetRoutines(), ...presetSessions(sessions) } });
	await expect(page.getByTestId('week-line')).toBeVisible();
	await freezeMid(page, 0.45);
	await S(page, ti, { id: 'start-moment-woche', titel: 'Start – Moment „Woche geschafft“ angehalten (Soll-Welle, Licht)', art: 'Zustand', route: '/', quelle: 'src/lib/motion.js', ausloeser: 'erstes Öffnen nach erreichtem Soll' });
});

// ── Plan ──
test('Plan: gesperrtes Trainingsprofil („Erst entsperren“)', async ({ page }, ti) => {
	await page.clock.install({ time: new Date(MON) });
	await vaultLogin(page, vaultPreset(LOCKED()));
	await page.goto('/plan');
	await expect(page.locator('.tl-locked').first()).toBeVisible();
	await S(page, ti, { id: 'plan-gesperrt', titel: 'Plan – Trainingsprofil gesperrt (Hinweis, „Plan vorschlagen · Erst entsperren“)', art: 'Zustand', route: '/plan', quelle: 'src/routes/plan/PlanOffers.svelte', ausloeser: 'verschlüsseltes Konto, Gerät ohne Schlüssel › Plan' });
	await page.getByRole('button', { name: /Neue Routine/ }).click();
	await expect(dialog(page, 'Neue Routine').getByText('Erst entsperren')).toBeVisible();
	await S(page, ti, { id: 'plan-neue-routine-gesperrt', titel: 'Neue Routine – Vorschlag A/B „Erst entsperren“', art: 'Zustand', route: '/plan', quelle: 'src/routes/plan/CreateSheet.svelte', ausloeser: 'gesperrt › Neue Routine' });
});

test('Plan: „Wochenplan anpassen?“ nach zwei A/B-Routinen', async ({ page }, ti) => {
	const PLANW = [{ day: 1, time: '17:30', kind: 'kraft', routine: 'own_gk', optional: false }, { day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true }, { day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }];
	await open(page, { preset: presetRoutines({ notify: { plan: PLANW } }), goto: '/plan' });
	await page.getByRole('button', { name: 'Neue Routine' }).click();
	const neu = dialog(page, 'Neue Routine');
	await neu.getByRole('radio', { name: /^Vorschlag: Ganzkörper A\/B/ }).click();
	await neu.getByRole('button', { name: /Routinen? anlegen/ }).click();
	await expect(dialog(page, 'Wochenplan anpassen?')).toBeVisible();
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'plan-wochenplan-anpassen', titel: 'Wochenplan anpassen? (nach Ganzkörper A/B)', art: 'Sheet', route: '/plan', quelle: 'src/routes/plan/AbPlanSheet.svelte', ausloeser: 'Neue Routine › Vorschlag A/B › 2 Routinen anlegen' });
});

test('Plan: Ladegerüst „Routinen werden geladen …“', async ({ page }, ti) => {
	await open(page);
	await page.evaluate(() => localStorage.removeItem('tl-catalog'));
	await slow(page, 'templates', 15000);
	await page.goto('/plan');
	await page.getByTestId('routines-skeleton').waitFor({ timeout: 8000 });
	await page.getByTestId('routines-skeleton').scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'plan-routinen-laden', titel: 'Plan – Ladegerüst „Routinen werden geladen …“', art: 'Zustand', route: '/plan', quelle: 'src/routes/plan/RoutinesSection.svelte', ausloeser: 'Plan bei langsamem Netz ohne Zwischenspeicher' });
});

// ── Routineneditor ──
test('Editor: Zeile Meiden / mit Behandlungsteam klären', async ({ page }, ti) => {
	const preset = presetRoutines();
	preset.user.coach = { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['overhead'], ask: ['pull'] }] };
	await open(page, { preset, goto: '/plan/routine?id=own_gk' });
	const line = page.getByText(/Meiden|Behandlungsteam/).first();
	await line.waitFor();
	await line.scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'editor-meiden-klaeren', titel: 'Routine bearbeiten – Zeile „Meiden / mit Behandlungsteam klären“', art: 'Zustand', route: '/plan/routine', quelle: 'src/routes/plan/routine/EditorTools.svelte', ausloeser: 'Trainingsprofil mit Einschränkung › Routine bearbeiten' });
});

test('Editor: Supersatz angleichen und Übung mit Verlauf', async ({ page }, ti) => {
	const p = { ...presetRoutines(), ...presetSessions([
		{ started: '2026-12-01T09:00:00Z', sets: [{ key: 'bp', kg: 70, reps: 8 }] },
		{ started: '2026-12-12T09:00:00Z', sets: [{ key: 'bp', kg: 60, reps: 12 }, { key: 'bp', kg: 60, reps: 10 }] }
	]) };
	await open(page, { preset: p });
	await page.goto('/verlauf');
	await expect(page.locator('main')).toBeVisible();
	await page.waitForLoadState('networkidle');
	await page.goto('/plan/routine?id=own_gk');
	await page.locator('.ibtn', { hasText: 'Beinpresse' }).click();
	const s = dialog(page, 'Beinpresse');
	await expect(s.getByTestId('ex-last')).toBeVisible();
	await page.waitForTimeout(400);
	await S(page, ti, { id: 'editor-uebung-verlauf', titel: 'Übungs-Sheet mit „Letztes Mal … · Bestwert“ und „Dein Verlauf“', art: 'Zustand', route: '/plan/routine', quelle: 'src/lib/ItemSheet.svelte', ausloeser: 'Routine bearbeiten › Beinpresse (Übung mit Einheiten)' });
	await s.getByRole('textbox', { name: 'Sätze', exact: true }).fill('3');
	await expect(s.getByTestId('sets-align')).toBeVisible();
	await s.getByTestId('sets-align').scrollIntoViewIfNeeded();
	await S(page, ti, { id: 'editor-supersatz-angleichen', titel: 'Übungs-Sheet – „Latzug … hat 2 Sätze · Auf 3 angleichen“', art: 'Zustand', route: '/plan/routine', quelle: 'src/lib/ItemSheet.svelte', ausloeser: 'Routine bearbeiten › Beinpresse › Sätze 3 (Supersatz)' });
});

test('Editor: Entwurf mit Konflikt', async ({ page }, ti) => {
	const db = await open(page, { goto: '/plan/routine?id=own_gk' });
	await page.getByLabel('Name der Routine').fill('Kraft A neu');
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-routine-draft:own_gk'))?.form?.name)).toBe('Kraft A neu');
	db.templates.find((t) => t.id === 'own_gk').updated = '2026-12-31 00:00:00.000Z';
	await page.evaluate(() => localStorage.removeItem('tl-catalog'));
	await page.reload();
	await expect(page.getByText(/Inzwischen auf einem anderen Gerät geändert/)).toBeVisible();
	await S(page, ti, { id: 'editor-entwurf-konflikt', titel: 'Routine bearbeiten – „Inzwischen auf einem anderen Gerät geändert – Entwurf trotzdem verwenden?“', art: 'Hinweis', route: '/plan/routine', quelle: 'src/routes/plan/routine/+page.svelte', ausloeser: 'Entwurf, Routine inzwischen am Server geändert › Routine bearbeiten' });
});

// ── Plan aktualisieren, Katalog ──
test('Plan aktualisieren: Einstieg „Weniger Sätze als geplant“ (?von=soll)', async ({ page }, ti) => {
	const p = updPreset({ missing: [], sessions: false });
	const sessions = [1, 2, 3, 4].flatMap((k) => [
		{ started: at(MON, 7 * k, 10), template: 'own_gk', title: GK, duration_min: 30, sets: [{ key: 'bp', kg: 60, reps: 12 }, { key: 'bp', kg: 60, reps: 12 }] },
		{ started: at(MON, 7 * k - 2, 10), kind: 'ausdauer', template: 'own_mi', title: 'Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 }] }
	]);
	await open(page, { preset: { ...p, ...presetSessions(sessions) }, goto: '/plan/aktualisieren?von=soll' });
	await expect(page.getByText('Weniger Sätze als geplant').first()).toBeVisible();
	await S(page, ti, { id: 'aktualisieren-von-soll', titel: 'Plan aktualisieren – Einstieg „Weniger Sätze als geplant“ (Woche zuerst)', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Verlauf › Tipp „Weniger Sätze als geplant“ › Plan aktualisieren' });
});

test('Plan aktualisieren: „Nichts zu ändern“', async ({ page }, ti) => {
	const p = updPreset({ missing: [], sessions: false, plank: true });
	p.user.notify = { ...p.user.notify, plan: [] };
	await open(page, { preset: p, goto: '/plan/aktualisieren' });
	await expect(page.getByText(/Nichts zu ändern/)).toBeVisible();
	await S(page, ti, { id: 'aktualisieren-nichts', titel: 'Plan aktualisieren – „Nichts zu ändern – deine Routinen passen zu deinen Einheiten.“', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'Plan aktualisieren ohne Vorschläge' });
});

test('Plan aktualisieren: gesperrtes Trainingsprofil', async ({ page }, ti) => {
	await page.clock.install({ time: new Date(MON) });
	await vaultLogin(page, vaultPreset(LOCKED()));
	await page.goto('/plan/aktualisieren');
	await expect(page.locator('.tl-locked').first()).toBeVisible();
	await S(page, ti, { id: 'aktualisieren-gesperrt', titel: 'Plan aktualisieren – Trainingsprofil gesperrt (Hinweis zum Entsperren)', art: 'Zustand', route: '/plan/aktualisieren', quelle: UPD, ausloeser: 'verschlüsseltes Konto, Gerät ohne Schlüssel › Plan aktualisieren' });
});

test('Übungen: „Katalog noch nicht geladen“ ohne Netz', async ({ page }, ti) => {
	let off = false;
	await open(page, { offline: () => off });
	off = true;
	await page.evaluate(() => localStorage.removeItem('tl-catalog'));
	await page.goto('/plan/uebungen');
	await expect(page.getByTestId('uebungen-leer')).toBeVisible();
	await S(page, ti, { id: 'uebungen-katalog-fehlt', titel: 'Übungen – „Katalog noch nicht geladen – er braucht einmal Netz.“', art: 'Zustand', route: '/plan/uebungen', quelle: 'src/routes/plan/uebungen/+page.svelte', ausloeser: 'erster Aufruf ohne Netz' });
});
