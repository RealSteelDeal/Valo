// Einstieg „Plan aktualisieren“ (Paket #29, U5): eine Verzweigung für /plan, Tipps und das Trainingsprofil.
// Mit eigener Kraft-Routine geht es in den Abgleich (/plan/aktualisieren), sonst in den Neustart des Onboardings ab
// „Training“ (Einfach E7, Konzept 4.6; /willkommen?neustart). „Ganz neuen Plan vorschlagen“ führt immer in den
// Neustart (NEW_PLAN_PATH), auch mit Kraft-Routine. So entstehen keine Dubletten. Rein, ohne Abhängigkeiten.

export const UPDATE_PATH = '/plan/aktualisieren';
export const SUGGEST_PATH = '/willkommen?neustart';
export const NEW_PLAN_PATH = '/willkommen?neustart=neu';

/** Eigene, aktive Routine im Format 2 (nur solche bekommen Vorschläge). */
export const isOwnRoutine = (r) => !!r && !r.archived && Number(r.format) === 2 && !!r.user && Array.isArray(r.blocks);

/** Gibt es eine eigene, aktive Kraft-Routine? Dann führt der Einstieg in den Abgleich statt ins Anlegen. */
export const hasOwnKraft = (list = []) => (list || []).some((r) => isOwnRoutine(r) && r.kind === 'kraft');

/**
 * Ziel der Verzweigung. `from` = Herkunft für die Seite (z. B. 'soll' vom Tipp „Weniger Sätze als geplant“).
 * → { mode: 'update' | 'suggest', href, label }
 */
export function planEntry(list = [], { from = '' } = {}) {
	if (hasOwnKraft(list)) return { mode: 'update', href: from ? `${UPDATE_PATH}?von=${encodeURIComponent(from)}` : UPDATE_PATH, label: 'Plan aktualisieren' };
	return { mode: 'suggest', href: SUGGEST_PATH, label: 'Plan neu vorschlagen' };
}

/** Anzahl der Vorschläge aus planUpdate (Routinen-Karten und Woche, auch reine Hinweise wie auf der Seite). */
// Nur Zeilen mit Änderung zählen als Vorschlag; reine Hinweise nicht (Prüfung 14. 12. 2026, S16)
const changeRows = (rows) => (rows || []).filter((x) => x?.edits?.length).length;
export const updateCount = (result) => (result?.routines || []).reduce((n, r) => n + changeRows(r.changes), 0) + changeRows(result?.week);
