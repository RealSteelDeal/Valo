import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, presetRoutines, startRoutine, startEditing } from '../helpers/mock-api.js';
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
	await expect(plank.locator('.plan')).toContainText('2 × 30–45 s halten');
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
	expect(db.sessions[0]).toMatchObject({ title: 'Ganzkörper · Krafttag', template: 'own_gk', phase: '' });
});

test('Picker: archivierte Übung fehlt, Filter nach Muskelgruppe, eigene Übung markiert', async ({ page }) => {
	await startWithPlank(page);
	await goToStep(page, 'Brustpresse');
	await card(page, 'Brustpresse Maschine').getByRole('button', { name: /Alternative für Brustpresse Maschine/ }).click();
	await page.getByRole('dialog', { name: /^Statt Brustpresse Maschine/ }).getByRole('button', { name: 'Andere Übung suchen' }).click();
	const sheet = page.getByRole('dialog', { name: /^Statt Brustpresse Maschine/ });
	await expect(sheet.locator('section.psec').first()).toHaveAttribute('aria-label', 'Alternativen zu Brustpresse Maschine, neutraler Griff');
	await expect(sheet).not.toContainText('Alte Kabelübung');
	await sheet.getByLabel('Übung suchen').fill('Kabel');
	await expect(sheet).not.toContainText('Alte Kabelübung');

	await sheet.getByLabel('Übung suchen').fill('');
	await sheet.getByRole('group', { name: 'Muskelgruppe' }).getByRole('button', { name: 'Rumpf' }).click();
	const rows = sheet.locator('li.prow');
	await expect(rows.filter({ hasText: 'Plank 2' })).toHaveCount(1);
	await expect(rows.filter({ hasText: 'Plank 2' })).toContainText('Eigene');
	await expect(rows.filter({ hasText: 'Unterarmstütz (Plank)' })).toHaveCount(1);
	await expect(rows.filter({ hasText: 'Beinpresse' })).toHaveCount(0);
	await expect(rows.filter({ hasText: 'Bizeps' })).toHaveCount(0);

	// Details im selben Sheet, dann übernehmen: Erfassung wechselt auf Zeit
	await rows.filter({ hasText: 'Unterarmstütz (Plank)' }).getByRole('button', { name: /Details zu/ }).click();
	await expect(sheet).toContainText('Erfassung: Zeit');
	// Hauptaktion fest unten: ohne Scrollen sichtbar, obwohl Bild und Hilfetext höher sind als das Sheet
	await expect(sheet.locator('.stage').locator(SHOWN)).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Diese Übung nehmen' })).toBeInViewport();
	await sheet.getByRole('button', { name: 'Diese Übung nehmen' }).click();
	const swapped = card(page, 'Unterarmstütz (Plank)');
	await expect(swapped.locator('.swapped')).toHaveText(/statt Brustpresse/);
	await expect(swapped.getByLabel('Sekunden Unterarmstütz (Plank)', { exact: true })).toBeVisible();
	// Wdh-Bereich der Brustpresse gilt nicht für Sekunden: Standard 30–45 s, vorbelegt mit 30
	await expect(swapped.locator('.plan')).toContainText('× 30–45 s halten');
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
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	const created = db.batches[0].filter((r) => /set_logs/.test(r.url)).map((r) => r.body);
	expect(created).toEqual([
		expect.objectContaining({ exercise: 'own_plank2', set_no: 1, kg: 0, reps: 0, seconds: 45 }),
		expect.objectContaining({ exercise: seed.exercises.find((e) => e.key === 'plk').id, set_no: 1, kg: 0, reps: 0, seconds: 30 })
	]);
});

test('Eigene Übung mit Hauptmuskel, Bewegung und Belastung: „Drücken senkrecht“ wählt „Drücken über Kopf“ vor und warnt', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: 'Neue Übung' }).click();
	const form = page.getByRole('dialog', { name: 'Neue Übung' });
	await form.getByLabel('Name').fill('Seitheben am Kabel');
	await expect(form.locator('.warn')).toHaveCount(0); // der Name allein warnt nicht
	const muscles = form.getByRole('group', { name: /^Muskelgruppen/ });
	await muscles.getByRole('button', { name: 'Schultern' }).click();
	await muscles.getByRole('button', { name: 'Trizeps' }).click();
	const primary = form.getByRole('radiogroup', { name: 'Hauptmuskel' });
	await expect(primary.getByRole('radio', { name: 'Schultern' })).toHaveAttribute('aria-checked', 'true'); // erste Auswahl
	await primary.getByRole('radio', { name: 'Trizeps' }).click();
	await primary.getByRole('radio', { name: 'Schultern' }).click();
	// L-S10: Bewegung aus dem Hauptmuskel vorbelegt (Schultern → Drücken senkrecht)
	await expect(form.getByRole('radiogroup', { name: 'Bewegung (Pflicht)' }).getByRole('radio', { name: 'Drücken senkrecht' })).toHaveAttribute('aria-checked', 'true');
	await form.getByRole('radiogroup', { name: 'Bewegung (Pflicht)' }).getByRole('radio', { name: 'Drücken senkrecht' }).click();
	const stress = form.getByRole('group', { name: 'Besondere Belastung (optional)' });
	await expect(stress.getByRole('button', { name: 'Drücken über Kopf' })).toHaveAttribute('aria-pressed', 'true');
	await expect(stress.getByRole('button', { name: /^Arm über Schulterhöhe/ })).toHaveAttribute('aria-pressed', 'true');
	await expect(form.locator('.warn')).toContainText('‚Drücken über Kopf‘ steht in der bisherigen Schulterregel unter ‚Meiden‘.'); // Bestandskonto ohne Entscheidung
	await form.getByRole('button', { name: 'Anlegen' }).click();
	await expect(form).toBeHidden();
	expect(db.exercises).toEqual([expect.objectContaining({ name: 'Seitheben am Kabel', kind: 'kraft', muscles: ['schultern', 'trizeps'], primary: 'schultern', pattern: 'druck_v', stress: expect.arrayContaining(['overhead_press']) })]);
});

test('S22 Katalog leer: Satz und Aktion wie in der Übungsauswahl, Name vorbelegt bzw. Filter zurücksetzen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('searchbox', { name: 'Übung im Katalog suchen' }).fill('Zzyzx');
	const empty = page.getByTestId('uebungen-leer');
	await expect(empty).toContainText('Keine Übung zu „Zzyzx“.');
	await empty.getByRole('button', { name: '„Zzyzx“ als eigene Übung anlegen' }).click();
	const form = page.getByRole('dialog', { name: 'Neue Übung' });
	await expect(form.getByLabel('Name')).toHaveValue('Zzyzx');
	await page.keyboard.press('Escape');
	await page.getByRole('searchbox', { name: 'Übung im Katalog suchen' }).fill('');
	await page.getByRole('group', { name: 'Art' }).getByRole('button', { name: 'Dehnen' }).click();
	await page.getByRole('group', { name: 'Muskelgruppe' }).getByRole('button', { name: 'Arme' }).click();
	await expect(empty).toContainText('Keine Übung mit diesen Filtern.');
	await empty.getByRole('button', { name: 'Filter zurücksetzen' }).click();
	await expect(empty).toBeHidden();
	await expect(page.getByRole('group', { name: 'Art' }).getByRole('button', { name: 'Alle' })).toHaveAttribute('aria-pressed', 'true');
});
