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
	// CI-Runner haben 4 Kerne. Mit 4 Workern je Teil liefen Zeit- und Animationstests ins Zeitlimit (PR 191, 18. 12. 2026);
	// seit Lukas' Wahl 2 je Teil (Playwright-Standard, halbe Kerne) bei 3 Teilen parallel.
	workers: process.env.CI ? 2 : undefined,
	// CI: Dauer je Test als Datei (Code-Review 23. 12. 2026, TEST-07), damit sichtbar ist, wo die E2E-Zeit bleibt und
	// welche Tests erst im Wiederholungslauf grün sind. Der Job legt sie als Artefakt `e2e-dauer-<n>` ab.
	// checked-reporter: grün ohne eine ausgeführte Prüfung gilt als Fehler.
	reporter: [...(process.env.CI ? [['dot'], ['json', { outputFile: 'e2e-dauer.json' }]] : [['list']]), ['./tests/helpers/checked-reporter.js']],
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
			// WebKit läuft in der CI deutlich langsamer als Chromium: die längsten Einheit-Tests (session.spec „Abweichungen
			// vom Plan …“, einheit-karte.spec „Bild am Namen …“, lokal in Chromium 12–16 s) liefen am 19. 12. 2026 immer wieder
			// an verschiedenen Stellen ins Zeitlimit von 30 s, auch auf main. Kein Hänger: jeder Lauf brach woanders ab.
			timeout: 60_000,
			// Auch einzelne Prüfungen brauchen dort mehr als 5 s: Der Runner zeichnet ohne Grafikchip. Gemessen am 28. 12. 2026
			// (animationen.md 19): vom Tipp auf „Starten“ bis zur Einheit meist 2–3 s, im ersten Test eines Workers bis 7,9 s.
			expect: { timeout: 15_000 },
			use: { ...devices['iPhone 12'] }
		}
	],
	webServer: {
		command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1',
		url: 'http://127.0.0.1:4173',
		reuseExistingServer: !process.env.CI
	}
});
