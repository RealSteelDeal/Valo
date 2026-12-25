// Fehlerseite (Redesign R7, Designkonzept 12.2 „Fehlerseite“, Musterbuch „Seiten: Fehler & Über die App“; rein).

/** Ladefehler eines Seiten-Chunks (Seitenwechsel ohne Netz, Seite noch nicht auf dem Gerät), je Browser anders formuliert. */
const CHUNK = /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to fetch|Load failed|NetworkError|Unable to preload CSS/i;

/** missing (404) · offline (ohne Netz bzw. Seite nicht geladen) · error (unerwartet). */
export function errorKind({ status = 500, message = '', online = true } = {}) {
	if (status === 404) return 'missing';
	if (!online || CHUNK.test(String(message || ''))) return 'offline';
	return 'error';
}

/** Texte je Art: Titel (h1), ein beruhigender Satz, Hauptaktion. */
export const ERROR_TEXTS = {
	missing: { title: 'Seite nicht gefunden', text: 'Diese Seite gibt es in der App nicht oder nicht mehr. Deine Daten sind davon nicht betroffen.', action: 'Zur Startseite' },
	offline: { title: 'Ohne Netz nicht verfügbar', text: 'Diese Seite war noch nicht auf dem Gerät gespeichert. Mit Netz lädt sie einmal, danach geht sie auch ohne Netz.', action: 'Erneut versuchen' },
	error: { title: 'Da ist etwas schiefgelaufen', text: 'Die Seite konnte nicht angezeigt werden. Eine laufende Einheit und Einträge, die aufs Hochladen warten, sind sicher auf dem Gerät gespeichert.', action: 'Neu laden' }
};

/** Technische Details zum Kopieren (keine Kontodaten: nur Meldung, Pfad und App-Stand). */
export const errorDetails = ({ status, message, path, version }) => `${status} ${String(message || '').slice(0, 300)}\nbei ${path} · Stand ${version}`;
