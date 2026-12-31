import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining, openPart, presetSessions, chooseAct, skipBlock, moreValues, openSummaryMore } from '../helpers/mock-api.js';

// Cardio-Rückmeldung (9. 12. 2026): „Wieder geschafft“ bzw. „Besser als zuletzt“ in der Zusammenfassung, Anstoß
// „Nächstes Mal“ und beim nächsten Mal „Ziel heute“ auf der Timer-Karte.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().replace('T', ' ');
const main = (over = {}) => ({ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 45, level: 8, spm: 150, ...over });
const past = (over) => presetSessions([{ started: daysAgo(7), kind: 'ausdauer', cardio: [main(over)] }]);
const h2 = (page) => page.getByRole('heading', { level: 2 });

async function toMain(page) {
	// erst der Auswertungsstand (Zeile „Zuletzt“ auf Start), dann starten: die Einheit liest ihn beim Öffnen
	await page.locator('ul.recent').waitFor();
	await startRoutine(page, 'Ausdauer');
	// Ruhige Einheit (18. 12. 2026): mit vorbelegtem Gerät heißt der Schritt wie das Gerät, der Block steht darunter
	await expect(page.locator('section.step .crumb')).toContainText(/\d+\smin/);
	await skipBlock(page);
	await page.getByRole('button', { name: 'Nächster Schritt' }).click();
	await skipBlock(page);
	await page.getByRole('button', { name: 'Nächster Schritt' }).click();
	await expect(h2(page)).toHaveCount(1);
	await expect(page.locator('section.step')).toContainText('Ausdauer');
	await chooseAct(page, 'Ausdauer', 'Crosstrainer');
}
async function finish(page, { minutes, level, spm }) {
	await endTraining(page);
	const part = await openPart(page, 'Ausdauer');
	await page.getByLabel('Ausdauer-Minuten').fill(String(minutes));
	await part.getByRole('textbox', { name: /^Stufe / }).fill(String(level));
	if (await part.getByRole('button', { name: /^Weitere Werte/ }).count()) await moreValues(part);
	await part.getByRole('textbox', { name: /^Schritte\/min / }).fill(String(spm));
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
}

for (const width of [390, 360]) {
	test(`gleich geschafft: Ziel auf der Timer-Karte, Lob und Anstoß in der Zusammenfassung (${width} px)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: past() });
		await login(page);
		await toMain(page);
		await expect(page.locator('.goalline')).toHaveText(/Ziel heute: 50\smin statt 45/);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
		await finish(page, { minutes: 45, level: 8, spm: 150 });
		await openSummaryMore(page); // seit „Ein Blick“ (19. 12. 2026) unter „Alles zur Einheit“
		const card = page.getByTestId('cardio-feedback');
		await expect(card.getByRole('heading', { name: 'Ausdauer' })).toBeVisible();
		await expect(card.locator('li')).toHaveAttribute('data-state', 'held');
		await expect(card).toContainText(/Crosstrainer/);
		await expect(card).toContainText(/Wieder geschafft: 45\smin\s·\sStufe\s8\s·\s150\sSchritte\/min wie zuletzt\./);
		await expect(card.locator('.next')).toHaveText(/Nächstes Mal: 50\smin statt 45/);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	});
}

test('ohne geladenen Auswertungsstand: die Einheit holt ihn nach, Zuletzt und Ziel erscheinen', async ({ page }) => {
	await mockApi(page, { preset: past() });
	await login(page);
	await page.locator('ul.recent').waitFor();
	// wie ein frisches Gerät bzw. ein Start, bevor die Startseite ihren Stand gespeichert hat
	await page.evaluate(() => localStorage.removeItem('tl-stats'));
	await toMain(page);
	await expect(page.locator('.goalline')).toHaveText(/Ziel heute: 50\smin statt 45/);
	expect(await page.evaluate(() => !!localStorage.getItem('tl-stats'))).toBe(true);
});

test('besser als zuletzt: nennt den Zuwachs, Anstoß zur nächsten Stufe', async ({ page }) => {
	await mockApi(page, { preset: past() });
	await login(page);
	await toMain(page);
	await finish(page, { minutes: 50, level: 8, spm: 150 });
	const card = page.getByTestId('cardio-feedback');
	await expect(card.locator('li')).toHaveAttribute('data-state', 'better');
	await expect(card).toContainText(/Besser als zuletzt: 5\smin länger/);
	await expect(card.locator('.next')).toHaveText(/Nächstes Mal: Stufe\s9 probieren/);
});

test('weniger als zuletzt: neutrale Gegenüberstellung ohne Lob, Anstoß zurück', async ({ page }) => {
	await mockApi(page, { preset: past() });
	await login(page);
	await toMain(page);
	await finish(page, { minutes: 30, level: 7, spm: 140 });
	const card = page.getByTestId('cardio-feedback');
	await expect(card.locator('li')).toHaveAttribute('data-state', 'less');
	await expect(card.locator('li')).not.toHaveClass(/praise/);
	await expect(card).toContainText(/Heute 30\smin/);
	await expect(card.locator('.next')).toHaveText(/Nächstes Mal: wieder 45\smin/);
});

test('ohne Vergleich (erstes Mal am Gerät): keine Karte, kein Ziel', async ({ page }) => {
	await mockApi(page, { preset: past({ device: 'rad', level: 0, spm: 0, watts: 120 }) });
	await login(page);
	await toMain(page);
	await expect(page.locator('.goalline')).toHaveCount(0);
	await finish(page, { minutes: 45, level: 8, spm: 150 });
	await expect(page.getByTestId('cardio-feedback')).toHaveCount(0);
});

test('„Erfolge zeigen“ aus: weder Ziel noch Karte', async ({ page }) => {
	const db = await mockApi(page, { preset: past() });
	db.user.progress = { v: 1, pauses: [], show: false };
	await login(page);
	await toMain(page);
	await expect(page.locator('.lastbox')).toBeVisible();
	await expect(page.locator('.goalline')).toHaveCount(0);
	await finish(page, { minutes: 45, level: 8, spm: 150 });
	await expect(page.getByTestId('cardio-feedback')).toHaveCount(0);
});
