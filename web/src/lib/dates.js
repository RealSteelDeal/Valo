// Datums-Helfer (rein, ohne Importe): Tagesschlüssel in Ortszeit. Vorher viermal gleich geschrieben (phase.js,
// monthCalendar.js, volume.js, edit.js; Code-Review 23. 12. 2026, LOG2-13, TEST-12). Seit 25. 12. 2026 auch der Montag
// der Woche und der Wochentag ab Montag, vorher in sechs Schreibweisen (LOG1-05).

export const pad2 = (n) => String(n).padStart(2, '0');

/** Tag als „JJJJ-MM-TT“ in der Zeit des Geräts (nie UTC: kurz nach Mitternacht wäre das der Vortag). */
export const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Gibt es diesen Tag („JJJJ-MM-TT“)? „2026-02-31“ nicht; `Date.parse` nimmt ihn als 3. März. */
export function realDay(k) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
	const t = Date.parse(k);
	return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === k;
}

/** Wochentag ab Montag: Mo = 0 … So = 6 (`getDay()` zählt ab Sonntag). */
export const weekdayMon = (d) => (d.getDay() + 6) % 7;

/** Montag 0:00 Ortszeit der Woche, in der d liegt. */
export function weekStart(d) {
	const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
	m.setDate(m.getDate() - weekdayMon(m));
	return m;
}

/**
 * Zeitpunkt vom Server lesen. PocketBase liefert „2026-12-20 18:00:00.000Z“ mit Leerzeichen, was die Sprachnorm
 * nicht als lesbar zusichert; lokale Einträge tragen ISO mit „T“. Ein Helfer statt 40 eigener `replace(' ', 'T')`
 * (LOG2-14). Fehlt der Wert, kommt ein ungültiges Datum zurück (nie der 1.1.1970).
 */
export function serverDate(v) {
	if (v == null) return new Date(NaN);
	return new Date(typeof v === 'string' ? v.replace(' ', 'T') : v);
}

/** Monatsnamen wie in den Datumsangaben der App (de-AT, „Jänner“); die einzige Liste (U-007). */
export const MONTH_NAMES = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
