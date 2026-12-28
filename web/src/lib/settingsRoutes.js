// Einstellungen (28. 12. 2026, Lukas „A: Kurze Liste“): eine Liste, je Thema eine eigene Seite. Hier stehen die Seiten und
// wohin die Anker der früheren Akkordeon-Seite führen (`/einstellungen#pulsgurt` …): Sie stecken in alten Links,
// Mitteilungen und Lesezeichen und bleiben gültig. Rein, ohne DOM.

/** Unterseiten mit Tab-Leiste (nav.js) und Tiefe (depth.js). Trainingsprofil und Verschlüsselung haben eigene Abläufe. */
export const SETTINGS_PAGES = ['koerper', 'scheiben', 'studio', 'puls', 'mitteilungen', 'darstellung', 'darstellung/farben', 'tipps', 'konto', 'daten', 'freunde'].map((p) => `/einstellungen/${p}`);

const ANCHORS = {
	koerperprofil: '/einstellungen/koerper',
	scheiben: '/einstellungen/scheiben',
	studio: '/einstellungen/studio',
	puls: '/einstellungen/puls',
	pulsgurt: '/einstellungen/puls',
	'health-puls': '/einstellungen/puls#health-puls',
	mitteilungen: '/einstellungen/mitteilungen',
	darstellung: '/einstellungen/darstellung',
	tipps: '/einstellungen/tipps',
	erfolge: '/einstellungen/tipps',
	anmeldung: '/einstellungen/konto',
	konto: '/einstellungen/konto',
	verschluesselung: '/einstellungen/konto',
	'konto-loeschen': '/einstellungen/konto#konto-loeschen',
	datenschutz: '/einstellungen/daten',
	daten: '/einstellungen/daten#export',
	export: '/einstellungen/daten#export',
	freunde: '/einstellungen/freunde'
};

/** Neue Adresse zu einem Anker der alten Seite (mit oder ohne „#“); null, wenn er zu keinem Thema gehört. */
export function settingsTarget(hash) {
	const id = String(hash || '').replace(/^#/, '');
	return Object.hasOwn(ANCHORS, id) ? ANCHORS[id] : null;
}
