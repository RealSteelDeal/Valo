// Intervall-Timer (Lukas 1. 1. 2027): Belastung und Pause im Wechsel, nur ein Werkzeug. Er zählt nicht zum Soll, speichert
// keine Einheit und empfiehlt nichts: HIIT bleibt im Planvorschlag ausgeschlossen (ziele-steuerung.md), deshalb keine
// fertigen Programme. Startwerte, Schritte und Vorlauf sind von der App festgelegt (G). Rein bis auf read/write.
import { clock } from './countdown.js';

export const INTERVAL_KEY = 'tl-interval';
export const INTERVAL_START = { work: 30, rest: 30, rounds: 8 };
export const LIMITS = { work: [5, 600], rest: [5, 600], rounds: [1, 30] };
/** Vorlauf bis zur ersten Belastung (G): Handy ablegen, Position einnehmen. */
export const READY_SEC = 10;
/** So lange nach dem Ende (verlassene Seite, gesperrter Bildschirm) zeigt die Seite noch „Geschafft“. */
export const DONE_KEEP_SEC = 600;
/** Ein angehaltener Timer verfällt nach 12 h (G): Tage später beginnt die Seite wieder mit dem Einstellen. */
export const PAUSE_KEEP_MS = 12 * 3600 * 1000;
export const KIND_LABEL = { ready: 'Bereit machen', work: 'Belastung', rest: 'Pause' };

const int = (v, [min, max], d) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : d);
export const validConfig = (c) => ({
	work: int(c?.work, LIMITS.work, INTERVAL_START.work),
	rest: int(c?.rest, LIMITS.rest, INTERVAL_START.rest),
	rounds: int(c?.rounds, LIMITS.rounds, INTERVAL_START.rounds)
});

/** Nächster Wert: Sekunden in Schritten von 5 (bis 1 min), 15 (bis 3 min) und 30, Runden einzeln; rastet aufs Raster ein. */
export function stepInterval(key, value, dir) {
	const [min, max] = LIMITS[key];
	if (key === 'rounds') return Math.min(max, Math.max(min, value + dir));
	const at = dir > 0 ? value : value - 1;
	const step = at < 60 ? 5 : at < 180 ? 15 : 30;
	const next = dir > 0 ? (Math.floor(value / step) + 1) * step : (Math.ceil(value / step) - 1) * step;
	return Math.min(max, Math.max(min, next));
}

/** „30 s“, „2 min“, „1:30 min“, ab einer Stunde „1:06:15 h“ */
export const durText = (sec) => (sec < 60 ? `${sec}\u00a0s` : sec >= 3600 ? `${clock(sec)}\u00a0h` : sec % 60 ? `${clock(sec)}\u00a0min` : `${sec / 60}\u00a0min`);

/** Dauer ohne Vorlauf; nach der letzten Belastung folgt keine Pause mehr. */
export const totalSec = ({ work, rest, rounds }) => rounds * work + (rounds - 1) * rest;

/** Abschnitte: Vorlauf, dann Belastung und Pause je Runde; `from` = Sekunde seit dem Start. */
export function segments(cfg) {
	const out = [{ kind: 'ready', round: 1, sec: READY_SEC, from: 0 }];
	let from = READY_SEC;
	for (let r = 1; r <= cfg.rounds; r++) {
		out.push({ kind: 'work', round: r, sec: cfg.work, from });
		from += cfg.work;
		if (r === cfg.rounds) break;
		out.push({ kind: 'rest', round: r, sec: cfg.rest, from });
		from += cfg.rest;
	}
	return out;
}

/** Stand nach `elapsed` Sekunden: { i, seg, next, left, done, late }; done = alles vorbei, late = Sekunden seit dem Wechsel. */
export function stateAt(list, elapsed) {
	const end = list.at(-1).from + list.at(-1).sec;
	if (elapsed >= end) return { i: list.length, seg: null, next: null, left: 0, done: true, late: elapsed - end };
	let i = 0;
	while (i + 1 < list.length && elapsed >= list[i + 1].from) i++;
	const seg = list[i];
	return { i, seg, next: list[i + 1] || null, left: Math.max(1, Math.ceil(seg.from + seg.sec - elapsed)), done: false, late: Math.max(0, elapsed - seg.from) };
}

// Lauf: { ran (Sekunden bis zum letzten Halt), since (Zeitstempel oder null = angehalten), at (Zeitpunkt des Anhaltens) }. Gerechnet wird mit Zeitstempeln,
// damit ein ausgesetztes JS (Bildschirmsperre, Hintergrund) nichts verschiebt.
export const startRun = (now) => ({ ran: 0, since: now });
export const ranSec = (run, now) => run.ran + (run.since == null ? 0 : Math.max(0, (now - run.since) / 1000));
export const pauseRun = (run, now) => ({ ran: ranSec(run, now), since: null, at: now });
export const resumeRun = (run, now) => ({ ran: run.ran, since: now });

/** Ansage zum Abschnitt (nur mit eingeschalteter Ansage). */
export const intervalSpeech = (st, rounds) => (st.done ? 'Geschafft.' : st.seg.kind === 'rest' ? 'Pause.' : st.seg.kind === 'work' ? (st.seg.round === rounds && rounds > 1 ? 'Letzte Runde.' : `Runde ${st.seg.round}.`) : '');

/** Gemerkte Werte und ein noch laufender Timer; ein längst abgelaufener fällt weg. */
export function readInterval(now = Date.now(), storage = globalThis.localStorage) {
	let v = null;
	try { v = JSON.parse(storage?.getItem(INTERVAL_KEY) || 'null'); } catch { /* unlesbar oder gesperrt: Startwerte */ }
	const cfg = validConfig(v);
	const r = v?.run;
	const ok = r && Number.isFinite(r.ran) && r.ran >= 0 && (r.since === null || Number.isFinite(r.since));
	const end = READY_SEC + totalSec(cfg);
	if (!ok) return { cfg, run: null };
	if (r.since === null) return { cfg, run: r.ran < end && now - r.at < PAUSE_KEEP_MS ? { ran: r.ran, since: null, at: r.at } : null };
	return { cfg, run: ranSec(r, now) < end + DONE_KEEP_SEC ? { ran: r.ran, since: r.since } : null };
}
export function writeInterval(cfg, run = null, storage = globalThis.localStorage) {
	try { storage?.setItem(INTERVAL_KEY, JSON.stringify({ v: 1, ...validConfig(cfg), run })); } catch { /* voll oder gesperrt: nur für diese Seite */ }
}
