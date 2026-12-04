import { pb } from './pb.js';
import { binSeries, seriesStats, rangesAvg, rememberSeenMax, STEP_SEC } from './hr.js';
import { partWindows } from './sections.js';
import { readOutbox, changePending } from './outbox.js';
import { isNative } from './platform.js';

// Puls aus Apple Health (Web-App): Ein iOS-Kurzbefehl schickt die Herzfrequenz-Messungen aus Health
// (geschrieben von Polar Flow) an /api/hr/import; der Server legt sie roh in hr_imports ab. Hier ordnet
// die App sie einer Einheit zu – Server-Einheit per Batch, wartende Einheit über die Outbox – und
// rechnet sie wie den Gurt-Puls in die 5-s-Reihe um. Ein vorhandener Gurt-Puls wird nie still ersetzt.
// Rein bis auf die Lade- und Schreibfunktionen unten.

export const SHORTCUT_NAME = 'Trainingslog Puls';
export const MIN_BPM = 25;
export const MAX_BPM = 240;
/** Mindestüberlappung von Import und Einheit (G). */
export const MIN_OVERLAP_SEC = 60;
/**
 * (G) Schreibt Polar Flow seltener als alle 5 s nach Health, bleiben in der 5-s-Reihe Lücken und die Minuten je
 * Pulsbereich wären zu niedrig. Dann füllt die App Lücken bis 60 s mit dem letzten Wert. Bei dichten Messungen
 * (typischer Abstand ≤ 5 s) bleibt eine Lücke eine Lücke, wie beim Gurt.
 */
export const GAP_FILL_SEC = 60;
/** Puffer um die Einheit für den Kurzbefehl: Polar startet und endet selten zeitgleich (G). */
export const WINDOW_BEFORE_MIN = 10;
export const WINDOW_AFTER_MIN = 30;

const KEY_CACHE = 'tl-hr-key';
const ms = (v) => (typeof v === 'number' ? v : Date.parse(String(v || '').replace(' ', 'T')));

/** Messungen eines Imports als [{ t: ms, bpm }], sortiert, nur 25–240 (binSeries prüft nur bpm > 0). */
export function importSamples(imp) {
	const base = ms(imp?.from);
	const t = imp?.samples?.t || [];
	const bpm = imp?.samples?.bpm || [];
	if (!Number.isFinite(base)) return [];
	const out = [];
	for (let i = 0; i < t.length; i++) {
		const v = Number(bpm[i]);
		if (Number.isFinite(Number(t[i])) && v >= MIN_BPM && v <= MAX_BPM) out.push({ t: base + Number(t[i]) * 1000, bpm: v });
	}
	return out.sort((a, b) => a.t - b.t);
}

/** Typischer Abstand der Messungen in Sekunden (Median), 0 bei weniger als zwei Messungen. */
export function sampleStep(list) {
	if (list.length < 2) return 0;
	const d = [];
	for (let i = 1; i < list.length; i++) d.push((list[i].t - list[i - 1].t) / 1000);
	d.sort((a, b) => a - b);
	return Math.round(d[Math.floor(d.length / 2)]);
}

/** Lücken bis GAP_FILL_SEC mit dem letzten Wert füllen, nur wenn die Messungen seltener als alle 5 s kommen (G). */
export function fillGaps(list, step = STEP_SEC, maxGap = GAP_FILL_SEC) {
	if (sampleStep(list) <= step) return { list, filled: 0 };
	const out = [];
	let filled = 0;
	for (let i = 0; i < list.length; i++) {
		out.push(list[i]);
		const next = list[i + 1];
		if (!next) break;
		const gap = (next.t - list[i].t) / 1000;
		if (gap <= step || gap > maxGap) continue;
		for (let t = list[i].t + step * 1000; t < next.t; t += step * 1000) {
			out.push({ t, bpm: list[i].bpm });
			filled++;
		}
	}
	return { list: out, filled };
}

/** Zeitfenster [start, ende) einer Einheit in ms; ohne `ended` (ältere Daten) Start + Dauer. */
export function sessionWindow(s) {
	const start = ms(s?.started);
	let end = ms(s?.ended);
	if (!Number.isFinite(end) || end <= start) end = start + (Number(s?.duration_min) || 0) * 60000;
	return [start, end];
}

/** Überlappung des Imports [from, to] mit dem Fenster in Sekunden. */
export function overlapSec(imp, [start, end]) {
	const a = Math.max(ms(imp?.from), start);
	const b = Math.min(ms(imp?.to), end);
	return Number.isFinite(a) && Number.isFinite(b) && b > a ? (b - a) / 1000 : 0;
}

/**
 * Passende Einheit: größte Überlappung, mindestens MIN_OVERLAP_SEC. candidates: [{ session, … }].
 * Liefert { match } bzw. { ambiguous: true } bei Gleichstand (dann nichts automatisch) oder null.
 */
export function pickSession(imp, candidates) {
	let best = null, bestSec = 0, tie = false;
	for (const c of candidates) {
		const sec = overlapSec(imp, sessionWindow(c.session));
		if (sec < MIN_OVERLAP_SEC) continue;
		if (sec > bestSec) { best = c; bestSec = sec; tie = false; } else if (sec === bestSec) tie = true;
	}
	if (!best) return null;
	return tie ? { ambiguous: true } : { match: best };
}

/** Herkunft des Pulses einer Einheit: 'gurt' | 'health' | '' (keiner). Altdaten ohne Feld mit Puls = Gurt. */
export const hrSourceOf = (s) => (s?.hr_source === 'health' ? 'health' : s?.hr_source === 'gurt' || Number(s?.hr_avg) > 0 ? 'gurt' : '');

/** 'apply' (kein Puls oder schon aus Health), 'ask' (Gurt-Puls vorhanden), 'none' (keine Einheit). */
export function decide(session) {
	if (!session) return 'none';
	return hrSourceOf(session) === 'gurt' ? 'ask' : 'apply';
}

/**
 * 5-s-Reihe ab Start der Einheit (Werte davor und danach fallen weg), Ø und Max wie beim Gurt. Mit `prev`
 * (Reihe aus einem früheren Health-Import derselben Einheit) werden beide zusammengeführt, neue Werte gewinnen.
 * Liefert null ohne Messung im Fenster.
 */
export function buildHr(imp, [start, end], prev = null) {
	const raw = importSamples(imp);
	const { list, filled } = fillGaps(raw);
	const series = binSeries(list, start, end);
	if (prev?.bpm?.length && (prev.step || STEP_SEC) === series.step) {
		const n = Math.max(series.bpm.length, prev.bpm.length);
		series.bpm = Array.from({ length: n }, (_, i) => series.bpm[i] ?? prev.bpm[i] ?? null);
	}
	const st = seriesStats(series);
	if (!st) return null;
	const inside = raw.filter((x) => x.t >= start && x.t < end);
	const meta = { n: inside.length, every: sampleStep(inside), filled, source: String(imp?.source || '').slice(0, 100) };
	return { series: { ...series, meta }, avg: st.avg, max: st.max };
}

const roleOf = (c) => (['warm', 'main', 'cool'].includes(c?.role) ? c.role : c?.phase === 'aufwaermen' ? 'warm' : 'main');

/**
 * Ø Puls je Cardio-Teil ohne eigenen Wert (avg_hr 0), Fenster nach Rolle wie beim Gurt ohne Timer-Laufzeiten
 * (Aufwärmen am Anfang, Cool-down am Ende, Hauptteile davor). Liefert { [Index]: Ø }.
 */
export function cardioAvg(series, cardio, totalSec) {
	const parts = (cardio || []).map((c, i) => ({ id: i, role: roleOf(c), minutes: Number(c.minutes) || 0 }));
	const win = partWindows(parts, totalSec);
	const out = {};
	(cardio || []).forEach((c, i) => {
		if (Number(c.avg_hr) > 0 || !win[i]) return;
		const avg = rangesAvg(series, [win[i]]);
		if (avg) out[i] = avg;
	});
	return out;
}

/** Felder der Einheit nach der Übernahme. */
export const hrFields = (hr) => ({ hr_avg: hr.avg, hr_max: hr.max, hr_series: hr.series, hr_source: 'health' });
/** Felder zum Entfernen eines importierten Pulses (falsche Zuordnung). */
export const HR_CLEARED = { hr_avg: 0, hr_max: 0, hr_series: null, hr_source: '' };

/** Lokale Zeit als ISO mit Versatz („2026-12-04T16:00:00+01:00“), lesbarer im Kurzbefehl als „Z“. */
export function isoLocal(t) {
	const d = new Date(t);
	const pad = (n) => String(Math.abs(n)).padStart(2, '0');
	const off = -d.getTimezoneOffset();
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${off >= 0 ? '+' : '-'}${pad(Math.trunc(off / 60))}:${pad(off % 60)}`;
}

/** Link, der den Kurzbefehl mit dem Zeitraum der Einheit startet (Start − 10 min bis Ende + 30 min). */
export function shortcutUrl(session) {
	const base = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}`;
	if (!session) return base;
	const [start, end] = sessionWindow(session);
	if (!Number.isFinite(start)) return base;
	const text = JSON.stringify({ v: 1, from: isoLocal(start - WINDOW_BEFORE_MIN * 60000), to: isoLocal(end + WINDOW_AFTER_MIN * 60000) });
	return `${base}&input=text&text=${encodeURIComponent(text)}`;
}

/** Kurzbeschreibung „3 412 Werte · Abstand 1 s“. */
export function importInfo({ n, every }) {
	const count = `${Number(n || 0).toLocaleString('de-AT')} ${n === 1 ? 'Wert' : 'Werte'}`;
	return every ? `${count} · Abstand ${every} s` : count;
}

// ---------- Schlüssel (Status als Cache für die Knöpfe; der Schlüssel selbst wird nie gespeichert) ----------

export function readKeyStatus() {
	try { return JSON.parse(localStorage.getItem(KEY_CACHE)) || { exists: false }; } catch { return { exists: false }; }
}
function writeKeyStatus(v) {
	try { localStorage.setItem(KEY_CACHE, JSON.stringify({ exists: !!v.exists, created: v.created || '', last_used: v.last_used || '' })); } catch { /* voll */ }
}
/** Knopf „Puls aus Apple Health holen“: nur in der Web-App und mit eingerichtetem Schlüssel. */
export const canFetchHealth = () => !isNative() && readKeyStatus().exists;

export async function refreshKeyStatus() {
	const v = await pb.send('/api/hr/key', { method: 'GET' });
	writeKeyStatus(v);
	return readKeyStatus();
}
/** Neuer Schlüssel (ersetzt den alten); wird nur dieses eine Mal geliefert. */
export async function createKey() {
	const { key } = await pb.send('/api/hr/key', { method: 'POST' });
	writeKeyStatus({ exists: true, created: new Date().toISOString() });
	return key;
}
export async function revokeKey() {
	await pb.send('/api/hr/key', { method: 'DELETE' });
	writeKeyStatus({ exists: false });
}

// ---------- Übernehmen ----------

export const pendingImports = () => pb.collection('hr_imports').getFullList({ sort: 'from' });
export const discardImport = (id) => pb.collection('hr_imports').delete(id);

async function dropImport(id) {
	try { await discardImport(id); } catch (e) { if (e?.status !== 404) throw e; }
}

/** Server-Einheit: Einheit und Cardio-Teile in einem Batch, danach den Import löschen. */
export async function applyServer(session, imp) {
	const win = sessionWindow(session);
	const hr = buildHr(imp, win, session.hr_source === 'health' ? session.hr_series : null);
	if (!hr) return null;
	const cardio = await pb.collection('cardio_logs').getFullList({ filter: pb.filter('session = {:id}', { id: session.id }) });
	const mine = cardio.filter((c) => c.session === session.id);
	const avgs = cardioAvg(hr.series, mine, (win[1] - win[0]) / 1000);
	const batch = pb.createBatch();
	batch.collection('sessions').update(session.id, hrFields(hr));
	for (const [i, avg] of Object.entries(avgs)) batch.collection('cardio_logs').update(mine[i].id, { avg_hr: avg });
	await batch.send();
	// Eigene Anfrage nach dem Batch: Scheitert der Batch, bleibt der Import für den nächsten Versuch.
	await dropImport(imp.id);
	rememberSeenMax(hr.max);
	return hr;
}

/**
 * Wartende Einheit: Felder im Outbox-Eintrag setzen. Während eines Uploads wirft changePending 'busy': Der Import
 * bleibt dann stehen und wird beim nächsten Abgleich erneut versucht. null = keine Messung im Fenster.
 */
export async function applyPending(clientId, imp) {
	let hr = null;
	changePending(clientId, (entry) => {
		const win = sessionWindow(entry.session);
		hr = buildHr(imp, win, entry.session.hr_source === 'health' ? entry.session.hr_series : null);
		if (!hr) return entry;
		const avgs = cardioAvg(hr.series, entry.cardio, (win[1] - win[0]) / 1000);
		return { ...entry, session: { ...entry.session, ...hrFields(hr) }, cardio: entry.cardio.map((c, i) => (avgs[i] ? { ...c, avg_hr: avgs[i] } : c)) };
	});
	if (!hr) return null;
	await dropImport(imp.id);
	rememberSeenMax(hr.max);
	return hr;
}

/** Einheiten, die für die Importe in Frage kommen: Server (ab 6 h vor dem ältesten Import) und Outbox. */
async function candidatesFor(imports) {
	const earliest = Math.min(...imports.map((i) => ms(i.from)));
	const since = new Date(earliest - 6 * 3600 * 1000).toISOString().replace('T', ' ');
	const server = await pb.collection('sessions').getFullList({
		filter: pb.filter('started >= {:t}', { t: since }),
		fields: 'id,started,ended,duration_min,hr_avg,hr_source,hr_series,client_id'
	});
	const onServer = new Set(server.map((s) => s.client_id).filter(Boolean));
	const pending = readOutbox().filter((o) => !onServer.has(o.client_id));
	return [
		...server.map((s) => ({ kind: 'server', session: s, ref: s.client_id || s.id })),
		...pending.map((o) => ({ kind: 'pending', session: o.session, clientId: o.client_id, ref: o.client_id }))
	];
}

/** Übernehmen (auch nach Rückfrage „Ersetzen“). */
export async function applyTo(target, imp) {
	return target.kind === 'server' ? applyServer(target.session, imp) : applyPending(target.clientId, imp);
}

let running = null;
const listeners = new Set();
/** Benachrichtigung nach jedem Abgleich mit dem Ergebnis (für Seiten, die gerade eine Einheit zeigen). */
export const onHrImports = (f) => { listeners.add(f); return () => listeners.delete(f); };

/**
 * Offene Importe abgleichen: passende Einheit ohne Puls bzw. mit Health-Puls → übernehmen; Gurt-Puls → Rückfrage
 * (bleibt offen); mehrdeutig oder ohne Einheit → bleibt offen (höchstens 14 Tage, dann löscht der Server).
 * Liefert je Import { imp, info, state: 'applied'|'ask'|'ambiguous'|'unmatched'|'busy', target, hr }.
 * Begründung für das automatische Übernehmen (G): Der Nutzer hat den Import selbst ausgelöst.
 */
export function syncHrImports() {
	if (!running) running = doSync().finally(() => (running = null));
	return running;
}

async function doSync() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
	if (!pb.authStore.isValid) return [];
	const imports = await pendingImports();
	if (!imports.length) { listeners.forEach((f) => f([])); return []; }
	const candidates = await candidatesFor(imports);
	const out = [];
	for (const imp of imports) {
		const list = importSamples(imp);
		const info = { n: list.length, every: sampleStep(list), source: imp.source || '' };
		const pick = pickSession(imp, candidates);
		if (!pick) { out.push({ imp, info, state: 'unmatched' }); continue; }
		if (pick.ambiguous) { out.push({ imp, info, state: 'ambiguous' }); continue; }
		const target = pick.match;
		if (decide(target.session) === 'ask') { out.push({ imp, info, state: 'ask', target }); continue; }
		try {
			const hr = await applyTo(target, imp);
			if (hr && target.kind === 'server') Object.assign(target.session, hrFields(hr));
			if (hr && target.kind === 'pending') target.session = readOutbox().find((o) => o.client_id === target.clientId)?.session || target.session;
			out.push({ imp, info, state: hr ? 'applied' : 'unmatched', target, hr });
		} catch {
			out.push({ imp, info, state: 'busy', target });
		}
	}
	listeners.forEach((f) => f(out));
	return out;
}
