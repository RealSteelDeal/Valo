import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, touchDrag } from '../helpers/mock-api.js';

const { defaultBrowserType: _d, ...desktop } = devices['Desktop Chrome'];
const { defaultBrowserType: _i, ...iphone12 } = devices['iPhone 12'];

const sheet = (page, name) => page.getByRole('dialog', { name, exact: true });
const settled = (page) => page.waitForFunction(() => !document.body.style.overflow && !document.querySelector('[role=dialog]'));
const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; });

/** Sheet ist eingeblendet (keine laufende Animation) und liefert seine Lage. */
async function placed(loc) {
	// Erst wenn bits-ui data-starting-style entfernt hat, läuft die Transition; davor ist getAnimations() schon leer.
	await expect.poll(() => loc.evaluate((el) => !el.matches('[data-starting-style],[data-ending-style]') && el.getAnimations().length === 0)).toBe(true);
	// keine Linie in Schriftfarbe über der Rundung (border-t der shadcn-Komponente)
	expect(await loc.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px');
	return box(loc);
}

/** Die Sheets der App, über die Seiten verteilt: Picker und Übung im Editor, Tag unter /plan, Ziel unter /koerper. */
async function eachSheet(page, check) {
	await page.goto('/plan/routine?id=own_gk');
	await page.getByRole('article', { name: 'Block Kraft', exact: true }).getByRole('button', { name: 'Übungen hinzufügen' }).click();
	await check(sheet(page, 'Übungen hinzufügen'));
	await page.keyboard.press('Escape');
	await settled(page);
	await page.locator('.ibtn', { hasText: 'Beinpresse' }).click();
	await check(sheet(page, 'Beinpresse'));
	await page.keyboard.press('Escape');
	await settled(page);

	await page.goto('/plan');
	await page.locator('.dbtn[aria-label*="– Montag:"]').click(); // Tag-Sheet (L-S01)
	await check(page.getByRole('dialog', { name: /^Montag, / }));
	await page.keyboard.press('Escape');
	await settled(page);

	await page.goto('/koerper');
	await page.locator('.tl-kpi-cell', { hasText: /^\s*Ziel/ }).click();
	await check(sheet(page, 'Größe und Ziel'));
}

for (const [width, height] of [[1280, 800], [700, 900]]) {
	test.describe(`${width} px`, () => {
		test.use({ ...desktop, viewport: { width, height } });
		test(`Sheets liegen ab 640 px mittig über dem Inhalt und ganz im Bild (${width} × ${height})`, async ({ page }) => {
			const db = await mockApi(page, { preset: presetRoutines() });
			db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88 };
			await login(page);
			await eachSheet(page, async (loc) => {
				const r = await placed(loc);
				expect(r.l).toBeGreaterThanOrEqual(0);
				expect(r.r).toBeLessThanOrEqual(width);
				expect(r.t).toBeGreaterThanOrEqual(0);
				expect(r.b).toBeLessThanOrEqual(height);
				// ab 1024 px über der Mitte des Inhalts (ein- oder zweispaltig), darunter über der Mitte des Fensters
				const m = await page.evaluate(() => { const b = document.querySelector('main').getBoundingClientRect(); return b.left + b.width / 2; });
				expect(Math.abs((r.l + r.r) / 2 - (width >= 1024 ? m : width / 2))).toBeLessThanOrEqual(2);
				expect(r.w).toBe(480);
				expect(Math.round(height - r.b)).toBe(16);
			});
		});
	});
}

test.describe('390 px', () => {
	test.use({ ...iphone12 });
	test('Sheets auf dem Handy: unten bündig, volle Breite', async ({ page }) => {
		const db = await mockApi(page, { preset: presetRoutines() });
		db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88 };
		await login(page);
		const { width, height } = page.viewportSize();
		await eachSheet(page, async (loc) => {
			const r = await placed(loc);
			expect([r.l, r.r]).toEqual([0, width]);
			expect(Math.round(r.b)).toBe(height);
		});
	});
});

/** Lage und Deckkraft des Sheets je Frame ab jetzt, bis es ausgehängt ist. */
const record = (page) => page.evaluate(() => new Promise((done) => {
	const rec = [];
	const loop = () => {
		const el = document.querySelector('.bsheet[data-slot=sheet-content]');
		if (!el) return done(rec);
		rec.push({ top: el.getBoundingClientRect().top, op: Number(getComputedStyle(el).opacity), end: el.hasAttribute('data-ending-style') });
		requestAnimationFrame(loop);
	};
	requestAnimationFrame(loop);
}));

for (const [label, use] of [['iPad 1024 px', { ...desktop, hasTouch: true, viewport: { width: 1024, height: 768 } }], ['iPhone 390 px', iphone12]]) {
	test.describe(label, () => {
		test.use(use);
		test(`Nach unten ziehen: Sheet gleitet sichtbar ganz hinaus (${label})`, async ({ page }) => {
			test.skip(test.info().project.name !== 'chromium', 'echte Touch-Geste nur über die DevTools-Schnittstelle von Chromium (touchDrag)');
			await mockApi(page, { preset: presetRoutines() });
			await login(page);
			await page.goto('/plan');
			await page.locator('.dbtn[aria-label*="– Montag:"]').click(); // Tag-Sheet (L-S01)
			const loc = page.getByRole('dialog', { name: /^Montag, / });
			const b = await placed(loc);
			const frames = record(page);
			// Tag-Sheet ist höher als das frühere Sheet „Montag“: 260 px liegen über 30 % seiner Höhe (Schwelle in gesture.js)
			await touchDrag(page, { x: (b.l + b.r) / 2, y: b.t + 20, dy: 260, steps: 8, ms: 240 });
			const rec = await frames;
			await expect(loc).toHaveCount(0);
			const ending = rec.filter((f) => f.end);
			expect(ending.length).toBeGreaterThan(2);
			// Bis zuletzt voll sichtbar, statt mit data-ending-style (ab 640 px opacity 0) schlagartig weg …
			expect(Math.min(...ending.map((f) => f.op))).toBe(1);
			// … und unten aus dem Bild hinaus, auch über den Abstand zum Rand hinweg.
			expect(Math.max(...ending.map((f) => f.top))).toBeGreaterThan(page.viewportSize().height - 40);
		});
	});
}

// Rückgängig-Hinweis bei offenem Sheet (Konzept Einfach 3.0): steht über der Oberkante des Sheets und verdeckt keinen
// Knopf darin (vorher lag er in der Steuerung genau auf „Einheit verwerfen“); „Rückgängig“ geht, das Sheet bleibt offen.
for (const [label, use] of [['iPhone 390 px', iphone12], ['Desktop 1280 px', { ...desktop, viewport: { width: 1280, height: 800 } }]]) {
	test.describe(label, () => {
		test.use(use);
		test(`Rückgängig-Hinweis über offenem Sheet verdeckt keinen Knopf (${label})`, async ({ page }) => {
			await mockApi(page, { preset: presetRoutines() });
			await login(page);
			await page.goto('/plan'); // „Starten“ auf Start nur am Trainingstag: über den Tab „Plan“, unabhängig vom Wochentag
			await page.getByRole('button', { name: 'Starten: Ganzkörper · Kraft', exact: true }).first().click();
			await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
			await sheet(page, 'Übersicht').locator('.ovrow', { hasText: 'Beinpresse' }).first().click();
			await settled(page);
			await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
			const set1 = page.locator('article.it', { hasText: 'Beinpresse' }).first().locator('.set[data-set$=":0"]');
			await set1.click();
			const toast = page.locator('[data-undo-toast]');
			await expect(toast).toContainText(/Satz 1( von \d| ·)/);
			await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
			const menu = sheet(page, 'Einheit beenden?');
			const s = await placed(menu);
			await expect.poll(async () => (await box(toast)).b).toBeLessThanOrEqual(s.t);
			const t = await box(toast);
			expect(t.t).toBeGreaterThanOrEqual(0);
			for (const b of await menu.getByRole('button').all()) {
				const r = await box(b);
				expect(r.t >= t.b || r.b <= t.t || r.l >= t.r || r.r <= t.l, `verdeckt: ${await b.textContent()}`).toBe(true);
			}
			await toast.getByRole('button', { name: 'Rückgängig' }).click();
			await expect(set1).toHaveAttribute('aria-pressed', 'false');
			await expect(menu).toBeVisible();
			await expect(menu.getByRole('button', { name: 'Einheit verwerfen' })).toBeVisible();
		});
	});
}

// Korrektur B3: Ist das Formular höher als das Sheet, steht die Hauptaktion fest unten (Ebene 2) – „Übung anlegen“
// (ExerciseForm) und „Passwort setzen“ (ForgotSheet, auch mit Feldfehlern) ohne Scrollen ganz im Bild.
test.describe('Hauptaktion fest unten', () => {
	test.use({ ...iphone12 });
	for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
		test(`„Übung anlegen“ und „Passwort setzen“ ohne Scrollen sichtbar (${vp.width} × ${vp.height})`, async ({ page }) => {
			await page.setViewportSize(vp);
			await mockApi(page, { preset: presetRoutines() });
			const inView = async (loc, btn) => {
				await placed(loc);
				const b = await box(loc.getByRole('button', { name: btn, exact: true }));
				const s = await box(loc);
				expect(b.b, `${btn}: unten im Bild`).toBeLessThanOrEqual(Math.min(s.b, vp.height) + 0.5);
				expect(b.t, `${btn}: oben im Sheet`).toBeGreaterThanOrEqual(s.t);
				// Korrektur B2, B17: der Griff bleibt bei hohem Inhalt 5–6 px hoch (shrink-0), in --control-border
				const grip = await loc.evaluate((el) => { const g = el.firstElementChild; const cs = getComputedStyle(g); return { h: g.getBoundingClientRect().height, bg: cs.backgroundColor, want: (() => { const p = document.createElement('i'); p.style.color = 'var(--control-border)'; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; })() }; });
				expect(grip.h, `${btn}: Griff`).toBeGreaterThanOrEqual(5);
				expect(grip.bg).toBe(grip.want);
			};
			await page.goto('/');
			await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
			await sheet(page, 'Passwort vergessen?').getByRole('button', { name: 'Ich habe schon einen Code' }).click();
			const fs = sheet(page, 'Neues Passwort');
			await fs.getByRole('button', { name: 'Passwort setzen' }).click(); // Feldfehler machen das Formular höher
			await expect(fs.locator('[aria-invalid="true"]').first()).toBeVisible();
			await inView(fs, 'Passwort setzen');
			await page.keyboard.press('Escape');
			await settled(page);

			await login(page);
			await page.goto('/plan/uebungen');
			await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
			const nx = sheet(page, 'Neue Übung');
			await inView(nx, 'Weiter');
			await nx.getByLabel('Name').fill('Testübung');
			await nx.getByRole('button', { name: 'Weiter' }).click();
			await nx.getByRole('radiogroup', { name: 'Welche Muskelgruppe?' }).getByRole('radio', { name: 'Brust' }).click();
			await inView(nx, 'Weiter');
			await nx.getByRole('button', { name: 'Weiter' }).click();
			await nx.locator('summary', { hasText: 'Genauer einstellen' }).click(); // Schritt 3 aufgeklappt ist der längste Inhalt
			await inView(nx, 'Anlegen');
		});
	}
});

// Test-Lücke BAUST-18: Was nach dem Schließen bleibt – die Seite muss wieder scrollen und bedienbar sein
test.describe('Sheet-Lebenszyklus', () => {
	test.use({ ...iphone12 });
	const free = (page) => page.evaluate(() => {
		const cs = getComputedStyle(document.body);
		return { overflow: cs.overflowY !== 'hidden', pointer: cs.pointerEvents !== 'none', dialogs: document.querySelectorAll('[role=dialog]').length };
	});
	const FREE = { overflow: true, pointer: true, dialogs: 0 };
	const day = (page, name) => page.locator(`.dbtn[aria-label*="– ${name}:"]`);

	test('Zurück schließt erst das Sheet, ein Seitenwechsel nimmt es mit; danach scrollt die Seite wieder', async ({ page }) => {
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		await page.goto('/plan');
		// Zurück über die Verlaufsliste der App, ohne Neuladen
		await page.locator('nav').getByRole('link', { name: 'Start' }).click();
		await page.locator('nav').getByRole('link', { name: 'Plan' }).click();
		await expect(page).toHaveURL(/\/plan$/);
		await day(page, 'Montag').click();
		await expect(page.getByRole('dialog')).toBeVisible();
		// Android-Taste und Wischgeste (BAUST-12): nur das Sheet geht zu, die Seite bleibt
		await page.evaluate(() => history.back());
		await expect.poll(() => free(page)).toEqual(FREE);
		await expect(page).toHaveURL(/\/plan$/);
		// Seitenwechsel von woanders (Mitteilung, Link): das Sheet geht mit
		await day(page, 'Montag').click();
		await expect(page.getByRole('dialog')).toBeVisible();
		await page.evaluate(() => [...document.querySelectorAll('nav a')].find((a) => a.getAttribute('href') === '/').click());
		await expect(page).toHaveURL(/\/$/);
		await expect.poll(() => free(page)).toEqual(FREE);
		await page.locator('nav').getByRole('link', { name: 'Plan' }).click();
		await expect(page).toHaveURL(/\/plan$/);
		await day(page, 'Montag').click();
		await expect(page.getByRole('dialog')).toBeVisible();
	});

	test('Zwei Sheets kurz nacheinander: das zweite ist bedienbar, danach ist die Seite wieder frei', async ({ page }) => {
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		await page.goto('/plan');
		await day(page, 'Montag').click();
		await expect(page.getByRole('dialog', { name: /^Montag, / })).toBeVisible();
		// schließen und 60 ms später den nächsten Tag öffnen, während das erste noch ausblendet
		await day(page, 'Mittwoch').evaluate((b) => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); setTimeout(() => b.click(), 60); });
		const second = page.getByRole('dialog', { name: /^Mittwoch, / });
		await placed(second);
		await expect(page.getByRole('dialog')).toHaveCount(1);
		await second.getByRole('button').first().click({ trial: true });
		await page.waitForTimeout(500); // Aufräumen des ersten (Sperre des Scrollens) darf das zweite nicht freigeben
		expect((await free(page)).overflow).toBe(false);
		await page.keyboard.press('Escape');
		await expect.poll(() => free(page)).toEqual(FREE);
	});
});
