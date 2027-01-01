import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, presetRoutines, startRoutine, startEditing, pickerFilter, cardMenu } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

// Übungsbild: bei Bildfolgen liegen alle Bilder übereinander, sichtbar ist die Ebene `.layer.on` (seit 18. 12. 2026)
const SHOWN = ':is(.layer.on > svg, :scope > svg)';

// Erfassungsarten und Übungs-Picker über eine Preset-Routine (Format 2) mit eigenen Übungen.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const PLANK2 = 'xplank2ab.u.u1';
const own = (o) => ({ user: 'u1', hint: '', help: null, alternatives: [], archived: false, ...o });
const ownExercises = () => [
	own({ id: 'own_plank2', key: PLANK2, name: 'Plank 2', kind: 'kraft', muscles: ['bauch'], tracking: 'time' }),
	own({ id: 'own_old', key: 'xaltalt1.u.u1', name: 'Alte Kabelübung', kind: 'kraft', muscles: ['bauch'], tracking: 'weight_reps', archived: true })
];
const card = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });

/** Kraft-Routine mit „Plank 2“ als eigener Übung am Ende des Kraftblocks. */
function preset() {
	const p = presetRoutines();
	const kraft = p.templates.find((t) => t.id === 'own_gk').blocks.find((b) => b.id === 'kraft');
	kraft.items.push({ id: 'kraft-plank2', exercise: PLANK2, group: '', sets: 2, reps: '30–45', rest: 60 });
	return { ...p, exercises: ownExercises() };
}

async function startWithPlank(page) {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Plank 2');
	return db;
}

test('Zeit-Übung: Sekunden erfassen, Stoppuhr übernimmt die gehaltene Zeit, gespeichert als seconds', async ({ page }) => {
	const db = await startWithPlank(page);
	const plank = card(page, 'Plank 2');
	await expect(plank.locator('.plan')).toContainText('Satz 1 von 2 · 30–\u206045 s halten');
	await expect(plank.getByLabel('Sekunden Plank 2', { exact: true })).toHaveValue('30');
	await expect(plank.getByLabel('Gewicht Plank 2', { exact: true })).toHaveCount(0); // kein kg-Feld ohne „+ Gewicht“

	await plank.getByLabel('Sekunden Plank 2', { exact: true }).fill('40');
	await plank.locator('.set[data-set$=":0"]').click();
	await expect(plank.locator('.set[data-set$=":0"]')).toContainText('40 s');

	await plank.getByRole('button', { name: 'Start: Stoppuhr Plank 2' }).click();
	await expect(plank.getByRole('button', { name: /Stopp: Stoppuhr Plank 2 stoppen und übernehmen$/ })).toContainText(/0:0[1-9]/, { timeout: 4000 });
	await page.waitForTimeout(1200);
	await plank.getByRole('button', { name: /Stopp: Stoppuhr Plank 2 stoppen und übernehmen$/ }).click();
	const held = Number(await plank.getByLabel('Sekunden Plank 2', { exact: true }).inputValue());
	expect(held).toBeGreaterThanOrEqual(2);
	expect(held).toBeLessThan(15);

	await plank.getByRole('button', { name: 'Gewicht', exact: true }).click();
	await plank.getByLabel('Zusatzgewicht Plank 2', { exact: true }).fill('5');
	await plank.locator('.set[data-set$=":1"]').click();
	await expect(plank.locator('.set[data-set$=":1"]')).toContainText(`${held} s + 5 kg`);

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.set_logs.length).toBe(2);
	expect(db.set_logs[0]).toMatchObject({ exercise: 'own_plank2', set_no: 1, seconds: 40, reps: 0, kg: 0 });
	expect(db.set_logs[1]).toMatchObject({ exercise: 'own_plank2', set_no: 2, seconds: held, reps: 0, kg: 5 });
	expect(db.sessions[0]).toMatchObject({ title: 'Ganzkörper · Kraft', template: 'own_gk', phase: '' });
});

test('Picker: archivierte Übung fehlt, Filter nach Muskelgruppe, eigene Übung markiert', async ({ page }) => {
	await startWithPlank(page);
	await goToStep(page, 'Brustpresse');
	await cardMenu(page, 'Brustpresse Maschine', /Alternative für Brustpresse Maschine/);
	await page.getByRole('dialog', { name: /^Statt Brustpresse Maschine/ }).getByRole('button', { name: 'Andere Übung suchen' }).click();
	const sheet = page.getByRole('dialog', { name: /^Statt Brustpresse Maschine/ });
	await expect(sheet.locator('section.psec').first()).toHaveAttribute('aria-label', 'Alternativen zu Brustpresse Maschine, neutraler Griff');
	await expect(sheet).not.toContainText('Alte Kabelübung');
	await sheet.getByLabel('Übung suchen').fill('Kabel');
	await expect(sheet).not.toContainText('Alte Kabelübung');

	await sheet.getByLabel('Übung suchen').fill('');
	await pickerFilter(sheet, 'Muskelgruppe', 'Rumpf');
	const rows = sheet.locator('li.prow');
	await expect(rows.filter({ hasText: 'Plank 2' })).toHaveCount(1);
	await expect(rows.filter({ hasText: 'Plank 2' })).toContainText('Eigene');
	await expect(rows.filter({ hasText: 'Unterarmstütz (Plank)' })).toHaveCount(1);
	await expect(rows.filter({ hasText: 'Beinpresse' })).toHaveCount(0);
	await expect(rows.filter({ hasText: 'Bizeps' })).toHaveCount(0);

	// Anleitung im selben Sheet, dann übernehmen: Erfassung wechselt auf Zeit
	await rows.filter({ hasText: 'Unterarmstütz (Plank)' }).getByRole('button', { name: /^Anleitung: / }).click();
	await expect(sheet).toContainText('Haltezeit in Sekunden');
	// Hauptaktion fest unten: ohne Scrollen sichtbar, obwohl Bild und Hilfetext höher sind als das Sheet
	await expect(sheet.locator('.stage').locator(SHOWN)).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Diese Übung nehmen' })).toBeInViewport();
	await sheet.getByRole('button', { name: 'Diese Übung nehmen' }).click();
	const swapped = card(page, 'Unterarmstütz (Plank)');
	await expect(swapped.locator('.swapped')).toHaveText(/statt Brustpresse/);
	await expect(swapped.getByLabel('Sekunden Unterarmstütz (Plank)', { exact: true })).toBeVisible();
	// Wdh-Bereich der Brustpresse gilt nicht für Sekunden: Standard 30–45 s, vorbelegt mit 30
	await expect(swapped.locator('.plan')).toContainText('30–\u206045 s halten');
	await expect(swapped.getByLabel('Sekunden Unterarmstütz (Plank)', { exact: true })).toHaveValue('30');
});

test('Bearbeiten: Übung über den Picker hinzufügen, Sekunden statt Wiederholungen', async ({ page }) => {
	const gk = seed.templates.find((t) => t.key === 'gk');
	const db = await mockApi(page, { preset: {
		exercises: ownExercises(),
		sessions: [{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-23T16:05:00.000Z', duration_min: 60, shoulder: 1, client_id: 'c1' }],
		set_logs: [],
		cardio_logs: []
	} });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	await startEditing(page);
	await page.getByRole('button', { name: 'Übung hinzufügen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Übungen hinzufügen' });
	await sheet.getByLabel('Übung suchen').fill('plank');
	await sheet.locator('button.pick', { hasText: 'Plank 2' }).click();
	await sheet.locator('button.pick', { hasText: 'Unterarmstütz' }).click();
	await sheet.getByRole('button', { name: '2 Übungen hinzufügen' }).click();
	await expect(sheet).toHaveCount(0);

	// L-E24 (C4): Sätze als Kacheln, Werte im Sheet „Satz 1 ändern“ – bei Zeit-Übungen Sekunden statt Wiederholungen
	const setSheet = async (name, sec) => {
		await page.getByRole('button', { name: new RegExp(`^Satz 1 · [^:]+: ändern, ${name.replace(/[()]/g, '\\$&')}$`) }).click();
		const d = page.getByRole('dialog', { name: 'Satz 1 ändern' });
		await expect(d.getByLabel('Wiederholungen Satz 1 ändern', { exact: true })).toHaveCount(0);
		await d.getByLabel('Sekunden Satz 1 ändern', { exact: true }).fill(sec);
		await d.getByRole('button', { name: 'Fertig' }).click();
		return d;
	};
	await expect(await setSheet('Plank 2', '45')).toHaveCount(0);
	// 0 s weist das Sheet mit Feld und Bereich ab und bleibt offen (früher erst „Bitte prüfen“ beim Speichern)
	const d = await setSheet('Unterarmstütz (Plank)', '0');
	await expect(d.getByText('Sekunden 1–')).toBeVisible();
	await d.getByLabel('Sekunden Satz 1 ändern', { exact: true }).fill('30');
	await d.getByRole('button', { name: 'Fertig' }).click();
	await expect(d).toHaveCount(0);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	const created = db.batches[0].filter((r) => /set_logs/.test(r.url)).map((r) => r.body);
	expect(created).toEqual([
		expect.objectContaining({ exercise: 'own_plank2', set_no: 1, kg: 0, reps: 0, seconds: 45 }),
		expect.objectContaining({ exercise: seed.exercises.find((e) => e.key === 'plk').id, set_no: 1, kg: 0, reps: 0, seconds: 30 })
	]);
});

test('Neue Übung in drei Schritten: Name, Muskelgruppe, Gerät; „Drücken senkrecht“ wählt „Drücken über Kopf“ vor und warnt', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	const form = page.getByRole('dialog', { name: 'Neue Übung' });
	await expect(form.getByText('Schritt 1 von 3')).toBeVisible();
	// Schritt 1 ohne Name: Fehler am Feld, kein Weiterkommen
	await form.getByRole('button', { name: 'Weiter' }).click();
	await expect(form.getByText('Schritt 1 von 3')).toBeVisible();
	await expect(form.getByText('1 Angabe fehlt')).toBeVisible();
	await form.getByLabel('Name').fill('Seitheben am Kabel');
	await expect(form.locator('.warn')).toHaveCount(0); // der Name allein warnt nicht
	await form.getByRole('button', { name: 'Weiter' }).click();
	// Schritt 2: Kraft braucht eine Muskelgruppe
	await expect(form.getByText('Schritt 2 von 3')).toBeVisible();
	await form.getByRole('button', { name: 'Weiter' }).click();
	await expect(form.getByText('Muskelgruppe wählen')).toBeVisible();
	const groups = form.getByRole('radiogroup', { name: 'Welche Muskelgruppe?' });
	await groups.getByRole('radio', { name: 'Schultern' }).click();
	await expect(groups.getByRole('radio', { name: 'Schultern' })).toHaveAttribute('aria-checked', 'true');
	await form.getByRole('group', { name: 'Welcher Teil?' }).getByRole('button', { name: 'Schultern' }).click();
	// Zurück behält die Eingaben; es steht im Sheet-Kopf (M-05, Landkarte 19. 12. 2026), nicht im Fuß des Formulars
	await expect(form.getByRole('button', { name: 'Zurück' })).toHaveCount(1);
	await expect(form.locator('.bs-lead').getByRole('button', { name: 'Zurück' })).toBeVisible();
	await form.getByRole('button', { name: 'Zurück' }).click();
	await expect(form.getByLabel('Name')).toHaveValue('Seitheben am Kabel');
	await form.getByRole('button', { name: 'Weiter' }).click();
	await form.getByRole('button', { name: 'Weiter' }).click();
	// Schritt 3: Gerät, Rest vorbelegt unter „Genauer einstellen“ (L-S10: Schultern → Drücken senkrecht)
	await expect(form.getByText('Schritt 3 von 3')).toBeVisible();
	await expect(form.getByRole('button', { name: 'Anlegen' })).toBeVisible();
	await form.getByRole('group', { name: 'Womit? (optional)' }).getByRole('button', { name: 'Kabelzug' }).click();
	await form.locator('summary', { hasText: 'Genauer einstellen' }).click();
	await expect(form.getByRole('radiogroup', { name: 'Bewegung (Pflicht)' }).getByRole('radio', { name: 'Drücken senkrecht' })).toHaveAttribute('aria-checked', 'true');
	await form.getByRole('group', { name: 'Weitere Muskeln' }).getByRole('button', { name: 'Trizeps' }).click();
	const primary = form.getByRole('radiogroup', { name: 'Hauptmuskel' });
	await expect(primary.getByRole('radio', { name: 'Schultern' })).toHaveAttribute('aria-checked', 'true');
	const stress = form.getByRole('group', { name: 'Besondere Belastung (optional)' });
	await expect(stress.getByRole('button', { name: 'Drücken über Kopf' })).toHaveAttribute('aria-pressed', 'true');
	await expect(stress.getByRole('button', { name: /^Arm über Schulterhöhe/ })).toHaveAttribute('aria-pressed', 'true');
	await expect(form.locator('.warn')).toContainText('‚Drücken über Kopf‘ steht in der bisherigen Schulterregel unter ‚Meiden‘.'); // Bestandskonto ohne Entscheidung
	await form.getByRole('button', { name: 'Anlegen' }).click();
	await expect(form).toBeHidden();
	expect(db.exercises).toEqual([expect.objectContaining({ name: 'Seitheben am Kabel', kind: 'kraft', muscles: ['schultern', 'trizeps'], primary: 'schultern', pattern: 'druck_v', gear: ['kabel'], tracking: 'weight_reps', stress: expect.arrayContaining(['overhead_press']) })]);
	// Eigene Übung steht als erste Gruppe „Eigene“
	await expect(page.locator('section').first().getByRole('heading')).toContainText('Eigene');
	await expect(page.getByRole('button', { name: 'Seitheben am Kabel: Anleitung' })).toBeVisible();
});

test('S22 Katalog leer: Satz und Aktion wie in der Übungsauswahl, Name vorbelegt bzw. Filter zurücksetzen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Zzyzx');
	const empty = page.getByTestId('uebungen-leer');
	await expect(empty).toContainText('Keine Übung zu „Zzyzx“.');
	const create = empty.getByRole('button', { name: '„Zzyzx“ als eigene Übung anlegen' });
	await expect(create, 'Abstand zwischen Symbol und Text').toHaveCSS('column-gap', '8px');
	await create.click();
	const form = page.getByRole('dialog', { name: 'Neue Übung' });
	await expect(form.getByLabel('Name')).toHaveValue('Zzyzx');
	await page.keyboard.press('Escape');
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('');
	await page.getByRole('button', { name: 'Filter: Filter ändern' }).click();
	const sheet = page.getByRole('dialog', { name: 'Filter' });
	await sheet.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Dehnen' }).click();
	await sheet.getByRole('radiogroup', { name: 'Muskelgruppe' }).getByRole('radio', { name: 'Arme' }).click();
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await expect(page.getByRole('button', { name: 'Arme · Dehnen: Filter ändern' })).toBeVisible(); // Zustand am Knopf
	await expect(empty).toContainText('Keine Übung mit diesen Filtern.');
	await empty.getByRole('button', { name: 'Filter zurücksetzen' }).click();
	await expect(empty).toBeHidden();
	await expect(page.getByRole('button', { name: 'Filter: Filter ändern' })).toBeVisible();
});

test('Übungen | Muskelgruppen: Kachel öffnet die Gruppe, Zurück führt zu den Kacheln, Wahl bleibt am Gerät', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	// Liste: Abschnitte je Muskelgruppe mit Anzahl, Zeilen mit Bild
	await expect(page.getByRole('heading', { name: /^Brust/ })).toBeVisible();
	await expect(page.locator('button.row').first().locator('.tl-thumb').first()).toBeVisible();
	await page.getByRole('radio', { name: 'Muskelgruppen' }).click();
	const tiles = page.getByRole('list', { name: 'Muskelgruppen' });
	await expect(tiles.getByRole('button', { name: /^Brust: \d+ Übungen$/ })).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('tl-ex-view'))).toBe('gruppen');
	const rumpf = tiles.getByRole('button', { name: /^Rumpf: / });
	await rumpf.scrollIntoViewIfNeeded();
	await page.evaluate(() => window.scrollTo(0, 200));
	const y = await page.evaluate(() => window.scrollY);
	expect(y).toBeGreaterThan(0);
	await rumpf.click();
	await expect(page.getByRole('heading', { level: 1, name: 'Rumpf' })).toBeVisible();
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	await expect(page.getByRole('button', { name: /^Unterarmstütz \(Plank\): Anleitung/ })).toBeVisible();
	await expect(page.getByRole('heading', { name: /^Brust/ })).toHaveCount(0);
	await page.getByRole('button', { name: 'Zurück zu den Muskelgruppen' }).click();
	await expect(tiles).toBeVisible();
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y); // zurück an dieselbe Stelle
	await page.reload();
	await expect(page.getByRole('list', { name: 'Muskelgruppen' })).toBeVisible();
});

test('Katalog-Suche mit Art: Treffer der Art oben, übrige unter „Weitere Übungen“; Suche aus der Kachel geht über alle Gruppen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: 'Filter: Filter ändern' }).click();
	await page.getByRole('dialog', { name: 'Filter' }).getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Dehnen' }).click();
	await page.keyboard.press('Escape');
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('hüft');
	await expect(page.getByRole('heading', { level: 2, name: /^Dehnen/ })).toBeVisible();
	await expect(page.getByTestId('uebungen-weitere')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Filter: Filter ändern' })).toBeVisible(); // Art greift mit Suchtext nicht, der Knopf sagt es nicht
	// Kachel „Rumpf“, Suche nach einer Brust-Übung findet sie trotzdem
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('');
	await page.getByRole('button', { name: 'Dehnen: Filter ändern' }).click();
	await page.getByRole('dialog', { name: 'Filter' }).getByRole('button', { name: 'Filter zurücksetzen' }).click();
	await page.keyboard.press('Escape');
	await page.getByRole('radio', { name: 'Muskelgruppen' }).click();
	await page.getByRole('list', { name: 'Muskelgruppen' }).getByRole('button', { name: /^Rumpf: / }).click();
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Bankdrücken (Kurzhantel)');
	await expect(page.getByRole('button', { name: /^Bankdrücken \(Kurzhantel\): Anleitung/ })).toBeVisible();
});

test('Neue Übung: Schließen mit Eingaben fragt; Art zurück auf Kraft setzt die Erfassung zurück; Gruppenwechsel nimmt vorbelegte Belastung weg', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	const form = page.getByRole('dialog', { name: 'Neue Übung' });
	await form.getByLabel('Name').fill('Testdrücken');
	const kinds = form.getByRole('radiogroup', { name: /^Art/ });
	await kinds.getByRole('radio', { name: 'Dehnen' }).click();
	await kinds.getByRole('radio', { name: 'Kraft' }).click();
	await form.getByRole('button', { name: 'Weiter' }).click();
	const groups = form.getByRole('radiogroup', { name: 'Welche Muskelgruppe?' });
	await groups.getByRole('radio', { name: 'Schultern' }).click();
	await form.getByRole('button', { name: 'Weiter' }).click();
	await expect(form.getByText('Teil wählen')).toBeVisible();
	await form.getByRole('group', { name: 'Welcher Teil?' }).getByRole('button', { name: 'Schultern' }).click();
	await groups.getByRole('radio', { name: 'Brust' }).click();
	// Escape mit Eingaben: Rückfrage statt still verwerfen
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Weiter bearbeiten' })).toBeVisible();
	await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await form.getByRole('button', { name: 'Weiter' }).click();
	await form.getByRole('button', { name: 'Anlegen' }).click();
	await expect(form).toBeHidden();
	expect(db.exercises).toEqual([expect.objectContaining({ name: 'Testdrücken', muscles: ['brust'], pattern: 'druck_h', tracking: 'weight_reps', stress: [] })]);
});

// Landkarte 19. 12. 2026: Ein neuer Schritt beginnt am Anfang des Sheets – der Titel steht ganz da, auch wenn man im
// Schritt davor nach unten gescrollt hatte (vorher schob scrollIntoView das Formular an die Oberkante).
test('Neue Übung: Schrittwechsel zeigt den Sheet-Titel ganz', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 560 });
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	const form = page.getByRole('dialog', { name: 'Neue Übung' });
	await form.getByLabel('Name').fill('Rudern am Baum');
	await form.getByRole('button', { name: 'Weiter' }).click();
	await form.getByRole('radiogroup', { name: 'Welche Muskelgruppe?' }).getByRole('radio', { name: 'Rücken' }).click();
	await page.waitForTimeout(600); // Sheet eingeblendet
	await form.evaluate((el) => { el.scrollTop = el.scrollHeight; });
	expect(await form.evaluate((el) => el.scrollTop)).toBeGreaterThan(40);
	await form.getByRole('button', { name: 'Zurück' }).last().click();
	await expect(form.getByLabel('Name')).toBeVisible();
	expect(await form.evaluate((el) => el.scrollTop)).toBe(0);
	await expect(form.locator('.bs-title')).toBeInViewport({ ratio: 1 });
});

test('Zurück in einer Muskelgruppe schließt erst das offene Sheet, dann die Gruppe', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-ex-view', 'gruppen'));
	await page.goto('/plan/uebungen');
	await page.getByRole('list', { name: 'Muskelgruppen' }).getByRole('button', { name: /^Rücken: / }).click();
	const title = page.getByRole('heading', { level: 1, name: 'Rücken' });
	await expect(title).toBeVisible();
	await page.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(title).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('heading', { level: 1, name: 'Übungen' })).toBeVisible();
	await page.goBack();
	await expect(page).not.toHaveURL(/uebungen/);
});

// „Übung bearbeiten“ als Übersicht (Wahl Lukas 1. 1. 2027, Variante A)
const INCLINE = own({ id: 'own_sb', key: 'xschraeg1.u.u1', name: 'Schrägbank Test', kind: 'kraft', muscles: ['brust', 'trizeps'], primary: 'trizeps', pattern: 'druck_h', stress: [], tracking: 'weight_reps', gear: ['kurzhantel', 'bank'] });
async function openEdit(page, ex = INCLINE) {
	const db = await mockApi(page, { preset: { ...presetRoutines(), exercises: [ex] } });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: `${ex.name} bearbeiten` }).click();
	return { db, edit: page.getByRole('dialog', { name: 'Übung bearbeiten' }) };
}

test('Übung bearbeiten: Übersicht nennt jeden Wert, eine Zeile öffnet nur ihre Angabe, Speichern von dort', async ({ page }) => {
	const { db, edit } = await openEdit(page);
	const row = (name) => edit.getByRole('button', { name });
	await expect(row(/^Art ?: Kraft$/)).toBeVisible();
	await expect(row(/^Muskeln ?: Trizeps, Brust$/)).toBeVisible(); // Hauptmuskel zuerst
	await expect(row(/^Gerät ?: Kurzhantel, Hantelbank$/)).toBeVisible();
	await expect(row(/^Bewegung ?: Drücken waagrecht$/)).toBeVisible();
	await expect(row(/^Besondere Belastung ?: Keine$/)).toBeVisible();
	await expect(row(/^Hinweis und Ausführung ?: Keine Angabe$/)).toBeInViewport({ ratio: 1 });
	await expect(row('Speichern')).toHaveCount(0); // nichts geändert, nichts zu speichern

	await row(/^Gerät/).click();
	await expect(edit.getByLabel(/^Name/)).toHaveCount(0);
	await expect(edit.getByRole('heading', { name: 'Gerät: Schrägbank Test' })).toBeFocused();
	await row('Hantelbank').click();
	await expect(row('Speichern')).toBeInViewport({ ratio: 1 });
	await row('Zurück').click();
	await expect(row(/^Gerät ?: Kurzhantel$/)).toBeFocused();
	await expect(row('Speichern')).toBeVisible();

	await row(/^Muskeln/).click();
	await edit.getByRole('radio', { name: 'Brust' }).click();
	await row('Speichern').click();
	await expect(edit).toBeHidden();
	expect(db.exercises[0]).toMatchObject({ name: 'Schrägbank Test', gear: ['kurzhantel'], primary: 'brust', pattern: 'druck_h', tracking: 'weight_reps' });
});

test('Übung bearbeiten: fehlende Pflichtangabe öffnet ihre Zeile und ist in der Übersicht markiert; Schließen fragt nach', async ({ page }) => {
	const { db, edit } = await openEdit(page);
	await edit.getByRole('button', { name: /^Muskeln/ }).click();
	for (const m of ['Brust', 'Trizeps']) await edit.getByRole('button', { name: m, exact: true }).click();
	await edit.getByRole('button', { name: 'Zurück' }).click();
	await expect(edit.getByText('Angabe fehlt')).toHaveCount(0); // keine Fehlerfarbe vor dem ersten Versuch
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(edit.getByText('Mindestens einen Muskel wählen')).toBeVisible();
	await expect(edit.getByText('1 Angabe fehlt')).toBeVisible();
	await edit.getByRole('button', { name: 'Zurück' }).click();
	await expect(edit.getByRole('button', { name: /^Muskeln ?: Noch offen ?, Angabe fehlt/ })).toBeVisible();
	await edit.getByLabel(/^Name/).fill('');
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(edit.getByLabel(/^Name/)).toBeFocused();
	await page.getByRole('button', { name: 'Schließen' }).click();
	await expect(page.getByRole('button', { name: 'Weiter bearbeiten' })).toBeVisible();
	expect(db.exercises[0].muscles).toEqual(['brust', 'trizeps']);
});

test('Übung bearbeiten: Warnung zur Belastung steht in der Übersicht und in der Angabe, andere Art blendet Unpassendes aus', async ({ page }) => {
	const { edit } = await openEdit(page, { ...INCLINE, name: 'Überkopfdrücken Test' });
	const warn = edit.locator('.warn');
	await expect(warn).toBeVisible();
	await edit.getByRole('button', { name: /^Art/ }).click();
	await expect(warn).toBeVisible();
	await edit.getByRole('radio', { name: 'Ausdauer' }).click();
	await edit.getByRole('button', { name: 'Zurück' }).click();
	for (const r of [/^Gerät/, /^Bewegung/, /^Erfassung/]) await expect(edit.getByRole('button', { name: r })).toHaveCount(0);
});

test('Übung bearbeiten im Picker: Zurück führt von der Angabe zur Übersicht, dann mit Rückfrage zur Anleitung', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), exercises: [INCLINE] } });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await page.getByRole('button', { name: 'Übungen hinzufügen' }).last().click();
	await page.getByLabel('Übung suchen').fill('Schrägbank Test');
	await page.getByRole('button', { name: 'Anleitung: Schrägbank Test' }).click();
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	const edit = page.getByRole('dialog', { name: 'Übung bearbeiten' });
	await edit.getByRole('button', { name: /^Gerät/ }).click();
	await edit.getByRole('button', { name: 'Hantelbank' }).click();
	await edit.getByRole('button', { name: 'Zurück' }).click();
	await expect(edit.getByRole('button', { name: /^Gerät ?: Kurzhantel$/ })).toBeVisible();
	await edit.getByRole('button', { name: 'Zurück' }).click();
	await page.getByRole('button', { name: 'Änderungen verwerfen' }).click();
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();

	// aus einer Angabe geschlossen: die Auswahl beginnt beim nächsten Öffnen wieder mit der Liste
	await edit.getByRole('button', { name: /^Gerät/ }).click();
	await page.getByRole('button', { name: 'Schließen' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.getByRole('button', { name: 'Übungen hinzufügen' }).last().click();
	await expect(page.getByLabel('Übung suchen')).toBeVisible();
});

test('Übung bearbeiten: Dehnen auf Kraft belegt die Bewegung vor und nennt, was sich mitändert', async ({ page }) => {
	const { db, edit } = await openEdit(page, { ...INCLINE, kind: 'dehnen', pattern: 'dehnen', tracking: 'time', muscles: ['brust'], primary: 'brust' });
	await edit.getByRole('button', { name: /^Art/ }).click();
	await edit.getByRole('radio', { name: 'Kraft' }).click();
	await expect(edit.getByText(/Ändert auch Bewegung: Drücken waagrecht/)).toBeVisible();
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(edit).toBeHidden();
	expect(db.exercises[0]).toMatchObject({ kind: 'kraft', pattern: 'druck_h' });
});

test('Übung bearbeiten: Art nur ausprobiert ändert nichts; Altübung ohne Bewegung zeigt „Noch offen“; ohne Netz steht der Fehler am Knopf', async ({ page, context }) => {
	const { edit } = await openEdit(page, { ...INCLINE, pattern: '' });
	await expect(edit.getByRole('button', { name: /^Bewegung ?: Noch offen$/ })).toBeVisible();
	await edit.getByRole('button', { name: /^Art/ }).click();
	await edit.getByRole('radio', { name: 'Dehnen' }).click();
	await expect(edit.getByText(/Ändert auch Erfassung/)).toBeVisible();
	await edit.getByRole('radio', { name: 'Mobilität' }).click();
	await edit.getByRole('button', { name: 'Zurück' }).click();
	await expect(edit.getByRole('button', { name: /^Erfassung ?: Gewicht × Wdh$/ })).toBeVisible();
	await context.setOffline(true);
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(edit.getByText(/^Keine Verbindung – Änderung nicht gespeichert/)).toBeInViewport({ ratio: 1 });
	await context.setOffline(false);
});
