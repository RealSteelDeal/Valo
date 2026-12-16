// Herkunft einer Unterseite (L-V03): `von=` nennt, woher sie geöffnet wurde. Der Zurück-Knopf zeigt das Ziel als Text
// („‹ Start“) und führt immer dorthin, nie über history.back() (das kann aus der App hinausführen).
export const BACK = {
	start: { href: '/', text: 'Start' },
	verlauf: { href: '/verlauf?tab=einheiten', text: 'Verlauf' },
	einheiten: { href: '/verlauf?tab=einheiten', text: 'Verlauf' },
	koerper: { href: '/koerper', text: 'Körper' },
	plan: { href: '/plan', text: 'Plan' }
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

// Leerzustände im Verlauf (L-V24): „Einheit starten“ führt zur Routinenwahl im Tab „Plan“, wie die Zeile „Einheit
// starten“ auf Start. Ein eigenes Start-Sheet (L-S08) ist noch nicht gebaut (Backlog); kommt es, zeigt der Link dorthin.
export const START_SHEET_HREF = '/plan#routinen';
