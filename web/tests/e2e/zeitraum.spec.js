import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions } from '../helpers/mock-api.js';

// Paket 3 Auswertung (24. 12. 2026): Zeitraum Woche | Monat | Jahr mit Blättern, Kalender im Monat, Jahresbild,
// Trainingslast mit Ø 4 Wochen und „Zuletzt belastet“ mit Körperkarte. Feste Uhr in Wien (Freitag, 18. 12. 2026).

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const NOW = new Date('2026-12-18T11:00:00Z');
const MON = (ymd) => new Date(`${ymd}T12:00:00Z`);
const day = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };
const ymd = (d) => d.toISOString().slice(0, 10);
// Ab 5.10.2026 pro Woche Montag und Mittwoch Kraft (60 min, Anstrengung 7, 80 min Rad, also 160 min Ausdauer pro Woche), dazu Do, 17.12.
function sessions() {
	const list = [];
	const one = (d, extra = {}) => ({ started: `${ymd(d)} 16:00:00.000Z`, title: 'Ganzkörper · Kraft', duration_min: 60, rpe: 7,
		sets: [{ key: 'bp', kg: 80, reps: 10 }, { key: 'bp', kg: 80, reps: 10 }, { key: 'bp', kg: 80, reps: 10 }], cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 80 }], ...extra });
	for (let m = MON('2026-10-05'); m < NOW; m = day(m, 7)) for (const d of [m, day(m, 2)]) if (d < NOW) list.push(one(d));
	list.push(one(MON('2026-12-17')));
	return presetSessions(list);
}
async function open(page, path = '/verlauf') {
	await page.clock.setFixedTime(NOW);
	await mockApi(page, { preset: sessions() });
	await login(page);
	await page.goto(path);
	await page.getByTestId('period-nav').waitFor();
}
const title = (page) => page.getByTestId('period-title');

test('Zeitraum: laufende Woche zuerst, Monat blättern, Tag führt zur Einheit, Adresse hält den Zeitraum', async ({ page }) => {
	await open(page);
	const nav = page.getByTestId('period-nav');
	await expect(nav.getByRole('radio', { name: 'Woche' })).toHaveAttribute('aria-checked', 'true');
	await expect(title(page)).toHaveText(/^KW\u00a051\s+14\.12\.–20\.12\.$/);
	await expect(nav.getByRole('button', { name: 'Nächste Woche' })).toBeDisabled();
	await expect(page.getByTestId('series-path')).toBeVisible(); // die laufende Woche bleibt, wie sie war
	await expect(page).not.toHaveURL(/[?&]z=/);

	await nav.getByRole('radio', { name: 'Monat' }).click();
	await expect(title(page)).toHaveText(/^Dezember 2026\s+KW\u00a049–53$/);
	await expect(nav.getByRole('button', { name: 'Nächster Monat' })).toBeDisabled();
	await expect(page.getByTestId('series-path')).toHaveCount(0);
	await nav.getByRole('button', { name: 'Vorheriger Monat' }).click();
	await expect(title(page)).toHaveText(/^November 2026\s+KW\u00a045–48$/);
	await expect(page).toHaveURL(/tab=woche&z=monat&d=2026-11/);

	const kpis = page.getByTestId('period-kpis');
	await expect(kpis.locator('.tl-kpi-label')).toHaveText(['Einheiten', 'Ausdauer', 'Soll erreicht']);
	// 2.–30.11.: Mo 2., 9., 16., 23., 30. und Mi 4., 11., 18., 25. = 9 Einheiten zu je 80 min; die Woche vom 30.11. zählt zum Dezember
	await expect(kpis.locator('.tl-kpi-value')).toHaveText(['9', '720\u00a0min', '4']);
	await expect(kpis).toContainText('von 4\u00a0Wochen');
	// Kalender ohne eigene Kopfzeile und ohne zweite Summenzeile (stehen darüber)
	const cal = page.getByTestId('month-calendar');
	await expect(cal.getByRole('button', { name: 'Vormonat' })).toHaveCount(0);
	await expect(cal.getByTestId('month-line')).toHaveCount(0);
	await expect(cal.locator('[data-day="2026-11-16"]')).toHaveAccessibleName(/^16\.11\., Mo\.?: Kraft/);

	// Wochen im Detail: nur die vier Wochen des Monats
	await page.getByText('Wochen im Detail').click();
	await expect(page.locator('table.weeks tbody tr td:first-child')).toHaveText(['48', '47', '46', '45']);

	// Wechsel der Art und zurück bleibt im November: erste Woche des Monats (KW 45), ihr Donnerstag liegt im November
	await nav.getByRole('radio', { name: 'Woche' }).click();
	await expect(title(page)).toHaveText(/^KW\u00a045\s+2\.11\.–8\.11\.$/);
	await nav.getByRole('radio', { name: 'Monat' }).click();
	await expect(title(page)).toHaveText(/^November 2026/);

	await page.reload();
	await expect(title(page)).toHaveText(/^November 2026/);
	await page.getByTestId('month-calendar').locator('[data-day="2026-11-16"]').click();
	await expect(page).toHaveURL(/\/einheiten\/bearbeiten\?id=/);
});

test('Jahr: Jahresbild scrollt im Rahmen, Monatstabelle, Monatsname öffnet den Monat', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	await open(page, '/verlauf?tab=woche&z=jahr&d=2026');
	await expect(title(page)).toHaveText('2026');
	const kpis = page.getByTestId('period-kpis');
	await expect(kpis.locator('.tl-kpi-label')).toHaveText(['Einheiten', 'Ausdauer', 'Soll erreicht']);
	await expect(kpis.locator('.tl-kpi-value').first()).toHaveText('23');
	const heat = page.getByTestId('year-heatmap');
	await expect(heat.getByRole('img')).toHaveAccessibleName('2026: 23 Einheiten an 23 Tagen');
	await expect(heat.locator('[data-day="2026-12-14"]')).toHaveAttribute('data-level', '3');
	await expect(heat.locator('[data-day="2026-12-15"]')).toHaveAttribute('data-level', '0');
	// die Seite scrollt nie waagrecht, nur das Jahresbild in seinem Rahmen; Beginn rechts bei der laufenden Woche
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	expect(await heat.locator('.scroll').evaluate((el) => el.scrollWidth > el.clientWidth && el.scrollLeft > 0)).toBe(true);
	// Monatsnamen als Tippziele ≥ 44 px
	const box = await heat.getByRole('button', { name: /^Nov\./ }).evaluate((el) => ({ width: el.offsetWidth, height: el.offsetHeight }));
	expect(box.height).toBeGreaterThanOrEqual(44);
	expect(box.width).toBeGreaterThanOrEqual(44);

	const rows = page.getByTestId('year-months').locator('tbody tr');
	await expect(rows).toHaveCount(3); // ab dem Monat der ersten Einheit
	expect(await rows.nth(1).getByRole('button').evaluate((el) => el.offsetWidth)).toBeGreaterThanOrEqual(44);
	await expect(heat.getByRole('button', { name: /^Sep\./ })).toBeDisabled(); // vor der ersten Einheit
	await expect(rows.nth(1)).toHaveText(/November\s*9\s*9\s*720\u00a0min\s*4\/4/);
	await rows.nth(1).getByRole('button', { name: 'November: Monat ansehen' }).click();
	await expect(title(page)).toHaveText(/^November 2026/);
	await expect(page).toHaveURL(/z=monat&d=2026-11/);
	// zurück ins Jahr: der Zeitraum, in dem der gezeigte Monat liegt
	await page.getByTestId('period-nav').getByRole('radio', { name: 'Jahr' }).click();
	await expect(title(page)).toHaveText('2026');
	await expect(page.getByTestId('period-nav').getByRole('button', { name: 'Vorheriges Jahr' })).toBeDisabled();
});

test('Frühere Woche: Einheiten der Woche, Trainingslast mit Ø 4 Wochen und Tabelle, ohne Bewertung', async ({ page }) => {
	await open(page, '/verlauf?tab=woche&z=woche&d=2026-11-16');
	await expect(title(page)).toHaveText(/^KW\u00a047\s+16\.11\.–22\.11\.$/);
	await expect(page.getByTestId('period-kpis').locator('.tl-kpi-value')).toHaveText(['2', '160\u00a0min']);
	const list = page.getByTestId('period-sessions').locator('li');
	await expect(list).toHaveCount(2);
	await expect(list.first()).toContainText('Mo., 16.11. · 60\u00a0min');

	await page.locator('.load > summary').click();
	await expect(page.getByTestId('load-key')).toContainText('Ø 4 Wochen');
	await expect(page.locator('path.avg')).toHaveCount(1);
	await page.getByText('Werte als Tabelle').click();
	const rows = page.getByTestId('load-table').locator('tbody tr');
	await expect(rows.first()).toHaveText(/47\s*840\s*840\s*2/); // 2 × 7 × 60
	await expect(rows.last()).toHaveText(/41\s*840\s*–\s*2/); // Ø erst ab der vierten Woche
	// nur beschreibend: kein Quotient, kein Band, keine Erholungsaussage
	await expect(page.locator('main')).not.toContainText(/erholt|Risiko|üblicher Bereich|akut|chronisch/i);

	await page.getByTestId('period-nav').getByRole('button', { name: 'Nächste Woche' }).click();
	await expect(title(page)).toHaveText(/^KW\u00a048/);
});

test('Zuletzt belastet: Körperkarte mit Liste, Stufen als Text, keine Erholungsaussage', async ({ page }) => {
	await open(page);
	const acc = page.locator('#zuletzt');
	await expect(acc.locator('summary').first()).toContainText('Beine & Gesäß · gestern');
	await acc.locator('summary').first().click();
	const box = page.getByTestId('recent-load');
	await expect(box.getByTestId('body-map')).toHaveAccessibleName(/^Zuletzt belastet: .*Beine & Gesäß gestern/);
	await expect(box.locator('.rows li')).toHaveCount(6);
	const legs = box.locator('.rows li[data-group="beine"]');
	await expect(legs).toHaveAttribute('data-level', '1');
	await expect(legs).toHaveText(/Beine & Gesäß\s*gestern · 9\u00a0Sätze/); // Mo 14., Mi 16., Do 17. je 3 Arbeitssätze
	await expect(box.locator('.rows li[data-group="brust"]')).toHaveText(/Brust\s*nicht in den letzten 4\u00a0Wochen/);
	await expect(box.locator('svg [data-group="beine"]').first()).toHaveAttribute('data-level', '1');
	await expect(box.locator('.rkey li')).toHaveText(['heute, gestern', 'vor 2–3 Tagen', 'vor 4–7 Tagen', 'länger her']);
	await box.getByText('Was zeigt das?').click();
	await expect(box).toContainText('Die App schätzt das nicht.');
	await expect(box).not.toContainText(/erholt|bereit|frisch/i);
});

test('360 px: Blättern ≥ 44 px, kein waagrechtes Scrollen in Monat und Jahr', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await open(page, '/verlauf?tab=woche&z=monat&d=2026-11');
	for (const name of ['Vorheriger Monat', 'Nächster Monat']) {
		// Layoutmaß statt boundingBox: Die läuft während der Eingangsbewegung der Seite um Bruchteile darunter (43,99998).
		const size = await page.getByRole('button', { name }).evaluate((el) => Math.min(el.offsetWidth, el.offsetHeight));
		expect(size).toBeGreaterThanOrEqual(44);
	}
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	await page.getByTestId('period-nav').getByRole('radio', { name: 'Jahr' }).click();
	await page.getByTestId('year-heatmap').waitFor();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('Zurück aus Einheit und Aktivität führt in den gezeigten Monat, nicht in die Einheiten-Liste', async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	const preset = sessions();
	preset.activities = [{ id: 'act1', user: 'u1', client_id: 'c-act1', started: '2026-11-21 09:00:00.000Z', type: 'wandern', duration_min: 60, intensity: 'mittel', note: '' }];
	await mockApi(page, { preset });
	await login(page);
	await page.goto('/verlauf?tab=woche&z=monat&d=2026-11');
	const cal = page.getByTestId('month-calendar');
	await cal.locator('[data-day="2026-11-16"]').click();
	await expect(page).toHaveURL(/einheiten\/bearbeiten\?id=.*von=zeitraum&z=monat&d=2026-11/);
	await page.locator('header').getByRole('link', { name: /Verlauf/ }).click();
	await expect(title(page)).toHaveText(/^November 2026/);

	await cal.locator('[data-day="2026-11-21"]').click();
	await expect(page).toHaveURL(/koerper\/aktivitaet\?id=act1&von=zeitraum/);
	await page.getByLabel(/Dauer/).fill('70');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(title(page)).toHaveText(/^November 2026/);
	await expect(page.getByText('Aktivität gespeichert, 70\u00a0Minuten zählen zum Soll.')).toBeVisible();
});

test('Übungen und Schulter: Zeitraum wie bei Ausdauer, „Letztes Mal“ und Bestwert bleiben über die ganze Zeit', async ({ page }) => {
	const list = sessions();
	list.sessions.forEach((x, i) => (x.shoulder = i % 4));
	await page.clock.setFixedTime(NOW);
	await mockApi(page, { preset: list });
	await login(page);
	for (const [path, scope] of [['/verlauf?tab=uebung&u=bp', page.getByRole('dialog')], ['/verlauf?tab=schulter', page.locator('#panel')]]) {
		await page.goto(path);
		const seg = scope.getByRole('radiogroup', { name: 'Zeitraum' });
		await expect(seg.getByRole('radio', { name: 'Alle' })).toHaveAttribute('aria-checked', 'true');
		const facts = scope.locator('.facts div');
		await expect(facts.nth(2)).toHaveText(/Einheiten\s*23/);
		const fixed = await facts.nth(0).innerText();
		const second = await facts.nth(1).innerText();
		await seg.getByRole('radio', { name: '30 T' }).click();
		await expect(facts.nth(2)).toHaveText(/Einheiten\s*10/);
		expect(await facts.nth(0).innerText()).toBe(fixed);
		expect(await facts.nth(1).innerText()).toBe(second);
		await scope.getByText('Werte als Tabelle').click();
		await expect(scope.locator('tbody tr')).toHaveCount(10); // 18.11. bis 17.12.
	}
});

test('Zeitraum erst, wenn etwas älter als 30 Tage ist; nach langer Pause steht statt des Diagramms ein Satz', async ({ page }) => {
	await page.clock.setFixedTime(NOW);
	const one = (d) => ({ started: `${d} 16:00:00.000Z`, title: 'Kraft', shoulder: 2, sets: [{ key: 'bp', kg: 80, reps: 10 }] });
	const db = await mockApi(page, { preset: presetSessions([one('2026-12-14')]) });
	await login(page);
	await page.goto('/verlauf?tab=uebung&u=bp');
	const sheet = page.getByRole('dialog');
	await expect(sheet.locator('.facts')).toBeVisible();
	await expect(sheet.getByRole('radiogroup', { name: 'Zeitraum' })).toHaveCount(0);
	db.sessions[0].started = '2026-10-05 16:00:00.000Z';
	await page.evaluate(() => localStorage.removeItem('tl-stats'));
	await page.reload();
	await sheet.getByRole('radio', { name: '30 T' }).click();
	await expect(sheet.getByText('In diesem Zeitraum gibt es keine Einheit mit dieser Übung.')).toBeVisible();
	await expect(sheet.getByText('Werte als Tabelle')).toHaveCount(0);
	await expect(sheet.getByRole('radio', { name: 'Alle' })).toBeVisible();
	await page.goto('/verlauf?tab=schulter');
	await page.locator('#panel').getByRole('radio', { name: '30 T' }).click();
	await expect(page.getByText('In diesem Zeitraum gibt es keinen Schulterwert.')).toBeVisible();
});
