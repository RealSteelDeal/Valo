import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, startRoutine, presetRoutines, platesText, openPlates } from '../helpers/mock-api.js';

// Einstellungen „Im Studio“: Ton und Vorwarnung (Gerätedaten), verfügbare Scheiben und Scheiben-Übungen (am Konto).
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const stored = (page, k) => page.evaluate((k) => localStorage.getItem(k), k);

test('Ton und Vorwarnung: gespeichert auf dem Gerät, Vorwarnung nur mit Ton, bleiben beim Kontowechsel', async ({ page }) => {
	await page.addInitScript(() => {
		window.__sounds = [];
		window.__tlSound = (k) => window.__sounds.push(k);
	});
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen/studio');
	await expect(page.getByRole('heading', { name: 'Im Studio' })).toBeVisible();
	const sound = page.getByRole('switch', { name: /Ton bei Pausen- und Timer-Ende/ });
	const warn = page.getByRole('switch', { name: /Vorwarnung 3 Sekunden vorher/ });
	await expect(sound).toBeChecked(); // Vorgabe an
	await expect(warn).toBeChecked(); // Vorgabe an (B1, L-E01)
	await expect(warn).toBeEnabled();

	await sound.uncheck();
	expect(await stored(page, 'tl-sound')).toBe('false');
	await expect(warn).toBeDisabled();
	await sound.check();
	expect(await stored(page, 'tl-sound')).toBe('true');
	expect(await page.evaluate(() => window.__sounds)).toEqual(['end']); // Hörprobe beim Einschalten
	await warn.uncheck();
	expect(await stored(page, 'tl-sound-warn')).toBe('false');
	await warn.check();
	expect(await stored(page, 'tl-sound-warn')).toBe('true');

	// Anderes Konto auf diesem Gerät: Kontodaten weg, die Ton-Schalter bleiben
	await page.evaluate(() => { localStorage.setItem('tl-owner', 'anderes-konto'); localStorage.setItem('tl-last', '{}'); });
	// Die App lädt nach dem Kontowechsel selbst noch einmal neu (Layout: claimDevice → location.reload);
	// erst danach lesen, sonst bricht die Abfrage mitten im Neuladen ab.
	let loads = 0;
	const onLoad = () => loads++;
	page.on('load', onLoad);
	await page.reload();
	await expect.poll(() => loads).toBe(2);
	page.off('load', onLoad);
	expect(await stored(page, 'tl-owner')).toBe('u1');
	expect(await stored(page, 'tl-last')).toBeNull();
	await page.goto('/einstellungen/studio');
	await expect(sound).toBeChecked();
	await expect(warn).toBeChecked();
});

test('Scheiben: 1,25 abwählen ändert den Rechner, Scheiben-Übung entfernen (mit Rückgängig) nimmt den Knopf von der Karte', async ({ page }) => {
	const p = presetRoutines();
	p.user.plates = { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { bp: { base: 20, sides: 2 } } };
	const db = await mockApi(page, { preset: p });
	await login(page);
	// L-Z01: eigene Seite „Scheiben und Gewichte“, je Übung eine Zeile, die das Sheet „Gewicht“ öffnet
	await page.goto('/einstellungen/scheiben');
	const rows = page.locator('.prows li');
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('Beinpresse');
	await expect(rows.first()).toContainText('Scheiben, Leergewicht 20\u00a0kg');
	const chip = page.getByRole('button', { name: '1,25 kg', exact: true });
	await expect(chip).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('button', { name: '50 kg', exact: true })).toHaveAttribute('aria-pressed', 'false');
	await chip.click();
	await expect(chip).toHaveAttribute('aria-pressed', 'false');
	await expect.poll(() => db.user.plates.avail).toEqual([25, 20, 15, 10, 5, 2.5]);

	await page.goto('/');
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '62,5');
	// Skizze komplett-08: Scheiben nur im Menü ⋯
	expect(await platesText(page, 'Beinpresse')).toBe('62,5\u00a0kg nicht genau');
	await openPlates(page, 'Beinpresse');
	const sheet = page.getByRole('dialog', { name: 'Scheiben – Beinpresse' });
	await expect(sheet.getByRole('button', { name: /^60\skg übernehmen/ })).toBeVisible();
	await expect(sheet.getByRole('button', { name: /^65\skg übernehmen/ })).toBeVisible();
	await page.keyboard.press('Escape');

	await page.goto('/einstellungen/scheiben');
	await rows.first().getByRole('button').click();
	const gear = page.getByRole('dialog', { name: /^Gewicht: Beinpresse/ });
	await gear.getByRole('button', { name: 'Einrichtung entfernen' }).click();
	await expect.poll(() => db.user.plates.ex.bp).toBeUndefined();
	await page.getByRole('status').filter({ hasText: 'Einrichtung entfernt' }).getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.plates.ex.bp).toEqual({ base: 20, sides: 2 });
	await gear.getByRole('button', { name: 'Einrichtung entfernen' }).click();
	await expect.poll(() => db.user.plates.ex.bp).toBeUndefined();
	await page.keyboard.press('Escape');
	await expect(rows).toHaveCount(0);
	await expect(page.getByText('Noch keine eingerichtet. Ohne Einrichtung steigert die App in Schritten zu 2,5\u00a0kg.')).toBeVisible();

	await page.goto('/einheit');
	await goToStep(page, 'Beinpresse');
	expect(await platesText(page, 'Beinpresse')).toBe('');
});

test('Scheiben am Konto: der App-Start gleicht ab, ohne Einheit oder Einstellungen zu öffnen', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	const local = () => page.evaluate(() => JSON.parse(localStorage.getItem('tl-plates')));
	// Anderes Gerät hat geändert, der Cache hier ist sauber, aber alt
	db.user.plates = { avail: [20, 10], ex: { bp: { base: 0, sides: 2 } } };
	await page.evaluate(() => localStorage.setItem('tl-plates', JSON.stringify({ value: { avail: [25], ex: {} }, dirty: false })));
	await page.reload();
	await expect.poll(async () => (await local()).value).toEqual({ avail: [20, 10], ex: { bp: { base: 0, sides: 2 } } });

	// Offline in der Einheit eingerichtet, App beendet, später mit Netz auf der Startseite
	await page.evaluate(() => localStorage.setItem('tl-plates', JSON.stringify({ value: { avail: [20, 10], ex: { bp: { base: 0, sides: 2 }, lz: { base: 20, sides: 2 } } }, dirty: true })));
	await page.reload();
	await expect.poll(() => db.user.plates.ex.lz).toEqual({ base: 20, sides: 2 });
	await expect.poll(async () => (await local()).dirty).toBe(false);
	expect(new URL(page.url()).pathname).toBe('/');
});

test('Scheiben: die letzte verfügbare Scheibe bleibt ausgewählt', async ({ page }) => {
	const db = await mockApi(page);
	db.user.plates = { avail: [20], ex: {} };
	await login(page);
	await page.goto('/einstellungen/scheiben');
	const chip = page.getByRole('button', { name: '20 kg', exact: true });
	await expect(chip).toHaveAttribute('aria-pressed', 'true');
	await expect(chip).toHaveAttribute('aria-disabled', 'true');
	// gesperrt, Antippen erklärt warum; in die Mitte geholt, weil ein erzwungener Klick am unteren Rand die Tab-Leiste träfe
	await chip.evaluate((el) => el.scrollIntoView({ block: 'center' }));
	await chip.click({ force: true });
	await expect(chip).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByText('Mindestens eine Scheibe bleibt ausgewählt.')).toBeVisible();
	await page.getByRole('button', { name: '10 kg', exact: true }).click();
	await expect.poll(() => db.user.plates.avail).toEqual([20, 10]);
	await expect(page.getByText('Mindestens eine Scheibe bleibt ausgewählt.')).toHaveCount(0);
});

for (const width of [390, 360]) {
	test(`Einstellungen „Scheiben und Gewichte“ und „Im Studio“ bei ${width} px: kein horizontaler Scroll, Ziele ≥ 44 px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const p = presetRoutines();
		p.user.plates = { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { bp: { base: 20, sides: 2 }, lz: { base: 0, sides: 1 } } };
		await mockApi(page, { preset: p });
		await login(page);
		for (const path of ['studio', 'scheiben']) {
		await page.goto(`/einstellungen/${path}`);
		if (path === 'scheiben') await expect(page.locator('.prows li')).toHaveCount(2);
		else await expect(page.getByRole('switch').first()).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const small = await page.evaluate(() =>
			[...document.querySelectorAll('main button, main label')]
				.filter((el) => el.offsetParent)
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
				.filter((r) => r.w < 44 || r.h < 44)
		);
		expect(small, path).toEqual([]);
		}
	});
}

test('Ansage am Pausenende (W1): Vorgabe aus, Hörprobe beim Einschalten, Gerätedaten', async ({ page }) => {
	await page.addInitScript(() => {
		window.__said = [];
		window.__tlSpeech = (t) => window.__said.push(t);
	});
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen/studio');
	const speech = page.getByRole('switch', { name: /Ansage am Pausenende/ });
	await expect(speech).not.toBeChecked();
	await speech.check();
	expect(await stored(page, 'tl-speech')).toBe('true');
	expect(await page.evaluate(() => window.__said)).toEqual(['Weiter mit Bankdrücken.']);
	await speech.uncheck();
	expect(await stored(page, 'tl-speech')).toBe('false');
});

// Test-Lücke BAUST-18: Eingabe im Zahlenfeld mit −/+ (NumStepper)
test('Leergewicht eintippen: Komma und Punkt, Text fällt auf den letzten Wert zurück, Grenzen gelten', async ({ page }) => {
	const p = presetRoutines();
	p.user.plates = { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { bp: { base: 20, sides: 2 } } };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/einstellungen/scheiben');
	await page.locator('.prows li').first().getByRole('button').first().click();
	const field = page.getByRole('textbox', { name: 'Leergewicht Beinpresse' });
	const type = async (v) => { await field.fill(v); await field.press('Enter'); await field.blur(); };
	const base = () => db.user.plates.ex.bp.base;
	for (const [typed, shown, saved] of [['17,5', '17,5', 17.5], ['22.5', '22,5', 22.5], ['12abc', '22,5', 22.5], ['999', '300', 300], ['-5', '0', 0]]) {
		await type(typed);
		await expect(field, typed).toHaveValue(shown);
		await expect.poll(base, { message: typed }).toBe(saved);
	}
	await page.getByRole('button', { name: 'Leergewicht Beinpresse weniger' }).click();
	await expect(field).toHaveValue('0');
	await page.getByRole('button', { name: 'Leergewicht Beinpresse mehr' }).click();
	await expect(field).toHaveValue('2,5');
});
