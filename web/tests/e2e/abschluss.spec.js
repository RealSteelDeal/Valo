// Abschluss leichter (19. 12. 2026, Lukas: B, S1, E1, F1, Schulter nur mit Schulter im Profil)
import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining, goToStep, saveSession, effortSlider, shoulderSlider, openNoteMore } from '../helpers/mock-api.js';

test('Fotostreifen nur auf Schritt 1, nicht ab Schritt 2; entfällt, wenn er den Start-Knopf verdrängt', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 1000 }); // hoch genug: Streifen und Start-Knopf passen
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	const band = page.getByTestId('start-photo');
	await expect(band).toBeVisible();
	await expect(band).toContainText(/Schritt 1 von \d+/);
	await expect(band.locator('img')).toHaveAttribute('alt', '');
	await expect(page.getByTestId('head-photo')).toHaveCount(0); // Streifen passt: kein zweites Foto im Kopf
	await goToStep(page, 'Beinpresse');
	await expect(band).toHaveCount(0);
});

test('Fotostreifen entfällt bei 390 × 844, wenn der Aufwärm-Schritt den Platz für „Start“ braucht', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await expect(page.locator('section.step button.go')).toBeInViewport({ ratio: 1 });
	await expect(page.getByTestId('start-photo')).toHaveCount(0);
	// Lukas 19. 12. 2026: dann liegt das Foto hinter der Kopfzeile, Name, Zeit und ✕ bleiben bedienbar
	const head = page.getByTestId('head-photo');
	await expect(head.locator('img')).toHaveAttribute('alt', '');
	await expect(page.locator('header.bar').getByRole('button', { name: 'Beenden' })).toBeVisible();
	await page.locator('header.bar').getByRole('button', { name: 'Beenden' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await goToStep(page, 'Beinpresse');
	await expect(head).toHaveCount(0);
});

test('Regler: Tipp setzt den Wert, Ziehen folgt dem Finger, leer per Tastatur gleich der kleinste Wert', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await expect(page.locator('[data-slot=sheet-overlay]')).toHaveCount(0); // Sheet „Einheit beenden?“ ist zu
	const area = page.locator('.fin .shoulder .ss-area');
	await area.evaluate((el) => el.scrollIntoView({ block: 'center' }));
	const r = await area.boundingBox();
	const xAt = (v) => r.x + 22 + ((r.width - 44) * v) / 10;
	// Tipp
	await page.mouse.click(xAt(7), r.y + r.height / 2);
	await expect(shoulderSlider(page)).toHaveAttribute('aria-valuetext', 'Schulter 7');
	// Ziehen
	await page.mouse.move(xAt(7), r.y + r.height / 2);
	await page.mouse.down();
	await page.mouse.move(xAt(5), r.y + r.height / 2, { steps: 6 });
	await page.mouse.move(xAt(2), r.y + r.height / 2, { steps: 6 });
	await page.mouse.up();
	await expect(shoulderSlider(page)).toHaveAttribute('aria-valuetext', 'Schulter 2');
	// Wert entfernen, dann per Tastatur: Pos1 wählt 0 (am Anfang des Felds löst der Browser kein input aus)
	await page.locator('.fin .shoulder').getByRole('button', { name: 'Wert entfernen' }).click();
	await expect(shoulderSlider(page)).toHaveAttribute('aria-valuetext', 'Noch nicht angegeben');
	await shoulderSlider(page).focus();
	await page.keyboard.press('Home');
	await expect(shoulderSlider(page)).toHaveAttribute('aria-valuetext', 'Schulter 0');
	// Anstrengung: Name ist die sichtbare Frage
	await expect(effortSlider(page)).toHaveCount(1);
});

test('Ohne Schulter-Einschränkung im Profil keine Schulter-Frage; gespeichert als nicht angegeben', async ({ page }) => {
	const db = await mockApi(page);
	db.user.coach = { v: 1, restrictions: [] };
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await expect(page.locator('.fin .effort')).toBeVisible();
	await expect(page.locator('.fin .shoulder')).toHaveCount(0);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ shoulder: 0, shoulder_none: true });
});

test('Foto wechselt nach jeder Einheit: Schritt 1 und Zusammenfassung zeigen dasselbe, danach ist das nächste dran', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 1000 });
	const db = await mockApi(page);
	db.user.profile = { sex: 'm' };
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-photo-turn', '2'));
	await startRoutine(page);
	const band = page.getByTestId('start-photo').locator('img');
	await expect(band).toHaveAttribute('src', /\/fotos\/hero_kraft_m_3\.webp\?v=/);
	const src = await band.getAttribute('src');
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('main.done .sumphoto img')).toHaveAttribute('src', src);
	expect(await page.evaluate(() => localStorage.getItem('tl-photo-turn'))).toBe('3');
});

// Test-Lücke EINHEIT-15: iOS verwirft die Seite im Hintergrund auch mitten im Abschluss
test('Neu laden mitten im Abschluss: Ansicht, Anstrengung, Schulter und Notiz bleiben, gespeichert wird genau einmal', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await effortSlider(page).focus();
	await page.keyboard.press('Home');
	for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
	await shoulderSlider(page).focus();
	await page.keyboard.press('Home');
	const effort = await effortSlider(page).getAttribute('aria-valuetext');
	await openNoteMore(page);
	await page.locator('.fin textarea').fill('Rücken zieht ein wenig');
	await page.reload();
	await expect(page.locator('.fin .effort')).toBeVisible();
	await expect(effortSlider(page)).toHaveAttribute('aria-valuetext', effort);
	await expect(shoulderSlider(page)).toHaveAttribute('aria-valuetext', 'Schulter 0');
	await expect(page.locator('.fin textarea')).toHaveValue('Rücken zieht ein wenig');
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ note: 'Rücken zieht ein wenig', shoulder: 0 });
	await page.reload();
	expect(db.sessions.length).toBe(1);
});
