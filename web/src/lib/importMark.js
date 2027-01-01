// Kennzeichen übernommener Einheiten (`client_id`, „Einheiten übernehmen“). Ohne Abhängigkeiten, weil `stats.js` es im
// Erstaufruf braucht und `appImport.js` nur mit seiner Seite lädt.
const RE = /^imp-(strong|hevy)-/;
/** Vorsilbe der `client_id` je App. */
export const importPrefix = (app) => `imp-${app}-`;
export const appOf = (clientId) => RE.exec(clientId || '')?.[1] || '';
export const isImported = (clientId) => RE.test(clientId || '');
