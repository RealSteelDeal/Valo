// Einwilligung B (Gesundheitsangaben: Einschränkungen, ärztliche Klärung) erteilen und widerrufen (Freunde F6,
// Konzept freunde.md 3.6, D30). Eigenes Modul, weil es Trainingsprofil (coach.js) und Tipps (tips.js) ändert; tips.js
// liest coach.js, deshalb nicht dort. Nur online (Nachweis mit Serverzeit), nur als eigene Handlung.
import { coach } from './coach.js';
import { tipsState } from './tips.js';
import { setConsent, stripB, withoutDerivedB, readConsent, hasB } from './consent.js';

/** Fehler „gesperrt“: Trainingsprofil bzw. Tipps auf diesem Gerät nicht entschlüsselt (erst entsperren). */
export class HealthLockedError extends Error {
	constructor() {
		super('locked');
		this.code = 'locked';
	}
}

/** B erteilt (letzter bekannter Stand). */
export const healthConsentOn = (st = readConsent()) => hasB(st);

/** B erteilen (Quelle 'settings' bzw. 'policy'). */
export const grantHealth = (source = 'settings') => setConsent('b', true, source);

/**
 * B widerrufen: erst das Protokoll (scheitert offline, dann bleibt alles), dann sofort am Gerät `restrictions: []`
 * (entschieden), `medical_clearance` und `legacy_open` weg und die abgeleiteten Tipp-Spuren (`B_DERIVED_KEYS`).
 * Gesperrtes Gerät: HealthLockedError, nichts geändert. Ergebnis = Stand für `undoRevoke` (5 s Rückgängig).
 */
export async function revokeHealth() {
	if (coach.locked() || tipsState.locked()) throw new HealthLockedError();
	const prevCoach = structuredClone(coach.get());
	await setConsent('b', false, 'settings');
	coach.set(stripB(prevCoach, { force: true }));
	const { tips, removed } = withoutDerivedB(tipsState.get());
	if (Object.keys(removed).length) tipsState.set(tips);
	return { coach: prevCoach, removed };
}

/** Rückgängig: B wieder erteilen, Trainingsprofil und Tipp-Spuren zurück (nur online). */
export async function undoRevoke(prev) {
	await setConsent('b', true, 'settings');
	if (prev?.coach) coach.set(prev.coach);
	if (prev?.removed && Object.keys(prev.removed).length) {
		const t = tipsState.get();
		tipsState.set({ ...t, seen: { ...(t.seen || {}), ...prev.removed } });
	}
}
