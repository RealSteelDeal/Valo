import { dayKey } from './phase.js';
import { dayEntries, routineFor, isOptional, WEEK_ORDER } from './schedule.js';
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
 * Aktivitäten außerhalb an dem Tag (ändert `kind` nie). `since` (Kontoerstellung, `users.created`): Tage davor sind
 * neutral (`before`, nichts geplant), damit ein neues Konto keine „verpassten“ Tage sieht (Einfach 3.1). Nicht
 * `goal_log[0].from` – `adoptStandardPlan` schreibt dort ein Datum aus dem Jahr 2000.
 */
export function weekDays({ entries = [], plan = [], list = [], now = new Date(), activities = [], since = null }) {
	const monday = weekStart(now);
	const first = since instanceof Date && !Number.isNaN(+since) ? dayKey(since) : '';
	return DAYS.map((label, i) => {
		const d = new Date(monday);
		d.setDate(d.getDate() + i);
		const key = dayKey(d);
		const before = !!first && key < first;
		const entry = before ? null : dayEntries(plan, d.getDay())[0] || null;
		const routine = routineFor(entry, list);
		return {
			label,
			key,
			date: d.getDate(),
			today: key === dayKey(now),
			before,
			kind: dayKind(entriesOn(entries, d)),
			outside: activitiesOn(activities, d).length,
			planned: entry ? routine?.kind || entry.kind : '',
			plan: entry ? `${label}: ${routine?.name || (entry.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag')}, ${entry.time}` : ''
		};
	});
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * Satzzeile der Wochenkarte auf Start (Verschlanken V12 b, N16): Teile statt Kacheln, ohne Nullen ohne Soll.
 * „Kraft 1/2“ · „Zone 2 20/40 min“ · „1 weitere Einheit (davon 1 außerhalb)“ (Wortliste „Weitere Einheiten“).
 */
export function weekLine(week) {
	if (!week) return [];
	const parts = [];
	if (week.kraftSoll) parts.push(`Kraft ${week.kraft}/${week.kraftSoll}`);
	else if (week.kraft) parts.push(`Kraft ${week.kraft}`);
	const z = Math.round(week.zone2 || 0);
	if (week.soll) parts.push(`Zone 2 ${z}/${week.soll} min`);
	else if (z) parts.push(`Zone 2 ${z} min`);
	if (week.bonus) {
		const out = week.outsideCount ? ` (davon ${week.outsideCount} außerhalb)` : '';
		parts.push(`${count(week.bonus, 'weitere Einheit', 'weitere Einheiten')}${out}`);
	}
	return parts;
}

/**
 * Leere Woche bis zur ersten Einheit (Einfach 3.1): „Diese Woche geplant: 2 Krafttage · 1 Ausdauertag“ aus den
 * Kalendertagen (ohne Tage vor der Kontoerstellung). Ohne geplanten Tag ''.
 */
export function plannedLine(days = []) {
	const kraft = days.filter((d) => d.planned === 'kraft').length;
	const aus = days.filter((d) => d.planned === 'ausdauer').length;
	const parts = [kraft ? count(kraft, 'Krafttag', 'Krafttage') : '', aus ? count(aus, 'Ausdauertag', 'Ausdauertage') : ''].filter(Boolean);
	return parts.length ? `Diese Woche geplant: ${parts.join(' · ')}` : '';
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

const DAY_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const DAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
/** Höchstens so viele Trainingstage und Zeichen je Kurzname, sonst nennt der Satz nur die Anzahl (G). */
export const SENTENCE_DAYS = 3;
export const SENTENCE_NAME = 20;

/** Kurzname einer Routine für den Satz: Teil nach dem letzten „ · “ („Ganzkörper · Beine“ → „Beine“), sonst der Name. */
export const shortName = (name = '') => {
	const i = name.lastIndexOf(' · ');
	return (i >= 0 ? name.slice(i + 3) : name).trim();
};

const entryName = (entry, list) => routineFor(entry, list)?.name || (entry.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag');

/**
 * Satz unter dem Kopf der Startseite aus dem Wochenplan, ohne Bonus-Tage (G): „Diese Woche: Beine am Dienstag,
 * Rücken am Freitag.“ Mehr als `SENTENCE_DAYS` Tage oder ein langer Name: nur die Anzahl und der nächste Tag
 * („Diese Woche: 4 Trainings geplant, das nächste am Dienstag.“). Ohne Trainingstag ''. Tage vor `since` zählen nicht.
 */
export function planSentence({ plan = [], list = [], now = new Date(), since = null }) {
	// Tage vor der Kontoerstellung zählen nicht (wie im Kalender, `weekDays`)
	const first = since instanceof Date && !Number.isNaN(+since) ? dayKey(since) : '';
	const monday = weekStart(now);
	const keyOf = (i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return dayKey(d); };
	const items = WEEK_ORDER.map((day, i) => ({ day, entry: first && keyOf(i) < first ? null : dayEntries(plan, day)[0] }))
		.filter((x) => x.entry && !isOptional(x.entry));
	if (!items.length) return '';
	const named = items.map((x) => ({ ...x, name: shortName(entryName(x.entry, list)) }));
	if (named.length <= SENTENCE_DAYS && named.every((x) => x.name && x.name.length <= SENTENCE_NAME)) {
		return `Diese Woche: ${named.map((x) => `${x.name} am ${DAY_LONG[x.day]}`).join(', ')}.`;
	}
	const pos = (d) => WEEK_ORDER.indexOf(d);
	const next = items.find((x) => pos(x.day) > pos(now.getDay()));
	const n = items.length;
	return `Diese Woche: ${n} ${n === 1 ? 'Training' : 'Trainings'} geplant${next ? `, das nächste am ${DAY_LONG[next.day]}` : ''}.`;
}

/**
 * Nächster Plan-Eintrag nach dem heutigen Tag (auch Bonus, auch in der nächsten Woche), für die Karte „Als Nächstes“
 * am Ruhetag → { entry, routine, label „Di 16:00“ bzw. „Morgen 16:00“ } oder null (kein Plan, keine Routine).
 */
export function nextPlanned({ plan = [], list = [], now = new Date() }) {
	for (let i = 1; i <= 7; i++) {
		const d = new Date(now);
		d.setDate(d.getDate() + i);
		const entry = dayEntries(plan, d.getDay())[0];
		const routine = entry && routineFor(entry, list);
		if (routine) return { entry, routine, label: `${i === 1 ? 'Morgen' : DAY_SHORT[d.getDay()]} ${entry.time}` };
	}
	return null;
}

/** Planzeile einer Routine in der Liste der Startseite: „Di 16:00“ (bei mehreren Tagen „Mo, Fr 16:00“), Bonus, sonst ''. */
export function routinePlanText(plan = [], routine, list = []) {
	if (!routine) return '';
	const hits = WEEK_ORDER.map((day) => ({ day, entry: dayEntries(plan, day)[0] })).filter((x) => x.entry && routineFor(x.entry, list)?.id === routine.id);
	if (!hits.length) return '';
	const times = [...new Set(hits.map((x) => x.entry.time))];
	const days = hits.map((x) => DAY_SHORT[x.day]).join(', ');
	const when = times.length === 1 ? `${days} ${times[0]}` : hits.map((x) => `${DAY_SHORT[x.day]} ${x.entry.time}`).join(', ');
	return hits.every((x) => isOptional(x.entry)) ? `${when} · Bonus` : when;
}

/** Erster Wochentag (Montag = 0) einer Routine im Plan, sonst 7: Sortierung der Routinenliste nach dem Wochenplan. */
export function planOrder(plan = [], routine, list = []) {
	const i = WEEK_ORDER.findIndex((day) => routine && routineFor(dayEntries(plan, day)[0], list)?.id === routine.id);
	return i < 0 ? 7 : i;
}
