import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, presetRoutines, startRoutine, cardMenu, openMore, openPart, moreValues, actGroup, chooseAct, startEditing } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const card = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });

async function startKraft(page, opts) {
	const db = await mockApi(page, opts);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	return db;
}

test('Gerät besetzt: Alternative wählen, eigener Verlauf, zurücktauschen nur ohne Sätze', async ({ page }) => {
	const db = await startKraft(page);
	await cardMenu(page, 'Beinpresse', 'Alternative für Beinpresse');
	// Tausch-Modus (V19 b): höchstens drei Vorschläge, erst die Alternativen der Übung, dann der Platz (Muster)
	const sug = page.getByRole('dialog', { name: 'Statt Beinpresse' });
	await expect(sug).toContainText('Gleiche Bewegung, ohne Gemiedenes, mit deinen Geräten');
	const rows = sug.getByRole('list', { name: 'Vorschläge' }).locator('li.prow');
	await expect(rows).toHaveCount(3);
	await expect(rows.nth(0)).toContainText('Goblet-Squat mit Kurzhantel');
	await expect(rows.nth(1)).toContainText('Beinstrecker an der Maschine');
	await expect(rows.nth(0)).toContainText('Neu für dich');
	await expect(sug.getByRole('searchbox')).toHaveCount(0);
	await expect(sug.getByRole('button', { name: 'Anleitung: Goblet-Squat mit Kurzhantel' })).toBeVisible();
	// „Andere Übung suchen“: derselbe Dialog wird zum Katalog, Alternativen zuerst (Art „Kraft“ vorgewählt)
	await sug.getByRole('button', { name: 'Andere Übung suchen' }).click();
	// Titel bleibt „Statt Beinpresse“ (eine Sache, ein Name), statt Vorschlägen die Suche
	const sheet = page.getByRole('dialog', { name: 'Statt Beinpresse' });
	await expect(sheet.getByRole('searchbox')).toBeVisible();
	const alts = sheet.locator('section.psec').first();
	await expect(alts).toHaveAttribute('aria-label', 'Alternativen zu Beinpresse');
	await expect(alts.locator('li.prow')).toHaveCount(2);
	await expect(alts).toContainText('Goblet-Squat mit Kurzhantel');
	await expect(alts).toContainText('Beinstrecker an der Maschine');
	await expect(alts).toContainText('Neu für dich');
	await expect(sheet.getByRole('button', { name: 'Kraft: Filter ändern', exact: true })).toBeVisible(); // vorgewählte Art steht am Filterknopf
	await expect(sheet.locator('section.psec', { hasText: 'Alle A–Z' })).toContainText('Bizeps-Maschine');
	await sheet.getByRole('button', { name: 'Zurück', exact: true }).click(); // seit 19. 12. 2026 im Sheet-Kopf
	await expect(sug.getByRole('button', { name: 'Andere Übung suchen' })).toBeFocused();
	await sug.getByRole('list', { name: 'Vorschläge' }).locator('button.pick', { hasText: 'Goblet-Squat' }).click();

	const gs = card(page, 'Goblet-Squat');
	await expect(gs.locator('.swapped')).toHaveText(/statt Beinpresse/);
	await expect(page.locator('.then')).toContainText(/Latzug.*· ohne Pause/); // Supersatz ohne Pause dazwischen (Prüfung 18. 12. 2026, E5)
	await page.reload();
	await expect(card(page, 'Goblet-Squat')).toBeVisible();

	await cardMenu(page, 'Goblet-Squat mit Kurzhantel', 'Alternative für Goblet-Squat mit Kurzhantel');
	await expect(sug.getByRole('button', { name: /Zurück zu Beinpresse/ })).toBeVisible();
	await expect(sug.getByRole('list', { name: 'Vorschläge' })).not.toContainText('Goblet-Squat');
	await page.keyboard.press('Escape');
	await expect(sug).toHaveCount(0);

	await page.fill('[aria-label="Gewicht Goblet-Squat mit Kurzhantel"]', '16');
	await gs.locator('.set[data-set$=":0"]').click();
	// L-E09: nach dem ersten Satz bleibt Tauschen möglich, es fragt „Rest mit …?“ (der erfasste Satz bleibt)
	// nach dem Satz zeigt der Supersatz die nächste Übung (Reiter); zurück zum Goblet-Squat
	const menu = await openMore(page, 'Goblet-Squat mit Kurzhantel');
	await expect(menu.getByRole('button', { name: /Alternative für/ })).toHaveCount(1);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.set_logs.length).toBe(1);
	expect(db.set_logs[0]).toMatchObject({ exercise: exId('gs'), set_no: 1, kg: 16, reps: 15 });
});

test('Hilfe nennt die Alternativen, unterstützte Übung schlägt weniger Gegengewicht vor', async ({ page }) => {
	const db = await mockApi(page);
	for (const n of [2, 1]) db.set_logs.push({ id: `k${n}`, session: 's_alt', set_no: n, kg: 30, reps: 16, expand: { exercise: { key: 'kz' }, session: { id: 's_alt' } } });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Latzug');
	await cardMenu(page, 'Latzug', /Anleitung: Latzug/);
	await expect(page.getByRole('dialog', { name: /Latzug/ })).toContainText('Unterstützte Klimmzüge, neutraler Griff');
	await page.keyboard.press('Escape');
	await cardMenu(page, 'Latzug', /Alternative für Latzug/);
	const sug = page.getByRole('dialog', { name: 'Statt Latzug' });
	await expect(sug).toContainText('Letztes Mal: 30 kg × 16 · 30 kg × 16');
	await sug.locator('button.pick', { hasText: 'Unterstützte Klimmzüge' }).click();
	await expect(card(page, 'Unterstützte Klimmzüge').locator('.prog-hint')).toContainText('Weniger Gegengewicht: 27,5 kg');
});

test('Cardio-Art mit Intensität und Puls; beim nächsten Mal vorbelegt', async ({ page }) => {
	const db = await startKraft(page);
	await endTraining(page);
	// Teile zugeklappt (N19); ein Teil ohne Minuten fragt nicht nach dem Gerät (UX-Prüfung E6)
	await expect(page.locator('.fin details.part[open]')).toHaveCount(0);
	// L-E20: mehrere nicht gemachte Teile stehen als eine Zeile; „Eintragen“ zeigt sie einzeln
	await expect(page.getByTestId('ausdauer-nicht-gemacht')).toHaveText(/Ausdauer\s*nicht gemacht/);
	await page.getByRole('button', { name: 'Eintragen: Ausdauer' }).click();
	await expect(page.locator('.fin details.part', { hasText: 'Aufwärmen' }).locator('summary')).not.toContainText('Gerät wählen');
	await openPart(page, 'Aufwärmen');
	await openPart(page, 'Ausdauer');
	const z2 = await actGroup(page, 'Ausdauer');
	await expect(await actGroup(page, 'Aufwärmen')).toBeVisible();
	await z2.getByRole('radio', { name: 'Laufband gehen' }).click();
	await page.getByLabel('km/h Ausdauer').fill('5,5');
	await page.getByLabel('Steigung % Ausdauer').fill('8');
	await page.getByLabel('Ø Puls Ausdauer').fill('125');
	await page.getByLabel('Ausdauer-Minuten').fill('30');
	await chooseAct(page, 'Aufwärmen', 'Rad');
	// im Abschluss stehen je Gerät zwei Werte, der Rest hinter „Weitere Werte“ (31. 12. 2026)
	await moreValues(page.locator('.fin details.part', { hasText: 'Aufwärmen' }));
	await expect(page.getByLabel('Watt Aufwärmen')).toBeVisible();
	await page.getByLabel('Aufwärm-Minuten').fill('10');
	await z2.getByRole('radio', { name: 'Rudern' }).click();
	await expect(page.getByText(/Rudern nur, wenn die Schulter/)).toBeVisible();
	await expect(page.getByLabel('km/h Ausdauer')).toHaveCount(0);
	await z2.getByRole('radio', { name: 'Laufband gehen' }).click();
	await saveSession(page);
	await expect.poll(() => db.cardio_logs.length).toBe(2);
	expect(db.cardio_logs).toEqual([
		expect.objectContaining({ phase: 'aufwaermen', device: 'rad', minutes: 10 }),
		expect.objectContaining({ phase: 'ausdauer', device: 'laufband_gehen', minutes: 30, speed_kmh: 5.5, incline_pct: 8, avg_hr: 125 })
	]);

	await startRoutine(page, 'Ausdauer');
	await endTraining(page);
	// vorbelegte Teile sind zugeklappt und zeigen die Wahl in der Kurzzeile
	await expect(page.locator('details.part').nth(0)).toContainText('Aufwärmen');
	await expect(page.locator('details.part').nth(0).locator('summary')).toContainText('Rad');
	await expect(page.locator('details.part').nth(1).locator('summary')).toContainText('Laufband gehen');
	await page.locator('details.part').nth(1).locator('summary').click();
	await expect((await actGroup(page, 'Ausdauer')).getByRole('radio', { name: 'Laufband gehen' })).toHaveAttribute('aria-checked', 'true');
});

test('Bearbeiten: Aktivität und Intensität nachträglich ändern', async ({ page }) => {
	const gk = seed.templates.find((t) => t.key === 'gk');
	const db = await mockApi(page, { preset: {
		sessions: [{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-23T16:05:00.000Z', duration_min: 60, shoulder: 1, client_id: 'c1' }],
		set_logs: [],
		cardio_logs: [{ id: 'c1', session: 's1', phase: 'ausdauer', device: 'rad', minutes: 28, watts: 110 }]
	} });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	await startEditing(page);
	await expect(page.getByLabel('Aktivität Ausdauer-Teil 1')).toHaveValue('rad');
	await expect(page.getByLabel('Watt Ausdauer-Teil 1')).toHaveValue('110');
	// „Intensität und Puls“ war offen (Watt gesetzt) und bleibt beim Wechsel der Aktivität offen
	await expect(page.locator('details.cdet')).toHaveAttribute('open', '');
	await page.getByLabel('Aktivität Ausdauer-Teil 1').selectOption('laufband_laufen');
	await expect(page.locator('details.cdet')).toHaveAttribute('open', '');
	await page.getByLabel('km/h Ausdauer-Teil 1').fill('8,5');
	await page.getByLabel('km/h Ausdauer-Teil 1').fill('');
	await expect(page.locator('details.cdet')).toHaveAttribute('open', ''); // Leeren klappt nicht unter dem Finger zu
	await page.getByLabel('km/h Ausdauer-Teil 1').fill('8,5');
	await page.getByLabel('Ø Puls Ausdauer-Teil 1').fill('140');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	expect(db.batches[0][0].body).toEqual({ role: 'main', phase: 'ausdauer', device: 'laufband_laufen', minutes: 28, speed_kmh: 8.5, incline_pct: 0, watts: 0, level: 0, rpm: 0, spm: 0, steps: 0, distance_km: 0, kcal: 0, elev_m: 0, floors: 0, avg_hr: 140 });
});

test('Vorbelegung aus dem Block schlägt die letzte Wahl', async ({ page }) => {
	const preset = presetRoutines();
	const gk = preset.templates.find((t) => t.id === 'own_gk');
	gk.blocks.find((b) => b.id === 'cardio').cardio = { role: 'main', zone2: true, activity: 'rudern', watts: 120, speed_kmh: 0, incline_pct: 0 };
	const db = await mockApi(page, { preset });
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-cardio-last', JSON.stringify({ warm: 'crosstrainer', cardio: 'laufband_gehen' })));
	await startRoutine(page);
	await endTraining(page);
	// Aufwärmen hat im Block keine Aktivität → letzte Wahl; Zone 2 kommt aus dem Block (Rudern, 120 W)
	await expect(page.locator('details.part').nth(0).locator('summary')).toContainText('Crosstrainer');
	await expect(page.locator('details.part').nth(1).locator('summary')).toContainText('Rudern');
	await openPart(page, 'Aufwärmen');
	await page.getByLabel('Aufwärm-Minuten').fill('10');
	await openPart(page, 'Ausdauer');
	await expect(page.getByLabel('Watt Ausdauer')).toHaveValue('120');
	await page.getByLabel('Ausdauer-Minuten').fill('20');
	await saveSession(page);
	await expect.poll(() => db.cardio_logs.length).toBe(2);
	expect(db.cardio_logs).toEqual([
		expect.objectContaining({ role: 'warm', phase: 'aufwaermen', device: 'crosstrainer' }),
		expect.objectContaining({ role: 'main', phase: 'ausdauer', device: 'rudern', watts: 120 })
	]);
});
