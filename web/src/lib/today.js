import { dayKey } from './phase.js';
import { dayEntries, routineFor } from './schedule.js';
import { countsAsSet } from './sets.js';
import { summaryParts } from './metrics.js';
import { weekStart } from './stats.js';

// Startseite: Wochenkalender und Heute-Karte lesen „erledigt“ aus derselben Quelle, den Einträgen aus
// `buildEntries` (Server + Outbox). Gezählt wird der Kalendertag in der Ortszeit; eine laufende Einheit ist
// noch nicht gespeichert und zählt nie.

/** Einheiten am Kalendertag von `date` (Ortszeit), nach Start sortiert. */
export function entriesOn(entries = [], date = new Date()) {
	const key = dayKey(date);
	return entries.filter((e) => dayKey(new Date(e.started)) === key).sort((a, b) => new Date(a.started) - new Date(b.started));
}

/** Art eines Tages im Kalender: Kraft geht vor, sonst Ausdauer, ohne Einheit ''. */
export const dayKind = (list = []) => (list.some((e) => e.kind === 'kraft') ? 'kraft' : list.length ? 'ausdauer' : '');

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/**
 * Aktivitäten außerhalb des Studios (aus `buildActivities`) am Kalendertag von `date` (Ortszeit). Sie erledigen nie
 * einen geplanten Tag (G), im Kalender stehen sie nur als Art-Punkt (P4-2; Paket 3 nutzt denselben für Monat/Jahr).
 */
export function activitiesOn(activities = [], date = new Date()) {
	const key = dayKey(date);
	return activities.filter((a) => dayKey(new Date(String(a.started).replace(' ', 'T'))) === key);
}

/** Text für den Art-Punkt im Kalender (Bildschirmleser, `title`): „1 Aktivität außerhalb“. */
export const outsideText = (n) => (n ? `${n} ${n === 1 ? 'Aktivität' : 'Aktivitäten'} außerhalb` : '');

/**
 * Wochenkalender Mo–So der Woche von `now`: erledigte Art, geplante Art und Titel je Tag; `outside` = Anzahl der
 * Aktivitäten außerhalb an dem Tag (ändert `kind` nie).
 */
export function weekDays({ entries = [], plan = [], list = [], now = new Date(), activities = [] }) {
	const monday = weekStart(now);
	return DAYS.map((label, i) => {
		const d = new Date(monday);
		d.setDate(d.getDate() + i);
		const entry = dayEntries(plan, d.getDay())[0] || null;
		const routine = routineFor(entry, list);
		return {
			label,
			date: d.getDate(),
			today: dayKey(d) === dayKey(now),
			kind: dayKind(entriesOn(entries, d)),
			outside: activitiesOn(activities, d).length,
			planned: entry ? routine?.kind || entry.kind : '',
			plan: entry ? `${label}: ${routine?.name || (entry.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag')}, ${entry.time}` : ''
		};
	});
}

/**
 * Heute geplant und erledigt. Jeder Plan-Eintrag des Tags (Altdaten: mehrere, Bonus zählt genauso) bekommt
 * höchstens eine Einheit des Tags: zuerst eine der geplanten Routine, dann eine gleicher Art („zählt als“ der
 * Routine, sonst Art des Eintrags). Jede Einheit erledigt nur einen Eintrag (G).
 * → { slots: [{ entry, routine, kind, done }], next (erster offener Eintrag oder null), done (erledigte Einträge) }
 */
export function todayPlan({ entries = [], plan = [], list = [], now = new Date() }) {
	const slots = dayEntries(plan, now.getDay()).map((entry) => {
		const routine = routineFor(entry, list);
		return { entry, routine, kind: routine?.kind || entry.kind, done: null };
	});
	const free = entriesOn(entries, now);
	const take = (slot, ok) => {
		if (slot.done) return;
		const i = free.findIndex(ok);
		if (i >= 0) slot.done = free.splice(i, 1)[0];
	};
	for (const s of slots) if (s.routine) take(s, (e) => e.template === s.routine.id);
	for (const s of slots) take(s, (e) => e.kind === s.kind);
	return { slots, next: slots.find((s) => !s.done) || null, done: slots.filter((s) => s.done) };
}

/** Teile der Kurzzeile einer erledigten Einheit wie in den Listen: Dauer, „Sätze 21/21“, „Zone 2 20 min“. */
export function doneParts(e) {
	const zone2 = (e.cardio || []).filter((c) => c.phase === 'ausdauer').reduce((a, c) => a + (Number(c.minutes) || 0), 0);
	const sets = (e.sets || []).filter(countsAsSet).length;
	return [e.duration ? `${e.duration} min` : '< 1 min', ...summaryParts({ kind: e.kind, sets, setsPlanned: e.setsPlanned, zone2 })];
}
export const doneLine = (e) => doneParts(e).join(' · ');

/** Ziel des Links zur Einheit: wartende in der Outbox, sonst die Server-Einheit. */
export const entryHref = (e) => `/einheiten/bearbeiten?${e.pending ? 'pending' : 'id'}=${encodeURIComponent(e.id)}`;
