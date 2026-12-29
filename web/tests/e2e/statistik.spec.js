import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions, startRoutine, endTraining, logSet } from '../helpers/mock-api.js';

// Statistik „Deine Zahlen“ (Wahl des Nutzers 18. 12. 2026, Variante B) und ihre drei Momente: Zeile im Abschluss,
// Zeile auf Start nach erreichtem Soll, Hinweis am Monatsanfang. Feste Uhr in Wien; pro Woche Montag und Mittwoch eine
// Krafteinheit mit 90 min Ausdauer (Soll sicher erreicht).

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const MON = (ymd) => new Date(`${ymd}T12:00:00Z`);
const day = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };
const ymd = (d) => d.toISOString().slice(0, 10);
// Montage ab 6.7.2026 bis vor `until`; je Montag Mo und Mi um 17 Uhr Wien (16 Uhr UTC)
function twice(until) {
	const list = [];
	for (let m = MON('2026-07-06'); m < until; m = day(m, 7)) {
		for (const d of [m, day(m, 2)]) if (d < until) list.push({ started: `${ymd(d)} 16:00:00.000Z`, title: 'Kraft', duration_min: 60, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 90 }] });
	}
	return presetSessions(list);
}

test('Verlauf: Karte „Deine Zahlen“ mit Schnitt, Monaten, Vergleich und „Mehr Zahlen“; Start: zwei Zeilen und Monatszeile', async ({ page }) => {
	const now = new Date('2026-12-18T11:00:00Z'); // Freitag 12 Uhr Wien
	await page.clock.setFixedTime(now);
	await mockApi(page, { preset: twice(now) });
	await login(page);

	// Start: Woche geschafft (Mo 14., Mi 16.) – zwei Zeilen mit Icon, keine Serie mehr in der Ringmitte
	const status = page.getByTestId('week-status');
	// erste Zeile: Trainersatz der Woche (WK4, ohne Schlusspunkt); die Serie als zweite Zeile, außer der Satz nennt sie schon
	await expect(status.locator('li').first()).toHaveText(/^(Woche geschafft|Soll erfüllt)/);
	await expect(status.locator('li').first()).toHaveAttribute('data-icon', 'done');
	const rows = await status.locator('li').count();
	if (rows === 2) await expect(status.locator('li').nth(1)).toHaveText(/^\d+\sWochen? in Folge$/);
	else await expect(status.locator('li').first()).toContainText('Wochen');
	await expect(page.locator('.week .streak')).toHaveCount(0);
	const row = page.getByTestId('month-row-start');
	await expect(row).toContainText('5\u00a0Einheiten im Dezember');
	await expect(row).toContainText('Bis 18.11. waren es 6.');
	await expect(row).toHaveAttribute('href', '/verlauf#deine-zahlen');

	await page.goto('/verlauf');
	const card = page.getByTestId('month-stats');
	await card.scrollIntoViewIfNeeded();
	await expect(card.getByRole('heading', { name: 'Deine Zahlen' })).toBeVisible();
	await expect(card.getByTestId('month-hero')).toHaveText('2');
	await expect(card).toContainText('Einheiten pro Woche');
	await expect(card).toContainText('Ø der letzten 12\u00a0Wochen');
	await expect(card.getByRole('img')).toHaveAttribute('aria-label', 'Einheiten je Monat: Juli 8, August 9, September 9, Oktober 8, November 9, Dezember 5 (läuft)');
	await expect(card.locator('.legend')).toContainText('Ø 9\u00a0Einheiten je Monat'); // Ø mit Wort, nicht nur „Ø 9 je Monat“
	await expect(card.getByTestId('month-compare')).toHaveText('Bis 18.11. waren es 6.');
	await expect(card.getByTestId('month-coach')).toHaveCount(0); // 5 gegen 6: kein Trainersatz
	await expect(card.locator('.tl-kpi-label')).toHaveText(['Zeit gesamt', 'Ø Dauer', 'Woche geschafft']);
	await expect(card.locator('.tl-kpi-value')).toHaveText(['5\u00a0h', '60\u00a0min', '12\u00a0von 12']);
	await card.getByText('Mehr Zahlen').click();
	await expect(card).toContainText('Seit Beginn');
	await expect(card.locator('.rows li')).toHaveText([/^Arbeitssätze/, /^Ausdauer.*450\u00a0min$/, /^Meist trainiert.*Mo und Mi$/]);
	// „Wochen im Detail“ nennt das Soll nicht mehr (Dublette zu „Soll erreicht“)
	await expect(page.locator('#wochen > summary')).not.toContainText('Soll');
});

test('Monatsanfang: Hinweis „9 Einheiten im November“ führt in den Verlauf und kommt danach nicht wieder', async ({ page }) => {
	const now = new Date('2026-12-02T09:00:00Z'); // Mittwoch 10 Uhr Wien
	await page.clock.setFixedTime(now);
	await mockApi(page, { preset: twice(MON('2026-12-01')) });
	await login(page);
	const hints = page.getByTestId('start-hints');
	await expect(hints).toBeVisible();
	if ((await hints.getAttribute('data-first')) !== 'month_review') await hints.getByRole('button', { name: /Noch \d Hinweis/ }).click();
	const hint = page.getByTestId('month-review');
	await expect(hint).toContainText('9\u00a0Einheiten im November');
	await expect(hint).toContainText(/Keine Woche ausgelassen\.|Dein stärkster Monat bisher\./);
	await hint.click();
	await expect(page).toHaveURL(/\/verlauf/);
	await expect(page.getByTestId('month-stats')).toBeVisible();
	await page.goto('/');
	await expect(page.getByTestId('week-status').or(page.getByTestId('other-routine')).first()).toBeVisible();
	await expect(page.getByTestId('month-review')).toHaveCount(0);
});

test('Abschluss: „n. Einheit im Monat“ mit Vergleich zum Vormonat', async ({ page }) => {
	await mockApi(page, { preset: presetSessions([]) });
	await login(page);
	await startRoutine(page);
	await logSet(page);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor(); // mit Feier steht dort ein Trainersatz (Countdown-Paket)
	const month = new Date().toLocaleDateString('de-AT', { month: 'long', timeZone: 'Europe/Vienna' });
	await expect(page.getByTestId('month-line')).toContainText(`1. Einheit im ${month}`);
});
