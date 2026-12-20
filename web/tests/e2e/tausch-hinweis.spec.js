// Getauschte Übungen in die Routine übernehmen (Lukas 20. 12. 2026): Hinweis an der Übung nach 2× gleichem Tausch
// (Skizze B2) – „Heute tauschen“, „Immer tauschen“ (in die Routine, nur mit Netz, Rückgängig) und ✕ (war nur besetzt).
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, presetRoutines, presetSessions, startRoutine } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const live = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tl-live') || 'null'));
const swapTrace = { v: 1, swaps: [{ item: 'kraft-lz-1', from: 'lz', to: 'kz' }] };
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().replace('T', ' ');

async function start(page, traces = [swapTrace, swapTrace]) {
	const sessions = presetSessions(traces.map((t, i) => ({ started: daysAgo(9 - i * 3), template: 'own_gk', title: 'Ganzkörper · Krafttag', plan_trace: t, sets: [{ key: 'kz', kg: 20, reps: 10 }] })));
	const db = await mockApi(page, { preset: { ...presetRoutines({ phase: 'b' }), ...sessions } });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Latzug');
	return db;
}
const hint = (page) => page.locator('[data-swaphint="kraft-lz-1"]');

test('2× gleich getauscht: Hinweis an der Übung, „Heute tauschen“ tauscht nur für heute', async ({ page }) => {
	const db = await start(page);
	await expect(hint(page)).toContainText('Die letzten 2 Male: Unterstützte Klimmzüge statt Latzug');
	// direkt unter dem Namen, vor Planzeile und Reglern (Lukas 20. 12. 2026)
	await expect(page.locator('[data-swaphint="kraft-lz-1"] + p.plan')).toBeVisible();
	await hint(page).getByRole('button', { name: /^Heute tauschen/ }).click();
	await expect(hint(page)).toHaveCount(0);
	await expect.poll(() => live(page)).toMatchObject({ swaps: { 'kraft-lz-1': 'kz' }, swapHint: { 'kraft-lz-1': 'today' } });
	await expect(page.locator('article.it h3', { hasText: 'Unterstützte Klimmzüge' })).toBeVisible();
	// langer Name nach dem Tausch: Titel verkleinert bzw. umbrochen, nie abgeschnitten (fitLine nach dem Textwechsel)
	await expect.poll(() => page.locator('#step-title .tmain').evaluate((n) => n.scrollWidth - n.clientWidth)).toBeLessThanOrEqual(1);
	expect(db.templates.find((t) => t.id === 'own_gk').blocks.find((b) => b.id === 'kraft').items[1].exercise).toBe('lz');
});

test('„Immer tauschen“ übernimmt in die Routine und tauscht heute; Rückgängig nimmt beides zurück; ohne Netz gesperrt', async ({ page, context }) => {
	const db = await start(page);
	const always = hint(page).getByRole('button', { name: /^Immer tauschen: Unterstützte Klimmzüge/ });
	await context.setOffline(true);
	await expect(always).toBeDisabled();
	await expect(hint(page)).toContainText('Routinen ändern geht nur mit Netz.');
	await context.setOffline(false);
	await always.click();
	await expect(page.locator('[data-undo-toast]')).toContainText('In „Ganzkörper · Kraft“ übernommen');
	const lzItem = () => db.templates.find((t) => t.id === 'own_gk').blocks.find((b) => b.id === 'kraft').items.find((x) => x.id === 'kraft-lz-1');
	await expect.poll(() => lzItem().exercise).toBe('kz');
	await expect.poll(async () => (await live(page)).swaps).toMatchObject({ 'kraft-lz-1': 'kz' });
	await expect(hint(page)).toHaveCount(0);
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => lzItem().exercise).toBe('lz');
	await expect(hint(page)).toBeVisible();
	expect((await live(page)).swaps?.['kraft-lz-1']).toBeUndefined();
});

test('✕ schließt den Hinweis für diese Einheit, auch nach dem Neuladen', async ({ page }) => {
	await start(page);
	await hint(page).getByRole('button', { name: /^Hinweis schließen/ }).click();
	await expect(hint(page)).toHaveCount(0);
	expect((await live(page)).swapHint).toMatchObject({ 'kraft-lz-1': 'off' });
	await page.reload();
	await goToStep(page, 'Latzug');
	await expect(page.locator('article.it h3', { hasText: 'Latzug' })).toBeVisible();
	await expect(hint(page)).toHaveCount(0);
});

test('nur einmal getauscht: kein Hinweis', async ({ page }) => {
	await start(page, [{ v: 1 }, swapTrace]);
	await expect(page.locator('article.it h3', { hasText: 'Latzug' })).toBeVisible();
	await expect(hint(page)).toHaveCount(0);
});
