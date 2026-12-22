import { countsForWho } from './activity.js';

/** Wahl „Liste | Kalender“ im Segment Einheiten (L-W01), je Gerät. */
export const CAL_KEY = 'tl-list-view';
export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function readListView() {
	try { return localStorage.getItem(CAL_KEY) === 'kalender' ? 'kalender' : 'liste'; } catch { return 'liste'; }
}
export function writeListView(v) {
	try { if (v === 'kalender') localStorage.setItem(CAL_KEY, v); else localStorage.removeItem(CAL_KEY); } catch { /* Speicher voll oder gesperrt: Wahl gilt nur jetzt */ }
}

/** Filter nach Routine über Liste und Kalender (L-W01, GP-30), je Gerät; '' = alle Routinen. */
export const ROUTINE_KEY = 'tl-list-routine';
/** Schlüssel für Einheiten ohne Routine (nachgetragen ohne Routine, alte Einheiten ohne Vorlage). */
export const NO_ROUTINE = '-';

export function readListRoutine() {
	try { return localStorage.getItem(ROUTINE_KEY) || ''; } catch { return ''; }
}
export function writeListRoutine(v) {
	try { if (v) localStorage.setItem(ROUTINE_KEY, v); else localStorage.removeItem(ROUTINE_KEY); } catch { /* Wahl gilt nur jetzt */ }
}

/**
 * Wahlmöglichkeiten des Filters aus den Zeilen (nur Einheiten, keine Aktivitäten): je Routine Name und letzte Einheit,
 * nach Name; „Ohne Routine“ am Ende. `names`: Routinen-ID → aktueller Name (sonst der Name der letzten Einheit).
 */
export function routineChoices(rows, names = {}) {
	const by = new Map();
	for (const r of rows) {
		if (r.act) continue;
		const key = r.routine || NO_ROUTINE;
		const cur = by.get(key);
		if (!cur || r.started > cur.last) by.set(key, { key, label: key === NO_ROUTINE ? 'Ohne Routine' : names[key] || r.name, last: r.started });
	}
	return [...by.values()].sort((a, b) => (a.key === NO_ROUTINE) - (b.key === NO_ROUTINE) || a.label.localeCompare(b.label, 'de'));
}

/** Zeilen einer Routine; ohne Wahl alle (auch Aktivitäten). */
export const filterRows = (rows, key) => (key ? rows.filter((r) => !r.act && (r.routine || NO_ROUTINE) === key) : rows);

/** „Zuletzt: Do., 3.12.“ (Datum der letzten Einheit, de-AT ohne führende Null). */
export function lastLine(d) {
	if (!d) return '';
	return `Zuletzt: ${d.toLocaleDateString('de-AT', { weekday: 'short' }).replace(/\.?$/, '.')}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthName = (y, m) => new Date(y, m, 1).toLocaleDateString('de-AT', { month: 'long' });
export const monthTitle = (y, m) => `${monthName(y, m)} ${y}`;

/** Raster eines Monats ab Montag; Tage außerhalb des Monats sind null. */
export function monthGrid(y, m) {
	const first = new Date(y, m, 1);
	const lead = (first.getDay() + 6) % 7;
	const days = new Date(y, m + 1, 0).getDate();
	const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(y, m, i + 1))];
	while (cells.length % 7) cells.push(null);
	const weeks = [];
	for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
	return weeks;
}

/**
 * Zeilen der Einheiten-Liste je Tag (`started` als Date; Einheit mit `kind`, `pending`, `z2`; Aktivität mit `act`).
 * Ergebnis: Map dayKey → { kraft, ausdauer, outside, pending, rows }.
 */
export function dayMarks(rows) {
	const out = new Map();
	for (const r of rows) {
		const k = dayKey(r.started);
		if (!out.has(k)) out.set(k, { kraft: false, ausdauer: false, outside: false, pending: false, rows: [] });
		const d = out.get(k);
		d.rows.push(r);
		if (r.act) d.outside = true;
		else if (r.kind === 'kraft') d.kraft = true;
		else d.ausdauer = true;
		if (r.pending || r.act?.pending) d.pending = true;
	}
	return out;
}

/** Zeile unter dem Raster in Wörtern der Wortliste: „Dezember: 9 Einheiten · 6× Kraft · 210 min Ausdauer“. */
export function monthLine(rows, y, m) {
	const inMonth = rows.filter((r) => r.started.getFullYear() === y && r.started.getMonth() === m);
	const sessions = inMonth.filter((r) => !r.act);
	if (!inMonth.length) return `${monthName(y, m)}: keine Einheit`;
	const kraft = sessions.filter((r) => r.kind === 'kraft').length;
	const minutes = Math.round(sessions.reduce((a, r) => a + (Number(r.z2) || 0), 0) + inMonth.filter((r) => r.act && countsForWho(r.act)).reduce((a, r) => a + (Number(r.act.duration_min) || 0), 0));
	const parts = [`${sessions.length} ${sessions.length === 1 ? 'Einheit' : 'Einheiten'}`];
	if (kraft) parts.push(`${kraft}× Kraft`);
	if (minutes) parts.push(`${minutes} min Ausdauer`);
	return `${monthName(y, m)}: ${parts.join(' · ')}`;
}

/**
 * Wörter eines Tages für den Screenreader, beginnt mit der sichtbaren Zahl: „3.12., Do.: Kraft, Ausdauer“; `pause`:
 * Wort der Pause an diesem Tag („Krank“, „Pause“) bzw. ''.
 */
export function dayLabel(d, mark, pause = '') {
	const base = `${d.getDate()}.${d.getMonth() + 1}., ${d.toLocaleDateString('de-AT', { weekday: 'short' })}`;
	if (!mark) return `${base}: ${pause || 'keine Einheit'}`;
	const what = [pause, mark.kraft && 'Kraft', mark.ausdauer && 'Ausdauer', mark.outside && 'sonstige Aktivität', mark.pending && 'noch nicht hochgeladen'].filter(Boolean);
	return `${base}: ${what.join(', ')}`;
}
