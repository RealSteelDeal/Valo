// Laufende Einheit geräteübergreifend (Entscheidung Lukas 14. 12. 2026, „Fließend mitnehmen“; Konzept
// docs/konzepte/einheit-geraete.md). Die Einheit bleibt zuerst auf dem Gerät (`tl-live`, offline zuerst); jede Änderung
// geht kurz danach an den Server (PUT /api/live mit dem zuletzt bekannten Stand `rev`), jedes Gerät holt beim Start,
// im Vordergrund, bei „online“ und alle 15 s während einer laufenden Einheit den Stand (GET /api/live).
//
// Abgleich: Entscheidung rein in `planSync` (liveMerge.js). Hat nur das andere Gerät geändert, gilt dessen Stand. Haben
// beide geändert (ohne Netz), wird gegen den letzten gemeinsamen Stand zusammengeführt; nur wenn beide dieselbe Übung
// bzw. denselben Abschluss-Wert verschieden geändert haben, fragt das Sheet (`liveSync.conflict`). Beendet (gespeichert
// bzw. verworfen) gilt immer: ein Gerät ohne eigene Eingaben seither verwirft still, sonst fragt es.
// Gerätegebunden bleibt `hr` (Pulsgurt-Aufzeichnung): geht nie an den Server, jedes Gerät behält seinen Wert.
//
// `tl-live-sync` (Kontodaten): { sid, rev, base (Stand bei rev, ohne `hr`), dirty, pending ({ wid, state } im Flug),
// ended (Kennungen, deren Ende noch an den Server muss), endRev ({ sid: rev } beim Beenden), endInfo ({ sid: { saved, at } },
// L-E21: gespeichert oder verworfen und wann; der Server merkt es sich mit dem Gerät in `lastEnd`), from ({ sid, device, at,
// mine }: wer den Stand zuletzt geschrieben hat, für „Zuletzt am iPhone · 16:03“ auf Start), gone (zuletzt hier
// beendete, höchstens 20), blocked (sid, die der Server als zu groß abgewiesen hat) }. Ohne Einwilligung A
// (uploadsHeld) und unter einem anderen Konto als `tl-owner` geht nichts an den Server.
import { pb } from './pb.js';
import { live, onLive, replaceLive, newSid } from './live.svelte.js';
import { uploadsHeld } from './consent.js';
import { planSync, mergeLive, same, deviceLabel, clockOf, DEVICE_ONLY } from './liveMerge.js';
import { transientError } from './safeSend.js';
import { storeQuiet } from './storage.js';

export const SYNC_KEY = 'tl-live-sync';
/** Wartezeit nach der letzten Änderung, bevor sie hochgeht (G: fasst schnelle Tipps zusammen). */
export const PUSH_DELAY_MS = 1500;
/** Abfrage während einer laufenden Einheit (G). */
export const POLL_MS = 15000;
const GONE_MAX = 20;

const empty = () => ({ sid: '', rev: 0, base: null, dirty: false, pending: null, ended: [], endRev: {}, endInfo: {}, gone: [], blocked: '' });

function readMeta() {
	try {
		const m = JSON.parse(localStorage.getItem(SYNC_KEY));
		if (!m || typeof m !== 'object') return empty();
		const list = (x) => (Array.isArray(x) ? x : []);
		const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
		return { ...empty(), ...m, ended: list(m.ended), gone: list(m.gone), endRev: obj(m.endRev), endInfo: obj(m.endInfo) };
	} catch { return empty(); }
}
function writeMeta(m) {
	return storeQuiet(SYNC_KEY, JSON.stringify(m));
}
const patchMeta = (p) => writeMeta({ ...readMeta(), ...p });

/** Zustand für die Oberfläche: offener Konflikt (Sheet) bzw. Hinweis, dass die Einheit anderswo gespeichert wurde. */
export const liveSync = $state({ conflict: null, endedElsewhere: null, snoozed: false, from: null });
try { liveSync.from = readMeta().from || null; } catch { /* ohne Speicher */ }
/** Wer den Stand zuletzt geschrieben hat (L-E21); `mine` = dieses Gerät. */
function setFrom(from) {
	liveSync.from = from;
	patchMeta({ from });
}

/**
 * Was von der laufenden Einheit noch nicht am Server ist: 'net' (wartet aufs Hochladen), 'conflict' (erst entscheiden),
 * 'blocked' (Server nimmt sie erst beim Speichern), 'hr' (nur der Puls vom Gurt, geht erst mit dem Speichern hoch),
 * 'ended' (hier beendet, der Server weiß es noch nicht), sonst ''.
 */
export function liveWaiting() {
	const m = readMeta();
	if (liveSync.conflict) return 'conflict';
	if (!live.s) return m.ended.length ? 'ended' : '';
	if (m.blocked && m.blocked === live.s.sid) return 'blocked';
	return m.sid !== live.s.sid || m.dirty || m.pending ? 'net' : live.s.hr?.on ? 'hr' : '';
}

export const ownDevice = () => (typeof navigator === 'undefined' ? '' : deviceLabel(navigator.userAgent, navigator.maxTouchPoints || 0));

const snap = (s) => (s == null ? null : JSON.parse(JSON.stringify(s)));
const rand = () => Math.random().toString(36).slice(2, 10) || 'w';
/** Stand ohne Gerätegebundenes, so wie er an den Server geht. */
function forServer(s) {
	const out = snap(s);
	if (out) for (const k of DEVICE_ONLY) delete out[k];
	return out;
}

let timer = null;
let chain = Promise.resolve();
let changeNo = 0;
let gone = null;

/** Empfänger, wenn die Einheit hier durch eine andere ersetzt bzw. anderswo beendet wird (Pulsgurt, Mitteilungen). */
export function onLiveGone(fn) {
	gone = fn;
}

/** Stand eines anderen Geräts übernehmen; Gerätegebundenes bleibt, solange es dieselbe Einheit ist. */
function apply(state) {
	const prev = live.s ? snap(live.s) : null;
	const next = state ? snap(state) : null;
	if (next && prev && prev.sid === next.sid) for (const k of DEVICE_ONLY) { if (prev[k] !== undefined) next[k] = prev[k]; }
	replaceLive(next);
	if (prev && (!next || next.sid !== prev.sid)) gone?.(prev);
}

function canSync() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
	if (!pb.authStore.isValid) return false;
	if (uploadsHeld()) return false;
	const uid = pb.authStore.record?.id;
	let owner = null, stored = true;
	try {
		owner = localStorage.getItem('tl-owner');
		stored = localStorage.getItem('tl-live') !== null;
	} catch { /* gesperrt */ }
	// Kontowechsel: der Speicher ist schon geleert, `live.s` des vorigen Kontos noch im Speicher der Seite
	if (live.s && !stored) return false;
	return !!uid && (!owner || owner === uid);
}

function changed() {
	if (!live.s) return;
	const m = readMeta();
	if (m.sid !== live.s.sid) Object.assign(m, { sid: live.s.sid, base: null });
	m.dirty = true;
	writeMeta(m);
	changeNo++;
	clearTimeout(timer);
	timer = setTimeout(() => syncLive(), PUSH_DELAY_MS);
}

function ended(sid, info = null) {
	const m = readMeta();
	if (sid && !m.ended.includes(sid)) {
		m.ended.push(sid);
		if (m.sid === sid && m.rev) m.endRev[sid] = m.rev;
		if (info) m.endInfo[sid] = { saved: !!info.saved, at: String(info.at || '') };
		m.gone = [...m.gone.filter((x) => x !== sid), sid].slice(-GONE_MAX);
	}
	if (!sid || m.sid === sid) Object.assign(m, { sid: '', base: null, dirty: false, pending: null });
	writeMeta(m);
	liveSync.conflict = null;
	clearTimeout(timer);
	syncLive();
}

onLive({ change: changed, end: ended });

/** Abgleich anstoßen (serialisiert); liefert ein Promise, das nie abweist. */
export function syncLive() {
	chain = chain.then(() => doSync().catch(() => {}));
	return chain;
}

const api = (method, path, body, opts = {}) => pb.send(path, { method, ...(body ? { body } : {}), requestKey: null, ...opts });
// keepalive: die Anfrage überlebt das Schließen bzw. Neuladen der Seite (Browser erlauben dabei höchstens 64 KB)
const KEEPALIVE_MAX = 60000;
const keepalive = (url, opts) => fetch(url, { ...opts, keepalive: true });

async function sendEnds() {
	for (const sid of [...readMeta().ended]) {
		const rev = readMeta().endRev[sid];
		const info = readMeta().endInfo[sid];
		try {
			await api('POST', '/api/live/end', { sid, ...(rev ? { rev } : {}), ...(info ? { device: ownDevice(), saved: info.saved, at: info.at } : {}) });
		} catch (e) {
			if (transientError(e)) return false;
		}
		const m = readMeta();
		m.ended = m.ended.filter((x) => x !== sid);
		delete m.endRev[sid];
		delete m.endInfo[sid];
		writeMeta(m);
	}
	return true;
}

async function doSync() {
	if (!canSync()) return;
	if (!(await sendEnds())) return;
	if (liveSync.conflict) return;
	const cur = await api('GET', '/api/live');
	await reconcile(cur, 0);
}

function adopt(cur) {
	apply(cur.state);
	patchMeta({ sid: cur.sid, rev: cur.rev, base: snap(cur.state), dirty: false, pending: null });
	setFrom(cur.state ? { sid: cur.sid, device: cur.device || '', at: cur.updated || '', mine: false } : null);
}

/** Stand am Server (`cur`) mit dem Gerät abgleichen; `depth` begrenzt Versuche nach einem 409. */
async function reconcile(cur, depth) {
	if (live.s && !live.s.sid) {
		live.s.sid = newSid(live.s.startedAt);
		replaceLive(live.s); // Kennung sofort speichern, sonst entstünde nach dem Neuladen eine neue
	}
	const plan = planSync(forServer(live.s), readMeta(), cur);
	if (plan.meta) patchMeta(plan.meta);
	switch (plan.do) {
		case 'adopt':
			adopt(cur);
			return;
		case 'drop': {
			const sid = live.s?.sid || '';
			apply(null);
			patchMeta({ sid: '', base: null, dirty: false, pending: null });
			// L-E21: Gerät, gespeichert/verworfen und Zeit vom beendenden Gerät, sonst der letzte Stand
			const le = cur.lastEnd && cur.lastEnd.sid === sid ? cur.lastEnd : null;
			liveSync.endedElsewhere = le ? { device: le.device, at: clockOf(le.at), saved: !!le.saved } : { device: cur.device, at: clockOf(cur.updated), saved: null };
			return;
		}
		case 'conflict':
			liveSync.conflict = { kind: plan.kind, cur, conflicts: plan.conflicts };
			return;
		case 'merged':
			apply(plan.state);
			setFrom({ sid: cur.sid, device: cur.device || '', at: cur.updated || '', mine: false });
			if (plan.meta.dirty) await push(cur.rev, depth);
			return;
		case 'push':
			patchMeta({ sid: live.s.sid, dirty: true });
			await push(cur.rev, depth);
	}
}

async function push(rev, depth, leaving = false) {
	if (!live.s) return;
	const state = forServer(live.s);
	if (readMeta().blocked === state.sid) return;
	const wid = rand();
	const no = changeNo;
	patchMeta({ sid: state.sid, pending: { wid, state } });
	try {
		const body = { sid: state.sid, base: rev, state, device: ownDevice(), wid };
		const opts = leaving && JSON.stringify(body).length <= KEEPALIVE_MAX ? { fetch: keepalive } : {};
		const res = await api('PUT', '/api/live', body, opts);
		patchMeta({ sid: state.sid, rev: res.rev, base: state, pending: null, dirty: no !== changeNo });
		setFrom({ sid: state.sid, device: ownDevice(), at: new Date().toISOString(), mine: true });
		if (no !== changeNo) { clearTimeout(timer); timer = setTimeout(() => syncLive(), PUSH_DELAY_MS); }
	} catch (e) {
		if (e?.status === 409) {
			patchMeta({ pending: null });
			const cur = e?.response?.current;
			if (cur && depth < 2) await reconcile(cur, depth + 1);
		} else if (e?.status === 400 || e?.status === 413) {
			// zu groß bzw. ungültig: diese Einheit nicht weiter hochladen (läuft hier normal weiter)
			patchMeta({ pending: null, blocked: state.sid });
		} else if (!transientError(e)) {
			patchMeta({ pending: null });
		}
	}
}

/**
 * Konflikt entscheiden. `both`: 'remote' | 'local' gewinnt an den strittigen Stellen. `ended`: 'remote' = hier
 * verwerfen, 'local' = als zweite Einheit behalten (neue Kennung). `other`: 'remote' = die andere fortsetzen (diese
 * hier endet), 'local' = diese behalten (die andere endet am Server).
 */
export async function resolveConflict(choice) {
	const c = liveSync.conflict;
	if (!c) return;
	liveSync.conflict = null;
	liveSync.snoozed = false;
	const { cur } = c;
	const m = readMeta();
	if (c.kind === 'ended') {
		if (choice === 'remote') { apply(null); patchMeta({ sid: '', base: null, dirty: false, pending: null }); return; }
		const s = snap(live.s);
		s.sid = newSid(new Date().toISOString());
		replaceLive(s);
		patchMeta({ sid: s.sid, rev: cur.rev, base: null, dirty: true, pending: null });
	} else if (c.kind === 'other') {
		if (choice === 'remote') {
			const mine = live.s?.sid;
			adopt(cur);
			if (mine) {
				const n = readMeta();
				n.ended = [...n.ended.filter((x) => x !== mine), mine];
				n.gone = [...n.gone.filter((x) => x !== mine), mine].slice(-GONE_MAX);
				writeMeta(n);
			}
			await syncLive();
			return;
		}
		patchMeta({ sid: live.s?.sid || '', rev: cur.rev, base: null, dirty: true, pending: null });
	} else {
		const base = m.sid === live.s?.sid ? m.base : null;
		const merged = mergeLive(base, forServer(live.s), snap(cur.state), { prefer: choice === 'remote' ? 'remote' : 'local' });
		apply(merged.state);
		patchMeta({ sid: cur.sid, rev: cur.rev, base: snap(cur.state), dirty: !same(merged.state, cur.state), pending: null });
		if (!readMeta().dirty) return;
	}
	// Direkt hochladen: ein neuer Abgleich sähe sonst denselben Konflikt noch einmal
	chain = chain.then(() => (canSync() ? push(cur.rev, 0) : null)).catch(() => {});
	await chain;
}

/** Sheet ohne Wahl geschlossen: erst beim nächsten Vordergrund bzw. Start erneut fragen. */
export function snoozeConflict() {
	liveSync.snoozed = true;
}

/** Vordergrund, „online“, Start: erneut abgleichen; ein zurückgestellter Konflikt wird neu bestimmt. */
export function wakeLive() {
	if (liveSync.snoozed) { liveSync.conflict = null; liveSync.snoozed = false; }
	return syncLive();
}

/**
 * Beim Verlassen in den Hintergrund: Wartendes sofort senden statt nach der Pause, ohne vorheriges Holen und mit
 * keepalive, damit Schließen oder Neuladen die Anfrage nicht abbricht. Ein veralteter Stand gibt 409; das klärt der
 * nächste Abgleich (verlorene Antwort über `pending`).
 */
export function flushLiveNow() {
	const m = readMeta();
	if (!m.dirty) return;
	clearTimeout(timer);
	if (!live.s || m.sid !== live.s.sid || m.ended.length || liveSync.conflict) { syncLive(); return; }
	chain = chain.then(() => (canSync() ? push(m.rev, 0, true) : null)).catch(() => {});
}
