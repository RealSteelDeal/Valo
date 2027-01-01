import { defineConfig, devices } from '@playwright/test';

// iphone12 = installierte Web-App (390 × 844, ohne Safari-Leisten), schmal360 = kleinste geprüfte Breite.
// Inventar-Bilder für Prüfdurchgänge (docs/pruefkatalog.md); nicht Teil von `test:e2e`.
const launchOptions = { args: ['--font-render-hinting=none'], ...(process.env.PW_CHROMIUM_PATH && { executablePath: process.env.PW_CHROMIUM_PATH }) };

export default defineConfig({
	testDir: 'tests/inventar',
	// `npm run inventar` nur die Bilder der Seiten; Bedienung und Elemente über `npm run inventar:bedienung`
	...(process.env.INVENTAR === 'bedienung' ? { testMatch: /(bedienung|element)-.*\.spec\.js/ } : { testIgnore: /(bedienung|element)-/ }),
	timeout: 120_000,
	workers: 4,
	use: { baseURL: 'http://127.0.0.1:4173', serviceWorkers: 'block', trace: 'off' },
	projects: [
		{ name: 'iphone12', use: { ...devices['iPhone 12'], browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, launchOptions } },
		{ name: 'schmal360', use: { ...devices['iPhone 12'], browserName: 'chromium', viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, launchOptions } }
	],
	webServer: { command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:4173', reuseExistingServer: true }
});
