import { test, expect, devices } from '@playwright/test';
import { footFrames } from '../helpers/footFrames.js';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const PLAN = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }
];
const SHOULDER = { area: 'schulter', side: '', kind: 'op', avoid: ['dips', 'behind_neck', 'deep_chest_stretch', 'wide_press', 'overhead_press'], ask: ['overhead', 'abd_er'], note: '' };
const COACH = { v: 1, experience: '6m_2y', days: { kraft: 2, ausdauer: 1 }, minutes: 60, focus: ['ruecken'], restrictions: [SHOULDER], prefs: { split: 'ganzkoerper', supersets: true, likes: [], dislikes: [] } };
const byDay = (plan = []) => [...plan].sort((a, b) => a.day - b.day);
const sheet = (page) => page.getByRole('dialog', { name: 'Plan vorschlagen', exact: true });
const dayRow = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}:`) });

function preset(plan = PLAN) {
	const p = presetRoutines({ phase: 'b', notify: { plan } });
	p.user.coach = structuredClone(COACH);
	return p;
}

async function openPreview(page, cards = 2) {
	await page.goto('/plan');
	await expect(page.locator('.rcard')).toHaveCount(cards);
	await page.getByRole('button', { name: 'Plan vorschlagen' }).click();
	const s = sheet(page);
	await expect(s.getByRole('group', { name: 'Krafttage' }).getByRole('textbox')).toHaveValue('2');
	await expect(s.getByRole('group', { name: 'Ausdauertage' }).getByRole('textbox')).toHaveValue('1');
	await expect(s.getByRole('radio', { name: '60' })).toHaveAttribute('aria-checked', 'true');
	await expect(s.getByRole('radio', { name: 'Ganzkörper A/B' })).toHaveAttribute('aria-checked', 'true');
	await expect(s.getByText('Aus deinem Trainingsprofil: Schwerpunkt Rücken · 1 Einschränkung')).toBeVisible();
	await expect(s.getByText('Es wird nichts geändert, bis du die Routinen anlegst.')).toBeVisible();
	await s.getByRole('button', { name: 'Vorschau zeigen' }).click();
	return s;
}

test('Plan vorschlagen: Vorschau, Warum?, anlegen, Wochenplan übernehmen und rückgängig', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	const s = await openPreview(page);

	await expect(s.getByText('2 Krafttage · Ganzkörper A/B · je ca. 64 min')).toBeVisible();
	const a = s.getByRole('region', { name: 'Ganzkörper A · Knie' });
	const b = s.getByRole('region', { name: 'Ganzkörper B · Hüfte' });
	await expect(a).toContainText('ca. 64 min · 18 Sätze') // 60 min: realistisch geschätzt gekürzt (Tabelle 5.5 braucht 75);
	await expect(a.locator('.sg-item').first()).toContainText('Beinpresse · 3 × 8–12');
	await expect(b).toContainText('ca. 64 min · 18 Sätze');
	await expect(b.locator('.sg-item').first()).toContainText('Goblet-Squat');
	await expect(s.getByText('Aktuell 2 Hinweise · Vorschlag 0 Hinweise')).toBeVisible();
	await expect(s.getByText('Erledigt: Rumpf an 0 von 2 Tagen')).toBeVisible();
	const week = s.locator('.sg-week li');
	await expect(week).toHaveCount(7);
	await expect(week.nth(0)).toContainText('Ganzkörper A · Knie');
	await expect(week.nth(2)).toContainText('Mittwoch · Ausdauer (zählt zum Soll)');
	await expect(week.nth(4)).toContainText('Ganzkörper B · Hüfte');
	await expect(s.getByRole('switch', { name: /Ausdauertag zählt zum Soll/ })).toBeChecked();

	// Warum? am Latzug: Klären-Hinweis wegen der gespeicherten Schulter-Einschränkung
	await a.getByRole('button', { name: /^Warum: Latzug/ }).click();
	const why = page.getByRole('dialog', { name: /^Latzug/ });
	await expect(why).toContainText('mit Behandlungsteam klären');
	await expect(s).toBeHidden();
	await page.keyboard.press('Escape');
	await expect(why).toBeHidden();
	await expect(sheet(page)).toBeVisible();

	// Nach „Warum?“ weiter unten steht die Vorschau wieder an derselben Stelle
	const bWhy = b.locator('.sg-why').first();
	await bWhy.scrollIntoViewIfNeeded();
	const top = () => sheet(page).evaluate((el) => el.scrollTop);
	await expect.poll(top).toBeGreaterThan(200);
	const before = await top();
	await bWhy.click();
	await expect(sheet(page)).toBeHidden();
	await page.keyboard.press('Escape');
	await expect(sheet(page)).toBeVisible();
	await expect.poll(top).toBe(before);
	await expect(b.locator('.sg-why').first()).toBeInViewport();

	expect(db.templates).toHaveLength(2);
	await sheet(page).getByRole('button', { name: 'Als neue Routinen anlegen' }).click();
	await expect(sheet(page).getByText('2 Routinen angelegt. Deine bisherigen Routinen bleiben.')).toBeVisible();
	expect(db.templates.slice(2).map((t) => [t.name, t.kind, t.format])).toEqual([['Ganzkörper A · Knie', 'kraft', 2], ['Ganzkörper B · Hüfte', 'kraft', 2]]);
	expect(db.templates[2].blocks.map((x) => x.id)).toEqual(['warm', 'prep', 'kraft', 'cardio']);
	expect(db.patches.filter((p) => 'notify' in p)).toHaveLength(0);
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper B · Hüfte' })).toBeAttached();

	await sheet(page).getByRole('button', { name: 'Übernehmen' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(page.locator('.toast')).toContainText('Wochenplan übernommen');
	const [ga, gb] = [db.templates[2].id, db.templates[3].id];
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual([
		{ day: 1, time: '16:00', kind: 'kraft', routine: ga, optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: false },
		{ day: 5, time: '16:00', kind: 'kraft', routine: gb, optional: false }
	]);
	await expect.poll(() => db.user.coach?.plan_applied).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName('Montag: Ganzkörper A · Knie, 16:00');

	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual(PLAN);
	await expect.poll(() => db.user.coach?.plan_applied).toBeUndefined();
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName('Montag: Ganzkörper · Krafttag, 16:00');
	expect(db.templates).toHaveLength(4);
});

test('Plan vorschlagen: zusätzlicher Krafttag Di wird Ruhetag; „Nicht jetzt“ und Zählen abwählen', async ({ page }) => {
	const plan = [...PLAN, { day: 2, time: '18:00', kind: 'kraft', routine: 'own_gk', optional: false }];
	const db = await mockApi(page, { preset: preset(plan) });
	await login(page);
	const s = await openPreview(page);
	await expect(s.locator('.sg-week li').nth(1)).toContainText('Ganzkörper · Krafttag → wird Ruhetag');
	await s.getByRole('switch', { name: /Ausdauertag zählt zum Soll/ }).click();
	await expect(s.locator('.sg-week li').nth(2)).toContainText('(Bonus)');
	await s.getByRole('button', { name: 'Als neue Routinen anlegen' }).click();
	await expect(s.getByText('2 Routinen angelegt. Deine bisherigen Routinen bleiben.')).toBeVisible();
	await s.getByRole('button', { name: 'Übernehmen' }).click();
	const [ga, gb] = [db.templates[2].id, db.templates[3].id];
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual([
		{ day: 1, time: '16:00', kind: 'kraft', routine: ga, optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: gb, optional: false }
	]);
	await expect(dayRow(page, 'Dienstag')).toHaveAccessibleName('Dienstag: Ruhetag');

	// zweiter Durchlauf: Namen eindeutig, „Nicht jetzt“ ändert den Plan nicht
	const before = structuredClone(db.user.notify.plan);
	const s2 = await openPreview(page, 4);
	await expect(s2.getByRole('region', { name: 'Ganzkörper A · Knie (2)' })).toBeVisible();
	await s2.getByRole('button', { name: 'Als neue Routinen anlegen' }).click();
	await s2.getByRole('button', { name: 'Nicht jetzt' }).click();
	await expect(s2).toBeHidden();
	expect(db.templates).toHaveLength(6);
	expect(db.user.notify.plan).toEqual(before);
});

test('Plan vorschlagen: offline gesperrt mit „Nur mit Netz“', async ({ page, context }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/plan');
	await expect(page.locator('.rcard')).toHaveCount(2);
	await context.setOffline(true);
	const btn = page.getByRole('button', { name: /Plan vorschlagen/ });
	await expect(btn).toBeDisabled();
	await expect(btn).toContainText('Nur mit Netz');
	await context.setOffline(false);
	await expect(btn).toBeEnabled();
	expect(db.templates).toHaveLength(2);
});

test('Plan vorschlagen mit Zielen: Ziel-Zeile mit „Warum?“, erste Hauptübung schwerer', async ({ page }) => {
	const p = preset();
	p.user.coach.goals = [{ key: 'kraft', weight: 2 }, { key: 'ausdauer', weight: 1 }];
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Plan vorschlagen' }).click();
	const s = sheet(page);
	await expect(s.getByText('Aus deinem Trainingsprofil: Schwerpunkt Rücken · 1 Einschränkung · 2 Ziele')).toBeVisible();
	await s.getByRole('button', { name: 'Vorschau zeigen' }).click();
	const line = s.locator('.sg-goals');
	await expect(line).toContainText('Deine Ziele: Kraft (sehr wichtig), Ausdauer (wichtig). Der Vorschlag verschiebt nur Vorgaben, du kannst alles ändern.');
	const a = s.getByRole('region', { name: 'Ganzkörper A · Knie' });
	await expect(a.locator('.sg-item').first()).toContainText('Beinpresse · 3 × 6–8');
	const btn = line.getByRole('button', { name: 'Warum: Deine Ziele' });
	const box = await btn.boundingBox();
	expect(box.height).toBeGreaterThanOrEqual(44);
	expect(box.width).toBeGreaterThanOrEqual(44);
	await btn.click();
	const why = page.getByRole('dialog', { name: 'Deine Ziele' });
	// ohne Ziel Muskelaufbau kein „Kraft vor Muskelaufbau“
	await expect(why).toContainText('Ziel Kraft: die erste Hauptübung jedes Krafttags mit 6–8 Wdh und 2 min Pause.');
	await expect(why).not.toContainText('Kraft vor Muskelaufbau');
	// Quellen: belegte zuerst, Faustregel und Setzung am Ende
	await expect(why).toContainText(/Quelle öffnen\s*Faustregel, ohne Beleg\s*Setzung der App, ohne Beleg\s*$/);
	await expect(why).toContainText('Kraft ist dir wichtiger als Ausdauer: Beim Kürzen kommt Zone 2 (bis 15 min) vor den Sätzen dran.');
	await expect(why).toContainText(/Ausdauer: Zone 2 an jedem Krafttag/);
	await expect(sheet(page)).toBeHidden();
	await page.keyboard.press('Escape');
	await expect(why).toBeHidden();
	await expect(sheet(page).locator('.sg-goals')).toBeVisible();
});

test('Plan vorschlagen ohne Ziele: keine Ziel-Zeile', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	const s = await openPreview(page);
	await expect(s.getByText('2 Krafttage · Ganzkörper A/B · je ca. 64 min')).toBeVisible();
	await expect(s.locator('.sg-goals')).toHaveCount(0);
});

test('E6: BMI-Zeile in der Vorschau mit „Warum?“; „Nicht nötig“ speichert „aus“ mit Rückgängig', async ({ page }) => {
	const p = preset();
	p.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 95, height_cm: 170 };
	const db = await mockApi(page, { preset: p });
	await login(page);
	const s = await openPreview(page);
	const line = s.locator('[data-ease-line]');
	await expect(line).toContainText('Übungen ohne Boden zuerst · Rad statt Laufband laufen, weil BMI\u00a0≥\u00a030');
	await expect(line).not.toContainText('95');
	const a = s.getByRole('region', { name: 'Ganzkörper A · Knie' });
	await expect(a).not.toContainText('Unterarmstütz');

	await line.getByRole('button', { name: 'Warum: Reihenfolge der Übungen' }).click();
	const why = page.getByRole('dialog', { name: 'Reihenfolge der Übungen' });
	await expect(why).toContainText('Es fällt keine Übung weg, nur die Reihenfolge ändert sich.');
	await expect(why).toContainText('Oppert 2021 (EASO)');
	await expect(why).toContainText('NICE NG246');
	await expect(why.getByRole('button', { name: 'Nicht nötig' })).toBeVisible();
	// Beim Ausblenden bleibt der Fuß stehen (kein Höhensprung)
	const frames = await footFrames(page, 'Reihenfolge der Übungen');
	await page.keyboard.press('Escape');
	expect(new Set(await frames())).toEqual(new Set(['Nicht nötig']));
	await expect(why).toBeHidden();
	await expect(sheet(page)).toBeVisible();

	await line.getByRole('button', { name: 'Nicht nötig' }).click();
	await expect(s.locator('[data-ease-line]')).toHaveCount(0);
	await expect(a).toContainText('Unterarmstütz');
	await expect.poll(() => db.patches.filter((x) => 'coach' in x).length).toBe(1);
	const off = db.patches.filter((x) => 'coach' in x)[0].coach;
	expect(off.prefs).toMatchObject({ floor: false, impact: false, split: 'ganzkoerper' });
	expect(off.restrictions).toHaveLength(1);

	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(s.locator('[data-ease-line]')).toBeVisible();
	await expect.poll(() => db.patches.filter((x) => 'coach' in x).length).toBe(2);
	const back = db.patches.filter((x) => 'coach' in x)[1].coach;
	expect(back.prefs).not.toHaveProperty('floor');
	expect(back.prefs).not.toHaveProperty('impact');
});

test('E6: ohne BMI-Automatik keine Zeile; eigene Angabe nur mit Grund, ohne „Nicht nötig“', async ({ page }) => {
	const p = preset();
	p.user.coach.prefs.floor = true;
	await mockApi(page, { preset: p });
	await login(page);
	const s = await openPreview(page);
	const line = s.locator('[data-ease-line]');
	await expect(line).toContainText('Übungen ohne Boden zuerst (deine Angabe)');
	await expect(line.getByRole('button', { name: 'Nicht nötig' })).toHaveCount(0);
});
