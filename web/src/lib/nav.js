// Hauptnavigation: auf welchen Seiten die Tab-Leiste steht und welcher Tab hervorgehoben ist.

export const TAB_PATHS = ['/', '/einheiten', '/koerper', '/auswertung', '/einstellungen'];
/**
 * Unterseiten mit Tab-Leiste (Routinen & Wochenplan, Übungen, Fortschrittsfotos /koerper/fotos); sie gehören zu dem
 * Tab, von dem aus sie geöffnet wurden. Ohne Tab-Leiste bleiben
 * Seiten mit eigener Aktionsleiste unten: Routineneditor (/plan/routine), „Plan aktualisieren“ (/plan/aktualisieren),
 * Einheit, Bearbeiten/Nachtragen, Aktivität eintragen (/koerper/aktivitaet), Trainingsprofil, Onboarding (/willkommen) und Einwilligung (/einwilligung, Freunde F6). Ebenfalls ohne:
 * die öffentlichen Seiten /datenschutz, /ueber und /ueber/lizenzen (auch ohne Anmeldung erreichbar) und die Bildnachweise.
 */
export const SUB_PATHS = ['/plan', '/plan/uebungen', '/koerper/fotos'];

export const normPath = (p) => p.replace(/\/$/, '') || '/';

export const showsTabs = (path) => {
	const p = normPath(path);
	return TAB_PATHS.includes(p) || SUB_PATHS.includes(p);
};

/**
 * Hervorgehobener Tab: auf einer Tab-Seite diese, auf einer Unterseite der zuletzt besuchte Tab
 * (wie unter iOS), ohne einen (direkt geöffnet, neu geladen) „Start“ – dorthin führt auch „Zurück“.
 */
export function activeTab(path, lastTab = null) {
	const p = normPath(path);
	if (TAB_PATHS.includes(p)) return p;
	if (SUB_PATHS.includes(p)) return TAB_PATHS.includes(lastTab) ? lastTab : '/';
	return null;
}
