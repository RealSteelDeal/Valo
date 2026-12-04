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

const DAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
/** Wochentage Montag zuerst (0 = Sonntag am Ende). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const dayShort = (day) => DAY_SHORT[day] ?? '';

const byTime = (a, b) => String(a.time).localeCompare(String(b.time));

/** Alle Einträge eines Wochentags, früheste Uhrzeit zuerst (Altdaten können mehrere haben). */
export const dayEntries = (plan = [], day) => plan.filter((e) => e?.day === day).sort(byTime);

/** Plan mit genau `entry` an seinem Wochentag (null = Ruhetag an `day`); ersetzt alle Einträge dieses Tags. */
export function setDay(plan = [], day, entry) {
	const rest = plan.filter((e) => e?.day !== day);
	return entry ? [...rest, { ...entry, day }] : rest;
}

/** Wochentage (Montag zuerst), an denen die Routine geplant ist, als Kurzform: „Mo, Fr“. */
export function routineDays(plan = [], routine, list = []) {
	if (!routine) return '';
	return WEEK_ORDER.filter((d) => routineFor(dayEntries(plan, d)[0], list)?.id === routine.id).map(dayShort).join(', ');
}

/** Ohne die Tage, an denen `routineId` geplant ist (Routine gelöscht → Ruhetag). */
export const withoutRoutine = (plan = [], routineId, list = []) => plan.filter((e) => routineFor(e, list)?.id !== routineId);

/** Kurzfassung des Wochenplans: „Mo Kraft A · Mi Ausdauer · Fr Kraft B“. */
export function planSummary(plan = [], list = []) {
	return WEEK_ORDER.map((d) => {
		const e = dayEntries(plan, d)[0];
		if (!e) return '';
		const r = routineFor(e, list);
		return `${dayShort(d)} ${r?.name || (e.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag')}`;
	})
		.filter(Boolean)
		.join(' · ');
}

const DEFAULT_TIME = '16:00';
/** Tage, an die „Ganzkörper A/B“ die beiden Routinen legt: Montag A, Freitag B. */
export const AB_WEEKDAYS = [1, 5];
const WED = 3;

/**
 * Vorschlag nach dem Anlegen von „Ganzkörper A/B“: Montag → `a`, Freitag → `b` (Uhrzeit des bisherigen
 * Eintrags, sonst 16:00; zählt zum Soll). Hat der Mittwoch eine Ausdauer-Routine, zählt er mit
 * `wedCounts` zum Soll (sonst Bonus). Andere Tage bleiben. Liefert { plan, changes: [{ day, before, after }],
 * wednesday } – `before`/`after` sind Routinen (null = Ruhetag), `wednesday` der Ausdauer-Eintrag am Mittwoch oder null.
 */
export function abPlan(plan = [], list = [], a, b, { wedCounts = true } = {}) {
	let next = plan;
	const changes = [];
	AB_WEEKDAYS.forEach((day, i) => {
		const r = i ? b : a;
		const entries = dayEntries(plan, day);
		const before = entries[0] || null;
		const same = entries.length === 1 && routineFor(before, list)?.id === r.id && !isOptional(before);
		if (same) return;
		next = setDay(next, day, { day, time: before?.time || DEFAULT_TIME, kind: 'kraft', routine: r.id, optional: false });
		changes.push({ day, before: before && routineFor(before, list), after: r, time: before?.time || DEFAULT_TIME, counts: true });
	});
	const wed = dayEntries(plan, WED)[0] || null;
	const wr = routineFor(wed, list);
	const wednesday = wr?.kind === 'ausdauer' ? wed : null;
	if (wednesday && isOptional(wednesday) === wedCounts) {
		next = setDay(next, WED, { day: WED, time: wednesday.time, kind: 'ausdauer', routine: wr.id, optional: !wedCounts });
		changes.push({ day: WED, before: wr, after: wr, time: wednesday.time, counts: wedCounts });
	}
	return { plan: next, changes, wednesday };
}
