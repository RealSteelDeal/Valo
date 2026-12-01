import { isNative } from './platform.js';

// Studio-Erkennung (iPhone-App, natives Modul „Gym“: GymMonitor.swift/GymPlugin.swift).
// Ankommen: Hinweis + Startvorschlag in der App. Verlassen während einer Einheit: die Zeit
// endet beim Verlassen, die Abschlussfragen erscheinen; „Weitermachen“ hebt das auf.

export const DEFAULT_GYM = { name: 'MyGym Radstadt', radius: 150 };
export const PROMPT_HOURS = 3;
const DISMISSED = 'tl-gym-dismissed';

let native = null;
async function plugin() {
	if (globalThis.__tlGym) return globalThis.__tlGym;
	if (!isNative()) return null;
	if (!native) {
		const { registerPlugin } = await import('@capacitor/core');
		native = registerPlugin('Gym');
	}
	return native;
}

export const gymSupported = () => !!globalThis.__tlGym || isNative();

export async function gymStatus() {
	const p = await plugin();
	if (!p) return null;
	const st = await p.status();
	return { auth: st.auth, monitoring: !!st.monitoring, gym: st.gym || null, events: st.events || [] };
}

/** Aktuellen Standort als Studio merken (nur sinnvoll vor Ort). */
export async function saveGymHere({ name = DEFAULT_GYM.name, radius = DEFAULT_GYM.radius } = {}) {
	const p = await plugin();
	const loc = await p.locate();
	if (loc.accuracy > 150) throw new Error(`Standort zu ungenau (±${Math.round(loc.accuracy)} m). Kurz warten und erneut versuchen, am besten im Studio.`);
	await p.setGym({ lat: loc.lat, lon: loc.lon, radius, name });
	await p.requestAlways();
	return loc;
}

export async function updateGym(gym) {
	const p = await plugin();
	await p.setGym(gym);
}

export async function clearGym() { await (await plugin())?.clearGym(); }
export async function requestAlways() { await (await plugin())?.requestAlways(); }
export async function setSessionActive(active) { await (await plugin())?.setSessionActive({ active }).catch(() => {}); }

export async function onGymEvent(fn) {
	const p = await plugin();
	if (!p) return () => {};
	const sub = await p.addListener('gym', fn);
	return () => sub.remove();
}

const lastOf = (events, kind) => [...events].reverse().find((e) => e.kind === kind) || null;

/**
 * Soll die laufende Einheit wegen Verlassen des Studios enden? Liefert den Zeitpunkt (ms) oder null.
 * Nur wenn das letzte Ereignis ein Verlassen nach dem Start ist (wieder betreten = weiter trainieren).
 */
export function exitEnd(events, live) {
	if (!live || live.ended) return null;
	const last = events.at(-1);
	const started = Date.parse(live.startedAt);
	if (last?.kind !== 'exit' || !(last.t > started)) return null;
	if (live.autoEndDismissed && live.autoEndDismissed >= last.t) return null;
	return last.t;
}

/** Startvorschlag: im Studio angekommen (letzte 3 h, noch nicht wieder gegangen), keine laufende Einheit, nicht weggeklickt. */
export function startPrompt(events, live, now = Date.now(), dismissed = readDismissed()) {
	if (live) return null;
	const enter = lastOf(events, 'enter');
	const exit = lastOf(events, 'exit');
	if (!enter || now - enter.t > PROMPT_HOURS * 3600000) return null;
	if (exit && exit.t > enter.t) return null;
	if (dismissed >= enter.t) return null;
	return enter;
}

function readDismissed() {
	try { return Number(localStorage.getItem(DISMISSED)) || 0; } catch { return 0; }
}
export function dismissPrompt(t) {
	try { localStorage.setItem(DISMISSED, String(t)); } catch { /* voll */ }
}
