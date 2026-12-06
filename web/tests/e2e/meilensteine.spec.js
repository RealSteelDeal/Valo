import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions, startRoutine, endTraining } from '../helpers/mock-api.js';
import { mondayIn, addDays, dateIn } from '../helpers/clock.js';

// Meilensteine (Erfolge EF-2 = Paket 3 P3-5, docs/konzepte/erfolge.md C1, auswertung-p3.md 3.7; Bewegung C3 d aus
// animationen.md): Feier einmal in der Zusammenfassung, ein zweites Gerät feiert nicht noch einmal, erster Start still,
// gedämpft bei Schulterwert ab 4 (dann „Neu“ im Raster), reduzierte Bewegung nur Deckkraft und kurzer Schein.

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const at = (ymd, h = 15) => `${ymd} ${String(h).padStart(2, '0')}:00:00.000Z`;
// n Einheiten an aufeinanderfolgenden Tagen vor gut zwei Monaten: keine Serie über 4 Wochen, keine Zone 2
const old = (n) => presetSessions(Array.from({ length: n }, (_, i) => ({ started: at(addDays(mondayIn(), -63 + i)), title: 'Kraft' })));

// Web Animations und Haptik mitschreiben (die Animationen sind nach < 1 s vorbei)
async function record(page) {
	await page.addInitScript(() => {
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		const orig = Element.prototype.animate;
		Element.prototype.animate = function (frames, opts) {
			window.__anims = [...(window.__anims || []), JSON.stringify(frames)];
			return orig.call(this, frames, opts);
		};
	});
}
const successes = (page) => page.evaluate(() => (window.__tlHaptics || []).filter((k) => k === 'success').length);

async function finish(page, { shoulder } = {}) {
	await startRoutine(page);
	await endTraining(page);
	if (shoulder != null) await page.getByLabel('Schulter (0 = keine, 10 = stark)').fill(String(shoulder));
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
}

test('Feier einmal: Medaille mit Federn, Strahlen und Schein, einmal Haptik, am Konto gemerkt; danach nur im Raster', async ({ page }) => {
	await record(page);
	const db = await mockApi(page, { preset: old(9) });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	await login(page);
	const before = await successes(page);
	await finish(page);
	const feier = page.getByTestId('milestone-feier');
	await expect(feier).toContainText('Neuer Meilenstein: 10 Einheiten');
	await expect(feier.getByRole('heading', { level: 2 })).toHaveText('Neuer Meilenstein: 10 Einheiten');
	await expect.poll(() => successes(page)).toBe(before + 1);
	await expect.poll(() => db.user.progress?.celebrated?.['einheiten-10']).toBe(dateIn());
	// C3 d: Medaille mit Überschwingen, Strahlenkranz, Schein in --record (900 ms)
	const anims = await page.evaluate(() => window.__anims || []);
	expect(anims.some((a) => a.includes('scale(0.6)'))).toBe(true);
	expect(anims.some((a) => a.includes('rotate(-8deg)'))).toBe(true);
	await expect(feier.locator('.medal')).toHaveAttribute('style', /--glow-ms: 900ms/);
	// keine Tipp-Karte neben der Feier (eine Erfolgszeile, Einfach 3.2)
	await expect(page.locator('.tipcard')).toHaveCount(0);
	// „Warum?“ als Blase mit Quellen
	await feier.getByRole('button', { name: 'Warum: Meilensteine' }).click();
	await expect(page.locator('#feier-why')).toContainText('Sichtbarer Fortschritt und Rückmeldung helfen beim Dranbleiben');
	await expect(page.locator('#feier-why')).toContainText('dass es für dich genauso gilt, ist eine Annahme');
	await expect(page.locator('#feier-why a')).toHaveCount(2);
	await expect.poll(() => successes(page)).toBe(before + 1);

	// Auswertung: Zeile ohne „Neu“, Raster mit Medaille und Datum, das nächste Ziel mit Rest
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.goto('/auswertung');
	const row = page.getByTestId('miles-row');
	await expect(row).toContainText('Meilensteine · 1 erreicht');
	await expect(row).not.toContainText('Neu');
	await expect(row).toContainText('Als Nächstes:');
	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Meilensteine' });
	await expect(sheet).toContainText('1 von 25 erreicht');
	const tile = sheet.locator('[data-id="einheiten-10"]');
	await expect(tile).toHaveAttribute('data-reached', 'true');
	await expect(tile).not.toContainText('Neu');
	await expect(sheet.locator('[data-id="einheiten-25"]')).toContainText('noch 15');
	await expect(sheet.locator('[data-id="einheiten-50"]')).toHaveCount(0); // nur das nächste offene
	await expect(sheet.getByText(/Punkte|Rang|Platz/)).toHaveCount(0);
	expect(await successes(page)).toBe(0); // neue Seite: das Ansehen vibriert nicht
});

test('zweites Gerät feiert denselben Meilenstein nicht noch einmal (Stand am Konto vor der Feier)', async ({ page, browser, baseURL }) => {
	const db = await mockApi(page, { preset: old(9) });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	// Gerät B: angemeldet mit dem alten Stand (9 Einheiten), Einheit läuft schon
	const ctx = await browser.newContext({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', baseURL });
	const page2 = await ctx.newPage();
	await record(page2);
	await mockApi(page2, { db });
	await login(page2);
	await startRoutine(page2);
	await page2.getByRole('button', { name: /Steuerung öffnen/ }).waitFor();

	// Gerät A erreicht den Meilenstein und feiert
	await login(page);
	await finish(page);
	await expect(page.getByTestId('milestone-feier')).toContainText('10 Einheiten');
	await expect.poll(() => db.user.progress?.celebrated?.['einheiten-10']).toBeTruthy();

	// Gerät B speichert mit veraltetem Stand: rechnet den Meilenstein als neu, holt aber vorher den Stand am Konto
	await endTraining(page2);
	const b0 = await successes(page2);
	await page2.getByRole('button', { name: 'Einheit speichern' }).click();
	await page2.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page2.waitForTimeout(1800);
	await expect(page2.getByTestId('milestone-feier')).toHaveCount(0);
	expect(await successes(page2)).toBe(b0);
	await ctx.close();
});

test('erster Start still: ohne `celebrated` kein „Neu“ für Bestand, gezeigte Serien-Tipps übernommen', async ({ page }) => {
	const db = await mockApi(page, { preset: old(10) });
	db.user.tips = { v: 1, seen: { 'streak:4': { state: 'shown', first: '2026-10-05T16:00:00.000Z' } } };
	await login(page);
	await page.goto('/auswertung');
	const row = page.getByTestId('miles-row');
	await expect(row).toContainText('Meilensteine · 1 erreicht');
	await expect(row).not.toContainText('Neu');
	await expect.poll(() => db.user.progress?.celebrated).toEqual({ 'einheiten-10': addDays(mondayIn(), -54), 'serie-4': '2026-10-05' });
	expect(db.user.tips.seen['streak:4']).toBeTruthy(); // bleibt für alte Clients
	await row.click();
	await expect(page.getByRole('dialog', { name: 'Meilensteine' }).getByText('Neu', { exact: true })).toHaveCount(0);
});

test('gedämpft bei Schulterwert ab 4: keine Feier, keine Haptik; später „Neu“ im Raster, beim Ansehen gemerkt', async ({ page }) => {
	await record(page);
	const db = await mockApi(page, { preset: old(9) });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	await login(page);
	const before = await successes(page);
	await finish(page, { shoulder: 5 });
	await page.waitForTimeout(500);
	await expect(page.getByTestId('milestone-feier')).toHaveCount(0);
	expect(await successes(page)).toBe(before);
	expect(db.user.progress.celebrated['einheiten-10']).toBeUndefined();

	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.goto('/auswertung');
	const row = page.getByTestId('miles-row');
	await expect(row).toContainText('Neu: 10 Einheiten');
	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Meilensteine' });
	await expect(sheet.locator('[data-id="einheiten-10"]')).toContainText('Neu');
	await expect.poll(() => db.user.progress?.celebrated?.['einheiten-10']).toBe(dateIn());
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await expect(row).not.toContainText('Neu');
	expect(await successes(page)).toBe(before);
});

test('reduzierte Bewegung: Medaille nur eingeblendet, kurzer Schein, keine Bewegung', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await record(page);
	const db = await mockApi(page, { preset: old(9) });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	await login(page);
	await page.evaluate(() => (window.__anims = []));
	await finish(page);
	const feier = page.getByTestId('milestone-feier');
	await expect(feier).toContainText('Neuer Meilenstein: 10 Einheiten');
	await expect(feier.locator('.medal')).toHaveAttribute('style', /--glow-ms: 400ms/);
	const anims = await page.evaluate(() => window.__anims || []);
	expect(anims.some((a) => a.includes('opacity'))).toBe(true);
	expect(anims.filter((a) => a.includes('transform'))).toEqual([]);
	await expect(feier.locator('.medal')).toHaveCSS('opacity', '1');
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Zeile und Sheet bei ${width} px (${scheme}): ohne Überlauf, Ziele ≥ 44 px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			const db = await mockApi(page, { preset: old(10) });
			db.user.progress = { v: 1, pauses: [], celebrated: {} };
			await login(page);
			await page.goto('/auswertung');
			const row = page.getByTestId('miles-row');
			await expect(row).toContainText('Neu: 10 Einheiten');
			expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
			await row.click();
			const sheet = page.getByRole('dialog', { name: 'Meilensteine' });
			await expect(sheet.locator('.tile')).toHaveCount(6); // je Reihe das nächste bzw. das erreichte plus das nächste
			const over = await sheet.evaluate((el) => [...el.querySelectorAll('.tile, .mt, .ms')].filter((x) => x.scrollWidth > x.clientWidth + 1).length);
			expect(over).toBe(0);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
			const info = sheet.getByRole('button', { name: 'Warum: Meilensteine' });
			const box = await info.boundingBox();
			expect(box.width).toBeGreaterThanOrEqual(44);
		});
	}
}
