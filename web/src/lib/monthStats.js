// Kennzahlen „Deine Zahlen“ (Statistik, Wahl des Nutzers 18. 12. 2026, Variante B): Einheiten je Monat, Schnitt pro Woche,
// Vergleich mit dem Vormonat bis zum gleichen Tag. Rein. Gezählt werden gespeicherte Einheiten (Kraft und Ausdauer im
// Studio, auch wartende); sonstige Aktivitäten nicht (Entscheidung des Nutzers 18. 12. 2026). Eine Einheit zählt wie
// beim Termin (`countsFor`, L-S02): versehentlich gestartete leere Einheiten zählen in den Monats- und Jahreszahlen
// nicht. „Woche geschafft“ kommt aus `weekSummary` und zählt sie (wie Ringe, Serie und Meilensteine) noch mit. Alle
// Grenzen (G).
import { isWork } from './sets.js';
import { weekStart, weekMet } from './stats.js';
import { countsFor } from './today.js';

export const MONTH_NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const MONTH_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const DAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const NB = '\u00a0';

/** Schnitt pro Woche erst ab so vielen abgeschlossenen Wochen, höchstens über so viele (G). */
export const AVG_MIN_WEEKS = 4;
export const AVG_WEEKS = 12;
/** Monate im Diagramm (G). */
export const CHART_MONTHS = 6;
/** Hinweis „Dein Vormonat“ auf Start an den ersten Tagen des Monats (G). */
export const REVIEW_DAYS = 7;

const at = (e) => new Date(String(e?.started ?? '').replace(' ', 'T'));
const valid = (entries) => (entries || []).filter((e) => !Number.isNaN(at(e).getTime()) && countsFor(e));
const inMonth = (d, y, m) => d.getFullYear() === y && d.getMonth() === m;
const shiftMonth = (y, m, by) => { const d = new Date(y, m + by, 1); return [d.getFullYear(), d.getMonth()]; };
const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();
const plural = (n, one, many) => (n === 1 ? one : many);
export const einheiten = (n) => `${n}${NB}${plural(n, 'Einheit', 'Einheiten')}`;

/** Einheiten des Monats von `now` (bis jetzt) und je Monat davor, höchstens `n`, nicht vor dem Monat der ersten Einheit. */
export function monthCounts(entries, now = new Date(), n = CHART_MONTHS) {
	const list = valid(entries).filter((e) => at(e) <= now);
	if (!list.length) return [];
	const first = new Date(Math.min(...list.map((e) => +at(e))));
	const out = [];
	for (let i = n - 1; i >= 0; i--) {
		const [y, m] = shiftMonth(now.getFullYear(), now.getMonth(), -i);
		if (y < first.getFullYear() || (y === first.getFullYear() && m < first.getMonth())) continue;
		out.push({ y, m, n: list.filter((e) => inMonth(at(e), y, m)).length, cur: i === 0 });
	}
	return out;
}

/**
 * Vormonat bis zum gleichen Tag (einschließlich): am 31.12. „bis 30.11.“ (letzter Tag des Vormonats). `day` als „18.11.“.
 * `known` false, wenn die erste Einheit nach dem Vergleichstag lag: dann kein Vergleich.
 */
export function sameDayBefore(entries, now = new Date()) {
	const [y, m] = shiftMonth(now.getFullYear(), now.getMonth(), -1);
	const d = Math.min(now.getDate(), lastDay(y, m));
	const end = new Date(y, m, d + 1);
	const list = valid(entries);
	const first = list.length ? Math.min(...list.map((e) => +at(e))) : Infinity;
	// erst vergleichen, wenn die erste Einheit spätestens am Vergleichstag lag (sonst „keine“ gegen eine Zeit vor dem Start)
	return { day: `${d}.${m + 1}.`, n: list.filter((e) => { const t = at(e); return inMonth(t, y, m) && t < end; }).length, known: first < end.getTime() };
}

/** „Bis 18.11. waren es 6.“ – der Vergleich in einer Zeile (Wortlaut des Nutzers 18. 12. 2026). */
export function compareText(cmp) {
	if (!cmp?.known) return '';
	if (!cmp.n) return `Bis ${cmp.day} keine.`;
	return cmp.n === 1 ? `Bis ${cmp.day} war es eine.` : `Bis ${cmp.day} waren es ${cmp.n}.`;
}

/** Ø Einheiten pro Woche über die abgeschlossenen Wochen ab der ersten Einheit (höchstens 12); unter 4 Wochen null. */
export function weeklyAverage(entries, now = new Date()) {
	const list = valid(entries);
	if (!list.length) return null;
	const cur = weekStart(now);
	const first = weekStart(new Date(Math.min(...list.map((e) => +at(e)))));
	const weeks = Math.min(AVG_WEEKS, Math.round((cur - first) / (7 * 864e5)));
	if (weeks < AVG_MIN_WEEKS) return null;
	const from = new Date(cur);
	from.setDate(from.getDate() - weeks * 7);
	const n = list.filter((e) => { const t = at(e); return t >= from && t < cur; }).length;
	return { avg: n / weeks, weeks };
}

/**
 * Häufigste Wochentage der Einheiten (Mo = 0): die Tage mit der größten Zahl; liegen die zwei größten Zahlen gleichauf
 * oder dicht (zweite ≥ 75 % der ersten, G), beide Ränge. Mehr als drei Tage sagen nichts: dann keiner.
 */
export function topDays(entries) {
	const c = [0, 0, 0, 0, 0, 0, 0];
	for (const e of valid(entries)) c[(at(e).getDay() + 6) % 7]++;
	const max = Math.max(...c);
	if (!max) return [];
	const ranks = [...new Set(c.filter((n) => n > 0))].sort((a, b) => b - a);
	const cut = ranks[1] && ranks[1] >= max * 0.75 ? ranks[1] : max;
	const out = c.map((n, i) => [n, i]).filter(([n]) => n >= cut).map(([, i]) => i);
	return out.length <= 3 ? out : [];
}
export const daysText = (idx) => (idx.length > 1 ? `${idx.slice(0, -1).map((i) => DAY_NAMES[i]).join(', ')} und ${DAY_NAMES[idx.at(-1)]}` : DAY_NAMES[idx[0]] || '');

/**
 * Trainersatz (Wording-Konzept T1, G): nur wenn der Monat vor dem Vormonat bis zum gleichen Tag liegt; sonst keiner
 * (der Vergleich steht schon als Zahl da). Ohne „Erfolge zeigen“ bzw. gedämpft ruft der Aufrufer ihn nicht.
 */
export function aheadText(cur, cmp, now = new Date()) {
	if (!cmp?.known || !cur) return '';
	const [, pm] = shiftMonth(now.getFullYear(), now.getMonth(), -1);
	const diff = cur - cmp.n;
	if (diff >= 2) return `Starker ${MONTH_NAMES[now.getMonth()]}. Du liegst vor dem ${MONTH_NAMES[pm]}.`;
	if (diff === 1) return `Knapp vor dem ${MONTH_NAMES[pm]}. Genau so weiter.`;
	return '';
}

/**
 * Alles für die Karte „Deine Zahlen“: `entries` aus `knownEntries`, `weeks` aus `weekSummary` (mit Soll; die laufende
 * Woche als letzte), `paused(w)` wie `pausedOf`. „Soll erreicht“ zählt abgeschlossene Wochen mit Soll ab der ersten Einheit (höchstens 12, `weekMet`).
 */
export function monthStats(entries, { now = new Date(), weeks = [], paused = () => false } = {}) {
	const list = valid(entries).filter((e) => at(e) <= now);
	const since = list.length ? new Date(Math.min(...list.map((e) => +at(e)))) : null;
	// ab der Woche der ersten Einheit (nicht der ersten sonstigen Aktivität)
	const firstWeek = since ? weekStart(since) : null;
	const y = now.getFullYear();
	const m = now.getMonth();
	const month = list.filter((e) => inMonth(at(e), y, m));
	const minutes = month.reduce((a, e) => a + (Number(e.duration) || 0), 0);
	// pausierte Wochen zählen weder als geschafft noch als verfehlt (wie die Serie)
	const done = weeks.slice(0, -1).filter((w) => (!firstWeek || w.start >= firstWeek) && !paused(w) && ((w.kraftSoll || 0) > 0 || (w.soll || 0) > 0)).slice(-AVG_WEEKS);
	const cmp = sameDayBefore(list, now);
	const months = monthCounts(list, now);
	// Ø-Linie nur über ganze Monate: der Monat der ersten Einheit zählt nur, wenn sie am 1. lag
	const full = months.filter((x) => !x.cur && !(since && x.y === since.getFullYear() && x.m === since.getMonth() && since.getDate() > 1));
	const weekly = weeklyAverage(list, now);
	const dayFrom = new Date(weekStart(now));
	dayFrom.setDate(dayFrom.getDate() - (weekly?.weeks || 0) * 7);
	return {
		name: MONTH_NAMES[m],
		cur: month.length,
		compare: cmp,
		months,
		monthAvg: full.length >= 2 ? full.reduce((a, x) => a + x.n, 0) / full.length : null,
		weekly,
		hours: minutes / 60,
		duration: month.length ? minutes / month.length : 0,
		soll: done.length >= AVG_MIN_WEEKS ? { met: done.filter(weekMet).length, of: done.length } : null,
		sets: month.reduce((a, e) => a + (e.sets || []).filter(isWork).length, 0),
		cardio: Math.round(month.reduce((a, e) => a + (e.cardio || []).reduce((b, c) => b + (Number(c.minutes) || 0), 0), 0)),
		// dieselben abgeschlossenen Wochen wie der Schnitt
		days: weekly ? topDays(list.filter((e) => { const t = at(e); return t >= dayFrom && t < weekStart(now); })) : [],
		total: list.length,
		since
	};
}

/**
 * Zeile „9. Einheit im Dezember“ (Abschluss) bzw. „8 Einheiten im Dezember“ (Start nach dem Soll), darunter der Vergleich;
 * `bars` = Einheiten je Monat (der laufende zuletzt). Ohne Einheit im Monat null.
 */
export function monthLine(entries, now = new Date()) {
	const months = monthCounts(entries, now);
	const last = months.at(-1);
	if (!last?.cur || !last.n) return null;
	return { n: last.n, name: MONTH_NAMES[now.getMonth()], compare: compareText(sameDayBefore(entries, now)), bars: months.map((x) => x.n) };
}

/**
 * Hinweis auf Start am Monatsanfang (G): an den ersten 7 Tagen, wenn der Vormonat Einheiten hatte und der Hinweis für
 * diesen Monat noch nicht angetippt wurde (`seenMonth` = „2026-12“). Liefert Schlüssel, Monat und Zahl oder null.
 */
export function monthReview(entries, { now = new Date(), seenMonth = '' } = {}) {
	if (now.getDate() > REVIEW_DAYS) return null;
	const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
	if (seenMonth === key) return null;
	const [y, m] = shiftMonth(now.getFullYear(), now.getMonth(), -1);
	const list = valid(entries);
	const n = list.filter((e) => inMonth(at(e), y, m)).length;
	if (!n) return null;
	const upto = list.filter((e) => at(e) < new Date(y, m + 1, 1));
	const before = monthCounts(upto, new Date(new Date(y, m + 1, 1).getTime() - 1));
	// „bisher“: gegen jeden früheren Monat seit der ersten Einheit, nicht nur die sechs im Bild
	const per = new Map();
	for (const e of upto) { const t = at(e); if (!inMonth(t, y, m)) { const k = t.getFullYear() * 12 + t.getMonth(); per.set(k, (per.get(k) || 0) + 1); } }
	return { key, name: MONTH_NAMES[m], n, months: before, best: per.size > 0 && [...per.values()].every((v) => v < n) };
}

/** Trainersatz zum Hinweis (T1, Vorschau 18. 12. 2026): stärkster Monat, jede Woche dabei, sonst „Jede davon zählt.“ */
export function reviewText(r, everyWeek = false) {
	if (!r) return '';
	if (r.best) return 'Dein stärkster Monat bisher.';
	return everyWeek ? 'Keine Woche ausgelassen.' : 'Jede davon zählt.';
}

/** Jede Woche (Mo–So, Donnerstag im Monat) des Vormonats von `now` mit mindestens einer Einheit (rein). */
export function everyWeekIn(entries, now = new Date()) {
	const [y, m] = shiftMonth(now.getFullYear(), now.getMonth(), -1);
	const list = valid(entries);
	let d = weekStart(new Date(y, m, 1));
	let any = false;
	while (true) {
		const thu = new Date(d); thu.setDate(thu.getDate() + 3);
		if (thu > new Date(y, m + 1, 0, 23, 59)) break;
		if (inMonth(thu, y, m)) {
			any = true;
			const end = new Date(d); end.setDate(end.getDate() + 7);
			if (!list.some((e) => { const t = at(e); return t >= d && t < end; })) return false;
		}
		d = new Date(d); d.setDate(d.getDate() + 7);
	}
	return any;
}
