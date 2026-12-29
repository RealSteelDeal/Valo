import { test, expect, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, presetSessions, openPart, showTab, setShoulder } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';
import { mondayIn } from '../helpers/clock.js';

// iPhone 12 (Viewport, Touch) – im vorinstallierten Chromium statt WebKit.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const gk = seed.templates.find((t) => t.key === 'gk');
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

const preset = {
	sessions: [
		{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: daysAgo(15), shoulder: 2, client_id: 'c1' },
		{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: daysAgo(8), shoulder: 1, client_id: 'c2' }
	],
	set_logs: [
		{ id: 'l1', session: 's1', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 },
		{ id: 'l2', session: 's1', exercise: exId('bp'), set_no: 2, kg: 60, reps: 14 },
		{ id: 'l3', session: 's2', exercise: exId('bp'), set_no: 1, kg: 62.5, reps: 15 },
		{ id: 'l4', session: 's2', exercise: exId('bp'), set_no: 2, kg: 62.5, reps: 15 }
	],
	cardio_logs: [
		{ id: 'k1', session: 's1', phase: 'aufwaermen', minutes: 10 },
		{ id: 'k2', session: 's1', phase: 'ausdauer', device: 'rad', minutes: 28 },
		{ id: 'k3', session: 's2', phase: 'ausdauer', device: 'rad', minutes: 28 }
	]
};

test('Verlauf, Wochenübersicht, Schulter und CSV mit Server-Daten', async ({ page }) => {
	await mockApi(page, { preset });
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await login(page);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await expect(page).toHaveURL(/\/verlauf/);

	await expect(page.locator('.now .tl-kpi-label')).toHaveText(['Kraft', 'Ausdauer']);
	await expect(page.locator('.now')).toContainText('von 80 min'); // Ausdauer inkl. Aufwärmen
	// L-T26: „Noch offen …“ steht schon in den Kacheln; ein anderer Satz steht vor den Zahlen (V17 b)
	await expect(page.locator('section.now')).toBeVisible();
	// Alle Cardio-Minuten sind eine Zahl „Ausdauer“: kein „Weiteres Cardio“, keine „Weitere Einheiten“; WHO-Hinweis immer
	await expect(page.locator('.now')).not.toContainText('Weiteres Cardio');
	await expect(page.locator('.now')).not.toContainText('Weitere Einheiten');
	// L-T26: WHO-Hinweis als Info-Knopf statt Satz unter den Kacheln
	await expect(page.locator('.now .wmore')).toContainText(/^Warum \d+\smin\?$/);
	await page.locator('.now .wmore button').click();
	await expect(page.locator('#who-why')).toContainText('Die WHO empfiehlt 150\u00a0min.');
	await page.locator('#ausdauer > summary').click(); // Diagramm im Akkordeon (Verlauf-Umbau 8. 12. 2026)
	await expect(page.getByRole('img', { name: /Ausdauer-Minuten/ })).toBeVisible();
	// Wortliste (Konzept Einfach): eine Sache, ein Wort – Diagramm und Tabelle heißen wie die Kacheln
	await expect(page.getByRole('img', { name: /Ausdauer-Minuten/ })).toHaveAttribute('aria-label', /^Ausdauer-Minuten der letzten \d+ Wochen: zuletzt \d+ von \d+\smin/);
	await expect(page.locator('.legend')).toContainText('Ausdauer');
	await expect(page.locator('.legend')).not.toContainText('Weiteres Cardio');
	await expect(page.locator('.legend')).not.toContainText('Aufwärmen');
	// Wochen im Detail liegen im Akkordeon (V17 b)
	await page.locator('#wochen > summary').click();
	await expect(page.locator('thead th')).toHaveText(['KW', 'Kraft', 'Ausdauer', 'Last']);
	// ab der Woche der ersten Einheit (vor 15 Tagen), keine Nullzeilen davor; 3 oder 4 Wochen je nach Wochentag
	const ws = (iso) => Date.parse(mondayIn(Date.parse(iso)));
	const rows = Math.round((ws(new Date().toISOString()) - ws(daysAgo(15))) / (7 * 86400000)) + 1;
	await expect(page.locator('tbody tr')).toHaveCount(rows);

	await page.getByRole('tab', { name: 'Übungen' }).click();
	await expect(page).toHaveURL(/tab=uebung$/); // u= erst bei eigener Wahl, sonst friert ein Vorgabewert die Übung ein (Gegenprüfung U5–U7)
	// Übungsseite (Variante A, 18. 12. 2026): Liste der trainierten Übungen, die Zeile öffnet das Sheet im Reiter Verlauf
	await page.getByRole('list', { name: 'Trainierte Übungen' }).getByRole('button', { name: /^Beinpresse/ }).click();
	await expect(page).toHaveURL(/tab=uebung&u=bp$/);
	const exs = page.getByRole('dialog', { name: 'Beinpresse' });
	await expect(exs.getByRole('tab', { name: 'Verlauf' })).toHaveAttribute('aria-selected', 'true');
	await expect(exs.getByRole('img', { name: 'Beinpresse: Gewicht über 2 Einheiten' })).toBeVisible();
	await expect(page.locator('.facts')).toContainText('62,5 kg');
	await page.getByRole('radio', { name: 'Volumen' }).click();
	await expect(page.locator('.facts')).toContainText(/1\s?\.?875\skg/);
	const svg = page.getByRole('img', { name: /Beinpresse/ });
	const box = await svg.boundingBox();
	await page.touchscreen.tap(box.x + box.width - 20, box.y + box.height / 2);
	await expect(page.locator('.tip')).toContainText(/1\s?\.?875\skg/);
	await page.keyboard.press('Escape');
	await expect(exs).toHaveCount(0);
	await expect(page).toHaveURL(/tab=uebung$/);

	await page.reload();
	await expect(page.getByRole('tab', { name: 'Übungen' })).toHaveAttribute('aria-selected', 'true');

	await page.getByRole('tab', { name: 'Schulter' }).click();
	await expect(page.getByRole('img', { name: /Schulterwert über 2 Einheiten/ })).toBeVisible();

	for (const t of ['Einheiten', 'Überblick', 'Übungen', 'Schulter']) {
		await page.getByRole('tab', { name: t }).click();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
	}
	await expect(page.getByRole('tab')).toHaveCount(5);

	// Export seit E2 unter Einstellungen → „Daten und Datenschutz“ (Konzept Einfach 3.0): hier ein Textlink dorthin
	await page.getByRole('link', { name: 'CSV-Export in den Einstellungen' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/daten#export$/);
	await expect(page.locator('main')).toContainText(/2\sEinheiten/);
	const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Einheiten als CSV' }).click()]);
	expect(dl.suggestedFilename()).toMatch(/^valo-\d{4}-\d{2}-\d{2}\.csv$/);
	const csv = readFileSync(await dl.path(), 'utf8');
	expect(csv.charCodeAt(0)).toBe(0xfeff);
	const lines = csv.slice(1).trim().split('\r\n');
	expect(lines[0]).toBe('Datum;Einheit;Phase;Typ;Übung / Gerät;Satz;kg;Wdh;Minuten;Schulter;Status;km/h;Steigung %;Watt;Ø Puls;Anstrengung;Puls Ø Einheit;Puls max Einheit;Sekunden;Satzart;RIR;Versagen;Strecke km;Intensität;Stufe;U/min;Schritte/min;Schritte;Bezug;kcal;Höhenmeter;Stockwerke'); // P4-2, Cardio-Werte und Gewichtsbezug (L-E06): Spalten am Ende
	expect(lines.every((l) => l.split(';').length === 32)).toBe(true);
	expect(lines.some((l) => l.includes(';Außerhalb;'))).toBe(false); // ohne Aktivitäten keine Zeile „Außerhalb“
	expect(lines.filter((l) => /^[^;]*;[^;]*;[^;]*;Satz;/.test(l))).toHaveLength(4);
	expect(lines.filter((l) => l.includes(';Aufwärmen;'))).toHaveLength(1);
	expect(lines.some((l) => l.includes(';Beinpresse;1;62,5;15;'))).toBe(true);

	expect(errors).toEqual([]);
});

test('Wartende Outbox-Einheit fließt in alle Auswertungen ein', async ({ page }) => {
	let failWrites = false;
	const db = await mockApi(page, { preset, failWrites: () => failWrites });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '70');
	await showTab(page, 'Beinpresse');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	await setShoulder(page, 5);
	await openPart(page, 'Ausdauer');
	await page.getByLabel('Ausdauer-Minuten').fill('30');
	failWrites = true;
	await saveSession(page);
	await expect(page.getByText('1 Einheit wartet aufs Hochladen')).toBeVisible();
	expect(db.sessions).toHaveLength(2);

	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await expect(page.locator('.pend-note')).toHaveText('1 Einheit noch nicht hochgeladen – bereits eingerechnet');
	const z2 = page.locator('.now .tl-kpi-item', { hasText: 'Ausdauer' });
	await expect(z2.locator('.tl-kpi-value')).toHaveText('30\u00a0min');
	await expect(z2.locator('.tl-kpi-sub')).toHaveText('von 80\u00a0min');
	await page.locator('#wochen > summary').click();
	await expect(page.locator('tbody tr').first()).toHaveClass(/pending/);

	await page.getByRole('tab', { name: 'Übungen' }).click();
	await page.getByRole('list', { name: 'Trainierte Übungen' }).getByRole('button', { name: /^Beinpresse/ }).click();
	const exs = page.getByRole('dialog', { name: 'Beinpresse' });
	await expect(exs.getByRole('img', { name: 'Beinpresse: Gewicht über 3 Einheiten' })).toBeVisible();
	await expect(page.locator('.dot.pending')).toHaveCount(1);
	await expect(page.locator('.facts')).toContainText('70 kg');
	// Meiste Wdh je Gewicht (Reiter Bestwerte): die wartende Einheit trägt die Wolke
	await exs.getByRole('tab', { name: 'Bestwerte' }).click();
	const top = page.locator('section.reprec tbody tr').first();
	await expect(top.locator('td').first()).toHaveText(/^70\s?kg$/);
	await expect(top).toContainText('noch nicht hochgeladen');
	await expect(top.locator('.cloud')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(exs).toHaveCount(0);

	await page.getByRole('tab', { name: 'Schulter' }).click();
	await expect(page.locator('.facts')).toContainText('5');

	// Alte Links mit ?tab=export führen zu Einstellungen → Daten
	await page.goto('/auswertung?tab=export');
	await expect(page).toHaveURL(/\/einstellungen\/daten#export$/);
	await expect(page.locator('main')).toContainText('Noch nicht Hochgeladenes ist enthalten');
	const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Einheiten als CSV' }).click()]);
	const csv = readFileSync(await dl.path(), 'utf8');
	expect(csv).toContain(';Satz;Beinpresse;1;70;15;;5;nicht hochgeladen');
	// L-E18: Gerät vorbelegt aus der letzten Einheit dieser Routine
	expect(csv).toContain(';Ausdauer;Rad;;;;30;5;nicht hochgeladen');
});

test('Ohne Einheiten: freundlicher Leerzustand statt Tabellen voller Nullen', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await expect(page.getByRole('heading', { name: 'Noch keine Einheit' })).toBeVisible();
	await expect(page.locator('table')).toHaveCount(0);
	// Leerzustand: ein Satz und eine Aktion – kein Link zu einem Export ohne Inhalt (Review E2)
	await expect(page.getByRole('link', { name: /Einstellungen → Daten/ })).toHaveCount(0);
	await page.getByRole('link', { name: 'Einheit starten' }).click();
	// L-S08: das Start-Sheet geht auf Start auf, der Parameter verschwindet aus der Adresse
	await expect(page.getByRole('dialog', { name: 'Einheit starten' })).toBeVisible();
	await expect(page).toHaveURL(/\/$/);
});

test('Übungsverlauf und Notiz in der Einheit', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.getByRole('button', { name: 'Verlauf und Notiz zu Beinpresse' }).click();
	const sheet = page.getByRole('dialog', { name: 'Beinpresse' });
	await expect(sheet).toContainText('Noch keine früheren Sätze.');
	await sheet.getByRole('textbox').fill('Sitz Stufe 4');
	// L-E25: kein eigener Speichern-Knopf mehr, die Notiz sichert beim Schließen mit Hinweis
	await page.keyboard.press('Escape');
	await expect(page.locator('[data-undo-toast]')).toContainText('Notiz gespeichert');
	// Notiz unter „zuletzt …“ in der Hinweiszeile der Übungskarte (N18)
	await expect(page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('.hl .note')).toHaveText('Sitz Stufe 4');
	await expect.poll(() => db.user.ex_notes).toEqual({ bp: 'Sitz Stufe 4' });
});

test('Sätze je Muskelgruppe: Arbeitssätze dieser Woche, Haupt- und Nebenmuskel, Ø ohne abgeschlossene Woche', async ({ page }) => {
	// Kurz vor jetzt: liegt an jedem Wochentag in der laufenden Woche
	const started = new Date(Date.now() - 5 * 60e3).toISOString();
	await mockApi(page, { preset: presetSessions([{ started, sets: [
		{ key: 'bp', kg: 40, reps: 10, type: 'warmup' }, { key: 'bp', kg: 60, reps: 12 }, { key: 'bp', kg: 60, reps: 12 },
		{ key: 'br', kg: 40, reps: 12 }, { key: 'br', kg: 40, reps: 12 }
	] }]) });
	await login(page);
	await page.goto('/verlauf');
	const sec = page.locator('details.vol');
	await expect(sec.locator('.dc-title')).toHaveText('Sätze je Muskelgruppe');
	await sec.locator('summary').first().click(); // Akkordeon (V17 b)
	await expect(sec).toContainText('Ø 4 Wo.');
	const beine = sec.getByRole('button', { name: /Beine & Gesäß/ });
	await expect(beine).toHaveAttribute('aria-expanded', 'false');
	// Spalten Soll · diese Woche · Ø; Soll aus dem Standardplan (Mo/Fr Kraft, Phase a: 2 Sätze, Mi Bonus)
	await expect(sec.locator('.vt-head')).toContainText('Soll');
	// Tabellen-Semantik (Landkarte 19. 12. 2026): Spaltenköpfe, je Gruppe eine Zeile mit Kopfzelle und Zellen
	await expect(sec.getByRole('table', { name: 'Sätze je Muskelgruppe' }).getByRole('columnheader')).toHaveText(['Muskelgruppe', 'Soll', 'Diese Woche', /^Ø/]);
	await expect(sec.getByRole('row', { name: /Beine & Gesäß/ }).getByRole('cell')).toHaveText(['8', '2', '–']); // je Tag bp 2 + hy 2
	await expect(sec.getByRole('row', { name: /Brust/ }).getByRole('cell')).toHaveText(['4', '2', '–']);
	await expect(sec.getByText('Oberschenkel vorne')).toHaveCount(0);
	await beine.click();
	await expect(beine).toHaveAttribute('aria-expanded', 'true');
	await expect(sec.locator('.vt-sub').filter({ hasText: 'Oberschenkel vorne' }).locator('.vt-num').nth(1)).toHaveText('2');
	await expect(sec.locator('.vt-sub').filter({ hasText: 'Gesäß' }).locator('.vt-num').nth(1)).toHaveText('1');
	await expect(sec.locator('.focusnote')).toHaveCount(0);
	await sec.getByText('Wie wird gezählt?').click();
	await expect(sec).toContainText('Aufwärm- und Drop-Sätze zählen nicht');
});

test('Meiste Wdh je Gewicht: Tabelle mit Pokal und „übertroffen“, Rest aufklappbar, Viertel-Kilos genau, ohne Abschnitt bei Zeit und Eigengewicht', async ({ page }) => {
	const light = [20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40].map((kg) => ({ key: 'bp', kg, reps: 12 }));
	const assist = [31.25, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50].map((kg) => ({ key: 'kz', kg, reps: 6 }));
	await mockApi(page, { preset: presetSessions([
		{ started: daysAgo(20), sets: [{ key: 'bp', kg: 80, reps: 10, type: 'warmup' }, ...light, { key: 'bp', kg: 50, reps: 15 }, { key: 'bp', kg: 60, reps: 12 }] },
		{ started: daysAgo(10), sets: [
			{ key: 'bp', kg: 62.5, reps: 12 }, { key: 'bp', kg: 60, reps: 15 },
			{ key: 'kz', kg: 30, reps: 10 }, { key: 'kz', kg: 25, reps: 8 }, ...assist, { key: 'br', kg: 61.25, reps: 12 },
			{ key: 'plk', seconds: 45 }, { key: 'lse', reps: 15 }, { key: 'lz', kg: 0, reps: 12 }
		] }
	]) });
	await login(page);
	const best = () => page.getByRole('dialog').getByRole('tab', { name: 'Bestwerte' }).click();
	await page.goto('/verlauf?tab=uebung&u=bp');
	await best();
	await expect(page.getByTestId('best-tiles')).toContainText('Schwerster Satz');
	const sec = page.locator('section.reprec');
	await expect(sec.getByRole('heading', { name: 'Meiste Wdh je Gewicht' })).toBeVisible();
	const table = sec.locator('table.reps').first();
	await expect(table.locator('thead th')).toHaveText(['Gewicht', 'Meiste Wdh', 'Zuerst am']);
	const rows = table.locator('tbody tr');
	await expect(rows).toHaveCount(10);
	// schwerstes zuerst, Aufwärmsatz (80 kg) nie; Pokal an der jüngsten nicht übertroffenen Zeile
	await expect(rows.nth(0)).toContainText('62,5 kg');
	await expect(rows.nth(0)).toContainText('jüngster nicht übertroffener Wert');
	await expect(rows.nth(0).locator('.beat')).toHaveCount(0);
	await expect(rows.nth(1).locator('td').nth(0)).toHaveText(/^60\s?kg$/);
	await expect(rows.nth(1).locator('td').nth(1)).toHaveText('15');
	await expect(rows.nth(2)).toContainText('50 kg');
	await expect(rows.nth(2).locator('.beat')).toHaveText('übertroffen');
	await expect(rows.nth(2)).toHaveClass(/beaten/);
	await expect(sec.locator('table.reps .cup')).toHaveCount(1); // dazu die Legende „Pokal: aktueller Bestwert“ (L-T27)
	await expect(sec.locator('.legend')).toContainText('Pokal: aktueller Bestwert');
	await expect(sec).not.toContainText('80 kg');
	await expect(rows.nth(0).locator('td').nth(2)).toHaveText(/^[1-9]\d?\.[1-9]\d?\.\d{4}$/);
	await sec.getByText('Alle Gewichte (2 weitere)').click();
	await expect(sec.locator('table.reps').nth(1).locator('tbody tr')).toHaveCount(2);
	await expect(sec.locator('table.reps').nth(1)).toContainText('20 kg');

	await page.goto('/verlauf?tab=uebung&u=kz');
	await best();
	await expect(sec.locator('thead th').first()).toHaveText('Gegengewicht');
	await expect(sec.locator('tbody tr').first()).toContainText('25 kg');
	await expect(sec.locator('tbody tr').nth(1)).toContainText('30 kg');
	// Viertel-Kilos genau, nicht auf eine Nachkommastelle gerundet; Aufklapp-Bereich im Wort der Spalte
	await expect(sec.locator('tbody tr').nth(2).locator('td').first()).toHaveText(/^31,25\s?kg$/);
	await expect(sec.getByText('Alle Gegengewichte (1 weitere)')).toBeVisible();
	await expect(sec.getByText('Alle Gewichte', { exact: false })).toHaveCount(0);

	await page.goto('/verlauf?tab=uebung&u=br');
	await best();
	await expect(sec.locator('tbody tr').first().locator('td').first()).toHaveText(/^61,25\s?kg$/);

	// Zeit und Eigengewicht: kein Abschnitt, kein Status ohne Handlung
	for (const key of ['plk', 'lse']) {
		await page.goto(`/verlauf?tab=uebung&u=${key}`);
		await expect(page.locator('#panel')).toBeVisible();
		await expect(page.getByText('Werte als Tabelle')).toBeVisible();
		// Wortliste (Prüfung 18. 12. 2026): Werte einer Übung heißen „Letztes Mal“, nicht „Zuletzt“
		await expect(page.getByRole('dialog').locator('.facts .k').first()).toHaveText('Letztes Mal');
		await best();
		await expect(sec).toHaveCount(0);
		await expect(page.getByText('Meiste Wdh je Gewicht')).toHaveCount(0);
	}
	await page.goto('/verlauf?tab=uebung&u=lz');
	await best();
	await expect(sec).toContainText('Bisher nur Sätze ohne Gewicht');
	await expect(sec.locator('table')).toHaveCount(0);

	await page.setViewportSize({ width: 360, height: 780 });
	await page.goto('/verlauf?tab=uebung&u=bp');
	await best();
	await expect(sec.locator('table.reps').first()).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
	expect(await sec.locator('.tablewrap').first().evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('Übungen: Halteübung öffnet mit Haltezeit, nicht mit Zusatzgewicht 0 kg (Prüfung 14. 12. 2026, V1)', async ({ page }) => {
	await mockApi(page, { preset: presetSessions([
		{ started: daysAgo(9), sets: [{ key: 'plk', seconds: 40 }, { key: 'bp', kg: 60, reps: 12 }] },
		{ started: daysAgo(2), sets: [{ key: 'plk', seconds: 50 }, { key: 'bp', kg: 62.5, reps: 12 }] }
	]) });
	await login(page);
	await page.goto('/verlauf?tab=uebung&u=bp');
	await page.getByRole('radio', { name: 'Wdh', exact: true }).click();
	await page.goto('/verlauf?tab=uebung&u=plk');
	await expect(page.getByRole('radio', { name: 'Haltezeit' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByRole('dialog')).not.toContainText('Bestwert 0 kg');
});

// Test-Lücke SEITEN-26 (SEITEN-01, LOG1-07): Der ganze Verlauf geht je Besuch nur einmal übers Netz, auch mit Hunderten Einheiten
test('Verlauf mit 200 Einheiten: jede Tabelle höchstens einmal ganz geladen, auch in „Einheiten“', async ({ page }) => {
	const sessions = Array.from({ length: 200 }, (_, i) => ({ id: `g${i}`, template: gk.id, kind: 'kraft', phase: 'a', started: daysAgo(2 * i + 1), duration_min: 60, client_id: `gc${i}` }));
	const set_logs = sessions.flatMap((s) => [1, 2, 3].map((n) => ({ id: `${s.id}l${n}`, session: s.id, exercise: exId('bp'), set_no: n, kg: 60, reps: 12 })));
	await mockApi(page, { preset: { sessions, set_logs, cardio_logs: [] } });
	await login(page);
	const whole = {};
	page.on('request', (r) => {
		const u = new URL(r.url());
		const c = /\/api\/collections\/(sessions|set_logs|cardio_logs|activities)\/records$/.exec(u.pathname)?.[1];
		if (c && r.method() === 'GET' && !u.searchParams.get('filter')) whole[c] = (whole[c] || 0) + 1;
	});
	await page.goto('/verlauf');
	await expect(page.locator('[data-empty]')).toHaveCount(0);
	await page.getByRole('tab', { name: 'Einheiten' }).click();
	await expect(page.getByText('Beinpresse').or(page.locator('a[href*="bearbeiten?id=g0"]')).first()).toBeVisible();
	await page.getByRole('tab', { name: 'Übungen' }).click();
	await page.getByRole('tab', { name: 'Einheiten' }).click();
	await page.waitForTimeout(500);
	expect(whole).toEqual({ sessions: 1, set_logs: 1, cardio_logs: 1, activities: 1 });
});
