import { pb } from './pb.js';
import { MUSCLE_KEYS, inGroup, muscleLabel } from './muscles.js';

// Übungskatalog: Arten, Erfassungsarten, Suche und Abschnitte für den Picker, eigene Übungen
// anlegen/ändern/archivieren (nur online; Löschen verweigert PocketBase bei benutzten Übungen ohnehin).

export const KIND_LABELS = { kraft: 'Kraft', schulter: 'Mobilität & Vorbereitung', dehnen: 'Dehnen', cardio: 'Cardio' };
export const KIND_FILTERS = [
	{ key: '', label: 'Alle' },
	{ key: 'kraft', label: 'Kraft' },
	{ key: 'schulter', label: 'Mobilität' },
	{ key: 'dehnen', label: 'Dehnen' },
	{ key: 'cardio', label: 'Cardio' }
];

export const TRACKING = [
	{ key: 'weight_reps', label: 'Gewicht × Wdh', hint: 'z. B. 40 kg × 12' },
	{ key: 'assisted', label: 'Gegengewicht (unterstützt)', hint: 'weniger kg ist besser' },
	{ key: 'bodyweight', label: 'Eigengewicht', hint: 'nur Wiederholungen' },
	{ key: 'time', label: 'Zeit', hint: 'Sekunden halten, z. B. Plank' }
];
const TRACKING_KEYS = TRACKING.map((t) => t.key);
export const trackingLabel = (key) => TRACKING.find((t) => t.key === key)?.label || '';

/** Erfassungsart; leer heißt Gewicht × Wdh, `help.assisted` (alte Daten) heißt Gegengewicht. */
export function trackingOf(ex) {
	const t = ex?.tracking || '';
	if (ex?.help?.assisted && (!t || t === 'weight_reps')) return 'assisted';
	return TRACKING_KEYS.includes(t) ? t : 'weight_reps';
}

const kgText = (v) => `${String(Math.round(Number(v) * 100) / 100).replace('.', ',')} kg`;

/** Ein Satz als Kurztext je Erfassungsart: „60 kg × 12“, „12 Wdh“, „45 s“ bzw. „45 s + 10 kg“. */
export function formatSet(x, tracking = 'weight_reps') {
	if (tracking === 'time') return `${Number(x.seconds) || 0} s${Number(x.kg) > 0 ? ` + ${kgText(x.kg)}` : ''}`;
	if (tracking === 'bodyweight') return `${Number(x.reps) || 0} Wdh`;
	return `${kgText(Number(x.kg) || 0)} × ${Number(x.reps) || 0}`;
}

/** Kurzbeschreibung der Vorgabe: „3 × 12–15 Wdh“ bzw. „3 × 30–45 s halten“. */
export const targetText = (sets, reps, tracking) => `${sets} × ${reps}${tracking === 'time' ? ' s halten' : ' Wdh'}`;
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

/** Treffergüte (schlechtester Begriff zählt): 3 = Wortanfang im Namen, 2 = im Namen, 1 = in Hinweis/Muskeln, 0 = keiner. */
function score(ex, terms) {
	if (!terms.length) return 1;
	const name = normalizeText(ex.name);
	const rest = normalizeText([ex.hint, ...(ex.muscles || []).map(muscleLabel)].join(' '));
	let s = 3;
	for (const t of terms) {
		const term = normalizeText(t);
		if (some(name, term, wordStart)) continue;
		if (some(name, term, within)) s = Math.min(s, 2);
		else if (some(rest, term, within)) s = 1;
		else return 0;
	}
	return s;
}

const byName = (a, b) => a.name.localeCompare(b.name, 'de');

/** Nicht archivierte Übungen nach Suche, Art und Muskelgruppe; beste Treffer zuerst, sonst A–Z. */
export function searchExercises(exercises, { query = '', kind = '', group = '' } = {}) {
	const terms = fold(query).split(' ').filter(Boolean);
	return exercises
		.filter((e) => !e.archived && (!kind || e.kind === kind) && inGroup(e.muscles, group))
		.map((e) => ({ e, s: score(e, terms) }))
		.filter((x) => x.s > 0)
		.sort((a, b) => b.s - a.s || byName(a.e, b.e))
		.map((x) => x.e);
}

/** Zuletzt genutzte Übungen (neueste Einheit zuerst), aus buildEntries (Server-Cache + Outbox). */
export function recentKeys(entries, limit = 6) {
	const out = [];
	const sorted = [...entries].sort((a, b) => new Date(b.started) - new Date(a.started));
	for (const e of sorted) {
		for (const s of e.sets || []) {
			if (!out.includes(s.key)) out.push(s.key);
			if (out.length >= limit) return out;
		}
	}
	return out;
}

/**
 * Abschnitte des Pickers: Alternativen (nur beim Tauschen) → Zuletzt genutzt → Eigene → Alle A–Z.
 * Jede Übung erscheint nur im ersten passenden Abschnitt, archivierte nie, `exclude` (z. B. die
 * gerade eingesetzte Übung) gar nicht; leere Abschnitte entfallen.
 */
export function pickerSections(exercises, { query = '', kind = '', group = '', uid = '', recent = [], swap = null, exclude = [] } = {}) {
	const found = searchExercises(exercises, { query, kind, group });
	const byKey = Object.fromEntries(found.map((e) => [e.key, e]));
	const used = new Set(exclude);
	const take = (list) => list.filter((e) => e && !used.has(e.key) && used.add(e.key));
	const sections = [];
	if (swap) sections.push({ key: 'alt', title: `Alternativen zu ${swap.name}`, items: take((swap.alternatives || []).map((k) => byKey[k])) });
	sections.push({ key: 'recent', title: 'Zuletzt genutzt', items: take(recent.map((k) => byKey[k])) });
	sections.push({ key: 'own', title: 'Eigene Übungen', items: take(found.filter((e) => isOwn(e, uid))) });
	sections.push({ key: 'all', title: 'Alle A–Z', items: take(found) });
	return sections.filter((s) => s.items.length);
}

const SHOULDER = /dips|nacken|überkopf|ueberkopf|butterfly/i;
export const SHOULDER_WARNING = 'Achtung Schulter: Diese Art Übung steht auf deiner Ausschlussliste.';
/** Hinweis ohne Sperre, wenn der Name nach einer ausgeschlossenen Übungsart klingt. */
export const shoulderWarning = (name) => (SHOULDER.test(String(name ?? '')) ? SHOULDER_WARNING : '');

export const emptyExerciseForm = (name = '', kind = 'kraft') => ({ name, kind, muscles: [], tracking: kind === 'dehnen' ? 'time' : 'weight_reps', hint: '', steps: '' });

export function exerciseToForm(ex) {
	return {
		name: ex.name || '',
		kind: ex.kind || 'kraft',
		muscles: [...(ex.muscles || [])],
		tracking: trackingOf(ex),
		hint: ex.hint || '',
		steps: (ex.help?.ausfuehrung || []).join('\n')
	};
}

const steps = (text) => String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);

/** Fehlertexte je Feld; leer = gültig. */
export function validateExercise(form) {
	const err = {};
	const name = form.name.trim();
	if (name.length < 2 || name.length > 60) err.name = '2–60 Zeichen';
	if (!KIND_LABELS[form.kind]) err.kind = 'Art wählen';
	if (!form.muscles.every((m) => MUSCLE_KEYS.includes(m))) err.muscles = 'Unbekannte Muskelgruppe';
	else if (form.kind === 'kraft' && !form.muscles.length) err.muscles = 'Mindestens eine Muskelgruppe';
	if (form.kind !== 'cardio' && !TRACKING_KEYS.includes(form.tracking)) err.tracking = 'Erfassung wählen';
	if (form.hint.trim().length > 300) err.hint = 'Höchstens 300 Zeichen';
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
		tracking: form.kind === 'cardio' ? '' : form.tracking,
		hint: form.hint.trim(),
		help: s.length ? { ausfuehrung: s } : null
	};
}

export const exerciseKey = (uid) => `${newId('x', 8)}.u.${uid}`;

const uniqueKeyError = (e) => e?.status === 400 && !!e?.response?.data?.key;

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
	if (existing?.id) return pb.collection('exercises').update(existing.id, data);
	return createWithKey('exercises', () => exerciseKey(uid), { ...data, user: uid, alternatives: [] });
}

/** Löschen = archivieren; Rückgängig mit `archived = false`. */
export const archiveExercise = (ex, archived = true) => pb.collection('exercises').update(ex.id, { archived });
