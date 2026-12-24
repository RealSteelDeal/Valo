import { isNative } from './platform.js';
import { NATIVE_APP_NAME } from './brand.js';
import { ageOf } from './energy.js';

// Puls vom Brustgurt. Messen und Aufzeichnen macht das native Modul „HeartRate“ (iPhone-App,
// web/ios/App/App/HeartRatePlugin.swift); hier: Gerät merken, Aufzeichnung auswerten, Zonen.
//
// Zonen (nur Orientierung, entscheidend ist der Sprechtest: in Zone 2 ganze Sätze sprechen können):
// • HFmax nach Tanaka et al. 2001 (J Am Coll Cardiol 37:153–156): 208 − 0,7 × Alter, Streuung ≈ ±11/min.
//   Misst der Gurt in einer Einheit mehr (5-s-Mittel), gilt der gemessene Wert. Eigene Angabe hat Vorrang.
// • Zone 2 = „moderat“ nach ACSM: 40–59 % der Herzfrequenzreserve (Karvonen), ohne Ruhepuls 64–76 % HFmax.
//   Diese Bereiche stammen aus Sekundärquellen, die ACSM-Leitlinien selbst sind nicht am Original geprüft.

export const STEP_SEC = 5;
const DEVICE = 'tl-hr-device';
const SEEN = 'tl-hr-seen';

export const hrSupported = () => !!globalThis.__tlHeartRate || isNative();

let native = null;
async function plugin() {
	if (globalThis.__tlHeartRate) return globalThis.__tlHeartRate;
	if (!isNative()) return null;
	if (!native) {
		const { registerPlugin } = await import('@capacitor/core');
		native = registerPlugin('HeartRate');
	}
	return native;
}

export function savedDevice() {
	try { return JSON.parse(localStorage.getItem(DEVICE)) || null; } catch { return null; }
}
export function saveDevice(d) {
	try { d ? localStorage.setItem(DEVICE, JSON.stringify({ id: d.id, name: d.name })) : localStorage.removeItem(DEVICE); } catch { /* voll */ }
}

/** Höchster gemessener Puls (5-s-Mittel) aller Einheiten, lokal gemerkt. */
// Obergrenze wie die eigene HFmax im Profil (profile.js): ein Messfehler des Gurts hebt die HFmax nicht dauerhaft (LOG1-08)
const SEEN_LIMIT = 230;
export function seenMax() {
	try {
		const v = Number(localStorage.getItem(SEEN)) || 0;
		return v > SEEN_LIMIT ? 0 : v;
	} catch { return 0; }
}
export function rememberSeenMax(v) {
	if (!(v > seenMax()) || v > SEEN_LIMIT) return;
	try { localStorage.setItem(SEEN, String(Math.round(v))); } catch { /* voll */ }
}

export async function scan(seconds = 8) {
	const p = await plugin();
	if (!p) return [];
	const { devices } = await p.scan({ seconds });
	return (devices || []).sort((a, b) => a.name.localeCompare(b.name));
}

/** Mit dem Gurt verbinden; wartet auf das native Modul und gibt dessen Fehler weiter (z. B. kaputte Geräte-ID). */
export async function connect(id) {
	const p = await plugin();
	if (p) await p.connect({ id });
}
export async function disconnect() { await (await plugin())?.disconnect(); }

/** Listener für Live-Werte ({ bpm, t }) und Verbindungsstatus ({ state, name }); liefert Abmelde-Funktion. */
export async function listen({ onHr, onStatus }) {
	const p = await plugin();
	if (!p) return () => {};
	const subs = await Promise.all([
		onHr && p.addListener('hr', onHr),
		onStatus && p.addListener('status', onStatus)
	]);
	return () => subs.forEach((s) => s?.remove());
}

/**
 * Gurt-Status des nativen Moduls → Text und Aktion für Einheit und Ruhepuls-Messung.
 * action: 'retry' = noch einmal suchen/verbinden (connect, Knopftext `label`), 'settings' = iOS-Einstellungen öffnen, null = keine.
 * tone: 'ok' verbunden, 'wait' läuft gerade, 'problem' braucht etwas von dir.
 */
export function beltStatus(state) {
	// Noch kein Status gemeldet: gleich nach dem Start, das Modul verbindet gerade.
	return Object.hasOwn(BELT, state) ? BELT[state] : state ? BELT.disconnected : BELT.connecting;
}
const BELT = {
	connected: { text: 'Verbunden', action: null, tone: 'ok' },
	searching: { text: 'Gurt wird gesucht …', action: null, tone: 'wait' },
	connecting: { text: 'Verbinde …', action: null, tone: 'wait' },
	notFound: { text: 'Nicht gefunden – Gurt anlegen (Hautkontakt), dann erneut suchen.', action: 'retry', label: 'Erneut suchen', tone: 'problem' },
	// Auch nach gescheitertem Einrichten der Messwerte: „Neu verbinden“ baut die Verbindung neu auf (HeartRateRecorder.connect).
	noData: { text: 'Verbunden, aber keine Werte – sitzt der Gurt mit feuchten Elektroden auf der Haut? Sonst neu verbinden.', action: 'retry', label: 'Neu verbinden', tone: 'problem' },
	off: { text: 'Bluetooth ist aus – einschalten, danach verbindet die App von selbst.', action: null, tone: 'problem' },
	unauthorized: { text: `Bluetooth nicht erlaubt – in den iOS-Einstellungen für ${NATIVE_APP_NAME} erlauben.`, action: 'settings', tone: 'problem' },
	unsupported: { text: 'Dieses Gerät hat kein Bluetooth.', action: null, tone: 'problem' },
	disconnected: { text: 'Nicht verbunden.', action: 'retry', label: 'Erneut suchen', tone: 'problem' }
};
export const BELT_STATES = Object.keys(BELT);

/**
 * Fehler beim Start der Aufzeichnung → deutscher Text; relink = nur neu koppeln hilft (Einstellungen → Pulsgurt).
 * badId: gespeicherte Geräte-ID unbrauchbar; nach dem zweiten erfolglosen Versuch gilt dasselbe für Unbekanntes.
 */
export function startErrorOf(e, tries = 1) {
	if (e?.code === 'badId') return { text: 'Die gespeicherte Kennung des Gurts ist ungültig.', relink: true };
	// Capacitor: Modul fehlt in diesem App-Stand (Meldung englisch); dann hilft nur ein App-Update.
	if (e?.code === 'UNIMPLEMENTED' || e?.code === 'UNAVAILABLE') return { text: 'Diese App-Version kann den Gurt nicht ansprechen – App aktualisieren.', relink: false };
	// Eigene (deutsche) Fehler der App und des nativen Moduls kommen als schlichter Error durch; Meldungen des Browsers
	// (Web Bluetooth: DOMException wie „User cancelled the requestDevice() chooser.“) sind englisch und bleiben weg (G-T22)
	const own = e instanceof Error && e.name === 'Error' && e.message ? e.message : '';
	return { text: own ? `Aufzeichnung startet nicht: ${own}` : 'Aufzeichnung startet nicht. Gurt anfeuchten, anlegen und noch einmal versuchen.', relink: tries >= 2 };
}

let system = null;
/** Seite dieser App in den iOS-Einstellungen öffnen (natives Modul „System“, nur in der iPhone-App). */
export async function openSettings() {
	if (globalThis.__tlSystem) return globalThis.__tlSystem.openSettings();
	if (!isNative()) return;
	if (!system) {
		const { registerPlugin } = await import('@capacitor/core');
		system = registerPlugin('System');
	}
	await system.openSettings();
}

export async function status() {
	const p = await plugin();
	return p ? p.status() : { state: 'unsupported', recording: false, count: 0 };
}

/**
 * Aktueller Gurt-Status für eine gerade geöffnete Anzeige (ein schon verbundener Gurt oder ausgeschaltetes
 * Bluetooth meldet keinen Wechsel mehr). 'disconnected' heißt hier nur „noch nicht verbunden“: Das folgende
 * bzw. laufende connect meldet sich selbst, sonst stünde kurz „Nicht verbunden“ da. '' = nichts Neues.
 */
export async function knownState() {
	try {
		const st = (await status())?.state || '';
		return st === 'disconnected' ? '' : st;
	} catch { return ''; }
}

/** Aufzeichnung beginnen (resume: laufende nach Neuladen fortsetzen) und mit dem gemerkten Gurt verbinden. */
export async function startRecording(resume = false) {
	const p = await plugin();
	const d = savedDevice();
	if (!p || !d) return false;
	await p.startRecording({ resume });
	await p.connect({ id: d.id });
	return true;
}

/** Wie `samples()`, aber höchstens `ms` lang: ein hängendes Puls-Modul hält „Einheit speichern“ nicht auf (EINHEIT-04). */
export function samplesWithin(ms = 3000, read = samples) {
	let timer;
	const late = new Promise((resolve) => { timer = setTimeout(() => resolve([]), ms); });
	return Promise.race([Promise.resolve().then(read).catch(() => []), late]).finally(() => clearTimeout(timer));
}

export async function samples() {
	const p = await plugin();
	return p ? toSamples(await p.getSamples({ since: 0 })) : [];
}

/** Aufzeichnung beenden, Gurt trennen; liefert alle Messwerte. */
export async function stopRecording() {
	const p = await plugin();
	if (!p) return [];
	const raw = await p.stopRecording();
	await p.disconnect().catch(() => {});
	return toSamples(raw);
}

/**
 * Verwaiste Aufzeichnung beenden (SW-20): Die native Seite setzt eine Aufzeichnung nach jedem App-Start fort, solange
 * ihre Datei es sagt. Kennt das Gerät keine laufende Einheit mit Puls mehr (`hasHr` liefert false), zeichnete der Gurt
 * sonst bei jedem Start weiter auf. Nur mit gemerktem Gurt. → true, wenn etwas beendet wurde.
 */
export async function stopOrphanRecording(hasHr) {
	// Ohne gemerkten Gurt gab es nie eine Aufzeichnung: das Modul gar nicht erst laden
	if (hasHr() || !savedDevice()) return false;
	const st = await status().catch(() => null);
	if (!st?.recording || hasHr()) return false;
	await stopRecording().catch(() => {});
	return true;
}

const toSamples = (raw) => (raw?.t || []).map((t, i) => ({ t, bpm: raw.bpm[i] }));

/** Messwerte → { step, bpm: [Mittel je 5 s ab startMs, null = keine Messung] } bis endMs. */
export function binSeries(list, startMs, endMs, step = STEP_SEC) {
	const n = Math.max(0, Math.ceil((endMs - startMs) / 1000 / step));
	const sum = new Array(n).fill(0);
	const cnt = new Array(n).fill(0);
	for (const { t, bpm } of list) {
		const i = Math.floor((t - startMs) / 1000 / step);
		if (i < 0 || i >= n || !(bpm > 0)) continue;
		sum[i] += bpm;
		cnt[i]++;
	}
	let last = n;
	while (last > 0 && !cnt[last - 1]) last--;
	return { step, bpm: sum.slice(0, last).map((v, i) => (cnt[i] ? Math.round(v / cnt[i]) : null)) };
}

/** Ø und Max einer Reihe im Zeitraum [fromSec, toSec); null ohne Messwerte. */
export function seriesStats(series, fromSec = 0, toSec = Infinity) {
	const bpm = series?.bpm || [];
	const step = series?.step || STEP_SEC;
	let sum = 0, n = 0, max = 0;
	for (let i = Math.max(0, Math.floor(fromSec / step)); i < bpm.length && i * step < toSec; i++) {
		const v = bpm[i];
		if (!(v > 0)) continue;
		sum += v; n++;
		if (v > max) max = v;
	}
	return n ? { avg: Math.round(sum / n), max, seconds: n * step } : null;
}

/** Ø über mehrere Zeiträume (z. B. alle Läufe eines Timers). */
export function rangesAvg(series, ranges) {
	let sum = 0, n = 0;
	for (const [from, to] of ranges) {
		const st = seriesStats(series, from, to);
		if (st) { sum += st.avg * st.seconds; n += st.seconds; }
	}
	return n ? Math.round(sum / n) : null;
}

export const tanakaMax = (age) => Math.round(208 - 0.7 * age);

/**
 * HFmax und Zone 2. profile: { birth_year, hr_rest?, hr_max? }; seen = höchster gemessener Wert.
 * Liefert null ohne Alter und ohne eigene HFmax.
 */
export function hrZones(profile, seen = 0, now = new Date()) {
	const age = ageOf(Number(profile?.birth_year) || null, now);
	const own = Number(profile?.hr_max) || 0;
	const est = age >= 18 ? tanakaMax(age) : 0;
	if (!own && !est) return null;
	const max = own || Math.max(est, Math.round(seen) || 0);
	const source = own ? 'eigene Angabe' : seen > est ? 'gemessen' : 'geschätzt (Tanaka)';
	const rest = Number(profile?.hr_rest) || 0;
	const z2 = rest && rest < max
		? [Math.round(rest + 0.4 * (max - rest)), Math.round(rest + 0.59 * (max - rest))]
		: [Math.round(0.64 * max), Math.round(0.76 * max)];
	return { max, source, rest, z2, method: rest ? 'Herzfrequenzreserve' : '% HFmax' };
}

/** 'below' | 'z2' | 'above' */
export const zoneOf = (bpm, zones) => (!zones || !(bpm > 0) ? '' : bpm < zones.z2[0] ? 'below' : bpm > zones.z2[1] ? 'above' : 'z2');

/** Minuten unter, in und über Zone 2. */
export function zoneMinutes(series, zones) {
	const out = { below: 0, z2: 0, above: 0 };
	if (!zones || !series?.bpm) return out;
	for (const v of series.bpm) { const z = zoneOf(v, zones); if (z) out[z] += series.step / 60; }
	for (const k in out) out[k] = Math.round(out[k]);
	return out;
}

/** Ruhepuls aus Live-Werten: niedrigstes gleitendes 30-s-Mittel; Fenster nach einer Lücke (unter 20 s Messzeit) zählen nicht. */
export function restingFrom(list, windowMs = 30000) {
	let best = null;
	let j = 0, sum = 0;
	for (let i = 0; i < list.length; i++) {
		sum += list[i].bpm;
		while (list[i].t - list[j].t > windowMs) sum -= list[j++].bpm;
		if (list[i].t - list[0].t >= windowMs && list[i].t - list[j].t >= windowMs * (2 / 3)) {
			const avg = sum / (i - j + 1);
			if (best === null || avg < best) best = avg;
		}
	}
	return best === null ? null : Math.round(best);
}
