// Laufende Einheit. Liegt im localStorage, damit Neuladen, Bildschirmsperre
// oder ein Funkloch nichts kaputt machen. Zeiten werden aus Zeitstempeln
// berechnet, nicht hochgezählt – so laufen sie auch im Hintergrund weiter.
// Der Plan wird beim Start kopiert (s.plan); die Einheit liest danach nur diese Kopie.
// Geräteübergreifend (liveSync.svelte.js): `s.sid` kennzeichnet die Einheit; jede Änderung (`persist`) und das Ende
// (`discardSession`) melden sich bei den Empfängern aus `onLive`, ein Stand von einem anderen Gerät kommt über `replaceLive`.

import { sessionPlan, legacySessionPlan } from './data.js';
import { cutPlan, changeText } from './budget.js';
import { routineFingerprint } from './plantrace.js';
import { freePlan } from './freeSession.js';
import { storeQuiet } from './storage.js';

const KEY = 'tl-live';

const load = () => {
	// nur ein Objekt mit Startzeit ist eine Einheit (SYNC-13): Zahl, Text oder Liste ließen jede Seite scheitern
	try { const s = JSON.parse(localStorage.getItem(KEY)); return s && typeof s === 'object' && s.startedAt ? s : null; } catch { return null; }
};

export const live = $state({ s: typeof localStorage !== 'undefined' ? load() : null });

function save() {
	// voll: `storeQuiet` meldet es einmal (Hinweis im Layout, SYNC-06); die Einheit läuft im Arbeitsspeicher weiter
	if (live.s) storeQuiet(KEY, JSON.stringify(live.s));
	else try { localStorage.removeItem(KEY); } catch { /* gesperrt */ }
}

const hooks = { change: null, end: null };
/** Empfänger für Änderungen (`change()`) und das Ende einer Einheit (`end(sid, { saved, at })`); liveSync.svelte.js trägt sich ein. */
export function onLive({ change = null, end = null } = {}) {
	hooks.change = change;
	hooks.end = end;
}

/** `touch: false` nur für Sicherungen ohne Eingabe (Seite verlassen, Pausen-Ton): sonst gälte eine vergessene Einheit als frisch. */
export function persist({ touch = true } = {}) {
	// Laufende Einheit eines älteren Stands bekommt ihre Kennung beim ersten Speichern (vor dem Schreiben, sonst neu je Laden)
	if (live.s && !live.s.sid) live.s.sid = newSid(live.s.startedAt);
	// Zeit der letzten Eingabe (liveGate.lastInput, L-G01): eine seit 3 h unberührte Einheit gilt als vergessen
	if (live.s && touch) live.s.touched = Date.now();
	save();
	if (live.s) hooks.change?.();
}

/** Stand eines anderen Geräts übernehmen (null = dort beendet), ohne ihn wieder als eigene Änderung zu melden. */
export function replaceLive(state) {
	live.s = state;
	save();
}

/** Kennung einer laufenden Einheit, Form wie `newClientId` in outbox.js (Startzeit + Zufall). */
export const newSid = (startedIso) => String(startedIso).replace(/[^0-9]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 6).padEnd(4, '0');

/**
 * routine: Vorlage aus dem Katalog; `phaseKey` nur für Vorlagen im Format 1 (Phasen).
 * budget (Minuten): Plan-Kopie mit cutPlan kürzen; Weggelassenes landet in s.skip (umkehrbar mit „Doch machen“)
 * und zusätzlich als plan.budget.skip, damit die Spur Zeitbudget und eigenes Weglassen trennt.
 * learned (Minuten): gelernte Dauer der Routine (`shownDuration`); das Budget gilt dann in dieser Zeit (cutPlan).
 * plan.rv = inhaltlicher Stand der Routine beim Start (routineFingerprint, vor dem Kürzen), für sessions.plan_trace.
 */
export function startSession(routine, catalog, phaseKey = 'a', { budget = null, learned = null } = {}) {
	const plan = sessionPlan(routine, catalog.exercises, phaseKey);
	const rv = routineFingerprint(routine);
	if (rv) plan.rv = rv;
	let skip = {};
	if (budget > 0) {
		const cut = cutPlan(plan.blocks, budget, { learned });
		plan.blocks = cut.blocks;
		plan.budget = { minutes: budget, from: Math.round(cut.before / 60), to: Math.round(cut.after / 60), changes: cut.changes.map(changeText), cut: new Set(cut.changes.flatMap((c) => c.itemIds || [])).size, skip: Object.keys(cut.skip), ...(learned ? { learned: true } : {}) };
		skip = cut.skip;
	}
	const startedAt = new Date().toISOString();
	live.s = {
		sid: newSid(startedAt),
		tplKey: routine.key,
		plan,
		skip,
		startedAt,
		clock: { acc: 0, since: Date.now() },
		inputs: {},
		sets: {},
		checks: {},
		timers: {},
		rest: null,
		fin: { shoulder: null, note: '', cardio: '', device: '' }
	};
	persist();
}

/** Einheit ohne Routine starten (L-S08): gleiche Form wie startSession, leerer Übungsblock, ohne Vorlage. */
export function startFreeSession() {
	const startedAt = new Date().toISOString();
	live.s = {
		sid: newSid(startedAt),
		tplKey: '',
		plan: freePlan(),
		skip: {},
		startedAt,
		clock: { acc: 0, since: Date.now() },
		inputs: {},
		sets: {},
		checks: {},
		timers: {},
		rest: null,
		fin: { shoulder: null, note: '', cardio: '', device: '' }
	};
	persist();
}

/** Laufende Einheit eines älteren App-Stands (ohne `plan`) einmal auflösen. false = Vorlage fehlt. */
export function ensurePlan(s, catalog) {
	if (!s) return false;
	if (s.plan) return true;
	const plan = legacySessionPlan(s, catalog);
	if (!plan) return false;
	s.plan = plan;
	persist();
	return true;
}

/** Einheit beenden: `saved` = gespeichert (sonst verworfen); liveSync meldet es mit Gerät und Zeit (L-E21). */
export function discardSession({ saved = false } = {}) {
	const sid = live.s?.sid || '';
	live.s = null;
	save();
	hooks.end?.(sid, { saved, at: new Date().toISOString() });
}

export const elapsedSec = (clock, now) => Math.round(clock.acc + (clock.since ? Math.max(0, now - clock.since) / 1000 : 0));
export const timerLeft = (t, now) => Math.max(0, t.left - (t.since ? Math.max(0, now - t.since) / 1000 : 0));
