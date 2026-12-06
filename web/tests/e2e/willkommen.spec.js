// Onboarding (Einfach E7, Konzept docs/konzepte/einfach-onboarding.md 4.3–4.6): neues Konto → /willkommen, freiwillige
// Fragen, Planvorschlag mit „Plan übernehmen“ (5 s Rückgängig), Standardplan nur als ausdrückliche Wahl, „Später“ legt
// nichts an, Karte „Plan einrichten“ auf Start und /plan, Neustart mit Verzweigung zu „Plan aktualisieren“.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, loginOnly, presetNewAccount, presetRoutines } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, locale: 'de-AT' });

const h1 = (page, name) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
const bar = (page) => page.locator('.ob-bar');
const next = (page, name = 'Weiter') => bar(page).getByRole('button', { name, exact: true }).click();

async function start(page, preset = presetNewAccount()) {
	const db = await mockApi(page, { preset });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/willkommen$/);
	await h1(page, 'Willkommen');
	return db;
}

test('Ganzer Ablauf online: Zustimmung, Über dich, Training, Ziele, Gesundheit, Vorschlag übernehmen, Rückgängig', async ({ page }) => {
	const db = await start(page);
	expect(db.templates.filter((t) => t.user)).toEqual([]); // nichts still angelegt
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'first');
	await next(page, 'Los geht’s');

	await h1(page, 'Deine Daten');
	await expect(page.getByText('Schritt 1 von 7')).toBeVisible();
	await next(page, 'Einverstanden');
	await expect.poll(() => db.consent.map((c) => `${c.kind}:${c.given}:${c.source}`)).toEqual(['a:true:onboarding']);

	await h1(page, 'Über dich');
	// Fehler erst nach dem Versuch
	await page.getByLabel('Geburtsjahr').fill('18');
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
	await next(page);
	await expect(page.getByLabel('Geburtsjahr')).toHaveAttribute('aria-invalid', 'true');
	await page.getByLabel('Geburtsjahr').fill('1985');
	await page.getByRole('radio', { name: 'Mann' }).click();
	await page.getByLabel('Gewicht').fill('84');
	await page.getByLabel('Größe').fill('180');
	await next(page);

	await h1(page, 'Erfahrung und Zeit');
	await page.getByRole('radio', { name: /Weniger als 6 Monate/ }).click();
	await next(page);

	await h1(page, 'Deine Ziele');
	await page.getByRole('button', { name: 'Gesundheit' }).click();
	await next(page);

	await h1(page, 'Gesundheitsangaben');
	await next(page, 'Einverstanden');
	await expect.poll(() => db.consent.map((c) => c.kind)).toEqual(['a', 'b']);

	await h1(page, 'Gesundheit');
	await page.getByRole('radio', { name: 'Nein' }).click();
	await page.getByRole('button', { name: 'Keine', exact: true }).click();
	await next(page);

	await h1(page, 'Dein Plan');
	const preview = page.locator('[data-plan-preview]');
	await expect(preview.locator('[data-head]')).toContainText('2 Krafttage');
	await expect(preview.locator('[data-week-preview] li')).toHaveCount(7);
	// genau eine Hauptaktion, fest unten und ganz sichtbar
	await expect(page.locator('main button.primary, .ob-bar button.primary')).toHaveCount(1);
	await expect(bar(page).getByRole('button', { name: 'Plan übernehmen' })).toBeInViewport({ ratio: 1 });
	await next(page, 'Plan übernehmen');

	await h1(page, 'Dein Plan steht');
	await expect(page.locator('[data-week-done] li')).toHaveCount(7);
	const own = db.templates.filter((t) => t.user === 'u1' && !t.archived);
	expect(own.length).toBeGreaterThanOrEqual(3);
	expect(own.every((t) => t.format === 2)).toBe(true);
	const ids = own.map((t) => t.id);
	expect(db.user.notify.plan.every((e) => ids.includes(e.routine))).toBe(true);
	// Antworten: Profil, Körperdaten von heute, Trainingsprofil mit plan_applied, Stand „done“
	expect(db.user.profile).toMatchObject({ birth_year: 1985, sex: 'm', weight_kg: 84, height_cm: 180 });
	expect(db.user.body_log.at(-1)).toMatchObject({ kg: 84 });
	expect(db.user.coach).toMatchObject({ experience: 'lt6m', medical_clearance: 'nein', restrictions: [] });
	expect(db.user.coach.goals).toEqual([{ key: 'gesundheit', weight: 2 }]);
	expect(db.user.coach.plan_applied).toMatch(/^\d{4}-\d\d-\d\d$/);
	expect(db.user.coach.days?.kraft).toBeUndefined(); // nur angezeigte Vorgabe, nicht gespeichert
	expect(db.user.onboarding).toMatchObject({ v: 1, state: 'done' });

	// Rückgängig: Routinen archiviert, Plan und plan_applied zurück, wieder beim Vorschlag
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await h1(page, 'Dein Plan');
	await expect.poll(() => db.templates.filter((t) => t.user === 'u1' && !t.archived).length).toBe(0);
	await expect.poll(() => db.user.coach.plan_applied).toBeUndefined();
	expect(db.user.onboarding.state).toBe('started');
});

test('Ohne Zustimmung: „Über dich“, Gesundheitsangaben und Gesundheit entfallen, nichts davon gespeichert', async ({ page }) => {
	const db = await start(page);
	await next(page, 'Los geht’s');
	await bar(page).getByRole('button', { name: 'Ohne Angaben zu Körper und Gesundheit weiter' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await expect(page.getByText('Schritt 2 von 4')).toBeVisible();
	await next(page);
	await h1(page, 'Deine Ziele');
	await page.getByRole('button', { name: 'Gewicht' }).click();
	await expect(page.getByLabel('Zielgewicht')).toHaveCount(0);
	await expect(page.getByText('Was fällt dir schwer?')).toHaveCount(0);
	await next(page);
	await h1(page, 'Dein Plan');
	expect(db.consent).toEqual([]);
	expect(db.user.profile).toBeUndefined();
	expect(db.user.body_log).toBeUndefined();
	expect(db.user.coach?.restrictions).toBeUndefined();
});

test('Standardplan nur als Wahl: legt Kraft und Ausdauer an, Rückgängig archiviert; „Lieber den Standardplan“ am Vorschlag', async ({ page }) => {
	const db = await start(page);
	await page.getByRole('button', { name: 'Ohne Fragen: Standardplan nehmen' }).click();
	await h1(page, 'Dein Plan steht');
	await expect(page.getByText('Standardplan angelegt.')).toBeVisible();
	await expect.poll(() => db.templates.filter((t) => t.user === 'u1').map((t) => t.name)).toEqual(['Ganzkörper · Krafttag', 'Mittwoch · Ausdauer']);
	expect(db.user.onboarding.state).toBe('standard');
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await h1(page, 'Willkommen');
	await expect.poll(() => db.templates.filter((t) => t.user === 'u1' && !t.archived).length).toBe(0);
	// Auf dem Vorschlag als Rahmenknopf daneben
	await next(page, 'Los geht’s');
	await bar(page).getByRole('button', { name: 'Ohne Angaben zu Körper und Gesundheit weiter' }).click();
	await bar(page).getByRole('button', { name: 'Überspringen' }).click();
	await bar(page).getByRole('button', { name: 'Überspringen' }).click();
	await h1(page, 'Dein Plan');
	await expect(bar(page).getByRole('button', { name: 'Lieber den Standardplan' })).toBeVisible();
});

test('„Später“: nichts angelegt, Karte „Plan einrichten“ auf Start und /plan, führt zum gemerkten Schritt; Neuladen setzt fort', async ({ page }) => {
	const db = await start(page);
	await next(page, 'Los geht’s');
	await bar(page).getByRole('button', { name: 'Ohne Angaben zu Körper und Gesundheit weiter' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await page.reload();
	await h1(page, 'Erfahrung und Zeit'); // Neuladen: derselbe Schritt
	await page.getByRole('button', { name: 'Später', exact: true }).click();
	await expect(page).toHaveURL(/\/$/);
	expect(db.templates.filter((t) => t.user)).toEqual([]);
	expect(db.user.onboarding).toMatchObject({ state: 'later', step: 'training' });
	const card = page.locator('[data-setup]');
	await expect(card).toBeVisible();
	await expect(page.locator('section.heute')).toHaveCount(0);
	// die globalen Standardvorlagen bleiben startbar
	await expect(page.getByRole('button', { name: 'Ganzkörper · Krafttag starten' })).toBeVisible();
	await card.getByRole('link', { name: 'Plan einrichten' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await page.goto('/');
	await card.getByRole('button', { name: /ausblenden/ }).click();
	await expect(card).toHaveCount(0);
	await expect.poll(() => db.user.onboarding?.hide).toBe(true);
	await page.goto('/plan');
	await expect(page.locator('[data-setup]')).toBeVisible();
});

test('Offline: Fragen gehen, Anlegen nicht – Hinweis an der Hauptaktion', async ({ page, context }) => {
	const db = await start(page);
	await next(page, 'Los geht’s');
	await context.setOffline(true);
	await expect(bar(page).getByRole('button', { name: 'Einverstanden' })).toBeDisabled();
	await bar(page).getByRole('button', { name: 'Ohne Angaben zu Körper und Gesundheit weiter' }).click();
	await page.getByRole('radio', { name: /Mehr als 2 Jahre/ }).click();
	await next(page);
	await next(page);
	await h1(page, 'Dein Plan');
	await expect(bar(page)).toContainText('Anlegen nur mit Netz');
	await next(page, 'Plan übernehmen');
	await expect(bar(page).getByRole('alert')).toContainText('Zum Anlegen brauchst du Netz');
	expect(db.templates.filter((t) => t.user)).toEqual([]);
	await context.setOffline(false);
	await expect.poll(() => db.user.coach?.experience).toBe('gt2y'); // offline gespeichert, online nachgereicht
});

test('„Rahmen ändern“ schreibt sofort ins Trainingsprofil, der Vorschlag rechnet neu', async ({ page }) => {
	const db = await start(page);
	await next(page, 'Los geht’s');
	await bar(page).getByRole('button', { name: 'Ohne Angaben zu Körper und Gesundheit weiter' }).click();
	await next(page);
	await next(page);
	await h1(page, 'Dein Plan');
	await page.getByText('Rahmen ändern').click();
	await page.getByRole('group', { name: 'Krafttage', exact: true }).getByRole('button', { name: /mehr$/ }).click();
	await expect(page.locator('[data-head]')).toContainText('3 Krafttage');
	await expect.poll(() => db.user.coach?.days?.kraft).toBe(3);
});

test('Bestandskonto: nie automatisch ins Onboarding', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('[data-setup]')).toHaveCount(0);
});

test('Neustart: mit Kraft-Routine zu „Plan aktualisieren“, „Ganz neuen Plan vorschlagen“ ab „Training“; ohne Routine aus dem Trainingsprofil', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/willkommen?neustart');
	await expect(page).toHaveURL(/\/plan\/aktualisieren$/);
	await page.goto('/plan');
	await page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' }).click();
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
	// Profil leer: erst „Über dich“ (G), dann „Training“
	await h1(page, 'Über dich');
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'restart');
	await bar(page).getByRole('button', { name: 'Überspringen' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await expect(page.getByRole('button', { name: 'Los geht’s' })).toHaveCount(0);
	// alter Einstieg leitet weiter
	await page.goto('/plan?vorschlagen');
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
});

test('Neustart ohne eigene Routine aus dem Trainingsprofil: Plan neu vorschlagen → „Training“', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ onboarding: { state: 'later', hide: true } }) });
	await login(page);
	await page.goto('/einstellungen/training');
	await page.getByRole('link', { name: /Plan neu vorschlagen/ }).click();
	await expect(page).toHaveURL(/\/willkommen\?neustart$/);
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'restart');
});
