// Hauptnavigation: auf welchen Seiten die Tab-Leiste steht und welcher Tab hervorgehoben ist.

export const TAB_PATHS = ['/', '/einheiten', '/koerper', '/auswertung', '/einstellungen'];
/** Unterseiten mit Tab-Leiste; sie gehören zu dem Tab, von dem aus sie geöffnet wurden. Nicht der Routineneditor. */
export const SUB_PATHS = ['/plan', '/plan/uebungen'];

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
