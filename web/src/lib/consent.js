// Einwilligungen (Freunde-Paket, docs/konzepte/freunde.md 3.2, 3.6, D6–D9). Zwei Arten:
// A = Trainings-, Körper- und Pulsdaten (Pflicht für neue Konten; Widerruf = Konto löschen),
// B = Einschränkungen und ärztliche Klärung (freiwillig, jederzeit widerrufbar).
// Nachweis ist das Protokoll am Server (consent_log, nur über /api/account/consent, nie per Migration oder nebenbei);
// `tl-consent` ist nur ein Spiegel des letzten bekannten Stands (Kontodaten, mit der Konto-ID wie `tl-stats`: eine
// Antwort, die erst nach einem Kontowechsel ankommt, landet nie beim neuen Konto). Bildschirme seit F6: „Deine Daten“
// (Onboarding bzw. /einwilligung), „Die Datenschutzerklärung hat sich geändert“ (/einwilligung, `consentGate`),
// Einstellungen → Daten und Datenschutz (Widerruf B über healthConsent.js); Registrierung mit F8.
// Konten ab dem Stichtag brauchen A (`requiresA`): ohne A halten Outbox, Aktivitäten, Fotos und Kontofelder an
// (`uploadsHeld`), der Server weist ab (backend/account/guard.go). Bestandskonten fragt die App nur einmal, ohne Sperre (D10).
import { pb } from './pb.js';
import { isLegacyAccount } from './legacy.js';

/** Fassung der Datenschutzerklärung; gleich `PolicyVersion` in backend/account (Test). Höher = erneut fragen (D9). */
export const POLICY_VERSION = 24;
export const CONSENT_KEY = 'tl-consent';

/** Wortlaut je Kennung; gespeichert wird nur die Kennung. Neue Fassung = neue Kennung (auch im Go-Paket). */
export const CONSENT_TEXTS = {
	a1: {
		kind: 'a',
		text: 'Ich willige ein, dass meine Trainingsdaten (Einheiten, Sätze, Ausdauer, Schulterwert), Körperdaten (Gewicht, Maße, Körperprofil) und Pulswerte in dieser App gespeichert und für Trainingslog, Auswertung, Planvorschläge und Tipps verarbeitet werden. Diese Angaben können Gesundheitsdaten sein.'
	},
	// a2 (Fassung 19, 22. 12. 2026): Pausen mit freiwilligem Grund wie „krank“ ausdrücklich genannt; a1 bleibt wortgleich.
	a2: {
		kind: 'a',
		text: 'Ich willige ein, dass meine Trainingsdaten (Einheiten, Sätze, Ausdauer, Schulterwert, Pausen mit freiwilligem Grund wie „krank“), Körperdaten (Gewicht, Maße, Körperprofil) und Pulswerte in dieser App gespeichert und für Trainingstagebuch, Auswertung, Planvorschläge und Tipps verarbeitet werden. Diese Angaben können Gesundheitsdaten sein.'
	},
	b1: {
		kind: 'b',
		text: 'Ich willige ein, dass meine Angaben zu Einschränkungen und Verletzungen sowie zur ärztlichen Klärung gespeichert und für Planvorschläge, Plan-Check und Hinweise verarbeitet werden.'
	}
};
/** Aktuelle Kennung je Art. */
export const CURRENT_TEXT = { a: 'a2', b: 'b1' };
/** Herkunft, die die App schreibt; „register“ schreibt nur die Registrierung am Server. */
export const CONSENT_SOURCES = ['onboarding', 'settings', 'policy'];
const ALL_SOURCES = ['register', ...CONSENT_SOURCES];

function entryOf(raw, kind) {
	if (!raw || typeof raw !== 'object') return null;
	const { given, text, policy, source, at } = raw;
	// Kennung einer neueren App-Fassung (a3, b2 …): als Einwilligung dieser Art lesen, sonst hielte ein älterer Stand
	// der App alles an, sobald ein neueres Gerät eine neue Fassung unterschrieben hat (Code-Review 23. 12. 2026, GEGEN-03).
	const known = CONSENT_TEXTS[text]?.kind === kind || (typeof text === 'string' && new RegExp(`^${kind}\\d{1,4}$`).test(text));
	if (typeof given !== 'boolean' || !known) return null;
	if (!Number.isInteger(policy) || policy < 1 || !ALL_SOURCES.includes(source)) return null;
	if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) return null;
	return { given, text, policy, source, at };
}

/** Antwort der Route bzw. Spiegel → { policy, a, b } (ungültige Einträge = keiner), null bei Unlesbarem. */
export function normalizeConsent(raw) {
	if (!raw || typeof raw !== 'object') return null;
	const policy = Number.isInteger(raw.policy) && raw.policy >= 1 ? raw.policy : POLICY_VERSION;
	return { policy, a: entryOf(raw.a, 'a'), b: entryOf(raw.b, 'b') };
}

const currentUser = () => pb.authStore.record?.id || '';

/** Letzter bekannter Stand des angemeldeten Kontos; null = unbekannt (noch nie geladen bzw. Spiegel eines anderen Kontos). */
export function readConsent() {
	try {
		const raw = JSON.parse(localStorage.getItem(CONSENT_KEY));
		const user = currentUser();
		if (!user || raw?.user !== user) return null;
		return normalizeConsent(raw);
	} catch { return null; }
}
/** Spiegelt nur, wenn noch das Konto angemeldet ist, für das die Anfrage lief. */
function writeConsent(st, user) {
	if (!st || !user || currentUser() !== user) return;
	try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ user, ...st })); } catch { /* voll oder gesperrt */ }
}

export const hasA = (st) => !!st?.a?.given;
export const hasB = (st) => !!st?.b?.given;

/**
 * 'unknown' (Stand nie geladen), 'none' (A fehlt), 'outdated' (A zu einer älteren Fassung, erneut fragen, kein
 * Server-Block; D9) oder 'ok'.
 */
export function consentStatus(st) {
	if (!st) return 'unknown';
	if (!hasA(st)) return 'none';
	return st.a.policy < POLICY_VERSION ? 'outdated' : 'ok';
}

/** Stand vom Server holen (nur online) und spiegeln. */
export async function loadConsent() {
	const user = currentUser();
	const st = normalizeConsent(await pb.send('/api/account/consent', { method: 'GET' }));
	writeConsent(st, user);
	if (currentUser() === user) notify(st);
	return st;
}

/**
 * Einwilligung erteilen bzw. B widerrufen (nur online, nur als eigene Handlung des Kontos). A lässt sich hier nicht
 * widerrufen: das geht nur über „Konto löschen“.
 */
export async function setConsent(kind, given, source) {
	if (!(kind in CURRENT_TEXT)) throw new Error(`Unbekannte Einwilligung: ${kind}`);
	if (!CONSENT_SOURCES.includes(source)) throw new Error(`Unbekannte Herkunft: ${source}`);
	if (kind === 'a' && !given) throw new Error('Die Einwilligung A widerruft nur „Konto löschen“.');
	const body = { kind, given: !!given, text: CURRENT_TEXT[kind], policy: POLICY_VERSION, source };
	const user = currentUser();
	const st = normalizeConsent(await pb.send('/api/account/consent', { method: 'POST', body }));
	writeConsent(st, user);
	if (currentUser() === user) notify(st);
	return st;
}

// ---------- F6: Stand auswerten (rein) ----------

/** A ist Pflicht: Konto ab dem Stichtag (Bestandskonten nie, D10). */
export const requiresA = (record) => !!record?.id && !isLegacyAccount(record);

/**
 * Hochladen anhalten (Outbox, Aktivitäten, Fotos, Kontofelder): Konto braucht A und der letzte bekannte Stand hat sie
 * nicht. Unbekannter Stand (nie geladen) hält ebenfalls an; das Layout lädt ihn mit Netz und lädt danach hoch.
 */
export const uploadsHeld = (record = pb.authStore.record, st = readConsent()) => consentPolicy.holdWithoutA && requiresA(record) && !hasA(st);
/** Schalter wie `vaultPolicy` in userField.js: Unit-Tests anderer Pakete stellen damit den Stand ohne Sperre nach. */
export const consentPolicy = { holdWithoutA: true };

/**
 * Belegt der Stand „B nicht erteilt“ (3.6, Strip vor Upload)? Letzter B-Eintrag widerrufen, oder ein Konto ab dem
 * Stichtag ohne erteilte B. Bestandskonto ohne B-Eintrag („Nicht jetzt“, alte App): nein (D10). Unbekannt: nein.
 */
export function bDenied(st, legacy) {
	if (!st) return false;
	if (st.b) return !st.b.given;
	return !legacy;
}

/** Einschränkungen und ärztliche Klärung eintragen dürfen (Sperre im Trainingsprofil): ohne Stand nur Bestandskonten. */
export const bAllowed = (st, legacy) => (st ? !bDenied(st, legacy) : !!legacy);

/**
 * Abgeleitete Spuren von B in users.tips.seen (D30): Tipp „ärztlich klären“, ausgeblendete Klären-Hinweise und
 * abgelehnte Vorschläge S1 aus „Plan aktualisieren“ (`upd:S1:<Routine>:<Item>`, gemiedene Belastung).
 */
export const B_DERIVED_KEYS = ['clearance', 'plan:ask_tag', 'upd:S1'];
export const isDerivedB = (key) => B_DERIVED_KEYS.some((k) => key === k || key.startsWith(`${k}:`));

/** Gesundheitsangaben (B) im Trainingsprofil gesetzt: Einschränkungen, ärztliche Klärung bzw. offener Schulter-Vorschlag. */
export const hasBData = (c) =>
	!!c && ((Array.isArray(c.restrictions) && c.restrictions.length > 0) || (c.medical_clearance != null && c.medical_clearance !== '') || c.legacy_open === true);

/**
 * Trainingsprofil ohne Angaben aus B: `restrictions: []` (entschieden – ein fehlender Schlüssel gälte als „nicht
 * entschieden“ und brächte beim Bestandskonto den Rückfall zurück, D30), `medical_clearance` und `legacy_open` weg.
 * Ohne solche Angaben unverändert (dasselbe Objekt). `force`: auch dann `restrictions: []` (Widerruf).
 */
export function stripB(c, { force = false } = {}) {
	if (!c || typeof c !== 'object' || (!force && !hasBData(c))) return c;
	const out = { ...c, restrictions: [] };
	delete out.medical_clearance;
	delete out.legacy_open;
	return out;
}

/** tips ohne die abgeleiteten Schlüssel; `removed` für Rückgängig. */
export function withoutDerivedB(tips) {
	const seen = { ...(tips?.seen || {}) };
	const removed = {};
	for (const k of Object.keys(seen)) if (isDerivedB(k)) { removed[k] = seen[k]; delete seen[k]; }
	return { tips: { ...(tips || {}), seen }, removed };
}

/**
 * Welcher Einwilligungs-Bildschirm (Konzept 3.6, D8–D10): 'required' (Konto ab dem Stichtag ohne A: Pflicht, ohne
 * „Nicht jetzt“), 'offer' (Bestandskonto ohne A, einmal, freiwillig), 'policy' (A zu einer älteren Fassung; einmal je
 * Fassung, freiwillig, kein Server-Block) oder null. `asked` = Fassung, zu der die App zuletzt gefragt hat
 * (users.onboarding.privacy). Ohne bekannten Stand null.
 */
export function consentGate({ record, st, asked } = {}) {
	if (!record?.id || !st) return null;
	if (!hasA(st)) return requiresA(record) ? 'required' : asked ? null : 'offer';
	return st.a.policy < POLICY_VERSION && !((asked || 0) >= POLICY_VERSION) ? 'policy' : null;
}

/** Änderungen der Fassungen nach `from` bis zur aktuellen (Liste je Fassung, neueste zuletzt). */
export const changesSince = (from, changes) =>
	Object.keys(changes).map(Number).filter((n) => n > from && n <= POLICY_VERSION).sort((a, b) => a - b).map((n) => ({ policy: n, items: changes[n] }));

// ---------- F6: Strip vor Upload (3.6) ----------

/**
 * Vor jedem Hochladen von `coach` (userField `beforeUpload`): Trägt es Angaben aus B, wird der Stand frisch vom Server
 * geholt (der Spiegel kann veraltet sein); belegt er „B nicht erteilt“, geht es ohne diese Angaben hoch. Scheitert die
 * Anfrage: null = in diesem Durchgang nicht hochladen (coach wird als Ganzes ersetzt). Ohne B-Angaben unverändert.
 */
export async function coachForUpload(value, { record = pb.authStore.record, load = loadConsent } = {}) {
	if (!hasBData(value)) return value;
	let st;
	try { st = await load(); } catch { return null; }
	if (!st) return null;
	return bDenied(st, isLegacyAccount(record)) ? stripB(value) : value;
}

// ---------- F6: Laden und Benachrichtigen ----------

const listeners = new Set();
/** f(st) nach jedem geladenen bzw. gesetzten Stand (Layout: Hochladen fortsetzen, Bildschirm prüfen). */
export const onConsent = (f) => { listeners.add(f); return () => listeners.delete(f); };
const notify = (st) => listeners.forEach((f) => { try { f(st); } catch { /* Empfänger */ } });
