// Inventar Bereich „start-plan“ (Prüfdurchgang 14. 12. 2026): Sheets und Zustände von Start und Plan, die screens.spec.js nicht zeigt.
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetNewAccount, presetSessions } from '../helpers/mock-api.js';

const OUT = process.env.INVENTAR_OUT || 'build-stats/inventar-start-plan';

async function snap(page, name, full = false) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForTimeout(500);
	await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
	await page.screenshot({ path: `${dir}/${name}--erster-blick.png` });
	if (full) await page.screenshot({ path: `${dir}/${name}--light.png`, fullPage: true });
	const text = await page.evaluate(() => document.body.innerText);
	const aria = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n'));
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
}
const esc = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(450); };
const at = (iso) => new Date(iso);

test.describe.configure({ mode: 'parallel' });

test('abgemeldet: Fehler und Passwort vergessen', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await snap(page, 'login-leer-absenden');
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	await snap(page, 'login-forgot', true);
	await esc(page);
	await page.goto('/?konto=geloescht');
	await snap(page, 'login-konto-geloescht');
});

test('Start: Sheets', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.getByRole('button', { name: 'Wenig Zeit?', exact: true }).first().click().catch(() => {});
	await snap(page, 'start-wenig-zeit');
	await esc(page);
	await page.getByRole('button', { name: 'Schnellzugriff anpassen' }).click();
	await snap(page, 'start-schnellzugriff');
	await esc(page);
	await page.fill('#quick-kg', '7');
	await page.getByRole('button', { name: 'Eintragen' }).first().click();
	await snap(page, 'start-gewicht-fehler');
});

test('Start: Ruhetag (Dienstag) mit ausgefallenem Montag', async ({ page }) => {
	await page.clock.install({ time: at('2026-12-15T09:30:00') });
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await snap(page, 'start-ruhetag', true);
	const c = page.getByTestId('catch-up');
	if (await c.count()) { await c.click(); await snap(page, 'start-umplanen', true); await esc(page); }
});

test('Start: heute erledigt (Abend)', async ({ page }) => {
	await page.clock.install({ time: at('2026-12-14T19:30:00') });
	const base = presetRoutines();
	await mockApi(page, { preset: { ...base, ...presetSessions([{ started: '2026-12-14T16:05:00.000Z', kind: 'kraft', title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min: 62, shoulder: 1, sets: [{ key: 'bp', kg: 60, reps: 12 }], cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 28 }] }]) } });
	await login(page);
	await snap(page, 'start-erledigt', true);
});

test('Start: neues Konto ohne Plan (Plan einrichten)', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ onboarding: { state: 'later' } }) });
	await loginOnly(page);
	await page.waitForTimeout(2500);
	await snap(page, 'start-setup', true);
	await page.goto('/plan');
	await snap(page, 'plan-setup', true);
});

test('Plan: Sheets und Modi', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Ändern: Montag' }).click();
	await snap(page, 'plan-tag-sheet');
	await esc(page);
	await page.getByRole('radio', { name: /^Di Ruhe/ }).click();
	await snap(page, 'plan-ruhetag-gewaehlt');
	await page.locator('#plan-check summary, [data-plancheck] summary').first().click().catch(() => {});
	await snap(page, 'plan-check-offen', true);
	await page.getByRole('button', { name: 'Neue Routine' }).click();
	await snap(page, 'plan-neue-routine');
	await esc(page);
	await page.getByRole('button', { name: 'Mehr zu Ganzkörper · Krafttag' }).click();
	await snap(page, 'plan-routine-menu');
	await esc(page);
	const sort = page.getByRole('button', { name: 'Sortieren' });
	if (await sort.count()) { await sort.click(); await snap(page, 'plan-sortieren'); }
});

test('Routine-Editor: Sheets', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await page.getByRole('button', { name: 'Block Kraft bearbeiten' }).click();
	await snap(page, 'routine-block-sheet');
	await esc(page);
	await page.getByText('Beinpresse').first().click();
	await snap(page, 'routine-item-sheet');
	await esc(page);
	await page.getByText(/Gerät nach Wahl · 28/).click();
	await snap(page, 'routine-cardio-sheet');
	await esc(page);
	await page.getByRole('button', { name: 'Übungen hinzufügen' }).first().click();
	await snap(page, 'routine-picker');
	await esc(page);
	await page.getByRole('button', { name: /Block$/ }).last().click();
	await snap(page, 'routine-block-hinzu');
	await esc(page);
	await page.getByRole('button', { name: 'Sätze je Gruppe' }).click();
	await snap(page, 'routine-saetze');
	await esc(page);
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	await snap(page, 'routine-menu');
	await esc(page);
	await page.fill('input[aria-label="Name der Routine"]', 'Ganzkörper · Krafttag neu');
	await snap(page, 'routine-geaendert');
});

test('Übungen und Aktualisieren', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	await snap(page, 'uebungen-neu', true);
	await esc(page);
	await page.getByRole('button', { name: 'Beinpresse: Anleitung' }).click();
	await snap(page, 'uebungen-hilfe', true);
	await esc(page);
	await page.fill('input[type=search]', 'xyz');
	await snap(page, 'uebungen-keine');
	await page.goto('/plan/aktualisieren');
	const box = page.getByRole('checkbox').first();
	if (await box.count()) { await box.click(); await snap(page, 'aktualisieren-gewaehlt'); }
});
