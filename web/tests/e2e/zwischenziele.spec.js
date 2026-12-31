import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

// Zwischenziele zum Zielgewicht (P4-4, docs/konzepte/koerper-p4.md 3.3): Start beim Speichern des Ziels,
// Liste und Linien im Verlauf, Hinweis einmal je Konto, neuer Start bei einem anderswo geänderten Ziel.

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
const daysAgo = (n) => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const row = (page, name) => page.locator('.xrow', { has: page.locator('.xk', { hasText: new RegExp(`^${name}$`) }) });
const shortDay = (key) => new Date(key + 'T12:00:00Z').toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
// 28 Tage gleichmäßig −0,1 kg/Tag bis gestern: 84,0 → 81,3 kg, Ø 7 Tage zuletzt 81,6 kg
const falling = () => Array.from({ length: 28 }, (_, i) => ({ date: daysAgo(28 - i), kg: Math.round((84 - 0.1 * i) * 10) / 10 }));

test('Ziel setzen: Start aus Ø 7 Tage, Liste, Linien im Diagramm und Unterzeile zum nächsten Zwischenziel', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 81.3 };
	db.user.body_log = falling();
	await login(page);
	await page.goto('/koerper');
	await expect(page.getByRole('heading', { name: 'Zwischenziele' })).toHaveCount(0);

	await page.getByRole('button', { name: 'Ziel festlegen' }).click(); // ohne Ziel nur die Handlung, ohne doppelte Beschriftung
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await sheet.getByLabel('Zielgewicht (kg)').fill('76');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect(sheet).toBeHidden();
	await expect.poll(() => db.user.body_more?.goal).toEqual({ kg: 76, start: 81.6, from: today(), seen: [] });

	const steps = page.locator('ol.steps li');
	await expect(steps).toHaveCount(3);
	await expect(steps.nth(0)).toContainText(/80\s*kg\s*nächstes · ca\. 2\s+Wochen/);
	await expect(steps.nth(0)).toHaveClass(/next/);
	await expect(steps.nth(1)).toContainText(/78\s*kg\s*danach/);
	await expect(steps.nth(2)).toContainText(/76\s*kg\s*Ziel/);
	await expect(page.getByRole('heading', { name: 'Zwischenziele' })).toBeVisible();

	const chart = page.getByRole('img', { name: /^Gewicht im Verlauf/ });
	// Im Diagramm nur das nächste Zwischenziel (noch keins erreicht), die übrigen stehen in der Liste.
	await expect(chart.locator('line.mark')).toHaveCount(1);
	await expect(chart.locator('text.marktx')).toHaveText(['Zwischenziel 80 kg']);
	// das Ziel (76 kg) liegt weit unter den Werten und staucht die Kurve nicht mehr (31. 12. 2026)
	await expect(chart.locator('line.goal')).toHaveCount(0);

	// Die bisherige Prognose bleibt, die Unterzeile zum nächsten Zwischenziel kommt dazu.
	await expect(row(page, 'Prognose')).toContainText('−0,7 kg/Woche');
	await expect(page.locator('.nextmile')).toHaveText(/^nächstes: 80\s+kg · ca\. 2\s+Wochen$/);

	// Dasselbe Ziel noch einmal speichern behält den Start.
	const patches = db.patches.length;
	await page.getByRole('button', { name: 'Ändern: Größe und Ziel' }).click();
	await sheet.getByLabel('Größe (cm)').fill('180');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.user.profile.height_cm).toBe(180);
	expect(db.patches.slice(patches).some((p) => 'body_more' in p)).toBe(false);
});

test('Erreicht über Ø 7 Tage: Hinweis einmal, nicht nach Neuladen, bleibt in Liste und Diagramm', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 79.6, goal_kg: 76 };
	// Start 82,4 vor 20 Tagen; seit 8 Tagen 79,8–79,6 kg → Ø unter 80 ab dem 2. dieser Tage
	db.user.body_log = [
		{ date: daysAgo(20), kg: 82.4 }, { date: daysAgo(14), kg: 81 }, { date: daysAgo(8), kg: 79.8 },
		{ date: daysAgo(6), kg: 79.7 }, { date: daysAgo(3), kg: 79.6 }
	];
	db.user.body_more = { v: 1, defs: [], hide: [], log: [], goal: { kg: 76, start: 82.4, from: daysAgo(20), seen: [] } };
	await login(page);
	await page.goto('/koerper');

	const msg = page.locator('.milemsg');
	await expect(msg).toHaveText(/^Zwischenziel 80\skg erreicht\. Noch \d+(,\d)?\skg bis 78\skg\.$/); // Erfolgsmoment mit dem nächsten Schritt (V45)
	await expect(page.getByTestId('mile-ring')).toBeVisible();
	await expect(page.getByTestId('goal-card').locator('.milemsg')).toHaveCount(1); // grüne Zeile oben in der Ziel-Karte (L-V09)
	await expect(msg).toHaveAttribute('role', 'status');
	await expect.poll(() => db.user.body_more.goal.seen).toEqual([80]);
	const steps = page.locator('ol.steps li');
	await expect(steps.nth(0)).toContainText(`erreicht am ${shortDay(daysAgo(6))}`);
	await expect(steps.nth(0)).toHaveClass(/done/);
	await expect(steps.nth(1)).toContainText('78');
	await expect(steps.nth(1)).toHaveClass(/next/);
	// Diagramm: das zuletzt erreichte und das nächste Zwischenziel
	const chart = page.getByRole('img', { name: /^Gewicht im Verlauf/ });
	await expect(chart.locator('line.mark')).toHaveCount(2);
	await expect(chart.locator('line.mark.reached')).toHaveCount(1);

	await page.reload();
	await expect(steps.nth(0)).toContainText('erreicht am');
	await expect(msg).toHaveCount(0);

	// Auch ein anderes Gerät (Stand vom Server, ohne lokalen Cache) meldet es nicht noch einmal.
	await page.evaluate(() => localStorage.removeItem('tl-body_more'));
	await page.goto('/');
	await page.goto('/koerper');
	await expect(steps.nth(0)).toContainText('erreicht am');
	await expect(msg).toHaveCount(0);
});

test('Ziel anderswo geändert (älterer Client, anderes Gerät): beim Öffnen neuer Start, kein Hinweis', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 81.3, goal_kg: 76 };
	db.user.body_log = falling();
	db.user.body_more = { v: 1, defs: [], hide: [], log: [], neu: { x: 1 }, goal: { kg: 78, start: 86, from: daysAgo(60), seen: [84, 82, 80] } };
	await login(page);
	await page.goto('/koerper');
	await expect.poll(() => db.user.body_more.goal).toEqual({ kg: 76, start: 81.6, from: today(), seen: [] });
	expect(db.user.body_more.neu).toEqual({ x: 1 }); // unbekannte Schlüssel eines neueren Clients bleiben
	await expect(page.locator('ol.steps li')).toHaveCount(3);
	await expect(page.locator('ol.steps li').first()).toContainText('nächstes');
	await expect(page.locator('.milemsg')).toHaveCount(0);

	// Ziel gelöscht: goal entfällt, Liste und Linien verschwinden.
	await page.getByRole('button', { name: 'Ändern: Größe und Ziel' }).click();
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await sheet.getByLabel('Zielgewicht (kg)').fill('');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.user.body_more.goal).toBeUndefined();
	await expect(page.locator('ol.steps')).toHaveCount(0);
	await expect(page.getByRole('img', { name: /^Gewicht im Verlauf/ }).locator('line.mark')).toHaveCount(0);
});

test('Ohne Netz: Ziel setzen zeigt die Zwischenziele sofort, Start wird später hochgeladen', async ({ page, context }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 81.3 };
	db.user.body_log = falling();
	await login(page);
	await page.goto('/koerper');
	await context.setOffline(true);
	await page.getByRole('button', { name: 'Ziel festlegen' }).click(); // ohne Ziel nur die Handlung, ohne doppelte Beschriftung
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await sheet.getByLabel('Zielgewicht (kg)').fill('76');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.locator('ol.steps li')).toHaveCount(3);
	expect(db.user.body_more).toBeUndefined();
	await context.setOffline(false);
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect.poll(() => db.user.body_more?.goal).toEqual({ kg: 76, start: 81.6, from: today(), seen: [] });
});

// Große Spanne (Review): höchstens zwei Linien im Diagramm, Liste kurz, Beschriftungen frei von Daten und Linien,
// Zeile zum nächsten Zwischenziel höchstens zwei Zeilen – bei 360 px, hell und dunkel.
for (const scheme of ['light', 'dark']) {
	test(`Große Spanne 123,5 → 90 kg bei 360 px (${scheme}): zwei Linien, kurze Liste, lesbare Beschriftungen`, async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 780 });
		await page.emulateMedia({ colorScheme: scheme });
		const db = await mockApi(page);
		db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 115.5, goal_kg: 90 };
		// 60 Tage gleichmäßig von 123,5 auf 115,5 kg: 122 … 116 erreicht, 114 als nächstes
		db.user.body_log = Array.from({ length: 61 }, (_, i) => ({ date: daysAgo(61 - i), kg: Math.round((123.5 - (8 * i) / 60) * 10) / 10 }));
		db.user.body_more = { v: 1, defs: [], hide: [], log: [], goal: { kg: 90, start: 123.5, from: daysAgo(61), seen: [122, 120, 118, 116] } };
		await login(page);
		await page.goto('/koerper');

		await page.locator('#zwischenziele > summary').click(); // Akkordeon (V9)
		const top = page.locator('ol.steps.top > li');
		await expect(top).toHaveCount(5);
		await expect(top.nth(0)).toContainText(/122–118\s*kg\s*3 Zwischenziele erreicht/);
		await expect(top.nth(1)).toContainText(/116\s*kg\s*erreicht am/);
		await expect(top.nth(2)).toContainText(/114\s*kg\s*nächstes/);
		await expect(top.nth(3)).toContainText('Weitere Zwischenziele (11)');
		await expect(top.nth(4)).toContainText(/90\s*kg\s*Ziel/);
		await expect(top.nth(3).locator('ol.steps li')).toHaveCount(11);
		await expect(top.nth(3).locator('ol.steps li').first()).toBeHidden();
		await top.nth(3).getByText('Weitere Zwischenziele (11)').click();
		await expect(top.nth(3).locator('ol.steps li').first()).toContainText(/112\s*kg\s*danach/);

		const chart = page.getByRole('img', { name: /^Gewicht im Verlauf/ });
		await chart.scrollIntoViewIfNeeded();
		await expect(chart.locator('line.mark')).toHaveCount(2);
		// Keine Beschriftung überlappt eine andere, den Endwert, eine Linie oder die Daten (Punkte).
		const clash = await chart.evaluate((svg) => {
			const box = (el) => el.getBoundingClientRect();
			const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
			const labels = [...svg.querySelectorAll('text.marktx, text.goaltx, text.end')].map(box);
			const lines = [...svg.querySelectorAll('line.mark, line.goal')].map(box);
			const dots = [...svg.querySelectorAll('circle.dot')].map(box);
			const out = [];
			labels.forEach((a, i) => labels.forEach((b, j) => { if (i < j && over(a, b)) out.push(`Text ${i}/${j}`); }));
			const tags = [...svg.querySelectorAll('text.marktx, text.goaltx')].map(box);
			tags.forEach((t, i) => {
				for (const l of lines) if (l.top > t.top + 2 && l.top < t.bottom - 2) out.push(`Linie durch Text ${i}`);
				for (const d of dots) if (over(t, d)) out.push(`Punkt in Text ${i}`);
			});
			return out;
		});
		expect(clash).toEqual([]);
		await expect(chart.locator('text.goaltx')).toHaveCount(0); // 90 kg liegt weit weg, steht in der Liste

		// Zeile „Zwischenziel“ in „Weitere Werte“ (N13: aus der Ziel-Zelle dorthin) höchstens zwei Zeilen
		await page.getByText('Weitere Werte', { exact: true }).click();
		const sub = page.locator('.nextmile');
		await expect(sub).toBeVisible();
		await expect(sub).toContainText(/^nächstes: 114\s+kg/);
		const lines = await sub.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
		expect(lines).toBeLessThanOrEqual(2);
	});
}

test('Ziel laut Kachel erreicht (letzter Eintrag), Ø noch darüber: keine Unterzeile zum Zwischenziel', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 76.2, goal_kg: 76 };
	db.user.body_log = [
		{ date: daysAgo(20), kg: 82.4 }, { date: daysAgo(6), kg: 80.5 }, { date: daysAgo(4), kg: 80 },
		{ date: daysAgo(2), kg: 79.5 }, { date: daysAgo(1), kg: 76.2 }
	];
	db.user.body_more = { v: 1, defs: [], hide: [], log: [], goal: { kg: 76, start: 82.4, from: daysAgo(20), seen: [80] } };
	await login(page);
	await page.goto('/koerper');
	await expect(page.getByTestId('goal-card')).toContainText('Erreicht');
	await expect(page.locator('ol.steps li.next')).toContainText('78');
	await expect(page.locator('.nextmile')).toHaveCount(0);
	await page.locator('#zwischenziele > summary').click(); // Akkordeon (V9)
	await expect(page.getByText(/Erreicht zählt, sobald Ø 7 Tage den Wert erreicht\./)).toBeVisible();
});
