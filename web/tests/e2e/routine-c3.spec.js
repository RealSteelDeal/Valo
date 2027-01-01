import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

// Paket C3 im Routinen-Editor: L-S18 (nur gültige Werte im Kopf), L-S17 (Supersatz angleichen), L-N01 (Verlauf einer
// Übung), L-Z02 Teil 3 (Löschen mit derselben Rückfrage wie im Plan).
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const row = (page, name) => page.locator('.ibtn', { hasText: name });
const sheet = (page, name) => page.getByRole('dialog', { name, exact: true });
const settled = (page) => page.waitForFunction(() => !document.body.style.overflow && !document.querySelector('[role=dialog]'));

test('Kopf bleibt beim letzten gültigen Stand; Supersatz angleichen mit Rückgängig', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	const head = page.locator('.etitle small');
	await expect(head).toContainText('Sätze');
	const before = await head.textContent();
	await row(page, 'Beinpresse').click();
	const s = sheet(page, 'Beinpresse');
	await s.getByRole('textbox', { name: 'Sätze', exact: true }).fill('99');
	await expect(s.getByText('1–10')).toBeVisible();
	await expect(head).toHaveText(before); // kein „ca. 4000 min“
	await expect(row(page, 'Beinpresse')).not.toContainText('99');

	// L-S17: 3 gegen 2 Sätze im Supersatz
	await s.getByRole('textbox', { name: 'Sätze', exact: true }).fill('3');
	const align = s.getByTestId('sets-align');
	await expect(align).toContainText('Latzug, enger neutraler Griff hat 2 Sätze');
	await align.getByRole('button', { name: 'Auf 3 angleichen' }).click();
	await expect(page.locator('.toast')).toContainText('Supersatz auf 3 Sätze angeglichen');
	await expect(s.getByTestId('sets-align')).toHaveCount(0);
	await expect(row(page, 'Latzug')).toContainText('3 ×');
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(row(page, 'Latzug')).toContainText('2 ×');
});

test('Letztes Mal und Bestwert im Sheet; „Dein Verlauf“ und zurück ohne verlorene Änderung', async ({ page }) => {
	const p = { ...presetRoutines(), ...presetSessions([
		{ started: '2026-12-01T09:00:00Z', sets: [{ key: 'bp', kg: 70, reps: 8 }] },
		{ started: '2026-12-12T09:00:00Z', sets: [{ key: 'bp', kg: 60, reps: 12 }, { key: 'bp', kg: 60, reps: 10 }] }
	]) };
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/verlauf'); // füllt den Auswertungs-Cache wie im Alltag
	await expect(page.locator('main')).toBeVisible();
	await page.goto('/plan/routine?id=own_gk');
	await page.getByLabel('Name der Routine').fill('Kraft umgebaut');
	await row(page, 'Beinpresse').click();
	const s = sheet(page, 'Beinpresse');
	await expect(s.getByTestId('ex-last')).toContainText('Letztes Mal: 60 kg × 12 am 12.12. · Bestwert 70 kg × 8');
	await s.getByRole('link', { name: 'Dein Verlauf: Beinpresse' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=uebung&u=bp$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/plan\/routine\?id=own_gk&weiter$/);
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Kraft umgebaut');
	await expect(page.locator('.banner')).toHaveCount(0);

	// Noch nie gemacht: ein Satz, kein Link
	await settled(page);
	await row(page, 'Latzug').click();
	const l = sheet(page, 'Latzug, enger neutraler Griff');
	await expect(l.getByTestId('ex-last')).toHaveText('Noch nicht gemacht.');
	await expect(l.getByRole('link', { name: /Dein Verlauf/ })).toHaveCount(0);
});

test('Zurück sofort nach „Dein Verlauf“: Der Editor steht da, nicht die andere Seite', async ({ page }) => {
	// Die Bewegung des Seitenwechsels beginnt spät (langsames Gerät); „Zurück“ kommt davor
	await page.addInitScript(() => {
		const real = document.startViewTransition?.bind(document);
		if (real) document.startViewTransition = (run) => real(async () => { await new Promise((r) => setTimeout(r, 600)); await run(); });
	});
	await mockApi(page, { preset: { ...presetRoutines(), ...presetSessions([{ started: '2026-12-12T09:00:00Z', sets: [{ key: 'bp', kg: 60, reps: 12 }] }]) } });
	await login(page);
	await page.goto('/verlauf');
	await expect(page.locator('main')).toBeVisible();
	await page.goto('/plan/routine?id=own_gk');
	await page.getByLabel('Name der Routine').fill('Kraft umgebaut');
	await row(page, 'Beinpresse').click();
	await sheet(page, 'Beinpresse').getByRole('link', { name: 'Dein Verlauf: Beinpresse' }).click();
	await page.waitForURL(/\/verlauf\?tab=uebung&u=bp$/, { waitUntil: 'commit' });
	await page.evaluate(() => history.back());
	await expect(page).toHaveURL(/\/plan\/routine\?id=own_gk&weiter$/);
	await page.waitForTimeout(1200); // auch nach dem späten Ende des ersten Wechsels
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Kraft umgebaut');
});

test('Katalog: gemeinsame Übungsseite mit Anleitung, Verlauf und Bestwerten', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), ...presetSessions([{ started: '2026-12-12T09:00:00Z', sets: [{ key: 'bp', kg: 60, reps: 12 }] }]) } });
	await login(page);
	await page.goto('/verlauf');
	await page.goto('/plan/uebungen');
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Beinpresse');
	await page.getByRole('button', { name: /^Beinpresse/ }).first().click();
	const s = page.getByRole('dialog', { name: 'Beinpresse' });
	await expect(s.getByRole('tab', { name: 'Anleitung' })).toHaveAttribute('aria-selected', 'true');
	await expect(s).toContainText('Muskelgruppen');
	await s.getByRole('tab', { name: 'Verlauf' }).click();
	await expect(s.locator('.hist li').first()).toContainText('60 kg × 12');
	await expect(s.getByLabel('Notiz zur Übung')).toBeVisible();
	await s.getByRole('tab', { name: 'Bestwerte' }).click();
	await expect(s.getByTestId('best-tiles')).toContainText('60 kg');
	// Pfeiltasten wechseln den Reiter
	await s.getByRole('tab', { name: 'Bestwerte' }).press('ArrowLeft');
	await expect(s.getByRole('tab', { name: 'Verlauf' })).toBeFocused();
});

test('Löschen im Editor: Rückfrage wie im Plan, wenn die Routine im Wochenplan steht', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_mi');
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	const m = sheet(page, 'Ausdauer');
	await m.getByRole('button', { name: 'Löschen' }).click();
	const del = sheet(page, 'Routine löschen?');
	await expect(del.getByText('„Ausdauer“ steht im Wochenplan (Mi); diese Tage werden Ruhetage.')).toBeVisible();
	await expect(del.getByRole('button', { name: 'Abbrechen' })).toBeFocused();
	await del.getByRole('button', { name: 'Routine löschen' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect(page.locator('.toast')).toContainText('Ausdauer gelöscht');
	await expect.poll(() => db.templates.find((t) => t.id === 'own_mi').archived).toBe(true);
	await expect.poll(() => db.user.notify.plan.map((e) => e.day)).toEqual([1, 5]);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.templates.find((t) => t.id === 'own_mi').archived).toBe(false);
	await expect.poll(() => db.user.notify.plan.map((e) => e.day)).toEqual([1, 3, 5]);
});

test('Plan teilen: Bild zuerst, Text als zweite Wahl; Routine aus dem Editor-Menü', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Teilen: Wochenplan' }).click();
	const s = page.getByRole('dialog', { name: 'Teilen' });
	await expect(s.getByRole('radio', { name: 'Als Bild' })).toHaveAttribute('aria-checked', 'true');
	await expect(s.locator('img[data-plan-preview]')).toBeVisible();
	await expect(s.locator('[data-plan-go]')).toBeEnabled();
	await expect(s).toContainText('Ohne Einschränkungen, Trainingsprofil und Körperdaten.');
	await s.getByRole('radio', { name: 'Als Text' }).click();
	const text = s.locator('[data-plan-text]');
	await expect(text).toContainText('Mein Wochenplan');
	await expect(text).toContainText(/Mo \d\d:\d{2} Ganzkörper · Kraft: .*Beinpresse \d × /);
	await expect(text).toContainText('Ruhetage:');
	await expect(text).not.toContainText(/Meiden|klären|Hinweis/);
	await page.keyboard.press('Escape');
	await settled(page);

	await page.goto('/plan/routine?id=own_gk');
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	await sheet(page, 'Ganzkörper · Kraft').getByRole('button', { name: 'Teilen' }).click();
	await expect(sheet(page, 'Ganzkörper · Kraft')).toHaveCount(0); // keine gestapelten Sheets
	const r = page.getByRole('dialog', { name: 'Teilen' });
	await r.getByRole('radio', { name: 'Als Text' }).click();
	await expect(r.locator('[data-plan-text]')).toContainText(/^Ganzkörper · Kraft\nKraft · ca\. \d+ min\n/);
});

// 1. 1. 2027: „Zurück“ schließt ein selbst geöffnetes Sheet; kam es mit der Seite (Link oben), führt es zur Herkunft
test('Verlauf: Zurück-Geste schließt die aus der Liste geöffnete Übung und bleibt auf der Seite', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), ...presetSessions([{ started: '2026-12-12T09:00:00Z', sets: [{ key: 'bp', kg: 60, reps: 12 }] }]) } });
	await login(page);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await page.getByRole('tab', { name: 'Übungen' }).click();
	await page.getByRole('button', { name: /^Beinpresse/ }).click();
	await expect(sheet(page, 'Beinpresse')).toBeVisible();
	await page.goBack();
	await expect(sheet(page, 'Beinpresse')).toHaveCount(0);
	await expect(page).toHaveURL(/\/verlauf\?tab=uebung$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/$/);
});
