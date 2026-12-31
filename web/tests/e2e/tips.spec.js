import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, startRoutine, presetRoutines, presetSessions, showTab } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';

// Tipps: Karte auf der Startseite unter „Heute“, „Warum?“ mit Quelle, „Verstanden“ am Konto, Einstellungen,
// in der Einheit höchstens eine Zeile (stagnation), nie in Mitteilungen.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const DAY = 86400000;
const ago = (days) => new Date(Date.now() - days * DAY - 3600000).toISOString();
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const settled = (page) => page.waitForFunction(() => !document.body.style.overflow && !document.querySelector('[role=dialog]'));

// Routinen wie nach der Migration; heute (in der Zeitzone des Browsers) steht der Krafttag im Plan
function withToday(extra = {}) {
	const p = presetRoutines({ phase: 'b' });
	p.user.notify.plan = [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }];
	return { ...p, ...extra, user: { ...p.user, ...(extra.user || {}) } };
}
const SHOULDER = [1, 1, 2, 1, 1, 2, 1, 1, 5];
const shoulderSessions = () => presetSessions(SHOULDER.map((v, i) => ({ started: ago(SHOULDER.length - i), shoulder: v, sets: [{ key: 'bp', kg: 60, reps: 12 }] })));

test('Startseite: Schulter-Tipp unter „Heute“, „Warum?“ mit Quelle, „Verstanden“ am Konto, Einstellungen', async ({ page }) => {
	const db = await mockApi(page, { preset: withToday(shoulderSessions()) });
	await login(page);
	await page.goto('/'); // Tipp wird beim Öffnen gewählt (Auswertungs-Cache jetzt geladen)
	const card = page.locator('article.tipcard');
	await expect(card).toContainText('Schulter: zuletzt 5');
	await expect(card).toContainText('Sonst meist um 1. Was war anders?');
	const below = await page.evaluate(() => !!(document.querySelector('.today-card, .early-card').compareDocumentPosition(document.querySelector('article.tipcard')) & Node.DOCUMENT_POSITION_FOLLOWING));
	expect(below).toBe(true);
	await expect.poll(() => db.user.tips?.seen?.shoulder_rise?.state).toBe('shown');

	await card.getByRole('button', { name: 'Warum: Schulter: zuletzt 5' }).click();
	const why = page.getByRole('dialog', { name: 'Schulter: zuletzt 5' });
	await expect(why).toContainText('Schulterwert der letzten Einheiten: 1, 1, 2, 1, 1, 2, 1, 1, 5');
	// Quellen zugeklappt, „ohne Beleg“ bleibt sichtbar (E-015, 31. 12. 2026)
	await expect(why.getByText('Faustregel, ohne Beleg')).toBeVisible();
	await expect(why.getByRole('link', { name: /Quelle öffnen/ }).first()).toBeHidden();
	await why.getByText(/^Grundlage: /).click();
	await expect(why).toContainText('Kolber 2010 · Review');
	await expect(why.locator('.src li').filter({ hasText: 'Kolber 2010' }).locator('small')).toHaveText('Übersicht'); // Evidenz-Hinweis (EVIDENCE_HINT)
	await expect(why).toContainText('Faustregel, ohne Beleg');
	await expect(why.getByRole('link', { name: /Quelle öffnen/ }).first()).toBeVisible();
	await expect(why.getByRole('link', { name: /Quelle öffnen/ }).first()).toHaveAttribute('href', /^https:\/\//);
	await page.keyboard.press('Escape');
	await settled(page);

	await card.getByRole('button', { name: 'Verstanden' }).click();
	await expect(card).toHaveCount(0);
	await expect.poll(() => db.patches.some((p) => p.tips?.seen?.shoulder_rise?.state === 'ok')).toBe(true);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(page.locator('article.tipcard')).toHaveCount(0);

	// Ausgeblendete zurücksetzen → wieder da
	await page.goto('/einstellungen/tipps');
	await page.getByRole('button', { name: 'Ausgeblendete Tipps zurücksetzen (1)' }).click();
	await expect(page.locator('main')).toContainText('Zurückgesetzt');
	await expect.poll(() => db.user.tips?.seen?.shoulder_rise).toBeUndefined();
	await page.goto('/');
	await expect(page.locator('article.tipcard')).toContainText('Schulter: zuletzt 5');

	// Hauptschalter aus → keine Karte; an, aber Sicherheit aus → keine Karte
	await page.goto('/einstellungen/tipps');
	await page.locator('#tipp-arten > summary').click(); // „Welche Tipps?“ ist eingeklappt (Ebene 3)
	await page.getByRole('switch', { name: /^Tipps anzeigen/ }).click();
	await expect(page.getByRole('switch', { name: 'Sicherheit', exact: true })).toBeDisabled();
	await expect.poll(() => db.user.tips?.on).toBe(false);
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(page.locator('article.tipcard')).toHaveCount(0);
	await page.goto('/einstellungen/tipps');
	await page.locator('#tipp-arten > summary').click(); // „Welche Tipps?“ ist eingeklappt (Ebene 3)
	await page.getByRole('switch', { name: /^Tipps anzeigen/ }).click();
	await page.getByRole('switch', { name: 'Sicherheit', exact: true }).click();
	await expect.poll(() => db.user.tips?.cats?.sicherheit).toBe(false);
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(page.locator('article.tipcard')).toHaveCount(0);

	// „Nicht mehr zeigen“ über das Menü
	await page.goto('/einstellungen/tipps');
	await page.locator('#tipp-arten > summary').click(); // „Welche Tipps?“ ist eingeklappt (Ebene 3)
	await page.getByRole('switch', { name: 'Sicherheit', exact: true }).click();
	await page.goto('/');
	await page.locator('article.tipcard').getByRole('button', { name: 'Weitere Optionen zum Tipp' }).click();
	await page.getByRole('dialog', { name: 'Optionen zum Tipp' }).getByRole('button', { name: 'Nicht mehr zeigen' }).click();
	await expect(page.locator('article.tipcard')).toHaveCount(0);
	await expect.poll(() => db.user.tips?.seen?.shoulder_rise?.state).toBe('never');
	expect(JSON.stringify(db.push)).not.toContain('Schulter: zuletzt');
});

test('Einheit: genau eine Tipp-Zeile (erste Übung im Plan), während der Pause unsichtbar', async ({ page }) => {
	const days = [29, 22, 15, 8, 1];
	const sessions = presetSessions(days.map((d) => ({ started: ago(d), sets: [...Array(3)].flatMap(() => [{ key: 'bp', kg: 100, reps: 12 }, { key: 'lz', kg: 50, reps: 12 }]) })));
	const db = await mockApi(page, { preset: withToday(sessions) });
	await login(page);
	await page.goto('/'); // Auswertungs-Cache geladen
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	const line = page.locator('.tipline');
	await expect(line).toHaveCount(1);
	await expect(item(page, 'Beinpresse').locator('.tipline')).toContainText('Seit 4 Einheiten gleich.');
	await expect(item(page, 'Latzug').locator('.tipline')).toHaveCount(0);
	await expect.poll(() => db.user.tips?.seen?.['stagnation:bp']?.state).toBe('shown');

	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click(); // Ende des Supersatzes: Pause
	await expect(page.locator('.rest.show')).toBeVisible();
	await expect(line).toHaveCount(0);
	for (let i = 0; i < 6; i++) await page.getByRole('button', { name: '−15 s: Pause kürzer' }).click();
	// M-02 (B1): „vorbei“ endet mit der nächsten Handlung
	await expect(page.locator('.rest.show')).toHaveAttribute('data-mode', 'over');
	await page.locator('section.step h2').click();
	await expect(page.locator('.rest.show')).toHaveCount(0);
	await expect(line).toHaveCount(1);

	// „Warum?“ mit „Verstanden“ im Sheet (Tipp-Zeile an der Beinpresse: ihren Reiter wählen)
	await showTab(page, 'Beinpresse');
	await line.getByRole('button', { name: 'Warum: Seit 4 Einheiten gleich' }).click();
	const why = page.getByRole('dialog', { name: 'Seit 4 Einheiten gleich' });
	await expect(why).toContainText('ACSM 2009 · Leitlinie');
	await expect(why).toContainText('Kassiano 2022');
	await why.getByRole('button', { name: 'Verstanden' }).click();
	await expect(line).toHaveCount(0);
	await expect.poll(() => db.user.tips?.seen?.['stagnation:bp']?.state).toBe('ok');
	expect(JSON.stringify(db.push)).not.toMatch(/Seit 4 Einheiten|ausreizen/);
});
