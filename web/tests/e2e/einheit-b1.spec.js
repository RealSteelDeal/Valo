// Paket B1 „Einheit“ (Bedienung 15. 12. 2026): Pausenende bleibt stehen (M-02), Rückgängig 30 s (M-01), Fehltipp auf
// späteren Satz (L-E08), „+ Satz“ (L-E10), auffällige Sätze (M-12), Beenden-Sheet (M-04), vergessene Einheit (L-G01),
// „Kein Netz“ in der Kopfzeile (L-E02).
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, presetRoutines, startRoutine } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const kraft3 = () => presetRoutines({ phase: 'b' });
const card = (page) => page.locator('article.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) });
const set = (page, i) => card(page).locator(`.set[data-set$=":${i}"]`);
// Beinpresse steht im Supersatz mit Latzug: die Pause läuft erst nach dem Satz am Latzug
const lat = (page, i) => page.locator('article.it').filter({ has: page.locator('h3', { hasText: 'Latzug' }) }).locator(`.set[data-set$=":${i}"]`);

async function start(page) {
	await page.clock.install();
	const db = await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '40');
	return db;
}

test('M-02: Pausenende bleibt als „Los: …“ mit „seit“ stehen, bis zur nächsten Handlung; Rückgängig steht 30 s (M-01)', async ({ page }) => {
	await start(page);
	await set(page, 0).click();
	await lat(page, 0).click();
	const toast = page.locator('[data-undo-toast]');
	await expect(toast).toContainText('Satz 1');
	const rest = page.locator('.rest.show');
	await expect(rest).toHaveAttribute('data-mode', /run|pre/);
	// nach 20 s steht der Hinweis noch (früher 5 s)
	await page.clock.runFor(20000);
	await expect(toast).toBeVisible();
	await page.clock.runFor(11000);
	await expect(toast).toHaveCount(0);
	// Pause vorbei: kein Selbstsprung, Zustand bleibt mit „seit“ hochzählend; das Panel trägt das Signal
	await page.clock.runFor(180000);
	await expect(rest).toHaveAttribute('data-mode', 'over');
	await expect(rest.locator('.rlos')).toHaveText(/^Los: Beinpresse · Satz 2$/);
	await expect(rest.locator('.rsince')).toHaveText(/^seit \d+:\d\d$/);
	await expect(page.locator('main.signal')).toHaveCount(1);
	// Seit 19. 12. 2026 trägt nur das Panel das Signal, der Hintergrund bleibt (voll orange war Lukas zu aggressiv)
	const bg = (sel) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundColor);
	expect(await bg('body')).not.toBe(await bg('.rest'));
	await expect(page.locator('section.step h2')).toHaveText('Beinpresse');
	// Der nächste Satzknopf liegt frei: der Tipp erfasst Satz 2 und beendet „vorbei“
	await set(page, 1).scrollIntoViewIfNeeded();
	const b = await set(page, 1).boundingBox();
	const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.set')?.dataset.set ?? '', [b.x + b.width / 2, b.y + b.height / 2]);
	expect(hit).toMatch(/:1$/);
	await set(page, 1).click();
	await expect(set(page, 1)).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('main.signal')).toHaveCount(0);
	// Der Satz-Hinweis schließt bei der nächsten Handlung
	await expect(toast).toContainText('Satz 2');
	await page.locator('section.step h2').click();
	await expect(toast).toHaveCount(0);
});

test('L-E08: Tipp auf Satz 3 fragt „Sätze 1 bis 3 … erfassen?“; L-E10: die Kachel „+“ legt einen Satz an, × entfernt ihn', async ({ page }) => {
	await start(page);
	await set(page, 2).click();
	const ask = page.getByRole('dialog', { name: /^Sätze\s1 bis\s3 erfassen\?$/ });
	await expect(ask.locator('.skipval')).toHaveText(/^je 60\skg\s×\s\d+$/);
	await expect(ask).toBeVisible();
	await expect(ask.locator('button.primary')).toHaveText(/3 Sätze erfassen/i);
	await ask.getByRole('button', { name: 'Nur Satz 1' }).click();
	await expect(set(page, 0)).toHaveAttribute('aria-pressed', 'true');
	await expect(set(page, 2)).toHaveAttribute('aria-pressed', 'false');
	await set(page, 2).click();
	await page.getByRole('dialog', { name: /^Sätze\s2 und\s3/ }).locator('button.primary').click();
	await expect(set(page, 2)).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('[data-undo-toast]')).toContainText('Sätze 2–3 erfasst');

	await expect(card(page).locator('.set[data-set]')).toHaveCount(3);
	await card(page).getByRole('button', { name: /^Satz: weiteren Satz/ }).click();
	await expect(card(page).locator('.set[data-set]')).toHaveCount(4);
	await expect(set(page, 3)).toHaveAttribute('aria-pressed', 'false');
	await expect(set(page, 3)).toHaveClass(/later|next/);
	await card(page).getByRole('button', { name: 'Satz 4 entfernen' }).click();
	await expect(card(page).locator('.set[data-set]')).toHaveCount(3);
});

test('M-12: Gewichtssprung wird erfasst, aber „prüfen“ statt Bestwert; „Stimmt“ im Satz-Sheet nimmt die Markierung', async ({ page }) => {
	await start(page);
	await set(page, 0).click();
	await page.fill('[aria-label="Gewicht Beinpresse"]', '120');
	await set(page, 1).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('120 kg, doppelt so viel wie letztes Mal (60\u00a0kg). Stimmt das?');
	await expect(set(page, 1)).toContainText('prüfen');
	await expect(set(page, 1)).not.toHaveClass(/best/);
	await set(page, 1).click();
	const sheet = page.getByRole('dialog', { name: 'Satz 2 ändern' });
	await expect(sheet.locator('.checkq')).toContainText('Stimmt das?');
	await sheet.getByRole('button', { name: 'Stimmt' }).click();
	await expect(set(page, 1)).not.toContainText('prüfen');
});

test('M-04: „Beenden“ im Kopf; vergessene Einheit (L-G01) endet bei der letzten Eingabe; „Kein Netz“ (L-E02)', async ({ page, context }) => {
	await start(page);
	await set(page, 0).click();
	await page.clock.runFor(5000);
	// ohne Netz steht „Kein Netz“ in Zeile 2 der Kopfzeile, Tipp öffnet die Blase
	await context.setOffline(true);
	const off = page.locator('header.bar').getByRole('button', { name: 'Kein Netz' });
	await expect(off).toBeVisible();
	await off.click();
	await expect(page.locator('#netbub')).toContainText('Sätze sind sicher gespeichert.');
	await context.setOffline(false);
	await expect(off).toHaveCount(0);
	// 4 h später geöffnet: Frage „Einheit von heute noch offen“ mit Beenden zur letzten Eingabe
	await page.clock.fastForward('04:00:00');
	await page.reload();
	const forgot = page.getByRole('dialog', { name: /^Einheit von (heute|gestern) noch offen$/ });
	await expect(forgot).toBeVisible();
	await forgot.getByRole('button', { name: 'Einheit beenden' }).click();
	await expect(page.getByRole('heading', { name: 'Einheit abschließen' })).toBeVisible();
	await expect(page.locator('.endline')).toContainText(/^Ende \d\d:\d\d/);
	// Dauer: Beginn bis letzter Satz, nicht 4 h
	await expect(page.locator('.kpis')).not.toContainText(/\b2\d\d\smin\b/);
});
