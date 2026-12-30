import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, showTab, moreAction, presetRoutines } from '../helpers/mock-api.js';

// Ruhige Einheit (18. 12. 2026, Protokoll docs/protokoll/2026-12-18-ruhige-einheit.md): Wege hinter ✕ und ›,
// Reserve-Frage im Pausen-Panel, Supersatz-Reiter mit Markierung, „Ohne Timer erledigt“ an der Karte.
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const tab = (page, name) => page.locator('section.step .grptabs button', { hasText: name });

async function start(page, preset) {
	await mockApi(page, preset ? { preset } : undefined);
	await login(page);
	await startRoutine(page);
}

test('✕: Sheet mit allen Wegen hinaus; „Zum Start“ lässt die Einheit laufen', async ({ page }) => {
	await start(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Einheit beenden?' });
	await expect(sheet.locator('.state')).toHaveText(/^\d+:\d\d · /);
	await expect(sheet.getByRole('button', { name: 'Einheit beenden', exact: true })).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Einheit verwerfen' })).toBeVisible();
	// Bedienfragen 1 B (Lukas 29. 12. 2026): Weitermachen nur über ×; „Verwerfen“ als Textknopf unter „Zum Start“
	await expect(sheet.getByRole('button', { name: 'Weitermachen' })).toHaveCount(0);
	await expect(sheet.getByRole('button', { name: 'Schließen' })).toBeVisible();
	const home = sheet.getByRole('link', { name: 'Zum Start Einheit läuft weiter' });
	const drop = sheet.getByRole('button', { name: 'Einheit verwerfen' });
	await expect(home.locator('small')).toHaveText('Einheit läuft weiter');
	await expect(drop).toHaveClass(/tl-textbtn/);
	await expect.poll(async () => (await drop.boundingBox()).height).toBeGreaterThanOrEqual(44); // erst nach dem Einblenden volle Größe
	const [hb, db] = [await home.boundingBox(), await drop.boundingBox()];
	expect(db.y).toBeGreaterThan(hb.y + hb.height + 12);
	// Rückfrage zum Verwerfen: „Weitermachen“ führt zurück in die Einheit, nicht ins Sheet davor
	await drop.click();
	await page.getByRole('dialog', { name: 'Einheit verwerfen?' }).getByRole('button', { name: 'Weitermachen' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
	await expect(sheet.getByRole('button', { name: 'Fehler oder Idee melden' })).toBeVisible();
	await sheet.getByRole('link', { name: 'Zum Start Einheit läuft weiter' }).click();
	await expect(page).toHaveURL(/\/$/);
	expect(await page.evaluate(() => !!JSON.parse(localStorage.getItem('tl-live') || 'null')?.sid)).toBe(true);
});

test('›: blättert nur; am letzten Schritt öffnet es die Übersicht mit „Einheit beenden“ als Hauptaktion', async ({ page }) => {
	await start(page);
	await goToStep(page, 'Ausdauer'); // letzter Schritt
	await page.getByRole('button', { name: 'Übersicht: letzter Schritt, Einheit beenden' }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	await expect(ov).toBeVisible();
	await expect(ov.getByRole('button', { name: 'Einheit beenden' })).toHaveClass(/primary/);
	await expect(page).toHaveURL(/\/einheit$/);
	await expect(page.getByRole('heading', { name: 'Einheit abschließen' })).toHaveCount(0);
});

test('Reserve-Frage: im Pausen-Panel, solange die Pause läuft; danach zeigt die Karte die nächste Übung', async ({ page }) => {
	await page.clock.install();
	await start(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await item(page, 'Beinpresse').getByRole('radio', { name: '2 in Reserve' }).click();
	await showTab(page, 'Latzug');
	await page.fill('input[aria-label^="Gewicht Latzug"]', '40');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click(); // Ende des Supersatzes: Pause
	const rest = page.locator('.rest.show');
	await expect(rest).toBeVisible();
	await expect(rest.locator('.rrir')).toContainText('Satz 1: Wie viele hättest du noch geschafft?');
	await expect(page.locator('section.step .hl[data-line="rir"] .rirwait')).toHaveCount(1);
	await page.clock.runFor(180000);
	await expect(rest).toHaveAttribute('data-mode', 'over');
	// vorbei: der nächste Satz hat Vorrang, das Panel bleibt klein und die Karte zeigt die nächste Übung
	await expect(rest.locator('.rrir')).toHaveCount(0);
	await expect(page.locator('section.step h2')).toHaveText('Beinpresse');
});

test('Supersatz: weggelassene Übung bleibt über ihren Reiter erreichbar („Doch machen“)', async ({ page }) => {
	await start(page);
	await goToStep(page, 'Beinpresse');
	await moreAction(page, 'Latzug', /heute weglassen/i);
	await expect(tab(page, 'Latzug')).toHaveClass(/gone/);
	await tab(page, 'Latzug').click();
	await expect(tab(page, 'Latzug')).toHaveAttribute('aria-pressed', 'true');
	await item(page, 'Latzug').getByRole('button', { name: 'Doch machen' }).click();
	await expect(tab(page, 'Latzug')).not.toHaveClass(/gone/);
});

test('Supersatz: Meiden steht auch am Reiter der verdeckten Übung', async ({ page }) => {
	const preset = presetRoutines();
	preset.user.coach = { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['overhead'], ask: [] }] };
	await start(page, preset);
	await goToStep(page, 'Beinpresse');
	await expect(tab(page, 'Beinpresse')).toHaveAttribute('aria-pressed', 'true');
	await expect(tab(page, 'Latzug').locator('.tabflag svg')).toBeVisible();
	await expect(tab(page, 'Latzug')).toHaveAccessibleName(/, Meiden$/);
	await expect(tab(page, 'Beinpresse').locator('.tabflag')).toHaveCount(0);
});

test('Ausdauer ohne Timer erledigt: im Menü ⋯, danach als Zeile an der Karte', async ({ page }) => {
	await start(page);
	const more = page.locator('section.step .thead .more');
	await more.click();
	await page.getByRole('dialog').last().getByRole('button', { name: /^Ohne Timer erledigt/ }).click();
	await expect(page.locator('section.step .donenote')).toHaveText('Ohne Timer erledigt');
	await more.click();
	await page.getByRole('dialog').last().getByRole('button', { name: /^Doch nicht erledigt/ }).click();
	await expect(page.locator('section.step .donenote')).toHaveCount(0);
});

for (const width of [390, 360]) {
	test(`Ausdauer ohne Gerät bei ${width} × 844: Kacheln mit Bild, Start-Knopf ganz über der Schrittleiste`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await start(page);
		await expect(page.getByText('Welches Gerät?')).toBeVisible();
		await expect(page.locator('section.step .acts [role=radio]').first()).toBeVisible();
		const go = page.locator('section.step button.go');
		const nav = page.locator('.stepnav');
		const [g, n] = await Promise.all([go.boundingBox(), nav.boundingBox()]);
		expect(g.y + g.height).toBeLessThanOrEqual(n.y);
		await expect(page.getByTestId('start-photo')).toHaveCount(0); // Fotostreifen entfällt, wenn er den Start-Knopf verdrängt
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
	});
}
