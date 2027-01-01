import { userField, LockedError } from './userField.js';
import { realDay } from './dates.js';
import { readConsent, hasA, CURRENT_TEXT } from './consent.js';

// Freiwilliger Grund einer Pause (Lukas 22. 12. 2026, Konzept docs/konzepte/wochenplan-pause.md 3.5): users.break_notes
// { '<Beginn der Pause>': 'krank' | 'urlaub' | 'viel' | 'anders' }. „Krank“ ist eine Gesundheitsangabe: Das Feld ist
// geheim und geht nur verschlüsselt an den Server (`encryptedOnly`, auch bei Bestandskonten ohne Verschlüsselung; bis sie
// eingerichtet ist, bleibt der Grund auf dem Gerät). Eigenes Feld statt `progress.breaks`, weil progress Klartext ist.
// Schlüssel ist der Beginn (`from`), weil eine Pause je Beginn eindeutig ist (`validBreaks`) und Verlängern bzw. Beenden
// den Beginn behält. Nie in Mitteilungen, CSV, Health oder Push (Tests).

export const REASONS = [
	{ id: 'krank', label: 'Krank' },
	{ id: 'urlaub', label: 'Urlaub' },
	{ id: 'viel', label: 'Viel los' },
	{ id: 'anders', label: 'Anderes' }
];
const IDS = new Set(REASONS.map((r) => r.id));
/** Höchstens so viele Gründe bleiben gespeichert (die jüngsten; wie BREAKS_MAX plus ältere Wochen-Pausen, G). */
export const NOTES_MAX = 80;

export function validNotes(o) {
	if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
	const keys = Object.keys(o).filter((k) => realDay(k) && IDS.has(o[k])).sort().slice(-NOTES_MAX);
	return Object.fromEntries(keys.map((k) => [k, o[k]]));
}

/** Drei Wege je Pause: hier geändert (auch gelöscht) gewinnt, sonst der Server. */
export function mergeNotes(base, local, server) {
	const out = { ...server };
	for (const k of new Set([...Object.keys(base), ...Object.keys(local)])) {
		if (base[k] === local[k]) continue;
		if (local[k]) out[k] = local[k];
		else delete out[k];
	}
	return validNotes(out);
}

export const breakNotes = userField('break_notes', {}, validNotes, { merge: mergeNotes, secret: true, encryptedOnly: true });

export const reasonLabel = (id) => REASONS.find((r) => r.id === id)?.label || '';
// Tage mit Grund in der Pause `from`–`to`: Aus zwei Geräten vereinte Pausen (`joinBreaks`) beginnen am früheren Tag, der
// Grund kann am Beginn der anderen hängen
const keysIn = (notes, from, to) => Object.keys(notes || {}).filter((k) => k >= from && k <= (to || from)).sort();
/** Grund der Pause `from`–`to` ('' = keiner): der an ihrem Beginn, sonst der früheste darin. */
export const reasonOf = (notes, from, to = from) => (from && (notes?.[from] || notes?.[keysIn(notes, from, to)[0]])) || '';

/** Neue Gründe mit `id` für die Pause `from`–`to` ('' löscht), ohne Gründe zu Pausen, die es nicht mehr gibt (rein). */
export function withReason(notes, from, id, keep = null, to = from) {
	const out = { ...notes };
	for (const k of keysIn(out, from, to)) delete out[k];
	if (IDS.has(id) && (!keep || keep.has(from))) out[from] = id;
	else delete out[from];
	if (keep) for (const k of Object.keys(out)) if (!keep.has(k)) delete out[k];
	return validNotes(out);
}

/**
 * Grund setzen. `keep`: { has(Tag) }, alle pausierten Tage (`pausedDays`), sonst bleiben verwaiste Einträge. → vorheriger Stand (für
 * Rückgängig) bzw. null, wenn nichts zu tun war oder das Feld gesperrt ist.
 */
export function setReason(from, id, keep = null, to = from) {
	if (!from || breakNotes.locked()) return null;
	const before = breakNotes.get();
	const next = withReason(before, from, id, keep, to);
	if (JSON.stringify(next) === JSON.stringify(before)) return null;
	try {
		breakNotes.set(next);
	} catch (e) {
		if (e instanceof LockedError) return null;
		throw e;
	}
	return before;
}

/**
 * Grund wählen dürfen: Einwilligung A in der Fassung, die Pausen mit Grund nennt (a2, Datenschutz-Fassung 19), und das
 * Feld nicht gesperrt (verschlüsselt, auf diesem Gerät nicht entsperrt).
 */
export const reasonAllowed = (st = readConsent()) => hasA(st) && st.a.text === CURRENT_TEXT.a && !breakNotes.locked();

/**
 * Rückgängig: den Grund der Pause `from`–`to` wie in `before` zurückschreiben; andere Gründe bleiben, wie sie jetzt sind
 * (ein anderes Gerät kann inzwischen welche geändert haben). Nicht bei gesperrtem Feld.
 */
export function restoreNotes(before, from, to = from) {
	if (!before || !from || breakNotes.locked()) return;
	const next = { ...breakNotes.get() };
	for (const k of keysIn(next, from, to)) delete next[k];
	for (const k of keysIn(before, from, to)) next[k] = before[k];
	try {
		breakNotes.set(next);
	} catch (e) {
		if (!(e instanceof LockedError)) throw e;
	}
}

/** Satz auf der Pausen-Karte auf Start bzw. ''. */
export const reasonLine = (id) => (id === 'krank' ? 'Gute Besserung.' : id === 'urlaub' ? 'Schönen Urlaub.' : '');
