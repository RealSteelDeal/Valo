import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, endTraining, cardMenu, plusMenu, presetRoutines, openPart } from '../helpers/mock-api.js';

// Einfach E8 (Verschlanken V15 b/N18, V16 b/N19): kompakte Übungskarten im Supersatz und Abschluss mit fester Leiste.
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const bottom = (loc) => loc.evaluate((el) => el.getBoundingClientRect().bottom);
const top = (loc) => loc.evaluate((el) => el.getBoundingClientRect().top);

for (const width of [390, 360]) {
	test(`Abnahme N18 bei ${width} × 844: beide Übungen samt Satzraster über der Schrittnavigation, auch mit Reserve-Frage`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page);
		await login(page);
		await startRoutine(page);
		await goToStep(page, 'Beinpresse');
		const bp = item(page, 'Beinpresse');
		const lz = item(page, 'Latzug');
		const nav = page.locator('.stepnav');
		await expect(lz.locator('.setrow')).toBeVisible();
		expect(await page.evaluate(() => scrollY)).toBe(0);
		const navTop = await top(nav);
		// auch bei 360 px: der zweizeilige Blockhinweis steht dort hinter dem Info-Knopf an der Zeile über dem Titel (Review E8)
		const second = '.setrow';
		if (width < 390) {
			await expect(page.locator('.bhint')).toBeHidden();
			await expect(page.getByRole('button', { name: 'Hinweis: Kraft' })).toBeVisible();
		} else await expect(page.getByRole('button', { name: 'Hinweis: Kraft' })).toBeHidden();
		expect(await bottom(bp.locator('.setrow'))).toBeLessThanOrEqual(navTop);
		expect(await bottom(lz.locator(second))).toBeLessThanOrEqual(navTop);
		// nur der nächste Satz trägt „antippen“
		await expect(page.locator('.set.next')).toHaveCount(1);
		await expect(bp.locator('.set.next')).toHaveAttribute('aria-label', 'Satz 1');
		const lzTop = await top(lz);

		await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
		await bp.locator('.set[data-set$=":0"]').click();
		// Reserve-Frage in der Hinweiszeile; die Partnerkarte springt nicht
		await expect(bp.locator('.hl[data-line="rir"]')).toBeVisible();
		await expect(bp.getByRole('radiogroup', { name: /Wiederholungen in Reserve, Satz 1/ })).toBeVisible();
		expect(Math.abs((await top(lz)) - lzTop)).toBeLessThan(1);
		expect(await page.evaluate(() => scrollY)).toBe(0);
		expect(await bottom(lz.locator(second))).toBeLessThanOrEqual(await top(nav));
		// nach „Beinpresse · Satz 1“ ist „Latzug · Satz 1“ dran
		await expect(lz.locator('.set.next')).toHaveAttribute('aria-label', 'Satz 1');
		await expect(lz.locator('.set.next small')).toHaveText('antippen');
		// der Hinweis „Satz 1 erfasst“ verdeckt den nächsten Satz nicht (er steht dann oben unter der Kopfzeile)
		const toast = page.locator('[data-undo-toast]');
		await expect(toast).toContainText(/Satz 1( von \d| ·)/);
		const [t, n] = await Promise.all([toast.boundingBox(), lz.locator('.set.next').boundingBox()]);
		expect(t.y + t.height <= n.y || t.y >= n.y + n.height).toBe(true);
		await expect(bp.locator('.set:not([aria-pressed="true"]) small')).toHaveCount(0);
		await bp.getByRole('radio', { name: '2 in Reserve' }).click();
		await expect(bp.locator('.hl')).not.toHaveAttribute('data-line', 'rir');
		await expect(page.locator('[data-line] .rir')).toHaveCount(0);
	});
}

test('Menü ⋯: Hilfe, Verlauf und Notiz, Scheiben und Gewicht; „+“ mit Aufwärm- und Drop-Satz', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	const bp = item(page, 'Beinpresse');
	// kein Hilfe-Knopf auf der Übungskarte
	await expect(bp.getByRole('button', { name: 'Hilfe zu Beinpresse' })).toHaveCount(0);
	await cardMenu(page, 'Beinpresse', 'Hilfe zur Übung: Beinpresse');
	await expect(page.getByRole('dialog', { name: 'Beinpresse' }).getByRole('heading', { name: "So geht's" })).toBeVisible();
	await page.keyboard.press('Escape');
	// L-Z01 (B4): Scheiben und Gewichtsschritt im eigenen Sheet „Gewicht: <Übung>“
	await cardMenu(page, 'Beinpresse', 'Scheiben und Gewicht');
	const gear = page.getByRole('dialog', { name: 'Gewicht: Beinpresse' });
	await expect(gear.getByText('Kleinster Gewichtsschritt')).toBeInViewport();
	await gear.getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);

	// „+“: vor dem ersten Satz unter 20 kg geht nichts – kein Sheet ohne Handlung, sondern der Grund als Blase
	await page.fill('[aria-label="Gewicht Beinpresse"]', '10');
	const plusBtn = bp.getByRole('button', { name: 'Aufwärm-/Drop-Satz zu Beinpresse' });
	await expect(plusBtn).toHaveAttribute('aria-disabled', 'true');
	// aria-disabled: Playwright klickt nur mit force, am Gerät ist der Knopf antippbar
	await plusBtn.click({ force: true });
	await expect(page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' })).toHaveCount(0);
	await expect(plusBtn).toHaveAttribute('aria-expanded', 'true');
	await expect(bp.locator('.tl-bubble')).toHaveText('Aufwärmsätze: ab 20 kg im Gewichtsfeld. Drop-Satz: nach dem ersten Satz.');
	await plusBtn.click({ force: true });
	await expect(bp.locator('.tl-bubble')).toHaveCount(0);
	// ab 20 kg: Sheet mit Aufwärmsätzen, der gesperrte Drop-Satz nennt seinen Grund voll lesbar
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await plusBtn.click();
	const plus = page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' });
	await expect(plus.getByRole('button', { name: /^Drop-Satz/ })).toBeDisabled();
	await expect(plus).toContainText('nach dem ersten Satz');
	expect(await plus.getByRole('button', { name: /^Drop-Satz/ }).evaluate((b) => getComputedStyle(b).opacity)).toBe('1');
	// Auswahlzeilen mit Untertitel mindestens --row-min-sub (52 px, N1; Korrektur B2, B26)
	for (const name of [/^Aufwärmsätze/, /^Drop-Satz/]) expect(Math.round((await plus.getByRole('button', { name }).boundingBox()).height)).toBeGreaterThanOrEqual(52); // Subpixel: 51,9999 ist 52
	await plus.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(plus).toHaveCount(0);
	await page.waitForFunction(() => !document.body.style.overflow);
	await plusMenu(page, 'Beinpresse', 'Aufwärmsätze');
	await expect(bp.getByRole('button', { name: /^Aufw\. 1: Aufwärmsatz 1 Beinpresse, 30 kg × 10/ })).toBeVisible();
	await bp.locator('.set[data-set$=":0"]').click();
	await plusMenu(page, 'Beinpresse', 'Drop-Satz');
	await expect(page.getByRole('dialog', { name: 'Drop-Satz nach Satz 1' })).toBeVisible();
});

test('kg-0-Hinweis: Satz 1 ohne Gewicht erfasst – „Ändern“ im Hinweis öffnet den Satz', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	// Latzug schließt die Runde: Pausen-Panel und Hinweis liegen über dem Satz – „Ändern“ steht im Hinweis selbst
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	const toast = page.locator('[data-undo-toast]');
	await expect(toast).toContainText('Satz 1 ohne Gewicht erfasst');
	await toast.getByRole('button', { name: 'Ändern' }).click();
	await expect(page.getByRole('dialog', { name: /Satz 1/ })).toBeVisible();
});

for (const [kind, word, full] of [['avoid', 'Meiden', 'Meiden (Schulter)'], ['ask', 'Klären', /mit Behandlungsteam klären/]]) {
	test(`${word} als Kurzwort in der Planzeile: beide Übungen samt Satzraster bleiben bei 390 px über der Navigation`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		const restrictions = [{ area: 'schulter', side: '', kind: 'op', avoid: kind === 'avoid' ? ['overhead'] : [], ask: kind === 'ask' ? ['overhead'] : [] }];
		const preset = presetRoutines();
		preset.user.coach = { v: 1, restrictions };
		await mockApi(page, { preset });
		await login(page);
		await startRoutine(page);
		await goToStep(page, 'Beinpresse');
		const lz = item(page, 'Latzug');
		const flag = lz.locator('.exflag');
		await expect(flag).toHaveText(word);
		// Kurzwort am Ende der Planzeile (einzeilig), die Karte wird nicht höher
		const [pl, f] = await Promise.all([lz.locator('.plan').boundingBox(), flag.boundingBox()]);
		expect(pl.height).toBeLessThan(26);
		const mid = f.y + f.height / 2;
		expect(mid).toBeGreaterThan(pl.y);
		expect(mid).toBeLessThan(pl.y + pl.height);
		expect(await bottom(lz.locator('.setrow'))).toBeLessThanOrEqual(await top(page.locator('.stepnav')));
		// das volle Label in der Blase
		await flag.click();
		await expect(lz.locator('.flagbub')).toContainText(full); // dazu Grund und „Alternative wählen“ (UX-Prüfung E24)
	});
}

test('Blockhinweis: „je Seite“ an der Übung, in späteren Schritten über den Info-Knopf statt gar nicht', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const preset = presetRoutines();
	const gk = preset.templates.find((t) => t.id === 'own_gk');
	const kraft = gk.blocks.find((b) => b.id === 'kraft');
	// wie Plan aktualisieren S25: einseitige Rumpfübung ohne Gruppe am Ende, Dosis „je Seite“ im Blockhinweis
	kraft.items.push({ id: 'i000001', exercise: 'eg_seitstuetz', group: '', sets: 2, reps: '30', rest: 60 });
	kraft.hint = `${kraft.hint || ''} Seitstütz: 30 s je Seite.`.trim();
	await mockApi(page, { preset });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Seitstütz');
	const card = item(page, 'Seitstütz');
	await expect(card.locator('.plan')).toContainText('2 × 30 s halten je Seite');
	// später im Block: kein Text, aber der Hinweis über den Info-Knopf
	await expect(page.locator('.bhint')).toHaveCount(0);
	const info = page.getByRole('button', { name: 'Hinweis: Kraft' });
	await info.click();
	await expect(page.locator('.bhbub')).toBeVisible();
	await expect(page.locator('.bhbub')).not.toContainText('Seitstütz');
	// im ersten Schritt des Blocks steht der Hinweis als Text, ohne den Satz zur Übung
	await goToStep(page, 'Beinpresse');
	await expect(page.locator('.bhint')).toBeVisible();
	await expect(page.locator('.bhint')).not.toContainText('je Seite');
});

test('Abschluss N19: Kennzahlenzeile, zwei Fragen, Teile und Notiz zugeklappt, feste Leiste', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	// ohne gelaufene Ausdauer keine „Ausdauer 0 min“, wie die Zusammenfassung (Korrektur B2, B24)
	await expect(page.locator('.fin .kpis')).toHaveText(/min · 0\/\d+ Sätze$/);
	const bar = page.locator('.finbar');
	await expect(bar.getByRole('button', { name: 'Einheit speichern' })).toBeInViewport();
	await expect(bar.getByRole('button', { name: 'Zurück zur Einheit' })).toBeInViewport();
	await expect(page.locator('.fin details[open]')).toHaveCount(0);
	await expect(page.getByRole('radiogroup', { name: 'Anstrengung der Einheit' })).toBeVisible();
	await page.getByRole('radio', { name: /^7 – / }).click();
	await expect(page.locator('.fin .rv')).toContainText(/^Anstrengung 7\/10 · /);
	// Anstrengung vor Schulter
	expect(await top(page.locator('.rpegrid'))).toBeLessThan(await top(page.getByLabel('Schulter (0 = keine, 10 = stark)')));
	// Dezimalminuten: Kennzahl ganzzahlig, im Teaser mit Komma
	const z2 = await openPart(page, 'Ausdauer');
	await page.getByLabel('Ausdauer-Minuten').fill('12,5');
	await expect(page.locator('.fin .kpis')).toContainText('Ausdauer 13 min');
	await expect(z2.locator('summary')).toContainText('12,5 min');
	await page.locator('.fin summary', { hasText: 'Notiz' }).click();
	await page.getByLabel('Notiz zur Einheit').fill('Alles gut');
	await expect(bar.getByRole('button', { name: 'Einheit speichern' })).toBeInViewport();
	await expect(page.locator('.fin summary', { hasText: 'Notiz' })).toContainText('Alles gut');
});
