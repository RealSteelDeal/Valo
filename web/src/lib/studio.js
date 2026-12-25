// Studio-Erkennung (Konzept studio-ios-p17.md 3.1; Lukas 25. 12. 2026: nur beim Öffnen der App, nie im Hintergrund).
// Die App vergleicht einen einmaligen Standort mit dem gemerkten Studio-Ort. Beides bleibt auf dem Gerät: kein
// Kontofeld, kein Server, keine Mitteilung, kein Export. Der Standort selbst wird nach der Entscheidung verworfen,
// andere Module sehen nur `inside | away | unknown`. Dieses Modul importiert weder `pb.js` noch `userField.js` (Test).
import { dayKey } from './dates.js';

const KEY = 'tl-studio';
const LATER = 'tl-studio-later';

// (G) Gestaltungsentscheidungen des Konzepts; wie genau iOS im Gebäude ortet, ist nicht belegt (Gerätetest).
export const RADIUS_M = 150;
export const MAX_ACCURACY_M = 200;
export const AWAY_GAP_M = 300;
export const SAVE_ACCURACY_M = 100;
export const CHECK_EVERY_MS = 5 * 60 * 1000;
export const ASK_AFTER_MIN = 20;
export const RECENT_END_MS = 2 * 60 * 60 * 1000;

const EARTH_M = 6371000;
const rad = (deg) => (deg * Math.PI) / 180;

/** Abstand zweier Punkte in Metern (Haversine, Kugel). */
export function distanceM(a, b) {
	const dLat = rad(b.lat - a.lat);
	const dLon = rad(b.lon - a.lon);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
	return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

const valid = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

/**
 * Im Studio, weg oder unklar? `unknown` ohne Ort, ohne Wert oder bei Genauigkeit über 200 m; `inside`, wenn der Punkt
 * selbst im ungünstigsten Fall der Messung höchstens 150 m entfernt sein kann; `away` erst jenseits von 450 m
 * (Abstand gegen Flattern); dazwischen `unknown`.
 */
export function placeState(place, fix) {
	if (!valid(place) || !valid(fix)) return 'unknown';
	const acc = Number(fix.accuracy);
	if (!Number.isFinite(acc) || acc < 0 || acc > MAX_ACCURACY_M) return 'unknown';
	const near = distanceM(place, fix) - acc;
	if (near <= RADIUS_M) return 'inside';
	if (near > RADIUS_M + AWAY_GAP_M) return 'away';
	return 'unknown';
}

const round4 = (v) => Math.round(v * 1e4) / 1e4;

/** Ort zum Merken aus einem Standort: auf 4 Nachkommastellen (≈ 11 m), nur bei Genauigkeit bis 100 m; sonst null. */
export function placeFrom(fix, now = new Date()) {
	if (!valid(fix) || !(fix.accuracy >= 0) || fix.accuracy > SAVE_ACCURACY_M) return null;
	return { v: 1, lat: round4(fix.lat), lon: round4(fix.lon), acc: Math.round(fix.accuracy), at: now.toISOString() };
}

function store() {
	try { return globalThis.localStorage ?? null; } catch { return null; }
}

/** Gespeicherter Stand: { on, place } – `place` null, solange kein Ort gemerkt ist. */
export function readStudio() {
	try {
		const o = JSON.parse(store()?.getItem(KEY)) || {};
		return { on: o.on === true, place: valid(o) ? { v: 1, lat: o.lat, lon: o.lon, acc: Number(o.acc) || 0, at: String(o.at || '') } : null };
	} catch { return { on: false, place: null }; }
}

function writeStudio({ on, place }) {
	try { store()?.setItem(KEY, JSON.stringify({ ...(place || { v: 1 }), on: !!on })); } catch { /* voll oder gesperrt */ }
}
export const setStudioOn = (on) => writeStudio({ ...readStudio(), on });
export const savePlace = (place) => writeStudio({ on: readStudio().on, place });
export const forgetPlace = () => writeStudio({ on: readStudio().on, place: null });

/** „Nicht jetzt“ auf der Karte „Im Studio?“ gilt für den heutigen Tag. */
export function dismissToday(now = new Date()) {
	try { store()?.setItem(LATER, dayKey(now)); } catch { /* voll oder gesperrt */ }
}
export function dismissedToday(now = new Date()) {
	try { return store()?.getItem(LATER) === dayKey(now); } catch { return false; }
}

/**
 * Hinweis auf Start (rein): '' | 'line' (Zeile „Studio erkannt“ in der Heute-Karte) | 'card' (Karte „Im Studio?“).
 * Nichts bei laufender Einheit, kurz nach einer Einheit (2 h), wenn heute schon erledigt ist oder die Einrichtung des
 * Plans Vorrang hat; ohne Termin heute nicht noch einmal nach „Nicht jetzt“.
 */
export function startHint({ state, running = false, lastEnd = 0, plannedToday = false, doneToday = false, setup = false, dismissed = false, now = Date.now() }) {
	if (state !== 'inside' || running || doneToday || setup) return '';
	if (lastEnd && now - lastEnd < RECENT_END_MS && now >= lastEnd) return '';
	if (plannedToday) return 'line';
	return dismissed ? '' : 'card';
}

/** In der Einheit einmal fragen (rein): weit weg vom Studio, Einheit läuft seit mindestens 20 min, noch nicht gefragt. */
export function shouldAskEnd({ state, ended = false, elapsedSec = 0, asked = false }) {
	return state === 'away' && !ended && !asked && elapsedSec >= ASK_AFTER_MIN * 60;
}

/** Angabe der Genauigkeit für die Texte: „± 35 m“. */
export const accuracyText = (m) => `±\u00a0${Math.round(m)}\u00a0m`;

/** Zeile unter dem Schalter (rein): Stand der Erkennung in einem Satz. `auth` wie `place.js` ihn meldet. */
export function studioStatus({ on, place, auth, precise = true, native = false }) {
	if (!on) return '';
	if (auth === 'denied') return 'Ortsfreigabe aus – Studio-Erkennung pausiert';
	if (native && auth === 'granted' && !precise) return 'Genauer Standort aus – die Erkennung braucht ihn';
	if (!place) return 'Noch kein Ort gemerkt';
	if (!native && auth !== 'granted') return 'In diesem Browser nicht automatisch möglich';
	const at = new Date(place.at);
	return Number.isFinite(at.getTime()) ? `Ort gemerkt am ${at.getDate()}.${at.getMonth() + 1}.` : 'Ort gemerkt';
}
