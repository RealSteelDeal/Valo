// Laufende Einheit: kein zweiter Start (Muster M-11, Gruppe G13). Rein; Start, Tag-Sheet, Listen und Leerzustände
// fragen hier, statt selbst live.s zu prüfen. Eine seit über 3 h unberührte Einheit gilt als vergessen (L-G01, (G) von
// der App festgelegt): dann bietet Start „Einheit beenden“ mit Ende = letzte Eingabe; erst danach ist ein neuer Start frei.
import { LIVE_BLOCKED } from './words.js';

export const FORGOTTEN_MS = 3 * 60 * 60 * 1000;

const time = (v) => {
	const t = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v);
	return Number.isFinite(t) ? t : null;
};

/**
 * Zeit der letzten Eingabe in live.s (ms): spätester Zeitstempel erfasster Sätze und Timer (Felder `at`, `doneAt`,
 * `startedAt`, `endAt` in sets/warm/timers), sonst `s.touched`, sonst Beginn plus Planlänge (`plan.minutes`).
 */
export function lastInput(s) {
	if (!s) return null;
	let best = time(s.touched);
	const visit = (v, depth = 0) => {
		if (!v || typeof v !== 'object' || depth > 4) return;
		if (Array.isArray(v)) return v.forEach((x) => visit(x, depth + 1));
		for (const k of ['at', 'doneAt', 'endAt']) {
			const t = time(v[k]);
			if (t != null && (best == null || t > best)) best = t;
		}
		for (const x of Object.values(v)) if (x && typeof x === 'object') visit(x, depth + 1);
	};
	visit(s.sets);
	visit(s.warm);
	visit(s.timers);
	if (best != null) return best;
	const start = time(s.startedAt);
	if (start == null) return null;
	return start + (Number(s.plan?.minutes) || 0) * 60000;
}

/** 'none' (keine Einheit), 'running' (läuft) oder 'forgotten' (letzte Eingabe älter als 3 h). */
export function liveState(s, now = Date.now()) {
	if (!s) return 'none';
	if (s.ended) return 'running'; // Abschluss offen: weiter dieselbe Einheit
	const last = lastInput(s);
	return last != null && time(now) - last > FORGOTTEN_MS ? 'forgotten' : 'running';
}

/** Darf eine neue Einheit starten? Nur ohne laufende Einheit (M-11; die vergessene erst nach Beenden). */
export const canStart = (s) => !s;

/** Zugänglicher Name eines gesperrten Start-Eintrags: beginnt mit dem sichtbaren Text (WCAG 2.5.3). */
export const blockedLabel = (visible) => (visible ? `${visible} – ${LIVE_BLOCKED}` : LIVE_BLOCKED);
