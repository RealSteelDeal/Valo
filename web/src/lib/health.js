import { serverDate } from './dates.js';
import { isNative, nativePlugin } from './platform.js';
import { NATIVE_APP_NAME } from './brand.js';
import { sessionEnergy } from './energy.js';

// Apple Health (iPhone-App, natives Modul „Health“ in web/ios/App/App/HealthPlugin.swift):
// gespeicherte Einheiten als Workout eintragen, neuestes Gewicht als Vorschlag fürs Profil und auf Tipp den Ø Puls eines Zeitraums lesen.
// Eingetragen wird einmal beim Speichern; spätere Änderungen oder Löschen erreichen Health nicht.

const ENABLED = 'tl-health';
const WRITTEN = 'tl-health-written';
const writtenNow = new Set(); // Speicher voll: sonst entstünde beim nächsten Speichern ein zweites Workout (SW-22)

const store = {
	get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
	set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll */ } }
};

async function plugin() {
	if (globalThis.__tlHealth) return globalThis.__tlHealth;
	if (!isNative()) return null;
	return nativePlugin('Health');
}

export const healthSupported = () => !!globalThis.__tlHealth || isNative();
export const healthEnabled = () => store.get(ENABLED, false) === true;

export async function enableHealth() {
	const p = await plugin();
	if (!p || !(await p.isAvailable()).available) throw new Error('Health ist auf diesem Gerät nicht verfügbar.');
	const r = await p.requestAuthorization();
	if (!r.canWrite) throw new Error(`Kein Schreibzugriff – in der Health-App unter Teilen → Apps → ${NATIVE_APP_NAME} erlauben.`);
	store.set(ENABLED, true);
}
export function disableHealth() { store.set(ENABLED, false); }

/** Daten fürs native Workout aus einem Outbox-Eintrag. */
export function workoutPayload(entry, profile) {
	const s = entry.session;
	const start = +serverDate(s.started);
	const end = Date.parse(s.ended) || start + (Number(s.duration_min) || 0) * 60000;
	const kcal = sessionEnergy({ kind: s.kind, duration_min: s.duration_min, prep_done: s.prep_done, cardio: entry.cardio }, profile)?.active || 0;
	const hr = s.hr_series?.bpm?.length ? s.hr_series : null;
	return { id: entry.client_id, kind: s.kind, start, end, kcal, hrStart: start, hrStep: hr?.step || 5, hr: hr?.bpm || [] };
}

/** Einheit nach Health schreiben, höchstens einmal je client_id. */
export async function writeSession(entry, profile) {
	if (!healthEnabled()) return false;
	const p = await plugin();
	if (!p) return false;
	const done = store.get(WRITTEN, []);
	if (done.includes(entry.client_id) || writtenNow.has(entry.client_id)) return false;
	const payload = workoutPayload(entry, profile);
	if (!(payload.end > payload.start)) return false;
	await p.saveWorkout(payload);
	writtenNow.add(entry.client_id);
	store.set(WRITTEN, [...done, entry.client_id].slice(-200));
	return true;
}

/** Neuestes Gewicht aus Health: { kg, date } oder null. */
export async function latestWeight() {
	if (!healthEnabled()) return null;
	const p = await plugin();
	if (!p) return null;
	const r = await p.latestWeight();
	return r?.kg > 0 ? { kg: Math.round(r.kg * 10) / 10, date: new Date(r.date) } : null;
}

/** Vorschlag nur, wenn Health um mindestens 0,1 kg vom Profil abweicht. */
export const weightDiffers = (healthKg, profileKg) => healthKg > 0 && Math.abs(healthKg - (Number(String(profileKg).replace(',', '.')) || 0)) >= 0.1;

export const TOO_LITTLE_PULSE = `Health liefert für diese Zeit zu wenige Pulswerte. Ob ${NATIVE_APP_NAME} den Puls lesen darf, steht in der Health-App unter Teilen → Apps.`;
// Ohne aufgezeichnetes Workout misst eine Uhr nur alle paar Minuten: Ein Wert je Viertelstunde reicht, Werte
// nur vom Anfang oder Ende wären kein Durchschnitt der ganzen Zeit (G).
const SPAN_MIN = 15;

/** Fragt iOS beim nächsten Lesen des Pulses nach der Freigabe? Dann zeigt die App vorher ihre Erklärung. */
export async function pulseNeedsConsent() {
	const p = await plugin();
	return !!p && (await p.pulseAccess()).ask === true;
}

/** Ø Puls zwischen start und end (ms) als ganze Zahl; null, wenn Health zu wenige Werte liefert (oder Lesen nicht erlaubt ist). */
export async function averagePulse(start, end) {
	if (!healthEnabled() || !(end > start)) return null;
	const p = await plugin();
	if (!p) return null;
	const list = ((await p.pulseByMinute({ start, end }))?.minutes || []).filter((m) => m.bpm >= 30 && m.bpm <= 230);
	const total = (end - start) / 60000;
	const spans = Math.max(1, Math.round(total / SPAN_MIN));
	if (new Set(list.map((m) => Math.floor((m.minute / total) * spans))).size < spans) return null;
	return Math.round(list.reduce((sum, m) => sum + m.bpm, 0) / list.length);
}
