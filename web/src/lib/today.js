import { weekDoneLine } from './trainerLines.js';
import { routineLabel } from './routineName.js';
import { dayKey } from './phase.js';
import { weekdayMon, serverDate } from './dates.js';
import { holidayOn } from './holidays.js';
import { planOn, routineFor, isOptional } from './schedule.js';
import { countsAsSet } from './sets.js';
import { summaryParts } from './metrics.js';
import { weekStart, COUNT_MIN, countsFor } from './stats.js';
import { unit, times } from './format.js';

// Startseite: Wochenkalender und Heute-Karte lesen „erledigt“ aus derselben Quelle, den Einträgen aus
// `buildEntries` (Server + Outbox). Gezählt wird der Kalendertag in der Ortszeit; eine laufende Einheit ist
// noch nicht gespeichert und zählt nie.

/** Einheiten am Kalendertag von `date` (Ortszeit), nach Start sortiert. */
export function entriesOn(entries = [], date = new Date()) {
	const key = dayKey(date);
	return entries.filter((e) => dayKey(serverDate(e.started)) === key).sort((a, b) => serverDate(a.started) - serverDate(b.started));
}

/** Art eines Tages im Kalender: Kraft geht vor, sonst Ausdauer, ohne Einheit ''. */
export const dayKind = (list = []) => (list.some((e) => e.kind === 'kraft') ? 'kraft' : list.length ? 'ausdauer' : '');

// Termin-Zählung (L-S02) steht in stats.js, damit auch `weekSummary` sie nutzt; hier für bestehende Importe.
export { COUNT_MIN, countsFor };

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/**
 * Sonstige Aktivitäten (außerhalb des Studios, aus `buildActivities`) am Kalendertag von `date` (Ortszeit). Im Kalender
 * stehen sie als Art-Punkt (P4-2; Paket 3 nutzt denselben für Monat/Jahr); einen Ausdauer-Termin erledigen sie nur am
 * selben Tag (`weekSlots`, Entscheidung Lukas 18. 12. 2026).
 */
export function activitiesOn(activities = [], date = new Date()) {
	const key = dayKey(date);
	return activities.filter((a) => dayKey(serverDate(a.started)) === key);
}

/** Text für den Art-Punkt im Kalender (Bildschirmleser, `title`): „1 sonstige Aktivität“. */
export const outsideText = (n) => (n ? `${n} ${n === 1 ? 'sonstige Aktivität' : 'sonstige Aktivitäten'}` : '');

/**
 * Termin-Modell (L-S02, alles (G)): „Ein Termin ist erledigt, wenn an ihm oder für ihn eine Einheit der gleichen Art
 * gemacht wurde, die zählt.“ Für die Woche von `now` je Tag die Termine (`planOn`, nach Umplanen) und welche Einheit sie
 * erledigt. Jede zählende Einheit (`countsFor`) erledigt genau einen Termin: zuerst einen am selben Tag (geplante
 * Routine vor gleicher Art), sonst den frühesten verpassten Termin gleicher Art dieser Woche (nachgeholt), sonst den
 * nächsten kommenden (vorgezogen). Bonus-Termine erledigt nur eine Einheit am selben Tag. Tage vor `since` haben keine
 * Termine. Eine zählende sonstige Aktivität (`counts`, ab mittlerer Anstrengung, ab `COUNT_MIN` Minuten wie eine Einheit)
 * erledigt einen offenen Ausdauer-Termin (fester vor Bonus) nur am selben Tag, nach den Einheiten dieses Tags und vor dem Nachholen (Entscheidung Lukas
 * 18. 12. 2026, z. B. Lauf draußen statt Studio); dann ist `act` true und `done` die Aktivität. Dieselbe Regel rechnet
 * `AssignSlots` in Go (backend/push) für die Erinnerung.
 * → [{ i, date, key, before, entries (zählende Einheiten des Tags), slots: [{ entry, routine, kind, bonus, i, done, doneOn, act }] }]
 */
export function weekSlots({ entries = [], plan = [], list = [], now = new Date(), since = null, activities = [], paused = () => false }) {
	const monday = weekStart(now);
	const first = since instanceof Date && !Number.isNaN(+since) ? dayKey(since) : '';
	const days = DAYS.map((_, i) => {
		const date = new Date(monday);
		date.setDate(date.getDate() + i);
		const key = dayKey(date);
		const before = !!first && key < first;
		const isPaused = !!paused(key);
		const slots = (before ? [] : planOn(plan, date)).map((entry) => {
			const routine = routineFor(entry, list);
			return { entry, routine, kind: routine?.kind || entry.kind, bonus: isOptional(entry), i, done: null, doneOn: null, act: false, paused: isPaused };
		});
		return { i, date, key, before, paused: isPaused, slots, entries: entriesOn(entries, date).filter((e) => countsFor(e)), acts: activitiesOn(activities, date).filter((a) => a.counts && !(a.duration > 0 && a.duration < COUNT_MIN)) };
	});
	const all = days.flatMap((d) => d.slots);
	const open = (ok) => all.find((s) => !s.done && ok(s));
	// Regel für Regel über alle Einheiten der Woche: erst belegt jede Einheit den Termin ihres eigenen Tags, erst danach
	// holt eine Einheit einen verpassten Termin nach bzw. zieht einen späteren vor (sonst nähme die Einheit von gestern
	// den Termin von heute, und die von heute stünde ohne Termin da)
	const rules = [
		(s, d, e) => s.i === d.i && !!s.routine && e.template === s.routine.id,
		(s, d, e, kind) => s.i === d.i && s.kind === kind,
		(s, d, e, kind) => s.i < d.i && !s.bonus && s.kind === kind,
		(s, d, e, kind) => s.i > d.i && !s.bonus && s.kind === kind
	];
	const used = new Set();
	const assign = (rule) => {
		for (const d of days) {
			for (const e of d.entries) {
				if (used.has(e)) continue;
				const kind = countsFor(e);
				const slot = open((s) => rule(s, d, e, kind));
				if (!slot) continue;
				slot.done = e;
				slot.doneOn = d.i;
				used.add(e);
			}
		}
	};
	assign(rules[0]);
	assign(rules[1]);
	for (const d of days) {
		for (const a of d.acts) {
			// fester Termin vor Bonus, damit kein Pflicht-Termin offen bleibt
			const slot = open((s) => s.i === d.i && s.kind === 'ausdauer' && !s.bonus) || open((s) => s.i === d.i && s.kind === 'ausdauer');
			if (!slot) continue;
			slot.done = a;
			slot.doneOn = d.i;
			slot.act = true;
		}
	}
	assign(rules[2]);
	assign(rules[3]);
	return days;
}

/**
 * Wochenkalender Mo–So der Woche von `now`: erledigte Art (nur zählende Einheiten, L-S02), geplante Art und Titel je
 * Tag; `outside` = Anzahl der sonstigen Aktivitäten an dem Tag (ändert `kind` nie). `since` (Kontoerstellung,
 * `users.created`): Tage davor sind neutral (`before`, nichts geplant), damit ein neues Konto keine „verpassten“ Tage
 * sieht (Einfach 3.1). Nicht `goal_log[0].from` – `adoptStandardPlan` schreibt dort ein Datum aus dem Jahr 2000.
 * Termin-Modell: `early` = Kurzname des Tags, an dem der Termin dieses Tags schon erledigt wurde (heller Kreis mit
 * Haken), `moved` = Kurzname des ursprünglichen Tags eines verschobenen Termins, `slot` = erster Termin des Tags.
 */
export function weekDays({ entries = [], plan = [], list = [], now = new Date(), activities = [], since = null, paused = () => false }) {
	return weekSlots({ entries, plan, list, now, since, activities, paused }).map((d) => {
		const label = DAYS[d.i];
		const slot = d.slots[0] || null;
		const entry = slot?.entry || null;
		const routine = slot?.routine || null;
		const early = slot?.done && slot.doneOn !== d.i ? DAYS[slot.doneOn] : '';
		return {
			label,
			key: d.key,
			date: d.date.getDate(),
			today: d.key === dayKey(now),
			before: d.before,
			paused: d.paused,
			holiday: holidayOn(d.key),
			kind: dayKind(d.entries),
			outside: activitiesOn(activities, d.date).length,
			planned: entry ? slot.kind : '',
			bonus: !!entry && slot.bonus,
			plan: entry ? `${label}: ${routineLabel(routine?.name) || (entry.kind === 'kraft' ? 'Kraft' : 'Ausdauer')}, ${entry.time}` : '',
			early,
			moved: entry && Number.isInteger(entry.movedFrom) ? DAY_SHORT[entry.movedFrom] : '',
			slot
		};
	});
}

/**
 * Zustand eines Tags der Wochenleiste (`WeekStrip`, 18. 12. 2026), aus `weekDays`. Mit Termin entscheidet der Termin
 * (erledigt, schon an einem anderen Tag erledigt, geplant), auch wenn er durch eine sonstige Aktivität erledigt ist;
 * eine Einheit der anderen Art an einem Tag mit offenem Termin steht als kleine Marke daneben (`also`). Ohne Termin
 * zählt, was gemacht wurde. Ein offener Termin an einem pausierten Tag ist `paused` (Band).
 * { state: done|early|planned|paused|free, tone: kraft|ausdauer|'', also: kraft|ausdauer|'' }
 */
export function stripState(d) {
	const s = d.slot;
	if (!s) return { state: d.kind ? 'done' : d.paused ? 'paused' : 'free', tone: d.kind || '', also: '' };
	const state = s.done ? (d.early ? 'early' : 'done') : d.paused ? 'paused' : 'planned';
	const also = d.kind && (state !== 'done' || d.kind !== s.kind) ? d.kind : '';
	return { state, tone: s.kind, also };
}

/** Name der Wochenleiste (`WeekStrip`) auf Start, im Plan und im Abschluss: eine Leiste, ein Name. */
export const WEEK_STRIP_LABEL = 'Diese Woche';

/**
 * Name eines Tags der Wochenleiste (seit 18. 12. 2026 überall gleich; vorher eigene Fassungen auf Start und im Plan).
 * Beginnt mit dem sichtbaren „Mo 14“ (WCAG 2.5.3). Mit Termin: „Mo 14, Push 17:30 – Montag: Kraft, zählt zum Soll,
 * erledigt, 1 sonstige Aktivität“ (dazu „Bonus“, „verschoben von Di“, „schon am Di erledigt“, „Ausdauer erledigt“ für
 * eine Einheit der anderen Art); ohne Termin „Di 1 – Dienstag: Kraft erledigt“ bzw. „Mi 2 – Mittwoch: frei“.
 * `d` aus `weekDays`, `i` = Index Mo–So.
 */
export function dayLabel(d, i) {
	const wd = DAY_LONG[(i + 1) % 7];
	const word = (k) => (k === 'kraft' ? 'Kraft' : 'Ausdauer');
	const { state, also } = stripState(d);
	const outside = d.outside ? `, ${outsideText(d.outside)}` : '';
	const head = `${d.label ?? DAYS[i]} ${d.date ?? ''}`.trim(); // ältere Abschluss-Daten ohne label/date
	const extra = `${d.paused ? ', pausiert' : ''}${d.holiday ? `, ${d.holiday}` : ''}`;
	if (!d.slot) return `${head} – ${wd}: ${state === 'done' ? `${word(d.kind)} erledigt` : 'frei'}${extra}${outside}`;
	const time = d.slot.entry?.time ? ` ${d.slot.entry.time}` : '';
	const done = state === 'done' ? ', erledigt' : state === 'early' ? `, schon am ${d.early} erledigt` : '';
	const moved = d.moved ? `, verschoben von ${d.moved}` : d.slot.entry?.timeFrom ? `, sonst ${d.slot.entry.timeFrom}` : '';
	return `${head}, ${routineLabel(d.slot.routine?.name) || word(d.slot.kind)}${time} – ${wd}: ${word(d.slot.kind)}, ${d.bonus ? 'Bonus' : 'zählt zum Soll'}${moved}${done}${also ? `, ${word(also)} erledigt` : ''}${extra}${outside}`;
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
	if (week.soll) parts.push(`Ausdauer ${z}/${week.soll}\u00a0min`);
	else if (z) parts.push(`Ausdauer ${z}\u00a0min`);
	return parts;
}

/**
 * Leere Woche bis zur ersten Einheit (Einfach 3.1): „Diese Woche geplant: 2× Kraft · 1× Ausdauer“ aus den
 * Kalendertagen (ohne Tage vor der Kontoerstellung). Ohne geplanten Tag ''.
 */
export function plannedLine(days = []) {
	// wie das Soll: Bonus-Tage zählen nicht mit, sie stehen extra (UX-Prüfung S12)
	const all = days.filter((d) => d.planned && !d.bonus);
	const soll = all.filter((d) => !d.paused);
	const paused = all.length - soll.length; // pausierte Termine zählen nicht zum Soll (S-004)
	const kraft = soll.filter((d) => d.planned === 'kraft').length;
	const aus = soll.filter((d) => d.planned === 'ausdauer').length;
	const bonus = days.filter((d) => d.planned && d.bonus && !d.paused).length;
	const parts = [kraft ? `${kraft}× Kraft` : '', aus ? `${aus}× Ausdauer` : '', bonus ? `${bonus}× Bonus` : '', paused ? `${paused} ${paused === 1 ? 'Termin' : 'Termine'} pausiert` : ''].filter(Boolean);
	return parts.length ? `Diese Woche geplant: ${parts.join(' · ')}` : '';
}

/**
 * Heute geplant und erledigt, nach dem Termin-Modell (`weekSlots`, L-S02). Jeder Plan-Eintrag des Tags (Altdaten:
 * mehrere, Bonus zählt genauso) bekommt höchstens eine Einheit: am Tag selbst zuerst eine der geplanten Routine, dann
 * eine gleicher Art; ohne sie kann eine Einheit eines anderen Tags dieser Woche ihn schon erledigt haben (`early`,
 * z. B. am Donnerstag vorgezogen). → { slots, next (erster offener Eintrag oder null), done (heute erledigt),
 *   early (an einem anderen Tag erledigt; `doneOn` = Tag 0–6 ab Montag) }
 */
export function todayPlan({ entries = [], plan = [], list = [], now = new Date(), since = null, activities = [], paused = () => false }) {
	const ti = weekdayMon(now);
	const slots = weekSlots({ entries, plan, list, now, since, activities, paused })[ti].slots;
	return {
		slots,
		next: slots.find((s) => !s.done) || null,
		done: slots.filter((s) => s.done && s.doneOn === ti),
		early: slots.filter((s) => s.done && s.doneOn !== ti)
	};
}

/** Teile der Kurzzeile einer erledigten Einheit wie in den Listen: Dauer, „Sätze 21/21“, „Ausdauer 20 min“. */
export function doneParts(e) {
	const zone2 = (e.cardio || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0);
	const sets = (e.sets || []).filter(countsAsSet).length;
	return [e.duration ? `${e.duration}\u00a0min` : '< 1\u00a0min', ...summaryParts({ kind: e.kind, sets, setsPlanned: e.setsPlanned, zone2 })];
}

/** Ziel des Links zur Einheit: wartende in der Outbox, sonst die Server-Einheit. */
/** Link zur Einheit; `von` nennt die Herkunft für den Zurück-Knopf (L-V03). */
export const entryHref = (e, von = '') => `/einheiten/bearbeiten?${e.pending ? 'pending' : 'id'}=${encodeURIComponent(e.id)}${von ? `&von=${von}` : ''}`;

const DAY_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const DAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
/** Kurzname einer Routine: Teil nach dem letzten „ · “ („Ganzkörper · Beine“ → „Beine“), sonst der Name. */
export const shortName = (name = '') => {
	const i = name.lastIndexOf(' · ');
	return (i >= 0 ? name.slice(i + 3) : name).trim();
};

/**
 * Ein Termin in einem Satz, überall im selben Format (L-T17/L-T18, Gegenprüfung GP-20): „Fr 16:00 · Ganzkörper ·
 * Kraft“ = „<Tag> <Uhrzeit> · <Routine> · <Art>“; Routinenname ohne Vorlagen-Endung (Muster M-13) und ohne den Wochentag
 * des Termins („Mittwoch · Ausdauer“ am Mi), ohne Routine nur die Art. `date` = Kalendertag des Termins.
 */
export function slotText(slot, date) {
	if (!slot) return '';
	const kind = KIND_WORD[slot.kind] || 'Kraft';
	const name = slot.routine ? routineLabel(slot.routine.name, { kind: false, day: DAY_LONG[date.getDay()] }) : '';
	return [`${DAY_SHORT[date.getDay()]} ${slot.entry.time}`, name && name !== kind ? name : '', kind].filter(Boolean).join(' · ');
}

/**
 * Satz unter dem Kopf auf Start (L-T18/L-T19/L-T75/L-T20, L-S02 Punkt 5; Gegenprüfung G-26): nie ein Rest mit Zahlen
 * (Soll und Rest stehen nur in den Ringen), sondern „Diese Woche ist alles erledigt.“, wenn Kraft- und Ausdauer-Soll
 * erfüllt sind (ohne jedes Soll: alle Termine erledigt), sonst der nächste offene Termin dieser Woche nach heute,
 * „Danach: Fr 16:00 · Ganzkörper · Kraft“ (`lead` 'Danach', Vorgabe) bzw. „Als Nächstes: …“. `skip` = so viele offene
 * Termine überspringen (die Karte „Als Nächstes“ nennt den ersten schon). Ohne weiteren Termin ''.
 */
export function headLine({ entries = [], plan = [], list = [], now = new Date(), since = null, week = null, lead = 'Danach', skip = 0, activities = [], paused = () => false }) {
	const days = weekSlots({ entries, plan, list, now, since, activities, paused });
	const all = days.flatMap((d) => d.slots).filter((x) => !x.bonus && !x.paused);
	if (!all.length) return '';
	const kSoll = week?.kraftSoll || 0;
	const zSoll = week?.soll || 0;
	const met = kSoll || zSoll ? (week.kraft || 0) >= kSoll && Math.round(week.zone2 || 0) >= zSoll : all.every((x) => x.done);
	if (met) return 'Diese Woche ist alles erledigt.';
	const ti = weekdayMon(now);
	const open = all.filter((x) => x.i > ti && !x.done)[skip];
	return open ? `${lead}: ${slotText(open, days[open.i].date)}` : '';
}

/**
 * Nächster Plan-Eintrag nach dem heutigen Tag (auch Bonus, auch in der nächsten Woche), für die Karte „Als Nächstes“
 * am Ruhetag und nach einer Pause (`days` = wie weit voraus) → { entry, routine, key (Tag), label „Di 16:00“ bzw. „Morgen 16:00“ } oder null (kein Plan, keine Routine).
 */
export function nextPlanned({ plan = [], list = [], now = new Date(), paused = () => false, days = 7 }) {
	for (let i = 1; i <= days; i++) {
		const d = new Date(now);
		d.setDate(d.getDate() + i);
		if (paused(dayKey(d))) continue;
		const entry = planOn(plan, d)[0];
		const routine = entry && routineFor(entry, list);
		if (routine) return { entry, routine, key: dayKey(d), label: `${i === 1 ? 'Morgen' : DAY_SHORT[d.getDay()]} ${entry.time}` };
	}
	return null;
}

/**
 * Zeile „Als Nächstes“ nach dem Speichern (L-T17/L-T83, M-13): Tag einmal als Kurzform bzw. „morgen“, Uhrzeit
 * zweistellig wie überall (seit 20. 12. 2026), dann der Anzeigename – „Mi 08:00 · Ausdauer“, „morgen 08:00 · Ganzkörper · Kraft“, ohne Uhrzeit „Mi · …“.
 * Ein Routinenname, der mit dem Wochentag beginnt („Mittwoch · Ausdauertag“), nennt den Tag nicht ein zweites Mal.
 */
export function nextLine(nx) {
	if (!nx?.routine) return '';
	const head = String(nx.label || '').split(' ')[0];
	const day = head === 'Morgen' ? 'morgen' : DAY_SHORT.includes(head) ? head : '';
	const time = String(nx.entry?.time || '');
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
 * Zeilen unter den Ringen (G), je mit Icon: „Woche geschafft“ nur, wenn Kraft- und Ausdauer-Soll erreicht sind
 * (Entscheidung des Nutzers 14. 12. 2026, wie Feier und Wochenrückblick); die Serie hängt weiter am Kraft-Soll. Seit
 * 18. 12. 2026 (Wahl des Nutzers „Zwei Zeilen, Flamme aus Ring“) stehen Stand und Serie auf zwei Zeilen statt eines
 * Satzes mit Gedankenstrich, die Flamme der Serie steht hier statt in der Ringmitte:
 * `done` Satz aus `weekDoneLine` (Wording WK4, fest pro Woche, ohne Schlusspunkt; bei `calm` „Woche geschafft“) +
 * `flame` „6 Wochen in Folge“ (entfällt, wenn der Satz die Serie schon nennt) · `kraft` „Kraft-Soll geschafft, noch 20 min Ausdauer“ +
 * `flame` „6 Wochen in Folge“ · `flame` „Noch 2× Kraft – dann 6 Wochen in Folge“ · `pause` „Serie: 3 Wochen · pausiert
 * bis 13.12.“ (`pausedTo` schon formatiert); sonst keine Zeile (seit 18. 12. 2026: „Noch offen: …“ wiederholte nur
 * Ringe und Wochenzeile; „zügig zählt doppelt“ steht hinter dem Info-Knopf an „Ausdauer …“), ebenso ohne Kraft-Soll
 * und mit „Erfolge zeigen“ aus. `streak` zählt die laufende Woche nur, wenn ihr Kraft-Soll schon erfüllt ist.
 */
export function weekStatus({ week, streak = 0, pausedTo = null, pauseCard = false, show = true, calm = false }) {
	if (!week) return [];
	// die Pausen-Karte darüber nennt das Ende schon (30. 12. 2026)
	if (show && pausedTo && pauseCard) return streak ? [{ icon: 'pause', text: `Deine Serie bleibt: ${weeks(streak)}` }] : [];
	if (show && pausedTo) return [{ icon: 'pause', text: `Serie: ${streak ? `${weeks(streak)} · ` : ''}pausiert bis ${pausedTo}` }];
	const kSoll = week.kraftSoll || 0;
	if (!show || !kSoll) return [];
	const open = Math.max(0, kSoll - (week.kraft || 0));
	// gerundet wie Ring, Wochenzeile und Wochenrückblick (Go `math.Round`), sonst sagt ein Satz „noch 1 min“ neben „40/40“
	const zOpen = Math.max(0, Math.round(week.soll || 0) - Math.round(week.zone2 || 0));
	const serie = { icon: 'flame', text: `${weeks(Math.max(1, streak))} in Folge` };
	if (!open && !zOpen) {
		const line = weekDoneLine({ key: week.key, streak, kraft: week.kraft, minutes: week.zone2, kraftSoll: kSoll, soll: week.soll || 0, calm });
		const done = { icon: 'done', text: line.replace(/\.$/, '') };
		return line.includes(weeks(streak)) && streak > 1 ? [done] : [done, serie];
	}
	if (!open) return [{ icon: 'kraft', text: `Kraft-Soll geschafft, noch ${zOpen}\u00a0min Ausdauer` }, serie];
	return streak ? [{ icon: 'flame', text: `Noch ${open}× Kraft – dann ${weeks(streak + 1)} in Folge` }] : [];
}

/**
 * Kopfsatz der Woche im Verlauf (Verschlanken V17 b, N20, G): rein aus Soll und Ist, ohne Ampel, im Wortlaut der
 * Statuszeile auf Start (`weekStatus`): „Kraft-Soll geschafft, Ausdauer auch.“ · „Kraft-Soll geschafft, noch 20 min
 * Ausdauer.“ · „Ausdauer-Soll geschafft, noch 1× Kraft.“ · „Noch offen: 1× Kraft und 20 min Ausdauer.“ · ohne Soll
 * neutral. Minuten gerundet wie Ring, Kacheln und `weekStatus`. „zügig zählt doppelt“ steht seit 18. 12. 2026 nicht im
 * Satz, sondern hinter dem Info-Knopf an der Ausdauer (Verlauf: „Warum: zügig doppelt“). Liegt hier statt in stats.js,
 * weil dort keine Erfolgswörter stehen dürfen (achieve.test.js).
 */
export function weekSentence(week) {
	if (!week) return '';
	const kSoll = week.kraftSoll || 0;
	const zSoll = week.soll || 0;
	const kOpen = Math.max(0, kSoll - (week.kraft || 0));
	const zOpen = Math.max(0, Math.round(zSoll) - Math.round(week.zone2 || 0));
	const kraft = (n) => times(n, 'Kraft');
	const min = (n) => `${unit(n, 'min')} Ausdauer`;
	if (!kSoll && !zSoll) return 'Für diese Woche ist kein Soll geplant.';
	if (!zSoll) return kOpen ? `Noch offen: ${kraft(kOpen)}.` : 'Kraft-Soll geschafft.';
	if (!kSoll) return zOpen ? `Noch offen: ${min(zOpen)}.` : 'Ausdauer-Soll geschafft.';
	if (!kOpen && !zOpen) return 'Kraft-Soll geschafft, Ausdauer auch.';
	if (!kOpen) return `Kraft-Soll geschafft, noch ${min(zOpen)}.`;
	if (!zOpen) return `Ausdauer-Soll geschafft, noch ${kraft(kOpen)}.`;
	return `Noch offen: ${kraft(kOpen)} und ${min(zOpen)}.`;
}

const NUM = ['kein', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs'];
const restDays = (n) => (n === 1 ? 'bleibt ein Tag' : `bleiben ${NUM[n] || n} Tage`);
const KIND_WORD = { kraft: 'Kraft', ausdauer: 'Ausdauer' };

/**
 * Tage dieser Woche als Ziel für einen Termin (Tag-Sheet L-S01, Woche umplanen; alles (G)): je Tag Mo–So `ok` bzw. der
 * Grund im Namen (`why`: „vorbei“, „schon Kraft“, „hier geplant“), dazu bei Kraft der Abstand zum nächsten bzw. vorigen
 * Krafttag als Satz (`text`) und genau ein Vorschlag (`pick`: erster Tag mit einem Tag Pause zu jedem anderen Krafttag,
 * sonst der mit dem größten Abstand). Frei = ab heute, ohne Termin und ohne zählende Einheit. `days` aus `weekSlots`.
 */
export function moveChoices(days, slot, now = new Date()) {
	const ti = weekdayMon(now);
	const kraftAt = days.filter((d) => d.entries.some((e) => e.kind === 'kraft') || (d.i >= ti && d.slots.some((x) => x !== slot && x.kind === 'kraft' && !x.bonus && !x.done))).map((d) => d.i);
	const out = days.map((d) => {
		const dn = DAY_LONG[d.date.getDay()];
		const base = { i: d.i, key: d.key, date: d.date, day: d.date.getDay(), short: DAYS[d.i], long: dn, label: d.i === ti ? `Heute, ${dn}` : d.i === ti + 1 ? `Morgen, ${dn}` : dn, when: d.i === ti ? 'heute' : d.i === ti + 1 ? 'morgen' : `am ${dn}` };
		if (slot && d.slots.includes(slot)) return { ...base, ok: false, why: 'hier geplant' };
		if (d.i < ti || d.before) return { ...base, ok: false, why: 'vorbei' };
		if (d.paused) return { ...base, ok: false, why: 'pausiert' };
		const other = d.slots.find((x) => x !== slot) || null;
		if (other) return { ...base, ok: false, why: `${d.i === ti ? 'heute' : 'schon'} ${KIND_WORD[other.kind] || 'geplant'}` };
		if (d.entries.length) return { ...base, ok: false, why: `schon ${KIND_WORD[dayKind(d.entries)]}` };
		if (slot?.kind !== 'kraft') return { ...base, ok: true, why: '', text: '', gap: 7 };
		const prev = Math.max(-Infinity, ...kraftAt.filter((k) => k < d.i));
		const next = Math.min(Infinity, ...kraftAt.filter((k) => k > d.i));
		const gp = d.i - prev;
		const gn = next - d.i;
		const nn = Number.isFinite(next) ? DAY_LONG[(next + 1) % 7] : '';
		const pn = Number.isFinite(prev) ? DAY_LONG[(prev + 1) % 7] : '';
		let text = 'Keine Kraft-Einheit in der Nähe.';
		if (gp === 1 && gn === 1) text = 'Zwischen zwei Kraft-Einheiten, ohne Pause.';
		else if (gn === 1) text = `Am ${nn} ist gleich wieder Kraft.`;
		else if (gp === 1) text = `Direkt nach Kraft am ${pn}.`;
		else if (nn) text = `Bis ${nn} ${restDays(gn - 1)} Erholung.`;
		else if (pn) text = `Nach Kraft am ${pn} ${restDays(gp - 1)} Erholung.`;
		return { ...base, ok: true, why: '', text, gap: Math.min(gp, gn) };
	});
	const free = out.filter((o) => o.ok);
	let pick = free.find((o) => o.gap >= 2) || free.reduce((b, o) => (!b || o.gap > b.gap ? o : b), null);
	return out.map((o) => ({ ...o, pick: o === pick }));
}

/** „Diese Woche dann 1× Kraft statt 2×.“ – Folge des Auslassens eines Termins (G). */
export function skipText(days, slot) {
	const kind = slot?.kind;
	const total = days.reduce((n, d) => n + d.slots.filter((x) => !x.bonus && x.kind === kind).length, 0);
	const word = KIND_WORD[kind] || 'Kraft';
	if (slot?.bonus) return 'Der Bonus-Tag zählt nicht zum Soll.';
	return total > 1 ? `Diese Woche dann ${total - 1}× ${word} statt ${total}×.` : `Diese Woche dann ohne ${word}.`;
}

/**
 * Woche umplanen (Variante B, 8. 12. 2026, erweitert mit dem Termin-Modell L-S02; alles (G)): ein ausgefallener
 * Termin dieser Woche, der zum Soll zählt (Tag vor heute, von keiner Einheit erledigt), und freie Tage ab heute, an
 * denen er noch Platz hätte (`moveChoices`). Ohne `endurance` nur Krafttage (Mitteilung am Morgen, gleich wie Go
 * `FindCatchUp`); Start fragt mit `endurance: true` auch nach Ausdauer, die zum Soll zählt (L-S01). Sonntags, ohne
 * freien Tag und vor der Kontoerstellung nichts.
 * → { miss: { date, label „Montag“, entry, routine, name, slot }, options: [{ date, key, day, label, when, text, pick }],
 *     pick (Index), week (Montag), missed (Tage YYYY-MM-DD aller ausgefallenen Termine), skipText } | null
 */
export function catchUp({ entries = [], plan = [], list = [], now = new Date(), since = null, endurance = false, activities = [], paused = () => false }) {
	if (now.getDay() === 0) return null;
	const ti = weekdayMon(now);
	const days = weekSlots({ entries, plan, list, now, since, activities, paused });
	const missed = days.flatMap((d) => d.slots).filter((x) => x.i < ti && !x.bonus && !x.done && !x.paused && (x.kind === 'kraft' || (endurance && x.kind === 'ausdauer')));
	const slot = missed[0];
	if (!slot) return null;
	const options = moveChoices(days, slot, now).filter((o) => o.ok);
	if (!options.length) return null;
	const pick = Math.max(0, options.findIndex((o) => o.pick));
	const date = days[slot.i].date;
	return {
		miss: { date, label: DAY_LONG[date.getDay()], entry: slot.entry, routine: slot.routine, name: slot.routine?.name || KIND_WORD[slot.kind], slot },
		options: options.map(({ date: d, key, day, label, when, text }, i) => ({ date: d, key, day, label, when, text, pick: i === pick })),
		pick,
		week: dayKey(days[0].date),
		missed: [...new Set(missed.map((x) => days[x.i].key))],
		skipText: skipText(days, slot)
	};
}

/** (G) Ab so vielen Minuten nach der Planzeit gilt der heutige Termin als „spät“ (UX-Prüfung G-W23). */
export const LATE_AFTER_MIN = 120;

/**
 * Heute geplant, aber die Planzeit ist lange vorbei (G-W23): Start soll am Abend nicht aussehen wie am Morgen.
 * → null oder { eyebrow, note }; unter dem Satz „Heute nicht mehr?“ öffnet „Termin verschieben“ das Tag-Sheet für heute (L-S01).
 */
export function lateToday({ entry, now = new Date() }) {
	const m = /^(\d{1,2}):(\d{2})$/.exec(entry?.time || '');
	if (!m) return null;
	const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +m[1], +m[2]);
	if (now - at < LATE_AFTER_MIN * 60000) return null;
	return { eyebrow: `Heute · geplant ${entry.time}`, note: 'Heute nicht mehr?' };
}
