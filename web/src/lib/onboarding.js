import { userField, mergeKeys } from './userField.js';
import { isLegacyAccount } from './legacy.js';
import { POLICY_VERSION } from './consent.js';

// Onboarding neuer Konten (Einfach E7, Konzept docs/konzepte/einfach-onboarding.md 4): Stand am Konto
// users.onboarding = { v: 1, state, step, at, hide?, offer? shown|closed, privacy? } – nur der Ablauf, keine Antworten (die liegen in
// profile, body_log und coach, die Einwilligungen in consent_log). Eigenes Feld, weil der Grabstein von
// „Trainingsprofil löschen“ coach ganz ersetzt. Unbekannte Schlüssel eines neueren Stands bleiben stehen.

export const ONBOARDING_STATES = ['started', 'later', 'done', 'standard'];
/** Bildschirme in fester Reihenfolge; welche gelten, entscheidet `stepsFor`. */
export const STEPS = ['willkommen', 'daten', 'ueber', 'training', 'ziele', 'gesundheitsangaben', 'gesundheit', 'plan', 'fertig'];
/** Etappe je Bildschirm (Kopfzeile), Konzept 4.3. */
export const STAGE = { daten: 'Über dich', ueber: 'Über dich', training: 'Training', ziele: 'Training', gesundheitsangaben: 'Gesundheit', gesundheit: 'Gesundheit', plan: 'Dein Plan' };
export const TITLES = {
	willkommen: 'Willkommen', daten: 'Deine Daten', ueber: 'Über dich', training: 'Erfahrung und Zeit', ziele: 'Deine Ziele',
	gesundheitsangaben: 'Gesundheitsangaben', gesundheit: 'Gesundheit', plan: 'Dein Plan', fertig: 'Dein Plan steht'
};

const ISO_AT = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v));

/** Gültiger Stand: bekannte Felder geprüft, Unbekanntes bleibt; Unlesbares = {} (kein Stand). */
export function validOnboarding(v) {
	if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
	const o = { ...v };
	if (!ONBOARDING_STATES.includes(o.state)) delete o.state;
	if (!STEPS.includes(o.step)) delete o.step;
	if (!ISO_AT(o.at)) delete o.at;
	if (o.hide !== true) delete o.hide;
	if (o.offer !== 'shown' && o.offer !== 'closed') delete o.offer;
	if (!(Number.isInteger(o.privacy) && o.privacy >= 1)) delete o.privacy;
	if (!Object.keys(o).length) return {};
	return { ...o, v: 1 };
}

export const onboarding = userField('onboarding', {}, validOnboarding, { merge: mergeKeys });

/**
 * Einwilligungs-Bildschirm gezeigt (Freunde F6, `consentGate`): `privacy` = Fassung der Datenschutzerklärung, zu der die
 * App gefragt hat („Nicht jetzt“ bzw. erledigt). Gilt für alle Geräte des Kontos; Bestandskonten fragt sie damit nur
 * einmal (D10), eine neue Fassung nur einmal je Fassung (D9). Ändert keinen Ablauf-Stand (`state`, `at`).
 */
export function markPrivacyAsked(policy = POLICY_VERSION) {
	const cur = onboarding.get() || {};
	if ((cur.privacy || 0) >= policy) return cur;
	return onboarding.set(validOnboarding({ ...cur, privacy: policy, v: 1 }));
}

/** Neuer Stand auf dem bisherigen (hide/offer und Unbekanntes bleiben). */
export const withOnboarding = (cur, patch, now = new Date()) => validOnboarding({ ...(cur || {}), ...patch, v: 1, at: now.toISOString() });

/**
 * Automatisch ins Onboarding (Konzept 4.6), nur wenn alles gilt: kein Bestandskonto (fehlendes `created` = Bestand),
 * Katalog frisch vom Server (`fresh`) ohne eigene Vorlage (auch archiviert, auch Format 1), keine Einheit am Server,
 * in der Outbox oder laufend, kein Stand im Onboarding, Trainingsprofil ohne Grabstein und ohne `plan_applied`.
 */
export function needsOnboarding({ record, fresh = null, sessions = 0, outbox = 0, live = false, state = {}, coach = {} } = {}) {
	const uid = record?.id;
	if (!uid || isLegacyAccount(record)) return false;
	if (!fresh || !Array.isArray(fresh.templates) || fresh.templates.some((t) => t.user === uid)) return false;
	if (sessions > 0 || outbox > 0 || live) return false;
	if (state?.state) return false;
	return !coach?.cleared && !coach?.plan_applied;
}

/**
 * Karte „Plan einrichten“ (Konzept 3.1, 3.8): neues Konto ohne aktive eigene Routine – „Später“ gewählt, offline ohne
 * Entscheidung oder nach einem Rückgängig. Auf Start schließbar (`hide`), auf /plan immer. Ohne geladenen Katalog nie
 * (sonst blitzte sie beim ersten Laden auf).
 */
export function showSetupCard({ record, templates = [], state = {}, place = 'start' } = {}) {
	const uid = record?.id;
	if (!uid || isLegacyAccount(record) || !templates.length) return false;
	if (templates.some((t) => t.user === uid && !t.archived && t.format === 2)) return false;
	return place === 'plan' || state?.hide !== true;
}

const filled = (v) => v !== '' && v != null && !(typeof v === 'number' && !Number.isFinite(v));
/** Körperprofil ohne Angabe zu Geburtsjahr, Geschlecht, Gewicht und Größe (Neustart fragt dann „Über dich“, G). */
export const profileEmpty = (p = {}) => !['birth_year', 'sex', 'weight_kg', 'height_cm'].some((k) => filled(p?.[k]));

/**
 * Bildschirme je Ablauf. `mode` 'first' (erster Start) bzw. 'restart' (Neustart: ab „Training“, davor nur bei Bedarf
 * Zustimmung und „Über dich“; G). Bestandskonten fragt die App nie nach Einwilligungen (Freunde-Paket), ihre Angaben
 * gelten wie bisher. Ohne Einwilligung A entfallen „Über dich“, B und „Gesundheit“ (Konzept 4.3, G), ohne B „Gesundheit“.
 * consentA/consentB: true = erteilt, false = ohne Angaben weiter, null = offen (fragen; gezählt wird, als käme ein Ja).
 * `asked` = in diesem Durchgang schon gefragt: der Bildschirm bleibt in der Zählung, auch wenn die Antwort jetzt steht.
 * `legacyB` = Bestandskonto darf Gesundheitsangaben eintragen (`bAllowed`): Hat es B widerrufen (Einstellungen →
 * Datenschutz), entfällt „Gesundheit“ wie beim Trainingsprofil; neu gefragt wird es hier nicht (G, Review F6).
 */
export function stepsFor({ mode = 'first', legacy = false, consentA = null, consentB = null, legacyB = true, profileEmpty: pEmpty = true, asked = {} } = {}) {
	const a = legacy || consentA !== false; // erteilt oder noch offen
	const b = a && (legacy ? legacyB !== false : consentB !== false);
	const out = [];
	if (mode === 'first') out.push('willkommen');
	if (!legacy && (consentA !== true || asked.a)) out.push('daten');
	if (a && (mode === 'first' || pEmpty)) out.push('ueber');
	out.push('training', 'ziele');
	if (!legacy && a && (consentB !== true || asked.b)) out.push('gesundheitsangaben');
	if (b) out.push('gesundheit');
	out.push('plan', 'fertig');
	return out;
}

/** Nächster bzw. vorheriger Bildschirm in fester Reihenfolge (auch wenn der aktuelle nach einer Antwort wegfällt). */
export function nextStep(steps, step, dir = 1) {
	const i = STEPS.indexOf(step);
	const list = steps.filter((s) => (dir > 0 ? STEPS.indexOf(s) > i : STEPS.indexOf(s) < i));
	return (dir > 0 ? list[0] : list.at(-1)) || null;
}

/**
 * Fortschritt nach Etappen (UX-Prüfung G-W7/K6): eine Zählung für Kopf und Balken. `stages` = Etappen des Ablaufs mit
 * Anzahl der Bildschirme (`of`) und davon erledigt bzw. gerade offen (`n`); `at` = laufende Etappe ab 1.
 */
export function stageProgress(steps, step) {
	const counted = steps.filter((s) => STAGE[s]);
	const i = counted.indexOf(step);
	if (i < 0) return null;
	const stages = [];
	counted.forEach((s, k) => {
		let st = stages.find((x) => x.name === STAGE[s]);
		if (!st) stages.push((st = { name: STAGE[s], of: 0, n: 0 }));
		st.of += 1;
		if (k <= i) st.n += 1;
	});
	return { stages, at: stages.findIndex((x) => x.name === STAGE[step]) + 1, of: stages.length, name: STAGE[step] };
}

/** Etappen, die der Ablauf wirklich zeigt (Liste auf „Willkommen“). */
export const stagesIn = (steps) => [...new Set(steps.map((s) => STAGE[s]).filter(Boolean))];

/** Fortsetzen beim gespeicherten Schritt, sofern er im Ablauf noch vorkommt (sonst beim ersten). */
export const resumeStep = (steps, saved) => (saved && saved !== 'fertig' && steps.includes(saved) ? saved : steps[0]);

/**
 * Angebot Mitteilungen nach der ersten gespeicherten Einheit (Konzept 4.5): nur neue Konten mit Onboarding-Stand,
 * nur einmal (`offer` 'shown' bzw. 'closed' = schon gezeigt), nur wenn das Gerät Mitteilungen kann und sie noch nicht an sind. In der App gelten lokale
 * Mitteilungen (support 'native'), im Browser nur installiert ('ok') bzw. mit Hinweis zum Installieren ('install').
 */
export function offerNotify({ record, state = {}, support = 'none', enabled = false } = {}) {
	if (!record?.id || isLegacyAccount(record) || !state?.state || state.offer) return false;
	return support !== 'none' && !enabled;
}
