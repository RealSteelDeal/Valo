// Hinweisleiste der App (Redesign R7, Designkonzept 11.4 „Offline-Banner“ und 11.9 „Update-Hinweis“; rein): eine Leiste
// unten über der Tab-Leiste (F6 c, `offlinePlacement`), immer nur ein Zustand, nie blockierend, `role=status`.
// Vorrang: offline > wieder online (2 s) > Upload fehlgeschlagen (mit „Erneut versuchen“) > neue Version (mit „Neu laden“).
// Upload läuft bzw. wartet steht nicht hier: das zeigen der Zähler am Tab „Verlauf“ und der Upload-Stand auf Start
// (keine Dublette, Einfach Regel 8).

/** „Wieder online“ steht so lange und verschwindet dann von selbst (Designkonzept 11.4). */
export const BACK_ONLINE_MS = 2000;

/**
 * Welcher Zustand die Leiste zeigt, sonst null.
 * st: { online, back (gerade wieder online), failed (Upload mit Fehler am Server), update (neue Version wartet),
 *       running (laufende Einheit: dann nie der Update-Hinweis), native (iPhone-App: Updates über TestFlight) }
 */
export function bannerKind({ online = true, back = false, failed = false, update = false, running = false, native = false } = {}) {
	if (!online) return 'offline';
	if (back) return 'online';
	if (failed) return 'failed';
	if (update && !running && !native) return 'update';
	return null;
}

/**
 * Text der Leiste je Zustand. Offline nur „Kein Netz“: Wartendes zeigt die Leiste als Liste bzw. der Tab-Zähler, was
 * ohne Netz nicht geht, sagt die Seite am Knopf (K30: kein Versprechen, wo nichts wartet).
 */
export function bannerText(kind) {
	if (kind === 'offline') return 'Kein Netz';
	if (kind === 'online') return 'Wieder online';
	if (kind === 'failed') return 'Hochladen hat nicht geklappt';
	if (kind === 'update') return 'Neue Version bereit';
	return '';
}

/**
 * Deutscher Grund unter „Upload hat nicht geklappt“ nach dem HTTP-Status (`errorStatus` am Outbox-Eintrag). Der
 * Fehlertext selbst kommt vom PocketBase-SDK bzw. Server und ist meist englisch, deshalb nie roh zeigen.
 * Ohne Status (Eintrag eines älteren Stands, Fehler ohne HTTP-Antwort): allgemeiner Satz.
 */
export function uploadErrorText(status) {
	const s = Number(status) || 0;
	if (s === 401) return 'Anmeldung abgelaufen – bitte neu anmelden.';
	if (s === 429) return 'Gerade zu viele Anfragen – gleich noch einmal versuchen.';
	if (s >= 500) return 'Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.';
	if (s >= 400) return 'Der Server hat die Einheit nicht angenommen. Im Verlauf öffnen und neu speichern.';
	return 'Mit Netz noch einmal versuchen.';
}

/**
 * „Neu laden“ von Hand: was davor noch fertig werden muss (Grund aus `reloadBlocker` in appUpdate.js), sonst ''.
 * Ein offenes Sheet, ein Fokus oder ein Rückgängig-Hinweis halten das ausdrückliche Neuladen nicht auf.
 */
export function reloadWait(blocker) {
	if (blocker === 'uploading' || blocker === 'saving') return 'Einen Moment – es wird noch gespeichert.';
	if (blocker === 'unsaved') return 'Erst die Eingabe speichern oder verwerfen.';
	if (blocker === 'running') return 'Nach der Einheit.';
	return '';
}
