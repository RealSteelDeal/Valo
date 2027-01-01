import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, touchDrag } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const block = (page, name) => page.getByRole('article', { name: `Block ${name}`, exact: true });
const blockNames = (page) => page.locator('.sortlist.blocks > li .bname b').allTextContents();
const row = (page, name) => page.locator('.ibtn', { hasText: name });
const sheet = (page, name) => page.getByRole('dialog', { name, exact: true });
const settled = (page) => page.waitForFunction(() => !document.body.style.overflow && !document.querySelector('[role=dialog]'));

test('Neue Routine aus „Aufbau“: Blöcke, Cardio, Übungen, Supersatz, Sortieren, Dehnen – gespeichert im Format 2', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Neue Routine' }).click();
	const neu = sheet(page, 'Neue Routine');
	// Einfach 3.9: Standardvorlagen unter „Weitere Startpunkte“
	await neu.getByText('Weitere Startpunkte').click();
	await neu.getByRole('radio', { name: /Standard Kraft – Aufbau \(3 Sätze, Ausdauer 30\smin\)/ }).click();
	await neu.getByRole('button', { name: 'Anlegen' }).click();
	await expect(neu.getByText('Gib der Routine einen Namen.')).toBeVisible();
	await neu.getByLabel('Name').fill('Kraft B');
	await neu.getByRole('button', { name: 'Anlegen' }).click();
	await expect(page).toHaveURL(/\/plan\/routine\?id=/);
	expect(db.templates).toHaveLength(3);
	const id = db.templates[2].id;
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Kraft B');
	await expect(page.locator('.etitle small')).toContainText('Kraft · ca.');
	await page.getByLabel('Name der Routine').fill('Oberkörper B');
	await expect(page.getByRole('button', { name: 'Speichern' })).toBeVisible();

	// Block entfernen, zurückholen, wieder entfernen
	await page.getByRole('button', { name: 'Block Schulter-Vorbereitung bearbeiten' }).click();
	await sheet(page, 'Schulter-Vorbereitung').getByRole('button', { name: 'Block löschen' }).click();
	await expect(page.locator('.toast')).toContainText('Schulter-Vorbereitung entfernt');
	await expect(blockNames(page)).resolves.toEqual(['Aufwärmen', 'Kraft', 'Ausdauer']);
	await settled(page);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => blockNames(page)).toEqual(['Aufwärmen', 'Schulter-Vorbereitung', 'Kraft', 'Ausdauer']);
	await page.getByRole('button', { name: 'Block Schulter-Vorbereitung bearbeiten' }).click();
	await sheet(page, 'Schulter-Vorbereitung').getByRole('button', { name: 'Block löschen' }).click();
	await expect.poll(() => blockNames(page)).toEqual(['Aufwärmen', 'Kraft', 'Ausdauer']);
	await settled(page);
	// Duplizieren hat wie Entfernen ein Rückgängig (Landkarte 19. 12. 2026)
	await page.getByRole('button', { name: 'Block Ausdauer bearbeiten' }).click();
	await sheet(page, 'Ausdauer').getByRole('button', { name: 'Duplizieren' }).click();
	await expect(page.locator('.toast')).toContainText('Ausdauer dupliziert');
	await expect.poll(() => blockNames(page)).toEqual(['Aufwärmen', 'Kraft', 'Ausdauer', 'Ausdauer']);
	await settled(page);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => blockNames(page)).toEqual(['Aufwärmen', 'Kraft', 'Ausdauer']);

	// Aufwärmen: Rad, 100 W, 8 min
	await block(page, 'Aufwärmen').locator('.crow').click();
	const cardio = sheet(page, 'Ausdauer-Teil');
	await expect(cardio.getByRole('radio', { name: 'Aufwärmen' })).toHaveAttribute('aria-checked', 'true');
	await cardio.getByRole('radio', { name: 'Rad' }).click();
	await cardio.getByLabel('Watt').fill('100');
	await cardio.getByRole('button', { name: '−1: Dauer: 1 Minute weniger' }).click();
	await cardio.getByRole('button', { name: '−1: Dauer: 1 Minute weniger' }).click();
	await expect(cardio.getByRole('textbox', { name: 'Dauer' })).toHaveValue('8');
	await page.keyboard.press('Escape');
	await expect(block(page, 'Aufwärmen').locator('.crow')).toHaveText('Rad · 8 min · 100 W');
	await settled(page);

	// Ausdauer: 25 min Laufband gehen 5,5 km/h (kein Schalter „Zählt als Zone 2“ mehr: alle Cardio-Minuten zählen)
	await block(page, 'Ausdauer').locator('.crow').click();
	await cardio.getByRole('radio', { name: 'Laufband gehen' }).click();
	await cardio.getByLabel('km/h').fill('5,5');
	await cardio.getByRole('button', { name: '+5: Dauer: 5 Minuten mehr' }).click();
	await expect(cardio.getByRole('switch', { name: /Zone 2/ })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(block(page, 'Ausdauer').locator('.crow')).toHaveText('Laufband gehen · 25 min · 5,5 km/h');
	await settled(page);

	// Übung über die Suche hinzufügen
	await block(page, 'Kraft').getByRole('button', { name: 'Übungen hinzufügen' }).click();
	const picker = sheet(page, 'Übungen hinzufügen');
	await picker.getByLabel('Übung suchen').fill('Rud');
	await picker.getByRole('button', { name: /^Rudermaschine mit Brustpolster/ }).click();
	await picker.getByRole('button', { name: '1 Übung hinzufügen' }).click();
	await expect(block(page, 'Kraft').locator('.ibtn').last()).toContainText('Rudermaschine mit Brustpolster');
	await settled(page);

	// Supersatz lösen und wieder verbinden – im Sheet der Übung (Einfach 3.9: keine Knöpfe zwischen den Zeilen)
	await expect(page.getByRole('button', { name: /als Supersatz verbinden|Supersatz zwischen/ })).toHaveCount(0);
	await row(page, 'Beinpresse').click();
	const bpSheet = sheet(page, 'Beinpresse');
	const link = bpSheet.getByRole('switch', { name: /Mit nächster Übung verbinden \(Supersatz\)/ });
	await expect(link).toBeChecked();
	await link.uncheck();
	await expect(row(page, 'Beinpresse').locator('.letter')).toHaveCount(0);
	await link.check();
	await expect(block(page, 'Kraft').locator('.ibtn').first().locator('.letter')).toHaveText('A');
	await page.keyboard.press('Escape');
	await settled(page);

	// Sortieren erst nach „Sortieren“ (Verschlanken N22): vorher keine Griffe
	await expect(page.getByRole('button', { name: 'Kraft verschieben', exact: true })).toHaveCount(0);
	await page.getByRole('button', { name: 'Sortieren', exact: true }).click();
	await expect(page.getByText('Ziehen am Griff ändert die Reihenfolge.')).toBeVisible();

	// Block am Griff ziehen: Kraft nach oben
	await page.evaluate(() => scrollTo(0, 0));
	const grip = await page.getByRole('button', { name: 'Kraft verschieben', exact: true }).boundingBox();
	const top = await page.getByRole('button', { name: 'Aufwärmen verschieben', exact: true }).boundingBox();
	await touchDrag(page, { x: grip.x + 22, y: grip.y + 22, dy: top.y - grip.y - 30, steps: 12, ms: 400 });
	await expect.poll(() => blockNames(page)).toEqual(['Kraft', 'Aufwärmen', 'Ausdauer']);
	// … und per Tastatur zurück
	const g = page.getByRole('button', { name: 'Aufwärmen verschieben', exact: true });
	await g.focus();
	await page.keyboard.press('Space');
	await page.keyboard.press('ArrowUp');
	await expect(page.locator('.sortlist.blocks + .sr-live')).toHaveText('Aufwärmen, Position 1 von 3.');
	await page.keyboard.press('Space');
	await expect.poll(() => blockNames(page)).toEqual(['Aufwärmen', 'Kraft', 'Ausdauer']);

	// Block „Dehnen“ mit Hüftbeuger
	await page.getByRole('button', { name: 'Block hinzufügen', exact: true }).click();
	await sheet(page, 'Block hinzufügen').getByRole('button', { name: /^Dehnen/ }).click();
	await expect(picker.getByRole('button', { name: 'Dehnen: Filter ändern', exact: true })).toBeVisible();
	await picker.getByRole('button', { name: /^Hüftbeuger-Dehnung/ }).click();
	await picker.getByRole('button', { name: '1 Übung hinzufügen' }).click();
	await expect(block(page, 'Dehnen').locator('.ibtn')).toContainText('30 s');
	await settled(page);

	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Gespeichert · gilt ab der nächsten Einheit')).toBeVisible();
	const saved = db.templates.find((t) => t.id === id);
	expect(saved).toMatchObject({ name: 'Oberkörper B', kind: 'kraft', format: 2, user: 'u1', archived: false });
	expect(saved.blocks.map((b) => b.type)).toEqual(['cardio', 'sets', 'cardio', 'stretch']);
	expect(saved.blocks[0]).toMatchObject({ id: 'warm', cardio: { role: 'warm', zone2: false, activity: 'rad', watts: 100 }, items: [{ seconds: 480 }] });
	expect(saved.blocks[2]).toMatchObject({ id: 'cardio', cardio: { role: 'main', zone2: true, activity: 'laufband_gehen', speed_kmh: 5.5 }, items: [{ seconds: 1500 }] });
	const kraft = saved.blocks[1].items;
	expect(kraft.slice(0, 2).map((it) => [it.exercise, it.group, it.sets])).toEqual([['bp', 'A', 3], ['lz', 'A', 3]]);
	const hy = kraft.find((it) => it.exercise === 'hy');
	expect(kraft.at(-1)).toMatchObject({ exercise: 'rmb', sets: hy.sets, reps: hy.reps }); // Werte der vorigen Zeile
	expect(kraft.at(-1).group).toBeUndefined();
	expect(saved.blocks[3].items).toEqual([expect.objectContaining({ exercise: 'dh_hb', hold: 30, side: false, sets: 1 })]);
	expect(await page.evaluate((i) => localStorage.getItem(`tl-routine-draft:${i}`), id)).toBeNull();
	await expect(page.getByRole('button', { name: 'Speichern' })).toHaveCount(0);

	await page.goto('/plan');
	await expect(page.locator('.rcard', { hasText: 'Oberkörper B' })).toBeVisible();
});

test('Übung im Sheet: Sätze, Wdh, Pause, Prüfung am Feld, Entfernen mit Rückgängig', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await row(page, 'Beinpresse').click();
	const s = sheet(page, 'Beinpresse');
	await expect(s.getByText('direkt weiter zu Latzug, enger neutraler Griff – Pause nach dem Supersatz')).toBeVisible();
	await s.getByRole('button', { name: 'Sätze: 1 mehr' }).click();
	await s.getByLabel('von').fill('0');
	await expect(s.getByText('1–99')).toBeVisible();
	await s.getByLabel('von').fill('10');
	await page.keyboard.press('Escape');
	await expect(row(page, 'Beinpresse')).toContainText('3 × 10–\u206015 · direkt weiter');
	await settled(page);

	await row(page, 'Latzug').click();
	const l = sheet(page, 'Latzug, enger neutraler Griff');
	await l.getByRole('radio', { name: '120 s' }).click();
	await l.getByRole('button', { name: 'Entfernen' }).click();
	await expect(page.locator('.toast')).toContainText('Latzug, enger neutraler Griff entfernt');
	await expect(row(page, 'Latzug')).toHaveCount(0);
	await settled(page);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(row(page, 'Latzug')).toContainText('120 s Pause');

	await page.getByLabel('Name der Routine').fill('');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Bitte die markierten Felder prüfen.')).toBeVisible();
	await expect(page.getByLabel('Name der Routine')).toHaveAttribute('aria-invalid', 'true');
	await page.getByLabel('Name der Routine').fill('Kraft A');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText(/^Gespeichert · gilt ab der nächsten Einheit/)).toBeVisible();
	const items = db.templates.find((t) => t.id === 'own_gk').blocks.find((b) => b.type === 'sets').items;
	expect(items.slice(0, 2)).toMatchObject([{ exercise: 'bp', sets: 3, reps: '10–15', group: 'A' }, { exercise: 'lz', rest: 120, group: 'A' }]);
});

test('Entwurf übersteht Neuladen; offline ist Speichern gesperrt, der Entwurf bleibt', async ({ page, context }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await page.getByLabel('Name der Routine').fill('Kraft A neu');
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-routine-draft:own_gk'))?.form?.name)).toBe('Kraft A neu');
	await page.reload();
	await expect(page.getByText(/^Nicht gespeicherte Änderungen von heute, \d\d:\d\d$/)).toBeVisible();
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Ganzkörper · Kraft');
	await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Kraft A neu');

	await context.setOffline(true);
	await expect(page.getByText('Speichern geht nur mit Netz. Der Entwurf bleibt auf diesem Gerät.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Speichern' })).toBeDisabled();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-routine-draft:own_gk'))?.form?.name)).toBe('Kraft A neu');
	await context.setOffline(false);
	await expect(page.getByRole('button', { name: 'Speichern' })).toBeEnabled();
	await page.getByRole('button', { name: 'Zurück zum Plan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper · Kraft' }).locator('.draft')).toHaveText('Entwurf');
	await page.locator('.rcard', { hasText: 'Ganzkörper · Kraft' }).locator('.rlink').click();
	await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText(/^Gespeichert/)).toBeVisible();
	expect(db.templates.find((t) => t.id === 'own_gk').name).toBe('Kraft A neu');
	expect(await page.evaluate(() => localStorage.getItem('tl-routine-draft:own_gk'))).toBeNull();
});

test('Routine löschen auf /plan mit Rückgängig; alter Link /plan?v=gk öffnet den Editor', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan?v=gk');
	await expect(page).toHaveURL(/\/plan\/routine\?id=own_gk$/);
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Ganzkörper · Kraft');

	await page.goto('/plan');
	// Beide stehen im Wochenplan: keine Gruppe „Nicht im Wochenplan“, keine Griffe (Variante B, 20. 12. 2026)
	await expect(page.getByTestId('routines-unplanned')).toHaveCount(0);
	await page.getByRole('button', { name: 'Mehr zu Ausdauer' }).click();
	await sheet(page, 'Ausdauer').getByRole('button', { name: 'Löschen' }).click();
	// Steht im Wochenplan: Rückfrage im selben Sheet, Fokus auf „Abbrechen“ (S41)
	await expect(sheet(page, 'Routine löschen?').getByText('„Ausdauer“ steht im Wochenplan (Mi); diese Tage werden Ruhetage.')).toBeVisible();
	await expect(sheet(page, 'Routine löschen?').getByRole('button', { name: 'Abbrechen' })).toBeFocused();
	await sheet(page, 'Routine löschen?').getByRole('button', { name: 'Routine löschen' }).click();
	await expect(page.locator('.toast')).toContainText('Ausdauer gelöscht');
	await expect.poll(() => db.templates.find((t) => t.id === 'own_mi').archived).toBe(true);
	await expect.poll(() => db.user.notify.plan.map((e) => e.day)).toEqual([1, 5]);
	await expect(page.locator('.dbtn[aria-label*="– Mittwoch: frei"]')).toHaveCount(1);
	await expect(page.locator('#routinen .grip')).toHaveCount(0);
	await settled(page);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.templates.find((t) => t.id === 'own_mi').archived).toBe(false);
	await expect.poll(() => db.user.notify.plan.map((e) => e.day)).toEqual([1, 3, 5]);
	await expect(page.locator('.rcard').filter({ has: page.locator('.rtx b', { hasText: /^Ausdauer$/ }) })).toBeVisible();
});

for (const width of [390, 360]) {
	test(`Plan und Editor: Touch-Ziele ≥ 44 px, kein horizontaler Scroll bei ${width} px`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		const check = async (scope) => {
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			const small = await page.evaluate((sel) =>
				[...document.querySelectorAll(`${sel} button, ${sel} select, ${sel} input:not([type=checkbox]), ${sel} a, ${sel} label`)]
					.filter((el) => el.offsetParent && !el.closest('.sr-live'))
					.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
					.filter((r) => r.w < 44 || r.h < 44), scope);
			expect(small).toEqual([]);
		};
		await page.goto('/plan');
		await page.locator('.rcard').first().waitFor();
		await check('main');
		await page.locator('.dbtn[aria-label*="– Montag:"]').click(); // Tag-Sheet (L-S01)
		await page.getByTestId('day-sheet').waitFor();
		await check('[role=dialog]');
		await page.keyboard.press('Escape');
		await settled(page);

		await page.goto('/plan/routine?id=own_gk');
		await page.locator('.bcard').first().waitFor();
		await check('main');
		await block(page, 'Kraft').getByRole('button', { name: 'Übungen hinzufügen' }).click();
		await sheet(page, 'Übungen hinzufügen').waitFor();
		await check('[role=dialog]');
		await page.keyboard.press('Escape');
		await settled(page);
		await row(page, 'Beinpresse').click();
		await sheet(page, 'Beinpresse').waitFor();
		await check('[role=dialog]');
		await page.keyboard.press('Escape');
		await settled(page);
		await block(page, 'Aufwärmen').locator('.crow').click();
		await sheet(page, 'Ausdauer-Teil').waitFor();
		await check('[role=dialog]');
	});
}

test('Eigene Übung im Editor anlegen, auf „Übungen verwalten“ ändern und löschen (mit Rückgängig)', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await block(page, 'Kraft').getByRole('button', { name: 'Übungen hinzufügen' }).click();
	const picker = sheet(page, 'Übungen hinzufügen');
	await picker.getByLabel('Übung suchen').fill('Plank 2');
	await picker.getByRole('button', { name: '„Plank 2“ als eigene Übung anlegen' }).click();
	const form = sheet(page, 'Neue Übung');
	await expect(form.getByLabel('Name')).toHaveValue('Plank 2');
	await form.getByLabel('Name').fill('Dips am Barren');
	await expect(form.getByText('Achtung Schulter: Bei einer Schulter-Einschränkung diese Art Übung vorher mit dem Behandlungsteam klären.')).toBeVisible();
	await form.getByLabel('Name').fill('Plank 2');
	await expect(form.getByText(/Achtung Schulter/)).toHaveCount(0);
	// „Neue Übung“ in drei Schritten (18. 12. 2026); L-S10: ohne Muskelgruppe kein Weiter, Fokus auf die Wahl
	await form.getByRole('button', { name: 'Weiter' }).click();
	await form.getByRole('button', { name: 'Weiter' }).click();
	await expect(form.getByText('Muskelgruppe wählen')).toBeVisible();
	await expect(form.locator('.acts')).toContainText('1 Angabe fehlt');
	const groups = form.getByRole('radiogroup', { name: 'Welche Muskelgruppe?' });
	await expect(groups.getByRole('radio', { name: 'Brust' })).toBeFocused();
	await groups.getByRole('radio', { name: 'Rumpf' }).click();
	await form.getByRole('group', { name: 'Welcher Teil?' }).getByRole('button', { name: 'Bauch' }).click();
	await form.getByRole('button', { name: 'Weiter' }).click();
	await form.locator('summary', { hasText: 'Genauer einstellen' }).click();
	// aus der Muskelgruppe vorbelegt (G)
	await expect(form.getByRole('radiogroup', { name: 'Bewegung (Pflicht)' }).getByRole('radio', { name: 'Rumpf', exact: true })).toHaveAttribute('aria-checked', 'true');
	await form.getByRole('radio', { name: /^Zeit/ }).click();
	await form.getByRole('button', { name: 'Anlegen' }).click();
	await expect(picker.getByRole('button', { name: '1 Übung hinzufügen' })).toBeVisible();
	await picker.getByRole('button', { name: '1 Übung hinzufügen' }).click();
	await expect(row(page, 'Plank 2')).toContainText('s halten');
	expect(db.exercises).toEqual([expect.objectContaining({ name: 'Plank 2', kind: 'kraft', tracking: 'time', muscles: ['bauch'], primary: 'bauch', pattern: 'rumpf', stress: [], user: 'u1' })]);
	await settled(page);
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText(/^Gespeichert/)).toBeVisible();

	await page.goto('/plan');
	await page.getByRole('link', { name: 'Übungen verwalten' }).click();
	await expect(page).toHaveURL(/\/plan\/uebungen$/);
	const own = page.locator('.orow', { hasText: 'Plank 2' });
	await expect(own).toContainText('Wird in Ganzkörper · Kraft verwendet – bleibt dort, bis du sie tauschst.');
	await own.getByRole('button', { name: 'Plank 2 bearbeiten' }).click();
	const edit = sheet(page, 'Übung bearbeiten');
	await edit.getByRole('button', { name: /^Hinweis und Ausführung/ }).click();
	await edit.getByLabel('Hinweis (optional)').fill('Ellbogen unter den Schultern');
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(edit).toBeHidden();
	expect(db.exercises[0].hint).toBe('Ellbogen unter den Schultern');

	await own.getByRole('button', { name: 'Plank 2 löschen' }).click();
	await expect(page.locator('.toast')).toContainText('Plank 2 gelöscht');
	expect(db.exercises[0].archived).toBe(true);
	await expect(page.locator('.orow', { hasText: 'Plank 2' })).toHaveCount(0);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.exercises[0].archived).toBe(false);
	await expect(page.locator('.orow', { hasText: 'Plank 2' })).toBeVisible();

	// Katalog: nur lesen, Suche und Hilfe
	await page.getByLabel('Übung suchen').fill('hüftbeuger-dehnung');
	await expect(page.locator('li:not(.orow) > button.row')).toHaveCount(1);
	await page.getByRole('button', { name: /^Hüftbeuger-Dehnung.*: Anleitung/ }).click();
	await expect(page.getByRole('dialog', { name: /Hüftbeuger-Dehnung/ })).toBeVisible();
});

test('Neue Routine „Leer“: Editor mit leerem Zustand, am Server erst mit dem ersten Block', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Neue Routine' }).click();
	const neu = sheet(page, 'Neue Routine');
	// L-S09: Name zuerst, darunter „Beginnen mit“: „Leer“ (mit eigener Kraft-Routine vorgewählt), Kopie, Vorschlag A/B
	await expect(neu.getByLabel('Name')).toBeFocused();
	await expect(neu.getByRole('radio', { name: 'Leer' })).toHaveAttribute('aria-checked', 'true');
	await expect(neu.locator('.starts > [role=radio]')).toHaveText(['Leer', 'Kopie von Ganzkörper · Kraft', /^\s*Vorschlag: Ganzkörper A\/B \(2 Routinen\)/]);
	await expect(neu.getByRole('radio', { name: /Standard Ausdauer/ })).toBeHidden();
	await neu.getByRole('radio', { name: 'Leer' }).click();
	await neu.getByLabel('Name').fill('Kraft C');
	await expect(neu.getByRole('radio', { name: 'Leer' })).toHaveAttribute('aria-checked', 'true');
	await neu.getByRole('button', { name: 'Anlegen' }).click();
	await expect(page).toHaveURL(/\/plan\/routine\?id=neu$/);
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Kraft C');
	await expect(page.getByText('Diese Routine ist leer. Beginne zum Beispiel mit Aufwärmen.')).toBeVisible();
	// L-S18: keine Dauer im Kopf, Hauptaktion „Block hinzufügen“, „Speichern“ nur als Outline mit „Noch leer“
	await expect(page.locator('.etitle small')).toHaveText('Kraft');
	await expect(page.locator('main .primary')).toHaveText('Block hinzufügen');
	await expect(page.locator('.savebar')).toContainText('Noch leer');
	await expect(page.locator('.savebar .primary')).toHaveCount(0);
	expect(db.templates).toHaveLength(2);
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Füge mindestens einen Block hinzu.')).toBeVisible();
	expect(db.templates).toHaveLength(2);

	await page.locator('main').getByRole('button', { name: 'Block hinzufügen' }).click();
	await sheet(page, 'Block hinzufügen').getByRole('button', { name: /^Ausdauer/ }).click();
	await expect(block(page, 'Ausdauer')).toBeVisible();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText(/^Gespeichert · gilt ab der nächsten Einheit/)).toBeVisible();
	await expect(page).toHaveURL(/\/plan\/routine\?id=templates_own_\d+$/);
	expect(db.templates).toHaveLength(3);
	expect(db.templates[2]).toMatchObject({ name: 'Kraft C', kind: 'kraft', format: 2, blocks: [{ type: 'cardio', cardio: { role: 'main', zone2: true } }] });
	expect(await page.evaluate(() => localStorage.getItem('tl-routine-draft:neu'))).toBeNull();
});

test('Kopieren im Editor: leere Routine wird nicht an den Server geschickt', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Neue Routine' }).click();
	await sheet(page, 'Neue Routine').getByRole('radio', { name: 'Leer' }).click();
	await sheet(page, 'Neue Routine').getByLabel('Name').fill('Leer A');
	await sheet(page, 'Neue Routine').getByRole('button', { name: 'Anlegen' }).click();
	await expect(page.getByText('Diese Routine ist leer.', { exact: false })).toBeVisible();
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	await sheet(page, 'Leer A').getByRole('button', { name: 'Kopieren' }).click();
	await expect(page.locator('.toast')).toContainText('Erst die markierten Felder prüfen, dann kopieren');
	expect(db.templates).toHaveLength(2);
});

test('Rückgängig im Hinweis geht auch bei offenem Sheet (Supersatz durch „Nach unten“ aufgelöst)', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await row(page, 'Beinpresse').click();
	await sheet(page, 'Beinpresse').getByRole('button', { name: 'Nach unten' }).click();
	await expect(page.locator('.toast')).toContainText('Supersatz A aufgelöst');
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('.toast')).toHaveCount(0);
	await expect(page.getByRole('dialog')).toBeVisible();
	await expect(row(page, 'Beinpresse')).toContainText('direkt weiter');
	const names = await page.locator('.ibtn').allTextContents();
	expect(names.findIndex((t) => t.includes('Beinpresse'))).toBeLessThan(names.findIndex((t) => t.includes('Latzug')));
});

test('Entwurf: die letzte Eingabe direkt vor „Zurück“ bleibt erhalten', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Ganzkörper · Kraft');
	await page.getByLabel('Name der Routine').fill('Neu X');
	await page.getByRole('button', { name: 'Zurück zum Plan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	// Die Adresse wechselt vor dem Abbau der Seite, der den Entwurf schreibt
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-routine-draft:own_gk'))?.form?.name)).toBe('Neu X');
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper · Kraft' }).locator('.draft')).toHaveText('Entwurf');
});

test('Tab-Leiste auf /plan (eigener Tab) und /plan/uebungen (Tab der Herkunft hervorgehoben), nicht im Routineneditor; nichts darunter verdeckt', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
	const tab = (name) => nav.getByRole('link', { name, exact: true });
	const top = async () => (await nav.boundingBox()).y;
	// Letztes Element ganz nach unten gescrollt: liegt über der Leiste.
	const lastClear = async (loc) => {
		await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
		const b = await loc.boundingBox();
		expect(b.y + b.height).toBeLessThanOrEqual(await top());
	};

	await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect(nav).toBeVisible();
	await expect(tab('Plan')).toHaveAttribute('aria-current', 'page'); // eigener Tab (Verschlanken V20 b)
	await expect(nav.locator('[aria-current]')).toHaveCount(1);
	await lastClear(page.getByRole('link', { name: 'Übungen verwalten' }));

	// Rückgängig-Hinweis steht über der Leiste
	await page.getByRole('button', { name: 'Mehr zu Ausdauer' }).click();
	await sheet(page, 'Ausdauer').getByRole('button', { name: 'Löschen' }).click();
	await sheet(page, 'Routine löschen?').getByRole('button', { name: 'Routine löschen' }).click();
	await settled(page);
	const t = await page.locator('.toast').boundingBox();
	expect(t.y + t.height).toBeLessThanOrEqual(await top());
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();

	// Übungen verwalten: Unterseite mit Leiste, hervorgehoben bleibt „Plan“, die Seite, von der sie kommt
	await page.getByRole('link', { name: 'Übungen verwalten' }).click();
	await expect(page).toHaveURL(/\/plan\/uebungen$/);
	await expect(nav).toBeVisible();
	await expect(tab('Plan')).toHaveAttribute('aria-current', 'true');
	await lastClear(page.locator('main li').last());

	// Direkt geöffnet: ebenfalls „Plan“, der Eltern-Tab (S20); /plan selbst bleibt immer „Plan“
	await page.goto('/plan/uebungen');
	await expect(tab('Plan')).toHaveAttribute('aria-current', 'true');
	await expect(nav.locator('[aria-current]')).toHaveCount(1);
	await page.goto('/plan');
	await expect(tab('Plan')).toHaveAttribute('aria-current', 'page');

	await page.locator('.rcard', { hasText: 'Ganzkörper · Kraft' }).locator('.rlink').click();
	await expect(page).toHaveURL(/\/plan\/routine\?id=/);
	await expect(page.getByLabel('Name der Routine')).toBeVisible();
	await expect(nav).toHaveCount(0);
});

test('Blockhinweis bündig mit dem Blocknamen, auch im Modus „Sortieren“ (Korrektur B2, B40)', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	const cards = page.locator('article.bcard:has(.bhint)');
	await expect(cards.first()).toBeVisible();
	const aligned = () => cards.evaluateAll((els) => els.map((el) => Math.round(el.querySelector('.bhint').getBoundingClientRect().left - el.querySelector('.bname b').getBoundingClientRect().left)));
	expect((await aligned()).every((d) => Math.abs(d) <= 1)).toBe(true);
	await page.getByRole('button', { name: 'Sortieren', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Kraft verschieben', exact: true })).toBeVisible();
	expect((await aligned()).every((d) => Math.abs(d) <= 1)).toBe(true);
});

test('Editor: „Kopieren“ mit Rückgängig wie im Plan – Kopie archiviert, zurück zum Original (Landkarte 19. 12. 2026)', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	const orig = db.templates.find((t) => t.user);
	await page.goto(`/plan/routine?id=${orig.id}`);
	await expect(page.getByLabel('Name der Routine')).toHaveValue(orig.name);
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Kopieren' }).click();
	await expect(page.locator('.toast')).toContainText('Kopie angelegt');
	await expect(page.getByLabel('Name der Routine')).toHaveValue(`${orig.name} (Kopie)`);
	const copy = db.templates.find((t) => t.name === `${orig.name} (Kopie)`);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => copy.archived).toBe(true);
	await expect(page).toHaveURL(new RegExp(`id=${orig.id}$`));
	await expect(page.getByLabel('Name der Routine')).toHaveValue(orig.name);
});

test('Editor: „Kopieren“ – nach einer Eingabe in der Kopie nimmt Rückgängig nichts weg (Gegenprüfung 19. 12. 2026)', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	const orig = db.templates.find((t) => t.user);
	await page.goto(`/plan/routine?id=${orig.id}`);
	await expect(page.getByLabel('Name der Routine')).toHaveValue(orig.name);
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Kopieren' }).click();
	await expect(page.locator('.toast')).toContainText('Kopie angelegt');
	const copy = db.templates.find((t) => t.name === `${orig.name} (Kopie)`);
	await page.getByLabel('Name der Routine').fill('Meine Kopie');
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('.toast')).toContainText('Kopie schon geändert, sie bleibt.');
	expect(copy.archived).toBeFalsy();
	await expect(page).toHaveURL(new RegExp(`id=${copy.id}$`));
	await expect(page.getByLabel('Name der Routine')).toHaveValue('Meine Kopie');
});

// Code-Review 23. 12. 2026, SEITEN-05: anderswo geändert → vor dem Speichern fragen
test('Editor: auf einem anderen Gerät geändert – Speichern fragt, welcher Stand gilt', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	const name = page.getByLabel('Name der Routine');
	await name.fill('Mein Stand');
	const other = (n) => Object.assign(db.templates.find((t) => t.id === 'own_gk'), { name: n, updated: `2026-12-23 10:00:0${n.length % 10}.000Z` });
	other('Vom iPad');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByText('Diese Routine wurde inzwischen auf einem anderen Gerät geändert. Welcher Stand soll gelten?')).toBeVisible();
	expect(db.templates.find((t) => t.id === 'own_gk').name).toBe('Vom iPad');
	await page.getByRole('button', { name: 'Anderen Stand laden' }).click();
	await expect(name).toHaveValue('Vom iPad');
	await expect(page.getByRole('button', { name: 'Meinen Stand speichern' })).toHaveCount(0);

	await name.fill('Doch meiner');
	other('Vom iPad 2');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.getByRole('button', { name: 'Meinen Stand speichern' }).click();
	await expect(page.getByText(/^Gespeichert/)).toBeVisible();
	expect(db.templates.find((t) => t.id === 'own_gk').name).toBe('Doch meiner');
});

// 29. 12. 2026: Der Stand landete vorher still in der gelöschten Routine und war weg
test('Editor: auf einem anderen Gerät gelöscht – Speichern fragt, wiederherstellen oder verwerfen', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	const rec = () => db.templates.find((t) => t.id === 'own_gk');
	const name = page.getByLabel('Name der Routine');
	const save = page.getByRole('button', { name: 'Speichern', exact: true });
	const gone = page.getByText('Diese Routine wurde inzwischen auf einem anderen Gerät gelöscht.');
	await page.goto('/plan/routine?id=own_gk');
	const before = rec().name;
	await name.fill('Mein Stand');
	Object.assign(rec(), { archived: true, updated: '2026-12-29 10:00:00.000Z' });
	await save.click();
	await expect(gone).toBeVisible();
	expect(rec().name).toBe(before);
	await page.getByRole('button', { name: 'Routine wiederherstellen' }).click();
	await expect(page.getByText(/^Gespeichert/)).toBeVisible();
	expect(rec()).toMatchObject({ name: 'Mein Stand', archived: false });

	// erst „geändert“, vor der Antwort gelöscht: auch dann fragen
	await name.fill('Dritter Stand');
	Object.assign(rec(), { name: 'Vom iPad', updated: '2026-12-29 10:00:02.000Z' });
	await save.click();
	const mine = page.getByRole('button', { name: 'Meinen Stand speichern' });
	await expect(mine).toBeVisible();
	Object.assign(rec(), { archived: true, updated: '2026-12-29 10:00:03.000Z' });
	await mine.click();
	await expect(gone).toBeVisible();
	expect(rec().name).toBe('Vom iPad');
	await page.getByRole('button', { name: 'Routine wiederherstellen' }).click();
	await expect(page.getByText(/^Gespeichert/)).toBeVisible();

	await name.fill('Noch ein Stand');
	Object.assign(rec(), { archived: true, updated: '2026-12-29 10:00:04.000Z' });
	await save.click();
	await expect(gone).toBeVisible();
	await page.getByRole('button', { name: 'Änderungen verwerfen' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	expect(rec()).toMatchObject({ name: 'Dritter Stand', archived: true });
	expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('draft')))).toEqual([]);
});

// SEITEN-04: Bei schwachem Netz dauert das Speichern Sekunden; was währenddessen getippt wird, bleibt
test('Editor: während des Speicherns weitergetippt – Eingabe bleibt und lässt sich danach speichern', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	const own = () => db.templates.find((t) => t.id === 'own_gk').name;
	let release;
	const held = new Promise((r) => { release = r; });
	await page.route(/\/api\/collections\/templates\/records\/own_gk/, async (route) => {
		if (route.request().method() === 'PATCH') await held;
		await route.fallback();
	});
	const name = page.getByLabel('Name der Routine');
	const save = page.getByRole('button', { name: 'Speichern', exact: true });
	await name.fill('Erster Stand');
	const sent = page.waitForRequest((r) => r.method() === 'PATCH' && r.url().includes('own_gk'));
	await save.click();
	await sent;
	await name.fill('Zweiter Stand');
	release();
	await expect.poll(own).toBe('Erster Stand');
	await expect(page.getByText(/^Gespeichert/)).toBeVisible();
	await expect(name).toHaveValue('Zweiter Stand');
	await save.click();
	await expect.poll(own).toBe('Zweiter Stand');
});

// Test-Lücke BAUST-18, SEITEN-11: Die Liste ändert sich, während eine Zeile am Finger hängt
test('Block verschwindet während des Ziehens: nichts sortiert, nichts klebt, danach geht Ziehen wieder', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await expect.poll(() => blockNames(page)).toEqual(['Aufwärmen', 'Schulter-Vorbereitung', 'Kraft', 'Ausdauer']);
	await page.getByRole('button', { name: 'Block Schulter-Vorbereitung bearbeiten' }).click();
	await sheet(page, 'Schulter-Vorbereitung').getByRole('button', { name: 'Duplizieren' }).click();
	await expect.poll(async () => (await blockNames(page)).length).toBe(5);
	await settled(page);
	await page.getByRole('button', { name: 'Sortieren', exact: true }).click();
	const g = page.getByRole('button', { name: 'Aufwärmen verschieben', exact: true });
	await g.scrollIntoViewIfNeeded();
	const b = await g.boundingBox();
	const at = [b.x + b.width / 2, b.y + b.height / 2];
	await page.mouse.move(...at);
	await page.mouse.down();
	await page.mouse.move(at[0], at[1] + 90, { steps: 8 });
	await expect(page.locator('.sortlist.blocks .lifted')).toHaveCount(1);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).evaluate((el) => el.click());
	await expect.poll(() => blockNames(page)).toEqual(['Aufwärmen', 'Schulter-Vorbereitung', 'Kraft', 'Ausdauer']);
	await page.mouse.move(at[0], at[1] + 140, { steps: 4 });
	await page.mouse.up();
	await expect(page.locator('.sortlist.blocks .lifted')).toHaveCount(0);
	await expect(page.locator('.sortlist.blocks[data-dragging]')).toHaveCount(0);
	expect(await page.locator('.sortlist.blocks > li').evaluateAll((l) => l.map((e) => e.style.transform).join(''))).toBe('');
	expect(await blockNames(page)).toEqual(['Aufwärmen', 'Schulter-Vorbereitung', 'Kraft', 'Ausdauer']);
	await g.focus();
	await page.keyboard.press('Space');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Space');
	await expect.poll(() => blockNames(page)).toEqual(['Schulter-Vorbereitung', 'Aufwärmen', 'Kraft', 'Ausdauer']);
});

// Test-Lücke SEITEN-26 (SEITEN-03): gespeichert, aber das Nachladen des Katalogs scheitert
test('Routine gespeichert, Katalog lädt danach nicht: sie steht trotzdem im Plan', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.goto('/plan/routine?id=neu');
	await page.getByLabel('Name der Routine').fill('Abendrunde');
	await page.getByRole('button', { name: 'Block hinzufügen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: /^Ausdauer/ }).first().click();
	let broken = false;
	await page.route(/\/api\/collections\/(templates|exercises)\/records\?/, (route) => (broken && route.request().method() === 'GET' ? route.abort('connectionreset') : route.fallback()));
	page.on('request', (r) => { if (r.method() === 'POST' && /templates\/records/.test(r.url())) broken = true; });
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Gespeichert · gilt ab der nächsten Einheit')).toBeVisible();
	expect(db.templates.filter((t) => t.name === 'Abendrunde')).toHaveLength(1);
	await page.goto('/plan');
	await expect(page.getByText('Abendrunde', { exact: true }).first()).toBeVisible();
});
