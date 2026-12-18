import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine } from '../helpers/mock-api.js';

// Prüfung A1 (13. 12. 2026): Content-Security-Policy als <meta> im Build (svelte.config.js). Die Seiten und die
// laufende Einheit laufen ohne Verletzung; ein eingeschleustes Inline-Skript blockiert der Browser.
async function watch(page) {
	await page.addInitScript(() => {
		window.__csp = [];
		document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
	});
}

test('CSP: Meta im Build, keine Verletzung auf den Hauptseiten und in der Einheit', async ({ page }) => {
	await watch(page);
	await mockApi(page);
	await login(page);
	const csp = await page.locator('meta[http-equiv="content-security-policy"]').getAttribute('content');
	expect(csp).toContain("script-src 'self'");
	expect(csp).toContain("object-src 'none'");
	expect(csp).not.toContain("'unsafe-eval'");
	for (const path of ['/', '/plan', '/verlauf', '/koerper', '/einstellungen', '/einstellungen/sicherheit', '/koerper/fotos', '/datenschutz', '/einheiten/bearbeiten?neu']) {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
		expect(await page.evaluate(() => window.__csp), path).toEqual([]);
	}
	await page.goto('/');
	await startRoutine(page);
	await expect(page.getByRole('button', { name: 'Beenden', exact: true })).toBeVisible();
	expect(await page.evaluate(() => window.__csp)).toEqual([]);
});

test('CSP: eingeschleustes Inline-Skript läuft nicht', async ({ page }) => {
	await watch(page);
	await mockApi(page);
	await login(page);
	const ran = await page.evaluate(() => new Promise((resolve) => {
		const s = document.createElement('script');
		s.textContent = 'window.__injected = true';
		document.body.append(s);
		setTimeout(() => resolve(!!window.__injected), 300);
	}));
	expect(ran).toBe(false);
	expect((await page.evaluate(() => window.__csp)).some((v) => v.startsWith('script-src'))).toBe(true);
});
