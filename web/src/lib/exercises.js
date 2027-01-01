import { serverDate } from './dates.js';
import { pb } from './pb.js';
import { MUSCLE_KEYS, inGroup, muscleLabel } from './muscles.js';
import { GEAR_KEYS, gearKeys, gearLabel, gearMatches, validGear } from './gear.js';
// Zyklischer Import (coach.js nutzt stressOf): hier nur innerhalb von Funktionen verwenden.
import { STRESS_KEYS, restrictionsOf, stressLabel, areaLabel } from './coach.js';
import { numDe } from './num.js';

// Übungskatalog: Arten, Erfassungsarten, Suche und Abschnitte für den Picker, eigene Übungen
// anlegen/ändern/archivieren (nur online; Löschen verweigert PocketBase bei benutzten Übungen ohnehin).

export const KIND_LABELS = { kraft: 'Kraft', schulter: 'Mobilität', dehnen: 'Dehnen', cardio: 'Ausdauer' };
export const KIND_FILTERS = [
	{ key: '', label: 'Alle Arten' },
	{ key: 'kraft', label: 'Kraft' },
	{ key: 'schulter', label: 'Mobilität' },
	{ key: 'dehnen', label: 'Dehnen' },
	{ key: 'cardio', label: 'Ausdauer' }
];

export const TRACKING = [
	{ key: 'weight_reps', label: 'Gewicht × Wdh', hint: 'z.\u00a0B. 40\u00a0kg × 12' },
	{ key: 'assisted', label: 'Gegengewicht (unterstützt)', hint: 'weniger kg ist besser' },
	{ key: 'bodyweight', label: 'Nur Wiederholungen', hint: 'Eigengewicht oder Band, ohne kg' },
	{ key: 'time', label: 'Zeit', hint: 'Sekunden halten, z.\u00a0B. Plank' }
];
const TRACKING_KEYS = TRACKING.map((t) => t.key);
export const trackingLabel = (key) => TRACKING.find((t) => t.key === key)?.label || '';

/** Erfassungsart; leer heißt Gewicht × Wdh, `help.assisted` (alte Daten) heißt Gegengewicht. */
export function trackingOf(ex) {
	const t = ex?.tracking || '';
	if (ex?.help?.assisted && (!t || t === 'weight_reps')) return 'assisted';
	return TRACKING_KEYS.includes(t) ? t : 'weight_reps';
}

// Zahl und Einheit bzw. „× Wdh“ mit geschütztem Leerzeichen (L-V21)
const kgText = (v) => `${numDe(v)}\u00a0kg`;

/** Ein Satz als Kurztext je Erfassungsart: „60 kg × 12“, „12 Wdh“, „45 s“ bzw. „45 s + 10 kg“. */
export function formatSet(x, tracking = 'weight_reps') {
	if (tracking === 'time') return `${Number(x.seconds) || 0}\u00a0s${Number(x.kg) > 0 ? ` + ${kgText(x.kg)}` : ''}`;
	if (tracking === 'bodyweight') return `${Number(x.reps) || 0}\u00a0Wdh`;
	return `${kgText(Number(x.kg) || 0)}\u00a0×\u00a0${Number(x.reps) || 0}`;
}

/** Kurzbeschreibung der Vorgabe: „3 × 12–15 Wdh“ bzw. „3 × 30–45 s halten“. */
export const targetText = (sets, reps, tracking) => `${sets} × ${reps}${tracking === 'time' ? '\u00a0s halten' : '\u00a0Wdh'}`;
/** Standard-Zielbereich einer neuen Zeile: Sekunden bei Zeit, sonst Wiederholungen. */
export const defaultTarget = (tracking) => (tracking === 'time' ? { from: '30', to: '45' } : { from: '10', to: '12' });
/**
 * Zielbereich nach dem Tausch gegen eine Übung mit Erfassungsart `tracking`: der des Plans, solange beide
 * in Wdh bzw. beide in Sekunden zählen, sonst der Standardbereich der neuen Art.
 */
export function swapReps(plan, tracking) {
	if ((plan.tracking === 'time') === (tracking === 'time')) return plan.reps;
	const d = defaultTarget(tracking);
	return `${d.from}–${d.to}`;
}

const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** Zufällige ID aus Kleinbuchstaben und Ziffern, z. B. newId('i', 6) → „i4k9q2a“. */
export function newId(prefix = '', n = 6) {
	let s = prefix;
	for (let i = 0; i < n; i++) s += ABC[Math.floor(Math.random() * ABC.length)];
	return s;
}

export const isOwn = (ex, uid) => !!ex?.user && (!uid || ex.user === uid);

// Suche: Groß-/Kleinschreibung, Bindestriche und Umlaute egal („huft“, „hueft“ und „hüft“ finden „Hüftbeuger“).
const fold = (s) => String(s ?? '').toLowerCase().replace(/ß/g, 'ss').replace(/[-‐–—_]/g, '').replace(/\s+/g, ' ').trim();
const UMLAUT_AE = { ä: 'ae', ö: 'oe', ü: 'ue' };
const UMLAUT_A = { ä: 'a', ö: 'o', ü: 'u' };

/** Beide Schreibweisen ohne Umlaute: [„hueftbeuger“, „huftbeuger“]. */
export function normalizeText(s) {
	const f = fold(s);
	const a = f.replace(/[äöü]/g, (c) => UMLAUT_AE[c]);
	const b = f.replace(/[äöü]/g, (c) => UMLAUT_A[c]);
	return a === b ? [a] : [a, b];
}

const some = (hay, term, test) => hay.some((h) => term.some((x) => test(h, x)));
const wordStart = (h, x) => h.startsWith(x) || h.includes(` ${x}`);
const within = (h, x) => h.includes(x);

/**
 * Treffergüte (schlechtester Begriff zählt): 3 = Wortanfang im Namen, 2 = im Namen, 1 = in Muskeln/Ausrüstung oder
 * Wortanfang im Hinweis, 0 = keiner. Im Namen und in Muskeln/Ausrüstung zählt auch ein Teil (Komposita: „rad“ findet
 * „Fahrrad-Crunch“, „hantel“ die „Kurzhanteln“, „rack“ den „Ständer (Rack)“), im Hinweis nur ein Wortanfang, sonst findet
 * „rad“ jede Übung mit „Rücken gerade“ (Landkarte 19. 12. 2026).
 */
function score(ex, terms) {
	if (!terms.length) return 1;
	const name = normalizeText(ex.name);
	const labels = normalizeText([...(ex.muscles || []).map(muscleLabel), ...gearKeys(ex).map(gearLabel)].join(' '));
	const hint = normalizeText(ex.hint);
	let s = 3;
	for (const t of terms) {
		const term = normalizeText(t);
		if (some(name, term, wordStart)) continue;
		if (some(name, term, within)) s = Math.min(s, 2);
		else if (some(labels, term, within) || some(hint, term, wordStart)) s = 1;
		else return 0;
	}
	return s;
}

const byName = (a, b) => a.name.localeCompare(b.name, 'de');

/**
 * Nicht archivierte Übungen nach Suche, Art, Muskelgruppe und Gerät (`gear`, Filter aus gear.js; `avail` für
 * „Meine Geräte“); beste Treffer zuerst, sonst A–Z.
 */
export function searchExercises(exercises, { query = '', kind = '', group = '', gear = '', avail = null } = {}) {
	const terms = fold(query).split(' ').filter(Boolean);
	return exercises
		.filter((e) => !e.archived && (!kind || e.kind === kind) && inGroup(e.muscles, group) && gearMatches(e, gear, avail))
		.map((e) => ({ e, s: score(e, terms) }))
		.filter((x) => x.s > 0)
		.sort((a, b) => b.s - a.s || byName(a.e, b.e))
		.map((x) => x.e);
}

/** Zuletzt genutzte Übungen (neueste Einheit zuerst), aus buildEntries (Server-Cache + Outbox). */
export function recentKeys(entries, limit = 6) {
	const out = [];
	const sorted = [...entries].sort((a, b) => serverDate(b.started) - serverDate(a.started));
	for (const e of sorted) {
		for (const s of e.sets || []) {
			if (!out.includes(s.key)) out.push(s.key);
			if (out.length >= limit) return out;
		}
	}
	return out;
}

/**
 * Abschnitte des Pickers: Alternativen (nur beim Tauschen) → Zuletzt genutzt → Eigene → Alle A–Z; mit Suchtext und
 * Art: Alternativen → „Passt zum Block“ (die Art) → „Weitere Übungen“ (alle anderen Arten, L-S06).
 * Jede Übung erscheint nur im ersten passenden Abschnitt, archivierte nie, `exclude` (z. B. die
 * gerade eingesetzte Übung) gar nicht; leere Abschnitte entfallen.
 */
export function pickerSections(exercises, { query = '', kind = '', group = '', gear = '', avail = null, uid = '', recent = [], swap = null, exclude = [], fitTitle = 'Passt zum Block' } = {}) {
	// L-S06: Mit Suchtext sucht die Auswahl über alle Arten; die Art grenzt nur ein, was oben „Passt zum Block“ steht
	const typed = !!String(query).trim();
	const found = searchExercises(exercises, { query, kind: typed ? '' : kind, group, gear, avail });
	const byKey = Object.fromEntries(found.map((e) => [e.key, e]));
	const used = new Set(exclude);
	const take = (list) => list.filter((e) => e && !used.has(e.key) && used.add(e.key));
	const sections = [];
	if (swap) sections.push({ key: 'alt', title: `Alternativen zu ${swap.name}`, items: take((swap.alternatives || []).map((k) => byKey[k])) });
	if (typed && kind) {
		sections.push({ key: 'fit', title: fitTitle, items: take(found.filter((e) => e.kind === kind)) });
		sections.push({ key: 'more', title: 'Weitere Übungen', items: take(found) });
		return sections.filter((s) => s.items.length);
	}
	sections.push({ key: 'recent', title: 'Zuletzt genutzt', items: take(recent.map((k) => byKey[k])) });
	sections.push({ key: 'own', title: 'Eigene Übungen', items: take(found.filter((e) => isOwn(e, uid))) });
	sections.push({ key: 'all', title: 'Alle A–Z', items: take(found) });
	return sections.filter((s) => s.items.length);
}

/**
 * Leerzustand einer Suche (L-S06): nennt die aktiven Filter (Muskelgruppe, Gerät), sonst die Schreibweise.
 * filters: Namen der aktiven Filter außer der Art (die Suche geht mit Suchtext ohnehin über alle Arten).
 */
export function noMatchText(query, filters = []) {
	const q = String(query || '').trim();
	const f = filters.filter(Boolean);
	if (!q) return 'Keine Übung mit diesen Filtern.';
	return f.length ? `Keine Übung zu „${q}“ mit Filter ${f.join(' · ')}.` : `Keine Übung zu „${q}“. Prüfe die Schreibweise.`;
}

const SHOULDER = /dips|nacken|überkopf|ueberkopf|butterfly/i;
// Gilt für jedes Konto, daher neutral: kein Bezug auf eine eigene Ausschlussliste (die hat nicht jedes Konto).
export const SHOULDER_WARNING = 'Achtung Schulter: Bei einer Schulter-Einschränkung diese Art Übung vorher mit dem Behandlungsteam klären.';
/** Hinweis ohne Sperre, wenn der Name nach Dips, Nacken, Überkopf oder Butterfly klingt. */
export const shoulderWarning = (name) => (SHOULDER.test(String(name ?? '')) ? SHOULDER_WARNING : '');

/** Belastungs-Hinweise aus dem Trainingsprofil zu den Tags einer Übung (ohne Sperre). */
export function stressWarning(stress, c, legacy) {
	const list = restrictionsOf(c, legacy);
	const out = [];
	for (const tag of [...new Set(stress || [])]) {
		const a = list.find((r) => r.avoid.includes(tag));
		if (a) {
			// Rückfall LEGACY_AVOID: im Profil ist noch nichts gespeichert
			out.push(a.legacy ? `Achtung: ‚${stressLabel(tag)}‘ steht in der bisherigen Schulterregel unter ‚Meiden‘.` : `Achtung: ‚${stressLabel(tag)}‘ steht in deinem Trainingsprofil unter ‚Meiden‘ (${areaLabel(a.area)}).`);
			continue;
		}
		const q = list.find((r) => r.ask.includes(tag));
		if (q) out.push(`${stressLabel(tag)}: mit deinem Behandlungsteam klären (${areaLabel(q.area)}).`);
	}
	return out;
}

// Bewegungsmuster (exercises.pattern). Die Einteilung ist eine Setzung; belegt ist nur das Minimum
// Bein/Zug/Druck (Iversen 2021).
export const PATTERNS = [
	{ key: 'knie', label: 'Knie (Beinpresse, Kniebeuge)' },
	{ key: 'huefte', label: 'Hüfte (Hüftstrecken)' },
	{ key: 'druck_h', label: 'Drücken waagrecht' },
	{ key: 'druck_v', label: 'Drücken senkrecht' },
	{ key: 'zug_h', label: 'Ziehen waagrecht' },
	{ key: 'zug_v', label: 'Ziehen senkrecht' },
	{ key: 'rumpf', label: 'Rumpf' },
	{ key: 'arm', label: 'Arm isoliert' },
	{ key: 'bein_iso', label: 'Bein isoliert' },
	{ key: 'schulterpflege', label: 'Schulterpflege' },
	{ key: 'cardio', label: 'Ausdauer' },
	{ key: 'dehnen', label: 'Dehnen' }
];
const PATTERN_KEYS = PATTERNS.map((p) => p.key);
/** Muster, die eine eigene Kraftübung haben kann (die übrigen folgen aus der Art). */
export const KRAFT_PATTERNS = PATTERNS.filter((p) => !['schulterpflege', 'cardio', 'dehnen'].includes(p.key));
export const MULTI_JOINT = ['knie', 'huefte', 'druck_h', 'druck_v', 'zug_h', 'zug_v'];
export const patternLabel = (key) => PATTERNS.find((p) => p.key === key)?.label || '';
const PATTERN_OF_KIND = { cardio: 'cardio', dehnen: 'dehnen', schulter: 'schulterpflege' };

// Vorbelegung der Bewegung aus der (Haupt-)Muskelgruppe im Formular „Neue Übung“ (L-S10), von der App festgelegt (G);
// Ganzkörper bleibt offen.
const PATTERN_OF_MUSCLE = {
	brust: 'druck_h', ruecken_lat: 'zug_v', ruecken_oben: 'zug_h', ruecken_unten: 'huefte', schultern: 'druck_v', rotatoren: 'arm',
	bizeps: 'arm', trizeps: 'arm', bauch: 'rumpf', gesaess: 'huefte', hueftbeuger: 'rumpf', quadrizeps: 'knie', beinbeuger: 'bein_iso', waden: 'bein_iso'
};
/** Bewegung, die zur Muskelgruppe passt (G), sonst ''. */
export const patternFromMuscle = (muscle) => PATTERN_OF_MUSCLE[muscle] || '';

/** Muster: gesetztes Muster zuerst; sonst aus der Art (Cardio, Dehnen, Mobilität), bei Kraft leer. */
export function patternOf(ex) {
	if (PATTERN_KEYS.includes(ex?.pattern)) return ex.pattern;
	return PATTERN_OF_KIND[ex?.kind] || '';
}

// Rückfall aus dem Namen, damit alte eigene Übungen ohne `stress` nicht durch die Meiden-Regel fallen
const NAME_TAGS = [[/dips/i, 'dips'], [/nacken/i, 'behind_neck'], [/überkopf|ueberkopf/i, 'overhead_press'], [/butterfly/i, 'deep_chest_stretch']];

/** Belastungs-Tags: ex.stress (nur bekannte) und die Ableitung aus dem Namen. */
export function stressOf(ex) {
	const set = Array.isArray(ex?.stress) ? ex.stress.filter((t) => STRESS_KEYS.includes(t)) : [];
	const name = String(ex?.name ?? '');
	if (SHOULDER.test(name)) for (const [re, tag] of NAME_TAGS) if (re.test(name)) set.push(tag);
	return [...new Set(set)];
}

/** Vorgewählte Belastungen je Muster (abwählbar): senkrechtes Drücken geht über Kopf. */
export const PATTERN_STRESS = { druck_v: ['overhead_press', 'overhead'] };

// Ausrüstung im Formular: null = nicht angegeben (Feld wird nicht gesetzt, gilt als machbar), [] = ohne Gerät.
export const emptyExerciseForm = (name = '', kind = 'kraft') => ({ name, kind, muscles: [], primary: '', pattern: '', stress: [], tracking: kind === 'dehnen' ? 'time' : 'weight_reps', gear: null, hint: '', steps: '' });

export function exerciseToForm(ex) {
	const muscles = [...(ex.muscles || [])];
	return {
		name: ex.name || '',
		kind: ex.kind || 'kraft',
		muscles,
		primary: ex.primary && muscles.includes(ex.primary) ? ex.primary : muscles[0] || '',
		pattern: ex.kind === 'kraft' || !ex.kind ? (KRAFT_PATTERNS.some((p) => p.key === ex.pattern) ? ex.pattern : '') : patternOf(ex),
		stress: Array.isArray(ex.stress) ? ex.stress.filter((t) => STRESS_KEYS.includes(t)) : [],
		tracking: trackingOf(ex),
		// eigene Übungen kennen nur UND; ODER-Gruppen (nur globale) werden flach
		gear: Array.isArray(ex.gear) ? [...new Set(ex.gear.flat().filter((k) => GEAR_KEYS.includes(k)))] : null,
		hint: ex.hint || '',
		steps: (ex.help?.ausfuehrung || []).join('\n')
	};
}

/** Hauptmuskel aus dem Formular: bei genau einem Muskel dieser, sonst die Wahl, sonst die erste Auswahl. */
const formPrimary = (form) => (form.muscles.includes(form.primary) ? form.primary : form.muscles[0] || '');

const steps = (text) => String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);

/** Fehlertexte je Feld; leer = gültig. */
export function validateExercise(form) {
	const err = {};
	const name = form.name.trim();
	if (!name) err.name = 'Gib der Übung einen Namen.';
	else if (name.length < 2) err.name = 'Mindestens 2 Zeichen.';
	else if (name.length > 60) err.name = 'Höchstens 60 Zeichen.';
	if (!KIND_LABELS[form.kind]) err.kind = 'Art wählen';
	if (!form.muscles.every((m) => MUSCLE_KEYS.includes(m))) err.muscles = 'Unbekannte Muskelgruppe';
	else if (form.kind === 'kraft' && !form.muscles.length) err.muscles = 'Mindestens einen Muskel wählen';
	if (form.kind === 'kraft' && !err.muscles && form.muscles.length >= 2 && !form.muscles.includes(form.primary)) err.primary = 'Hauptmuskel wählen';
	if (form.kind === 'kraft' && !KRAFT_PATTERNS.some((p) => p.key === form.pattern)) err.pattern = 'Bewegung wählen';
	if (form.kind !== 'cardio' && !TRACKING_KEYS.includes(form.tracking)) err.tracking = 'Erfassung wählen';
	if (form.gear != null && (!Array.isArray(form.gear) || !form.gear.every((k) => GEAR_KEYS.includes(k)))) err.gear = 'Unbekanntes Gerät';
	if (form.hint.trim().length > 300) err.hint = 'Höchstens 300 Zeichen.';
	const s = steps(form.steps);
	if (s.length > 20 || s.some((x) => x.length > 300)) err.steps = 'Höchstens 20 Schritte mit je 300 Zeichen';
	return err;
}

export function exerciseFromForm(form) {
	const s = steps(form.steps);
	return {
		name: form.name.trim(),
		kind: form.kind,
		muscles: MUSCLE_KEYS.filter((m) => form.muscles.includes(m)),
		primary: formPrimary(form),
		pattern: form.kind === 'kraft' ? form.pattern || '' : PATTERN_OF_KIND[form.kind] || '',
		stress: [...new Set((form.stress || []).filter((t) => STRESS_KEYS.includes(t)))],
		tracking: form.kind === 'cardio' ? '' : form.tracking,
		...(Array.isArray(form.gear) ? { gear: validGear(GEAR_KEYS.filter((k) => form.gear.includes(k))) } : {}),
		hint: form.hint.trim(),
		help: s.length ? { ausfuehrung: s } : null
	};
}

export const exerciseKey = (uid) => `${newId('x', 8)}.u.${uid}`;

/** Schlüssel schon vergeben; `key_owner`/`key_fixed` (backend/account/keys.go) sind andere Fehler am selben Feld. */
export const uniqueKeyError = (e) => e?.status === 400 && e?.response?.data?.key?.code === 'validation_not_unique';

/** Eine Datensatz-Anlage mit Zufallsschlüssel; trifft sie einen vergebenen Schlüssel, neuer Versuch. */
export async function createWithKey(collection, makeKey, data, tries = 4) {
	for (let i = 1; ; i++) {
		try {
			return await pb.collection(collection).create({ ...data, key: makeKey() });
		} catch (e) {
			if (!uniqueKeyError(e) || i >= tries) throw e;
		}
	}
}

/** Eigene Übung anlegen oder ändern. Braucht Netz. */
export async function saveExercise(form, existing = null) {
	const uid = pb.authStore.record?.id;
	if (!uid) throw new Error('Nicht angemeldet');
	const data = exerciseFromForm(form);
	// Ausrüstung abgewählt: beim Ändern ausdrücklich leeren (PocketBase ändert nur gesendete Felder)
	if (existing?.id) return pb.collection('exercises').update(existing.id, { gear: null, ...data });
	return createWithKey('exercises', () => exerciseKey(uid), { ...data, user: uid, alternatives: [] });
}

/** Löschen = archivieren; Rückgängig mit `archived = false`. */
export const archiveExercise = (ex, archived = true) => pb.collection('exercises').update(ex.id, { archived });
