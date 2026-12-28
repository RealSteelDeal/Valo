import { defineConfig, devices } from '@playwright/test';

// Bedienungsprüfung (docs/pruefkatalog.md, Abschnitt I): Nutzerwege mit Tippzählung, iPhone 12 und iPad (hoch/quer).
// Nicht Teil von `test:e2e`. Ausgabe build-stats/bedienung/.
const phone = { ...devices['iPhone 12'], browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 };
const pad = { ...devices['iPad (gen 7)'], browserName: 'chromium', deviceScaleFactor: 1 };
export default defineConfig({
	testDir: 'tests/inventar',
	testMatch: /bedienung-.*\.spec\.js/,
	timeout: 300_000,
	workers: 2,
	use: { baseURL: 'http://127.0.0.1:4173', serviceWorkers: 'block', trace: 'off', launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}, timezoneId: 'Europe/Vienna', locale: 'de-AT' },
	projects: [
		{ name: 'iphone12', use: phone },
		{ name: 'ipad', use: { ...pad, viewport: { width: 810, height: 1080 } } },
		{ name: 'ipad-quer', use: { ...pad, viewport: { width: 1080, height: 810 } } }
	],
	webServer: { command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:4173', reuseExistingServer: true }
});
