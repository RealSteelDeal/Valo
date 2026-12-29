// „Dein Jahr“ (Erfolge EF-4, Konzept docs/konzepte/erfolge.md H2): rein bis auf die Importe. Einmal im Jahr fünf
// Zahlen, die es ohnehin gibt – Einheiten, Wochen mit erfülltem Soll (`weekMet`), Bestwerte (dieselbe Zählung wie die
// Meilensteine), Ausdauer und die längste Serie. Nie Körper-, Puls-, Schulter- oder Kalorienwerte, keine Mitteilung, kein
// Vergleich mit anderen; nie in Mitteilungen, CSV, Health oder Push (Tests). Zeitfenster und Mindestanzahl sind (G).

import { serverDate } from './dates.js';
import { weekSummary, weekMet, isoWeek, weekStart, countsFor } from './stats.js';
import { recordTimeline } from './milestones.js';
import { pausedOf } from './progressField.js';
import { dayKey } from './phase.js';

/** Ab so vielen Einheiten im Jahr gibt es „Dein Jahr“ (G). */
export const YEAR_MIN_SESSIONS = 10;
/** Erstes Jahr mit Rückblick: „Dein Jahr 2026“ bleibt bis Ende Februar 2027 statt bis 31. 1. (Rückfall, G). */
export const YEAR_FIRST = 2026;
/** Die fünf Kennzahlen in ihrer Reihenfolge; `yearReview` gibt genau diese Schlüssel zurück. */
export const YEAR_KEYS = ['einheiten', 'soll', 'bestwerte', 'zone2', 'serie'];

const parse = (v) => serverDate(v);
const DAY = 86400000;

/**
 * Welches Jahr gerade zurückblickt (rein, G): vom 15. 12. bis 31. 1. das Jahr, das endet bzw. gerade geendet hat; für
 * das erste Jahr (`YEAR_FIRST`) bis zum letzten Tag im Februar. Sonst null.
 */
export function reviewYear(now = new Date()) {
	const y = now.getFullYear();
	const m = now.getMonth();
	if (m === 11 && now.getDate() >= 15) return y;
	if (m === 0) return y - 1;
	if (m === 1 && y - 1 === YEAR_FIRST) return y - 1;
	return null;
}

/** Letzter Tag des Fensters für `year` als 'YYYY-MM-DD' (31. 1. bzw. im ersten Jahr Ende Februar). */
export function reviewEnd(year) {
	return dayKey(year === YEAR_FIRST ? new Date(year + 1, 2, 0) : new Date(year + 1, 0, 31));
}

/** Erster Tag des Fensters für `year` ('YYYY-MM-DD'). */
const reviewStart = (year) => `${year}-12-15`;

/** Wurde „Dein Jahr `year`“ schon geöffnet? (`progress.year` = Tag des letzten Öffnens, im Fenster oder später.) */
export const yearSeen = (prog, year) => typeof prog?.year === 'string' && prog.year >= reviewStart(year);

/** Geöffnet (rein): Tag merken; null, wenn er schon als gesehen gilt (dann nichts zu speichern). */
export function markYearSeen(prog, year, today = new Date()) {
	if (yearSeen(prog, year)) return null;
	return { ...(prog || {}), year: dayKey(today) };
}

/**
 * Erster und letzter Tag des Jahres nach Kalenderwochen (rein; Lukas 29. 12. 2026): Montag der KW 1 bis Sonntag der
 * letzten KW. 2026 reicht damit vom 29. 12. 2025 bis zum 3. 1. 2027. Der 4. Jänner liegt immer in der KW 1.
 */
export function yearSpan(year) {
	const from = weekStart(new Date(year, 0, 4));
	const next = weekStart(new Date(year + 1, 0, 4));
	return { from, to: new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1) };
}

/** Fußzeile des Sheets: welche Tage zählen („29.12.2025 bis 3.1.2027“). */
export function yearSpanText(year) {
	const { from, to } = yearSpan(year);
	const day = (d) => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
	return `${day(from)} bis ${day(to)}`;
}

// Alles zählt zu dem Jahr, zu dem seine Kalenderwoche gehört
const inWeeksOf = (d, year) => !Number.isNaN(d.getTime()) && isoWeek(d).year === year;

// Einheiten zählen wie beim Termin und in „Deine Zahlen“ (`countsFor`): versehentlich gestartete leere nicht
const inYear = (entries, year, now) => (entries || []).filter((e) => {
	const d = parse(e.started);
	return inWeeksOf(d, year) && d <= now && !!countsFor(e);
});

/**
 * Zeile in der Auswertung (rein): `{ year, fresh, end }` im Zeitfenster mit mindestens `YEAR_MIN_SESSIONS` Einheiten im
 * Jahr und eingeschaltetem „Erfolge zeigen“ (`show`), sonst null. `fresh` = noch nie geöffnet („Neu“).
 */
export function yearOffer(entries, { now = new Date(), progress, show = true } = {}) {
	const year = reviewYear(now);
	if (!show || year == null) return null;
	if (inYear(entries, year, now).length < YEAR_MIN_SESSIONS) return null;
	return { year, fresh: !yearSeen(progress, year), end: reviewEnd(year) };
}

const zone2Of = (e) => (e.cardio || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0); // Ausdauer: alle Cardio-Teile

/**
 * Die fünf Kennzahlen des Jahres `year` (rein). entries: aus `buildEntries` (Server + Outbox); goal: Wochen-Soll wie
 * `weekSummary`; progress: Kontofeld (Pausen der Serie); tracking: Übungs-Key → Erfassungsart (für die Bestwerte);
 * now: Stichtag (spätere Einheiten zählen nicht). Einheiten, Bestwerte, Aktivitäten und Wochen gehören zum Jahr ihrer
 * ISO-Kalenderwoche (`yearSpan`).
 * → genau { einheiten, soll, bestwerte, zone2, serie }:
 * - einheiten { value, kraft }
 * - soll { value (Wochen mit erfülltem Soll), weeks (Wochen mit Soll ab der ersten Einheit des Jahres; die laufende Woche
 *   erst, wenn ihr Soll erfüllt ist) }
 * - bestwerte { value, exercises (Übungen mit Bestwert) } – gegen den ganzen früheren Verlauf gerechnet
 * - zone2 { minutes, perWeek (Ø pro Woche ab der ersten Einheit bzw. zählenden Aktivität des Jahres, ganze Minuten) }
 * - serie { value (längste Serie im Jahr wie `weekStreak`: pausierte Wochen und Wochen ohne Kraft-Soll unterbrechen
 *   nicht, die laufende Woche auch nicht), from, to (Montag der ersten bzw. letzten Woche, 'YYYY-MM-DD' oder null) }
 */
export function yearReview(entries, year, { goal, progress, tracking, now = new Date(), activities } = {}) {
	const all = (entries || []).filter((e) => { const d = parse(e.started); return !Number.isNaN(d.getTime()) && d <= now; });
	const list = inYear(all, year, now).sort((a, b) => parse(a.started) - parse(b.started));

	const bestwerte = { value: 0, exercises: 0 };
	const keys = new Set();
	for (const { entry, count, keys: k } of recordTimeline(all, tracking)) {
		if (!inWeeksOf(parse(entry.started), year)) continue;
		bestwerte.value += count;
		for (const x of k || []) keys.add(x);
	}
	bestwerte.exercises = keys.size;

	// zählende sonstige Aktivitäten gehen in die Ausdauer (ein Topf seit 7. 12. 2026)
	const acts = (activities || []).filter((a) => { const d = parse(a.started); return !Number.isNaN(d.getTime()) && d <= now; });
	const counting = acts.filter((a) => a.counts && inWeeksOf(parse(a.started), year));
	const actMinutes = counting.reduce((a, x) => a + (Number(x.duration) || 0), 0);
	const zone2Minutes = list.reduce((a, e) => a + zone2Of(e), 0) + actMinutes;
	const soll = { value: 0, weeks: 0 };
	const serie = { value: 0, from: null, to: null };
	let perWeek = 0;
	if (list.length) {
		// Wochen von der ersten Einheit des Jahres bis zum Ende des Jahres bzw. bis jetzt
		const { to } = yearSpan(year);
		const ref = now < to ? now : to;
		const first = weekStart(parse(list[0].started));
		const weeksSince = (monday) => Math.max(1, Math.round((weekStart(ref) - monday) / (7 * DAY)) + 1);
		const span = weeksSince(first);
		const weeks = weekSummary(all, { goal, now: ref, weeks: span, activities: acts });
		const paused = pausedOf(progress);
		// die laufende Woche zählt erst mit, wenn ihr Soll erfüllt ist (wie in der Serie: sie ist noch nicht verfehlt)
		const running = dayKey(weekStart(now));
		const open = (w, i) => i === weeks.length - 1 && dayKey(w.start) === running && !weekMet(w);
		const counted = weeks.filter((w, i) => ((Number(w.kraftSoll) || 0) > 0 || (Number(w.soll) || 0) > 0) && !open(w, i));
		soll.weeks = counted.length;
		soll.value = counted.filter(weekMet).length;
		// Aktivitäten vor der ersten Einheit zählen in der Summe mit, also auch ihre Wochen im Schnitt
		perWeek = Math.round(zone2Minutes / weeksSince(new Date(Math.min(first, ...counting.map((a) => weekStart(parse(a.started)))))));
		let run = 0;
		let start = null;
		weeks.forEach((w, i) => {
			if (!(w.kraftSoll > 0)) return;
			if (w.kraft >= w.kraftSoll) {
				if (!run) start = w.start;
				run++;
				if (run > serie.value) Object.assign(serie, { value: run, from: dayKey(start), to: dayKey(w.start) });
			} else if (!paused(w) && i !== weeks.length - 1) run = 0;
		});
	}

	return {
		einheiten: { value: list.length, kraft: list.filter((e) => e.kind === 'kraft').length },
		soll,
		bestwerte,
		zone2: { minutes: Math.round(zone2Minutes), perWeek },
		serie
	};
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const fmt = (n) => Number(n).toLocaleString('de-AT', { maximumFractionDigits: 0 });
const nb = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
// Monat einer Woche über ihren Donnerstag (er liegt immer im Jahr ihrer Kalenderwoche; KW 1 kann am 29. 12. beginnen)
const monthOf = (k) => {
	const [y, m, d] = String(k).split('-').map(Number);
	if (!y || !m || !d) return '';
	return MONTHS[new Date(y, m - 1, d + 3).getMonth()];
};

/**
 * Karten zum Durchtippen (rein): je Kennzahl Zahl, Wort und Bezug; Kennzahlen mit 0 entfallen (keine Kachel mit 0,
 * Einfach-Leitlinie 7, G). Ausdauer ab 2 Stunden in Stunden, sonst in Minuten. → [{ key, num, title, sub }]
 */
export function yearCards(r) {
	if (!r) return [];
	const cards = [];
	const e = r.einheiten;
	if (e.value) cards.push({ key: 'einheiten', num: fmt(e.value), title: e.value === 1 ? 'Einheit' : 'Einheiten', sub: e.kraft ? `davon ${e.kraft}×\u00a0Kraft` : '' });
	if (r.soll.value) cards.push({ key: 'soll', num: fmt(r.soll.value), title: r.soll.value === 1 ? 'Woche mit erfülltem Soll' : 'Wochen mit erfülltem Soll', sub: r.soll.weeks ? `von ${nb(r.soll.weeks, 'Woche', 'Wochen')} mit Soll` : '' });
	if (r.bestwerte.value) cards.push({ key: 'bestwerte', num: fmt(r.bestwerte.value), title: r.bestwerte.value === 1 ? 'Bestwert' : 'Bestwerte', sub: r.bestwerte.exercises ? `in ${nb(r.bestwerte.exercises, 'Übung', 'Übungen')}` : '' });
	const z = r.zone2;
	if (z.minutes) {
		const hours = Math.round(z.minutes / 60);
		const big = z.minutes >= 120;
		cards.push({ key: 'zone2', num: fmt(big ? hours : z.minutes), title: big ? 'Stunden Ausdauer' : 'min Ausdauer', sub: z.perWeek ? `im Schnitt ${fmt(z.perWeek)} min pro Woche` : '' });
	}
	const s = r.serie;
	if (s.value) {
		const a = monthOf(s.from);
		const b = monthOf(s.to);
		cards.push({ key: 'serie', num: fmt(s.value), title: s.value === 1 ? 'Woche längste Serie' : 'Wochen längste Serie', sub: a && b ? (a === b ? `im ${a}` : `${a} bis ${b}`) : '' });
	}
	return cards;
}

/** „31.1.“ für das Fensterende. */
export const endText = (k) => {
	const [, m, d] = String(k).split('-').map(Number);
	return `${d}.${m}.`;
};
