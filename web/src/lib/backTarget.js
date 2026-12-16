// Herkunft einer Unterseite (L-V03): `von=` nennt, woher sie geöffnet wurde. Der Zurück-Knopf zeigt das Ziel als Text
// („‹ Start“) und führt immer dorthin, nie über history.back() (das kann aus der App hinausführen).
export const BACK = {
	start: { href: '/', text: 'Start' },
	verlauf: { href: '/verlauf?tab=einheiten', text: 'Verlauf' },
	einheiten: { href: '/verlauf?tab=einheiten', text: 'Verlauf' },
	koerper: { href: '/koerper', text: 'Körper' },
	plan: { href: '/plan', text: 'Plan' },
	// „Alte Einträge prüfen“ (L-E05) liegt im Akkordeon „Scheiben und Gewichte“; der Anker öffnet es wieder
	einstellungen: { href: '/einstellungen#scheiben', text: 'Einstellungen' }
};

/** Ziel aus `?von=…`; unbekannt oder fehlend = `fallback` (Schlüssel aus BACK). */
export function backOf(search, fallback = 'verlauf') {
	const von = new URLSearchParams(search || '').get('von') || '';
	const key = Object.hasOwn(BACK, von) ? von : fallback;
	return { key, ...BACK[key] };
}

/** Link mit Herkunft: hängt `von=` an (nur bekannte Ziele). */
export function withFrom(href, von) {
	if (!von || !Object.hasOwn(BACK, von)) return href;
	return `${href}${href.includes('?') ? '&' : '?'}von=${von}`;
}

// Leerzustände im Verlauf (L-V24): „Einheit starten“ öffnet das Sheet „Einheit starten“ auf Start (L-S08, Routinen und
// „Ohne Routine starten“), wie die Zeile „Andere Routine starten“ dort.
export const START_SHEET_HREF = '/?starten';
