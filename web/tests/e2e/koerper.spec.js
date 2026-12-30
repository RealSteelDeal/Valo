import { test, expect, devices } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mockApi, login } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
const daysAgo = (n) => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
// Kennzahlenzeile (N13) bzw. Zeilen im Akkordeon „Weitere Werte“ (N8)
const kpi = (page, name) => page.locator('.tl-kpi-cell', { has: page.locator('.tl-kpi-label', { hasText: new RegExp(`^${name}$`) }) });
const row = (page, name) => page.locator('.xrow', { has: page.locator('.xk', { hasText: new RegExp(`^${name}$`) }) });

test('Startseite: Gewicht heute eintragen, danach steht es als Zeile da; alter Gewicht-Link führt zu „Körper“', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90 };
	db.user.body_log = [{ date: '2026-10-01', kg: 91 }];
	await login(page);
	await page.getByLabel('Gewicht heute in kg').fill('88,6');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	const row = page.locator('a.bodyrow');
	await expect(row).toContainText('Heute 88,6 kg · Ø 7 Tage 88,6 kg');
	await expect(row).not.toContainText('Trend');
	await expect(page.getByLabel('Gewicht heute in kg')).toHaveCount(0);
	await expect.poll(() => db.user.body_log).toEqual([{ date: '2026-10-01', kg: 91 }, { date: today(), kg: 88.6 }]);
	await expect.poll(() => db.user.profile.weight_kg).toBe(88.6);

	await page.goto('/auswertung?tab=gewicht');
	await expect(page).toHaveURL(/\/koerper$/);
	// G-W13: die Zeile „Heute 88,6 kg“ zeigt den Wert, keine zweite Kachel „Gewicht“ darunter
	await expect(page.locator('.todayrow')).toContainText('Heute 88,6 kg');
	await expect(kpi(page, 'Gewicht')).toHaveCount(0);
	await expect(kpi(page, '30 Tage')).toContainText('−2,4');
	await expect(page.getByRole('link', { name: 'Körper', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('Körper: Größe und Ziel, Umfänge eintragen, BMI, Taille/Größe, Ø 7 Tage, Bearbeiten und Löschen', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88 };
	// 21 Tage gleichmäßig −0,1 kg/Tag bis gestern (88,0 kg)
	db.user.body_log = Array.from({ length: 21 }, (_, i) => ({ date: daysAgo(21 - i), kg: Math.round((90 - 0.1 * i) * 10) / 10 }));
	await login(page);
	await page.getByRole('link', { name: 'Körper', exact: true }).click();
	// Handlung ohne Wert: „Ziel festlegen“ ohne doppelte Beschriftung, links bündig wie die Wertzellen
	const setGoal = page.locator('.tl-kpi-cell', { hasText: 'Ziel festlegen' });
	await expect(setGoal.locator('.tl-kpi-label')).toHaveCount(0);
	const pad = async (cell, sel) => (await cell.locator(sel).boundingBox()).x - (await cell.boundingBox()).x;
	expect(Math.abs((await pad(setGoal, '.tl-kpi-action')) - (await pad(kpi(page, '30 Tage'), '.tl-kpi-label')))).toBeLessThan(1);
	// L-V09: ohne Ziel keine Ziel-Karte; die Kennzahlenzeile nennt Ø 7 Tage und 30 Tage, kein zweites „Gewicht“
	await expect(page.getByTestId('goal-card')).toHaveCount(0);
	await expect(kpi(page, 'Gewicht')).toHaveCount(0);
	await expect(row(page, 'BMI')).toContainText('Größe eintragen');

	await setGoal.click();
	const goalSheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await goalSheet.getByLabel('Größe (cm)').fill('100');
	await expect(goalSheet.getByText('120–230 cm')).toBeVisible();
	await goalSheet.getByLabel('Größe (cm)').fill('182');
	await goalSheet.getByLabel('Zielgewicht (kg)').fill('85');
	await goalSheet.getByRole('button', { name: 'Speichern' }).click();
	await expect(goalSheet).toBeHidden();
	await expect.poll(() => [db.user.profile.height_cm, db.user.profile.goal_kg]).toEqual([182, 85]);
	await expect(row(page, 'BMI')).toContainText('26,6');
	await expect(row(page, 'BMI')).toContainText('Übergewicht');
	// L-V09: eine Ziel-Karte mit „Ändern“, Ring und Abstand zum nächsten Zwischenziel; keine Ziel-Kachel mehr
	const card = page.getByTestId('goal-card');
	await expect(card.getByRole('heading', { name: 'Ziel 85\u00a0kg' })).toBeVisible();
	await expect(card).toContainText(/Nächstes Zwischenziel\s*\d+\s*kg\s*noch \d+(,\d)?\s*kg · ca\. \d+\s*Woche/);
	await expect(kpi(page, 'Ziel')).toHaveCount(0);
	// Kennzahlenzeile (N13): Wertzellen fluchten links und sind gleich hoch; „kg“ bleibt bei der Zahl
	const cells = ['Ø 7 Tage', '30 Tage'].map((n) => kpi(page, n));
	const pads = await Promise.all(cells.map((c) => pad(c, '.tl-kpi-label')));
	expect(Math.max(...pads) - Math.min(...pads)).toBeLessThan(1);
	const hs = await Promise.all(cells.map(async (c) => (await c.boundingBox()).height));
	expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(1);
	// L-V09: Ø 7 Tage nur in der Kachel, nicht noch einmal in der Ziel-Karte
	await expect(kpi(page, 'Ø 7 Tage')).toContainText(/88,\d\s*kg/);
	await expect(kpi(page, 'Ø 7 Tage').locator('.tl-kpi-sub')).toHaveText('Stand gestern');
	await expect(card).not.toContainText('Ø 7 Tage');
	await expect(row(page, 'Prognose')).toContainText('−0,7 kg/Woche');

	await page.getByLabel('Gewicht in kg').fill('87,9');
	await page.getByText('Körperfett, Umfänge und mehr').click();
	await page.getByLabel('Taille (cm)').fill('500');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	// Fehler am Feld: Meldung darunter, Rahmen sichtbar markiert; unter „Eintragen“ nur der Hinweis
	await expect(page.getByLabel('Taille (cm)')).toHaveAttribute('aria-invalid', 'true');
	await expect(page.locator('.fld', { has: page.getByLabel('Taille (cm)') }).getByRole('alert')).toHaveText('Taille 40–200 cm');
	// Fehlertext wächst nur nach unten: Felder einer Zeile bleiben auf gleicher Höhe (N12)
	// beide im selben Frame messen (die Seite scrollt nach dem Fehler noch zum Feld)
	await expect.poll(() => page.evaluate(() => {
		const y = (l) => document.querySelector(`[aria-label="${l}"], #${[...document.querySelectorAll('label')].find((x) => x.textContent.trim().startsWith(l))?.htmlFor || 'x'}`)?.getBoundingClientRect().top;
		return Math.abs(y('Taille (cm)') - y('Körperfett (%)'));
	})).toBeLessThan(1);
	await expect(page.getByLabel('Taille (cm)')).toHaveCSS('border-top-width', '2px');
	await expect(page.getByRole('status')).toContainText('Bitte das markierte Feld prüfen.');
	await page.getByLabel('Taille (cm)').fill('94');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect(page.getByRole('status')).toContainText('Gespeichert');
	await expect.poll(() => db.user.body_log.at(-1)).toEqual({ date: today(), kg: 87.9, waist: 94 });
	await expect.poll(() => db.user.profile.weight_kg).toBe(87.9);
	await expect(row(page, 'Taille/Größe')).toContainText('0,52');
	await expect(row(page, 'Taille/Größe')).toContainText('erhöhtes Gesundheitsrisiko');
	await expect(kpi(page, 'Ø 7 Tage').locator('.tl-kpi-sub')).toHaveText('Stand heute');

	const chart = page.getByRole('img', { name: 'Gewicht im Verlauf' });
	await expect(chart).toBeVisible();
	await expect(chart.locator('line.goal')).toHaveCount(1);
	await expect(chart.locator('path.line.raw')).toHaveCount(1);
	// Ø-Linie über den Punkten, Endwert mit Rand in der Kartenfarbe (Korrektur B2, B31)
	expect(await chart.evaluate((svg) => {
		const kids = [...svg.children];
		const trend = kids.findIndex((el) => el.matches('path.line:not(.raw)'));
		return trend > kids.findLastIndex((el) => el.matches('circle.dot'));
	})).toBe(true);
	expect(await chart.locator('text.end').evaluate((t) => getComputedStyle(t).paintOrder)).toMatch(/^stroke/);
	await expect(kpi(page, 'Ø 7 Tage')).toContainText(/88,\d\s*kg/);
	await expect(page.getByText(/^Linie = Ø 7 Tage, Punkte = Einträge\./)).toBeVisible();
	await expect(page.locator('main')).not.toContainText('Trend');
	await page.getByRole('radiogroup', { name: 'Wert' }).getByRole('radio', { name: 'Taille' }).click(); // Chips statt Auswahlfeld
	await expect(page.getByText('Ab zwei Einträgen erscheint hier der Verlauf für Taille.')).toBeVisible();

	// Heute eingetragen: Zeile statt Formular, ohne Hauptaktion (V14 a)
	await expect(page.locator('.todayrow')).toContainText('Heute 87,9 kg');
	// „Einträge“ als Akkordeon mit Anzahl und letztem Tag
	const entries = page.locator('#eintraege');
	await expect(entries.locator('summary')).toContainText('22 Einträge · letzter heute');
	await entries.locator('summary').click();
	const first = page.locator('.list li').first();
	await expect(first).toContainText('87,9 kg · Taille 94 cm');
	await first.getByRole('button').click();
	const sheet = page.getByRole('dialog');
	await sheet.getByLabel('Taille (cm)').fill('');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.user.body_log.at(-1)).toEqual({ date: today(), kg: 87.9 });
	await expect(page.getByRole('radiogroup', { name: 'Wert' })).toHaveCount(0); // letzter Taillenwert weg: nur noch Gewicht, keine Auswahl (E3)
	await expect(page.getByRole('img', { name: 'Gewicht im Verlauf' })).toBeVisible();

	await page.locator('.list li').first().getByRole('button').click();
	// Korrektur B10: Gefahr außerhalb der Rückfrage als Rahmen in --destructive-ink (wie „Einheit löschen“), Icon mit Abstand
	const del = page.getByRole('dialog').getByRole('button', { name: 'Eintrag löschen' });
	await expect(del).toHaveClass(/danger-out/);
	const look = await del.evaluate((el) => {
		const i = document.createElement('i'); i.style.cssText = 'display:none;color:var(--destructive-ink)'; el.append(i);
		const want = getComputedStyle(i).color; i.remove();
		const cs = getComputedStyle(el);
		return { color: cs.color, border: cs.borderTopColor, want, gap: parseFloat(cs.columnGap) };
	});
	expect([look.color, look.border]).toEqual([look.want, look.want]);
	expect(look.gap).toBeGreaterThanOrEqual(6);
	await del.click();
	// V22: Rückfrage als Satz mit „Eintrag löschen“/„Abbrechen“, Fokus auf „Abbrechen“
	await expect(page.getByRole('dialog')).toContainText(/Eintrag vom \d+\.\d+\. löschen\?/);
	await expect(page.getByRole('dialog').getByRole('button', { name: 'Abbrechen' })).toBeFocused();
	await page.getByRole('dialog').getByRole('button', { name: 'Eintrag löschen' }).click();
	await expect(page.locator('.list li')).toHaveCount(20);
	await expect.poll(() => db.user.body_log.length).toBe(21);
	await expect.poll(() => db.user.profile.weight_kg).toBe(88); // Profil folgt wieder dem neuesten Eintrag
	await page.getByRole('button', { name: 'Alle 21 Einträge anzeigen' }).click();
	await expect(page.locator('.list li')).toHaveCount(21);
	await page.getByRole('button', { name: 'Nur die letzten 20 anzeigen' }).click();
	await expect(page.locator('.list li')).toHaveCount(20);

	// Körper-CSV seit E2 unter Einstellungen, „Daten und Datenschutz“; auf Körper ein Textlink dorthin
	await page.getByRole('link', { name: 'CSV-Export in den Einstellungen' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/daten#export$/);
	const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Körperdaten als CSV' }).click()]);
	expect(dl.suggestedFilename()).toBe(`koerper-${today()}.csv`);
	const csv = await readFile(await dl.path(), 'utf8');
	expect(csv).toContain('Datum;Gewicht (kg);Körperfett (%);Taille (cm)');
	expect(csv).toContain(`${daysAgo(1)};88;;`);
});

test('Nachgetragener älterer Tag ändert das Profilgewicht nicht; Körperfett aus den Einstellungen landet im Verlauf', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88 };
	db.user.body_log = [{ date: daysAgo(1), kg: 88 }];
	await login(page);
	await page.goto('/koerper');
	await page.getByLabel('Tag').fill(daysAgo(10));
	await page.getByLabel('Gewicht in kg').fill('89,5');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect.poll(() => db.user.body_log).toEqual([{ date: daysAgo(10), kg: 89.5 }, { date: daysAgo(1), kg: 88 }]);
	expect(db.user.profile.weight_kg).toBe(88);
	expect(db.patches.some((p) => 'profile' in p)).toBe(false);

	await page.getByRole('link', { name: 'Einstellungen', exact: true }).click();
	await page.getByRole('link', { name: /^Körper und Puls/ }).click();
	await page.getByLabel('Körperfett (%)').fill('21');
	await expect.poll(() => db.user.body_log.at(-1)).toEqual({ date: today(), fat: 21 });
	await page.getByLabel('Größe (cm)').fill('182');
	await expect.poll(() => db.user.profile.height_cm).toBe(182);
	expect(db.user.body_log.length).toBe(3); // Größe gehört nicht in den Verlauf
	await page.getByRole('link', { name: 'Körper', exact: true }).click();
	await expect(row(page, 'Körperfett')).toContainText('21');
	await expect(row(page, 'BMI')).toContainText('26,6');
});

test('F3 b nur für heute: ein nachgetragener Tag lässt „Heute …“ ruhig und verbraucht die Rückmeldung nicht', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88 };
	db.user.body_log = [{ date: today(), kg: 88 }];
	await login(page);
	await page.goto('/koerper');
	const seenWeight = () => page.evaluate(() => JSON.parse(localStorage.getItem('tl-moments') || '{}').weight || '');
	await page.getByRole('button', { name: 'Tag: anderen Tag eintragen' }).click();
	await page.getByLabel('Gewicht in kg').fill('88,4');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect.poll(() => db.user.body_log.length).toBe(2);
	await page.waitForTimeout(300);
	await expect(page.locator('.todayrow.flash')).toHaveCount(0);
	expect(await seenWeight()).toBe('');
	// der heutige Eintrag bekommt danach seine Rückmeldung
	await page.getByRole('button', { name: 'Ändern: heutiger Eintrag' }).click();
	await page.getByLabel('Gewicht in kg').fill('87,9');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect.poll(seenWeight).toBe(today());
});

test('Kein Eintrag in der Zukunft; Taille/Größe ab BMI 35 ohne Einordnung', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 105, height_cm: 170 };
	db.user.body_log = [{ date: daysAgo(1), kg: 105, waist: 110 }];
	await login(page);
	await page.goto('/koerper');
	await expect(row(page, 'BMI')).toContainText('36,3');
	await expect(row(page, 'Taille/Größe')).toContainText('0,65');
	await expect(row(page, 'Taille/Größe')).toContainText('bei BMI ab 35 nicht eingeordnet');
	await page.getByText('Wie wird gerechnet?').click();
	await expect(page.locator('.method')).toContainText('auch bei viel Muskelmasse. Bei deinem BMI gilt diese Einordnung laut Leitlinie nicht.');
	await page.getByLabel('Tag').fill(daysAgo(-1));
	await page.getByLabel('Gewicht in kg').fill('104');
	// L-V10: Grund steht über dem Knopf, der Knopf ist gesperrt
	await expect(page.getByTestId('form-block')).toHaveText('Datum liegt in der Zukunft');
	await expect(page.getByRole('button', { name: /^Eintragen$/i })).toBeDisabled();
	expect(db.user.body_log).toEqual([{ date: daysAgo(1), kg: 105, waist: 110 }]);
});

test('Startseite nach dem Anmelden: heute eingetragenes Gewicht steht da statt des Eingabefelds', async ({ page }) => {
	const db = await mockApi(page);
	db.user.body_log = [{ date: daysAgo(3), kg: 89 }, { date: today(), kg: 88.4 }];
	await login(page);
	await expect(page.locator('a.bodyrow')).toContainText('Heute 88,4 kg');
	await expect(page.getByLabel('Gewicht heute in kg')).toHaveCount(0);
});

test('Ziel ohne Gewicht im Verlauf: die Ziel-Karte bleibt der Einstieg zu „Größe und Ziel“', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, height_cm: 182, goal_kg: 80 };
	db.user.body_log = [{ date: daysAgo(3), waist: 90 }];
	await login(page);
	await page.goto('/koerper');
	const goal = page.getByTestId('goal-card');
	await expect(goal).toContainText('Ziel 80\u00a0kg');
	await expect(goal).toContainText('Erst Gewicht eintragen');
	await goal.getByRole('button', { name: 'Ändern: Größe und Ziel' }).click();
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await expect(sheet.getByLabel('Zielgewicht (kg)')).toHaveValue('80');
	await sheet.getByLabel('Zielgewicht (kg)').fill('');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect(sheet).toBeHidden();
	await expect.poll(() => db.user.profile.goal_kg).toBeFalsy();
	await expect(page.getByRole('button', { name: 'Ziel festlegen' })).toBeVisible();
});

test('Info-Blase hinter einem Sheet: Escape schließt das Sheet, danach die Blase', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88, height_cm: 182 };
	db.user.body_log = [{ date: daysAgo(2), kg: 88 }];
	await login(page);
	await page.goto('/koerper#weitere-werte');
	await page.getByRole('button', { name: 'Warum: BMI' }).click();
	await expect(page.locator('#xi-bmi')).toBeVisible();
	// mit der Tastatur öffnen: ein Tipp daneben schlösse die Blase schon (L-T00)
	await page.getByRole('button', { name: 'Ziel festlegen' }).focus();
	await page.keyboard.press('Enter');
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await expect(sheet).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await expect(page.locator('#xi-bmi')).toBeVisible();
	await page.getByRole('button', { name: 'Warum: BMI' }).focus();
	await page.keyboard.press('Escape');
	await expect(page.locator('#xi-bmi')).toHaveCount(0);
});

test('Heutiger Eintrag kommt erst mit dem Abgleich: angefangene Eingabe bleibt samt Schutz vor dem Neuladen', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 80 };
	db.user.body_log = [{ date: daysAgo(1), kg: 80 }];
	await login(page);
	await page.goto('/koerper');
	const input = page.getByLabel('Gewicht in kg');
	await input.fill('78,4');
	// ein anderes Gerät hat heute schon eingetragen; der Abgleich (hier bei „online“) bringt den Eintrag nach
	db.user.body_log = [{ date: daysAgo(1), kg: 80 }, { date: today(), kg: 78.9 }];
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect(page.getByText('Für diesen Tag gibt es schon Werte (78,9 kg).', { exact: false })).toBeVisible();
	await expect(input).toHaveValue('78,4');
	await expect(input).toBeFocused();
	await expect(page.locator('form[data-unsaved]')).toHaveCount(1);
	await expect(page.locator('.todayrow')).toHaveCount(0);
	// ohne Fokus und ohne Eingabe: wieder die Zeile
	await page.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page.locator('.todayrow')).toContainText('Heute 78,9 kg');
});

test('Körper ohne Einträge: kein Zeitraum-Segment ohne Wirkung; mit Verlauf ist es da (Korrektur B2, B32)', async ({ page }) => {
	const db = await mockApi(page);
	db.user.body_log = [];
	await login(page);
	await page.goto('/koerper');
	await expect(page.getByText('Ab zwei Einträgen erscheint hier der Gewichtsverlauf.')).toBeVisible();
	await expect(page.getByRole('radiogroup', { name: 'Zeitraum' })).toHaveCount(0);
	db.user.body_log = [{ date: daysAgo(2), kg: 80 }, { date: daysAgo(1), kg: 79.8 }];
	await page.reload();
	await expect(page.getByRole('img', { name: 'Gewicht im Verlauf' })).toBeVisible();
	await expect(page.getByRole('radiogroup', { name: 'Zeitraum' })).toBeVisible();
});

test('Energie und Eiweiß (P56-1): Tagesbedarf, Training der letzten 7 Tage, Eiweiß; ohne Profil und BMI ab 30', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 80, height_cm: 180 };
	db.user.body_log = [{ date: daysAgo(1), kg: 80 }];
	await login(page);
	await page.goto('/koerper');
	const acc = page.locator('details#energie');
	await expect(acc).toContainText('Energie und Eiweiß');
	await expect(acc.locator('summary')).toContainText(/Eiweiß 110–\u2060?160/); // Bereich ohne Umbruch (U+2060 nach dem Strich, `keepRange`)
	await acc.locator('summary').first().click();
	await expect(page.getByTestId('energy')).toContainText('Alltag ohne Einheiten');
	await expect(page.getByTestId('energy-protein')).toContainText(/110–\u2060?160\sg am Tag/);
	await expect(acc).toContainText('etwa 20–40 g je Portion');
	await expect(acc).toContainText('mit dem Behandlungsteam klären');

	db.user.profile = { weight_kg: 120, height_cm: 180 };
	db.user.body_log = [{ date: daysAgo(1), kg: 120 }];
	await page.evaluate(() => localStorage.clear());
	await login(page);
	await page.goto('/koerper');
	await page.locator('details#energie summary').first().click();
	await expect(page.getByTestId('energy-protein')).toContainText('1,4–2,0 g je kg');
	await expect(page.getByTestId('energy-bmi')).toBeVisible();
	await expect(page.locator('details#energie')).toContainText('Für die Rechnung braucht die App Geschlecht, Jahrgang und Gewicht.');
	await expect(page.locator('details#energie').getByRole('link', { name: 'Ergänzen' })).toBeVisible();
});
