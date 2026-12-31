import { test, expect, devices } from '@playwright/test';
import { footFrames } from '../helpers/footFrames.js';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Planvorschlag seit E7 (A17) als Neustart des Onboardings: /plan → „Ganz neuen Plan vorschlagen“ → /willkommen?neustart=neu,
// Vorschau über PlanPreview, „Wochenplan ersetzen“ (Neustart, L-S09) legt Routinen und Wochenplan in einem Schritt an (5 s Rückgängig).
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
const dayRow = (page, name) => page.locator(`.dbtn.dayrow[aria-label*="– ${name}:"]`); // Tag-Knöpfe in „Diese Woche“ (L-S01)
const bar = (page) => page.locator('.ob-bar');
const preview = (page) => page.locator('[data-plan-preview]');
const routine = (page, name) => preview(page).locator('details', { has: page.locator('summary', { hasText: name }) });

function preset(plan = PLAN) {
	const p = presetRoutines({ phase: 'b', notify: { plan } });
	p.user.coach = structuredClone(COACH);
	return p;
}

/** /plan → „Ganz neuen Plan vorschlagen“, Fragen ohne Änderung überspringen bis „Dein Plan“. */
async function openPreview(page, cards = 2) {
	await page.goto('/plan');
	await expect(page.locator('.rcard')).toHaveCount(cards);
	await page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' }).click();
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
	const plan = page.getByRole('heading', { level: 1, name: 'Dein Plan' });
	for (let i = 0; i < 6 && !(await plan.isVisible()); i++) {
		await expect(page.locator('main.ob')).toHaveAttribute('data-step', /.+/);
		if (await plan.isVisible()) break;
		await bar(page).getByRole('button', { name: 'Ohne Angaben weiter' }).click();
	}
	await expect(plan).toBeVisible();
	return preview(page);
}

test('Plan vorschlagen: Vorschau, Warum?, Plan übernehmen und rückgängig', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	const s = await openPreview(page);

	await expect(s.locator('[data-head]')).toHaveText('2× Kraft · Ganzkörper A/B · je ca. 65 min');
	const a = routine(page, 'Ganzkörper · Beine');
	const b = routine(page, 'Ganzkörper · Rücken');
	await expect(a.locator('summary')).toContainText('ca. 65 min · 8 Übungen · 18 Sätze'); // 60 min: realistisch geschätzt gekürzt
	await expect(a.locator('.pp-item').first()).toContainText('Beinpresse · 3 × 8–\u206012');
	await expect(b.locator('summary')).toContainText('ca. 65 min');
	await expect(b.locator('.pp-item').first()).toContainText('Goblet-Squat');
	await expect(s).toContainText('Aktuell 2 Hinweise · Vorschlag 0 Hinweise');
	await expect(s).toContainText(/Erledigt: Keine Rumpf-Übung \(Bauch, Stütz\) am /);
	// Trainingstage je eine Zeile, die Ruhetage zusammen in einer (N25, Korrektur B14)
	const week = s.locator('[data-week-preview] li[data-day]');
	await expect(week).toHaveCount(3);
	await expect(week.nth(0)).toContainText('Ganzkörper · Beine');
	await expect(week.nth(1)).toContainText('Ausdauer');
	await expect(week.nth(1)).not.toContainText('zählt zum Soll'); // sagt der Schalter (K8)
	await expect(week.nth(2)).toContainText('Ganzkörper · Rücken');
	await expect(s.locator('[data-week-preview] li', { hasText: 'Ruhetag' })).toHaveCount(1);
	await expect(s.locator('[data-week-preview] .restline [aria-hidden="true"]')).toHaveText('Ruhetage: Di · Do · Sa · So');
	await expect(s.locator('[data-week-preview] .restline')).toContainText('Ruhetage: Dienstag, Donnerstag, Samstag, Sonntag');
	await expect(s.getByRole('switch', { name: /Ausdauer zählt zum Soll/ })).toBeChecked();

	// Warum? am Latzug: Klären-Hinweis wegen der gespeicherten Schulter-Einschränkung
	await a.locator('summary').click();
	await a.getByRole('button', { name: /^Warum: Latzug/ }).click();
	const why = page.getByRole('dialog', { name: /^Latzug/ });
	await expect(why).toContainText('mit Behandlungsteam klären');
	await page.keyboard.press('Escape');
	await expect(why).toBeHidden();

	// Bestehende Routinen bleiben, nur der Vorschlag kommt dazu; kein „Standardplan“ bei eigenen Routinen
	await expect(bar(page).getByRole('button', { name: 'Lieber den Standardplan' })).toHaveCount(0);
	expect(db.templates).toHaveLength(2);
	await expect(page.getByTestId('replace-note')).toHaveText('Ersetzt deinen Wochenplan. Deine Routinen bleiben im Tab Plan.'); // L-S09
	await bar(page).getByRole('button', { name: 'Wochenplan ersetzen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Dein Plan steht' })).toBeVisible();
	expect(db.templates.slice(2).map((t) => [t.name, t.kind, t.format])).toEqual([['Ganzkörper · Beine', 'kraft', 2], ['Ganzkörper · Rücken', 'kraft', 2]]);
	expect(db.templates[2].blocks.map((x) => x.id)).toEqual(['warm', 'prep', 'kraft', 'cardio']);
	const [ga, gb] = [db.templates[2].id, db.templates[3].id];
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual([
		{ day: 1, time: '16:00', kind: 'kraft', routine: ga, optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: false },
		{ day: 5, time: '16:00', kind: 'kraft', routine: gb, optional: false }
	]);
	await expect.poll(() => db.user.coach?.plan_applied).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	expect(db.user.onboarding?.state).toBeUndefined(); // Neustart schreibt keinen Onboarding-Stand

	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Dein Plan' })).toBeVisible();
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual(PLAN);
	await expect.poll(() => db.user.coach?.plan_applied).toBeUndefined();
	expect(db.templates.slice(2).every((t) => t.archived)).toBe(true);
	await page.goto('/plan');
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName(/^Mo \d+, Ganzkörper · Kraft 16:00 – Montag: \w+, zählt zum Soll/);
});

test('Plan vorschlagen: zusätzliche Kraft-Einheit Di wird Ruhetag; Zählen abwählen; zweiter Durchlauf mit eindeutigen Namen', async ({ page }) => {
	const plan = [...PLAN, { day: 2, time: '18:00', kind: 'kraft', routine: 'own_gk', optional: false }];
	const db = await mockApi(page, { preset: preset(plan) });
	await login(page);
	const s = await openPreview(page);
	await expect(s.locator('[data-week-preview] li').nth(1)).toContainText('Ganzkörper · Kraft → wird Ruhetag');
	await s.getByRole('switch', { name: /Ausdauer zählt zum Soll/ }).click();
	await expect(s.locator('[data-week-preview] li').nth(2)).toContainText('(Bonus)');
	await bar(page).getByRole('button', { name: 'Wochenplan ersetzen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Dein Plan steht' })).toBeVisible();
	const [ga, gb] = [db.templates[2].id, db.templates[3].id];
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual([
		{ day: 1, time: '16:00', kind: 'kraft', routine: ga, optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: gb, optional: false }
	]);
	await page.goto('/plan');
	await expect(dayRow(page, 'Dienstag')).toHaveCount(0); // Ruhetag: in der Zeile „Ruhetage“ (N21)

	// zweiter Durchlauf: Namen eindeutig, „Abbrechen“ ändert nichts
	const before = structuredClone(db.user.notify.plan);
	await openPreview(page, 4);
	await expect(routine(page, 'Ganzkörper · Beine (2)')).toHaveCount(1);
	await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
	await expect(page).toHaveURL(/\/plan$/);
	expect(db.templates).toHaveLength(4);
	expect(db.user.notify.plan).toEqual(before);
});

test('Plan vorschlagen: offline nur Vorschau, Anlegen mit Hinweis „Anlegen nur mit Netz“', async ({ page, context }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await openPreview(page);
	await context.setOffline(true);
	await expect(bar(page)).toContainText('Anlegen geht nur mit Netz.');
	await bar(page).getByRole('button', { name: 'Wochenplan ersetzen' }).click();
	await expect(bar(page).getByRole('alert')).toContainText('Anlegen geht nur mit Netz.');
	await context.setOffline(false);
	expect(db.templates).toHaveLength(2);
});

test('Plan vorschlagen mit Zielen: Ziel-Zeile mit „Warum?“, erste Hauptübung schwerer', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
	const p = preset();
	p.user.coach.goals = [{ key: 'kraft', weight: 2 }, { key: 'ausdauer', weight: 1 }];
	await mockApi(page, { preset: p });
	await login(page);
	const s = await openPreview(page);
	const line = s.locator('.pp-head .pp-why').first();
	await expect(line).toContainText('Deine Ziele: Kraft (sehr wichtig), Ausdauer (wichtig). Danach richten sich Sätze, Wiederholungen und Ausdauer. Du kannst alles ändern.');
	const a = routine(page, 'Ganzkörper · Beine');
	await expect(a.locator('.pp-item').first()).toContainText('Beinpresse · 3 × 6–\u20608');
	const btn = line.getByRole('button', { name: 'Warum: Deine Ziele' });
	const box = await btn.boundingBox();
	expect(box.height).toBeGreaterThanOrEqual(44);
	expect(box.width).toBeGreaterThanOrEqual(44);
	await btn.click();
	const why = page.getByRole('dialog', { name: 'Deine Ziele' });
	// ohne Ziel Muskelaufbau kein „Kraft vor Muskelaufbau“
	await expect(why).toContainText('Ziel Kraft: die erste Hauptübung jeder Kraft-Einheit mit 6–8 Wdh und 2 min Pause.');
	await expect(why).not.toContainText('Kraft vor Muskelaufbau');
	// Quellen: belegte zuerst (zugeklappt, E-015), Faustregel und Setzung am Ende sichtbar
	await expect(why.getByText('Faustregel, ohne Beleg')).toBeVisible();
	await expect(why.getByRole('link', { name: /Quelle öffnen/ }).first()).toBeHidden();
	await expect(why).toContainText(/Quelle öffnen\s*Faustregel, ohne Beleg\s*Von der App festgelegt, ohne Studie\s*$/);
	await expect(why).toContainText('Kraft ist dir wichtiger als Ausdauer: Beim Kürzen kommt die Ausdauer (bis 15 min) vor den Sätzen dran.');
	await expect(why).toContainText(/Ausdauer: Ausdauer bei jeder Kraft-Einheit/);
	await page.keyboard.press('Escape');
	await expect(why).toBeHidden();
	await expect(line).toBeVisible();
});

test('Plan vorschlagen ohne Ziele: keine Ziel-Zeile', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	const s = await openPreview(page);
	await expect(s.locator('[data-head]')).toHaveText('2× Kraft · Ganzkörper A/B · je ca. 65 min');
	await expect(s.locator('.pp-head .pp-why')).toHaveCount(0);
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
	const a = routine(page, 'Ganzkörper · Beine');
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

	await line.getByRole('button', { name: 'Nicht nötig' }).click();
	await expect(s.locator('[data-ease-line]')).toHaveCount(0);
	await expect(a).toContainText('Unterarmstütz');
	await expect.poll(() => db.patches.filter((x) => 'coach' in x).length).toBe(1);
	const off = db.patches.filter((x) => 'coach' in x)[0].coach;
	expect(off.prefs).toMatchObject({ floor: false, impact: false, split: 'ganzkoerper' });
	expect(off.restrictions).toHaveLength(1);

	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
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
