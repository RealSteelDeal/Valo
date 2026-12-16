import { userField } from './userField.js';

// Vorlauf der Erinnerung an die Einheit in Minuten (users.remind_lead, L-N04): 0 = zur Uhrzeit im Wochenplan.
// Eigenes Kontofeld, weil saveNotify unbekannte Schlüssel in `notify` verwirft (ein alter Client löschte den Wert).
export const LEAD_CHOICES = [
	{ value: '0', label: 'Zur Uhrzeit' },
	{ value: '30', label: '30\u00a0min vorher' },
	{ value: '60', label: '1\u00a0h vorher' }
];

/** Nur 0, 30 oder 60; alles andere gilt als 0 (wie RemindLead in Go). */
export const validLead = (v) => ([30, 60].includes(Number(v)) ? Number(v) : 0);

export const remindLead = userField('remind_lead', 0, validLead);

/** Beschreibung des Schalters „Erinnerung an die Einheit“ je nach Vorlauf. */
export function reminderHint(lead) {
	const l = validLead(lead);
	if (!l) return 'Zur Uhrzeit im Wochenplan, solange der Termin nicht erledigt ist.';
	return `${l === 60 ? '1 h' : `${l} min`} vor der Uhrzeit im Wochenplan, solange der Termin nicht erledigt ist.`;
}
