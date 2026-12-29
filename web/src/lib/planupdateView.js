// „Plan aktualisieren“, Oberfläche (U4): reine Hilfen für die Seite /plan/aktualisieren und ChangeList – Auswahl,
// sichtbare Zeilen, Art der Änderung, Vorschau (Plan und Routinen nach den angehakten Änderungen), Texte für
// Ergebnis und Teilfehler. Ändert nichts; gespeichert wird über planActions.applyPlanUpdate.
import { applyChanges, applyPlanChanges } from './planApply.js';
import { routineLabel } from './routineName.js';

export const VISIBLE_ROWS = 3; // je Karte höchstens 3 Zeilen auf den ersten Blick, Rest unter „Weitere“ (G)
// Sicherheit nie hinter „Weitere“ (Konzept, Leitlinie „Nie verstecken“): gemiedene Belastung, archiviert/fehlend, Schulterwert
const ALWAYS = new Set(['S1', 'S2', 'S3']);

/** Zeile mit Änderung (ohne edits = nur Hinweis, kein Häkchen). */
export const selectable = (row) => !!row?.edits?.length;

/** Angehakt: eigene Wahl (`picks[key]`), sonst die Vorauswahl aus planUpdate (A4: nur S1/S2). */
export const isChecked = (row, picks = {}) => selectable(row) && (Object.hasOwn(picks, row.key) ? !!picks[row.key] : !!row.checked);

export const allRows = (result) => [...(result?.routines || []).flatMap((r) => r.changes), ...(result?.week || [])];
/** Hinweise des Plan-Checks (Kennung), zu denen „Plan aktualisieren“ gerade einen eigenen Vorschlag hat (S25, `closes`). */
export const closedChecks = (result) => new Set(allRows(result).flatMap((x) => x.closes || []));
export const selectedRows = (result, picks) => allRows(result).filter((x) => isChecked(x, picks));

const CATS = ['sicherheit', 'plan', 'leistung', 'komfort'];
const catRank = (x) => (ALWAYS.has(x.signal) ? 0 : CATS.indexOf(x.cat) < 0 ? 1 : CATS.indexOf(x.cat));

/**
 * Erste `limit` Zeilen plus alle Sicherheitszeilen; der Rest kommt unter „Weitere Vorschläge (n)“. Reihenfolge wie im
 * Konzept nach Kategorie (Sicherheit → Plan → Leistung → Komfort, Sicherheit auch als reiner Hinweis oben); erst
 * innerhalb einer Kategorie stehen Zeilen mit Änderung vor reinen Hinweisen (G), damit nichts Übernehmbares hinter
 * Erklärungen verschwindet. `first` = Signal, das direkt nach der Sicherheit steht und immer sichtbar bleibt (Einstieg
 * über einen Tipp, z. B. S14 vom Tipp „Weniger Sätze als geplant“).
 */
export function splitRows(rows = [], limit = VISIBLE_ROWS, first = '') {
	const shown = [];
	const more = [];
	const rank = (x) => (ALWAYS.has(x.signal) ? 0 : first && x.signal === first ? 0.5 : catRank(x));
	const order = rows.map((x, i) => [x, i]).sort(([a, i], [b, j]) => rank(a) - rank(b) || Number(!selectable(a)) - Number(!selectable(b)) || i - j);
	order.forEach(([x], i) => (i < limit || ALWAYS.has(x.signal) || (first && x.signal === first) ? shown : more).push(x));
	return { shown, more };
}

const UP = new Set(['sets', 'minutes']);
/**
 * Art der Zeile für Icon und Wort: 'remove' (Item oder Block weg), 'add' (mehr Sätze/Minuten, zählt zum Soll),
 * 'change' (tauschen, kürzen, weglassbar, verschieben …), 'hint' (ohne Änderung).
 */
export function opOf(row) {
	if (!selectable(row)) return 'hint';
	if (row.edits.some((e) => e.type === 'remove' || e.type === 'removeBlock')) return 'remove';
	const more = (e) => e.type === 'add' || (UP.has(e.type) && Number(e.to) > Number(e.from)) || (e.type === 'dayOptional' && !e.to);
	return row.edits.every(more) ? 'add' : 'change';
}

/** Soll vorher → nachher für Zeilen, die das Wochen-Soll ändern (Kraft und Ausdauer), sonst ''. */
export function goalLine(row) {
	const g = row?.goal;
	if (!g?.before || !g?.after) return '';
	return `Soll: Kraft ${g.before.kraft} → ${g.after.kraft} · Ausdauer ${g.before.zone2} → ${g.after.zone2}\u00a0min`;
}

/** Angehakte Änderungen zum Speichern: je Routine (Reihenfolge der Karten) und die Woche. */
export function groupForSave(result, picks) {
	const routines = (result?.routines || [])
		.map((r) => ({ id: r.id, name: r.name, changes: r.changes.filter((x) => isChecked(x, picks)) }))
		.filter((r) => r.changes.length);
	return { routines, week: (result?.week || []).filter((x) => isChecked(x, picks)) };
}

/**
 * Vorschau nach den angehakten Änderungen (rein): Routinen über applyChanges, Woche über applyPlanChanges.
 * → { list, plan } für Plan-Check und Sätze je Gruppe vorher/nachher.
 */
export function previewOf({ list = [], plan = [], exercises = [] }, rows = []) {
	const byRoutine = new Map();
	for (const x of rows.filter(selectable)) if (x.routineId) byRoutine.set(x.routineId, [...(byRoutine.get(x.routineId) || []), x]);
	const next = list.map((r) => (byRoutine.has(r.id) ? applyChanges(r, byRoutine.get(r.id), exercises).routine : r));
	const week = rows.filter((x) => !x.routineId && selectable(x));
	return { list: next, plan: week.length ? applyPlanChanges(plan, week, next).plan : plan };
}

// L-S14: immer eine Handlung, ohne Auswahl gesperrt (darüber „Hake an, was du übernehmen willst.“)
export function applyLabel(n) {
	if (n === 1) return '1 Änderung übernehmen';
	return n ? `${n} Änderungen übernehmen` : 'Änderungen übernehmen';
}

const n_ = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const REASONS = {
	gone: 'Inzwischen auf einem anderen Gerät gelöscht.',
	draft: 'Die Routine hat einen offenen Entwurf. Erst die Routine öffnen und ihn speichern oder verwerfen.',
	changed: 'Inzwischen geändert – bitte neu prüfen.',
	stale: 'Vorschläge passen nicht mehr zur Routine – bitte neu prüfen.',
	rejected: 'Diesen Block kann die App nicht entfernen. Lösch ihn von Hand über „Routine bearbeiten“.',
	invalid: 'Nicht übernommen: Die Routine wäre danach unvollständig.'
};
/**
 * Ergebniszeile je Routine bzw. Wochenplan (outcome aus applyPlanUpdate).
 * → { ok, text, retry (nur bei Netz- oder Serverfehler), recheck (neu prüfen sinnvoll) }
 */
export function outcomeLine(o) {
	if (o.ok) {
		const extra = [
			o.stale?.length ? `${n_(o.stale.length, 'Vorschlag', 'Vorschläge')} veraltet` : '',
			o.rejected?.length ? `${n_(o.rejected.length, 'Vorschlag', 'Vorschläge')} nicht möglich` : ''
		].filter(Boolean);
		return { ok: true, text: `${routineLabel(o.name)}: übernommen${extra.length ? ` · ${extra.join(' · ')}` : ''}`, retry: false, recheck: extra.length > 0 };
	}
	if (o.reason === 'error') {
		return { ok: false, text: `${routineLabel(o.name)}: ${o.net ? 'Keine Verbindung – nicht gespeichert. Mit Netz noch einmal versuchen.' : `Nicht gespeichert. ${o.message || 'Unerwarteter Fehler – bitte noch einmal versuchen'}.`}`, retry: true, recheck: false };
	}
	return { ok: false, text: `${routineLabel(o.name)}: ${REASONS[o.reason] || REASONS.changed}`, retry: false, recheck: o.reason !== 'draft' && o.reason !== 'invalid' };
}

/** Text des Rückgängig-Hinweises nach dem Übernehmen. */
export function doneText({ applied = 0, failed = 0 } = {}) {
	if (!applied) return failed ? 'Nichts übernommen' : 'Nichts zu übernehmen';
	const a = n_(applied, 'Änderung', 'Änderungen');
	return failed ? `${a} übernommen, ${failed} ${failed === 1 ? 'Teil' : 'Teile'} nicht` : `${a} übernommen`;
}

/**
 * Routinen im Wochenplan, für die Dauer, Tausch und Weglassen noch Daten fehlen (seit der letzten inhaltlichen
 * Änderung): [{ id, name, missing }] mit `missing` = noch nötige Einheiten.
 */
export const waiting = (result) =>
	(result?.routines || []).filter((r) => r.planned && r.data.traced < r.data.needed).map((r) => ({ id: r.id, name: routineLabel(r.name), missing: r.data.needed - r.data.traced }));

/** „Was die App ausgewertet hat“: je Routine Einheiten und Spur, dazu nicht ausgewertete Einheiten. */
export function dataLines(result) {
	const lines = (result?.routines || []).map((r) => `${routineLabel(r.name)}: ${n_(r.data.entries, 'Einheit', 'Einheiten')}, davon ${r.data.traced} seit der letzten Änderung der Routine`);
	const { unknown = 0, older = 0 } = result?.skipped || {};
	if (unknown) lines.push(`${n_(unknown, 'Einheit', 'Einheiten')} ohne Angaben zum Ablauf (nachgetragen oder mit einer älteren App-Version) – zählen nur für die Woche`);
	if (older) lines.push(`${n_(older, 'Einheit', 'Einheiten')} vor der letzten Änderung einer Routine`);
	return lines;
}

/**
 * Titel einer Zeile außerhalb ihrer Routinenkarte (z. B. Vorschau auf /plan, später Onboarding): mit Routinennamen
 * davor, solange der Titel ihn nicht schon nennt. `names` = { routineId: name }; Wochen-Zeilen bleiben, wie sie sind.
 */
export function rowTitle(row, names = {}) {
	const name = row?.routineId ? names[row.routineId] : '';
	if (!name || String(row.title).toLowerCase().includes(name.toLowerCase())) return row?.title || '';
	return `${name}: ${row.title}`;
}

/** Erste Zeile für die Vorschau außerhalb der Seite: Reihenfolge wie dort (Sicherheit zuerst, Übernehmbares vor Hinweisen). */
export function topRow(result) {
	const rows = allRows(result);
	return rows.length ? splitRows(rows, 1).shown[0] : null;
}
