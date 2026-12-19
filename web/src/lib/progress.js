// Fortschritt der laufenden Einheit (rein, ohne Svelte): Kopfzeile, Übersicht und der kurze Moment beim
// Abschluss eines Schritts. Jeder Schritt wiegt so viel wie seine geschätzte Arbeitszeit (G), damit 20 min
// Ausdauer mehr zählen als eine Checkliste. Innerhalb eines Schritts zählen erfasste Arbeitssätze (Aufwärm- und
// Drop-Sätze nie, sie liegen nicht in s.sets), Häkchen und die gelaufene Zeit eines Timers.
// Weggelassene Blöcke und Übungen (s.skip je Block- bzw. Item-ID) fallen aus Zähler und Nenner, ein gekürzter Plan
// zählt mit seinen Werten.

import { setSeconds } from './routine.js';

const n = (v) => Number(v) || 0;

/** Restzeit eines Timers wie live.svelte.js (timerLeft), hier ohne Svelte-Abhängigkeit. */
const leftOf = (t, now) => Math.max(0, n(t.left) - (t.since ? (now - t.since) / 1000 : 0));
const secOf = (it, s) => n(s.dur?.[it.id] ?? it.seconds);

/** Gewicht eines Items in Sekunden (nur für Anteile, keine Anzeige). */
export function itemWeight(it, s = {}) {
	if (it.type === 'timer') return Math.max(1, secOf(it, s));
	if (it.type === 'sets') return Math.max(1, n(it.sets)) * (setSeconds(it) + n(it.rest));
	return Math.max(1, n(it.sets)) * (it.hold ? n(it.hold) * (it.side ? 2 : 1) : setSeconds(it));
}

/** Erledigter Anteil eines Items (0–1). */
export function itemFraction(it, s = {}, now = Date.now()) {
	if (it.type === 'sets') return Math.min(1, (s.sets?.[it.id]?.length || 0) / Math.max(1, n(it.sets)));
	if (s.checks?.[it.id]) return 1;
	if (it.type !== 'timer') return 0;
	const t = s.timers?.[it.id];
	const total = secOf(it, s);
	if (!t || !(total > 0)) return 0;
	return Math.min(1, Math.max(0, 1 - leftOf(t, now) / total));
}

/**
 * Fortschritt je Schritt und gesamt. s = laufende Einheit (sets, checks, timers, dur, skip, omit).
 * → { pct 0–1, steps: [{ id, weight, frac, done, skipped }], sets: { done, total }, done (Schritte), total (Schritte ohne weggelassene) }
 */
export function sessionProgress(steps, s = {}, now = Date.now()) {
	let all = 0;
	let got = 0;
	const sets = { done: 0, total: 0 };
	const mins = { done: 0, total: 0 };
	const out = steps.map((st) => {
		// Block weggelassen oder jede Übung des Schritts „Heute weglassen“ (L-E11, s.skip[itemId])
		const skipped = !!s.skip?.[st.blockId] || (st.items.length > 0 && st.items.every((it) => s.skip?.[it.id]));
		if (skipped) return { id: st.id, weight: 0, frac: 0, done: false, skipped };
		let w = 0;
		let f = 0;
		for (const it of st.items) {
			if (s.skip?.[it.id]) continue;
			// L-E27: weggelassener Rest eines Dehn-Blocks zählt nicht mehr mit (wie ein weggelassener Block)
			if (it.type === 'check' && s.omit?.[it.id] && !s.checks?.[it.id]) continue;
			const iw = itemWeight(it, s);
			w += iw;
			f += iw * itemFraction(it, s, now);
			if (it.type === 'timer') {
				mins.total += secOf(it, s) / 60;
				mins.done += (secOf(it, s) * itemFraction(it, s, now)) / 60;
			}
			if (it.type === 'sets') {
				sets.total += Math.max(1, n(it.sets));
				sets.done += Math.min(Math.max(1, n(it.sets)), s.sets?.[it.id]?.length || 0);
			}
		}
		all += w;
		got += f;
		const frac = w ? f / w : 0;
		return { id: st.id, weight: w, frac, done: frac >= 1, skipped };
	});
	const active = out.filter((x) => !x.skipped);
	return { pct: all ? got / all : 0, steps: out, sets, mins: { done: Math.floor(mins.done), total: Math.round(mins.total) }, done: active.filter((x) => x.done).length, total: active.length };
}

/** Kurzzeile für die Kopfzeile: „8/24 Sätze“, ohne Kraft „35 von 45 min“ (L-E33), ohne beides „40 %“. */
export function progressText(p) {
	if (p.sets.total) return `${p.sets.done}/${p.sets.total} Sätze`;
	if (p.mins?.total) return `${p.mins.done} von ${p.mins.total}\u00a0min`;
	return `${Math.round(p.pct * 100)}\u00a0%`;
}
