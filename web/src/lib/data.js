import { serverDate } from './dates.js';
import { pb } from './pb.js';
import { trackingOf } from './exercises.js';
import { validGear } from './gear.js';
import { isWork, isWarmup, normalizeSet } from './sets.js';
import { readOutbox, readUploaded } from './outbox.js';
import { round2, gridNext } from './num.js';

const CAT_KEY = 'tl-catalog';
const LAST_KEY = 'tl-last';

const read = (k, d) => {
	try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; }
};
const write = (k, v) => {
	try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll oder gesperrt */ }
};

const templateOf = ({ id, key, name, kind, sort, phases, blocks, user, format, archived, updated }) => ({
	id, key, name, kind, sort: sort || 0, phases, blocks, user: user || '', format: format || 0, archived: !!archived, updated: updated || ''
});

/** Übungen und Vorlagen vom Server holen und zwischenspeichern; wirft ohne Netz (Onboarding entscheidet nur mit frischem Stand, E7). */
export async function fetchCatalog() {
	const [exercises, templates] = await Promise.all([
		pb.collection('exercises').getFullList({ sort: 'name' }),
		pb.collection('templates').getFullList({ sort: 'sort' })
	]);
	const cat = {
		exercises: exercises.map(({ id, key, name, kind, hint, help, alternatives, muscles, tracking, archived, user, pattern, primary, stress, gear }) => ({
			id, key, name, kind, hint, help: help || null,
			alternatives: Array.isArray(alternatives) ? alternatives : [],
			muscles: Array.isArray(muscles) ? muscles : [],
			tracking: tracking || '',
			pattern: pattern || '',
			primary: primary || '',
			stress: Array.isArray(stress) ? stress : [],
			gear: validGear(gear),
			archived: !!archived,
			user: user || ''
		})),
		templates: templates.map(templateOf)
	};
	write(CAT_KEY, cat);
	return cat;
}

/**
 * Archiv-Marke einer Übung im Cache nachziehen (SEITEN-17): Ohne das zeigte die nächste Seite ohne Netz die gelöschte
 * Übung wieder. Ohne Cache oder ohne die Übung geschieht nichts.
 */
export function cacheExerciseArchived(id, archived) {
	const cat = read(CAT_KEY, null);
	if (!cat || !Array.isArray(cat.exercises) || !cat.exercises.some((x) => x.id === id)) return false;
	cat.exercises = cat.exercises.map((x) => (x.id === id ? { ...x, archived } : x));
	write(CAT_KEY, cat);
	return true;
}

/**
 * Eine eben gespeicherte Routine in den Cache legen (Code-Review 23. 12. 2026, SEITEN-03): Scheitert das Nachladen
 * gleich nach dem Speichern, stünde sonst überall wieder der alte Stand. → Katalog aus dem Cache mit dem Datensatz.
 */
export function cacheTemplate(rec) {
	const cat = read(CAT_KEY, null);
	if (!cat || !Array.isArray(cat.templates)) return null; // ohne Cache nichts anlegen: ein Katalog nur aus dieser Routine wäre falsch
	const t = templateOf(rec);
	const at = cat.templates.findIndex((x) => x.id === t.id);
	cat.templates = at < 0 ? [...cat.templates, t] : cat.templates.map((x, i) => (i === at ? t : x));
	write(CAT_KEY, cat);
	return cat;
}

/** Übungen und Vorlagen – online frisch, offline aus dem Cache. */
export async function loadCatalog() {
	try {
		return await fetchCatalog();
	} catch {
		return cachedCatalog();
	}
}

// Eigene Vorlagen sind Kopien einer Standardvorlage mit Schlüssel „<standard>.u.<nutzer-id>“ und ersetzen diese.
export const OWN_SEP = '.u.';
export const baseKey = (key) => String(key).split(OWN_SEP)[0];
export const ownKey = (base, uid) => `${base}${OWN_SEP}${uid}`;

/** Die Vorlagen, die der alte Plan-Editor zeigt: eigene Kopien statt der jeweiligen Standardvorlage. */
export function planTemplates(templates) {
	const own = templates.filter((t) => t.user && !t.archived);
	const replaced = new Set(templates.filter((t) => t.user).map((t) => baseKey(t.key)));
	return [...own, ...templates.filter((t) => !t.user && !replaced.has(t.key))].sort((a, b) => (a.sort || 0) - (b.sort || 0));
}

/** Routinen des Nutzers: eigene im Format 2 (nicht archiviert, nach sort); ohne eigene die Standardvorlagen. */
export function routines(templates) {
	const bySort = (a, b) => (a.sort || 0) - (b.sort || 0);
	const own = templates.filter((t) => t.user && isRoutine(t) && !t.archived).sort(bySort);
	return own.length ? own : templates.filter((t) => !t.user).sort(bySort);
}

export function cachedCatalog() {
	const c = read(CAT_KEY, null);
	return Array.isArray(c?.exercises) && Array.isArray(c.templates) ? c : { exercises: [], templates: [] };
}

/** Werte wie "phase.sets" oder "phase.cardio_min*60" aus der gewählten Phase auflösen. */
export function resolveValue(v, phase) {
	if (typeof v !== 'string' || !v.startsWith('phase.')) return v;
	const m = /^phase\.([a-z_]+)(?:\*(\d+(?:\.\d+)?))?$/.exec(v);
	if (!m || !phase || !(m[1] in phase)) return null;
	return Number(phase[m[1]]) * (m[2] ? Number(m[2]) : 1);
}

export const ROUTINE_FORMAT = 2;
// Blöcke im Format 1 haben nie `type`; so bleibt auch ein Katalog-Cache von vor `format` richtig gelesen.
export const isRoutine = (t) => t.format === ROUTINE_FORMAT || (Array.isArray(t.blocks) && t.blocks.length > 0 && t.blocks.every((b) => typeof b?.type === 'string'));
const DEFAULT_PHASE = 'a';
const phaseOf = (phases, key) => (phases || []).find((p) => p.key === key) || (phases || [])[0] || null;

/** Wie Format 1 die Item-ID berechnet; Format 2 speichert sie fest. */
export const legacyItemId = (blockId, exercise, i) => `${blockId}-${exercise}-${i}`;

/**
 * Vorlage im Format 1 (Phasen) für eine Phase in eine Routine im Format 2 umwandeln. Gleiche Regeln
 * wie convert() in 1796745800_routines_data.js: Timer-Block → cardio, nur Nicht-Kraftübungen →
 * check, sonst sets; Block- und Item-IDs bleiben, wie alte Clients sie kennen.
 */
export function fromLegacy(tpl, phaseKey, exercises) {
	if (isRoutine(tpl)) return tpl;
	const phase = phaseOf(tpl.phases, phaseKey || DEFAULT_PHASE);
	const exKind = Object.fromEntries(exercises.map((e) => [e.key, e.kind]));
	const blocks = (Array.isArray(tpl.blocks) ? tpl.blocks : []).map((b) => {
		const items = (b.items || []).map((it, i) => ({ it, id: it.id || legacyItemId(b.id, it.exercise, i), seconds: resolveValue(it.seconds, phase) }));
		const timers = items.filter((x) => x.seconds);
		const base = { id: b.id, name: b.name || '', hint: b.hint || '', optional: tpl.kind === 'ausdauer' && (b.id === 'warm' || b.id === 'prep') };
		if (timers.length) {
			const seconds = timers.reduce((a, x) => a + x.seconds, 0);
			return {
				...base,
				type: 'cardio',
				minutes: Math.max(1, Math.round(seconds / 60)),
				cardio: { role: b.id === 'warm' ? 'warm' : 'main', zone2: b.id !== 'warm', activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 },
				items: timers.map((x) => ({ id: x.id, exercise: x.it.exercise, seconds: x.seconds }))
			};
		}
		const check = items.length > 0 && items.every((x) => (exKind[x.it.exercise] || 'kraft') !== 'kraft');
		return {
			...base,
			type: check ? 'check' : 'sets',
			minutes: Number(resolveValue(b.minutes, phase)) || 0,
			items: items.map(({ it, id }) => {
				const o = { id, exercise: it.exercise };
				if (!check && it.group) o.group = it.group;
				o.sets = resolveValue(it.sets, phase) || 1;
				o.reps = it.reps || '';
				if (!check && it.rest) o.rest = it.rest;
				return o;
			})
		};
	});
	return { ...tpl, format: ROUTINE_FORMAT, blocks };
}

const ITEM_TYPE = { cardio: 'timer', sets: 'sets', check: 'check', stretch: 'check' };

/**
 * Routine in konkrete Blöcke und Items für die Einheit übersetzen (Name, Hinweis, Erfassungsart,
 * Cardio-Vorgaben und „weglassbar“ je Item). Format 1 wird vorher mit `phaseKey` umgewandelt.
 */
export function resolveRoutine(tpl, exercises, phaseKey = DEFAULT_PHASE) {
	const legacy = !isRoutine(tpl);
	const r = fromLegacy(tpl, phaseKey, exercises);
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const blocks = (r.blocks || []).map((b) => ({
		id: b.id,
		name: b.name || '',
		hint: b.hint || '',
		type: b.type,
		optional: !!b.optional,
		cardio: b.type === 'cardio' ? b.cardio || null : null,
		minutes: Number(b.minutes) || 0,
		items: (b.items || []).map((it, i) => {
			const ex = byKey[it.exercise] || { key: it.exercise, name: it.exercise, kind: 'kraft', hint: '' };
			const type = ITEM_TYPE[b.type] || 'sets';
			return {
				id: it.id ?? legacyItemId(b.id, it.exercise, i),
				block: b.id,
				key: ex.key,
				name: ex.name,
				hint: ex.hint || '',
				type,
				group: type === 'sets' ? it.group || '' : '',
				sets: Number(it.sets) || 1,
				reps: it.reps || '',
				rest: type === 'sets' ? Number(it.rest) || 0 : 0,
				seconds: type === 'timer' ? Number(it.seconds) || 0 : 0,
				tracking: type === 'timer' ? '' : trackingOf(ex),
				hold: b.type === 'stretch' ? Number(it.hold) || 0 : 0,
				side: b.type === 'stretch' && !!it.side,
				cardio: b.type === 'cardio' ? b.cardio || null : null,
				optional: !!b.optional
			};
		})
	}));
	return {
		id: tpl.id,
		key: tpl.key,
		name: tpl.name,
		kind: tpl.kind,
		phase: legacy ? phaseOf(tpl.phases, phaseKey || DEFAULT_PHASE) : null,
		blocks,
		totalMin: blocks.reduce((a, b) => a + b.minutes, 0)
	};
}

/** Alte Signatur (Vorlage, Phase, Übungen). */
export const resolveTemplate = (tpl, phaseKey, exercises) => resolveRoutine(tpl, exercises, phaseKey);

/**
 * Kopie des Plans für eine laufende Einheit (s.plan): Danach liest die Einheit nur noch diese Kopie,
 * spätere Änderungen an der Routine (auch auf einem anderen Gerät) bleiben ohne Wirkung.
 */
export function sessionPlan(tpl, exercises, phaseKey = DEFAULT_PHASE) {
	const r = resolveRoutine(tpl, exercises, phaseKey);
	return { tplId: tpl.id || '', tplKey: tpl.key, name: tpl.name || '', kind: tpl.kind === 'ausdauer' ? 'ausdauer' : 'kraft', blocks: r.blocks };
}

/**
 * Laufende Einheit eines älteren App-Stands (ohne `plan`): einmal mit Vorlage und Phase von damals
 * auflösen; die Item-IDs sind dieselben wie damals. Ohne passende Vorlage null.
 */
export function legacySessionPlan(s, catalog) {
	const tpl = catalog.templates.find((t) => t.key === s?.tplKey);
	return tpl ? sessionPlan(tpl, catalog.exercises, s.phaseKey || DEFAULT_PHASE) : null;
}

export const defaultReps = (reps) => Number(String(reps).split(/[–-]/).pop()) || 0;
export const minReps = (reps) => Number(String(reps).split(/[–-]/)[0]) || 0;

export const DEFAULT_LOAD_STEP = 2.5; // wie DEFAULT_STEP in loadsteps.js
export const PROGRESSION_STEP_REPS = 2;
export const PROGRESSION_STEP_SECONDS = 5;
const LOAD_MIN = 1.02; // ACSM 2009: +2–10 % Last
const LOAD_MAX = 1.1;

/** Raster from + k × step (k ≥ 1), Ergebnis ≥ min. */
const gridBy = (step) => (from, min) => gridNext(from, min, step);

/**
 * Steigerungsvorschlag (nur Arbeitssätze, nichts automatisch).
 * Gewicht × Wdh: Haben letztes Mal alle Sätze `threshold = top + 1` Wdh erreicht (ACSM 2009: +2–10 %, wenn
 * 1–2 Wdh über der gewünschten Zahl gehen; Bericht 6: „über der oberen Grenze“), das kleinste erreichbare
 * Gewicht L > from mit L ≥ from × 1,02 (`next(from, min)`, Vorgabe Raster mit `step`); bis +10 % → Vorschlag.
 * Ist der kleinste Schritt größer (z. B. 15 kg am Kabel, Schritt 2,5 = +17 %), erst Wdh steigern
 * (Faustregel, Bericht 6 ohne Quelle) mit Ziel top + 2 (Setzung); erreichen alle Sätze top + 2, doch der
 * kleinste Schritt mit `big: true`. Alle Sätze mit 0 kg: wie Eigengewicht; gemischt 0 und > 0: nichts.
 * Gegengewicht: gleicher Auslöser, ein Schritt weniger Unterstützung (`step`, Setzung); der letzte Schritt führt auf
 * 0 kg (`free: true`, „Ohne Unterstützung“).
 * Eigengewicht und Zeit unverändert (obere Grenze; +2 Wdh bzw. +5 s), dort gibt es keine Last.
 * → { from, kg, pct, big, reps, top, threshold, assisted } | { type: 'reps', kg, top, reps, threshold, why: 'step', step, pct }
 *   | { type: 'reps', top, reps } | { type: 'time', top, seconds } | null
 */
export function progressionHint(lastSets, reps, { step = DEFAULT_LOAD_STEP, assisted = false, tracking = '', next = null } = {}) {
	const top = defaultReps(reps);
	lastSets = (lastSets || []).filter(isWork); // Aufwärm- und Drop-Sätze zählen nicht
	if (!top || !lastSets.length) return null;
	const kgs = lastSets.map((x) => Number(x.kg) || 0);
	const repsAll = (n) => lastSets.every((x) => Number(x.reps) >= n);
	if (tracking === 'time') {
		const secs = lastSets.map((x) => Number(x.seconds) || 0);
		if (!secs.every((v) => v >= top)) return null;
		return { type: 'time', top, seconds: Math.max(...secs) + PROGRESSION_STEP_SECONDS };
	}
	if (tracking === 'bodyweight' || (tracking !== 'assisted' && !assisted && kgs.every((k) => k === 0))) {
		if (!repsAll(top)) return null;
		return { type: 'reps', top, reps: top + PROGRESSION_STEP_REPS };
	}
	if (tracking === 'assisted') assisted = true;
	const threshold = top + 1;
	if (!repsAll(threshold) || !kgs.every((k) => k > 0)) return null;
	const bottom = minReps(reps) || top;
	if (assisted) {
		const from = Math.min(...kgs);
		// Letzter Schritt (G, Lukas 24. 12. 2026): Reicht ein Schritt bis 0 oder darunter, lautet der Vorschlag „ohne
		// Unterstützung“ (0 kg) statt keiner; vorher endete die Steigerung beim kleinsten Gegengewicht.
		const kg = Math.max(0, round2(from - step));
		return { from, kg, pct: null, big: false, reps: bottom, top, threshold, assisted: true, ...(kg === 0 ? { free: true } : {}) };
	}
	const from = Math.max(...kgs);
	const kg = (next || gridBy(step))(from, from * LOAD_MIN);
	if (!(kg > from)) return null;
	const pct = Math.round((kg / from - 1) * 100);
	if (kg <= from * LOAD_MAX + 1e-9) return { from, kg, pct, big: false, reps: bottom, top, threshold, assisted: false };
	if (repsAll(top + PROGRESSION_STEP_REPS)) return { from, kg, pct, big: true, reps: bottom, top, threshold, assisted: false };
	return { type: 'reps', kg: from, top, reps: top + PROGRESSION_STEP_REPS, threshold, why: 'step', step: round2(kg - from), pct };
}

export const REGRESSION_STEP_KG = DEFAULT_LOAD_STEP;

/**
 * Rückstufung (nur Gewicht × Wdh und Gegengewicht): In den letzten zwei Einheiten der Übung hat jeweils
 * die Mehrheit der Arbeitssätze die untere Wdh-Grenze verfehlt (ein letzter Satz knapp darunter ist
 * normale Ermüdung). Dann das schwerste Gewicht der neuesten Einheit − ein Schritt (`step`, Vorgabe 2,5 kg;
 * die Einheit übergibt den kleinsten Schritt der Übung), bei Gegengewicht das geringste + ein Schritt. Eigengewicht und Zeit: kein Hinweis (nichts zu übernehmen).
 * sessions = Arbeitssätze der letzten Einheiten, neueste zuerst ([[…], […]]).
 * Liefert { type: 'down', from, kg, reps: bottom, bottom, assisted } oder null.
 */
export function regressionHint(sessions, reps, { tracking = '', step = REGRESSION_STEP_KG } = {}) {
	if (tracking === 'bodyweight' || tracking === 'time') return null;
	const assisted = tracking === 'assisted';
	const bottom = minReps(reps);
	const recent = (sessions || []).slice(0, 2).map((l) => (l || []).filter(isWork));
	if (!bottom || recent.length < 2 || recent.some((l) => !l.length)) return null;
	const missed = (l) => 2 * l.filter((x) => Number(x.reps) < bottom).length > l.length;
	if (!recent.every(missed)) return null;
	if (!recent.flat().every((x) => Number(x.kg) > 0)) return null;
	const kgs = recent[0].map((x) => Number(x.kg));
	const from = assisted ? Math.min(...kgs) : Math.max(...kgs);
	const kg = round2(from + (assisted ? step : -step));
	if (kg <= 0) return null;
	return { type: 'down', from, kg, reps: bottom, bottom, assisted };
}

/** L-E38 (F) Faustregel, fachlich nicht geprüft: ab so vielen Tagen ohne die Übung nicht steigern. */
export const LONG_BREAK_DAYS = 14;
/**
 * Nach längerer Pause (über `LONG_BREAK_DAYS`) wird aus einer Steigerung „erst mit dem letzten Gewicht“
 * ({ type: 'hold', kg, weeks }, volle Wochen). Zurückgestuft wird nicht: dafür fehlt eine geprüfte Quelle.
 */
export function breakHold(h, days) {
	if (!h || h.type || h.assisted || !(days > LONG_BREAK_DAYS)) return h;
	return { ...h, type: 'hold', kg: h.from, weeks: Math.floor(days / 7) };
}

/** Ein Hinweis je Karte: erst Steigerung (tl-last), sonst Rückstufung (Verlauf). */
export function loadHint(lastSets, recentSessions, reps, opts = {}) {
	return progressionHint(lastSets, reps, opts) || regressionHint(recentSessions, reps, opts);
}

const roundTo = (v, step) => Math.round(v / step) * step;

/**
 * Aufwärmsätze vor dem ersten Arbeitssatz (nur Gewicht × Wdh, ab 20 kg): ab 40 kg 50 % × 10 und
 * 75 % × 5, darunter nur 50 % × 10. Ohne `snap` auf 2,5 kg gerundet (mind. 2,5); die Einheit übergibt
 * `snap`: Scheiben-Übung → nächstes erreichbares Gewicht darunter, sonst das Raster des kleinsten Schritts. Werte ≥ Arbeitsgewicht und doppelte fallen weg.
 * Allgemeines Trainingswissen, nicht fachlich geprüft.
 */
export function warmupSets(workKg, snap = null) {
	const work = Number(workKg);
	if (!(work >= 20)) return [];
	const plan = work >= 40 ? [[0.5, 10], [0.75, 5]] : [[0.5, 10]];
	const out = [];
	for (const [pct, reps] of plan) {
		const raw = work * pct;
		const kg = round2(snap ? snap(raw) : Math.max(2.5, roundTo(raw, 2.5)));
		if (kg >= work || out.some((x) => x.kg === kg)) continue;
		out.push({ kg, reps });
	}
	return out;
}

/**
 * Vorbelegung eines Drop-Satzes: −20 % (Gegengewicht +20 %) auf ein erreichbares Gewicht.
 * Mit `snap` (Scheiben-Übung) das nächste erreichbare Gewicht darunter, mindestens Leergewicht, nie über dem Arbeitsgewicht;
 * sonst relativ zum Arbeitsgewicht in ganzen Schritten der Übung (mindestens einer, nicht unter 0), damit Steckgewichte
 * auf dem Stapel bleiben – wie die Rückstufung „schwerstes kg − Schritt“. Allgemeines Trainingswissen, nicht fachlich geprüft.
 */
export function dropLoad(workKg, { assisted = false, step = DEFAULT_LOAD_STEP, snap = null } = {}) {
	const kg = Math.max(0, Number(workKg) || 0);
	const st = Number(step) > 0 ? Number(step) : DEFAULT_LOAD_STEP;
	const steps = Math.max(1, Math.round((0.2 * kg) / st));
	if (assisted) return round2(kg + steps * st);
	if (snap) return round2(Math.min(kg, snap(kg * 0.8)));
	return round2(Math.max(0, kg - steps * st));
}

const lastRow = (l) => normalizeSet({ set_no: l.set_no, kg: l.kg, reps: l.reps, seconds: Number(l.seconds) || 0, type: l.type, rpe: l.rpe, failure: l.failure });

const timeOf = (iso) => +serverDate(iso) || 0;

/**
 * Wartende und eben hochgeladene Einheiten dieses Geräts über den Serverstand legen (GEGEN-01): Der Abruf kennt sie
 * noch nicht bzw. nur zum Teil; ohne sie fiele „Letztes Mal“ auf die Einheit davor zurück, solange die Outbox wartet.
 * Je Übung gewinnt die Einheit mit dem späteren Beginn.
 */
function overlayLocal(last, startedOf) {
	const uid = pb.authStore.record?.id || '';
	// Schon Hochgeladenes gewinnt nur, wenn der Server die Einheit noch nicht liefert: bei gleichem Beginn gilt sein Stand
	// (am anderen Gerät geändert). Wartendes gewinnt auch bei gleichem Beginn.
	const done = new Set(readUploaded());
	const local = [...done, ...readOutbox()]
		.filter((e) => e?.session?.started && Array.isArray(e.sets) && (!e.user || !uid || e.user === uid))
		.sort((a, b) => timeOf(a.session.started) - timeOf(b.session.started));
	for (const e of local) {
		const t = timeOf(e.session.started);
		const byKey = {};
		for (const s of e.sets) {
			if (!s?.key || isWarmup(s)) continue;
			(byKey[s.key] ||= []).push(lastRow(s));
		}
		for (const k in byKey) {
			if (startedOf[k] && (t < startedOf[k] || (t === startedOf[k] && done.has(e)))) continue;
			last[k] = byKey[k].sort((a, b) => a.set_no - b.set_no);
			startedOf[k] = t;
		}
	}
	return last;
}

/**
 * Vorwerte aus dem ganzen Auswertungsstand neu aufbauen (nach „Einheiten übernehmen“ und dem Zurücknehmen): `loadLastValues`
 * holt nur die neuesten 400 Sätze; ein langer übernommener Verlauf fiele dort heraus, und Gelöschtes bliebe stehen.
 */
export function rebuildLastValues({ sessions, sets }, exercises) {
	const keyOf = new Map(exercises.map((e) => [e.id, e.key]));
	const started = new Map(sessions.map((s) => [s.id, timeOf(s.started)]));
	const last = {}, startedOf = {}, from = {};
	for (const l of sets) {
		const key = keyOf.get(l.exercise);
		const t = started.get(l.session);
		if (!key || t === undefined || isWarmup(l)) continue;
		if (startedOf[key] === undefined || t > startedOf[key]) { startedOf[key] = t; from[key] = l.session; last[key] = []; }
		if (from[key] === l.session) last[key].push(lastRow(l));
	}
	for (const k in last) last[k].sort((a, b) => a.set_no - b.set_no);
	overlayLocal(last, startedOf);
	write(LAST_KEY, last);
	return last;
}

/** Sätze der letzten Einheit pro Übung (für Vorwerte), ohne Aufwärmsätze. */
export async function loadLastValues() {
	try {
		// Nach Datum der Einheit, nicht nach Anlage: Ein nachträglich ergänzter Satz einer alten Einheit darf nicht als „letztes Mal“ gelten.
		const logs = await pb.collection('set_logs').getList(1, 400, { sort: '-session.started,-created', expand: 'session,exercise' });
		// Reicht der Abruf nicht über alle Sätze (GEGEN-04), behalten Übungen, die länger nicht dran waren, ihren Stand.
		const last = Number(logs.totalItems) > logs.items.length ? { ...read(LAST_KEY, {}) } : {};
		const sessionOf = {};
		const startedOf = {};
		const seen = new Set();
		for (const l of logs.items) {
			const key = l.expand?.exercise?.key;
			// Aufwärmsätze vor der Wahl der Einheit überspringen: nur Aufwärmen gilt nicht als „letztes Mal“.
			if (!key || isWarmup(l)) continue;
			if (!sessionOf[key]) sessionOf[key] = l.session;
			if (sessionOf[key] !== l.session) continue;
			if (!seen.has(key)) {
				seen.add(key);
				last[key] = [];
				startedOf[key] = timeOf(l.expand?.session?.started);
			}
			last[key].push(lastRow(l));
		}
		for (const k of seen) last[k].sort((a, b) => a.set_no - b.set_no);
		overlayLocal(last, startedOf);
		write(LAST_KEY, last);
		return last;
	} catch {
		return read(LAST_KEY, {});
	}
}

export const cachedLastValues = () => read(LAST_KEY, {});

/** Nach dem Speichern sofort als Vorwerte übernehmen, auch offline (ohne Aufwärmsätze). */
export function rememberLastValues(sets) {
	const last = cachedLastValues();
	const byKey = {};
	for (const s of sets) {
		if (isWarmup(s)) continue;
		if (!byKey[s.key]) byKey[s.key] = [];
		byKey[s.key].push(lastRow(s));
	}
	write(LAST_KEY, { ...last, ...byKey });
}
