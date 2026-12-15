import { routineLabel } from './routineName.js';
import { dayKey } from './phase.js';
import { planOn, routineFor, isOptional, WEEK_ORDER } from './schedule.js';
import { countsAsSet } from './sets.js';
import { summaryParts } from './metrics.js';
import { weekStart, weekSentence } from './stats.js';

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
 * Sonstige Aktivitäten (außerhalb des Studios, aus `buildActivities`) am Kalendertag von `date` (Ortszeit). Sie erledigen nie
 * einen geplanten Tag (G), im Kalender stehen sie nur als Art-Punkt (P4-2; Paket 3 nutzt denselben für Monat/Jahr).
 */
export function activitiesOn(activities = [], date = new Date()) {
	const key = dayKey(date);
	return activities.filter((a) => dayKey(new Date(String(a.started).replace(' ', 'T'))) === key);
}

/** Text für den Art-Punkt im Kalender (Bildschirmleser, `title`): „1 sonstige Aktivität“. */
export const outsideText = (n) => (n ? `${n} ${n === 1 ? 'sonstige Aktivität' : 'sonstige Aktivitäten'}` : '');

/**
 * Wochenkalender Mo–So der Woche von `now`: erledigte Art, geplante Art und Titel je Tag; `outside` = Anzahl der
 * sonstigen Aktivitäten an dem Tag (ändert `kind` nie). `since` (Kontoerstellung, `users.created`): Tage davor sind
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
		const entry = before ? null : planOn(plan, d)[0] || null;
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
			bonus: !!entry && isOptional(entry),
			plan: entry ? `${label}: ${routine?.name || (entry.kind === 'kraft' ? 'Kraft' : 'Ausdauer')}, ${entry.time}` : ''
		};
	});
}

/**
 * Satzzeile der Wochenkarte auf Start (Verschlanken V12 b, N16): Teile statt Kacheln, ohne Nullen ohne Soll.
 * „Kraft 1/2“ · „Ausdauer 20/40 min“ (ein Topf seit 7. 12. 2026: alle Cardio-Teile und zählende sonstige Aktivitäten).
 */
export function weekLine(week) {
	if (!week) return [];
	const parts = [];
	if (week.kraftSoll) parts.push(`Kraft ${week.kraft}/${week.kraftSoll}`);
	else if (week.kraft) parts.push(`Kraft ${week.kraft}`);
	const z = Math.round(week.zone2 || 0);
	if (week.soll) parts.push(`Ausdauer ${z}/${week.soll} min`);
	else if (z) parts.push(`Ausdauer ${z} min`);
	return parts;
}

/**
 * Leere Woche bis zur ersten Einheit (Einfach 3.1): „Diese Woche geplant: 2× Kraft · 1× Ausdauer“ aus den
 * Kalendertagen (ohne Tage vor der Kontoerstellung). Ohne geplanten Tag ''.
 */
export function plannedLine(days = []) {
	// wie das Soll: Bonus-Tage zählen nicht mit, sie stehen extra (UX-Prüfung S12)
	const soll = days.filter((d) => d.planned && !d.bonus);
	const kraft = soll.filter((d) => d.planned === 'kraft').length;
	const aus = soll.filter((d) => d.planned === 'ausdauer').length;
	const bonus = days.filter((d) => d.planned && d.bonus).length;
	const parts = [kraft ? `${kraft}× Kraft` : '', aus ? `${aus}× Ausdauer` : '', bonus ? `${bonus}× Bonus` : ''].filter(Boolean);
	return parts.length ? `Diese Woche geplant: ${parts.join(' · ')}` : '';
}

/**
 * Heute geplant und erledigt. Jeder Plan-Eintrag des Tags (Altdaten: mehrere, Bonus zählt genauso) bekommt
 * höchstens eine Einheit des Tags: zuerst eine der geplanten Routine, dann eine gleicher Art („zählt als“ der
 * Routine, sonst Art des Eintrags). Jede Einheit erledigt nur einen Eintrag (G).
 * → { slots: [{ entry, routine, kind, done }], next (erster offener Eintrag oder null), done (erledigte Einträge) }
 */
export function todayPlan({ entries = [], plan = [], list = [], now = new Date() }) {
	const slots = planOn(plan, now).map((entry) => {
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

/** Teile der Kurzzeile einer erledigten Einheit wie in den Listen: Dauer, „Sätze 21/21“, „Ausdauer 20 min“. */
export function doneParts(e) {
	const zone2 = (e.cardio || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0);
	const sets = (e.sets || []).filter(countsAsSet).length;
	return [e.duration ? `${e.duration} min` : '< 1\u00a0min', ...summaryParts({ kind: e.kind, sets, setsPlanned: e.setsPlanned, zone2 })];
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

const entryName = (entry, list) => routineFor(entry, list)?.name || (entry.kind === 'kraft' ? 'Kraft' : 'Ausdauer');

// Vorlagennamen „… · Krafttag“/„… · Ausdauertag“ heißen im Satz wie in der Wortliste („Kraft“, „Ausdauer“), Muster M-13
const sentenceName = (entry, list) => routineLabel(shortName(entryName(entry, list)));

/**
 * Satz unter dem Kopf aus dem Wochenplan, ohne Bonus-Tage (G). Plan-Tab (ohne `entries`): die Woche als Überblick,
 * „Diese Woche: Beine am Dienstag, Rücken am Freitag.“; mehr als `SENTENCE_DAYS` Tage oder ein langer Name: nur die
 * Anzahl und der nächste Tag. Start (mit `entries`, UX-Prüfung S4/G-W9): der Stand, der sich über die Woche ändert –
 * „Heute ist Beine dran, danach noch 1 Einheit.“ · „Als Nächstes: Rücken am Freitag.“ · „Diese Woche ist alles
 * erledigt.“ Ohne Trainingstag ''. Tage vor `since` zählen nicht.
 */
/** Offene Plan-Tage dieser Woche als kurzer Satz („Diese Woche noch 2 Einheiten.“), für den Kopf neben der Karte „Als Nächstes“; '' ohne. */
export function weekOpenSentence({ plan = [], list = [], now = new Date(), since = null, entries = [] }) {
	const s = planSentence({ plan, list, now, since, entries });
	if (!s.startsWith('Als Nächstes')) return s;
	const m = s.match(/danach noch (\d+) Einheit/);
	const n = 1 + (m ? Number(m[1]) : 0);
	// nur der Rest dieser Woche: zeigt der Satz schon auf die nächste Woche, ist diese erledigt bzw. vorbei
	const monday = weekStart(now);
	const next = new Date(monday); next.setDate(next.getDate() + 7);
	const thisWeek = WEEK_ORDER.some((_, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return d > now && d < next && planOn(plan, d).some((e) => !isOptional(e)); });
	return thisWeek ? `Diese Woche noch ${n === 1 ? '1 Einheit' : `${n} Einheiten`}.` : '';
}

export function planSentence({ plan = [], list = [], now = new Date(), since = null, entries = null }) {
	// Tage vor der Kontoerstellung zählen nicht (wie im Kalender, `weekDays`)
	const first = since instanceof Date && !Number.isNaN(+since) ? dayKey(since) : '';
	const monday = weekStart(now);
	const dateOf = (i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return d; };
	const items = WEEK_ORDER.map((day, i) => ({ day, i, entry: first && dayKey(dateOf(i)) < first ? null : planOn(plan, dateOf(i))[0] }))
		.filter((x) => x.entry && !isOptional(x.entry))
		.map((x) => ({ ...x, name: sentenceName(x.entry, list) }));
	if (!items.length) return '';
	const ti = WEEK_ORDER.indexOf(now.getDay());
	if (entries) {
		const doneOn = (i) => entriesOn(entries, dateOf(i)).length > 0;
		const open = items.filter((x) => x.i > ti || (x.i === ti && !doneOn(ti)));
		if (!open.length) {
			if (items.every((x) => doneOn(x.i))) return 'Diese Woche ist alles erledigt.';
			// Rest der Woche verpasst: der Blick geht auf den nächsten geplanten Tag (meist Montag), nicht auf das Verpasste
			for (let k = ti + 1; k < ti + 8; k++) {
				const entry = planOn(plan, dateOf(k))[0];
				if (entry && !isOptional(entry)) return `Als Nächstes: ${sentenceName(entry, list)} ${k === ti + 1 ? 'morgen' : `am ${DAY_LONG[dateOf(k).getDay()]}`}.`;
			}
			return 'Für diese Woche ist nichts mehr geplant.';
		}
		const [n1, ...more] = open;
		const rest = more.length ? `, danach noch ${more.length === 1 ? '1 Einheit' : `${more.length} Einheiten`}` : '';
		if (n1.i === ti) return `Heute ist ${n1.name} dran${rest}.`;
		return `Als Nächstes: ${n1.name} ${n1.i === ti + 1 ? 'morgen' : `am ${DAY_LONG[n1.day]}`}${rest}.`;
	}
	if (items.length <= SENTENCE_DAYS && items.every((x) => x.name && x.name.length <= SENTENCE_NAME)) {
		return `Diese Woche: ${items.map((x) => `${x.name} am ${DAY_LONG[x.day]}`).join(', ')}.`;
	}
	const next = items.find((x) => x.i > ti);
	const n = items.length;
	return `Diese Woche: ${n} ${n === 1 ? 'Einheit' : 'Einheiten'} geplant${next ? `, die nächste am ${DAY_LONG[next.day]}` : ''}.`;
}

/**
 * Nächster Plan-Eintrag nach dem heutigen Tag (auch Bonus, auch in der nächsten Woche), für die Karte „Als Nächstes“
 * am Ruhetag → { entry, routine, label „Di 16:00“ bzw. „Morgen 16:00“ } oder null (kein Plan, keine Routine).
 */
export function nextPlanned({ plan = [], list = [], now = new Date() }) {
	for (let i = 1; i <= 7; i++) {
		const d = new Date(now);
		d.setDate(d.getDate() + i);
		const entry = planOn(plan, d)[0];
		const routine = entry && routineFor(entry, list);
		if (routine) return { entry, routine, label: `${i === 1 ? 'Morgen' : DAY_SHORT[d.getDay()]} ${entry.time}` };
	}
	return null;
}

/**
 * Zeile „Als Nächstes“ nach dem Speichern (L-T17/L-T83, M-13): Tag einmal als Kurzform bzw. „morgen“, Uhrzeit ohne
 * führende Null, dann der Anzeigename – „Mi 8:00 · Ausdauer“, „morgen 8:00 · Ganzkörper · Kraft“, ohne Uhrzeit „Mi · …“.
 * Ein Routinenname, der mit dem Wochentag beginnt („Mittwoch · Ausdauertag“), nennt den Tag nicht ein zweites Mal.
 */
export function nextLine(nx) {
	if (!nx?.routine) return '';
	const head = String(nx.label || '').split(' ')[0];
	const day = head === 'Morgen' ? 'morgen' : DAY_SHORT.includes(head) ? head : '';
	const time = String(nx.entry?.time || '').replace(/^0(\d)/, '$1');
	const parts = routineLabel(nx.routine.name).split(' · ').filter((p) => p && !DAY_LONG.includes(p.trim()));
	return [[day, time].filter(Boolean).join(' '), parts.join(' · ')].filter(Boolean).join(' · ');
}

/**
 * Ringe der Karte „Diese Woche“ (Start, Variante C): Anteil Kraft und Ausdauer am Soll (0–1). Ohne Soll bleibt der Ring
 * leer (nur die Spur), nie „voll ohne Ziel“. Ohne jedes Soll und ohne Wert null (dann keine Ringe).
 */
export function weekRings(week) {
	if (!week) return null;
	const k = week.kraft || 0;
	const z = Math.round(week.zone2 || 0);
	const kSoll = week.kraftSoll || 0;
	const zSoll = week.soll || 0;
	if (!kSoll && !zSoll && !k && !z) return null;
	const part = (v, soll) => (soll > 0 ? Math.min(1, v / soll) : 0);
	return { kraft: part(k, kSoll), ausdauer: part(z, zSoll), met: kSoll > 0 && k >= kSoll };
}

const weeks = (n) => `${n} ${n === 1 ? 'Woche' : 'Wochen'}`;

/**
 * Satz unter den Ringen (G): „Woche geschafft“ nur, wenn Kraft- und Ausdauer-Soll erreicht sind (Entscheidung des Nutzers
 * 14. 12. 2026, wie Feier und Wochenrückblick); die Serie hängt weiter am Kraft-Soll. Mit Serie „Noch 2× Kraft – dann
 * 6 Wochen in Folge.“, „Kraft-Soll geschafft, noch 20 min Ausdauer – 6 Wochen in Folge.“, „Woche geschafft – 6 Wochen in
 * Folge.“; ohne Serie derselbe Satz wie im Verlauf (`weekSentence`); laufende Pause „Serie: 3 Wochen · pausiert bis
 * 13.12.“ (`pausedTo` schon formatiert); ohne Kraft-Soll bzw. mit „Erfolge zeigen“ aus der neutrale Satz (`fallback`).
 * `streak` zählt die laufende Woche nur, wenn ihr Kraft-Soll schon erfüllt ist (`weekStreak`).
 */
export function weekStatus({ week, streak = 0, pausedTo = null, show = true, fallback = '' }) {
	if (!week) return '';
	if (show && pausedTo) return `Serie: ${streak ? `${weeks(streak)} · ` : ''}pausiert bis ${pausedTo}`;
	const kSoll = week.kraftSoll || 0;
	if (!show || !kSoll) return fallback;
	const open = Math.max(0, kSoll - (week.kraft || 0));
	// gerundet wie Ring, Wochenzeile und Wochenrückblick (Go `math.Round`), sonst sagt ein Satz „noch 1 min“ neben „40/40“
	const zOpen = Math.max(0, Math.round(week.soll || 0) - Math.round(week.zone2 || 0));
	const serie = weeks(Math.max(1, streak));
	if (!open && !zOpen) return `Woche geschafft – ${serie} in Folge.`;
	if (!open) return `Kraft-Soll geschafft, noch ${zOpen}\u00a0min Ausdauer – ${serie} in Folge.`;
	return streak ? `Noch ${open}× Kraft – dann ${weeks(streak + 1)} in Folge.` : weekSentence(week);
}

const NUM = ['kein', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs'];
const restDays = (n) => (n === 1 ? 'bleibt ein Tag' : `bleiben ${NUM[n] || n} Tage`);
const isKraftEntry = (e, list) => !isOptional(e) && (routineFor(e, list)?.kind || e.kind) === 'kraft';

/**
 * Woche umplanen (Variante B, 8. 12. 2026, alles (G)): ein ausgefallener Krafttag dieser Woche, der zum Soll zählt, und
 * freie Tage ab heute, an denen er noch Platz hätte. Ausgefallen = Tag vor heute mit geplantem Krafttag ohne
 * Kraft-Einheit; eine Kraft-Einheit an einem Tag ohne Kraft-Plan (bis heute) holt ihn schon nach. Frei = ohne
 * Plan-Eintrag und ohne Einheit. Vorschlag = erster freier Tag mit einem Tag Pause zu jedem anderen Krafttag, sonst der
 * mit dem größten Abstand. Sonntags, ohne freien Tag und vor der Kontoerstellung nichts.
 * → { miss: { date, label „Montag“, entry, routine, name }, options: [{ date, key, day, label, when, text, pick }],
 *     pick (Index), week (Montag), missed (Tage YYYY-MM-DD aller ausgefallenen Krafttage), skipText } | null
 */
export function catchUp({ entries = [], plan = [], list = [], now = new Date(), since = null }) {
	if (now.getDay() === 0) return null;
	const monday = weekStart(now);
	const first = since instanceof Date && !Number.isNaN(+since) ? dayKey(since) : '';
	const ti = (now.getDay() + 6) % 7;
	const days = DAYS.map((_, i) => {
		const date = new Date(monday);
		date.setDate(date.getDate() + i);
		const key = dayKey(date);
		const before = !!first && key < first;
		const planned = before ? [] : planOn(plan, date);
		const done = entriesOn(entries, date);
		return { i, date, key, planned, kraft: planned.filter((e) => isKraftEntry(e, list)), done, doneKraft: done.some((e) => e.kind === 'kraft') };
	});
	const missed = days.filter((d) => d.i < ti && d.kraft.length && !d.doneKraft);
	const extra = days.filter((d) => d.i <= ti && d.doneKraft && !d.kraft.length).length;
	const miss = missed[extra];
	if (!miss) return null;
	const kraftAt = days.filter((d) => d !== miss && (d.doneKraft || (d.i >= ti && d.kraft.length))).map((d) => d.i);
	const options = days
		.filter((d) => d.i >= ti && !d.planned.length && !d.done.length && d.key >= first)
		.map((d) => {
			const prev = Math.max(-Infinity, ...kraftAt.filter((k) => k < d.i));
			const next = Math.min(Infinity, ...kraftAt.filter((k) => k > d.i));
			const gp = d.i - prev;
			const gn = next - d.i;
			const dn = DAY_LONG[d.date.getDay()];
			const nn = Number.isFinite(next) ? DAY_LONG[(next + 1) % 7] : '';
			const pn = Number.isFinite(prev) ? DAY_LONG[(prev + 1) % 7] : '';
			let text = 'Keine Kraft-Einheit in der Nähe.';
			if (gp === 1 && gn === 1) text = 'Zwischen zwei Kraft-Einheiten, ohne Pause.';
			else if (gn === 1) text = `Am ${nn} ist gleich wieder Kraft.`;
			else if (gp === 1) text = `Direkt nach Kraft am ${pn}.`;
			else if (nn) text = `Bis ${nn} ${restDays(gn - 1)} Pause.`;
			else if (pn) text = `Nach Kraft am ${pn} ${restDays(gp - 1)} Pause.`;
			const label = d.i === ti ? `Heute, ${dn}` : d.i === ti + 1 ? `Morgen, ${dn}` : dn;
			const when = d.i === ti ? 'heute' : d.i === ti + 1 ? 'morgen' : `am ${dn}`;
			return { date: d.date, key: d.key, day: d.date.getDay(), label, when, text, gap: Math.min(gp, gn) };
		});
	if (!options.length) return null;
	let pick = options.findIndex((o) => o.gap >= 2);
	if (pick < 0) pick = options.reduce((b, o, i) => (o.gap > options[b].gap ? i : b), 0);
	const entry = miss.kraft[0];
	const routine = routineFor(entry, list);
	const total = days.reduce((n, d) => n + d.kraft.length, 0);
	return {
		miss: { date: miss.date, label: DAY_LONG[miss.date.getDay()], entry, routine, name: routine?.name || 'Kraft' },
		options: options.map((o, i) => ({ ...o, pick: i === pick })),
		pick,
		week: dayKey(monday),
		missed: missed.map((d) => d.key),
		skipText: total > 1 ? `Diese Woche dann ${total - 1}× Kraft statt ${total}×.` : 'Diese Woche dann ohne Kraft.'
	};
}

/** (G) Ab so vielen Minuten nach der Planzeit gilt der heutige Termin als „spät“ (UX-Prüfung G-W23). */
export const LATE_AFTER_MIN = 120;

/**
 * Heute geplant, aber die Planzeit ist lange vorbei (G-W23): Start soll am Abend nicht aussehen wie am Morgen.
 * → null oder { eyebrow, note }. Den Satz „umplanen“ nur, wenn Start morgen wirklich die Zeile „ausgefallen“ zeigt
 * (`catchUp` für morgen nennt diesen Tag); sonst ohne Versprechen.
 */
export function lateToday({ entry, entries = [], plan = [], list = [], now = new Date(), since = null }) {
	const m = /^(\d{1,2}):(\d{2})$/.exec(entry?.time || '');
	if (!m) return null;
	const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +m[1], +m[2]);
	if (now - at < LATE_AFTER_MIN * 60000) return null;
	const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9);
	const next = weekStart(tomorrow).getTime() === weekStart(now).getTime() ? catchUp({ entries, plan, list, now: tomorrow, since }) : null;
	const movable = next?.miss && dayKey(next.miss.date) === dayKey(now);
	return {
		eyebrow: `Heute · geplant ${entry.time}`,
		note: movable ? 'Schaffst du es heute noch? Sonst kannst du die Einheit morgen auf einen anderen Tag legen.' : 'Schaffst du es heute noch? Sonst geht es beim nächsten Termin weiter.'
	};
}
