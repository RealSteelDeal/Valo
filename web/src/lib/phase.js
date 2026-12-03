import { pb } from './pb.js';
import { weekStart } from './stats.js';

// Trainingsphasen (users.phase_log) gibt es nur noch als Rückfall: Das Wochen-Soll steht in
// users.goal_log (goal.js), Routinen haben feste Werte. Gelesen wird das Log für Konten ohne
// goal_log und für Vorlagen im Format 1; geschrieben wird es nicht mehr.
// Ein früher offline gewählter, nie hochgeladener Wechsel liegt noch lokal („dirty“) und wird
// von goal.js einmal als Soll übernommen.

const KEY = 'tl-phase-log';
export const DEFAULT_PHASE = 'a';

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const validPhaseLog = (log) => (Array.isArray(log) ? log.filter((e) => e && typeof e.phase === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.from)) : []);
const sorted = (log) => [...log].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));

function readLocal() {
	try {
		const st = JSON.parse(localStorage.getItem(KEY));
		if (st) return { log: validPhaseLog(st.log), dirty: !!st.dirty };
	} catch { /* leer oder kaputt */ }
	return null;
}

/** Phasen-Log für den Rückfall: vom Konto (beim Start frisch geladen), sonst der lokale Stand. */
export function cachedPhaseLog() {
	const rec = pb.authStore.record?.phase_log;
	return Array.isArray(rec) ? validPhaseLog(rec) : readLocal()?.log || [];
}

/** Lokal gewählter, nie hochgeladener Phasenwechsel (alter Client), sonst null. */
export const pendingPhaseLog = () => { const st = readLocal(); return st?.dirty ? st.log : null; };

/** Offenen Wechsel verwerfen (nach der Übernahme ins Soll). */
export function dropPendingPhase() {
	const st = readLocal();
	if (!st) return;
	try { localStorage.setItem(KEY, JSON.stringify({ log: st.log, dirty: false })); } catch { /* voll oder gesperrt */ }
}

/** Phase, die in der Woche von `date` gilt. Vor dem ersten Eintrag gilt die Startphase. */
export function phaseAt(log, date, fallback = DEFAULT_PHASE) {
	const k = dayKey(weekStart(date));
	let phase = fallback;
	for (const e of sorted(validPhaseLog(log))) if (e.from <= k) phase = e.phase;
	return phase;
}
