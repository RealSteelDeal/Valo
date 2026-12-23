// Vorrang auf Start und untere Leisten (Muster M-07, Führung L-S27). Rein; die Seiten fragen hier, was sie zeigen.

/** Hinweise auf Start in fester Rangfolge (L-S27): nur der erste zutreffende steht als Karte, die übrigen als „Noch n Hinweise“. */
// 'month_review' (Statistik, 18. 12. 2026): „11 Einheiten im November“ in der ersten Woche des Monats, ganz hinten (G)
// 'away' und 'plan_week' (Wochenplanung neu, 20. 12. 2026): nach dem einmaligen „Neues Gerät“, vor dem Startplan (G)
// 'media_missing' (Bereit fürs Studio, 23. 12. 2026): betrifft die Einheit von heute, deshalb gleich nach dem Ausgefallenen (G)
export const START_HINTS = ['unlock', 'empty_session', 'missed', 'media_missing', 'new_device', 'away', 'start_plan', 'plan_week', 'welcome_back', 'month_review'];

/** hints: Schlüssel aus START_HINTS (Reihenfolge egal) → { first, rest, moreText }. */
export function startHints(hints = []) {
	const on = START_HINTS.filter((k) => hints.includes(k));
	const rest = on.slice(1);
	return { first: on[0] || null, rest, moreText: rest.length ? (rest.length === 1 ? 'Noch 1 Hinweis' : `Noch ${rest.length} Hinweise`) : '' };
}

/** Untere Leisten über der Tab-Leiste, von oben nach unten. „Einheit läuft“ nicht auf Start (dort Hero-Karte). */
export const BOTTOM_ORDER = ['undo', 'upload', 'live', 'banner'];

/**
 * Welche unteren Leisten stehen: on = { undo, upload, live, banner } (bool), start = auf Start.
 * Höchstens zwei auf Start, drei sonst; Rückgängig und Hochladen werden nie verdrängt, das App-Banner wartet zuerst.
 */
export function bottomBars(on = {}, { start = false } = {}) {
	const max = start ? 2 : 3;
	const want = BOTTOM_ORDER.filter((k) => on[k] && !(start && k === 'live'));
	const keep = want.filter((k) => k === 'undo' || k === 'upload');
	for (const k of want) if (!keep.includes(k) && keep.length < max) keep.push(k);
	return BOTTOM_ORDER.filter((k) => keep.includes(k));
}
