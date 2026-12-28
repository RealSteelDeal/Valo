import { defineConfig, devices } from '@playwright/test';

// Landkarte der App (Designsystem „Valo“, Abschnitt Landkarte): ein Bild je Seite, Sheet, Menü, Popup und Zustand.
// Nicht Teil von `test:e2e`. Ausgabe build-stats/atlas/<hell|dunkel>/, Register manifest.jsonl.
const phone = { ...devices['iPhone 12'], browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
// Sprache des Browsers für Datumsfelder (die Seite selbst bekommt `locale`)
const launchOptions = { args: ['--lang=de-AT'], env: { ...process.env, LANGUAGE: 'de_AT' }, ...(process.env.PW_CHROMIUM_PATH && { executablePath: process.env.PW_CHROMIUM_PATH }) };
export default defineConfig({
	testDir: 'tests/atlas',
	testMatch: /.*\.spec\.js/,
	timeout: 600_000,
	workers: 2,
	use: { ...phone, launchOptions, baseURL: 'http://127.0.0.1:4173', serviceWorkers: 'block', trace: 'off', timezoneId: 'Europe/Vienna', locale: 'de-AT' },
	projects: [
		{ name: 'hell', use: { colorScheme: 'light' } },
		{ name: 'dunkel', use: { colorScheme: 'dark' } }
	],
	webServer: { command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:4173', reuseExistingServer: true }
});
