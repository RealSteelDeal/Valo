// Erfolge EF-3 (Konzept docs/konzepte/erfolge.md B3, J3, K1) und die Momente der Startseite aus dem Animationskonzept
// (docs/konzepte/animationen.md 14.5, M3a): rein bis auf den Gerätespeicher `tl-moments`. Welche Feier wann gezeigt
// wird, steht hier; wie sie aussieht, in den Seiten über `motion.js`. Nie in Mitteilungen, CSV, Health oder Push (Tests).

import { serverDate } from './dates.js';
import { weekMet, weekSummary, streakFor } from './stats.js';
import { weekDoneLine } from './trainerLines.js';
import { celebrationAllowed } from './motion.js';
import { shoulderRise, tipsState } from './tips.js';
import { coach, exerciseFlags } from './coach.js';

/** K1: Schalter „Erfolge zeigen“ (`users.progress.show`, fehlt = an). */
export const showAchievements = (prog) => prog?.show !== false;

/** Neuer Stand des Schalters (rein): `show` nur als Bool, „an“ ist der Normalfall und steht trotzdem ausdrücklich da. */
export const withShow = (prog, on) => ({ ...(prog || {}), show: !!on });

const kraftHit = (w) => !!w && (Number(w.kraftSoll) || 0) > 0 && (Number(w.kraft) || 0) >= (Number(w.kraftSoll) || 0);
const sameWeek = (a, b) => !!a && !!b && a.key === b.key;
const weeksText = (n) => `${n}\u00a0${n === 1 ? 'Woche' : 'Wochen'}`; // Zahl und Wort bleiben zusammen

/**
 * B3 „Woche geschafft“ (rein): Auslöser ist nur der Übergang durch die gespeicherte Einheit, `before`/`after` = die
 * Woche der Einheit aus `weekSummary` ohne bzw. mit ihr. Kraft-Ist erreicht das Kraft-Soll → „Kraft-Soll geschafft.
 * Serie jetzt n Wochen.“ (die Serie hängt am Kraft-Soll); wird dadurch oder später `weekMet` wahr → Satz aus
 * `weekDoneLine` (Wording T1, fest pro Woche). Jede weitere Einheit derselben Woche löst nichts aus.
 * → null | { kind: 'kraft' | 'woche', text, plain } (`plain` = Satz ohne Trainerton für die gedämpfte Feier)
 */
export function weekReached(before, after, { streak = 0 } = {}) {
	if (!after) return null;
	const prev = sameWeek(before, after) ? before : null;
	const kraftNow = kraftHit(after) && !kraftHit(prev);
	const metNow = weekMet(after) && !weekMet(prev);
	if (!kraftNow && !metNow) return null;
	if (metNow) return { kind: 'woche', text: weekDoneLine({ key: after.key, streak, kraft: after.kraft, minutes: after.zone2, kraftSoll: Number(after.kraftSoll) || 0, soll: Number(after.soll) || 0 }), plain: weekDoneLine({ calm: true }) };
	return { kind: 'kraft', text: `Kraft-Soll geschafft.${streak > 0 ? ` Serie jetzt ${weeksText(streak)}.` : ''}`, plain: 'Kraft-Soll geschafft.' };
}

/**
 * B3 beim Speichern (rein): Woche der Einheit ohne und mit ihr (`before`/`after` = Einträge aus `buildEntries`),
 * Serie wie überall über `streakFor`. `at` = Start der Einheit: Zu welcher Woche sie gehört, entscheidet wie in
 * `weekSummary` der Start, nicht das Ende (Einheit über Mitternacht von Sonntag auf Montag); die Serie rechnet mit
 * `now` (Ende), damit die laufende Woche zählt. → wie `weekReached`.
 */
export function weekMoment({ before = [], after = [], goal, paused, now = new Date(), at = now, activities = [] } = {}) {
	const w = (list) => weekSummary(list, { goal, now: at, weeks: 1, activities }).at(-1);
	return weekReached(w(before), w(after), { streak: streakFor(after, { goal, now, paused }) });
}

/** J3 „unbekannt = nicht feiern“: Trainingsprofil (Meiden) oder Tipps (`shoulder_rise`) auf diesem Gerät gesperrt. */
export const feierLocked = () => !!(coach.locked?.() || tipsState.locked?.());

/**
 * D2/J3 (G): Bestwerte einer Übung mit einer Belastung unter „Meiden“ bekommen kein Gold und keinen Moment (Prinzip 3);
 * `exercises` = Katalog, `keys` = Übungs-Schlüssel der Bestwerte. → Set der gemiedenen Schlüssel.
 */
export function avoidedKeys(keys, exercises = [], c = coach.get()) {
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	return new Set(keys.filter((k) => byKey[k] && exerciseFlags(byKey[k], c).avoid.length));
}

/**
 * Bestwert live in der Einheit (Erfolge D2/J3, Animationen M2 B2 d; rein): Gold, Glanz, Gold-Hinweis und Haptik
 * `success` nur mit dem Schalter „Erfolge zeigen“ (`show`), bekanntem Verlauf (`known` = Auswertungsstand geladen;
 * unbekannt = nicht feiern, wie die Zusammenfassung), ohne „Schulterwert steigt“, ohne gesperrtes Profil bzw. Tipps
 * (`locked`) und nicht bei einer Übung unter „Meiden“ (`avoid`). Der Schulterwert dieser Einheit ist live noch nicht
 * bekannt (Erfolge J3). Text und Pokal bleiben in jedem Fall (Information).
 */
export const liveFeier = ({ show = true, known = true, shoulderRise = false, locked = false, avoid = false } = {}) =>
	!!show && !!known && celebrationAllowed({ shoulderRise, locked, avoid });

/**
 * D2 je Zeile (rein, G): welche Bestwerte in Gold stehen. Schalter aus oder gedämpft: keiner; sonst alle außer denen
 * unter „Meiden“ (`avoided` aus `avoidedKeys`). Eine gemiedene Zeile bleibt schlicht in derselben Karte und wird nicht
 * mitgefeiert. → Set der Schlüssel.
 */
export function goldKeys(records = [], avoided = new Set(), { show = true, calm = false } = {}) {
	if (!show || calm) return new Set();
	return new Set(records.filter((r) => !avoided.has(r.key)).map((r) => r.key));
}

/**
 * J3 auf der Startseite (rein): gedämpft, wenn die jüngste Einheit der Woche einen Schulterwert ab 4 hat, der Tipp
 * „Schulterwert steigt“ gilt oder Trainingsprofil bzw. Tipps gesperrt sind (`locked`, unbekannt = nicht feiern).
 */
export function startCalm({ entries = [], week, locked = false } = {}) {
	const start = week?.start ? new Date(week.start) : null;
	const inWeek = start ? entries.filter((e) => serverDate(e.started) >= start) : [];
	const last = inWeek.at(-1) || entries.at(-1);
	return !celebrationAllowed({ shoulder: last?.shoulder || 0, shoulderRise: !!shoulderRise(entries), locked });
}

/** Leerer Stand der gezeigten Momente. */
// `month` = Monat („2026-12“), in dem der Hinweis „11 Einheiten im November“ auf Start angetippt wurde (Statistik, 18. 12. 2026)
export const NO_SEEN = Object.freeze({ v: 1, week: '', zone2: '', day: '', done: { day: '', ids: [] }, weight: '', month: '' });

/** Stand normalisieren (rein): unbekannte Werte fallen weg, höchstens 20 erledigte Kennungen (ein Tag, G). */
export function validSeen(v) {
	const s = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	const str = (x) => (typeof x === 'string' && x.length <= 40 ? x : '');
	const done = s.done && typeof s.done === 'object' ? s.done : {};
	const ids = Array.isArray(done.ids) ? done.ids.filter((x) => typeof x === 'string' && x.length <= 40).slice(-20) : [];
	return { v: 1, week: str(s.week), zone2: str(s.zone2), day: str(s.day), done: { day: str(done.day), ids }, weight: str(s.weight), month: str(s.month) };
}

/**
 * Kennung einer erledigten Einheit: der Start bleibt beim Hochladen gleich (die ID wechselt von client_id zur Server-ID).
 * Als ISO-Zeit: Die Outbox schreibt „…T…Z“, PocketBase „… …Z“ – sonst liefe „Erledigt“ nach dem Upload noch einmal (A35).
 */
export const startIso = (v) => {
	const raw = String(v || '');
	const t = +serverDate(raw);
	return Number.isNaN(t) ? raw.slice(0, 40) : new Date(t).toISOString();
};
export const doneId = (e) => startIso(e?.started);

/**
 * Momente der Startseite (rein, M3a, G): welche beim Öffnen laufen und was danach als gezeigt gilt.
 * - Wochenziel (C2 c → D10 b → C4 c) einmal pro Woche, sobald das Kraft-Soll bzw. (ohne Kraft-Soll) die Woche erreicht ist.
 * - Ausdauer (D9 b, Moment `zone2`) einmal pro Woche, nur wenn die Ausdauer allein erreicht ist (Kraft-Soll noch offen).
 * - Trainingstag (D3 b mit D11 b, danach D16 a) einmal je Tag mit geplanter, offener Einheit.
 * - Erledigt (D4 b) je neu erledigter Einheit des Tags.
 * Läuft das Wochenziel, laufen Trainingstag und Erledigt bei diesem Öffnen nicht (sie gelten trotzdem als gezeigt).
 * Gedämpft (`calm`) oder Schalter aus (`show` false): keine Feier, Wochenziel und Ausdauer gelten als gezeigt (sie kommen
 * später nicht nach). Ohne bekannten Stand der Woche (`week` null) wird nichts gemerkt.
 */
export function planStart({ week = null, todayKey = '', planned = false, done = [], seen = NO_SEEN, calm = false, show = true } = {}) {
	const prev = validSeen(seen);
	const next = { ...prev, done: { ...prev.done } };
	const out = { wochenziel: false, zone2: false, heute: false, erledigt: [], next };
	if (week?.key) {
		const goal = kraftHit(week) || ((Number(week.kraftSoll) || 0) <= 0 && weekMet(week));
		const zoneAlone = !goal && (Number(week.soll) || 0) > 0 && (Number(week.zone2) || 0) >= Number(week.soll);
		if (goal && prev.week !== week.key) {
			out.wochenziel = show && !calm;
			next.week = week.key;
		}
		if (zoneAlone && prev.zone2 !== week.key) {
			out.zone2 = show && !calm;
			next.zone2 = week.key;
		}
	}
	if (planned && todayKey && prev.day !== todayKey) {
		out.heute = !out.wochenziel;
		next.day = todayKey;
	}
	if (todayKey) {
		const known = prev.done.day === todayKey ? prev.done.ids.map(startIso) : []; // auch vor A35 gemerkte
		const ids = done.map(doneId).filter(Boolean);
		const fresh = ids.filter((id) => !known.includes(id));
		out.erledigt = out.wochenziel ? [] : fresh;
		next.done = { day: todayKey, ids: [...new Set([...known, ...ids])].slice(-20) };
	}
	return out;
}

/** F3 b (G): Rückmeldung beim Eintragen von Körperwerten höchstens einmal je Tag (Startseite und Körper gemeinsam). */
export function weightFlash(seen, todayKey) {
	const prev = validSeen(seen);
	if (!todayKey || prev.weight === todayKey) return { flash: false, next: prev };
	return { flash: true, next: { ...prev, weight: todayKey } };
}

// Gerätespeicher `tl-moments` (Kontodaten, storageInfo.js): nur Kalenderdaten, Wochenschlüssel und Startzeitpunkte
// der erledigten Einheiten des Tags; fehlt er (privates Fenster), läuft jeder Moment höchstens einmal je Seitenaufruf.
const KEY = 'tl-moments';
let memory = null;
export function readSeen() {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) return validSeen(JSON.parse(raw));
	} catch { /* ohne Speicher */ }
	return validSeen(memory);
}
export function writeSeen(v) {
	memory = validSeen(v);
	try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* ohne Speicher: nur im Speicher der Seite */ }
}
