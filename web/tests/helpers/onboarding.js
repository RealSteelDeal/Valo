import { expect } from '@playwright/test';

// Planvorschlag seit E7 (A17): /plan → „Ganz neuen Plan vorschlagen“ bzw. „Plan vorschlagen“ → /willkommen?neustart…,
// Fragen ohne Änderung überspringen bis „Dein Plan“. → Locator der Vorschau (PlanPreview)
export async function openPlanPreview(page, { link = /^(Ganz neuen )?Plan vorschlagen/ } = {}) {
	if (!/\/plan$/.test(new URL(page.url()).pathname)) await page.goto('/plan');
	await page.getByRole('link', { name: link }).click();
	await expect(page).toHaveURL(/\/willkommen\?neustart/);
	const plan = page.getByRole('heading', { level: 1, name: 'Dein Plan' });
	const bar = page.locator('.ob-bar');
	for (let i = 0; i < 8; i++) {
		await expect(page.locator('main.ob')).toHaveAttribute('data-step', /.+/);
		if (await plan.isVisible()) break;
		await bar.getByRole('button', { name: /^(Überspringen|Ohne Angaben zu Körper und Gesundheit weiter|Ohne Gesundheitsangaben weiter)$/ }).click();
	}
	await expect(plan).toBeVisible();
	return page.locator('[data-plan-preview]');
}

/** Routine in der Vorschau (zugeklappt, Titel im summary). */
export const previewRoutine = (page, name) => page.locator('[data-plan-preview] details', { has: page.locator('summary', { hasText: name }) });
