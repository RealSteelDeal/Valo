// Bestandskonten: angelegt vor dem Stichtag LEGACY_BEFORE (G). Eigenes Modul ohne Kontofelder, damit auch
// Mitteilungen (localNotify.js) es nutzen können, ohne das Trainingsprofil zu laden. Gleicher Stichtag wie
// `LegacyBefore` in backend/push/scheduled.go (Test in localNotify.test.js).

/** Stichtag: Konten, die davor angelegt wurden, behalten den Meiden-Rückfall, die Vorschlagskarte und „Schulter Ø“ im Wochenrückblick. */
export const LEGACY_BEFORE = '2026-12-04T00:00:00Z';
/** Zeitpunkt eines PocketBase-Datums („2026-12-04 10:00:00.123Z“, Safari parst das Leerzeichen nicht) in ms, sonst NaN. */
export function parsePbDate(v) {
	if (typeof v !== 'string' || !v.trim()) return NaN;
	return Date.parse(v.trim().replace(' ', 'T'));
}
/** Bestandskonto? created vor dem Stichtag; fehlt es oder ist es unlesbar, gilt das Konto als Bestandskonto (Schutzregel bleibt). */
export function isLegacyAccount(record) {
	const t = parsePbDate(record?.created);
	return !Number.isFinite(t) || t < Date.parse(LEGACY_BEFORE);
}
