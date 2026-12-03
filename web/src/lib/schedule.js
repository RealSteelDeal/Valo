// Wochenplan (users.notify.plan): welcher Tag mit welcher Routine, und ob er zum Wochen-Soll zählt.
// Einträge alter Clients haben nur `kind`; dann gilt die erste Routine dieser Art und „Bonus“ bei Ausdauer.

/** Routine eines Plan-Eintrags: gespeicherte `routine`, sonst (fehlt, unbekannt, archiviert) die erste aktive mit gleicher Art. */
export function routineFor(entry, list = []) {
	if (!entry) return null;
	const active = list.filter((r) => r && !r.archived);
	return (entry.routine && active.find((r) => r.id === entry.routine)) || active.find((r) => r.kind === entry.kind) || null;
}

/** Bonus-Eintrag (zählt nicht ins Soll). Ohne Angabe wie früher: der Ausdauertag ist Bonus. */
export const isOptional = (entry) => (typeof entry?.optional === 'boolean' ? entry.optional : entry?.kind === 'ausdauer');

/** Erster Eintrag (früheste Uhrzeit) am Wochentag von `date`, sonst null. */
export function planForDay(plan = [], date = new Date()) {
	const day = date.getDay();
	return plan.filter((e) => e?.day === day).sort((a, b) => String(a.time).localeCompare(String(b.time)))[0] || null;
}
