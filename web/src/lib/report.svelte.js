// Melden: gemeinsamer Zustand von Knopf (ReportButton, auf jeder Seite) und Sheet (ReportSheet, einmal im Layout).
// Der Entwurf bleibt stehen, solange die App offen ist (nur im Speicher, nicht auf dem Gerät).
export const reportUi = $state({ open: false, authed: false, kind: 'bug', text: '' });

export function openReport() {
	reportUi.open = true;
}
