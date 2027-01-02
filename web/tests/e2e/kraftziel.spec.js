// Kraftziel je Übung (Lukas 1. 1. 2027, Wahl 1 B, 2 A, 3 B): setzen, ändern, entfernen mit Rückgängig, geschafft, Karte
// „Deine Ziele“ im Verlauf.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, showTab, startRoutine } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const gk = seed.templates.find((t) => t.key === 'gk');
const sess = (id, day, shoulder = 1) => ({ id, template: gk.id, kind: 'kraft', phase: 'a', started: `${day}T16:00:00.000Z`, duration_min: 60, volume_kg: 0, shoulder, client_id: `c-${id}` });
const log = (session, key, kg, reps, n = 1) => ({ id: `${session}-${key}-${n}`, session, exercise: exId(key), set_no: n, kg, reps });
const preset = (more = {}) => ({
	sessions: [sess('s1', '2027-01-08'), sess('s2', '2027-03-10')],
	set_logs: [log('s1', 'bp', 40, 12), log('s2', 'bp', 62.5, 12), log('s2', 'bp', 70, 5, 2)],
	cardio_logs: [],
	...more
});

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date('2027-03-15T12:00:00+01:00'));
});

const best = async (page) => {
	await page.goto('/verlauf?tab=uebung&u=bp');
	const sheet = page.getByRole('dialog');
	await sheet.getByRole('tab', { name: 'Bestwerte' }).click();
	return sheet;
};

test('Ziel setzen, ändern, entfernen und zurückholen; Karte im Verlauf öffnet die Übung', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/verlauf');
	await expect(page.getByTestId('month-stats').or(page.getByTestId('strength-journey')).first()).toBeVisible();
	await expect(page.getByTestId('lift-goals')).toHaveCount(0); // ohne Ziel keine Karte

	const sheet = await best(page);
	const card = sheet.getByTestId('lift-goal');
	await expect(card).toContainText('Nimm dir ein Gewicht vor');
	await card.getByRole('button', { name: 'Ziel setzen' }).click();
	const form = sheet.getByTestId('lift-goal-form');
	await expect(sheet.getByRole('heading', { name: /^Ziel: / })).toBeVisible();
	await expect(sheet.getByRole('tab')).toHaveCount(0);
	await expect(form).toContainText(/Dein Bestwert: 70\s?kg\s?×\s?5/);
	const kg = form.getByRole('textbox', { name: /kg/ });
	const reps = form.getByRole('textbox', { name: 'Wdh', exact: true });
	await reps.fill('12');
	await kg.fill('60');
	// schon geschafft: sagt es nach dem Verlassen des Felds, nicht beim Tippen, und speichert nicht
	await expect(form.getByRole('alert')).toHaveCount(0);
	await kg.blur();
	await expect(form.getByRole('alert')).toContainText('Das hast du am 10.3. schon geschafft');
	await form.getByRole('button', { name: 'Speichern' }).click();
	await expect(form).toBeVisible();
	await kg.fill('80');
	await expect(form.locator('[data-goal-rule]')).toHaveText(/Geschafft, sobald ein Arbeitssatz 80\s?kg mit mindestens 12\s?Wdh hat\./);
	await form.getByRole('button', { name: 'Speichern' }).click();
	await expect(card).toContainText(/Ziel 80\s?kg\s?×\s?12/);
	await expect(card).toContainText(/62,5\s?kg\s*Noch 17,5\s?kg/);
	await expect(card).toContainText(/Start 40\s?kg/);
	await expect(card).toContainText(/70\s?kg\s?×\s?5 zählt noch nicht/);
	await expect(card.getByRole('button', { name: 'Ändern: Ziel' })).toBeFocused();
	await expect.poll(() => db.user.lift_goals).toEqual({ bp: { kg: 80, reps: 12 } });

	// Ungespeichertes fragt nach, „Zurück“ ohne Änderung nicht
	await card.getByRole('button', { name: 'Ändern: Ziel' }).click();
	await expect(kg).toHaveValue('80');
	await sheet.getByRole('button', { name: 'Zurück' }).click();
	await expect(card).toBeVisible();
	await card.getByRole('button', { name: 'Ändern: Ziel' }).click();
	await kg.fill('90');
	await sheet.getByRole('button', { name: 'Zurück' }).click();
	await sheet.getByRole('button', { name: 'Änderungen verwerfen' }).click();
	await expect(card).toContainText(/Ziel 80\s?kg/);

	// entfernen mit Rückgängig
	await card.getByRole('button', { name: 'Ändern: Ziel' }).click();
	await form.getByRole('button', { name: 'Ziel entfernen' }).click();
	await expect(card.getByRole('button', { name: 'Ziel setzen' })).toBeVisible();
	await expect.poll(() => db.user.lift_goals).toEqual({});
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(card).toContainText(/Ziel 80\s?kg/);
	await expect.poll(() => db.user.lift_goals).toEqual({ bp: { kg: 80, reps: 12 } });

	// ein neu gesetztes Ziel nimmt das alte „Rückgängig“ weg
	await card.getByRole('button', { name: 'Ändern: Ziel' }).click();
	await form.getByRole('button', { name: 'Ziel entfernen' }).click();
	await card.getByRole('button', { name: 'Ziel setzen' }).click();
	await kg.fill('80');
	await reps.fill('12');
	await form.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByRole('button', { name: 'Rückgängig' })).toHaveCount(0);
	await expect.poll(() => db.user.lift_goals).toEqual({ bp: { kg: 80, reps: 12 } });

	await page.goto('/verlauf');
	const list = page.getByTestId('lift-goals');
	await expect(list.getByRole('heading', { name: 'Deine Ziele' })).toBeVisible();
	await expect(list.getByRole('button')).toHaveText(/62,5 von 80\s?kg/);
	await list.getByRole('button').click();
	await expect(page.getByRole('dialog').getByRole('tab', { name: 'Bestwerte' })).toHaveAttribute('aria-selected', 'true');
	await expect(page.getByRole('dialog').getByTestId('lift-goal')).toBeVisible();
});

test('Geschafft: Tag und Gold, „Neues Ziel setzen“ schlägt mehr vor; gedämpft ohne Gold', async ({ page }) => {
	const user = { lift_goals: { bp: { kg: 60, reps: 12 } } };
	const db = await mockApi(page, { preset: preset() });
	Object.assign(db.user, user);
	await login(page);
	const sheet = await best(page);
	const card = sheet.getByTestId('lift-goal');
	await expect(card).toContainText('Geschafft am 10.3.');
	await expect(card).toHaveClass(/gold/);
	await card.getByRole('button', { name: 'Neues Ziel setzen' }).click();
	const form = sheet.getByTestId('lift-goal-form');
	await expect(form.getByRole('textbox', { name: /kg/ })).toHaveValue('70');
	await expect(form.getByRole('alert')).toHaveCount(0);

	db.sessions.push(sess('s3', '2027-03-12', 5));
	db.set_logs.push(log('s3', 'bp', 50, 12));
	const calm = (await best(page)).getByTestId('lift-goal');
	await expect(calm).toContainText('Geschafft am 10.3.');
	await expect(calm).not.toHaveClass(/gold/);
});

for (const [name, goal, record] of [
	['mit Bestwert', { kg: 72.5, reps: 12 }, 1],
	['ohne Bestwert', { kg: 65, reps: 12 }, 0]
]) {
	test(`Zusammenfassung meldet das geschaffte Ziel (${name}), danach nicht noch einmal`, async ({ page }) => {
		const db = await mockApi(page, { preset: preset() });
		db.user.lift_goals = { bp: goal };
		await login(page);
		await page.goto('/verlauf'); // Auswertung laden: ohne bekannten Verlauf meldet die Zusammenfassung nichts
		await expect(page.getByTestId('lift-goals')).toBeVisible();
		for (const first of [true, false]) {
			await page.clock.setFixedTime(new Date(first ? '2027-03-15T12:00:00+01:00' : '2027-03-16T12:00:00+01:00'));
			await page.goto('/');
			await startRoutine(page);
			await goToStep(page, 'Beinpresse');
			await page.fill('[aria-label="Gewicht Beinpresse"]', String(goal.kg));
			await page.fill('[aria-label="Wiederholungen Beinpresse"]', '12');
			await showTab(page, 'Beinpresse');
			await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('.set[data-set$=":0"]').click();
			await endTraining(page);
			await page.getByRole('button', { name: 'Speichern', exact: true }).click();
			await expect(page.locator('main.done h1')).toBeVisible();
			const card = page.locator('.recs-acc');
			if (!first) { await expect(page.locator('[data-goal-done]')).toHaveCount(0); continue; }
			await expect(card.locator('.dc-title')).toHaveText('Ziel geschafft');
			await expect(card.getByText(/^Bestwert: /)).toHaveCount(record);
			await expect(card).toHaveAttribute('open', '');
			await expect(card.locator('[data-goal-done]')).toHaveText(new RegExp(`^Ziel ${String(goal.kg).replace('.', ',')}\\s?kg\\s?×\\s?12 geschafft$`));
			await expect(page.locator('.recwrap')).toHaveClass(/gold/);
			await expect.poll(() => db.sessions.length).toBe(3);
		}
	});
}

for (const [width, mode] of [[390, 'dark'], [360, 'light']]) {
	test(`Platz: Formular und Karte ohne Querscrollen, Ziele ab 44 px (${width} px, ${mode})`, async ({ page }, info) => {
		await page.emulateMedia({ colorScheme: mode });
		await page.setViewportSize({ width, height: 844 });
		const db = await mockApi(page, { preset: preset() });
		db.user.lift_goals = { bp: { kg: 80, reps: 12 } };
		await login(page);
		await page.goto('/verlauf');
		await page.getByTestId('lift-goals').scrollIntoViewIfNeeded();
		await page.screenshot({ path: info.outputPath('verlauf.png') });
		const sheet = await best(page);
		await page.waitForTimeout(600);
		await page.screenshot({ path: info.outputPath('karte.png') });
		const edit = sheet.getByRole('button', { name: 'Ändern: Ziel' });
		expect((await edit.boundingBox()).height).toBeGreaterThanOrEqual(44);
		await edit.click();
		const save = sheet.getByRole('button', { name: 'Speichern' });
		await expect(save).toBeInViewport({ ratio: 1 });
		await page.waitForTimeout(300);
		await page.screenshot({ path: info.outputPath('formular.png') });
		for (const b of await sheet.getByTestId('lift-goal-form').getByRole('button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
		expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	});
}
