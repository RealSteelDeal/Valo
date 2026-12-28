import { expect } from '@playwright/test';
import { settingsTarget } from '../../src/lib/settingsRoutes.js';

// Einstellungen (28. 12. 2026, Lukas „A: Kurze Liste“): eine Liste, je Thema eine eigene Seite. `id` ist der frühere
// Anker (`puls`, `anmeldung` …). `openSetting` öffnet die Seite dazu, mit `goto: false` ohne Neuladen über die Liste
// (Tab „Einstellungen“, dann die Zeile). Rückgabe: `main` der Seite.
const pathOf = (id) => settingsTarget(id).split('#')[0];

/** Zeile der Liste zu einem Thema; ihr Text nennt Titel, Stand und Markierungen. */
export const settingRow = (page, id) => page.locator(`main a.tl-acc-link[href="${pathOf(id)}"]`);

export async function openSetting(page, id, { goto = true } = {}) {
	const path = pathOf(id);
	const at = new RegExp(`${path}(#[a-z-]+)?$`);
	if (goto) await page.goto(settingsTarget(id));
	else if (!at.test(page.url())) {
		if (!/\/einstellungen$/.test(page.url())) await page.locator('nav.tabbar a[href="/einstellungen"]').click();
		await settingRow(page, id).click();
	}
	await expect(page).toHaveURL(at);
	const main = page.locator('main');
	await expect(main.locator('h1')).toBeVisible();
	return main;
}
