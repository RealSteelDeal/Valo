// Einwilligungen (Freunde-Paket, docs/konzepte/freunde.md 3.2, 3.6, D6–D9). Zwei Arten:
// A = Trainings-, Körper- und Pulsdaten (Pflicht für neue Konten; Widerruf = Konto löschen),
// B = Einschränkungen und ärztliche Klärung (freiwillig, jederzeit widerrufbar).
// Nachweis ist das Protokoll am Server (consent_log, nur über /api/account/consent, nie per Migration oder nebenbei);
// `tl-consent` ist nur ein Spiegel des letzten bekannten Stands (Kontodaten, mit der Konto-ID wie `tl-stats`: eine
// Antwort, die erst nach einem Kontowechsel ankommt, landet nie beim neuen Konto). Stand F1: noch ohne Oberfläche,
// die Bildschirme kommen mit F6 (Onboarding) bzw. F8 (Registrierung).
import { pb } from './pb.js';

/** Fassung der Datenschutzerklärung; gleich `PolicyVersion` in backend/account (Test). Höher = erneut fragen (D9). */
export const POLICY_VERSION = 3;
export const CONSENT_KEY = 'tl-consent';

/** Wortlaut je Kennung; gespeichert wird nur die Kennung. Neue Fassung = neue Kennung (auch im Go-Paket). */
export const CONSENT_TEXTS = {
	a1: {
		kind: 'a',
		text: 'Ich willige ein, dass meine Trainingsdaten (Einheiten, Sätze, Ausdauer, Schulterwert), Körperdaten (Gewicht, Maße, Körperprofil) und Pulswerte in dieser App gespeichert und für Trainingslog, Auswertung, Planvorschläge und Tipps verarbeitet werden. Diese Angaben können Gesundheitsdaten sein.'
	},
	b1: {
		kind: 'b',
		text: 'Ich willige ein, dass meine Angaben zu Einschränkungen und Verletzungen sowie zur ärztlichen Klärung gespeichert und für Planvorschläge, Plan-Check und Hinweise verarbeitet werden.'
	}
};
/** Aktuelle Kennung je Art. */
export const CURRENT_TEXT = { a: 'a1', b: 'b1' };
/** Herkunft, die die App schreibt; „register“ schreibt nur die Registrierung am Server. */
export const CONSENT_SOURCES = ['onboarding', 'settings', 'policy'];
const ALL_SOURCES = ['register', ...CONSENT_SOURCES];

function entryOf(raw, kind) {
	if (!raw || typeof raw !== 'object') return null;
	const { given, text, policy, source, at } = raw;
	if (typeof given !== 'boolean' || CONSENT_TEXTS[text]?.kind !== kind) return null;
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
	return st;
}
