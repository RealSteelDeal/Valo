// Sollwerte je Satz (Lukas 18. 12. 2026): der Regler folgt dem nächsten Satz, offene Sätze zeigen ihren Wert vom
// letzten Mal, ein schwererer Satz verschiebt den Rest, Satz 3 direkt fragt mit Liste.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, startRoutine } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const T0 = new Date('2026-12-18T15:55:00Z');
const ago = (d) => { const t = new Date(T0.getTime() - d * 86400e3); t.setHours(17, 0, 0, 0); return t.toISOString(); };
function preset(twice = false) {
	const base = presetRoutines();
	// letztes Mal eine Pyramide 42,5 × 12 · 45 × 10 · 47,5 × 8
	const out = { ...base, ...presetSessions([{ started: ago(2), kind: 'kraft', title: 'Hanteltag', duration_min: 50, shoulder: 1, rpe: 7, cardio: [], sets: [
		{ key: 'lh_bank', kg: 42.5, reps: 12 }, { key: 'lh_bank', kg: 45, reps: 10 }, { key: 'lh_bank', kg: 47.5, reps: 8 }] }]), body_log: undefined };
	out.templates = [...out.templates, { ...out.templates[0], id: 'own_hx', name: 'Hanteltag', key: 'hx.1',
		blocks: [{ id: 'kraft', name: 'Kraft', hint: '', optional: false, type: 'sets', minutes: 20, items: [{ id: 'kraft-lh-0', exercise: 'lh_bank', sets: 3, reps: '8–12', rest: 90 }, ...(twice ? [{ id: 'kraft-lh-1', exercise: 'lh_bank', sets: 3, reps: '8–12', rest: 90 }] : [])] }] }];
	return out;
}
const tile = (page, i) => page.locator(`.set[data-set="kraft-lh-0:${i}"]`);
const kg = (page) => page.locator('[aria-label="Gewicht Bankdrücken (Langhantel)"]');
const reps = (page) => page.locator('[aria-label="Wiederholungen Bankdrücken (Langhantel)"]');

async function start(page, twice = false) {
	await page.clock.install({ time: T0 });
	await mockApi(page, { preset: preset(twice) });
	await login(page);
	await startRoutine(page, 'Hanteltag');
	await page.waitForURL(/einheit/);
	await tile(page, 0).waitFor();
}

test('Regler zeigt Satz 1, springt nach dem Satz auf Satz 2; Rückgängig stellt ihn zurück', async ({ page }) => {
	await start(page);
	await expect(kg(page)).toHaveValue('42,5');
	await expect(reps(page)).toHaveValue('12');
	await expect(tile(page, 0)).toContainText('42,5 × 12');
	await expect(tile(page, 1)).toContainText('45 × 10');
	await expect(tile(page, 2)).toContainText('47,5 × 8');
	await tile(page, 0).click();
	await expect(tile(page, 0)).toHaveAttribute('aria-pressed', 'true');
	await expect(kg(page)).toHaveValue('45');
	await expect(reps(page)).toHaveValue('10');
	await expect(page.locator('.shiftnote')).toHaveCount(0);
	await page.locator('[data-undo-toast]').getByRole('button', { name: /Rückgängig/ }).click();
	await expect(tile(page, 0)).toHaveAttribute('aria-pressed', 'false');
	await expect(kg(page)).toHaveValue('42,5');
	await expect(reps(page)).toHaveValue('12');
});

test('Satz 1 schwerer: der Rest rückt mit, mit Hinweis', async ({ page }) => {
	await start(page);
	await kg(page).fill('45');
	await expect(tile(page, 1)).toContainText('47,5 × 10');
	await tile(page, 0).click();
	await expect(kg(page)).toHaveValue('47,5');
	await expect(reps(page)).toHaveValue('10');
	await expect(tile(page, 2)).toContainText('50 × 8');
	await expect(page.locator('.shiftnote')).toHaveText('Satz 1 war 2,5\u00a0kg schwerer als letztes Mal: die restlichen Sätze auch.');
});

test('Satz 3 direkt: Liste je Satz, wie geplant, alle gleich oder nur Satz 1', async ({ page }) => {
	await start(page);
	await tile(page, 2).click();
	const ask = page.getByRole('dialog', { name: 'Sätze 1 bis 3 erfassen?' });
	await expect(ask).toBeVisible();
	await expect(ask.locator('.skipplan li')).toHaveText(['Satz 1 · 42,5 kg × 12', 'Satz 2 · 45 kg × 10', 'Satz 3 · 47,5 kg × 8']);
	await expect(ask.getByRole('button', { name: 'Alle mit 42,5 kg × 12' })).toBeVisible();
	await expect(ask.getByRole('button', { name: 'Nur Satz 1' })).toBeVisible();
	await ask.getByRole('button', { name: '3 Sätze wie geplant erfassen' }).click();
	await expect(tile(page, 0)).toContainText('42,5 × 12');
	await expect(tile(page, 1)).toContainText('45 × 10');
	await expect(tile(page, 2)).toContainText('47,5 × 8');
	await expect(tile(page, 2)).toHaveAttribute('aria-pressed', 'true');
});

test('Regler folgt nach „Satz ändern“, „Löschen“ und Rückgängig', async ({ page }) => {
	await start(page);
	await tile(page, 0).click();
	await expect(kg(page)).toHaveValue('45');
	await tile(page, 0).click();
	const edit = page.getByRole('dialog');
	await edit.getByRole('textbox', { name: /Gewicht/ }).fill('45');
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(kg(page)).toHaveValue('47,5');
	await expect(reps(page)).toHaveValue('10');
	await expect(tile(page, 2)).toContainText('50 × 8');
	await tile(page, 0).click();
	await edit.getByRole('button', { name: /löschen/i }).click();
	await expect(tile(page, 0)).toHaveAttribute('aria-pressed', 'false');
	await expect(kg(page)).toHaveValue('42,5');
	await expect(reps(page)).toHaveValue('12');
	await page.locator('[data-undo-toast]').getByRole('button', { name: /Rückgängig/ }).click();
	await expect(kg(page)).toHaveValue('47,5');
	await expect(reps(page)).toHaveValue('10');
});

test('Dieselbe Übung zweimal: jede hat ihren Regler, Werte ohne eigenes „Letztes Mal“ rücken nur nach dem Erfassen mit', async ({ page }) => {
	await start(page, true);
	await kg(page).fill('50');
	await page.locator('.stepnav .next').click();
	await expect(page.locator('.set[data-set="kraft-lh-1:0"]')).toBeVisible();
	await expect(kg(page)).toHaveValue('42,5');
	await page.locator('.stepnav .prev').click();
	await expect(tile(page, 0)).toBeVisible();
	await expect(kg(page)).toHaveValue('50');
	await tile(page, 0).click();
	await expect(kg(page)).toHaveValue('52,5');
	await page.locator('.stepnav .next').click();
	await expect(kg(page)).toHaveValue('50');
});
