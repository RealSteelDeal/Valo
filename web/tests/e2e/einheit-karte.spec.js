import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, endTraining, cardMenu, plusMenu, presetRoutines, openPart, showTab, openMore, setEffort, effortSlider } from '../helpers/mock-api.js';

// Einfach E8 (Verschlanken V15 b/N18, V16 b/N19): kompakte Übungskarten im Supersatz und Abschluss mit fester Leiste.
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const bottom = (loc) => loc.evaluate((el) => el.getBoundingClientRect().bottom);
const top = (loc) => loc.evaluate((el) => el.getBoundingClientRect().top);

for (const width of [390, 360]) {
	test(`Ruhige Einheit bei ${width} × 844: Supersatz als Reiter, Satzraster über der Schrittnavigation, Reserve-Frage hält die Übung`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page);
		await login(page);
		await startRoutine(page);
		await goToStep(page, 'Beinpresse');
		const bp = item(page, 'Beinpresse');
		const lz = item(page, 'Latzug');
		const nav = page.locator('.stepnav');
		const tabs = page.locator('section.step .grptabs button');
		await expect(tabs).toHaveCount(2);
		await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true');
		// nur die Übung des Reiters steht da, mit Bild, Name und ⋯ im Titel
		await expect(lz).toBeHidden();
		await expect(page.locator('section.step h2')).toHaveText('Beinpresse');
		await expect(page.locator('section.step .thead').getByRole('button', { name: 'Mehr zu Beinpresse' })).toBeVisible();
		await expect(bp.locator('.setrow')).toBeVisible();
		expect(await page.evaluate(() => scrollY)).toBe(0);
		expect(await bottom(bp.locator('.setrow'))).toBeLessThanOrEqual(await top(nav));
		// Beschriftung unter den Reglern statt Einheit im Feld
		await expect(bp.locator('.cap')).toHaveText(['Gewicht (kg)', 'Wiederholungen']);
		await expect(page.locator('.set.next')).toHaveCount(1);
		await expect(bp.locator('.set.next')).toHaveAttribute('aria-label', /^Satz 1/);
		// Block-Hinweis im ⋯ (Skizze komplett-05: Kraft ohne Zeile „Kraft · 7 min“), Reiter mit A/B über dem Titel
		await expect(page.getByRole('button', { name: 'Hinweis: Kraft' })).toHaveCount(0);
		await expect(page.locator('section.step .crumb')).toHaveCount(0);
		expect(await bottom(page.locator('section.step .grptabs'))).toBeLessThanOrEqual(await top(page.locator('section.step .thead')));

		await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
		await bp.locator('.set[data-set$=":0"]').click();
		// im Supersatz ohne Pause steht die Reserve-Frage auf der Karte, die Übung bleibt bis zur Antwort
		await expect(bp.locator('.hl[data-line="rir"]')).toBeVisible();
		await expect(bp.getByRole('radiogroup', { name: /Wiederholungen in Reserve, Satz 1/ })).toBeVisible();
		await expect(page.locator('.then b')).toHaveText(/^B\sLatzug/);
		await expect(page.locator('.then .nopause')).toHaveText('· ohne Pause'); // E5: eine Zeile „Danach …“
		const toast = page.locator('[data-undo-toast]');
		await expect(toast).toContainText(/Satz 1( von \d| ·)/);
		// der Hinweis liegt nie auf der Reserve-Frage
		await expect.poll(async () => { const [h, q] = await Promise.all([toast.boundingBox(), bp.locator('.rir').boundingBox()]); return h.y + h.height <= q.y || h.y >= q.y + q.height; }).toBe(true);
		await bp.getByRole('radio', { name: '2 in Reserve' }).click();
		// danach wechselt der Reiter zur nächsten Übung, deren Satz 1 dran ist
		await expect(tabs.nth(1)).toHaveAttribute('aria-pressed', 'true');
		await expect(lz.locator('.set.next')).toHaveAttribute('aria-label', /^Satz 1/);
		const [t, n] = await Promise.all([toast.boundingBox(), lz.locator('.set.next').boundingBox()]);
		expect(t.y + t.height <= n.y || t.y >= n.y + n.height).toBe(true);
		expect(await bottom(lz.locator('.setrow'))).toBeLessThanOrEqual(await top(nav));
		// Reiter zurück: der erfasste Satz zeigt nur Werte
		await tabs.first().click();
		await expect(bp.locator('.set[data-set$=":0"] .sv')).toHaveText(/^60 ×\s\d+$/);
	});
}

test('Bild am Namen und Menü ⋯: Anleitung, Verlauf und Notiz, Scheiben und Gewicht; „+“ mit Aufwärm- und Drop-Satz', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	const bp = item(page, 'Beinpresse');
	// Bild am Namen öffnet die Anleitung (Prüfung 18. 12. 2026, E11: Name „Anleitung: …“ wie im Menü ⋯)
	const thumb = page.locator('section.step .thead').getByRole('button', { name: /^Anleitung: Beinpresse – / });
	await expect(thumb).toBeVisible();
	await thumb.click();
	await expect(page.getByRole('dialog', { name: 'Beinpresse' }).getByRole('tab', { name: 'Anleitung' })).toHaveAttribute('aria-selected', 'true');
	await page.keyboard.press('Escape');
	await expect(page.locator('[role=dialog][data-state=open]')).toHaveCount(0);
	await cardMenu(page, 'Beinpresse', 'Anleitung: Beinpresse');
	await expect(page.getByRole('dialog', { name: 'Beinpresse' }).getByRole('heading', { name: 'So geht’s' })).toBeVisible();
	await page.keyboard.press('Escape');
	// L-Z01 (B4): Scheiben und Gewichtsschritt im eigenen Sheet „Gewicht: <Übung>“
	await cardMenu(page, 'Beinpresse', 'Scheiben und Gewicht');
	const gear = page.getByRole('dialog', { name: 'Gewicht: Beinpresse' });
	await expect(gear.getByText('Kleinster Gewichtsschritt')).toBeInViewport();
	await gear.getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);

	// Aufwärm-/Drop-Satz im Menü ⋯ (ruhige Einheit 18. 12. 2026): unter 20 kg vor dem ersten Satz steht statt des Knopfs der Grund
	await page.fill('[aria-label="Gewicht Beinpresse"]', '10');
	let menu = await openMore(page, 'Beinpresse');
	await expect(menu.getByRole('button', { name: 'Aufwärm-/Drop-Satz zu Beinpresse' })).toHaveCount(0);
	await expect(menu.locator('.why:not(.bhint)')).toHaveText('Aufwärmsätze: ab 20 kg im Gewichtsfeld. Drop-Satz: nach dem ersten Satz.');
	await expect(menu.getByRole('button', { name: 'Übung tauschen: Alternative für Beinpresse' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(menu).toHaveCount(0);
	await page.waitForFunction(() => !document.body.style.overflow);
	// ab 20 kg: Sheet mit Aufwärmsätzen, der gesperrte Drop-Satz nennt seinen Grund voll lesbar
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	menu = await openMore(page, 'Beinpresse');
	await menu.getByRole('button', { name: 'Aufwärm-/Drop-Satz zu Beinpresse' }).click();
	const plus = page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' });
	await expect(plus.getByRole('button', { name: /^Drop-Satz/ })).toBeDisabled();
	await expect(plus).toContainText('nach dem ersten Satz');
	expect(await plus.getByRole('button', { name: /^Drop-Satz/ }).evaluate((b) => getComputedStyle(b).opacity)).toBe('1');
	// Auswahlzeilen mit Untertitel mindestens --row-min-sub (52 px, N1; Korrektur B2, B26)
	for (const name of [/^Aufwärmsätze/, /^Drop-Satz/]) expect(Math.round((await plus.getByRole('button', { name }).boundingBox()).height)).toBeGreaterThanOrEqual(52); // Subpixel: 51,9999 ist 52
	await plus.getByRole('button', { name: 'Schließen' }).click();
	await expect(plus).toHaveCount(0);
	await page.waitForFunction(() => !document.body.style.overflow);
	await plusMenu(page, 'Beinpresse', 'Aufwärmsätze');
	await expect(bp.getByRole('button', { name: /^Aufw\. 1: Aufwärmsatz 1 Beinpresse, 30\skg × 10/ })).toBeVisible();
	await bp.locator('.set[data-set$=":0"]').click();
	await bp.getByRole('radio', { name: '2 in Reserve' }).click();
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
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	// Latzug schließt die Runde: Pausen-Panel und Hinweis liegen über dem Satz – „Ändern“ steht im Hinweis selbst
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '');
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	const toast = page.locator('[data-undo-toast]');
	await expect(toast).toContainText('Satz 1 ohne Gewicht erfasst');
	await toast.getByRole('button', { name: 'Ändern' }).click();
	await expect(page.getByRole('dialog', { name: /Satz 1/ })).toBeVisible();
});

for (const [kind, word, full] of [['avoid', 'Meiden', 'Meiden (Schulter)'], ['ask', 'Klären', /mit Behandlungsteam klären/]]) {
	test(`${word} als Schild in der Planzeile: Satzraster bleibt bei 390 px über der Navigation`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
		await page.setViewportSize({ width: 390, height: 844 });
		const restrictions = [{ area: 'schulter', side: '', kind: 'op', avoid: kind === 'avoid' ? ['overhead'] : [], ask: kind === 'ask' ? ['overhead'] : [] }];
		const preset = presetRoutines();
		preset.user.coach = { v: 1, restrictions };
		await mockApi(page, { preset });
		await login(page);
		await startRoutine(page);
		await goToStep(page, 'Latzug');
		const lz = item(page, 'Latzug');
		const flag = lz.locator('.exflag');
		// ruhige Einheit (18. 12. 2026): nur das Schild, das Wort steht im Namen und in der Blase (nie versteckt)
		await expect(flag).toHaveText('');
		await expect(flag).toHaveAccessibleName(new RegExp(`^${word}`));
		// Schild am Ende der Planzeile (einzeilig), die Karte wird nicht höher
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
	await expect(card.locator('.plan')).toContainText('Satz 1 von 2 · 30 s halten je Seite');
	// Block-Hinweis als letzte Zeile im ⋯ (Skizze komplett-05, Lukas 18. 12. 2026), ohne den Satz zur Übung
	await expect(page.locator('section.step .bhint')).toHaveCount(0);
	let menu = await openMore(page, 'Seitstütz');
	await expect(menu.locator('.bhint')).toContainText(/^Kraft: /);
	await expect(menu.locator('.bhint')).not.toContainText('Seitstütz');
	await page.keyboard.press('Escape');
	await page.waitForFunction(() => !document.body.style.overflow);
	// auch im ersten Schritt des Blocks
	await goToStep(page, 'Beinpresse');
	menu = await openMore(page, 'Beinpresse');
	await expect(menu.locator('.bhint')).not.toContainText('je Seite');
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
	await expect(bar.getByRole('button', { name: 'Speichern', exact: true })).toBeInViewport();
	await expect(bar.getByRole('button', { name: 'Zurück zur Einheit' })).toBeInViewport();
	await expect(page.locator('.fin details[open]')).toHaveCount(0);
	// Regler mit Vorschlag (19. 12. 2026): ohne Reserve-Angaben kein Vorschlag, leer bis zur Wahl
	await expect(page.locator('.fin .effort')).toContainText('Noch offen.');
	await setEffort(page, 7);
	await expect(page.locator('.fin .ef-val')).toContainText('7');
	await expect(effortSlider(page)).toHaveAttribute('aria-valuetext', /^Anstrengung 7\/10 · /);
	// Anstrengung vor Schulter
	expect(await top(page.locator('.fin .effort'))).toBeLessThan(await top(page.locator('.fin .shoulder')));
	// Dezimalminuten: Kennzahl ganzzahlig, im Teaser mit Komma
	const z2 = await openPart(page, 'Ausdauer');
	await page.getByLabel('Ausdauer-Minuten').fill('12,5');
	await expect(page.locator('.fin .kpis')).toContainText('Ausdauer 13 min');
	await expect(z2.locator('summary')).toContainText('12,5 min');
	await page.locator('.fin summary', { hasText: 'Notiz' }).click();
	await page.getByLabel('Notiz zur Einheit').fill('Alles gut');
	await expect(bar.getByRole('button', { name: 'Speichern', exact: true })).toBeInViewport();
	await expect(page.locator('.fin summary', { hasText: 'Notiz' })).toContainText('Alles gut');
});
