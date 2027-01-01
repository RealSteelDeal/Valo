import { weekSlots, moveChoices } from './today.js';
import { AHEAD_MAX, withAhead, withOnce, changeFor, budgetFor, mondayKey, routineFor } from './schedule.js';
import { holidayOn } from './holidays.js';
import { BUDGET_CHOICES } from './budget.js';
import { weekdayDay } from './progressField.js';

// Wochen-Ritual „Deine neue Woche“ (Wochenplanung neu, Lukas 20. 12. 2026, Konzept Abschnitt 5, Variante B). Rein:
// Termine der geplanten Woche mit Feiertag, Pause und Erholung, die Wochenarten und das Verschieben nur für diese
// Woche über `ahead` (schedule.js). Alle Regeln (G), von der App festgelegt.

const DAY_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/** Wochenarten (wirken nur auf die eine Woche). */
export const WEEK_KINDS = [
	{ value: 'normal', label: 'Wie immer' },
	{ value: 'short', label: 'Wenig Zeit' },
	{ value: 'holidays', label: 'Feiertage' },
	{ value: 'pause', label: 'Pause' }
];

/** „KW 52 · 21.–27.12.“ */
export function weekTitle(monday, kw) {
	const sun = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
	const a = monday.getMonth() === sun.getMonth() ? `${monday.getDate()}.` : `${monday.getDate()}.${monday.getMonth() + 1}.`;
	return `KW ${kw} · ${a}–${sun.getDate()}.${sun.getMonth() + 1}.`;
}

/** Tage der Woche ab `monday` (Termin-Modell ohne Einheiten, die Woche liegt vor uns). */
export const ritualDays = ({ plan = [], list = [], monday, paused = () => false }) => weekSlots({ plan, list, now: monday, paused });

/** Änderung dieser Woche am Eintrag `entry` um `patch` ergänzen ({ day } | { time } | { skip } | { budget }, null-Werte = weg). */
export function patchWeek(plan, entry, monday, patch, now = new Date()) {
	const week = mondayKey(monday);
	entry = sourceOf(plan, entry);
	if (!entry) return plan;
	const cur = { ...(changeFor(entry, week) || {}), ...(budgetFor(entry, week) ? { budget: budgetFor(entry, week) } : {}) };
	const next = { ...cur, ...patch };
	if ('day' in patch) delete next.skip;
	// eine Uhrzeit gilt für den Tag, an dem sie gewählt wurde
	if (('day' in patch || 'skip' in patch) && !patch.time) delete next.time;
	if ('skip' in patch) delete next.day;
	for (const k of Object.keys(next)) if (next[k] == null || next[k] === false) delete next[k];
	// `once` gälte sonst weiter vor der neuen Änderung
	if (entry.once?.week === week) {
		const i = plan.indexOf(entry);
		plan = withOnce(plan, entry, week, null);
		entry = plan[i];
	}
	return withAhead(plan, entry, week, Object.keys(next).length ? next : null, now);
}

/**
 * Entwurf auf einen frischeren Plan setzen (rein): Der Server antwortete erst nach der ersten Änderung. Vom Entwurf
 * gelten nur die Änderungen für einzelne Wochen (`ahead` je Woche, `once`) und neue Uhrzeiten („Immer 17:30“) an
 * Terminen, die es dort noch gibt, sonst `fresh`. Der Entwurf hat immer dieselben Einträge in derselben Reihenfolge wie `saved`.
 */
export function rebaseDraft(saved, draft, fresh) {
	const id = (e) => `${e.day}|${e.time}|${e.kind}|${e.routine || ''}`;
	const same = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
	const weekOf = (e, w) => e?.ahead?.find((a) => a.week === w);
	const old = new Map(saved.map((e) => [id(e), e]));
	const mine = new Map(saved.map((e, i) => [id(e), draft[i]]));
	return fresh.map((e) => {
		const d = mine.get(id(e));
		if (!d) return e;
		const o = old.get(id(e));
		const { ahead: _a, once: _o, ...rest } = e;
		const weeks = [...new Set([...(e.ahead || []), ...(d.ahead || [])].map((a) => a.week))].sort();
		const ahead = weeks.map((w) => (same(weekOf(d, w), weekOf(o, w)) ? weekOf(e, w) : weekOf(d, w))).filter(Boolean).slice(0, AHEAD_MAX);
		const once = same(d.once, o?.once) ? e.once : d.once;
		return { ...rest, time: d.time, ...(ahead.length ? { ahead } : {}), ...(once ? { once } : {}) };
	});
}

/**
 * Zeilen der Woche: je Termin Tag und Uhrzeit, Name, Dauer (gekürzt mit Budget), Feiertag mit Vorschlag, pausiert,
 * verschoben, wenig Erholung (Kraft direkt nach Kraft). Dazu die ausgelassenen Einträge.
 * minutes(routine) = geschätzte Dauer.
 */
export function ritualRows({ plan = [], list = [], monday, paused = () => false, minutes = () => 0, now = monday }) {
	// Läuft die Woche schon, schlägt ein Feiertag keinen vergangenen Tag vor (LOG2-04)
	const from = now > monday ? now : monday;
	const days = ritualDays({ plan, list, monday, paused });
	const week = mondayKey(monday);
	const kraftDays = new Set(days.filter((d) => d.slots.some((s) => s.kind === 'kraft' && !s.bonus && !d.paused)).map((d) => d.i));
	const rows = [];
	for (const d of days) {
		for (const s of d.slots) {
			const holiday = holidayOn(d.key);
			const pick = holiday && !d.paused ? moveChoices(days, s, from).find((c) => c.pick && !holidayOn(c.key)) || null : null;
			const est = s.routine ? Math.round(minutes(s.routine)) : 0;
			const budget = budgetFor(s.entry, week);
			rows.push({
				id: `${d.key}|${s.entry.time}|${s.entry.routine || s.kind}`,
				key: d.key,
				date: d.date,
				slot: s,
				day: d,
				label: `${weekdayDay(d.key)} · ${s.entry.time}`,
				kind: s.kind,
				name: s.routine?.name || '',
				bonus: s.bonus,
				minutes: budget && budget < est ? budget : est,
				cut: !!(budget && budget < est),
				paused: d.paused,
				holiday,
				suggest: pick,
				timeFrom: s.entry.timeFrom || '',
				movedFrom: s.entry.movedFrom != null ? DAY_LONG[s.entry.movedFrom] : '',
				close: s.kind === 'kraft' && !s.bonus && !d.paused && kraftDays.has(d.i - 1) ? DAY_LONG[days[d.i - 1].date.getDay()] : ''
			});
		}
	}
	const skipped = plan.filter((e) => e && changeFor(e, week)?.skip).map((e) => ({ entry: e, routine: routineFor(e, list), label: `${DAY_LONG[e.day]} · ${e.time}`, kind: routineFor(e, list)?.kind || e.kind }));
	return { days, rows, skipped };
}

/** Uhrzeit des Eintrags für immer ändern („Immer 17:30“), nicht nur in dieser Woche. */
export function setTime(plan, entry, time) {
	const src = sourceOf(plan, entry);
	return plan.map((e) => (e === src ? { ...e, time } : e));
}

/** „Nur diese Woche, sonst Montag um 16:00“; '' ohne Änderung. */
export const onlyWeek = (r) => (r.movedFrom || r.timeFrom ? `Nur diese Woche, sonst ${[r.movedFrom, r.timeFrom].filter(Boolean).join(' um ')}` : '');

/** Zeitbudget für „Wenig Zeit“: die gewählte Dauer, wenn sie unter der Schätzung liegt, sonst keins. */
export const shortBudget = (est, choice) => (choice < est ? choice : null);

/** „Wenig Zeit“: Vorauswahl wie „Kürzer“ (größte Wahl unter der längsten Schätzung), sonst 30. */
export function shortChoice(rows) {
	const longest = Math.max(0, ...rows.map((r) => r.minutes));
	return BUDGET_CHOICES.filter((c) => c < longest).at(-1) ?? BUDGET_CHOICES[0];
}

/**
 * Wochenart auf den Entwurf anwenden (rein). `normal`: Zeitbudgets dieser Woche weg; `short`: Budget je Termin
 * (`choice` Minuten); `holidays`: Termine an Feiertagen auf den Vorschlag. Verschiebungen von Hand bleiben.
 */
export function applyKind(plan, kind, { list = [], monday, paused = () => false, minutes = () => 0, choice = 45, now = new Date() }) {
	let next = plan;
	const { rows } = ritualRows({ plan, list, monday, paused, minutes, now });
	const week = mondayKey(monday);
	for (const r of rows) {
		const src = sourceOf(next, r.slot.entry);
		if (!src) continue;
		const est = r.slot.routine ? Math.round(minutes(r.slot.routine)) : 0;
		const want = kind === 'short' ? shortBudget(est, choice) : null;
		if ((budgetFor(src, week) || null) !== want) next = patchWeek(next, src, monday, { budget: want }, now);
	}
	if (kind === 'holidays') {
		for (const r of ritualRows({ plan: next, list, monday, paused, minutes, now }).rows) {
			if (!r.holiday || !r.suggest || r.paused) continue;
			const src = sourceOf(next, r.slot.entry);
			if (src) next = patchWeek(next, src, monday, { day: r.suggest.day }, now);
		}
	}
	return next;
}

// gespeicherter Eintrag zu einem Termin (auch einer verschobenen Kopie) im Plan `plan`
function sourceOf(plan, entry) {
	const src = Object.getOwnPropertyDescriptor(entry, 'src')?.value || entry;
	return plan.find((e) => e === src) || plan.find((e) => e && e.day === src.day && e.time === src.time && e.routine === src.routine && e.kind === src.kind) || null;
}

/** Wochenart des Entwurfs für die Anzeige: mit Budgets „Wenig Zeit“, sonst „Wie immer“. */
export const kindOf = (rows) => (rows.some((r) => r.cut) ? 'short' : 'normal');

/** Feiertage der Woche mit Termin, für die Leiste und den Hinweis: „Fr., 25.12. ist ein Feiertag.“ */
export function holidayNote(rows) {
	const hit = rows.filter((r) => r.holiday && !r.paused);
	if (!hit.length) return '';
	const days = [...new Set(hit.map((r) => weekdayDay(r.key)))];
	return days.length === 1 ? `${days[0]} ist ein Feiertag.` : `${days.slice(0, -1).join(', ')} und ${days.at(-1)} sind Feiertage.`;
}

/** Trainersatz zum Rückblick in einem Satz (T1): nach der letzten Woche; ruhig, wenn Erfolge aus sind. */
export function ritualLine(last, { show = true } = {}) {
	if (!show || !last) return 'Kurz prüfen, dann steht deine Woche.';
	if (last.paused) return 'Pause vorbei. Schön, dass du wieder einsteigst.';
	if (last.kraftSoll && last.kraft >= last.kraftSoll) return `Letzte Woche ${last.kraft}× Kraft, alles geschafft. Genau so weiter.`;
	if (last.kraft > 0) return `Letzte Woche ${last.kraft}× Kraft. Du bestimmst, was diesmal reinpasst.`;
	return 'Eine Woche, ein Plan. Kurz prüfen, dann läuft es.';
}

