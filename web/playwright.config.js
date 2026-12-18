import { defineConfig, devices } from '@playwright/test';

// iPhone-Safari: WebKit fährt nur die kritischen Specs (Einheit samt Offline-Warteschlange, Sheets, Bewegung), damit die CI nicht doppelt so lang läuft.
// offline-sw.spec.js nicht: Playwright leitet Anfragen des Service Workers nur in Chromium über context.route, und ein Neuladen offline bricht in WebKit mit „internal error“ ab.
export const WEBKIT_SPECS = [
	'session.spec.js',
	'einheit-karte.spec.js',
	'motion-einheit.spec.js',
	'sheets.spec.js',
	'motion.spec.js',
	'intro.spec.js'
];

export default defineConfig({
	testDir: 'tests/e2e',
	timeout: 30_000,
	retries: process.env.CI ? 1 : 0,
	// CI-Runner haben 4 Kerne; die Tests warten meist (CPU lokal ~25 % ausgelastet), Standard wäre nur die Hälfte
	workers: process.env.CI ? 4 : undefined,
	use: {
		baseURL: 'http://127.0.0.1:4173',
		serviceWorkers: 'block'
	},
	projects: [
		{
			name: 'chromium',
			use: {
				...devices['Pixel 7'],
				// Lokal ohne heruntergeladenen Browser: PW_CHROMIUM_PATH=/usr/bin/google-chrome
				// Ohne Hinting wie auf iOS: sonst rundet Chromium unter Linux die Zeichenbreiten von Inter auf ganze Pixel,
				// und Breitenprüfungen (typografie.spec.js) messen in der CI bis zu 10 % mehr als lokal und am Gerät.
				launchOptions: {
					args: ['--font-render-hinting=none'],
					...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {})
				}
			}
		},
		{
			name: 'webkit',
			testMatch: WEBKIT_SPECS,
			use: { ...devices['iPhone 12'] }
		}
	],
	webServer: {
		command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1',
		url: 'http://127.0.0.1:4173',
		reuseExistingServer: !process.env.CI
	}
});
