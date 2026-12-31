import { userField, mergeKeys } from './userField.js';
import { pb } from './pb.js';
import { coachForUpload } from './consent.js';
import { LEGACY_BEFORE, parsePbDate, isLegacyAccount } from './legacy.js';
import { MUSCLE_GROUPS } from './muscles.js';
import { stressOf } from './exercises.js';
import { GEAR_KEYS, HOME_GEAR } from './gear.js';

// Trainingsprofil (users.coach): Grundlage für Plan-Check, Tipps und Planvorschlag. Alle Angaben optional.
// Einschränkungen sind Gesundheitsdaten: nur am eigenen Konto, nie in Mitteilungen, CSV oder Apple Health,
// und nur mit einer eigenen Handlung gespeichert (Übernehmen, Hinzufügen, Bearbeiten, Löschen).
//
// Schema v1: { v: 1, updated, experience, activity, work, sit_hours, days: { kraft, ausdauer }, minutes,
//   equipment, gear?: [Ausrüstung aus gear.js], missing: [keys], goals: [{ key, weight }], focus: [gruppen], restrictions: [{ area, side,
//   kind, avoid, ask, note? }], medical_clearance, prefs: { split, supersets, likes, dislikes, floor?, impact? },
//   plan_applied?, cleared?, legacy_open? }. Unbekannte Schlüssel bleiben erhalten (spätere Versionen).
// restrictions: Schlüssel fehlt = noch nicht entschieden (Rückfall: nur die bisherige Meiden-Regel der App);
// vorhanden, auch [], = Entscheidung des Nutzers. legacy_open: andere Einschränkungen sind gespeichert, über den
// Schulter-Vorschlag ist aber noch nicht entschieden (Vorschlagskarte und Meiden-Rückfall bleiben).
// prefs.floor/impact („Was fällt schwer?“, B4): true = schwer, false = nicht nötig (auch gegen die BMI-Automatik),
// fehlt = nicht festgelegt. Gespeichert nur über setEase (sofort, eigene Handlung), nie über das Formular.
// Rückfall und Vorschlagskarte gibt es nur für Bestandskonten (angelegt vor LEGACY_BEFORE): Sie ersetzen die frühere
// fest eingebaute Schulterregel der App. Neuere Konten starten ohne Einschränkungen.

export const EXPERIENCE = [
	{ key: 'none', label: 'Neu oder seit Jahren nicht mit Gewichten trainiert' },
	{ key: 'lt6m', label: 'Weniger als 6 Monate' },
	{ key: '6m_2y', label: '6 Monate bis 2 Jahre' },
	{ key: 'gt2y', label: 'Mehr als 2 Jahre' }
];
export const ACTIVITY = [{ key: 'inaktiv', label: 'Wenig' }, { key: 'etwas', label: 'Etwas' }, { key: 'regelmaessig', label: 'Regelmäßig' }];
export const WORK = [{ key: 'sitzend', label: 'Sitzend' }, { key: 'gemischt', label: 'Gemischt' }, { key: 'stehend', label: 'Stehend' }, { key: 'koerperlich', label: 'Körperlich' }];
export const MINUTES = [30, 45, 60, 75, 90];
export const EQUIPMENT = [{ key: 'studio', label: 'Studio' }, { key: 'studio_klein', label: 'Kleines Studio' }, { key: 'zuhause', label: 'Zuhause' }];
export const GOALS = [
	{ key: 'gesundheit', label: 'Gesundheit' }, { key: 'ausdauer', label: 'Ausdauer' }, { key: 'muskel', label: 'Muskelaufbau' },
	{ key: 'kraft', label: 'Kraft' }, { key: 'ruecken', label: 'Rücken' }, { key: 'gewicht', label: 'Gewicht' }
];
export const GOAL_WEIGHTS = [{ key: 0, label: '–' }, { key: 1, label: 'wichtig' }, { key: 2, label: 'sehr wichtig' }, { key: 3, label: 'am wichtigsten' }];
export const FOCUS_GROUPS = MUSCLE_GROUPS.filter((g) => g.key !== 'ganzkoerper').map(({ key, label }) => ({ key, label }));
export const MAX_FOCUS = 3; // (G) mehr als 3 ist kein Schwerpunkt mehr
// Frage zur ärztlichen Klärung (L-T71): ohne Klammer, die Beispiele als Unterzeile sichtbar (nie verstecken)
export const MED_QUESTION = 'Muss vor anstrengenden Einheiten etwas ärztlich geklärt werden?';
export const MED_EXAMPLES = 'z.\u00a0B. Herz, Blutdruck, Stoffwechsel, Beschwerden.';
export const CLEARANCE = [{ key: 'nein', label: 'Nein' }, { key: 'ja', label: 'Ja' }, { key: 'geklaert', label: 'Ja, ist geklärt' }];
// \u200b: Umbruch nach „/“ im schmalen Segment des Trainingsprofils (sonst läuft der Text in den Nachbarknopf)
export const SPLIT = [{ key: 'ganzkoerper', label: 'Ganzkörper' }, { key: 'ober_unter', label: 'Ober-/\u200bUnterkörper' }, { key: 'egal', label: 'Egal' }];
export const SIDES = [{ key: 'l', label: 'Links' }, { key: 'r', label: 'Rechts' }, { key: 'beide', label: 'Beide' }, { key: '', label: 'Unbekannt' }];
export const RESTRICTION_KINDS = [{ key: 'op', label: 'Operiert' }, { key: 'chronisch', label: 'Chronisch' }, { key: 'akut', label: 'Akut' }];
export const MAX_RESTRICTIONS = 10;
export const NOTE_MAX = 200;

// source: Quellennummern aus dem Trainer-Bericht, 'regel' (bisherige Regel der App) oder 'G' (Gestaltungsentscheidung)
// `sub`: Zusatz unter dem Kurznamen im Sheet „Einschränkung“, ohne ihn zu wiederholen (K-028); fehlt er, steht `label` da
export const STRESS_TAGS = [
	{ key: 'abd_er', label: 'Arm seitlich angehoben und außenrotiert („High-Five“)', short: 'Abspreizen mit Außenrotation', source: [45, 46] },
	{ key: 'overhead', label: 'Arm über Schulterhöhe (über 90°), z.\u00a0B. Latzug', short: 'Arm über Schulterhöhe', source: [51] },
	{ key: 'overhead_press', label: 'Drücken über Kopf', sub: '', short: 'Drücken über Kopf', source: 'regel' },
	{ key: 'behind_neck', label: 'Hinter dem Nacken (Drücken, Latzug)', sub: 'beim Drücken und am Latzug', short: 'Hinter dem Nacken', source: [45] },
	{ key: 'wide_press', label: 'Breiter Griff beim Drücken (über 1,5 × Schulterbreite)', short: 'Breites Drücken', source: [48] },
	{ key: 'deep_chest_stretch', label: 'Tiefe Dehnung der Brust (z.\u00a0B. Butterfly weit geöffnet)', short: 'Tiefe Brustdehnung', source: 'regel' },
	{ key: 'dips', label: 'Dips, Stütz am Barren', sub: 'Stütz am Barren', short: 'Dips', source: 'regel' },
	// [53] gilt nur im Osteoporose-Kontext; wirkt nur über eine Rücken-Einschränkung (AREAS.ruecken.ask)
	// `plain`/`why` (L-S10): Alltagswort im Formular „Neue Übung“, Beleg und Osteoporose-Hinweis hinter dem Info-Knopf
	{ key: 'loaded_flexion', label: 'Rumpfbeugen unter Last', sub: 'z.\u00a0B. Crunch mit Gewicht', short: 'Rumpfbeugen unter Last', plain: 'Rumpf unter Last beugen (z.\u00a0B. Crunch mit Gewicht)', why: 'Zählt nur mit einer Rücken-Einschränkung im Trainingsprofil. Der Beleg dazu stammt aus der Forschung zu Osteoporose.', source: [53] },
	{ key: 'hand_support', label: 'Stütz auf Händen oder Unterarmen', sub: 'oder auf den Unterarmen', short: 'Stütz auf Händen', source: 'G' },
	{ key: 'axial_load', label: 'Last auf der Wirbelsäule (Hantel auf den Schultern)', sub: 'Hantel auf den Schultern', short: 'Last auf der Wirbelsäule', source: 'G' },
	{ key: 'deep_knee', label: 'Tiefe Kniebeugung unter Last', sub: 'unter Last', short: 'Tiefe Kniebeugung', source: 'G' },
	{ key: 'impact', label: 'Sprünge, Stoßbelastung', sub: 'auch andere Stoßbelastung', short: 'Sprünge', source: 'G' }
];
export const STRESS_KEYS = STRESS_TAGS.map((t) => t.key);
const TAG = Object.fromEntries(STRESS_TAGS.map((t) => [t.key, t]));
export const stressLabel = (key) => TAG[key]?.label || '';
export const stressShort = (key) => TAG[key]?.short || '';

// (G) Welche Belastungen beim Anlegen einer Einschränkung vorgeschlagen werden
export const AREAS = [
	{ key: 'schulter', label: 'Schulter', avoid: ['dips', 'behind_neck', 'deep_chest_stretch', 'wide_press', 'overhead_press'], ask: ['overhead', 'abd_er'] },
	{ key: 'ellbogen', label: 'Ellbogen', avoid: [], ask: ['hand_support'] },
	{ key: 'hand', label: 'Hand/Handgelenk', avoid: [], ask: ['hand_support'] },
	{ key: 'ruecken', label: 'Rücken', avoid: [], ask: ['loaded_flexion', 'axial_load'] },
	{ key: 'huefte', label: 'Hüfte', avoid: [], ask: ['deep_knee'] },
	{ key: 'knie', label: 'Knie', avoid: [], ask: ['deep_knee', 'impact'] },
	{ key: 'sprunggelenk', label: 'Sprunggelenk/Fuß', avoid: [], ask: ['impact'] },
	{ key: 'sonstiges', label: 'Sonstiges', avoid: [], ask: [] }
];
const AREA = Object.fromEntries(AREAS.map((a) => [a.key, a]));
export const areaLabel = (key) => AREA[key]?.label || '';

/** Die bisher fest eingebaute Schulterregel der App als Einschränkung (Vorschlagskarte). */
export const LEGACY_SHOULDER = Object.freeze({ area: 'schulter', side: '', kind: 'op', avoid: ['dips', 'behind_neck', 'deep_chest_stretch', 'wide_press', 'overhead_press'], ask: ['overhead', 'abd_er'], note: '' });
/** Rückfall ohne Entscheidung: nur die Meiden-Tags (= bisheriges Verhalten der App), keine Hinweise. */
export const LEGACY_AVOID = Object.freeze({ area: 'schulter', side: '', kind: '', avoid: LEGACY_SHOULDER.avoid, ask: [], legacy: true });

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** „Was fällt schwer?“ (B4): Schlüssel in prefs; gleiche Liste wie EASE_KEYS in ease.js. */
const EASE_PREFS = ['floor', 'impact'];
const inList = (list, v) => list.some((x) => x.key === v);
const intIn = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const strings = (v, max) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x && x.length <= 60))].slice(0, max) : []);
const tags = (v) => (Array.isArray(v) ? [...new Set(v.filter((t) => STRESS_KEYS.includes(t)))] : []);

function validRestriction(r) {
	if (!isObj(r) || !AREA[r.area]) return null;
	const avoid = tags(r.avoid);
	const out = {
		...r,
		side: inList(SIDES, r.side) ? r.side : '',
		kind: inList(RESTRICTION_KINDS, r.kind) ? r.kind : '',
		avoid,
		ask: tags(r.ask).filter((t) => !avoid.includes(t)) // ein Tag nie in beiden: Meiden gewinnt
	};
	if (typeof r.note === 'string') out.note = r.note.trim().slice(0, NOTE_MAX);
	else delete out.note;
	delete out.legacy;
	return out;
}

/** Bekannte Felder normalisieren (Enums, Bereiche, Längen); unbekannte Schlüssel bleiben unverändert. */
export function validCoach(v) {
	if (!isObj(v)) return {};
	const o = { ...v };
	const drop = (k, ok) => { if (k in o && !ok) delete o[k]; };
	drop('v', Number.isInteger(o.v) && o.v >= 1);
	drop('updated', typeof o.updated === 'string');
	drop('experience', inList(EXPERIENCE, o.experience));
	drop('activity', inList(ACTIVITY, o.activity));
	drop('work', inList(WORK, o.work));
	drop('sit_hours', intIn(o.sit_hours, 0, 16));
	if ('days' in o) {
		const d = {};
		if (isObj(o.days) && intIn(o.days.kraft, 1, 6)) d.kraft = o.days.kraft;
		if (isObj(o.days) && intIn(o.days.ausdauer, 0, 6)) d.ausdauer = o.days.ausdauer;
		if (Object.keys(d).length) o.days = d;
		else delete o.days;
	}
	drop('minutes', MINUTES.includes(o.minutes));
	drop('equipment', inList(EQUIPMENT, o.equipment));
	if ('missing' in o) o.missing = strings(o.missing, 100);
	// Ausrüstung („Was hast du?“); [] ist eine Antwort („nichts davon“), ein fehlender Schlüssel nicht.
	if ('gear' in o) o.gear = [...new Set(strings(o.gear, 20).filter((k) => GEAR_KEYS.includes(k)))];
	if ('goals' in o) {
		const seen = new Set();
		o.goals = (Array.isArray(o.goals) ? o.goals : [])
			.filter((g) => isObj(g) && inList(GOALS, g.key) && intIn(g.weight, 1, 3) && !seen.has(g.key) && seen.add(g.key))
			.map((g) => ({ key: g.key, weight: g.weight }));
	}
	if ('focus' in o) o.focus = (Array.isArray(o.focus) ? [...new Set(o.focus.filter((k) => inList(FOCUS_GROUPS, k)))] : []).slice(0, MAX_FOCUS);
	if ('restrictions' in o) {
		if (Array.isArray(o.restrictions)) o.restrictions = o.restrictions.map(validRestriction).filter(Boolean).slice(0, MAX_RESTRICTIONS);
		else delete o.restrictions;
	}
	drop('medical_clearance', inList(CLEARANCE, o.medical_clearance));
	if ('prefs' in o) {
		if (!isObj(o.prefs)) delete o.prefs;
		else {
			const p = { ...o.prefs };
			if ('split' in p && !inList(SPLIT, p.split)) delete p.split;
			if ('supersets' in p && typeof p.supersets !== 'boolean') delete p.supersets;
			if ('likes' in p) p.likes = strings(p.likes, 50);
			if ('dislikes' in p) p.dislikes = strings(p.dislikes, 50);
			for (const k of EASE_PREFS) if (k in p && typeof p[k] !== 'boolean') delete p[k];
			o.prefs = p;
		}
	}
	drop('plan_applied', typeof o.plan_applied === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.plan_applied));
	drop('cleared', o.cleared === true);
	drop('legacy_open', o.legacy_open === true && Array.isArray(o.restrictions) && !o.cleared);
	return o;
}

/**
 * Einschränkungen zusammenführen (rein): je Bereich und Seite gilt, was seit `base` geändert wurde; haben beide Geräte
 * dieselbe geändert, dieses. Entfernt gilt eine nur, wenn das andere Gerät sie nicht geändert hat.
 */
export function mergeRestrictions(base, local, server) {
	const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
	if (same(server, base ?? [])) return local;
	// Derselbe Bereich darf mehrmals dastehen („Sonstiges“): das n-te Vorkommen zählt mit
	const by = (list) => {
		const seen = {};
		return Object.fromEntries((Array.isArray(list) ? list : []).map((r) => {
			const id = `${r.area}|${r.side || ''}`;
			seen[id] = (seen[id] || 0) + 1;
			return [`${id}|${seen[id]}`, r];
		}));
	};
	const b = by(base), l = by(local), s = by(server);
	const out = [];
	for (const k of new Set([...Object.keys(l), ...Object.keys(s)])) {
		const v = same(l[k], b[k]) ? s[k] : l[k] || (same(s[k], b[k]) ? null : s[k]);
		if (v) out.push(v);
	}
	return out.slice(0, MAX_RESTRICTIONS);
}

// Vor jedem Hochladen (Freunde F6, 3.6): ohne erteilte B gehen Einschränkungen und ärztliche Klärung nicht mehr hoch.
/**
 * Zusammenführen je Schlüssel (SYNC-05), `prefs` und `days` eine Ebene tiefer. Der Grabstein `cleared` („Trainingsprofil
 * löschen“ auf einem anderen Gerät) fällt, wenn hier danach etwas gespeichert wurde und er hier nicht steht: Speichern
 * und Einschränkungen nehmen ihn ausdrücklich weg, sonst wirkte eine neu eingetragene Einschränkung nicht.
 */
export function mergeCoach(base, local, server) {
	const out = mergeKeys(base, local, server, ['prefs', 'days']);
	// Hier gerade gelöscht („Trainingsprofil löschen“): dann bleibt es leer, auch wenn das andere Gerät noch etwas änderte
	const wiped = local?.cleared === true && base?.cleared !== true;
	if (wiped) { if (Array.isArray(local.restrictions)) out.restrictions = local.restrictions; else delete out.restrictions; }
	else if (Array.isArray(local?.restrictions) && Array.isArray(server?.restrictions)) out.restrictions = mergeRestrictions(base?.restrictions, local.restrictions, server.restrictions);
	if (out && typeof out === 'object' && local && typeof local === 'object' && local.cleared !== true) delete out.cleared;
	return out;
}
export const coach = userField('coach', {}, validCoach, { merge: mergeCoach, secret: true, beforeUpload: (v) => coachForUpload(v) });
/**
 * Nur „Was fällt schwer?“ gesetzt (z. B. „Nicht nötig“ ohne Trainingsprofil): gilt nicht als ausgefülltes Profil,
 * sonst stünde in den Einstellungen „Ausgefüllt“ und „Übernehmen“ schriebe `plan_applied` (G).
 */
const easeOnly = (c) =>
	Object.keys(c).every((k) => ['v', 'updated', 'prefs'].includes(k)) && Object.keys(isObj(c.prefs) ? c.prefs : {}).every((k) => EASE_PREFS.includes(k));
export const hasCoach = (c = coach.get()) => c?.v === 1 && !c.cleared && !easeOnly(c);

export { LEGACY_BEFORE, parsePbDate, isLegacyAccount };
/** Das angemeldete Konto (auch offline aus dem gespeicherten authStore). */
export const legacyAccount = () => isLegacyAccount(pb.authStore.record);

// Die folgenden Funktionen nehmen `legacy` (Bestandskonto?) als letzten Parameter; Vorgabe: das angemeldete Konto.
/** Hat der Nutzer über Einschränkungen entschieden? (Schlüssel vorhanden, auch [] oder Grabstein) */
export const restrictionsDecided = (c = coach.get()) => Array.isArray(c?.restrictions);
/** Schulter-Vorschlag noch offen? Nur bei Bestandskonten: ohne Entscheidung oder nach anderen Einschränkungen ohne Entscheidung darüber. */
export const legacyOpen = (c = coach.get(), legacy = legacyAccount()) => !!legacy && (!restrictionsDecided(c) || c.legacy_open === true);
/** Wirksame Einschränkungen: gespeicherte genau so; solange der Vorschlag offen ist, dazu [LEGACY_AVOID] (keine Hinweise). */
export const restrictionsOf = (c = coach.get(), legacy = legacyAccount()) => {
	const saved = restrictionsDecided(c) ? c.restrictions : [];
	return legacyOpen(c, legacy) ? [...saved, LEGACY_AVOID] : saved;
};
/** Schulter-Abfrage im Abschluss und im Bearbeiten (Lukas, 19. 12. 2026) und seit 31. 12. 2026 jede Anzeige eines
 * Schulterwerts samt Reiter im Verlauf (`shoulderEntries` in stats.js, `verlaufTabs` in nav.js): nur mit Schulter-Einschränkung im Profil
 * (auch dem Rückfall des offenen Vorschlags). Gesperrtes Profil zählt als „ja“, weil unbekannt nicht leer ist. */
export const asksShoulder = (c = coach.get(), legacy = legacyAccount()) => coach.locked?.() || restrictionsOf(c, legacy).some((r) => r.area === 'schulter');
/** Gespeicherte Einschränkung eines Bereichs (nicht der Rückfall). */
export const hasSavedArea = (area, c = coach.get()) => restrictionsDecided(c) && c.restrictions.some((r) => r.area === area);
export const avoidTags = (c = coach.get(), legacy = legacyAccount()) => new Set(restrictionsOf(c, legacy).flatMap((r) => r.avoid));
export const askTags = (c = coach.get(), legacy = legacyAccount()) => {
	const avoid = avoidTags(c, legacy);
	return new Set(restrictionsOf(c, legacy).flatMap((r) => r.ask).filter((t) => !avoid.has(t)));
};

/** { avoid: [{ tag, area }], ask: [{ tag, area }] } für eine Übung; Tags über stressOf (inkl. Rückfall aus dem Namen). */
export function exerciseFlags(ex, c = coach.get(), legacy = legacyAccount()) {
	const list = restrictionsOf(c, legacy);
	const out = { avoid: [], ask: [] };
	for (const tag of stressOf(ex)) {
		const a = list.find((r) => r.avoid.includes(tag));
		if (a) { out.avoid.push({ tag, area: a.area }); continue; }
		const q = list.find((r) => r.ask.includes(tag));
		if (q) out.ask.push({ tag, area: q.area });
	}
	return out;
}

/**
 * Eine Markierung je Übung für Picker und Übungskarte der Einheit (Meiden vor Klären, das Entscheidende zuerst und mit
 * Kurzlabel, damit es am Handy ganz lesbar bleibt; volles Label im title): { tone: 'avoid' | 'ask', text, title } oder null.
 */
export function exerciseFlag(ex, c = coach.get(), legacy = legacyAccount()) {
	const f = exerciseFlags(ex, c, legacy);
	if (f.avoid.length) {
		const text = `Meiden (${areaLabel(f.avoid[0].area) || 'Schulter'})`;
		return { tone: 'avoid', text, title: text };
	}
	if (f.ask.length) return { tone: 'ask', text: `Mit Behandlungsteam klären: ${stressShort(f.ask[0].tag)}`, title: `${stressLabel(f.ask[0].tag)} – mit Behandlungsteam klären` };
	return null;
}

/** Alter aus profile.birth_year (ganzzahlig) oder null. */
export const ageOf = (profile, now = new Date()) => {
	const y = Number(profile?.birth_year);
	return Number.isInteger(y) && y > 1900 && y <= now.getFullYear() ? now.getFullYear() - y : null;
};

/**
 * Krafttage: eigene Angabe, sonst Vorgabe nach Erfahrung – none/lt6m → 2 (ACSM 2009: Einsteiger 2–3 Tage),
 * 6m_2y → 3 (G), gt2y → 3 (G; ACSM 2009 nennt für Erfahrene 4–5 Tage, die App bleibt bewusst darunter).
 * Nur eine Vorgabe, keine Sperre (ACSM 2026: viele Pläne funktionieren); ohne Angabe 2.
 */
export function defaultKraftDays(c = coach.get()) {
	if (intIn(c?.days?.kraft, 1, 6)) return c.days.kraft;
	return c?.experience === '6m_2y' || c?.experience === 'gt2y' ? 3 : 2;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Ein Wert für die Zeile in den Einstellungen: „3× Kraft“, sonst ob schon etwas dasteht. */
export const coachShort = (c = coach.get()) => (c?.days?.kraft ? `${c.days.kraft}× Kraft` : hasCoach(c) || (restrictionsDecided(c) && c.restrictions.length) ? 'Ausgefüllt' : 'Noch offen');

/** Felder des Formulars je Frage des Trainingsprofils (Akkordeons, Verschlanken N15). */
export const QUESTION_FIELDS = {
	exp: ['experience'], time: ['kraft', 'ausdauer', 'minutes'], goal: ['goals'], med: ['medical_clearance'],
	day: ['activity', 'work', 'sit_hours'], focus: ['focus'], eq: ['equipment', 'gear', 'missing'], pref: ['split', 'supersets', 'likes', 'dislikes']
};

/** Fragen, deren Antwort im Formular `form` vom gespeicherten Stand `base` (beides `toCoachForm`) abweicht. */
export function changedQuestions(form, base) {
	const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
	return Object.keys(QUESTION_FIELDS).filter((q) => QUESTION_FIELDS[q].some((k) => !same(form?.[k], base?.[k])));
}

const MED_TEASER = { nein: 'Nichts ärztlich zu klären', ja: 'Gesundheitliche Gründe genannt', geklaert: 'Ärztlich geklärt' };
const label = (list, key) => (list.find((x) => x.key === key)?.label || '').replace(/\u200b/g, '');

/**
 * Kurzfassung der Antwort je Frage für den Teaser (Verschlanken N15), aus dem Formularstand: '' = noch offen.
 * Nur, was die Seite selbst zeigt; keine Körperwerte, keine Einordnung.
 */
export function coachTeasers(form = {}, { kraftDefault = 2 } = {}) {
	const f = form || {};
	const time = [
		f.kraft !== '' && f.kraft != null ? `${Number(f.kraft)}× Kraft` : '',
		f.ausdauer !== '' && f.ausdauer != null ? `${Number(f.ausdauer)}× Ausdauer` : '',
		f.minutes ? `${f.minutes}\u00a0min` : ''
	].filter(Boolean);
	const goals = GOALS.filter((g) => f.goals?.[g.key] > 0).sort((a, b) => f.goals[b.key] - f.goals[a.key]).map((g) => g.label);
	const day = [
		label(WORK, f.work),
		f.work === 'sitzend' && f.sit_hours !== '' && f.sit_hours != null ? `${f.sit_hours}\u00a0h Sitzen` : '',
		f.activity ? `Bewegung: ${label(ACTIVITY, f.activity).toLowerCase()}` : ''
	].filter(Boolean);
	const own = f.equipment === 'studio_klein' || f.equipment === 'zuhause';
	const eq = f.equipment ? [
		label(EQUIPMENT, f.equipment),
		own && Array.isArray(f.gear) ? (f.gear.length ? plural(f.gear.length, 'Gerät', 'Geräte') : 'ohne Gerät') : '',
		f.missing?.length ? plural(f.missing.length, 'Übung ausgeschlossen', 'Übungen ausgeschlossen') : ''
	].filter(Boolean) : f.missing?.length ? [plural(f.missing.length, 'Übung ausgeschlossen', 'Übungen ausgeschlossen')] : [];
	// Supersätze haben eine Vorgabe (an): allein nennt der Teaser sie als Vorgabe, nicht als Antwort
	const likes = f.likes?.length ? plural(f.likes.length, 'Lieblingsübung', 'Lieblingsübungen') : '';
	const dislikes = f.dislikes?.length ? `${f.dislikes.length} lieber nicht` : '';
	const prefAnswered = !!(f.split || likes || dislikes || f.supersets === false);
	const pref = prefAnswered ? [label(SPLIT, f.split), `Supersätze ${f.supersets === false ? 'aus' : 'an'}`, likes, dislikes].filter(Boolean) : [];
	return {
		exp: label(EXPERIENCE, f.experience),
		time: time.length ? time.join(' · ') : '',
		timeDefault: `Vorgabe ${kraftDefault}× Kraft`,
		goal: goals.join(' · '),
		// „Ja“ nennt die Markierung „Ärztlich klären“ (Seite); der Teaser wiederholt sie nicht (keine Dublette)
		med: MED_TEASER[f.medical_clearance] || '',
		day: day.join(' · '),
		focus: FOCUS_GROUPS.filter((g) => f.focus?.includes(g.key)).map((g) => g.label).join(' · '),
		eq: eq.join(' · '),
		pref: pref.join(' · '),
		prefDefault: 'Vorgabe Supersätze an'
	};
}

/** Formularmodell der Seite „Trainingsprofil“ (ohne Einschränkungen, die sofort gespeichert werden). */
export function toCoachForm(c = coach.get()) {
	const goals = Object.fromEntries(GOALS.map((g) => [g.key, 0]));
	for (const g of c.goals || []) goals[g.key] = g.weight;
	return {
		experience: c.experience || '',
		activity: c.activity || '',
		work: c.work || '',
		sit_hours: c.sit_hours ?? '',
		kraft: c.days?.kraft ?? '',
		ausdauer: c.days?.ausdauer ?? '',
		minutes: c.minutes || '',
		equipment: c.equipment || '',
		gear: Array.isArray(c.gear) ? [...c.gear] : null,
		missing: [...(c.missing || [])],
		goals,
		focus: [...(c.focus || [])],
		medical_clearance: c.medical_clearance || '',
		split: c.prefs?.split || '',
		supersets: c.prefs?.supersets ?? true,
		likes: [...(c.prefs?.likes || [])],
		dislikes: [...(c.prefs?.dislikes || [])],
		restrictions: restrictionsDecided(c) ? structuredClone(c.restrictions) : null,
		restrictionsTouched: false
	};
}

const num = (v) => (v === '' || v == null ? null : Number(v));
const FORM_KEYS = ['experience', 'activity', 'work', 'sit_hours', 'days', 'minutes', 'equipment', 'gear', 'missing', 'goals', 'focus', 'medical_clearance'];

/**
 * Formular → Profil auf dem gespeicherten Stand `base` (unbekannte Schlüssel, plan_applied bleiben).
 * Einschränkungen nur, wenn im Formular berührt; sonst bleibt der gespeicherte Wert bzw. kein Schlüssel.
 */
/**
 * Formular gegen einen neuen Kontostand nachführen (SEITEN-07): Antworten, die seit `saved` nicht angefasst wurden,
 * übernehmen den neuen Wert, geänderte bleiben. → { form, saved } oder null, wenn sich am Kontostand nichts geändert hat.
 */
export function adoptCoachForm(form, saved, next) {
	const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	if (eq(saved, next)) return null;
	const out = { ...form };
	for (const k of Object.keys(next)) if (eq(form[k], saved[k])) out[k] = next[k];
	return { form: out, saved: JSON.stringify(next) };
}

export function fromCoachForm(form, base = {}) {
	const o = { ...base };
	delete o.cleared;
	for (const k of FORM_KEYS) delete o[k];
	const set = (k, v) => { if (v !== '' && v != null && !(Array.isArray(v) && !v.length)) o[k] = v; };
	set('experience', form.experience);
	set('activity', form.activity);
	set('work', form.work);
	if (form.work === 'sitzend') set('sit_hours', num(form.sit_hours));
	const days = {};
	if (num(form.kraft) != null) days.kraft = num(form.kraft);
	if (num(form.ausdauer) != null) days.ausdauer = num(form.ausdauer);
	if (Object.keys(days).length) o.days = days;
	set('minutes', num(form.minutes));
	set('equipment', form.equipment);
	// auch [] = beantwortet; zuhause nur Geräte für daheim
	if (Array.isArray(form.gear)) o.gear = form.equipment === 'zuhause' ? form.gear.filter((k) => HOME_GEAR.includes(k)) : [...form.gear];
	set('missing', [...(form.missing || [])]);
	set('goals', GOALS.filter((g) => form.goals?.[g.key] > 0).map((g) => ({ key: g.key, weight: form.goals[g.key] })));
	set('focus', [...(form.focus || [])]);
	set('medical_clearance', form.medical_clearance);
	const prefs = { ...(isObj(base.prefs) ? base.prefs : {}) };
	for (const k of ['split', 'likes', 'dislikes']) delete prefs[k];
	if (form.split) prefs.split = form.split;
	prefs.supersets = form.supersets !== false;
	if (form.likes?.length) prefs.likes = [...form.likes];
	if (form.dislikes?.length) prefs.dislikes = [...form.dislikes];
	o.prefs = prefs;
	if (form.restrictionsTouched && Array.isArray(form.restrictions)) o.restrictions = structuredClone(form.restrictions);
	return validCoach(o);
}

/** Fehlertexte je Feld; leer = gültig. */
export function validateCoachForm(form) {
	const err = {};
	const check = (k, min, max, text) => {
		const v = num(form[k]);
		if (v != null && !intIn(v, min, max)) err[k] = text;
	};
	check('kraft', 1, 6, '1 bis 6 Tage');
	check('ausdauer', 0, 6, '0 bis 6 Tage');
	if (form.work === 'sitzend') check('sit_hours', 0, 16, '0 bis 16 Stunden');
	if (num(form.minutes) != null && !MINUTES.includes(num(form.minutes))) err.minutes = 'Dauer wählen';
	if ((form.focus || []).length > MAX_FOCUS) err.focus = `Höchstens ${MAX_FOCUS}`;
	return err;
}

const stamp = () => new Date().toISOString();

export const saveCoach = (form, base = coach.get()) => coach.set({ ...fromCoachForm(form, base), v: 1, updated: stamp() });

/**
 * Einschränkungen setzen (eigene Handlung je Gesundheitsangabe); null = wieder unentschieden (Rückgängig).
 * open: Schulter-Vorschlag bleibt offen. Vorgabe: offen bleibt er, wenn er es war und die Liste keine eigene
 * Schulter-Einschränkung enthält – eine andere Einschränkung (z. B. Knie) entscheidet nicht über die Schulter.
 * Übernehmen, Nicht übernehmen und „Einschränkungen löschen“ geben open: false.
 */
export function setRestrictions(list, { open, cleared = false, legacy = legacyAccount() } = {}) {
	const cur = coach.get();
	const c = { ...cur };
	delete c.cleared;
	if (cleared) c.cleared = true; // Rückgängig nach „Trainingsprofil löschen“: der Grabstein kommt zurück (A33)
	delete c.legacy_open;
	if (list === null) delete c.restrictions;
	else {
		c.restrictions = structuredClone(list);
		if (legacy && (open ?? (legacyOpen(cur, legacy) && !list.some((r) => r.area === 'schulter')))) c.legacy_open = true;
	}
	if (list?.length) c.v = 1;
	return coach.set({ ...c, updated: stamp() });
}

/** Stand der Einschränkungen für Rückgängig: { list, open, cleared } (list null = unentschieden; cleared = Grabstein). */
export const restrictionsState = (c = coach.get()) => ({ list: restrictionsDecided(c) ? structuredClone(c.restrictions) : null, open: c.legacy_open === true, ...(c?.cleared === true ? { cleared: true } : {}) });
export const restoreRestrictions = ({ list, open, cleared }) => setRestrictions(list, { open, cleared });

/**
 * „Was fällt schwer?“ setzen: { floor?, impact? } mit true/false, undefined = wieder nicht festgelegt (Rückgängig).
 * Speichert sofort; übrige Angaben und ein Grabstein bleiben (A15: nach „Trainingsprofil löschen“ hält ein Opt-out).
 */
export function setEase(patch = {}) {
	const c = { ...coach.get() };
	const prefs = { ...(isObj(c.prefs) ? c.prefs : {}) };
	for (const k of EASE_PREFS) {
		if (!(k in patch)) continue;
		if (typeof patch[k] === 'boolean') prefs[k] = patch[k];
		else delete prefs[k];
	}
	return coach.set({ ...c, prefs, v: 1, updated: stamp() });
}

/** Stand für Rückgängig: { floor, impact } (undefined = nicht festgelegt). */
export const easeState = (c = coach.get()) => Object.fromEntries(EASE_PREFS.map((k) => [k, typeof c?.prefs?.[k] === 'boolean' ? c.prefs[k] : undefined]));

/**
 * Ganzes Profil löschen: Grabstein ohne weitere Felder, die Vorschlagskarte kommt nicht wieder. Ein gesetztes „nicht
 * nötig“ (prefs.floor/impact = false) bleibt, sonst käme die BMI-Automatik ungefragt zurück (A15).
 */
export function clearCoach() {
	const p = coach.get()?.prefs;
	const keep = Object.fromEntries(EASE_PREFS.filter((k) => p?.[k] === false).map((k) => [k, false]));
	return coach.set({ v: 1, cleared: true, restrictions: [], ...(Object.keys(keep).length ? { prefs: keep } : {}), updated: stamp() });
}
/** Nur die Einschränkungen löschen (Entscheidung „keine“). */
export const clearRestrictions = () => setRestrictions([], { open: false });

/** Vorschlagskarte „Schulter · operiert“ zeigen? Nur bei Bestandskonten, solange über sie nicht entschieden ist. */
export const showLegacyCard = (c = coach.get(), legacy = legacyAccount()) => legacyOpen(c, legacy);
