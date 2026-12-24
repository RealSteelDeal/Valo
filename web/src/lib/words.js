// Gemeinsame Wörter der Muster aus dem Lösungskatalog „Bedienung“ (15. 12. 2026): eine Sache, ein Wort (Wortliste in
// CLAUDE.md). Bereiche nehmen die Texte von hier, damit sie überall gleich heißen; einfach.test.js prüft die Wortliste.

// M-09: Wörter für „nicht machen“. „Später“ stellt einen Schritt zurück (er bleibt offen, die App bietet ihn am Ende
// wieder an, steps.js nextOpenStep); „Heute weglassen“/„Rest weglassen“ heißt nicht gemacht; ein Termin wird „Diese Woche
// ausgelassen“; Ergebnis in Übersicht und Abschluss „nicht gemacht“. „Überspringen“ entfällt in der Einheit.
export const WORD_LATER = 'Später';
export const WORD_SKIP_TODAY = 'Heute weglassen';
export const WORD_SKIP_REST = 'Rest weglassen';
export const WORD_SKIP_WEEK = 'Diese Woche auslassen';
export const WORD_NOT_DONE = 'nicht gemacht';

// M-06: Plan-, Routinen- und Mitteilungs-Änderungen gehen nur mit Netz; nichts wird vorgemerkt (Leitentscheidung G21 A).
// Satz über der gesperrten Aktion: netOnly('Löschen') → „Löschen geht nur mit Netz.“ (Plural: netOnly('Kopieren und
// Löschen', true) → „… gehen nur mit Netz.“). Kein Text verspricht „vorgemerkt“ oder „sobald Netz da ist“.
export const netOnly = (verb, plural = false) => `${verb} ${plural ? 'gehen' : 'geht'} nur mit Netz.`;

// M-08: Gewichtsbezug je Übung (exercises.load_ref, L-E05) – nie „je Hand“.
export const LOAD_REF_UNIT = { total: 'kg mit Stange', per_dumbbell: 'kg je Hantel', added: 'kg extra', assist: 'kg Gegengewicht', plain: 'kg' };
export const loadRefUnit = (ref) => LOAD_REF_UNIT[ref] || LOAD_REF_UNIT.plain;

// M-11: Solange eine Einheit läuft, bietet keine Stelle „Einheit starten“ an.
export const LIVE_BLOCKED = 'Erst die laufende Einheit beenden';
export const LIVE_EMPTY = 'Deine erste Einheit läuft gerade.';
export const LIVE_RESUME = 'Einheit fortsetzen';
export const LIVE_END = 'Einheit beenden';

// M-02: Nach dem Ende einer Pause bzw. eines Timers bleibt der Zustand stehen: „seit 0:12“.
export function sinceText(sec) {
	const s = Math.max(0, Math.floor(Number(sec) || 0));
	return `seit ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// M-14: Rückweg einer Rückfrage über ungespeicherte Eingaben (BottomSheet dirty) und Zweitknopf der Rückfrage.
export const WORD_KEEP_EDITING = 'Weiter bearbeiten';
export const WORD_KEEP_GOING = 'Weitermachen';
export const WORD_CANCEL = 'Abbrechen';

// Fester Nachsatz jeder Lösch-Rückfrage, auf die ein „Rückgängig“ folgt (Prüfung 23. 12. 2026, V-036).
export const UNDO_NOTE = 'Das kannst du danach kurz rückgängig machen.';

// Rückfrage vor dem Anmelden bzw. Registrieren, wenn auf dem Gerät noch Daten eines anderen Kontos warten (D24):
// ein Wortlaut für beide Seiten, Titel als Frage, Knopf mit Gegenstand (M-14).
export const OTHER_DATA_ASK = {
	title: 'Wartende Daten verwerfen?',
	text: 'Auf diesem Gerät warten Daten des zuletzt angemeldeten Kontos. Sie sind noch nicht am Server. Melde dich erst mit dem bisherigen Konto an, dann lädt die App sie hoch. Sonst sind sie weg.',
	label: 'Wartende Daten verwerfen'
};
