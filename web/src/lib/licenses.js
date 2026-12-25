// Lizenzen der Teile, die mit der App ausgeliefert werden (Seite /ueber/lizenzen, Freunde-Paket 3.7 „/ueber“).
// Test (licenses.test.js): Jede Bibliothek im Bundle steht hier, Lizenz wie in ihrer package.json bzw. go.mod.
// Übungsbilder stehen mit Urheber je Bild auf /einstellungen/bildnachweise (CC BY-SA), nicht hier.

export const LICENSE_URLS = {
	MIT: 'https://opensource.org/license/mit',
	ISC: 'https://opensource.org/license/isc-license-txt',
	'OFL-1.1': 'https://openfontlicense.org/open-font-license-official-text/',
	'0BSD': 'https://opensource.org/license/0bsd'
};

/** Schriften: selbst gehostet (web/static/fonts), Lizenztext liegt daneben. */
export const FONTS = [
	{ name: 'Inter', holder: 'The Inter Project Authors', license: 'OFL-1.1', file: '/fonts/OFL-inter.txt', use: 'Text' },
	{ name: 'Archivo', holder: 'The Archivo Project Authors', license: 'OFL-1.1', file: '/fonts/OFL-archivo.txt', use: 'Überschriften' },
	{ name: 'Barlow Condensed', holder: 'The Barlow Project Authors', license: 'OFL-1.1', file: '/licenses/OFL-barlowcondensed.txt', use: 'Wortmarke „Valo“ (als Zeichnung, ohne Schriftdatei)' }
];

/**
 * Bibliotheken im Bundle der App (`npm` = Paketname für den Test). Abhängigkeiten der Bibliotheken stehen mit.
 * Reihenfolge = Anzeige.
 */
export const LIBRARIES = [
	{ name: 'Svelte', npm: 'svelte', holder: 'Svelte Contributors', license: 'MIT' },
	{ name: 'SvelteKit', npm: '@sveltejs/kit', holder: 'SvelteKit Contributors', license: 'MIT' },
	{ name: 'devalue', npm: 'devalue', holder: 'devalue Contributors', license: 'MIT' },
	{ name: 'esm-env', npm: 'esm-env', holder: 'Benjamin McCann', license: 'MIT' },
	{ name: 'Bits UI', npm: 'bits-ui', holder: 'Hunter Johnston', license: 'MIT' },
	{ name: 'Runed', npm: 'runed', holder: 'Hunter Johnston', license: 'MIT' },
	{ name: 'Svelte Toolbelt', npm: 'svelte-toolbelt', holder: 'Hunter Johnston', license: 'MIT' },
	{ name: 'Floating UI', npm: '@floating-ui/dom', holder: 'Floating UI contributors', license: 'MIT' },
	{ name: 'tabbable', npm: 'tabbable', holder: 'David Clark', license: 'MIT' },
	{ name: 'shadcn-svelte (Komponenten)', npm: null, holder: 'shadcn, huntabyte', license: 'MIT' },
	{ name: 'Tailwind CSS', npm: 'tailwindcss', holder: 'Tailwind Labs, Inc.', license: 'MIT' },
	{ name: 'tailwind-merge', npm: 'tailwind-merge', holder: 'Dany Castillo', license: 'MIT' },
	{ name: 'Tailwind Variants', npm: 'tailwind-variants', holder: 'Tailwind Variants', license: 'MIT' },
	{ name: 'tw-animate-css', npm: 'tw-animate-css', holder: 'Wombosvideo', license: 'MIT' },
	{ name: 'clsx', npm: 'clsx', holder: 'Luke Edwards', license: 'MIT' },
	{ name: 'Lucide (Symbole)', npm: '@lucide/svelte', holder: 'Lucide Icons and Contributors', license: 'ISC' },
	{ name: 'PocketBase JavaScript SDK', npm: 'pocketbase', holder: 'Gani Georgiev', license: 'MIT' },
	{ name: 'Capacitor (iPhone-App)', npm: '@capacitor/core', holder: 'Drifty Co.', license: 'MIT' },
	{ name: 'Capacitor iOS', npm: '@capacitor/ios', holder: 'Drifty Co.', license: 'MIT' },
	{ name: 'Capacitor Haptics', npm: '@capacitor/haptics', holder: 'Ionic', license: 'MIT' },
	{ name: 'Capacitor Local Notifications', npm: '@capacitor/local-notifications', holder: 'Ionic', license: 'MIT' },
	{ name: 'Capacitor Push Notifications', npm: '@capacitor/push-notifications', holder: 'Ionic', license: 'MIT' },
	{ name: 'tslib', npm: 'tslib', holder: 'Microsoft Corporation', license: '0BSD' }
];

/** Server (Go-Module, `go` = Modulpfad für den Test). */
export const SERVER_LIBRARIES = [
	{ name: 'PocketBase', go: 'github.com/pocketbase/pocketbase', holder: 'Gani Georgiev', license: 'MIT' },
	{ name: 'webpush-go', go: 'github.com/SherClockHolmes/webpush-go', holder: 'Ethan Holmes', license: 'MIT' }
];
