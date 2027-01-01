// Hauptnavigation: auf welchen Seiten die Tab-Leiste steht und welcher Tab hervorgehoben ist.
import { SETTINGS_PAGES } from './settingsRoutes.js';

/** Tabs (Verschlanken V20 b, N24): Start · Plan · Verlauf · Körper · Einstellungen. */
export const TAB_PATHS = ['/', '/plan', '/verlauf', '/koerper', '/einstellungen'];
/**
 * Unterseiten mit Tab-Leiste (Übungen /plan/uebungen, Fortschrittsfotos /koerper/fotos, die Seiten der Einstellungen); hervorgehoben ist ihr
 * Eltern-Tab (Pfad-Anfang), auch direkt geöffnet oder neu geladen (Prüfung 14. 12. 2026, S20/V39). Ohne Tab-Leiste bleiben
 * Seiten mit eigener Aktionsleiste unten: Routineneditor (/plan/routine), „Plan aktualisieren“ (/plan/aktualisieren),
 * Einheit, Bearbeiten/Nachtragen, Aktivität eintragen (/koerper/aktivitaet), Intervall-Timer (/intervall), Trainingsprofil, Onboarding (/willkommen) und Einwilligung (/einwilligung, Freunde F6). Ebenfalls ohne:
 * die öffentlichen Seiten /datenschutz, /ueber und /ueber/lizenzen (auch ohne Anmeldung erreichbar) und die Bildnachweise.
 */
export const SUB_PATHS = ['/plan/uebungen', '/koerper/fotos', ...SETTINGS_PAGES];
/**
 * Alte Pfade, die nur noch weiterleiten (V20 b): Einheiten-Liste und Auswertung sind Segmente von „Verlauf“.
 * Sie bleiben gültig (Links älterer Stände, Web-Push-Wochenrückblick und lokale Mitteilungen mit „/auswertung“);
 * bis zur Weiterleitung steht die Leiste schon mit „Verlauf“ da.
 */
export const ALIAS_PATHS = { '/einheiten': '/verlauf', '/auswertung': '/verlauf' };

/** Segmente von „Verlauf“; `woche` = „Überblick“ (Kennung wie der frühere Tab der Auswertung, damit `?tab=woche` gilt). */
export const VERLAUF_TABS = [['woche', 'Überblick'], ['uebung', 'Übungen'], ['ausdauer', 'Ausdauer'], ['schulter', 'Schulter'], ['einheiten', 'Einheiten']];
/** Sichtbare Segmente: „Schulter“ nur mit Schulter-Einschränkung im Profil (`asksShoulder`; Lukas 31. 12. 2026). */
export const verlaufTabs = (shoulder) => (shoulder ? VERLAUF_TABS : VERLAUF_TABS.filter(([id]) => id !== 'schulter'));

/**
 * Nur die Adresse bzw. `page.state` geändert (`goto` mit `shallow`): kein Seitenwechsel, die Haken im Layout und die
 * Rückfrage beim Verlassen setzen aus. Zurück (popstate) über so einen Eintrag zählt weiter als Navigation.
 */
export const shallowGoto = (nav) => nav.type === 'goto' && nav.shallow === true;

export const normPath = (p) => p.replace(/\/$/, '') || '/';

export const showsTabs = (path) => {
	const p = normPath(path);
	return TAB_PATHS.includes(p) || SUB_PATHS.includes(p) || p in ALIAS_PATHS;
};

/**
 * Ohne Navigation auch im breiten Fenster (ab 1024 px, 25. 12. 2026): die laufende Einheit (eigene Leisten, nichts lenkt ab)
 * und die Wege vor der App (Onboarding, Einwilligung, Registrierung). Alle anderen Seiten zeigen dort die Navigation
 * links, auch die Formularseiten ohne Tab-Leiste am Handy: sonst springt der Inhalt beim Wechsel in die Fenstermitte.
 */
const NO_SIDE_NAV = ['/einheit', '/willkommen', '/einwilligung', '/registrieren'];
export const showsSideNav = (path) => {
	const p = normPath(path);
	return !NO_SIDE_NAV.some((n) => p === n || p.startsWith(`${n}/`));
};

/** Eltern-Tab einer Unterseite ohne Tab-Leiste für die Navigation links; null, wenn sie zu keinem Tab gehört. */
export function sideTab(path) {
	const p = normPath(path);
	if (p.startsWith('/einheiten/')) return '/verlauf';
	if (['/ueber', '/datenschutz'].some((n) => p === n || p.startsWith(`${n}/`))) return '/einstellungen';
	const t = parentTab(p);
	return t === '/' ? null : t;
}

/** Eltern-Tab eines Pfads: der längste Tab-Pfad, mit dem er beginnt (`/plan/uebungen` → `/plan`), sonst Start. */
export const parentTab = (path) => {
	const p = normPath(path);
	return TAB_PATHS.filter((t) => t !== '/' && (p === t || p.startsWith(`${t}/`))).sort((a, b) => b.length - a.length)[0] || '/';
};

/**
 * Hervorgehobener Tab: auf einer Tab-Seite diese, bei alten Pfaden ihr Ziel, auf einer Unterseite ihr Eltern-Tab
 * (S20/V39: vorher der zuletzt besuchte Tab, direkt geöffnet „Start“).
 */
export function activeTab(path) {
	const p = normPath(path);
	if (TAB_PATHS.includes(p)) return p;
	if (p in ALIAS_PATHS) return ALIAS_PATHS[p];
	if (SUB_PATHS.includes(p)) return parentTab(p);
	return null;
}

// „?tab=einheiten&gespeichert“ statt „gespeichert=“ (Parameter ohne Wert, wie die bisherigen Hinweis-Links)
const query = (entries) => entries.map(([k, v]) => (v === '' ? encodeURIComponent(k) : `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)).join('&');

/**
 * Ziel der Weiterleitung eines alten Pfads (rein): /einheiten → Segment „Einheiten“ (Hinweise wie
 * `?gespeichert` oder `?aktivitaet=wartet` bleiben), /auswertung → „Verlauf“ mit `tab`/`u`; `?tab=gewicht`
 * führt wie bisher zu Körper, `?tab=export` zu Einstellungen → Daten und Datenschutz. Sonst null.
 */
export function legacyTarget(path, search = '', hash = '') {
	const p = normPath(path);
	if (!(p in ALIAS_PATHS)) return null;
	const all = [...new URLSearchParams(search)];
	const tab = new URLSearchParams(search).get('tab');
	const rest = all.filter(([k]) => k !== 'tab');
	let entries;
	if (p === '/auswertung') {
		if (tab === 'gewicht') return '/koerper';
		if (tab === 'export') return '/einstellungen/daten#export';
		entries = VERLAUF_TABS.some(([id]) => id === tab) && tab !== 'woche' ? [['tab', tab], ...rest] : rest;
	} else entries = [['tab', 'einheiten'], ...rest];
	const s = query(entries);
	return `/verlauf${s ? `?${s}` : ''}${hash}`;
}
