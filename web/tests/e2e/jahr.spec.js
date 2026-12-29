import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions } from '../helpers/mock-api.js';
import { addDays } from '../helpers/clock.js';

// Erfolge EF-4 „Dein Jahr“ (docs/konzepte/erfolge.md H2): Zeile in Auswertung → Woche vom 15. 12. bis 31. 1. ab 10
// Einheiten im Jahr, einmal „Neu“ (users.progress.year), Sheet in voller Höhe mit Karten zum Durchtippen, Zahl 0,9 → 1
// über den Moment `jahr` (nicht gedämpft, nicht reduziert), Schalter „Erfolge zeigen“ aus = keine Zeile. Feste Uhr in
// Wien; alle Werte erfunden.

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const at = (ymd, h = 16) => `${ymd} ${String(h).padStart(2, '0')}:00:00.000Z`;
// 6 Wochen ab Montag 2. 3. 2026, je Montag und Donnerstag eine Krafteinheit mit Zone 2 und steigendem Bankdrücken
function year(n = 12, { shoulder = 0 } = {}) {
	return Array.from({ length: n }, (_, i) => {
		const day = addDays('2026-03-02', Math.floor(i / 2) * 7 + (i % 2) * 3);
		return {
			started: at(day), title: 'Kraft', shoulder: i === n - 1 ? shoulder : 0,
			sets: [{ key: 'bp', kg: 40 + i * 2.5, reps: 10 }, { key: 'bp', kg: 40 + i * 2.5, reps: 10 }],
			cardio: [{ minutes: 30 }]
		};
	});
}

async function record(page) {
	await page.addInitScript(() => {
		const orig = Element.prototype.animate;
		Element.prototype.animate = function (frames, opts) {
			window.__anims = [...(window.__anims || []), JSON.stringify(frames)];
			return orig.call(this, frames, opts);
		};
	});
}
const pops = (page) => page.evaluate(() => (window.__anims || []).filter((a) => a.includes('scale(0.9)')).length);
const running = (page) => page.getByTestId('year-num').evaluate((el) => el.getAnimations().length);

async function open(page, when, preset, setup) {
	await page.clock.setFixedTime(new Date(when));
	const db = await mockApi(page, { preset });
	setup?.(db);
	await login(page);
	await page.goto('/verlauf');
	await page.locator('section.now').waitFor(); // L-T26: der Satz „Noch offen …“ entfällt
	return db;
}

test('Dein Jahr: Zeile mit „Neu“, Karten zum Durchtippen, je Karte einmal 0,9 → 1, am Konto gemerkt', async ({ page }) => {
	await record(page);
	const db = await open(page, '2026-12-20T10:00:00Z', presetSessions(year()));
	const row = page.getByTestId('year-row');
	await expect(row).toContainText('Dein Jahr 2026 ist da');
	await expect(row).toContainText('Neu:');
	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Dein Jahr 2026' });
	await expect(sheet).toBeVisible();
	// volle Höhe: das Sheet nimmt 88 % der sichtbaren Höhe ein (BottomSheet-Grenze)
	await expect.poll(async () => (await sheet.boundingBox()).height).toBeGreaterThan(page.viewportSize().height * 0.85); // nach dem Hereinkippen
	const story = sheet.getByTestId('year-story');
	await expect(story).toContainText('1 von');
	await expect(sheet.getByTestId('year-num')).toHaveText('12');
	await expect(story).toContainText('Einheiten');
	await expect(story).toContainText('davon 12×\u00a0Kraft');
	// welche Tage zählen: das Jahr nach Kalenderwochen (Lukas 29. 12. 2026)
	await expect(sheet.getByText('in den Kalenderwochen 2026, vom 29.12.2025 bis 3.1.2027.')).toBeVisible();
	await expect.poll(() => pops(page)).toBe(1);
	await expect.poll(() => db.user.progress?.year).toBe('2026-12-20');

	// durchtippen: Bestwerte, Zone 2, Serie; die Striche oben zählen mit
	const keys = [await story.getAttribute('data-key')];
	const total = await story.locator('.pr i').count();
	expect(total).toBeGreaterThanOrEqual(4);
	for (let i = 1; i < total; i++) {
		// erst weiter, wenn die Zahl fertig gewachsen ist (wer schneller tippt, sieht die neue Zahl ruhig, s. u.)
		await expect.poll(() => running(page)).toBe(0);
		await sheet.getByRole('button', { name: `Weiter: ${i + 1} von ${total}` }).click();
		await expect(story.locator('.pr i.on')).toHaveCount(i + 1);
		// je Karte einmal
		await expect.poll(() => pops(page)).toBe(i + 1);
		keys.push(await story.getAttribute('data-key'));
	}
	expect(keys).toEqual(expect.arrayContaining(['einheiten', 'bestwerte', 'zone2', 'serie']));
	expect(keys[0]).toBe('einheiten');
	await expect.poll(() => pops(page)).toBe(total);
	// keine Körper-, Puls- oder Schulterwerte, keine Punkte oder Vergleiche
	await expect(sheet.getByText(/kg|Puls|Schulter|kcal|Punkte|Rang|Platz/)).toHaveCount(0);
	// die letzte Karte schließt
	await sheet.getByRole('button', { name: 'Rückblick schließen' }).click();
	await expect(sheet).toBeHidden();
	await expect(row).toContainText('Dein Jahr 2026');
	await expect(row).not.toContainText('Neu');
	await expect(row).toContainText('bis 28.2.');

	// neu geladen: weiter ohne „Neu“ (am Konto)
	await page.reload();
	await expect(page.getByTestId('year-row')).not.toContainText('Neu');
});

test('schnell weitergetippt: die laufende Bewegung endet, die neue Zahl wächst nicht verspätet noch einmal (Review EF-4)', async ({ page }) => {
	await record(page);
	await open(page, '2026-12-20T10:00:00Z', presetSessions(year()));
	await page.getByTestId('year-row').click();
	const sheet = page.getByRole('dialog', { name: 'Dein Jahr 2026' });
	const num = sheet.getByTestId('year-num');
	// noch während die erste Zahl wächst (im Browser, ohne Umweg über den Testprozess), zur zweiten Karte
	const late = await page.evaluate(() => new Promise((done) => {
		const tick = () => {
			const el = document.querySelector('[data-testid="year-num"]');
			const btn = document.querySelector('[data-testid="year-story"] button.tap');
			if (!el || !btn || !el.getAnimations().length) return setTimeout(tick, 5);
			const t = el.getAnimations()[0].currentTime;
			btn.click();
			done(t);
		};
		tick();
	}));
	expect(late).toBeLessThan(250);
	expect(await pops(page)).toBe(1);
	await expect(sheet.getByTestId('year-story').locator('.pr i.on')).toHaveCount(2);
	await expect.poll(() => running(page)).toBe(0);
	// bis lange nach dem Ende der ersten Bewegung: keine zweite, verspätete
	await page.waitForTimeout(600);
	expect(await pops(page)).toBe(1);
	expect(await running(page)).toBe(0);
	await expect(num).toHaveCSS('opacity', '1');
	// in Ruhe weiter: die dritte Karte wächst wieder einmal
	await sheet.getByRole('button', { name: /^Weiter: 3 von/ }).click();
	await expect.poll(() => pops(page)).toBe(2);
});

test('Zeitfenster und Mindestanzahl: nicht vor dem 15. 12., nicht unter 10 Einheiten; im Januar das Vorjahr', async ({ page }) => {
	await open(page, '2026-12-14T10:00:00Z', presetSessions(year()));
	await expect(page.getByTestId('miles-row').or(page.getByTestId('streak-row')).first()).toBeVisible();
	await expect(page.getByTestId('year-row')).toHaveCount(0);
	await page.clock.setFixedTime(new Date('2026-12-15T10:00:00Z'));
	await page.reload();
	await expect(page.getByTestId('year-row')).toContainText('Dein Jahr 2026 ist da');
	await page.clock.setFixedTime(new Date('2027-01-20T10:00:00Z'));
	await page.reload();
	await expect(page.getByTestId('year-row')).toContainText('Dein Jahr 2026');
});

test('unter 10 Einheiten im Jahr keine Zeile', async ({ page }) => {
	await open(page, '2026-12-20T10:00:00Z', presetSessions(year(9)));
	await expect(page.getByTestId('streak-row').or(page.getByTestId('miles-row')).first()).toBeVisible();
	await expect(page.getByTestId('year-row')).toHaveCount(0);
});

test('Schalter „Erfolge zeigen“ aus: keine Zeile', async ({ page }) => {
	await open(page, '2026-12-20T10:00:00Z', presetSessions(year()), (db) => (db.user.progress = { v: 1, pauses: [], show: false }));
	// ohne Erfolge auch keine Serie- und Meilenstein-Zeile; die Woche steht
	await expect(page.locator('section.now')).toBeVisible(); // L-T26: „Noch offen …“ steht in den Kacheln, kein Satz
	await expect(page.getByTestId('year-row')).toHaveCount(0);
});

test('gedämpft (Schulterwert ab 4) und reduzierte Bewegung: Zahlen ohne Bewegung', async ({ page }) => {
	await record(page);
	await open(page, '2026-12-20T10:00:00Z', presetSessions(year(12, { shoulder: 5 })));
	await page.getByTestId('year-row').click();
	const sheet = page.getByRole('dialog', { name: 'Dein Jahr 2026' });
	await expect(sheet.getByTestId('year-num')).toHaveText('12');
	await sheet.getByRole('button', { name: /^Weiter: 2 von/ }).click();
	await page.waitForTimeout(400);
	expect(await pops(page)).toBe(0);
});

test('reduzierte Bewegung: keine Bewegung der Zahl', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await record(page);
	await open(page, '2026-12-20T10:00:00Z', presetSessions(year()));
	await page.getByTestId('year-row').click();
	const sheet = page.getByRole('dialog', { name: 'Dein Jahr 2026' });
	await expect(sheet.getByTestId('year-num')).toHaveText('12');
	await page.waitForTimeout(400);
	expect(await pops(page)).toBe(0);
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Dein Jahr bei ${width} px ${scheme === 'light' ? 'hell' : 'dunkel'}: ohne waagrechtes Scrollen, Karte lesbar`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
			await page.setViewportSize({ width, height: width === 360 ? 640 : 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await open(page, '2026-12-20T10:00:00Z', presetSessions(year()));
			const row = page.getByTestId('year-row');
			await row.scrollIntoViewIfNeeded();
			expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
			await row.click();
			const sheet = page.getByRole('dialog', { name: 'Dein Jahr 2026' });
			await expect(sheet.getByTestId('year-num')).toBeVisible();
			const total = await sheet.locator('.pr i').count();
			for (let i = 1; i < total; i++) await sheet.getByRole('button', { name: /^Weiter:/ }).click();
			const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			expect(over).toBeLessThanOrEqual(0);
			// der Knopf deckt die ganze Karte (Trefferfläche weit über 44 px)
			const tap = await sheet.getByRole('button', { name: 'Rückblick schließen' }).boundingBox();
			expect(tap.height).toBeGreaterThan(200);
		});
	}
}

test('Jahr im Überblick: „Dein Jahr 2026 ansehen“ öffnet den Rückblick, in anderen Zeiträumen und außerhalb des Fensters fehlt der Knopf', async ({ page }) => {
	await open(page, '2026-12-20T10:00:00Z', presetSessions(year()));
	const btn = page.getByRole('button', { name: 'Dein Jahr 2026 ansehen' });
	await expect(btn).toHaveCount(0);
	await page.getByRole('radio', { name: 'Monat', exact: true }).click();
	await expect(page.getByTestId('period-view')).toHaveAttribute('data-kind', 'monat');
	await expect(btn).toHaveCount(0);
	await page.getByRole('radio', { name: 'Jahr', exact: true }).click();
	await btn.click();
	await expect(page.getByRole('dialog', { name: 'Dein Jahr 2026' })).toBeVisible();
	await page.clock.setFixedTime(new Date('2026-12-10T10:00:00Z'));
	await page.reload();
	await expect(page.getByTestId('period-view')).toHaveAttribute('data-kind', 'jahr');
	await expect(btn).toHaveCount(0);
});
