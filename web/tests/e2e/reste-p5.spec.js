import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { routineFingerprint } from '../../src/lib/plantrace.js';
import { mondayIn, addDays } from '../helpers/clock.js';

// Paket 5 „Kleine Reste“ (25. 12. 2026): gelernte Dauer im Zeitbudget, „Rest kürzen“ in der Einheit, Trainersatz vor
// dem letzten Satz, Grund der Pause im Wochen-Ritual.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const kraft3 = () => presetRoutines({ phase: 'b' });
const MONDAY = new Date('2026-12-07T08:00:00Z'); // Montag 9:00 in Wien
const daysAgo = (n) => new Date(MONDAY.getTime() - n * 86400000 + 7 * 3600000).toISOString();
const consent = (text) => [{ kind: 'a', given: true, text, policy: 24, source: 'policy', at: '2026-12-22T08:00:00Z' }];

test('Kürzer geht von der gelernten Dauer aus: dieselbe Zahl wie die Heute-Karte, mehr gekürzt als nach dem Modell', async ({ page }) => {
	await page.clock.setFixedTime(MONDAY);
	const p = kraft3();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	const rv = routineFingerprint(p.templates.find((t) => t.id === 'own_gk'));
	const s = (n, duration_min) => ({ started: daysAgo(n), kind: 'kraft', title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min, plan_trace: { v: 1, rv } });
	await mockApi(page, { preset: { ...p, ...presetSessions([s(21, 92), s(14, 96), s(7, 94)]) } });
	await login(page);
	const card = page.locator('.today-card');
	await expect(card.locator('.meta').first()).toContainText('ca.\u00a095\u00a0min');
	await card.getByRole('button', { name: /^Kürzer:/ }).click();
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await expect(sheet).toContainText('Ganzkörper · Kraft – meist ca. 95 min');
	await expect(sheet.getByRole('radio', { name: '60 min' })).toHaveAttribute('aria-checked', 'true');
	const preview = sheet.getByRole('status');
	// nach dem Modell (75 min) bliebe die Ausdauer bei 20 min; mit 95 min gelernt reicht das nicht
	await expect(preview).toContainText('Kürzer: Ausdauer 20 → 15 min');
	await expect(preview).toContainText('Kürzer als ca. 65 min geht es mit dieser Routine nicht.');
	await sheet.getByRole('button', { name: 'Mit ca. 65 min starten' }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await expect(page.getByRole('dialog', { name: 'Übersicht' }).locator('details.budget')).toContainText('meist ca. 95 min');
});

test('Rest kürzen: aus der Übersicht, Erfasstes bleibt, offene Sätze werden weniger, mit Rückgängig', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await page.getByRole('dialog', { name: 'Übersicht' }).getByRole('button', { name: 'Rest kürzen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du noch?' });
	await expect(sheet).toContainText(/Noch offen: ca\.\s\d+\smin/);
	await expect(page.getByRole('dialog', { name: 'Übersicht' })).toBeHidden(); // keine gestapelten Sheets
	await sheet.getByRole('radio', { name: '30 min' }).click();
	const preview = sheet.getByRole('status');
	await expect(preview).toContainText('Weniger Sätze: Hyperextension 3 → 2');
	await expect(preview).toContainText('Erfasstes bleibt');
	const go = sheet.getByRole('button', { name: /^Rest kürzen · ca\.\s\d+\smin$/ });
	expect((await go.boundingBox()).height).toBeGreaterThanOrEqual(44);
	await go.click();
	await expect(sheet).toBeHidden();
	const toast = page.locator('.toast');
	await expect(toast).toContainText('Rest gekürzt');
	// der erfasste Satz der Beinpresse steht noch
	await expect(item(page, 'Beinpresse').getByRole('button', { name: /^Satz 1: / })).toBeVisible();
	const live = () => page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')));
	const after = await live();
	expect(Object.keys(after.less || {}).length).toBeGreaterThan(0);
	expect(after.plan.budget.changes.some((c) => c.startsWith('Weniger Sätze: Hyperextension'))).toBe(true);
	expect(after.plan.budget.to).toBeLessThan(after.plan.budget.from);

	await toast.getByRole('button', { name: 'Rückgängig' }).click();
	const back = await live();
	expect(back.less).toBeUndefined();
	expect(back.plan.budget).toBeUndefined();
	await goToStep(page, 'Hyperextension');
	await expect(item(page, 'Hyperextension').locator('.plan')).toContainText('Satz 1 von 3');
});

test('Rest kürzen bleibt: Übersicht nennt die Kürzung, die Übung hat einen Satz weniger', async ({ page }) => {
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await page.getByRole('dialog', { name: 'Übersicht' }).getByRole('button', { name: 'Rest kürzen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du noch?' });
	await sheet.getByRole('radio', { name: '30 min' }).click();
	await sheet.getByRole('button', { name: /^Rest kürzen · / }).click();
	await expect(page.locator('.toast')).toContainText('Rest gekürzt');
	await goToStep(page, 'Hyperextension');
	await expect(item(page, 'Hyperextension').locator('.plan')).toContainText('Satz 1 von 2');
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await expect(page.getByRole('dialog', { name: 'Übersicht' }).locator('details.budget')).toBeVisible();
});

test('Pause vor dem letzten Satz: ein Trainersatz statt „Gleich: …“, bei „Erfolge zeigen“ aus bleibt es sachlich', async ({ page }) => {
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Hyperextension');
	const hyp = item(page, 'Hyperextension');
	const rest = page.locator('.rest.show');
	await hyp.locator('.set[data-set$=":0"]').click();
	await expect(rest).toBeVisible();
	await expect(rest.locator('.rnext[data-last]')).toHaveCount(0);
	await rest.getByRole('button', { name: 'Weiter' }).click();
	await hyp.locator('.set[data-set$=":1"]').click();
	await expect(rest.locator('.rnext[data-last]')).toHaveText(/^(Letzter Satz Hyperextension\.|Noch ein Satz, dann ist Hyperextension erledigt\.|Letzter Satz, gleiche Technik wie im ersten\.)$/);
	await expect(rest.locator('.rnext')).toHaveCount(1);
});

test('Wochen-Ritual: Grund der Pause im Sheet wählen und an der pausierten Woche ändern', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	const next = addDays(mondayIn(), 7);
	const plan = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk' }];
	const db = await mockApi(page, { preset: { ...presetRoutines({ notify: { plan } }), consent: consent('a2') } });
	await login(page);
	await page.goto(`/plan/woche?w=${next}`);
	await page.getByRole('radio', { name: 'Pause' }).click();
	const sheet = page.getByTestId('pause-sheet');
	await expect(sheet).toHaveAttribute('data-view', 'range');
	await sheet.getByTestId('pause-reason').getByRole('button', { name: 'Urlaub' }).click();
	await sheet.getByTestId('pause-go').click();
	await expect(page.locator('main')).toContainText('ist pausiert');
	const chips = page.locator('main').getByTestId('pause-reason');
	await expect(chips.getByRole('button', { name: 'Urlaub' })).toHaveAttribute('aria-pressed', 'true');
	await chips.getByRole('button', { name: 'Krank' }).click();
	await expect(chips.getByRole('button', { name: 'Krank' })).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.toast')).toContainText('Grund gespeichert');
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-break_notes')).value)).toEqual({ [next]: 'krank' });
	expect(JSON.stringify(db.user.progress)).not.toMatch(/krank/i);
	expect((await chips.getByRole('button', { name: 'Krank' }).boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('Wochen-Ritual ohne Einwilligung a2: im Zeitraum der Weg zur Einwilligung, zurück zum Ritual', async ({ page }) => {
	const next = addDays(mondayIn(), 7);
	const plan = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk' }];
	await mockApi(page, { preset: { ...presetRoutines({ notify: { plan } }), consent: consent('a1') } });
	await login(page);
	await page.goto(`/plan/woche?w=${next}`);
	await page.getByRole('radio', { name: 'Pause' }).click();
	const sheet = page.getByTestId('pause-sheet');
	await expect(sheet.getByTestId('pause-reason')).toHaveCount(0);
	await expect(sheet.getByTestId('pause-reason-way').getByRole('link', { name: 'Einwilligung ansehen' })).toHaveAttribute('href', `/einwilligung?erneut&ziel=${encodeURIComponent(`/plan/woche?w=${next}`)}`);
});
