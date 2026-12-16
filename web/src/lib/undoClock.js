// Fristen und Vorrang der kurzen Hinweise unten (Muster M-01 und M-07, Lösungskatalog „Bedienung“ 15. 12. 2026).
// Rein, ohne Svelte: toast.svelte.js baut darauf, Tests prüfen es ohne Browser.
//
// M-01: Ein Rückgängig-Hinweis steht 5 s, nach dem Erfassen eines Satzes bis zur nächsten Handlung, höchstens 30 s.
// Beide Fristen laufen nach Uhrzeit (Date.now()), auch während die App im Hintergrund ist; beim Zurückkommen schließt
// ein abgelaufener Hinweis sofort. M-07: Es gibt einen Platz; Rückgängig vor „prüfen“ vor Bestwert. Ein späterer
// Hinweis mit kleinerem Vorrang wartet, bis der frühere abgelaufen ist; ein Bestwert erscheint nur, wenn nichts anderes
// steht oder wartet (sonst nennt ihn der Abschluss).

export const UNDO_MS = 5000;
export const UNDO_SET_MS = 30000;

/** Vorrang im einen Hinweisplatz (kleiner = wichtiger). `info` = Hinweis ohne Rückgängig, wie Rückgängig behandelt. */
export const TOAST_RANK = { undo: 0, info: 0, check: 1, record: 2 };
const rank = (t) => TOAST_RANK[t?.kind] ?? 0;

/** Hinweis mit Frist: `at` = gezeigt seit, `until` = läuft ab (beides Date.now()-Millisekunden). */
export function stamp(toast, now = Date.now()) {
	const ms = Number(toast.ms) > 0 ? Number(toast.ms) : UNDO_MS;
	return { ...toast, kind: toast.kind || 'undo', ms, at: now, until: now + ms };
}

export const expired = (t, now = Date.now()) => !!t && now >= t.until;

/** Restzeit in ms (0 = abgelaufen bzw. kein Hinweis). */
export const remaining = (t, now = Date.now()) => (t ? Math.max(0, t.until - now) : 0);

/**
 * Was mit einem neuen Hinweis `next` geschieht, während `current` steht (bzw. `waiting` wartet):
 * 'show' (ersetzt den stehenden), 'queue' (wartet auf dessen Ablauf) oder 'drop' (Bestwert bei belegtem Platz).
 */
export function admit(current, next, { waiting = null, now = Date.now() } = {}) {
	const busy = current && !expired(current, now);
	if (!busy) return next.kind === 'record' && waiting ? 'drop' : 'show';
	if (rank(next) <= rank(current)) return 'show';
	if (next.kind === 'record') return 'drop';
	return 'queue';
}
