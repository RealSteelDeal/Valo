// Planvorschlag (Trainer-Bericht 7.3): regelbasiert aus Trainingsprofil, Katalog, Verlauf und bisherigem
// Plan. Rein, ändert nichts – Anlegen und Übernehmen erledigt die Oberfläche (Onboarding /willkommen, Vorschau PlanPreview). Grundlagen
// wie im Plan-Check: Zahlen = Quellen aus sources.js, 'G' = Gestaltungsentscheidung (ohne Beleg),
// 'F' = Faustregel (ohne Beleg), 'eigen' = Angabe im Trainingsprofil. Die Übungsauswahl je Platz ist
// allgemeines Trainingswissen, nicht fachlich geprüft.
import { serverDate } from './dates.js';
import { routineLabel } from './routineName.js';
import { fromLegacy, routines as routineList } from './data.js';
import { patternOf, stressOf, trackingOf, newId } from './exercises.js';
import { primaryOf, planVolume, FOCUS_UNITS, COUNTED, GROUPS, MAJOR_GROUPS, fmtSets } from './volume.js';
import { avoidTags, askTags, restrictionsOf, restrictionsDecided, hasSavedArea, defaultKraftDays, ageOf, stressShort, areaLabel, STRESS_TAGS, MINUTES } from './coach.js';
import { normalizeGroups, estimateMinutes, trackingLookup, zone2Minutes, cardioMinutes } from './routine.js';
import { cutPlan, planSeconds } from './budget.js';
import { planCheck } from './plancheck.js';
import { routineFor, dayEntries, WEEK_ORDER } from './schedule.js';
import { muscleLabel } from './muscles.js';
import { gearAvailable, gearOk, gearMissing, missingText, gearOf, HOME_GEAR } from './gear.js';
import { isOutdoor } from './cardio.js';
import { goalWeights, currentWeight, heavyTarget, enduranceDays, enduranceGapText, goalsLine, weightReason, MUSCLE_REST_MIN, MUSCLE_SETS } from './coachGoals.js';
import { easeOf, isFloor, floorReason, floorKept, easeLine, easeWhy, NO_EASE } from './ease.js';
import { approxMinUp } from './format.js';

// ---------- Daten ----------

/**
 * Rangfolge je Platz („Katalogreihenfolge“, Bericht 7.3 Schritt 3; Auswahl (G)). Eigene Übungen danach, alphabetisch.
 * Katalog 3 steht hinter dem Bestand (Studio-Vorschläge bleiben gleich): geführt vor frei, schonend vor belastend,
 * ohne Gerät die einfachere Variante zuerst (G).
 */
export const SLOT_ORDER = {
	knie: ['bp', 'gs', 'ssk', 'ma_hack', 'lh_kniebeuge', 'eg_kniebeuge', 'eg_ausfall_r', 'eg_bulgar', 'eg_stepup', 'eg_ausfall_v', 'lh_front', 'lh_ausfall', 'ma_mp_kb', 'eg_ausfall_s', 'eg_wandsitz'],
	huefte: ['hy', 'gb', 'lh_hipthrust', 'kh_rdl', 'kt_swing', 'eg_bridge1', 'eg_rdl1', 'lh_rdl', 'lh_kreuz', 'lh_goodm'],
	druck_h: ['br', 'bpk', 'lse', 'kh_bank', 'kh_boden', 'eg_liegestuetz', 'ba_druck', 'lh_bank', 'kh_schraeg', 'lh_schraeg', 'ma_mp_bank', 'eg_ls_knie', 'eg_ls_ab', 'lh_eng'],
	zug_h: ['ru', 'rmb', 'kr', 'kh_rudern_sb', 'ba_rudern', 'eg_rudern', 'eg_tischrudern', 'lh_rudern'],
	zug_v: ['lz', 'lzk', 'kz', 'ba_latzug', 'eg_klimm_neg', 'eg_klimmzug'],
	rumpf: ['plk', 'bd', 'pp', 'db', 'rsm', 'eg_seitstuetz', 'ba_pallof', 'eg_hollow', 'eg_crunch', 'eg_superman', 'kh_farmer', 'ma_bauch', 'kb_crunch', 'eg_radcrunch', 'eg_mountain', 'kt_getup', 'eg_beinheben', 'eg_twist'],
	'arm:trizeps': ['tr', 'trm', 'tpe', 'ba_trizeps', 'kh_kickback', 'sz_french', 'kh_trizeps_ok', 'eg_trizeps'],
	'arm:bizeps': ['bi', 'kc', 'bim', 'kh_hammer', 'ba_curl', 'lh_curl', 'sz_curl', 'sz_scott', 'kh_konz'],
	'bein_iso:beinbeuger': ['bbm', 'ma_beinb_l', 'eg_nordic'],
	'bein_iso:waden': ['wh', 'ma_waden_si', 'ma_waden_st', 'eg_waden1'],
	'bein_iso:quadrizeps': ['bst'],
	schulterpflege: ['ar', 'pa', 'fp', 'rf', 'kh_revfly', 'ba_pa', 'ba_fp', 'ba_ar']
};
const SLOT_LABEL = {
	knie: 'Bein, kniebetont', huefte: 'Bein, hüftbetont', druck_h: 'Drücken waagrecht', druck_v: 'Drücken senkrecht',
	zug_h: 'Ziehen waagrecht', zug_v: 'Ziehen senkrecht', rumpf: 'Rumpf', 'arm:trizeps': 'Arm, Trizeps', 'arm:bizeps': 'Arm, Bizeps',
	'bein_iso:beinbeuger': 'Beinbeuger', 'bein_iso:waden': 'Waden', 'bein_iso:quadrizeps': 'Beinstrecker', schulterpflege: 'Schulterpflege'
};
// Minimum je eine Bein-, Zug- und Druckübung (Iversen 2021)
const REQUIRED = ['knie', 'huefte', 'druck_h', 'zug_h', 'zug_v'];
const RESERVE = 'Sätze mit 1–3\u00a0Wdh Reserve beenden.';

const slot = (slotKey, variant, group, sets, reps, rest) => ({ slot: slotKey, variant, group, sets, ...(reps ? { reps } : {}), ...(rest ? { rest } : {}) });
const toB = (slots) => slots.map((s) => ({ ...s, variant: s.slot === 'huefte' ? 1 : 2 })); // Hauptübung Hüfte bleibt (Kassiano 2022)

const UPPER = [
	slot('zug_v', 1, 'A', 3, '10–12'), slot('druck_h', 1, 'A', 3, '10–12', 90),
	slot('zug_h', 1, 'B', 3, '10–12'), slot('rumpf', 1, 'B', 2, '', 75),
	slot('arm:trizeps', 1, 'C', 3, '12–15'), slot('arm:bizeps', 1, 'C', 3, '12–15', 60)
];
const LOWER = [
	slot('knie', 1, 'A', 3, '8–12'), slot('schulterpflege', 1, 'A', 2, '12–15', 90),
	slot('huefte', 1, 'B', 3, '12–15'), slot('bein_iso:beinbeuger', 1, 'B', 3, '12–15', 75),
	slot('bein_iso:waden', 1, 'C', 2, '12–15'), slot('rumpf', 2, 'C', 2, '', 60)
];

/** Tages-Vorlagen (Werte aus Bericht 6 bzw. 5.3 der Spezifikation); `rest` nur am letzten Item der Gruppe. */
export const DAY_TEMPLATES = {
	full_a: {
		name: 'Ganzkörper · Beine', focus: 'knie', hint: `Schwerpunkt Oberschenkel vorne. ${RESERVE}`,
		slots: [
			slot('knie', 1, 'A', 3, '8–12'), slot('zug_v', 1, 'A', 3, '10–12', 90),
			slot('druck_h', 1, 'B', 3, '10–12'), slot('zug_h', 1, 'B', 3, '10–12', 75),
			slot('huefte', 1, 'C', 2, '12–15'), slot('rumpf', 1, 'C', 2, '', 60),
			slot('arm:trizeps', 1, 'D', 3, '12–15'), slot('arm:bizeps', 1, 'D', 3, '12–15', 60)
		]
	},
	full_b: {
		name: 'Ganzkörper · Rücken', focus: 'huefte', hint: `Schwerpunkt Gesäß, Oberschenkel hinten und Rücken, andere Geräte. ${RESERVE}`,
		slots: [
			slot('knie', 2, 'A', 3, '12–15'), slot('zug_h', 2, 'A', 3, '10–12', 90),
			slot('druck_h', 2, 'B', 3, '12–15'), slot('zug_v', 2, 'B', 3, '12–15', 75),
			slot('huefte', 1, 'C', 3, '12–15'), slot('rumpf', 2, 'C', 2, '', 60),
			slot('arm:trizeps', 2, 'D', 2, '12–15'), slot('arm:bizeps', 2, 'D', 2, '12–15', 60)
		]
	},
	upper_a: { name: 'Oberkörper A', focus: 'zug_v', hint: RESERVE, slots: UPPER },
	lower_a: { name: 'Unterkörper A', focus: 'knie', hint: RESERVE, slots: LOWER },
	upper_b: { name: 'Oberkörper B', focus: 'zug_v', hint: RESERVE, slots: toB(UPPER) },
	lower_b: { name: 'Unterkörper B', focus: 'huefte', hint: RESERVE, slots: toB(LOWER) },
	push: {
		name: 'Drücken', focus: 'druck_h', hint: RESERVE,
		slots: [slot('druck_h', 1, 'A', 3, '10–12'), slot('rumpf', 1, 'A', 2, '', 90), slot('druck_h', 2, 'B', 3, '12–15'), slot('schulterpflege', 1, 'B', 2, '12–15', 75), slot('arm:trizeps', 1, 'C', 3, '12–15', 60)]
	},
	pull: {
		name: 'Ziehen', focus: 'zug_v', hint: RESERVE,
		slots: [slot('zug_v', 1, 'A', 3, '10–12'), slot('rumpf', 2, 'A', 2, '', 90), slot('zug_h', 1, 'B', 3, '10–12'), slot('schulterpflege', 1, 'B', 2, '12–15', 75), slot('arm:bizeps', 1, 'C', 3, '12–15', 60)]
	},
	legs: {
		name: 'Beine', focus: 'knie', hint: RESERVE,
		slots: [slot('knie', 1, 'A', 3, '8–12'), slot('bein_iso:waden', 1, 'A', 2, '12–15', 90), slot('huefte', 1, 'B', 3, '12–15'), slot('bein_iso:beinbeuger', 1, 'B', 3, '12–15', 75), slot('rumpf', 3, 'C', 2, '', 60)]
	}
};

/**
 * Aufteilung nach Krafttagen (Bericht 7.3 Schritt 1): Routinen (Vorlagen) und ihre Folge über die Krafttage.
 * 2 Tage: Ganzkörper A/B (ACSM 2011, Ramos-Campo 2024; G), mit `ober_unter` Ober/Unter (Warnung).
 */
export const SPLITS = {
	1: { label: 'Ganzkörper', templates: ['full_a'], seq: [0] },
	2: { label: 'Ganzkörper A/B', templates: ['full_a', 'full_b'], seq: [0, 1] },
	'2u': { label: 'Ober-/Unterkörper', templates: ['upper_a', 'lower_a'], seq: [0, 1] },
	3: { label: 'Ganzkörper A/B/A', templates: ['full_a', 'full_b'], seq: [0, 1, 0] },
	4: { label: 'Ober-/Unterkörper × 2', templates: ['upper_a', 'lower_a', 'upper_b', 'lower_b'], seq: [0, 1, 2, 3] },
	5: { label: 'Drücken/Ziehen/Beine + Ober-/Unterkörper', templates: ['push', 'pull', 'legs', 'upper_a', 'lower_a'], seq: [0, 1, 2, 3, 4] },
	6: { label: 'Drücken/Ziehen/Beine × 2', templates: ['push', 'pull', 'legs'], seq: [0, 1, 2, 0, 1, 2] }
};

// (G) Wochentage: Krafttage möglichst verteilt, Ausdauer auf die übrigen
const KRAFT_DAYS = [1, 5, 3, 2, 4, 6, 0];
const AUSDAUER_DAYS = [3, 6, 2, 4, 0, 1, 5];
const DEFAULT_TIME = { kraft: '16:00', ausdauer: '08:00' };

const FOCUS_MIN = 10; // ACSM 2026
const MAX_USEFUL = 20; // ACSM 2026
const GROUP_MIN = 4; // Iversen 2021: mindestens 4 Sätze je Muskelgruppe und Woche
const MIN_GROUPS = ['brust', 'ruecken', 'beine', 'rumpf', 'arme']; // Gruppen mit eigenem Platz in den Tages-Vorlagen
// (G) Platz für ein Zusatz-Item je Schwerpunkt-Einheit (erster Muskel der Einheit)
const UNIT_SLOT = { brust: 'druck_h', ruecken_lat: 'zug_h', schultern: 'schulterpflege', bizeps: 'arm:bizeps', trizeps: 'arm:trizeps', quadrizeps: 'knie', gesaess: 'huefte', beinbeuger: 'bein_iso:beinbeuger', bauch: 'rumpf' };
const ZONE2_SEC = 1200;
const ZONE2_MAX_SEC = 1800; // (G)
const WARM_SEC = 600;
const HISTORY_DAYS = 84; // 12 Wochen
const HISTORY_MIN = 3;
const STANDARD_PREP = ['ar', 'pa', 'fp']; // Schulter-Vorbereitung der Standardvorlage
// (G) Vorbereitung ohne Kabelzug: dieselben Übungen mit Widerstandsband
export const PREP_SWAP = { ar: 'ba_ar', pa: 'ba_pa', fp: 'ba_fp' };
const SAME_PREP = { ...PREP_SWAP, ...Object.fromEntries(Object.entries(PREP_SWAP).map(([a, b]) => [b, a])) };
// Ziele einzelner Übungen: (G) wie bisher bzw. Zeit/Wdh je Seite; (F) Faustregeln für Get-up und Klimmzüge
export const TARGETS = {
	bd: { reps: '8', perSide: true }, db: { reps: '8', perSide: true }, eg_radcrunch: { reps: '8', perSide: true },
	pp: { reps: '10–12', perSide: true }, ba_pallof: { reps: '10–12', perSide: true },
	eg_seitstuetz: { reps: '30–45', perSide: true },
	kt_getup: { reps: '3', perSide: true },
	eg_klimmzug: { reps: '5–8', perSide: false },
	eg_klimm_neg: { reps: '3–5', perSide: false }
};

const groupLabel = (k) => GROUPS.find((g) => g.key === k)?.label || k;
const clone = (v) => JSON.parse(JSON.stringify(v));
const reason = (text, sources) => ({ text, sources });
const tagSources = (tag) => {
	const s = STRESS_TAGS.find((t) => t.key === tag)?.source;
	return Array.isArray(s) ? s : s && s !== 'regel' ? [s] : ['regel'];
};

/**
 * Ziel eines Platzes für die gewählte Übung (G): Rumpf-Plätze immer nach der Übung (Zeit „30–45“ s,
 * Bird-Dog und Dead Bug „8“ je Seite, übriges Eigengewicht „8–12“, mit Gewicht „10–12“, Pallof Press je Seite);
 * sonst die Wdh des Platzes, eine Zeitübung „30–45“. → { reps, perSide }
 */
export function defaultTarget(ex, s) {
	const tracking = trackingOf(ex);
	if (TARGETS[ex?.key]) return { ...TARGETS[ex.key] };
	if (s?.slot === 'rumpf') {
		if (tracking === 'time') return { reps: '30–45', perSide: false };
		if (tracking === 'bodyweight') return { reps: '8–12', perSide: false };
		return { reps: '10–12', perSide: false };
	}
	if (tracking === 'time') return { reps: '30–45', perSide: false };
	return { reps: s?.reps || '12–15', perSide: false };
}

const nearestMinutes = (m) => MINUTES.reduce((best, x) => (Math.abs(x - m) < Math.abs(best - m) ? x : best), MINUTES[0]);

/** Aktuelle Kraft-Routine: die des ersten Krafttags im Plan, sonst die erste aktive Kraft-Routine (Format 2). */
function currentKraft(current, exercises, phaseKey) {
	const list = (current?.list || []).filter((r) => r && !r.archived);
	const fromPlan = WEEK_ORDER.map((d) => dayEntries(current?.plan || [], d).map((e) => routineFor(e, list)).find((r) => r?.kind === 'kraft')).find(Boolean);
	const r = fromPlan || list.find((x) => x.kind === 'kraft');
	return r ? fromLegacy(r, phaseKey, exercises) : null;
}

/** Ziele des Profils mit dem aktuellen Gewicht (neuester Eintrag im Körper-Tab, sonst Profil) und dem Zielgewicht. */
const goalsOf = (coach, profile, body, goalStart) => goalWeights(coach, { weight: currentWeight(profile, body), goalKg: profile?.goal_kg, log: body, start: goalStart });

/**
 * Rahmen des Vorschlags (Schritt 1): Krafttage, Ausdauertage, Minuten, Aufteilung – auch Vorbelegung im Sheet.
 * Ohne eigene Angabe zu Ausdauertagen folgt die Vorgabe dem Ausdauer-Wochenziel der Ziele (höchstens 2, A23), sonst 1.
 */
export function frameOf({ coach = {}, exercises = [], current = { plan: [], list: [] }, phaseKey, profile = {}, body = [], goalStart = null } = {}) {
	const kraft = defaultKraftDays(coach);
	const target = Number.isInteger(coach?.days?.ausdauer) ? null : goalsOf(coach, profile, body, goalStart).endurance;
	const ausdauer = Number.isInteger(coach?.days?.ausdauer) ? coach.days.ausdauer : target ? enduranceDays(target, kraft) : 1;
	let minutes = coach?.minutes;
	if (!MINUTES.includes(minutes)) {
		const cur = currentKraft(current, exercises, phaseKey);
		const sec = cur ? planSeconds(cur.blocks || [], {}, { tracking: trackingLookup(exercises) }) : 0;
		minutes = sec > 0 ? nearestMinutes(Math.round(sec / 300) * 5) : 60;
	}
	const split = coach?.prefs?.split === 'ober_unter' ? 'ober_unter' : 'ganzkoerper';
	return { kraft, ausdauer, minutes, split };
}

// ---------- Kandidaten ----------

/**
 * Kontext für die Kandidatenwahl (Ausschlüsse, Vorlieben, Verlauf); auch für „Plan aktualisieren“.
 * `ease` (ease.js): „Am Boden“ sortiert um, nie aus; ohne Angabe wie bisher.
 */
export function makeCtx({ coach, exercises, entries, now, legacy, ease = NO_EASE }) {
	const decided = restrictionsDecided(coach);
	const from = new Date(now.getTime() - HISTORY_DAYS * 86400000);
	const history = {};
	for (const e of entries || []) {
		const d = serverDate(e.started);
		if (!(d >= from && d <= now)) continue;
		for (const key of new Set((e.sets || []).filter((x) => !x.type).map((x) => x.key))) history[key] = (history[key] || 0) + 1;
	}
	return {
		coach,
		exercises,
		byKey: Object.fromEntries(exercises.map((e) => [e.key, e])),
		est: { tracking: trackingLookup(exercises) },
		decided,
		avoid: avoidTags(coach, legacy),
		ask: askTags(coach, legacy),
		restrictions: restrictionsOf(coach, legacy),
		missing: new Set(coach?.missing || []),
		likes: new Set(coach?.prefs?.likes || []),
		dislikes: new Set(coach?.prefs?.dislikes || []),
		// Ausrüstung (gear.js): null = alles da; zuhause ohne Cardiogerät Zone 2 draußen (G)
		avail: gearAvailable(coach),
		equipment: coach?.equipment || '',
		history,
		ease
	};
}

/**
 * Platz einer bestehenden Übung für die Kandidatenwahl wie im Planvorschlag (G): Muster, bei „Arm isoliert“ und
 * „Bein isoliert“ mit dem Hauptmuskel. Ohne Kraft-Muster (Mobilität, Dehnen, Cardio, eigene ohne Muster) null.
 */
export function slotOf(ex) {
	const pattern = patternOf(ex);
	if (!pattern || ['cardio', 'dehnen', 'schulterpflege'].includes(pattern)) return null;
	if (pattern === 'arm' || pattern === 'bein_iso') {
		const m = primaryOf(ex);
		return m ? `${pattern}:${m}` : null;
	}
	return pattern;
}

const cardioGear = (ctx) => !ctx.avail || ctx.avail.has('cardio');

/**
 * Kandidaten eines Platzes in Rangfolge (Schritte 2/3), die wegen „Meiden“ ausgefallenen Tags und ob die
 * Ausrüstung etwas ausgeschlossen hat (`gearOut`). Ausrüstung filtert vor Vorlieben (G).
 */
export function ranking(slotKey, ctx) {
	const [pattern, muscle] = slotKey.split(':');
	const kinds = pattern === 'schulterpflege' ? ['kraft', 'schulter'] : ['kraft'];
	const avoided = new Set();
	const list = [];
	let gearOut = false;
	for (const ex of ctx.exercises) {
		if (ex.archived || !kinds.includes(ex.kind || 'kraft') || patternOf(ex) !== pattern) continue;
		if (muscle && primaryOf(ex) !== muscle) continue;
		if (ctx.missing.has(ex.key) || ctx.dislikes.has(ex.key)) continue;
		if (!gearOk(ex, ctx.avail)) {
			gearOut = true;
			continue;
		}
		const bad = stressOf(ex).filter((t) => ctx.avoid.has(t));
		if (bad.length) {
			bad.forEach((t) => avoided.add(t));
			continue;
		}
		list.push(ex);
	}
	const order = SLOT_ORDER[slotKey] || [];
	const idx = (ex) => (order.includes(ex.key) ? order.indexOf(ex.key) : order.length);
	const asks = (ex) => stressOf(ex).filter((t) => ctx.ask.has(t)).length;
	const hist = (ex) => ((ctx.history[ex.key] || 0) >= HISTORY_MIN ? 0 : 1);
	const liked = (ex) => (ctx.likes.has(ex.key) ? 0 : 1);
	// „Am Boden“ (B4/B5, G): selbst gesetzt vor dem Verlauf, die Automatik danach (ersetzt keine Übung mit Verlauf, [12])
	const floorMode = ctx.ease?.floor || '';
	const floor = (ex) => (floorMode && isFloor(ex) ? 1 : 0);
	const own = floorMode === 'own';
	list.sort((a, b) => liked(a) - liked(b) || asks(a) - asks(b) || (own && floor(a) - floor(b)) || hist(a) - hist(b) || (!own && floor(a) - floor(b)) || idx(a) - idx(b) || String(a.name).localeCompare(String(b.name), 'de'));
	return { list, avoided: [...avoided], gearOut };
}

/**
 * Welche Geräte einen leeren Platz füllen würden (G): die ersten zwei Kandidaten ohne Gerätefilter mit verschiedenen
 * fehlenden Geräten; zuhause nur Geräte für daheim. Kein Kauf-Rat. → „Widerstandsband oder Klimmzugstange, z. B. …“ | ''
 */
function gearHint(slotKey, ctx, chosen) {
	if (!ctx.avail) return '';
	const all = ranking(slotKey, { ...ctx, avail: null }).list.filter((ex) => !chosen.has(ex.key));
	const gear = [];
	const names = [];
	for (const ex of all) {
		const miss = gearMissing(ex, ctx.avail);
		if (!miss.length) continue;
		if (ctx.equipment === 'zuhause' && !miss.flat().every((k) => HOME_GEAR.includes(k))) continue;
		const text = missingText(miss);
		if (gear.includes(text)) continue;
		gear.push(text);
		names.push(ex.name);
		if (gear.length === 2) break;
	}
	return gear.length ? `${gear.join(' oder ')}, z.\u00a0B. ${names.join(' oder ')}` : '';
}

/** Warnung für einen leeren Platz: Ursache Geräte mit Ausweg, sonst die allgemeine Liste der Gründe. */
function slotWarning(slotKey, ctx, chosen, gearOut) {
	const hint = gearOut && (REQUIRED.includes(slotKey) || slotKey.startsWith('arm:')) ? gearHint(slotKey, ctx, chosen) : '';
	const label = SLOT_LABEL[slotKey];
	const text = hint ? `Keine Übung für ${label} mit deinen Geräten – möglich mit ${hint}` : `Keine passende Übung für ${label} – Einschränkung, fehlende Geräte oder ‚Lieber nicht‘`;
	return { id: `no_slot:${slotKey}`, text, sources: ['G'] };
}

// ---------- Ein Tag ----------

// Ohne Cardiogerät (G): gehen bzw. locker laufen, Ausdauer draußen; Items bleiben warm/z2 (alte Clients, sections.js)
const OUTDOOR = {
	warm: { name: 'Aufwärmen', hint: 'Zügig gehen, Treppe steigen oder auf der Stelle gehen – Puls langsam hochfahren.' },
	main: { name: 'Ausdauer · draußen', hint: 'Zügig gehen, bergauf gehen oder locker laufen – Sprechen geht noch.' }
};
const cardioBlock = (id, role, seconds, extra = {}, outdoor = false, activity = '') => ({
	id,
	type: 'cardio',
	name: outdoor ? OUTDOOR[role].name : role === 'warm' ? 'Aufwärmen' : 'Ausdauer',
	hint: outdoor ? OUTDOOR[role].hint : role === 'warm' ? 'Puls langsam hochfahren, locker bleiben.' : 'Locker, gleichmäßiges Tempo – du kannst noch in ganzen Sätzen sprechen.',
	optional: false,
	cardio: { role, zone2: role === 'main', activity: outdoor ? 'gehen' : activity, watts: 0, speed_kmh: 0, incline_pct: 0 },
	items: [{ id: newId('i', 6), exercise: role === 'warm' ? 'warm' : 'z2', seconds }],
	minutes: Math.round(seconds / 60),
	...extra
});

/**
 * Ausrüstung der Vorbereitung (G): Items ohne passende Ausrüstung über PREP_SWAP durch die Band-Variante ersetzen,
 * sonst weglassen. → { items, swapped: Set(itemIds) }
 */
function prepGear(items, ctx) {
	const swapped = new Set();
	const out = [];
	for (const it of items) {
		const ex = ctx.byKey[it.exercise];
		if (!ex || gearOk(ex, ctx.avail)) {
			out.push(it);
			continue;
		}
		const alt = ctx.byKey[PREP_SWAP[it.exercise]];
		if (alt && !alt.archived && !ctx.missing.has(alt.key) && gearOk(alt, ctx.avail) && !out.some((x) => x.exercise === alt.key)) {
			out.push({ ...it, exercise: alt.key });
			swapped.add(it.id);
		}
	}
	return { items: out, swapped };
}

const PREP_NOTE = { id: 'prep_gear', text: 'Schulter-Vorbereitung braucht ein Widerstandsband – ohne entfällt sie im Vorschlag.', sources: ['G'] };
const BAND_HINT = 'Leichtes Widerstandsband statt Kabelzug.';

/**
 * Vorbereitung (Schritt 5): Kopie des check-Blocks der aktuellen Kraft-Routine, sonst bei gespeicherter Schulter-Einschränkung
 * die Standard-Vorbereitung; ohne passende Ausrüstung mit Band bzw. ohne (Notiz). → { block, why, swapped } | { note } | null
 */
function prepFor(ctx, cur) {
	const check = (cur?.blocks || []).find((b) => b?.type === 'check');
	let block;
	let why;
	if (check) {
		block = { ...clone(check), id: 'p' };
		why = reason('Vorbereitung aus deiner bisherigen Routine – kein unnötiger Wechsel', [12]);
	} else {
		if (!hasSavedArea('schulter', ctx.coach)) return null;
		const items = STANDARD_PREP.filter((k) => ctx.byKey[k] && !ctx.byKey[k].archived && !ctx.missing.has(k)).map((exercise) => ({ id: newId('i', 6), exercise, sets: 1, reps: '15' }));
		if (!items.length) return null;
		block = { id: 'p', type: 'check', name: 'Schulter-Vorbereitung', hint: 'Alles am Kabelzug, sehr leichtes Gewicht.', optional: false, items };
		why = reason('Schulter-Vorbereitung wegen deiner Einschränkung', [45]);
	}
	const { items, swapped } = prepGear(block.items || [], ctx);
	if (!items.length) return { note: PREP_NOTE };
	block.items = items;
	if (swapped.size) block.hint = BAND_HINT;
	block.minutes = estimateMinutes({ type: 'check', items }, ctx.est);
	return { block, why, swapped };
}

// Geräte, die selbst Last bringen (G): ohne eines davon (z. B. Eigengewicht mit optionalem Gewicht, nur Bank oder Barren)
// gibt es nichts zum Beladen, der schwerere Bereich passt dann nicht. Unbekannte Ausrüstung (eigene Übungen) zählt als beladbar.
const LOAD_GEAR = ['langhantel', 'sz', 'kurzhantel', 'kettlebell', 'kabel', 'maschine'];
const loadable = (ex) => {
	const g = gearOf(ex);
	return !g || g.flat().some((k) => LOAD_GEAR.includes(k));
};

/**
 * Ziel Kraft (Z2) an der Übung des ersten Platzes: nur Gewicht × Wdh und Gegengewicht mit Gerät für Last, nicht bei
 * offener Klären-Frage oder Meiden-Tag (G; kein Weiterreichen an eine andere Übung). → 'heavy' | 'ask' | 'plain'
 */
function heavyFor(ex, ctx) {
	if (!['weight_reps', 'assisted'].includes(trackingOf(ex)) || !loadable(ex)) return 'plain';
	return stressOf(ex).some((t) => ctx.ask.has(t) || ctx.avoid.has(t)) ? 'ask' : 'heavy';
}

function buildDay(tplKey, ctx, prep, { supersets, kraftDays, heavy = null, restMin = 0 }) {
	const tpl = DAY_TEMPLATES[tplKey];
	const reasons = {};
	const warnings = [];
	const add = (id, r) => (reasons[id] ||= []).push(r);
	// Was die Vorbereitung schon macht, kommt nicht noch einmal (auch nicht als Kabel- bzw. Band-Variante)
	const chosen = new Set((prep?.block?.items || []).flatMap((it) => [it.exercise, SAME_PREP[it.exercise]]).filter(Boolean));
	const items = [];
	const restOf = {};
	const slots = {}; // Item-id → Platz (für „Plan aktualisieren“: welcher Platz füllt eine Lücke im Plan-Check)
	const isB = tplKey.endsWith('_b');
	const eased = new Set(); // Modi von „Am Boden“, die hier eine Wahl geändert haben
	let heavyId = '';
	// „Am Boden“ (ease.js): dieselbe Wahl ohne Umsortieren, um zu sehen, ob sich etwas ändert (nur dann ein Grund)
	const plain = ctx.ease?.floor ? { ...ctx, ease: NO_EASE } : null;
	for (const s of tpl.slots) {
		if (s.rest) restOf[s.group] = s.rest;
		// (G) Supersatz-Partner nie mit demselben Hauptmuskel (Gegenspieler oder fachfremd, Paz 2017)
		const partners = items.filter((it) => it.group === s.group).map((it) => primaryOf(ctx.byKey[it.exercise]));
		const pick = (c) => {
			const r = ranking(s.slot, c);
			const open = r.list.filter((ex) => !chosen.has(ex.key));
			const fitting = open.filter((ex) => !partners.includes(primaryOf(ex)));
			const pool = fitting.length ? fitting : open;
			return { ...r, fitting, pool, ex: pool[s.variant - 1] || pool.at(-1) };
		};
		const { avoided, gearOut, fitting, pool, ex } = pick(ctx);
		if (!pool.length) {
			warnings.push(slotWarning(s.slot, ctx, chosen, gearOut));
			continue;
		}
		const was = plain && pick(plain).ex;
		chosen.add(ex.key);
		const target = defaultTarget(ex, s);
		const id = newId('i', 6);
		const solo = !fitting.length && partners.length > 0;
		const z2 = heavy && s === tpl.slots[0] ? heavyFor(ex, ctx) : '';
		if (z2 === 'heavy') {
			target.reps = heavy.reps;
			heavyId = id;
		}
		items.push({ id, exercise: ex.key, group: s.group, sets: s.sets, reps: target.reps, rest: 0, perSide: target.perSide, solo });
		slots[id] = s.slot;
		add(id, REQUIRED.includes(s.slot) ? reason(`${SLOT_LABEL[s.slot]} – je eine Übung für Beine, Ziehen und Drücken als Minimum`, [11]) : reason(SLOT_LABEL[s.slot], ['G']));
		if (ctx.likes.has(ex.key)) add(id, reason('Lieblingsübung', ['eigen']));
		// Grund nur, wenn die Reihenfolge eine Bodenübung durch eine ohne Boden ersetzt hat; verschiebt sie nur die
		// Variante (Tag B), sodass eine Bodenübung bleibt, gilt wie sonst „keine weitere passende Übung ohne Boden“
		if (was && was.key !== ex.key && isFloor(was) && !isFloor(ex)) {
			add(id, floorReason(ctx.ease.floor));
			eased.add(ctx.ease.floor);
		} else if (plain && isFloor(ex) && pool.indexOf(ex) >= pool.filter((x) => !isFloor(x)).length) add(id, floorKept(!pool.some((x) => !isFloor(x))));
		const n = ctx.history[ex.key] || 0;
		if (n >= HISTORY_MIN) add(id, reason(`${n} Einheiten Verlauf – kein unnötiger Wechsel`, [12]));
		if (!pool[s.variant - 1] && s.variant > 1) add(id, reason('Nur eine passende Übung', ['G']));
		else if (isB && s.variant > 1) add(id, reason('Variante für Tag B: anderes Gerät, gleiche Bewegung', [12]));
		else if (isB && s.slot === tpl.focus && kraftDays > 1) add(id, reason('Hauptübung bleibt an beiden Tagen', [12]));
		if (ctx.decided && avoided.length) {
			const areas = [...new Set(avoided.map((t) => areaLabel(ctx.restrictions.find((r) => r.avoid.includes(t))?.area)).filter(Boolean))];
			add(id, reason(`ohne gemiedene Belastung (${areas.join(', ') || 'Einschränkung'})`, ['eigen']));
		}
		if (gearOut) add(id, reason('passend zu deinen Geräten', ['eigen']));
		for (const t of stressOf(ex).filter((t) => ctx.ask.has(t))) add(id, reason(`${stressShort(t)}: mit Behandlungsteam klären`, tagSources(t)));
		if (target.perSide) add(id, reason('je Seite', ['G']));
		if (solo) add(id, reason('Kein Supersatz: nur Übungen mit demselben Hauptmuskel übrig', [27]));
		add(id, reason('2–3 Sätze je Übung', [1]));
		if (z2 === 'heavy') add(id, reason(`${heavy.reps}\u00a0Wdh mit 1–3\u00a0Wdh Reserve, ${heavy.why}: Maximalkraft steigt mehr mit schweren Lasten und wenn die Übung früh in der Einheit kommt. Den belegten Bereich (ab 80\u00a0% der Maximallast) erreicht es nur teilweise; das genaue Fenster ist eine Faustregel.`, [1, 72, 'F']));
		if (z2 === 'ask') add(id, reason('Hier bleibt der übliche Wdh-Bereich, weil die Übung eine Belastung hat, die du mit deinem Behandlungsteam klären willst.', ['G']));
		if (z2 === 'plain') add(id, reason('Hier bleibt der übliche Wdh-Bereich: ohne Zusatzgewicht bzw. bei Wiederholungen oder Zeit gibt es keinen schwereren Bereich.', ['G']));
	}
	// Pause am letzten Item der Gruppe; ohne Supersätze (bzw. bei gleichem Hauptmuskel) je Item die Pause der Gruppe
	const byGroup = {};
	for (const it of items) (byGroup[it.group] ||= []).push(it);
	// Muskelaufbau (A8): Gruppenpausen unter 75 s auf 75 s; Ziel Kraft (Z2): an der ersten Hauptübung mindestens 120 s
	// (im Supersatz die Pause der Gruppe, sonst nur dieses Item). Pausen werden nie gesenkt.
	const lifted = (sec) => (restMin && sec > 0 && sec < restMin ? restMin : sec);
	const heavyRest = (sec) => Math.max(sec, heavy?.rest || 0);
	for (const [g, list] of Object.entries(byGroup)) {
		const split = supersets === false || list.some((it) => it.solo);
		const base = lifted(restOf[g] || 0);
		if (split) list.forEach((it) => Object.assign(it, { group: '', rest: it.id === heavyId ? heavyRest(base) : base }));
		else list.at(-1).rest = list.some((it) => it.id === heavyId) ? heavyRest(base) : base;
		for (const it of list) {
			if (!it.rest) continue;
			if (it.rest > base) add(heavyId, reason(`${it.rest / 60}\u00a0min Pause: Mit Trainingserfahrung braucht maximale Kraft eher längere Pausen`, [75, 'G']));
			else if (base > (restOf[g] || 0)) add(it.id, reason(`${base}\u00a0s Pause für Muskelaufbau: Über 60\u00a0s gibt es eventuell einen kleinen Vorteil, 75\u00a0s sind von der App festgelegt`, [77, 'G']));
		}
	}
	// normalizeGroups benennt fortlaufend neu; ein Supersatz mit nur noch einer Übung wird Einzelübung
	const norm = normalizeGroups(items);
	for (const it of norm) if (it.group) add(it.id, reason('Supersatz mit Gegenspieler – gleiches Volumen in kürzerer Zeit', [27]));
	const perSide = norm.filter((it) => it.perSide);
	const sideNote = perSide.map((it) => `${ctx.byKey[it.exercise]?.name || it.exercise}: ${it.reps} je Seite.`).join(' ');
	const setsItems = norm.map((it) => ({ id: it.id, exercise: it.exercise, ...(it.group ? { group: it.group } : {}), sets: it.sets, reps: it.reps, ...(Number(it.rest) > 0 ? { rest: Number(it.rest) } : {}) }));
	const setsBlock = { id: 'k', type: 'sets', name: 'Kraft', hint: [tpl.hint, sideNote].filter(Boolean).join(' '), optional: false, items: setsItems };
	setsBlock.minutes = estimateMinutes(setsBlock, ctx.est);
	const outdoor = !cardioGear(ctx);
	const blocks = [cardioBlock('w', 'warm', WARM_SEC, {}, outdoor, ctx.cardioPick?.warm)];
	if (prep?.block) {
		const p = clone(prep.block);
		blocks.push(p);
		for (const it of p.items) {
			add(it.id, prep.why);
			if (prep.swapped.has(it.id)) add(it.id, reason('Vorbereitung mit Band statt Kabelzug – passend zu deinen Geräten', ['G']));
			for (const t of stressOf(ctx.byKey[it.exercise]).filter((t) => ctx.ask.has(t))) add(it.id, reason(`${stressShort(t)}: mit Behandlungsteam klären`, tagSources(t)));
		}
	}
	if (setsItems.length) blocks.push(setsBlock);
	blocks.push(cardioBlock('z', 'main', ZONE2_SEC, {}, outdoor, ctx.cardioPick?.main));
	return { name: tpl.name, kind: 'kraft', blocks, reasons, warnings, tplKey, slots, heavied: !!heavyId, eased: [...eased] };
}

// ---------- Woche ----------

const setsItemsOf = (r) => r.blocks.filter((b) => b.type === 'sets').flatMap((b) => b.items);
const keysOf = (r) => r.blocks.filter((b) => b.type !== 'cardio').flatMap((b) => b.items.map((it) => it.exercise));
const refreshMinutes = (r, est) => r.blocks.forEach((b) => (b.minutes = estimateMinutes(b, est)));

/** Wochen-Sätze der Krafttage (Folge `seq` über die Routinen) über planVolume. */
function weekVolume(kraft, seq, ctx, phaseKey) {
	const list = kraft.map((r, i) => ({ ...r, id: `k${i}`, format: 2 }));
	const plan = seq.map((ri, d) => ({ day: d, time: '16:00', kind: 'kraft', routine: `k${ri}`, optional: false }));
	return planVolume(plan, list, ctx.exercises, { phaseKey });
}

const uniqueName = (name, taken) => {
	if (!taken.has(name)) return name;
	let n = 2;
	while (taken.has(`${name} (${n})`)) n++;
	return `${name} (${n})`;
};

/**
 * Regelbasierter Planvorschlag. Ändert nichts. Eingaben: coach (coach.js), profile, exercises (Katalog),
 * entries (buildEntries, für „schon Verlauf“), current: { plan, list } (Vorbereitung, Tage, Uhrzeiten),
 * phaseKey (phaseAt(cachedPhaseLog(), now), für Routinen im Format 1), legacy (Bestandskonto, Vorgabe das
 * angemeldete Konto; nur dann gilt ohne Entscheidung der Meiden-Rückfall, siehe coach.js), body (users.body_log,
 * aktuelles Gewicht für das Ziel Gewicht). Ziele (coach.goals) wirken über coachGoals.js; ohne Ziele wie bisher.
 * → { split, splitLabel, frame, routines: [{ name, kind, blocks (Format 2, ohne Block-IDs), reasons: { itemId: [Reason] }, slots: { itemId: Platz } }],
 *     plan: [{ day, time, kind, routineIndex | routineId, optional }], volume, check (planCheck),
 *     warnings: [{ id, text, sources }], notes: [{ id, text, sources }], intro: [{ text, sources }],
 *     minutes: [je Routine geschätzt], sets: [je Routine], replaced: [{ day, routine }],
 *     goals: null | { line, reasons: [Reason], target, planned } }
 * Reason: { text, sources: [n | 'G' | 'F' | 'eigen'] }
 */
export function suggestPlan({ coach = {}, profile = {}, body = [], goalStart = null, exercises = [], entries = [], current = { plan: [], list: [] }, now = new Date(), phaseKey, legacy, cardioLast = {} } = {}) {
	const ease = easeOf({ coach, profile, body });
	const ctx = makeCtx({ coach, exercises, entries, now, legacy, ease });
	// „Stoßbelastung“ (B4, A13): Rad vorbelegen, nur wenn die letzte Wahl der Rolle Laufband laufen ist oder fehlt (G);
	// draußen (ohne Cardiogerät) bleibt „gehen“. tl-cardio-last: { warm, cardio }, als Option, damit es rein bleibt.
	const radFor = (last) => (ease.impact && cardioGear(ctx) && (!last || last === 'laufband_laufen') ? 'rad' : '');
	ctx.cardioPick = { warm: radFor(cardioLast?.warm), main: radFor(cardioLast?.cardio) };
	const gw = goalsOf(coach, profile, body, goalStart);
	const frame = frameOf({ coach, exercises, current, phaseKey, profile, body, goalStart });
	const { kraft: k } = frame;
	let a = frame.ausdauer;
	const minutes = frame.minutes;
	const target = (minutes + 5) * 60; // (G) Toleranz für die Ungenauigkeit der Schätzung
	const warnings = [];
	const notes = [];
	const warn = (w) => { if (!warnings.some((x) => x.id === w.id)) warnings.push(w); };
	const note = (n) => { if (!notes.some((x) => x.id === n.id)) notes.push(n); };

	// 1. Aufteilung
	let splitKey = String(k);
	if (k === 2 && frame.split === 'ober_unter') {
		splitKey = '2u';
		warn({ id: 'split_once', text: 'Jede Muskelgruppe nur 1× pro Woche – unter der ACSM-Empfehlung, für genau dieses Schema gibt es keine direkte Studie', sources: [3, 30, 31] });
	} else if (frame.split === 'ober_unter' && (k === 1 || k === 3))
		notes.push({ id: 'split_ignored', text: `Ober-/Unterkörper passt nicht zu ${k}× Kraft pro Woche – der Vorschlag nimmt Ganzkörper.`, sources: ['G'] });
	if (k === 1) warn({ id: 'one_day', text: 'Nur 1× Kraft – Leitlinien nennen mindestens 2 Tage pro Woche.', sources: [3, 35] });
	const split = SPLITS[splitKey];

	// 2.–5. Tage aus den Vorlagen
	const cur = currentKraft(current, exercises, phaseKey);
	const prep = prepFor(ctx, cur);
	if (prep?.note) note(prep.note);
	const supersets = coach?.prefs?.supersets !== false;
	const ht = heavyTarget(gw, coach?.experience);
	const heavy = ht && { ...ht, why: gw.w.muskel > 0 ? 'weil du Kraft vor Muskelaufbau gewichtet hast' : 'weil dir Kraft wichtig ist' };
	const restMin = gw.muscle ? MUSCLE_REST_MIN : 0;
	let kraft = split.templates.map((t) => {
		const day = buildDay(t, ctx, prep, { supersets, kraftDays: k, heavy, restMin });
		day.warnings.forEach(warn);
		return day;
	});
	if (k === 1) kraft[0].name = 'Ganzkörper';

	// 6. Zeit: kürzen wie „Wenig Zeit?“, Untergrenze 2 Sätze (ACSM 2026), Schwerpunkt zuletzt (G);
	// Ziele mit Kraft vor Ausdauer (K > A, Z3): Zone 2 vor den Sätzen
	const focusMuscles = new Set((coach?.focus || []).flatMap((g) => (FOCUS_UNITS[g] || []).flat()));
	const isFocusItem = (it) => focusMuscles.has(primaryOf(ctx.byKey[it.exercise]));
	const seconds = (r) => planSeconds(r.blocks, {}, ctx.est);
	for (const r of kraft) {
		if (seconds(r) <= target) continue;
		const res = cutPlan(r.blocks, minutes + 5, { minSets: 2, later: isFocusItem, tracking: ctx.est.tracking, zone2First: gw.zone2First });
		r.blocks = res.blocks.filter((b) => !res.skip[b.id]);
		for (const c of res.changes) if (c.kind === 'sets') for (const id of c.itemIds) (r.reasons[id] ||= []).push(reason(`gekürzt wegen ${minutes}\u00a0min, Reihenfolge wie ‚Kürzer‘ (von der App festgelegt)`, ['G']));
		if (res.fits) continue;
		r.blocks = r.blocks.filter((b) => !(b.type === 'cardio' && b.cardio?.zone2));
		warn({ id: 'zone2_dropped', text: `Ausdauer passt nicht in ${minutes}\u00a0min – Ausdauer dann an eigenen Tagen`, sources: ['G'] });
		if (seconds(r) > target) warn({ id: `too_long:${r.tplKey}`, text: `${routineLabel(r.name)}: ca. ${approxMinUp(seconds(r) / 60)}\u00a0min – kürzer geht nur mit weniger Übungen`, sources: ['G'] });
	}

	// 7. Schwerpunkt (Bericht 7.3 Schritt 5): etwa 10 Sätze je Muskelgruppe (ACSM 2026). Ziel Muskelaufbau (A6):
	// dasselbe für die übrigen großen Gruppen, nur innerhalb der Minuten; ohne Rumpf (G: kein Bauchprogramm als Pflicht)
	const vol = () => weekVolume(kraft, split.seq, ctx, phaseKey);
	const allFit = (list) => list.every((r) => seconds(r) <= target);
	const focusList = coach?.focus || [];
	const muscleList = gw.muscle ? MAJOR_GROUPS.filter((g) => g !== 'rumpf' && !focusList.includes(g)) : [];
	const raiseGroup = (g) => {
		const byGoal = !focusList.includes(g);
		let f = vol().focus[g];
		if (!f || f.sets >= FOCUS_MIN) return;
		const unit = f.unit;
		const inUnit = (it) => unit.includes(primaryOf(ctx.byKey[it.exercise]));
		const raised = clone(kraft);
		let changed = false;
		for (const r of raised) for (const it of setsItemsOf(r)) if (inUnit(it) && it.sets < 3) { it.sets = 3; changed = true; }
		if (changed && allFit(raised)) {
			raised.forEach((r) => refreshMinutes(r, ctx.est));
			kraft = raised;
		}
		f = vol().focus[g];
		if (f.sets >= FOCUS_MIN) return;
		const slotKey = UNIT_SLOT[unit[0]];
		const week = new Set(kraft.flatMap(keysOf));
		const ex = slotKey && ranking(slotKey, ctx).list.find((x) => !week.has(x.key));
		if (ex) {
			const t = defaultTarget(ex, { slot: slotKey, reps: '12–15' });
			const id = newId('i', 6);
			const withExtra = clone(kraft);
			for (const r of withExtra) {
				const b = r.blocks.find((x) => x.type === 'sets');
				if (!b) continue;
				b.items.push({ id, exercise: ex.key, sets: 2, reps: t.reps, rest: restMin || 60 });
				r.slots = { ...r.slots, [id]: slotKey };
				(r.reasons[id] ||= []).push(byGoal ? reason(`Zusatz für Muskelaufbau ${groupLabel(g)} – etwa 10 Sätze pro Woche`, [1, 9]) : reason(`Zusatz für den Schwerpunkt ${groupLabel(g)} – etwa 10 Sätze pro Woche`, [1]), reason('2–3 Sätze je Übung', [1]));
				if (restMin) r.reasons[id].push(reason(`${restMin}\u00a0s Pause für Muskelaufbau: Über 60\u00a0s gibt es eventuell einen kleinen Vorteil, 75\u00a0s sind von der App festgelegt`, [77, 'G']));
				if (t.perSide) r.reasons[id].push(reason('je Seite', ['G']));
			}
			if (allFit(withExtra)) {
				withExtra.forEach((r) => refreshMinutes(r, ctx.est));
				kraft = withExtra;
			}
		}
		f = vol().focus[g];
		if (f.sets >= FOCUS_MIN) return;
		if (byGoal) note({ id: `muscle:${g}`, text: `Muskelaufbau ${groupLabel(g)}: ${fmtSets(f.sets)} von etwa ${MUSCLE_SETS} Sätzen pro Woche – mehr geht mit mehr Zeit oder einem weiteren Kraft-Tag`, sources: [1, 9] });
		else warn({ id: `focus:${g}`, text: `Schwerpunkt ${groupLabel(g)}: ${fmtSets(f.sets)} von 10 Sätzen – mehr geht mit mehr Zeit oder einem weiteren Kraft-Tag`, sources: [1] });
	};

	// 7b. Zone 2 verlängern, solange an allen Krafttagen 10 min Luft bleibt (G: Ausdauer zuerst)
	const zone2Of = (r) => r.blocks.find((b) => b.type === 'cardio' && b.cardio?.zone2);
	const extendZone2 = () => {
		while (kraft.every((r) => zone2Of(r) && seconds(r) + 600 <= minutes * 60 && Number(zone2Of(r).items[0].seconds) + 300 <= ZONE2_MAX_SEC))
			for (const r of kraft) {
				const z = zone2Of(r);
				z.items[0].seconds = Number(z.items[0].seconds) + 300;
				z.minutes = Math.round(z.items[0].seconds / 60);
			}
	};

	// Der Schwerpunkt ist eine ausdrückliche Wahl und kommt immer zuerst. Die Zusätze für Muskelaufbau nutzen die übrige
	// Zeit nur vor der Zone-2-Verlängerung, wenn die Kraft-Seite höher gewichtet ist (K > A, Z3); sonst bleibt es bei
	// „Ausdauer zuerst“ und sie bekommen, was danach noch übrig ist (G)
	focusList.forEach(raiseGroup);
	if (gw.zone2First) {
		muscleList.forEach(raiseGroup);
		extendZone2();
	} else {
		extendZone2();
		muscleList.forEach(raiseGroup);
	}

	const v = vol();
	for (const m of COUNTED) {
		const n = v.muscles[m]?.sets || 0;
		if (n > MAX_USEFUL) warn({ id: `over20:${m}`, text: `${muscleLabel(m)}: ${fmtSets(n)} Sätze pro Woche – über etwa 20 bringt es kaum mehr`, sources: [1] });
	}
	for (const g of MIN_GROUPS) {
		const n = v.groups[g]?.sets || 0;
		if (n < GROUP_MIN) warn({ id: `min4:${g}`, text: `${groupLabel(g)}: ${fmtSets(n)} Sätze pro Woche – als Minimum gelten etwa 4`, sources: [11] });
	}
	if ((v.groups.schultern?.sets || 0) < GROUP_MIN)
		notes.push({
			id: 'shoulder_indirect',
			text: `Schultern werden über das Drücken mittrainiert. ${hasSavedArea('schulter', coach) ? 'Direkte Übungen meidet der Plan wegen der Einschränkung.' : 'Eine eigene Schulterübung sieht der Vorschlag nicht vor.'}`,
			sources: ['G']
		});

	// 10. Wochentage (vor 8, damit die Ausdauertage freie Tage bekommen)
	const list = (current?.list || []).filter((r) => r && !r.archived);
	const plan = current?.plan || [];
	const kindOf = (e) => routineFor(e, list)?.kind || e?.kind;
	const daysOf = (kind) => new Set(plan.filter((e) => kindOf(e) === kind).map((e) => e.day));
	const prevK = daysOf('kraft');
	const kDays = [...KRAFT_DAYS.filter((d) => prevK.has(d)), ...KRAFT_DAYS.filter((d) => !prevK.has(d))].slice(0, k);
	if (k + a > 7) {
		warn({ id: 'days_over', text: `${k}× Kraft und ${a}× Ausdauer sind mehr als 7 Tage – Ausdauer gekürzt`, sources: ['G'] });
		a = 7 - k;
	}
	const prevA = daysOf('ausdauer');
	const freeA = AUSDAUER_DAYS.filter((d) => !kDays.includes(d));
	const aDays = [...freeA.filter((d) => prevA.has(d)), ...freeA.filter((d) => !prevA.has(d))].slice(0, a);
	const timeOf = (day, kind) => {
		const es = dayEntries(plan, day);
		return (es.find((e) => kindOf(e) === kind) || es[0])?.time || DEFAULT_TIME[kind];
	};

	// 8. Ausdauertage: vorhandene Ausdauer-Routine, sonst eine neue; zählt zum Soll (WHO 2020, ACSM 2011).
	// Ohne Cardiogerät nur eine, deren Cardio-Blöcke draußen vorgeben (G), sonst eine neue mit „Ausdauer · draußen“.
	const outdoor = !cardioGear(ctx);
	const outdoorOk = (r) => (r.blocks || []).filter((b) => b?.type === 'cardio').every((b) => isOutdoor(b.cardio?.activity));
	const endurance = list.find((r) => r.kind === 'ausdauer' && (!outdoor || outdoorOk(r)));
	const extraRoutines = [];
	// Ziele (Z1/Z3): Ausdauer-Block der neuen Ausdauer-Routine = Lücke zum Ausdauer-Wochenziel je Ausdauertag ohne das
	// Aufwärmen, 30–60 min (G). Gezählt werden alle Cardio-Minuten (Aufwärmen und Ausdauer, ein Topf seit 7. 12. 2026).
	const warmMin = WARM_SEC / 60;
	const kraftZone2 = split.seq.reduce((sum, i) => sum + cardioMinutes(kraft[i]), 0);
	const goalTarget = gw.endurance;
	const enduranceMin = goalTarget && a > 0 ? Math.min(60, Math.max(30, Math.round(((goalTarget - kraftZone2) / a - warmMin) / 5) * 5)) : 45;
	if (a > 0 && !endurance) {
		const blocks = [cardioBlock('w', 'warm', WARM_SEC, { optional: true }, outdoor, ctx.cardioPick.warm)];
		if (prep?.block) blocks.push({ ...clone(prep.block), optional: true });
		blocks.push(cardioBlock('z', 'main', enduranceMin * 60, {}, outdoor, ctx.cardioPick.main));
		extraRoutines.push({ name: 'Ausdauer', kind: 'ausdauer', blocks, reasons: {}, tplKey: 'ausdauer' });
	}
	const enduranceZone2 = endurance ? cardioMinutes(fromLegacy(endurance, phaseKey, exercises)) : 0;
	const endurancePlanned = Math.round(kraftZone2 + a * (endurance ? enduranceZone2 : a > 0 ? enduranceMin + warmMin : 0));
	if (goalTarget && endurancePlanned < goalTarget) {
		// Ein weiterer Tag bringt die Ausdauer der vorhandenen Routine bzw. der neuen; ohne Ausdauertage, was ein erster bekäme
		const dayMin = endurance ? enduranceZone2 : warmMin + (a > 0 ? enduranceMin : Math.min(60, Math.max(30, Math.round((goalTarget - kraftZone2 - warmMin) / 5) * 5)));
		warn({ id: 'endurance_goal', text: enduranceGapText(endurancePlanned, goalTarget, { dayMin, freeDay: k + a < 7, existing: !!endurance }), sources: [6] });
	}

	// 9. Alter
	const age = ageOf(profile, now);
	if (age != null && age >= 65) warn({ id: 'age65', text: 'Ab 65: an mindestens 3 Tagen Gleichgewicht und Kraft kombinieren', sources: [6, 52] });

	// 13. Ergebnis: eindeutige Namen, Plan, Plan-Check
	const taken = new Set(list.map((r) => r.name));
	const all = [...kraft, ...extraRoutines].map((r) => {
		const name = uniqueName(r.name, taken);
		taken.add(name);
		return { name, kind: r.kind, blocks: r.blocks.map(({ id, ...b }) => ({ ...b, minutes: estimateMinutes(b, ctx.est) })), reasons: r.reasons, slots: r.slots || {} };
	});
	const sortedK = WEEK_ORDER.filter((d) => kDays.includes(d));
	const entriesOut = [
		...sortedK.map((day, i) => ({ day, time: timeOf(day, 'kraft'), kind: 'kraft', routineIndex: split.seq[i], optional: false })),
		...aDays.map((day) => ({ day, time: timeOf(day, 'ausdauer'), kind: 'ausdauer', ...(endurance ? { routineId: endurance.id } : { routineIndex: kraft.length }), optional: false }))
	].sort((x, y) => WEEK_ORDER.indexOf(x.day) - WEEK_ORDER.indexOf(y.day));
	const used = new Set(entriesOut.map((e) => e.day));
	const replaced = WEEK_ORDER.filter((d) => !used.has(d) && dayEntries(plan, d).length).map((day) => ({ day, routine: routineFor(dayEntries(plan, day)[0], list) }));

	const ids = all.map((_, i) => `neu:${i}`);
	const checkList = [...list, ...all.map((r, i) => ({ ...r, id: ids[i], format: 2, user: 'neu' }))];
	const checkPlan = entriesOut.map((e) => ({ day: e.day, time: e.time, kind: e.kind, routine: e.routineId || ids[e.routineIndex], optional: e.optional }));
	const check = planCheck({ plan: checkPlan, list: checkList, exercises, coach, profile, phaseKey, hidden: new Set(), now, legacy });

	// 11./12. Begründungstext im Kopf der Vorschau
	const intro = [
		{ text: 'Sätze mit etwas Reserve beenden, nicht bis zum Versagen – als Faustregel 1–3\u00a0Wdh.', sources: [1, 15, 56, 'F'] },
		{ text: 'Steigern, wenn in allen Sätzen 1–2\u00a0Wdh mehr als die obere Grenze gehen, dann 2–10\u00a0% mehr Gewicht.', sources: [2] }
	];
	if (['none', 'lt6m'].includes(coach?.experience)) intro.push({ text: 'Reserve anfangs nur schätzen und üben.', sources: [13] });
	intro.push({ text: 'Nach etwa 8 Wochen Plan-Check ansehen; eine Entlastung schlägt bei Bedarf ein Tipp vor.', sources: ['G', 14] });

	// „Was fällt schwer?“ sichtbar statt still (Leitplanke 2): nur, wenn sich eine Wahl oder eine Vorbelegung geändert hat
	const floorChanged = kraft.some((r) => r.eased.includes(ease.floor)) ? ease.floor : '';
	const cardioChanged = all.some((r) => r.blocks.some((b) => b.type === 'cardio' && b.cardio?.activity === 'rad')) ? ease.impact : '';
	const easeOut = floorChanged || cardioChanged
		? { line: easeLine({ floor: floorChanged, cardio: cardioChanged }), auto: floorChanged === 'auto' || cardioChanged === 'auto', open: ease.open, ...easeWhy({ floor: floorChanged, cardio: cardioChanged }) }
		: null;

	return {
		ease: easeOut,
		goals: goalsResult(gw, { kraft, seq: split.seq, a, endurance: !!endurance, enduranceMin, planned: endurancePlanned, heavy, restMin }),
		split: splitKey,
		splitLabel: split.label,
		frame: { ...frame, ausdauer: a },
		routines: all,
		plan: entriesOut,
		volume: check.volume,
		check,
		warnings,
		notes,
		intro,
		minutes: all.map((r) => Math.round(planSeconds(r.blocks, {}, ctx.est) / 60)),
		sets: all.map((r) => setsItemsOf(r).reduce((s, it) => s + (Number(it.sets) || 0), 0)),
		replaced
	};
}

/**
 * Ziel-Zeile und Gründe für die Vorschau (nur mit Zielen, sonst null): je Ziel eine Zeile, ohne Körperwerte.
 * → { line, reasons: [{ text, sources }], target, planned }
 */
function goalsResult(gw, { kraft, seq, a, endurance, enduranceMin, planned, heavy, restMin }) {
	if (!gw.any) return null;
	const reasons = [];
	if (gw.endurance) {
		const z2 = seq.map((i) => Math.round(cardioMinutes(kraft[i])));
		const [lo, hi] = [Math.min(...z2), Math.max(...z2)];
		const parts = [hi > 0 ? `Ausdauer bei jeder Kraft-Einheit ${lo === hi ? lo : `${lo}–${hi}`}\u00a0min` : 'keine Ausdauer bei den Kraft-Einheiten'];
		if (a > 0) parts.push(`${a}× Ausdauer${endurance ? '' : ` à ${enduranceMin + WARM_SEC / 60}\u00a0min`}`);
		reasons.push({ text: `Ausdauer: ${parts.join(' plus ')}, zusammen etwa ${planned} von ${gw.endurance}\u00a0min pro Woche (empfohlen sind 150–300\u00a0min).`, sources: [6, 'G'] });
	}
	const wr = weightReason(gw);
	if (wr) reasons.push(wr);
	if (heavy) {
		const head = gw.w.muskel > 0 ? 'Kraft vor Muskelaufbau' : 'Ziel Kraft';
		const n = seq.filter((i) => kraft[i].heavied).length;
		const dose = `mit ${heavy.reps}\u00a0Wdh${heavy.rest ? ` und ${heavy.rest / 60}\u00a0min Pause` : ''}`;
		if (n === 0) reasons.push({ text: `${head}: Die erste Hauptübung bleibt beim üblichen Wdh-Bereich (Begründung an der Übung).`, sources: ['G'] });
		else reasons.push({
			text: `${head}: die erste Hauptübung ${n === seq.length ? 'jeder Kraft-Einheit' : `in ${n} von ${seq.length} Kraft-Einheiten (sonst bleibt der übliche Bereich, Begründung an der Übung)`} ${dose}. Das genaue Fenster ist eine Faustregel.`,
			sources: heavy.rest ? [1, 72, 75, 'F'] : [1, 72, 'F']
		});
	}
	if (gw.muscle) reasons.push({ text: `Muskelaufbau: etwa ${MUSCLE_SETS} Sätze pro Woche je große Muskelgruppe, soweit die Minuten reichen; Pausen mindestens ${restMin}\u00a0s.`, sources: [1, 9, 77, 'G'] });
	if (gw.zone2First) {
		const head = gw.A > 0 ? `${gw.w.kraft >= gw.w.muskel ? 'Kraft' : 'Muskelaufbau'} ist dir wichtiger als Ausdauer` : 'Ausdauer hast du nicht als Ziel gewählt';
		const kept = seq.some((i) => zone2Minutes(kraft[i]) > 0);
		reasons.push({ text: kept ? `${head}: Beim Kürzen kommt die Ausdauer (bis 15\u00a0min) vor den Sätzen dran.` : `${head}: Ausdauer passt bei den Kraft-Einheiten nicht in die Zeit; beim Kürzen kam sie vor den Sätzen dran.`, sources: ['G'] });
	}
	if (gw.w.ruecken) reasons.push({ text: 'Rücken: Allgemeines Training reicht – Kraft plus Ausdauer oder Dehnen, 2–3-mal pro Woche. Ein eigenes Rumpfprogramm ist nicht besser.', sources: [36, 19, 18] });
	return { line: `${goalsLine(gw)} Danach richten sich Sätze, Wiederholungen und Ausdauer. Du kannst alles ändern.`, reasons, target: gw.endurance, planned };
}

/**
 * Startpunkt „Ganzkörper A/B“ ohne Verlauf: die zwei Krafttage des Vorschlags mit 2 Tagen à 75 min (G: mit der
 * realistischen Zeitschätzung passen die Sätze der Tabelle 5.5 erst in 75 min; vorher als 60 min geschätzt).
 * Einschränkungen, fehlende Geräte und Ausrüstung aus dem übergebenen Trainingsprofil (entschiedene genau so, sonst bei
 * Bestandskonten nur die bisherige Meiden-Regel). „Was fällt schwer?“ (prefs.floor/impact) wird durchgereicht; ohne
 * Vorschau-Zeile wirkt nur die eigene Angabe, nie die BMI-Automatik (kein Körperprofil, bmi-uebungen.md 5.2).
 * → [{ name, kind, blocks, reasons }] (2 Routinen)
 */
export function starterAB(exercises, templates, c = {}, { phaseKey, legacy, cardioLast } = {}) {
	const prefs = Object.fromEntries(['floor', 'impact'].filter((k) => typeof c?.prefs?.[k] === 'boolean').map((k) => [k, c.prefs[k]]));
	const coach = {
		v: 1, days: { kraft: 2, ausdauer: 0 }, minutes: 75, missing: c?.missing || [],
		...(Object.keys(prefs).length ? { prefs } : {}),
		...(c?.equipment ? { equipment: c.equipment } : {}),
		...(Array.isArray(c?.gear) ? { gear: c.gear } : {}),
		...(restrictionsDecided(c) ? { restrictions: c.restrictions, ...(c.legacy_open === true ? { legacy_open: true } : {}) } : {})
	};
	return suggestPlan({ coach, exercises, entries: [], current: { plan: [], list: routineList(templates) }, phaseKey, legacy, cardioLast }).routines;
}

/** Quellen für ein „Warum?“: ohne Dubletten, belegte Nummern zuerst (in der Reihenfolge des Auftretens), dann 'eigen', 'F', 'G'. */
export function orderSources(list = []) {
	const uniq = [...new Set(list)];
	const marks = ['eigen', 'F', 'G'];
	return [...uniq.filter((s) => typeof s === 'number'), ...marks.filter((m) => uniq.includes(m)), ...uniq.filter((s) => typeof s !== 'number' && !marks.includes(s))];
}

/** Plan-Check vorher/nachher (Vergleich über die Prüfung `id`): nur Kategorien regel und plan zählen. */
export function compareChecks(before = [], after = []) {
	const counts = (it) => it.cat === 'regel' || it.cat === 'plan';
	const cur = before.filter(counts);
	const next = after.filter(counts);
	const lines = [];
	const seen = new Set();
	for (const it of cur) {
		if (seen.has(it.id)) continue;
		seen.add(it.id);
		const same = after.filter((x) => x.id === it.id);
		if (!same.length) for (const x of cur.filter((c) => c.id === it.id)) lines.push({ kind: 'done', text: `Erledigt: ${x.title}` });
		else for (const x of same) lines.push(counts(x) ? { kind: 'stays', text: `Bleibt: ${x.title}` } : { kind: 'info', text: `Bleibt als Info: ${x.title}` });
	}
	for (const x of next) if (!cur.some((c) => c.id === x.id)) lines.push({ kind: 'new', text: `Neu: ${x.title}` });
	const infos = after.filter((x) => !counts(x) && !cur.some((c) => c.id === x.id));
	return { before: cur.length, after: next.length, lines, infos };
}
