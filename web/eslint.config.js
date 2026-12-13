import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';

export default [
	{
		// Build, Erzeugtes und die von shadcn-svelte übernommenen TS-Komponenten (eigene Quelle, svelte-check prüft sie)
		ignores: ['build/', '.svelte-kit/', 'ios/', 'static/', 'test-results/', 'playwright-report/', 'src/lib/components/ui/', '**/*.ts']
	},
	js.configs.recommended,
	...svelte.configs.recommended,
	{
		languageOptions: { globals: { ...globals.browser } },
		rules: {
			// `const { defaultBrowserType, ...iphone } = devices[…]` lässt ein Feld bewusst weg; `_` = absichtlich unbenutzt
			'no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
			// Geschützte Leerzeichen zwischen Zahl und Einheit sind gewollt (in Texten, nicht im Code)
			'no-irregular-whitespace': ['error', { skipStrings: true, skipTemplates: true, skipRegExps: true, skipComments: true }],
			// Keine `base`-Pfade (App läuft unter /), Links brauchen kein resolve()
			'svelte/no-navigation-without-resolve': 'off',
			// Map/Set/Date in Komponenten sind hier bewusst nicht reaktiv (Merklisten, Zeitstempel); reaktiv heißt $state
			'svelte/prefer-svelte-reactivity': 'off',
			// `{' · '}` hält die Leerzeichen um Trenner fest, auch wenn die Zeile umgebrochen wird
			'svelte/no-useless-mustaches': 'off'
		}
	},
	{
		files: ['scripts/**', 'tests/**', '*.config.js'],
		languageOptions: { globals: { ...globals.node } }
	},
	{
		files: ['src/service-worker.js'],
		languageOptions: { globals: { ...globals.serviceworker } }
	}
];
