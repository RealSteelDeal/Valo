import { defineConfig, devices } from '@playwright/test';

// Client gegen den echten Go-Server (Code-Review 23. 12. 2026, TEST-06 Stufe 2): wenige Wege, die der Mock der E2E-Tests
// nur nachbaut (Regeln, Filter, Batch, Hooks, Migrationen). Braucht Go und ein gebautes Frontend; `npm run test:server`.
export default defineConfig({
	testDir: 'tests/server',
	timeout: 60_000,
	workers: 1, // ein Server, eine Datenbank
	retries: process.env.CI ? 1 : 0,
	reporter: [['list'], ['./tests/helpers/checked-reporter.js']],
	use: {
		baseURL: 'http://127.0.0.1:8091',
		serviceWorkers: 'block',
		...devices['iPhone 12'],
		browserName: 'chromium',
		locale: 'de-AT',
		timezoneId: 'Europe/Vienna',
		launchOptions: { args: ['--font-render-hinting=none'], ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}) }
	},
	webServer: { command: 'tests/server/start.sh', url: 'http://127.0.0.1:8091/api/health', timeout: 300_000, reuseExistingServer: false, gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 } }
});
