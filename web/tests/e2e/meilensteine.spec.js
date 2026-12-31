import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions, startRoutine, endTraining, setShoulder } from '../helpers/mock-api.js';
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
	if (shoulder != null) await setShoulder(page, shoulder);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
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
	await page.goto('/verlauf');
	const row = page.getByTestId('miles-row');
	await expect(row).toContainText('1 von 25');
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
	// B kennt den Abgleich der laufenden Einheit nicht (kein Netz dafür): Sonst erschiene sie je nach Tempo auf A und sperrte dort „Starten“
	await page2.route('**/api/live**', (r) => r.abort());
	await login(page2);
	await startRoutine(page2);
	await page2.getByRole('button', { name: 'Beenden', exact: true }).waitFor();

	// Gerät A erreicht den Meilenstein und feiert
	await login(page);
	await finish(page);
	await expect(page.getByTestId('milestone-feier')).toContainText('10 Einheiten');
	await expect.poll(() => db.user.progress?.celebrated?.['einheiten-10']).toBeTruthy();

	// Gerät B speichert mit veraltetem Stand: rechnet den Meilenstein als neu, holt aber vorher den Stand am Konto
	await endTraining(page2);
	const b0 = await successes(page2);
	await page2.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page2.locator('main.done h1').waitFor();
	await page2.waitForTimeout(1800);
	await expect(page2.getByTestId('milestone-feier')).toHaveCount(0);
	expect(await successes(page2)).toBe(b0);
	await ctx.close();
});

// Stand am Konto verzögert holen (schlechter Empfang im Studio): nur das Lesen von `progress`
async function slowProgress(page, ms) {
	await page.route(/\/api\/collections\/users\/records\/[^/?]+\?.*fields=[^&]*progress/, async (route) => {
		if (route.request().method() === 'GET') await new Promise((r) => setTimeout(r, ms));
		return route.fallback();
	});
}
// y-Lage von „Fertig“ über die Wartezeit der Feier hinweg (bis nach dem Abgleich)
async function fertigYs(page, ms = 2200, every = 100) {
	const go = page.getByRole('link', { name: 'Fertig' });
	const ys = [];
	for (let t = 0; t <= ms; t += every) {
		ys.push(Math.round((await go.boundingBox()).y));
		await page.waitForTimeout(every);
	}
	return ys;
}

test('„Fertig“ springt nicht, während die Feier auf den Stand des Kontos wartet (auch wenn sie wegfällt)', async ({ page, browser, baseURL }) => {
	const db = await mockApi(page, { preset: old(9) });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	await slowProgress(page, 1300);
	await login(page);
	await finish(page);
	const ys = await fertigYs(page);
	await expect(page.getByTestId('milestone-feier')).toContainText('Neuer Meilenstein: 10 Einheiten');
	expect(new Set(ys).size, ys.join(',')).toBe(1);
	// keine Tipp-Karte, die später nachrutscht
	await expect(page.locator('.tipcard')).toHaveCount(0);

	// anderes Gerät hat ihn inzwischen gefeiert: Lücke bleibt leer, „Fertig“ bleibt stehen (360 px, Titel bricht um)
	const ctx = await browser.newContext({ ...iphone12, viewport: { width: 360, height: 740 }, timezoneId: 'Europe/Vienna', locale: 'de-AT', baseURL });
	const page2 = await ctx.newPage();
	const db2 = await mockApi(page2, { preset: old(9) });
	db2.user.progress = { v: 1, pauses: [], celebrated: {} };
	await slowProgress(page2, 1300);
	await login(page2);
	db2.user.progress = { v: 1, pauses: [], celebrated: { 'einheiten-10': '2026-12-01' } };
	await finish(page2);
	const ys2 = await fertigYs(page2);
	expect(new Set(ys2).size, ys2.join(',')).toBe(1);
	await expect(page2.getByTestId('milestone-feier')).toHaveCount(0);
	await expect(page2.locator('[data-feier="gone"]')).toBeAttached();
	expect(db2.user.progress.celebrated).toEqual({ 'einheiten-10': '2026-12-01' });
	await ctx.close();
});

test('ohne `celebrated` und mit veraltetem Stand: Speichern feiert und schreibt nichts, die Auswertung trägt still ein', async ({ page }) => {
	const db = await mockApi(page, { preset: old(9) });
	await login(page); // Auswertungs-Cache mit 9 Einheiten
	// inzwischen auf einem anderen Gerät 15 weitere gespeichert (der Cache hier kennt sie nicht)
	const more = presetSessions(Array.from({ length: 15 }, (_, i) => ({ started: at(addDays(mondayIn(), -40 + i)), title: 'Kraft' })));
	db.sessions.push(...more.sessions.map((x, i) => ({ ...x, id: `px${i}`, client_id: `anderes-${i}` })));
	await finish(page);
	await page.waitForTimeout(1800);
	await expect(page.getByTestId('milestone-feier')).toHaveCount(0);
	expect(db.user.progress?.celebrated).toBeUndefined();
	// Auswertung mit frischem Stand: alles Erreichte (10 und 25 Einheiten) still eingetragen, nichts „Neu“
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.goto('/verlauf');
	const row = page.getByTestId('miles-row');
	await expect(row).toContainText('von 25');
	await expect(row).not.toContainText('Neu');
	await expect.poll(() => db.user.progress?.celebrated?.['einheiten-25']).toBe(dateIn());
	expect(db.user.progress.celebrated['einheiten-10']).toBe(addDays(mondayIn(), -40));
});

test('erster Start still: ohne `celebrated` kein „Neu“ für Bestand, gezeigte Serien-Tipps übernommen', async ({ page }) => {
	const db = await mockApi(page, { preset: old(10) });
	db.user.tips = { v: 1, seen: { 'streak:4': { state: 'shown', first: '2026-10-05T16:00:00.000Z' } } };
	await login(page);
	await page.goto('/verlauf');
	const row = page.getByTestId('miles-row');
	await expect(row).toContainText('1 von 25');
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
	await page.goto('/verlauf');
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
			await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			const db = await mockApi(page, { preset: old(10) });
			db.user.progress = { v: 1, pauses: [], celebrated: {} };
			await login(page);
			await page.goto('/verlauf');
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
