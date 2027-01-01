import { serverDate } from './dates.js';
import { pb } from './pb.js';
import { binSeries, seriesStats, rangesAvg, rememberSeenMax, STEP_SEC } from './hr.js';
import { partWindows } from './sections.js';
import { readOutbox, changePending, uploading } from './outbox.js';
import { isNative } from './platform.js';

// Puls aus Apple Health (Web-App): Ein iOS-Kurzbefehl schickt die Herzfrequenz-Messungen aus Health
// (geschrieben von Polar Flow) an /api/hr/import; der Server legt sie roh in hr_imports ab. Hier ordnet
// die App sie einer Einheit zu – Server-Einheit per Batch, wartende Einheit über die Outbox – und
// rechnet sie wie den Gurt-Puls in die 5-s-Reihe um. Ein vorhandener Gurt-Puls wird nie still ersetzt.
// Rein bis auf die Lade- und Schreibfunktionen unten.

export const SHORTCUT_NAME = 'Valo Puls';
/**
 * Fertiger Kurzbefehl als iCloud-Link (L-Z05): Lukas erstellt ihn am iPhone, mit Importfrage nach dem Schlüssel (der
 * geteilte Kurzbefehl enthält nie einen Schlüssel). Leer, solange es ihn nicht gibt – dann bleibt nur „selbst bauen“.
 * Nur https://www.icloud.com/shortcuts/… ist erlaubt (reine Navigation, lädt nichts in die App).
 */
export const SHORTCUT_ICLOUD_URL = '';
export const shortcutShareUrl = (url = SHORTCUT_ICLOUD_URL) => (/^https:\/\/www\.icloud\.com\/shortcuts\/[A-Za-z0-9]+$/.test(url) ? url : '');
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
const ms = (v) => (typeof v === 'number' ? v : +serverDate(v));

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
 * Passt der Import zur Einheit? Mindestens MIN_OVERLAP_SEC Überlappung, oder der Import liegt ganz in der Einheit
 * (auch ein einzelner Wert oder wenige Sekunden: Dann sieht der Nutzer an der Einheit, dass zu wenig ankommt).
 */
export function fits(imp, [start, end]) {
	const a = ms(imp?.from), b = ms(imp?.to);
	if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
	return overlapSec(imp, [start, end]) >= MIN_OVERLAP_SEC || (a >= start && b <= end && end > start);
}

/**
 * Passende Einheiten eines Imports: jede, zu der er passt (fits) – ein Lauf über zwei Einheiten bedient beide, jede
 * mit ihrem eigenen Fenster. Überschneiden sich zwei passende Einheiten im Bereich des Imports um mindestens
 * MIN_OVERLAP_SEC (doppelt erfasst), ist unklar, wem der Puls gehört: { ambiguous: true }, nichts automatisch.
 * Sonst { matches: [...] } (leer = keine Einheit).
 */
export function matchSessions(imp, candidates) {
	const hits = candidates.map((c) => ({ c, win: sessionWindow(c.session) })).filter((h) => fits(imp, h.win));
	for (let i = 0; i < hits.length; i++) {
		for (let j = i + 1; j < hits.length; j++) {
			const both = [Math.max(hits[i].win[0], hits[j].win[0]), Math.min(hits[i].win[1], hits[j].win[1])];
			if (both[1] - both[0] >= MIN_OVERLAP_SEC * 1000 && overlapSec(imp, both) >= MIN_OVERLAP_SEC) return { ambiguous: true };
		}
	}
	return { matches: hits.map((h) => h.c) };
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
	// imp/upd: welcher Import-Stand schon übernommen ist (ein offen gebliebener Import wird nicht erneut geschrieben).
	const meta = { n: inside.length, every: sampleStep(inside), filled, source: String(imp?.source || '').slice(0, 100), imp: String(imp?.id || ''), upd: String(imp?.updated || '') };
	return { series: { ...series, meta }, avg: st.avg, max: st.max };
}

/** Hat die Einheit diesen Import-Stand schon übernommen? */
export const servedBy = (session, imp) => {
	const m = session?.hr_source === 'health' ? session?.hr_series?.meta : null;
	return !!m && !!imp?.id && m.imp === imp.id && (m.upd || '') === String(imp.updated || '');
};

/**
 * Cardio-Teile, deren Ø aus einem Health-Import stammt: deren Wert steht in meta.parts (beim Übernehmen gemerkt).
 * Über den Wert statt über eine ID, weil wartende Einheiten noch keine IDs haben und der Upload neue vergibt; ein
 * selbst geänderter Wert passt nicht mehr und bleibt. Liefert die Indizes.
 */
export function importedParts(cardio, meta) {
	const pool = [...(Array.isArray(meta?.parts) ? meta.parts : [])].map(Number);
	const out = [];
	(cardio || []).forEach((c, i) => {
		const v = Number(c?.avg_hr) || 0;
		const k = v > 0 ? pool.indexOf(v) : -1;
		if (k >= 0) { out.push(i); pool.splice(k, 1); }
	});
	return out;
}

const roleOf = (c) => (['warm', 'main', 'cool'].includes(c?.role) ? c.role : c?.phase === 'aufwaermen' ? 'warm' : 'main');

/**
 * Ø Puls je Cardio-Teil ohne eigenen Wert (avg_hr 0) und je Teil, dessen Wert aus einem früheren Import stammt
 * (`imported`, Indizes): Fenster nach Rolle wie beim Gurt ohne Timer-Laufzeiten (Aufwärmen am Anfang, Cool-down am
 * Ende, Hauptteile davor). Liefert { [Index]: Ø }; ein früher importierter Teil ohne neue Messung bekommt 0.
 */
export function cardioAvg(series, cardio, totalSec, imported = []) {
	const parts = (cardio || []).map((c, i) => ({ id: i, role: roleOf(c), minutes: Number(c.minutes) || 0 }));
	const win = partWindows(parts, totalSec);
	const redo = new Set(imported);
	const out = {};
	(cardio || []).forEach((c, i) => {
		if (Number(c.avg_hr) > 0 && !redo.has(i)) return;
		const avg = win[i] ? rangesAvg(series, [win[i]]) : null;
		if (avg) out[i] = avg;
		else if (redo.has(i)) out[i] = 0;
	});
	return out;
}

/** Ø je Teil übernehmen und in meta.parts merken, welche Werte aus dem Import stammen (für „Puls entfernen“). */
function withParts(hr, avgs) {
	hr.series.meta.parts = Object.values(avgs).filter((v) => v > 0);
	return hr;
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
	return every ? `${count} · Abstand ${every}\u00a0s` : count;
}

/** Hinweis, wenn für die Einheit nichts angekommen ist. Der Grund ist offen (am Gerät nicht getestet). */
export const NO_HR_TEXT = 'Noch kein Puls in Apple Health. Vielleicht hat Polar Flow ihn noch nicht übertragen – in ein paar Minuten noch einmal versuchen.';

/**
 * Was im Zeitraum des Knopfs angekommen, aber keiner Einheit zugeordnet ist (zu kurz, daneben oder mehrdeutig):
 * Anzahl und Abstand zeigen, ob die Kette trägt. Liefert '' ohne solche Importe.
 */
export function nearbyText(list, session) {
	if (!session || !Array.isArray(list)) return '';
	const [start, end] = sessionWindow(session);
	const win = [start - WINDOW_BEFORE_MIN * 60000, end + WINDOW_AFTER_MIN * 60000];
	const done = new Set(list.filter((r) => r.state === 'applied' || r.dropped).map((r) => r.imp?.id));
	const seen = new Set();
	const near = list.filter((r) => {
		if ((r.state !== 'unmatched' && r.state !== 'ambiguous') || !r.imp || done.has(r.imp.id) || seen.has(r.imp.id)) return false;
		seen.add(r.imp.id);
		return overlapSec(r.imp, win) > 0 || fits(r.imp, win);
	});
	if (!near.length) return '';
	const n = near.reduce((a, r) => a + (r.info?.n || 0), 0);
	const every = near.length === 1 ? near[0].info?.every : 0;
	const why = near.some((r) => r.state === 'ambiguous') ? 'passt zu mehreren Einheiten' : 'zu wenig oder außerhalb der Einheit für eine Zuordnung';
	return `Angekommen: ${importInfo({ n, every })} – ${why}. Mehr dazu in den Einstellungen unter „${pulseTitle()}“, Abschnitt „Offene Puls-Importe“.`;
}

// ---------- Schlüssel (Status als Cache für die Knöpfe; der Schlüssel selbst wird nie gespeichert) ----------

export function readKeyStatus() {
	try { return JSON.parse(localStorage.getItem(KEY_CACHE)) || { exists: false }; } catch { return { exists: false }; }
}
function writeKeyStatus(v) {
	try { localStorage.setItem(KEY_CACHE, JSON.stringify({ exists: !!v.exists, created: v.created || '', last_used: v.last_used || '' })); } catch { /* voll */ }
}
/** Name der Zeile und Seite in den Einstellungen: Den Gurt gibt es nur in der iPhone-App, im Browser steht dort nur der Import. */
export const pulseTitle = () => (isNative() ? 'Pulsgurt und Health' : 'Puls aus Apple Health');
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

/**
 * Server-Einheit: Einheit und Cardio-Teile in einem Batch. Den Import löscht der Abgleich, sobald alle passenden
 * Einheiten bedient sind (eigene Anfrage nach dem Batch: Scheitert er, bleibt der Import für den nächsten Versuch).
 */
export async function applyServer(session, imp) {
	const win = sessionWindow(session);
	const health = session.hr_source === 'health';
	const hr = buildHr(imp, win, health ? session.hr_series : null);
	if (!hr) return null;
	const cardio = await pb.collection('cardio_logs').getFullList({ filter: pb.filter('session = {:id}', { id: session.id }) });
	const mine = cardio.filter((c) => c.session === session.id);
	const avgs = cardioAvg(hr.series, mine, (win[1] - win[0]) / 1000, health ? importedParts(mine, session.hr_series?.meta) : []);
	withParts(hr, avgs);
	const batch = pb.createBatch();
	batch.collection('sessions').update(session.id, hrFields(hr));
	for (const [i, avg] of Object.entries(avgs)) if (Number(mine[i].avg_hr) !== avg) batch.collection('cardio_logs').update(mine[i].id, { avg_hr: avg });
	await batch.send();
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
		const health = entry.session.hr_source === 'health';
		hr = buildHr(imp, win, health ? entry.session.hr_series : null);
		if (!hr) return entry;
		const avgs = cardioAvg(hr.series, entry.cardio, (win[1] - win[0]) / 1000, health ? importedParts(entry.cardio, entry.session.hr_series?.meta) : []);
		withParts(hr, avgs);
		return { ...entry, session: { ...entry.session, ...hrFields(hr) }, cardio: entry.cardio.map((c, i) => (i in avgs ? { ...c, avg_hr: avgs[i] } : c)) };
	});
	if (!hr) return null;
	rememberSeenMax(hr.max);
	return hr;
}

/**
 * Importierten Puls entfernen (falsche Zuordnung): Einheit zurücksetzen und die Ø je Cardio-Teil, die aus dem Import
 * stammen, auf 0 – Server-Einheit in einem Batch, wartende im Outbox-Eintrag. Selbst eingetragene Werte bleiben.
 */
export async function clearServer(session) {
	const cardio = (await pb.collection('cardio_logs').getFullList({ filter: pb.filter('session = {:id}', { id: session.id }) })).filter((c) => c.session === session.id);
	const batch = pb.createBatch();
	batch.collection('sessions').update(session.id, HR_CLEARED);
	for (const i of importedParts(cardio, session.hr_series?.meta)) batch.collection('cardio_logs').update(cardio[i].id, { avg_hr: 0 });
	await batch.send();
}
export function clearPending(clientId) {
	changePending(clientId, (entry) => {
		const drop = new Set(importedParts(entry.cardio, entry.session.hr_series?.meta));
		return { ...entry, session: { ...entry.session, ...HR_CLEARED }, cardio: entry.cardio.map((c, i) => (drop.has(i) ? { ...c, avg_hr: 0 } : c)) };
	});
}

/** Einheiten, die für die Importe in Frage kommen: Server (ab 6 h vor dem ältesten Import) und Outbox. */
async function candidatesFor(imports) {
	const earliest = Math.min(...imports.map((i) => ms(i.from)).filter(Number.isFinite)); // ein unlesbarer bräche sonst alle ab
	if (!Number.isFinite(earliest)) return [];
	const since = new Date(earliest - 6 * 3600 * 1000).toISOString().replace('T', ' ');
	const server = await pb.collection('sessions').getFullList({
		filter: pb.filter('started >= {:t}', { t: since }),
		fields: 'id,started,ended,duration_min,hr_avg,hr_max,hr_source,hr_series,client_id'
	});
	const onServer = new Set(server.map((s) => s.client_id).filter(Boolean));
	const pending = readOutbox().filter((o) => !onServer.has(o.client_id));
	return [
		...server.map((s) => ({ kind: 'server', session: s, ref: s.client_id || s.id })),
		...pending.map((o) => ({ kind: 'pending', session: o.session, clientId: o.client_id, ref: o.client_id }))
	];
}

/** Übernehmen (auch nach Rückfrage „Ersetzen“). Den Import löscht danach syncHrImports, wenn alles bedient ist. */
export async function applyTo(target, imp) {
	return target.kind === 'server' ? applyServer(target.session, imp) : applyPending(target.clientId, imp);
}

/**
 * Offene Importe aus dem Ergebnis von syncHrImports: je Import eine Zeile, die noch nicht übernommen bzw. gelöscht ist.
 * Betrifft ein Import mehrere Einheiten, gewinnt eine Rückfrage bzw. ein laufender Upload als Grund.
 */
export function openImports(list = []) {
	const rows = new Map();
	for (const r of list) {
		if (r.dropped || r.state === 'applied' || (rows.has(r.imp.id) && !['ask', 'busy'].includes(r.state))) continue;
		rows.set(r.imp.id, { id: r.imp.id, from: r.imp.from, to: r.imp.to, info: r.info, state: r.state });
	}
	return [...rows.values()];
}

let running = null;
const listeners = new Set();
/** Benachrichtigung nach jedem Abgleich mit dem Ergebnis (für Seiten, die gerade eine Einheit zeigen). */
export const onHrImports = (f) => { listeners.add(f); return () => listeners.delete(f); };

/**
 * Offene Importe abgleichen: Jede passende Einheit ohne Puls bzw. mit Health-Puls wird bedient; Gurt-Puls → Rückfrage
 * (bleibt offen); mehrdeutig oder ohne Einheit → bleibt offen (höchstens 14 Tage, dann löscht der Server). Gelöscht
 * wird ein Import erst, wenn keine passende Einheit mehr offen ist (Rückfrage oder Upload läuft).
 * Liefert je Import und Einheit { imp, info, state: 'applied'|'ask'|'busy'|'unmatched', target, hr, dropped } bzw. je
 * Import ohne Einheit { imp, info, state: 'ambiguous'|'unmatched' }; `dropped` = Import danach gelöscht.
 * Begründung für das automatische Übernehmen (G): Der Nutzer hat den Import selbst ausgelöst.
 */
export function syncHrImports() {
	if (!running) running = doSync().finally(() => (running = null));
	return running;
}

async function doSync() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
	if (!pb.authStore.isValid) return [];
	// Während eines Uploads wären wartende Einheiten gesperrt ('busy') bzw. schon weg: erst abwarten.
	await Promise.resolve(uploading()).catch(() => {});
	const imports = await pendingImports();
	if (!imports.length) { listeners.forEach((f) => f([])); return []; }
	const candidates = await candidatesFor(imports);
	const out = [];
	for (const imp of imports) {
		const list = importSamples(imp);
		const info = { n: list.length, every: sampleStep(list), source: imp.source || '' };
		const pick = matchSessions(imp, candidates);
		if (pick.ambiguous) { out.push({ imp, info, state: 'ambiguous' }); continue; }
		if (!pick.matches.length) { out.push({ imp, info, state: 'unmatched' }); continue; }
		let open = false, applied = false;
		const first = out.length;
		for (const target of pick.matches) {
			if (decide(target.session) === 'ask') { out.push({ imp, info, state: 'ask', target }); open = true; continue; }
			if (servedBy(target.session, imp)) {
				out.push({ imp, info, state: 'applied', target, hr: { avg: target.session.hr_avg, max: target.session.hr_max } });
				applied = true;
				continue;
			}
			try {
				const hr = await applyTo(target, imp);
				if (hr && target.kind === 'server') Object.assign(target.session, hrFields(hr));
				if (hr && target.kind === 'pending') target.session = readOutbox().find((o) => o.client_id === target.clientId)?.session || target.session;
				out.push({ imp, info, state: hr ? 'applied' : 'unmatched', target, hr });
				applied ||= !!hr;
			} catch {
				out.push({ imp, info, state: 'busy', target });
				open = true;
			}
		}
		if (applied && !open) {
			try {
				await dropImport(imp.id);
				for (const r of out.slice(first)) r.dropped = true;
			} catch { /* nächster Abgleich */ }
		}
	}
	listeners.forEach((f) => f(out));
	return out;
}
