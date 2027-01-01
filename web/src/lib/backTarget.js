// Herkunft einer Unterseite (L-V03): `von=` nennt, woher sie geöffnet wurde. Der Zurück-Knopf zeigt das Ziel als Text
// („‹ Start“) und führt immer dorthin, nie über history.back() (das kann aus der App hinausführen).
export const BACK = {
	start: { href: '/', text: 'Start' },
	verlauf: { href: '/verlauf?tab=einheiten', text: 'Verlauf' },
	einheiten: { href: '/verlauf?tab=einheiten', text: 'Verlauf' },
	koerper: { href: '/koerper', text: 'Körper' },
	einheit: { href: '/einheit', text: 'Einheit' },
	plan: { href: '/plan', text: 'Plan' },
	// „Alte Einträge prüfen“ (L-E05) liegt auf der Seite „Scheiben und Gewichte“
	einstellungen: { href: '/einstellungen/scheiben', text: 'Gewichte' }
};

// Aus einem gezeigten Zeitraum im Verlauf (Woche, Monat, Jahr) führt Zurück genau dorthin: `von=zeitraum&z=monat&d=2026-12`.
const PERIOD = { woche: /^\d{4}-\d{2}-\d{2}$/, monat: /^\d{4}-\d{2}$/, jahr: /^\d{4}$/ };
const isPeriod = (z, d) => Object.hasOwn(PERIOD, z) && PERIOD[z].test(d);

/** Herkunft „Zeitraum im Verlauf“ als Teil der Adresse. */
export const periodFrom = (z, d) => `von=zeitraum&z=${z}&d=${d}`;

/** Ziel aus `?von=…`; unbekannt oder fehlend = `fallback` (Schlüssel aus BACK). */
export function backOf(search, fallback = 'verlauf') {
	const q = new URLSearchParams(search || '');
	const von = q.get('von') || '';
	const z = q.get('z') || '', d = q.get('d') || '';
	if (von === 'zeitraum' && isPeriod(z, d)) return { key: von, from: periodFrom(z, d), href: `/verlauf?tab=woche&z=${z}&d=${d}`, text: 'Verlauf' };
	const key = Object.hasOwn(BACK, von) ? von : fallback;
	return { key, from: `von=${key}`, ...BACK[key] };
}

/** Link mit Herkunft: hängt `von=` an (nur bekannte Ziele oder ein Zeitraum aus `periodFrom`). */
export function withFrom(href, von) {
	const from = Object.hasOwn(BACK, von || '') ? `von=${von}` : String(von || '').startsWith('von=zeitraum&') ? von : '';
	return from ? `${href}${href.includes('?') ? '&' : '?'}${from}` : href;
}

// Leerzustände im Verlauf (L-V24): „Einheit starten“ öffnet das Sheet „Einheit starten“ auf Start (L-S08, Routinen und
// „Ohne Routine starten“), wie die Zeile „Andere Routine starten“ dort.
export const START_SHEET_HREF = '/?starten';
