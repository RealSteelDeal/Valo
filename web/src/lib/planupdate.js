// „Plan aktualisieren“ (Konzept #29, U3): Routinen und Wochenplan mit den absolvierten Trainings abgleichen und
// einzelne, minimale Änderungen vorschlagen. Rein, ändert nichts; Übernehmen erledigen applyChanges/applyPlanChanges
// und planActions.js (nur online). Quellen wie im Plan-Check: Zahlen = sources.js, 'G' = Gestaltungsentscheidung,
// 'F' = Faustregel, 'eigen' = Angabe im Trainingsprofil. Alle Schwellen sind (G) und erst mit echten Daten einzustellen.
//
// Grundregeln: Trend statt Einzelwert (mindestens 3 Einheiten bzw. Wochen); nur Einheiten seit der letzten inhaltlichen
// Änderung der Routine (sessions.plan_trace.rv = routineFingerprint); ohne plan_trace (vor U1, alte Clients,
// nachgetragen) bzw. ohne rv zählen Einheiten nur für Wochen-Signale; ein Zeitbudget ohne budget.skip lässt die
// Herkunft des Weggelassenen offen. Nie geändert: Pausen, die Schulter-Vorbereitung (Checklisten), Einschränkungen.
// Ziele (U6, E5) über coachGoals.js; „Was fällt schwer?“ und BMI-Automatik (U6, E6) über ease.js nur in der Kandidatenwahl
// (S1, S2, S3, S18 (c), S25): sortiert um, schließt nichts aus, kein eigenes Signal „BMI“.
import { serverDate } from './dates.js';
import { breakGoal } from './progressField.js';
import { routineLabel } from './routineName.js';

// „Routine: Ganzkörper · Kraft · Kraft“ vermeiden: der Block steht nur dabei, wenn der Anzeigename nicht schon auf ihn endet
const routineLine = (r, b) => {
	const name = routineLabel(r.name);
	return `Routine: ${b?.name && !name.endsWith(` · ${b.name}`) && name !== b.name ? `${name} · ${b.name}` : name}`;
};
import { isWork } from './sets.js';
import { countRecords } from './milestones.js';
import { weekStart, countsFor } from './stats.js';
import { goalAt, goalFromPlan, lastPlanGoal } from './goal.js';
import { routineFor, isOptional, dayEntries, dayShort, WEEK_ORDER } from './schedule.js';
import { planEntry } from './notify.js';
import { patternOf, stressOf, trackingOf, defaultTarget, MULTI_JOINT, newId } from './exercises.js';
import { primaryOf, planVolume, entriesVolume, MAJOR_GROUPS, GROUPS, fmtSets } from './volume.js';
import { MUSCLE_GROUPS } from './muscles.js';
import { ageOf, stressLabel, restrictionsDecided, STRESS_TAGS } from './coach.js';
import { goalWeights, currentWeight, enduranceGapText, DAY_MIN } from './coachGoals.js';
import { makeCtx, ranking, suggestPlan, slotOf, defaultTarget as slotTarget } from './suggest.js';
import { easeOf, easeLine, easeWhy, floorReason, NO_EASE } from './ease.js';
import { cutPlan, planSeconds } from './budget.js';
import { planCheck, groupGapTitle } from './plancheck.js';
import { toForm, fromForm, validateRoutine, assignBlockIds, legacyId, linkNext, normalizeGroups, runs, blockSeconds, runSeconds, zone2Minutes } from './routine.js';
import { routineFingerprint } from './plantrace.js';
import { sampleDurations } from './duration.js';
export { FORGOT_FACTOR } from './duration.js'; // über 2 × Schätzung: vergessen zu beenden (eine Grenze für Vorschlag und Anzeige)
import { isOwnRoutine } from './planentry.js';
import { median, sinceBest, exerciseSessions, shoulderRise, SHOULDER_TAGS, changeResting } from './tips.js';
import { briskExtra } from './brisk.js';
import { approxMin } from './format.js';

// ---------- Schwellen (alle G, A2: wie vorgeschlagen) ----------
export const WINDOW = 4; // letzte 4 Einheiten bzw. Wochen mit Einheit
export const HITS = 3; // „3 von 4“
export const MIN_SESSIONS = 3; // Mindestdaten je Routine
export const BACK_WEEKS = 8; // Wochenfenster höchstens 8 Wochen zurück
export const LONG_MIN = 10; // „Ziel + 10 min“
export const SHORT_MIN = 15; // deutlich kürzer als geplant
export const ZONE2_RATIO = 0.7; // Zone 2 unter 70 % des Solls
export const ZONE2_FLOOR = 15; // Zone 2 nie unter 15 min ([35]: 13–26 min erhalten; Grenze G)
export const ZONE2_MAX = 30; // wie im Planvorschlag
export const ZONE2_STEP = 5;
export const WARM_FLOOR = 5; // Aufwärmen 10 → 5 min ([11]; 5 min G)
export const MIN_SETS = 2; // [1] mindestens 2 Sätze je Übung
export const FOCUS_SETS = 10; // [1][9] etwa 10 Sätze je Schwerpunkt
export const FOCUS_ITEM_MAX = 3; // +1 Satz bis 3 je Übung wie die Schwerpunkt-Schleife im Planvorschlag
export const OVER_SETS = 20; // [1] über etwa 20 Sätze je Muskel
export const GROUP_MIN = 4; // [11] mindestens 4 Sätze je Muskelgruppe und Woche
export const STAG_SESSIONS = 4; // wie Tipp stagnation
export const STAG_DAYS = 21;
export const STAG_ITEM_MAX = 4; // +1 Satz höchstens bis 4 (G)
export const EXPERIENCE_DAYS = 182; // 26 Wochen
export const EXPERIENCE_RATE = 0.8;
export const PAUSE_WEEKS = 2; // ab 2 leeren Wochen am Stück: Pause
export const RESTART_DAYS = 14; // danach ruhen S4, S6, S18 zwei Wochen
export const HEAD_DAYS = 42; // Kopfzeile: letzte 6 Wochen
export const WHO_MIN = 150; // [6]
export const RPE_RISE = 1; // S21: Anstrengung mindestens 1 Punkt höher

const DAY = 864e5;
const CATS = ['sicherheit', 'plan', 'leistung', 'komfort'];
// Nur Sicherheitsänderungen sind vorab angehakt (A4); abgewählt heißt nicht abgelehnt.
const PRESELECTED = new Set(['S1', 'S2']);
const DAY_NAMES = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
// Routine an einem Tag, ohne den Tag doppelt zu nennen („Mittwoch · Ausdauer“ heißt schon so)
const onDay = (name, day) => (name.toLowerCase().includes(DAY_NAMES[day].toLowerCase()) ? name : `${name} am ${DAY_NAMES[day]}`);

const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dateOnly = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (a, b) => Math.round((dateOnly(b) - dateOnly(a)) / DAY);
const fmt1 = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const dm = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
const pad = (n) => String(n).padStart(2, '0');
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const parseDay = (s) => {
	if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
	const [y, m, d] = s.split('-').map(Number);
	return new Date(y, m - 1, d);
};
const upper = (reps) => {
	const parts = String(reps ?? '').split(/[–-]/).map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x > 0);
	return parts.length ? parts.at(-1) : 0;
};
const minutesOf = (b) => Math.round((b.items || []).reduce((a, it) => a + (Number(it.seconds) || 0), 0) / 60);
const isZone2 = (b) => b?.type === 'cardio' && !!b.cardio?.zone2;
const roleOf = (b) => (b?.type === 'cardio' ? b.cardio?.role || 'main' : '');
const setsBlocks = (r) => (r?.blocks || []).filter((b) => b?.type === 'sets');
const groupOfMuscle = (m) => MUSCLE_GROUPS.find((g) => g.key !== 'ganzkoerper' && g.muscles.includes(m))?.key || '';
const groupLabel = (k) => GROUPS.find((g) => g.key === k)?.label || k;
const tagSources = (tags) => [...new Set(tags.flatMap((t) => { const s = STRESS_TAGS.find((x) => x.key === t)?.source; return Array.isArray(s) ? s : []; }))];

export { isOwnRoutine };

export { slotOf }; // seit E9 in suggest.js (auch für das Tauschen in der Einheit)

// ---------- Zeilen ----------

/**
 * Vorschlag (eine Zeile). key ohne Werte (Ablehnen über tips.seen `upd:<key>`): `S<n>:<Routine>:<Item|Block>`,
 * Woche `S<n>:w:<…>`. edits leer = nur Hinweis.
 */
function row(signal, { routine = null, id = '', cat, label, title, reason, lines = [], note, sources, edits = [], ...extra }) {
	const key = routine ? `${signal}:${routine.id}${id ? `:${id}` : ''}` : `${signal}:w${id ? `:${id}` : ''}`;
	return {
		key, signal, routineId: routine?.id || null, cat, label, title, reason,
		data: { lines, ...(note ? { note } : {}) }, sources, edits, hint: !edits.length,
		checked: PRESELECTED.has(signal) && edits.length > 0,
		...extra
	};
}

const exName = (c, key) => c.byKey[key]?.name || key;

// ---------- Daten ----------

/** Abgeschlossene Wochen (neueste zuerst, höchstens BACK_WEEKS), je mit Einheiten; ab der Woche der ersten Einheit. */
function weeksOf(entries, now) {
	if (!entries.length) return [];
	const first = weekStart(serverDate(entries[0].started));
	const cur = weekStart(now);
	const out = [];
	for (let i = 1; i <= BACK_WEEKS; i++) {
		const start = addDays(cur, -7 * i);
		if (start < first) break;
		const end = addDays(start, 7);
		out.push({ start, end, entries: entries.filter((e) => { const d = serverDate(e.started); return d >= start && d < end; }) });
	}
	return out;
}

/**
 * Pause: ab PAUSE_WEEKS leeren Wochen am Stück. Danach ruhen S4, S6 und S18 RESTART_DAYS Tage (Wiedereinstieg).
 * → { resting, empty: Anzahl leerer Wochen im Fenster, emptyStarts }
 */
function pauseOf(weeks, now) {
	let run = 0;
	let end = null;
	const cur = weekStart(now);
	// von alt nach neu: ein Lauf endet am Montag nach seiner letzten Woche
	for (let i = weeks.length - 1; i >= 0; i--) {
		const w = weeks[i];
		if (!w.entries.length) run++;
		else run = 0;
		if (run >= PAUSE_WEEKS) end = i === 0 ? cur : weeks[i - 1].start;
	}
	return { resting: !!end && now < addDays(end, RESTART_DAYS), emptyStarts: weeks.filter((w) => !w.entries.length).map((w) => w.start) };
}

/** Fenster „3 von 4“ über Wochen: die letzten WINDOW Wochen mit Einheit (Pause-Wochen zählen weder noch). */
const dataWeeks = (weeks) => weeks.filter((w) => w.entries.length).slice(0, WINDOW);

/**
 * Einheiten einer Routine, getrennt nach Spur: aktuell (rv passt), älter (anderer Stand), unbekannt (ohne Spur/rv).
 * `changed` = Start der letzten Einheit mit anderem rv: die letzte bekannte inhaltliche Änderung kam danach (sonst null).
 */
function routineData(r, entries) {
	const fp = routineFingerprint(r);
	const all = entries.filter((e) => e.template === r.id);
	const known = (e) => !!e.planTrace?.rv;
	const traced = all.filter((e) => known(e) && e.planTrace.rv === fp);
	const older = all.filter((e) => known(e) && e.planTrace.rv !== fp);
	return {
		all,
		traced,
		recent: traced.slice(-WINDOW),
		unknown: all.filter((e) => !known(e)).length,
		older: older.length,
		changed: older.length ? new Date(older.at(-1).started) : null
	};
}

const traceSkip = (e) => new Set(e.planTrace?.skip || []);
const budgetSkip = (e) => new Set(e.planTrace?.budget?.skip || []);
/** Zeitbudget ohne Liste: Herkunft des Weggelassenen unbekannt. */
const skipUnknown = (e) => !!e.planTrace?.budget && !Array.isArray(e.planTrace.budget.skip);
const swapOf = (e, itemId) => (e.planTrace?.swaps || []).find((s) => s.item === itemId) || null;

// ---------- Kontext ----------

function context(input) {
	const { list = [], exercises = [], coach = {}, goalLog = [], plan = [], entries = [], tips = {}, now = new Date(), legacy, profile = {}, body = [], phaseKey = 'a', hold = false } = input;
	const past = (entries || []).filter((e) => serverDate(e.started) <= now).sort((a, b) => serverDate(a.started) - serverDate(b.started));
	const own = list.filter(isOwnRoutine);
	const coachOk = isObj(coach) && !coach.cleared ? coach : {};
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	// „Am Boden“ liest die Vorlieben auch aus einem Grabstein (A15: ein gesetztes „Nicht nötig“ bleibt)
	const ease = easeOf({ coach: isObj(coach) ? coach : {}, profile, body });
	const mctx = makeCtx({ coach: isObj(coach) ? coach : {}, exercises, entries: past, now, legacy, ease });
	const weeks = weeksOf(past, now);
	const pause = pauseOf(weeks, now);
	const planned = new Map(); // Routinen-id → Plan-Einträge
	for (const e of plan || []) {
		const r = routineFor(e, own);
		if (r) planned.set(r.id, [...(planned.get(r.id) || []), e]);
	}
	// Pausen (20. 12. 2026): pausierte Termine fallen aus dem Soll, ganz pausierte Wochen zählen nicht als verfehlt
	const baseGoal = (start) => goalAt(goalLog, start, { templates: list });
	const goalOfWeek = input.progress ? breakGoal(baseGoal, input.progress) : baseGoal;
	const goalNow = goalFromPlan(plan, own, { phaseKey, exercises });
	const volume = planVolume(plan, own, exercises, { phaseKey });
	const data = Object.fromEntries(own.map((r) => [r.id, routineData(r, past)]));
	return {
		list, own, exercises, byKey, coach: coachOk, rawCoach: coach, goalLog, plan: plan || [], entries: past, tips, now, legacy, profile, body, phaseKey, hold,
		mctx, plainCtx: ease.floor ? { ...mctx, ease: NO_EASE } : null, weeks, pause, planned, goalOfWeek, goalNow, volume, data,
		age: ageOf(profile, now),
		// Ziele (U6, ziele-steuerung.md Z1/Z3): nur S6–S9 nutzen sie; ohne Ziele wie bisher
		gw: goalWeights(coachOk, { weight: currentWeight(profile, body), goalKg: profile?.goal_kg }),
		long: new Set(), shortened: new Set(), fired: new Set(), s6Blocks: new Set()
	};
}

/**
 * Kandidat für einen Tausch wie im Planvorschlag (ranking), ohne die Übungen der Routine und ohne `without`-Tags.
 * Ändert „Am Boden“ die Wahl (ease.js), trägt der Kandidat `eased` mit dem Grund; die Zeile merkt sich den Modus (`ease`).
 */
function candidateFor(c, ex, routine, { without = [], same = null } = {}) {
	const slot = slotOf(ex);
	if (!slot) return null;
	const inRoutine = new Set(setsBlocks(routine).flatMap((b) => b.items.map((it) => it.exercise)));
	const find = (ctx) => ranking(slot, ctx).list.find((x) => x.key !== ex.key && !inRoutine.has(x.key) && !stressOf(x).some((t) => without.includes(t)) && (!same || same(x))) || null;
	const cand = find(c.mctx);
	if (!cand || !c.plainCtx || find(c.plainCtx)?.key === cand.key) return cand;
	return { ...cand, eased: floorReason(c.mctx.ease.floor) };
}
/**
 * Begründung und Quellen einer Zeile um den Grund aus „Am Boden“ ergänzen; `ease` = Modus, der den Kandidaten geändert
 * hat (für die Kopfzeile, die nur aus den am Ende sichtbaren Zeilen entsteht).
 */
const withEase = (cand, reason, sources) => (cand?.eased ? { reason: `${reason} ${cand.eased.text}.`, sources: [...new Set([...sources.filter((x) => typeof x === 'number'), ...cand.eased.sources, ...sources.filter((x) => typeof x !== 'number')])], ease: cand.eased.ease } : { reason, sources });

/** Edit für einen Tausch; wechselt die Erfassung zwischen Zeit und Wdh, auch der Zielbereich (wie im Editor). */
function swapEdit(c, block, it, to) {
	const was = trackingOf(c.byKey[it.exercise]) === 'time';
	const now = trackingOf(c.byKey[to]) === 'time';
	const edit = { type: 'swap', blockId: block.id, itemId: it.id, from: it.exercise, to };
	if (was !== now && block.type !== 'stretch') edit.reps = defaultTarget(now ? 'time' : '');
	return edit;
}

// ---------- S1, S2: gemiedene Belastung, archiviert oder fehlend ----------

function s1s2(c) {
	const out = [];
	const avoid = c.mctx.avoid;
	const fallback = !!c.legacy && !restrictionsDecided(c.rawCoach);
	for (const r of c.own) {
		for (const b of r.blocks) {
			if (b.type === 'cardio') continue;
			for (const it of b.items || []) {
				const ex = c.byKey[it.exercise];
				const bad = stressOf(ex).filter((t) => avoid.has(t));
				const gone = !ex || ex.archived || c.mctx.missing.has(it.exercise);
				if (!bad.length && !gone) continue;
				const signal = bad.length ? 'S1' : 'S2';
				const name = exName(c, it.exercise);
				const why = bad.length
					? `Belastung „${bad.map(stressLabel).join('“, „')}“ steht unter „Meiden“${fallback ? ' (bisherige Schulterregel)' : ''}.`
					: !ex ? 'Die Übung gibt es nicht mehr.' : ex.archived ? 'Die Übung ist gelöscht.' : 'Im Trainingsprofil als fehlend markiert.';
				const sources = bad.length ? (fallback ? ['regel', 'G'] : ['eigen', 'G']) : ['G'];
				const lines = [routineLine(r, b)];
				// Checklisten (Schulter-Vorbereitung) und Dehnen nie automatisch: nur Hinweis
				const cand = b.type === 'sets' && ex ? candidateFor(c, ex, r, { without: bad }) : null;
				if (cand) {
					lines.push('Ersatz: gleicher Platz, Reihenfolge wie im Planvorschlag; Platz in der Routine und bisheriger Verlauf bleiben');
					out.push(row(signal, { routine: r, id: it.id, cat: 'sicherheit', label: 'Tauschen', title: `${name} → ${cand.name}`, ...withEase(cand, why, sources), lines, edits: [swapEdit(c, b, it, cand.key)] }));
				} else {
					out.push(row(signal, { routine: r, id: it.id, cat: 'sicherheit', label: 'Tauschen', title: `${name}: in der Routine tauschen`, reason: `${why} Keine passende Übung gefunden.`, lines, sources, picker: { blockId: b.id, itemId: it.id } }));
				}
			}
		}
	}
	return out;
}

// ---------- S3: Schulterwert steigt ----------

function s3(c) {
	const rise = shoulderRise(c.entries);
	if (!rise) return [];
	const { list, vals, last, med } = rise;
	const before = list.slice(0, 8);
	const lastE = list.at(-1);
	const tagsOf = (ex) => stressOf(ex).filter((t) => SHOULDER_TAGS.includes(t));
	const kgs = (es, key) => es.flatMap((e) => (e.sets || []).filter((s) => s.key === key && isWork(s)).map((s) => Number(s.kg) || 0));
	const harder = (key) => {
		const prev = kgs(before, key);
		if (!prev.length) return true; // neu seit dem Anstieg
		const now = kgs([lastE], key);
		return trackingOf(c.byKey[key]) === 'assisted' ? Math.min(...now) < Math.min(...prev) : Math.max(...now) > Math.max(...prev);
	};
	const rank = (key) => (tagsOf(c.byKey[key]).some((t) => t !== 'overhead') ? 0 : 1); // abd_er/behind_neck zuerst
	const keys = [...new Set((lastE.sets || []).filter(isWork).map((s) => s.key))].filter((k) => tagsOf(c.byKey[k]).length && harder(k)).sort((a, b) => rank(a) - rank(b));
	const lines = [`Schulterwert der letzten Einheiten: ${vals.join(', ')}`, `Median der 8 Einheiten davor: ${fmt1(med)}`];
	const note = 'Ein Anstieg heißt nicht Schaden. Tauschen statt Steigern ist eine Faustregel. Nachgetragene Einheiten zählen mit dem eingetragenen Wert (Vorgabe 0).';
	const reasonText = `Schulter zuletzt ${last}, sonst meist um ${fmt1(med)}. Klingt es nicht ab, mit dem Behandlungsteam klären.`;
	const out = [];
	for (const r of c.own.filter((x) => c.planned.has(x.id))) {
		for (const b of setsBlocks(r)) {
			for (const it of b.items) {
				if (!keys.includes(it.exercise)) continue;
				const ex = c.byKey[it.exercise];
				const tags = tagsOf(ex);
				const sources = [49, ...tagSources(tags), 51, 85, 'F'].filter((v, i, a) => a.indexOf(v) === i);
				const cand = candidateFor(c, ex, r, { without: SHOULDER_TAGS });
				const itemLines = [...lines, `${ex.name}: neu oder schwerer seit dem Anstieg`];
				out.push(cand
					? row('S3', { routine: r, id: it.id, cat: 'sicherheit', label: 'Tauschen', title: `${ex.name} → ${cand.name}`, ...withEase(cand, reasonText, sources), lines: itemLines, note, edits: [swapEdit(c, b, it, cand.key)] })
					: row('S3', { routine: r, id: it.id, cat: 'sicherheit', label: 'Tauschen', title: `${ex.name}: in der Routine tauschen`, reason: reasonText, lines: itemLines, note, sources, picker: { blockId: b.id, itemId: it.id } }));
			}
		}
	}
	if (!out.length) out.push(row('S3', { id: 'schulter', cat: 'sicherheit', label: 'Hinweis', title: 'Schulterwert gestiegen', reason: reasonText, lines, note, sources: [49, 85, 51] }));
	return out;
}

// ---------- S4: Kraft-Soll wiederholt verfehlt ----------

// Nur nachgerechnete Soll-Einträge (`auto`, adoptPlanGoal) zählen nicht als Planänderung (UX-Prüfung 14. 12. 2026)
function lastPlanChange(c) {
	const days = [lastPlanGoal(c.goalLog)?.from, c.coach.plan_applied].map(parseDay).filter(Boolean);
	return days.length ? new Date(Math.max(...days)) : null;
}

/** Krafttage pro Woche gegen das Soll, nur Wochen nach `since` (null = alle). → { stats, lines, reason } oder null */
function kraftMissed(c, since) {
	const weeks = dataWeeks(c.weeks).filter((w) => (!since || w.start > since) && c.goalOfWeek(w.start).kraft > 0);
	if (weeks.length < HITS) return null;
	const stats = weeks.map((w) => ({ w, soll: c.goalOfWeek(w.start).kraft, ist: w.entries.filter((e) => countsFor(e) === 'kraft').length }));
	const missed = stats.filter((x) => x.ist < x.soll);
	if (missed.length < HITS) return null;
	return {
		stats,
		lines: stats.map((x) => `Woche ab ${dm(x.w.start)}: Kraft ${x.ist} von ${x.soll}`),
		reason: `Kraft in ${missed.length} von ${stats.length} Wochen unter dem Soll.`
	};
}

// Halteplan (1 Krafttag) nur ab Soll 2 und nie ab 65 [35]
const holdAllowed = (c) => c.goalNow.kraft >= 2 && !(c.age != null && c.age >= 65);

const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);

function s4(c) {
	if (c.pause.resting) return [];
	const change = lastPlanChange(c);
	const res = kraftMissed(c, change);
	if (!res) return [];
	const { stats, lines, reason } = res;
	c.fired.add('S4');
	const note = 'Die Leitlinie empfiehlt mindestens 2× Kraft pro Woche. „3 von 4 Wochen“ ist von der App festgelegt; Wochen ohne jede Einheit zählen als Pause.';
	const out = [];
	const kraftDays = WEEK_ORDER.flatMap((d) => dayEntries(c.plan, d).filter((e) => !isOptional(e) && routineFor(e, c.own)?.kind === 'kraft'));
	const before = c.goalNow;
	if (before.kraft >= 3) {
		// Der Tag, an dem im Fenster am seltensten Kraft trainiert wurde; bei Gleichstand der spätere (G)
		const done = (day) => stats.filter(({ w }) => w.entries.some((e) => e.kind === 'kraft' && serverDate(e.started).getDay() === day)).length;
		const pick = [...kraftDays].reverse().reduce((best, e) => (!best || done(e.day) < done(best.day) ? e : best), null);
		const r = routineFor(pick, c.own);
		const edit = { type: 'dayOptional', day: pick.day, routine: r.id, from: false, to: true };
		const after = goalFromPlan(applyPlanChanges(c.plan, [{ edits: [edit] }], c.own).plan, c.own, { phaseKey: c.phaseKey, exercises: c.exercises });
		out.push(row('S4', { id: `bonus:${pick.day}`, cat: 'plan', label: 'Bonus', title: `${onDay(routineLabel(r.name), pick.day)} als Bonus`, reason,
			lines: [...lines, `Soll Kraft ${before.kraft} → ${after.kraft}`, `Soll Ausdauer ${before.zone2} → ${after.zone2}\u00a0min (Bonus-Tage zählen nicht zum Soll)`],
			note, sources: [6, 3, 35, 10, 'G'], edits: [edit], goal: { before, after } }));
	} else if (before.kraft === 2) {
		// Soll 2: kürzer statt seltener, Sätze bis mindestens 2 [1]. Nur Wochen nach der letzten inhaltlichen Änderung
		// der Routine, sonst folgt nach dem Übernehmen auf denselben Wochen gleich die nächste Stufe; `rest` lässt den
		// Vorschlag nach dem Übernehmen ruhen, auch wenn die Einheiten davor keine Spur (rv) haben.
		for (const r of c.own.filter((x) => x.kind === 'kraft' && kraftDays.some((e) => routineFor(e, c.own)?.id === x.id))) {
			const since = kraftMissed(c, later(change, c.data[r.id].changed));
			if (!since) continue;
			const edits = setsBlocks(r).flatMap((b) => b.items.filter((it) => Number(it.sets) > MIN_SETS).map((it) => ({ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: Number(it.sets) - 1 })));
			if (!edits.length) continue;
			c.shortened.add(r.id);
			out.push(row('S4', { routine: r, cat: 'plan', label: 'Kürzen', title: 'Je Übung 1 Satz weniger', reason: `${since.reason} Kürzer statt seltener; Gewicht halten.`,
				lines: [`Routine: ${routineLabel(r.name)}`, ...since.lines, `${edits.length} Übungen mit mehr als ${MIN_SETS} Sätzen, je −1 (mindestens ${MIN_SETS})`], note, sources: [6, 35, 1, 86, 'G'], edits, rest: true }));
		}
	}
	// Halteplan nur auf ausdrücklichen Wunsch, nie ab 65 [35]; unter der Leitlinie [6][3]
	if (c.hold && holdAllowed(c)) {
		const edits = kraftDays.slice(1).map((e) => ({ type: 'dayOptional', day: e.day, routine: routineFor(e, c.own).id, from: false, to: true }));
		const after = goalFromPlan(applyPlanChanges(c.plan, [{ edits }], c.own).plan, c.own, { phaseKey: c.phaseKey, exercises: c.exercises });
		out.push(row('S4', { id: 'halten', cat: 'plan', label: 'Bonus', title: 'Halteplan: 1× Kraft', reason: 'Unter der Leitlinie von mindestens 2× Kraft – nur zum Halten.',
			lines: [...lines, `Soll Kraft ${before.kraft} → ${after.kraft}`, `Soll Ausdauer ${before.zone2} → ${after.zone2}\u00a0min`],
			note: 'Halten reicht Jüngeren laut Übersichtsarbeit mit 1 Einheit pro Woche, solange die Last bleibt; Ältere brauchen dafür womöglich 2.', sources: [35, 6, 3, 'G'], edits, goal: { before, after }, hold: true }));
	}
	return out;
}

// ---------- S5: an anderen Tagen trainiert ----------

function s5(c) {
	const out = [];
	for (const r of c.own) {
		const entriesOfR = c.planned.get(r.id) || [];
		if (entriesOfR.length !== 1) continue;
		const day = entriesOfR[0].day;
		if (dayEntries(c.plan, day).length !== 1) continue;
		// pro Woche die erste Einheit mit Spur (nachgetragene haben eine geschätzte Startzeit)
		const perWeek = c.weeks.map((w) => w.entries.find((e) => e.template === r.id && e.planTrace)).filter(Boolean).slice(0, WINDOW);
		if (perWeek.length < WINDOW) continue;
		const days = perWeek.map((e) => serverDate(e.started).getDay());
		const counts = {};
		for (const d of days) if (d !== day) counts[d] = (counts[d] || 0) + 1;
		const [to, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [];
		if (!(n >= HITS) || dayEntries(c.plan, Number(to)).length) continue;
		const mins = perWeek.filter((e) => serverDate(e.started).getDay() === Number(to)).map((e) => { const d = serverDate(e.started); return d.getHours() * 60 + d.getMinutes(); });
		const m = Math.round(median(mins) / 15) * 15 % 1440;
		const time = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
		const edit = { type: 'dayMove', routine: r.id, fromDay: day, toDay: Number(to), time, fromTime: entriesOfR[0].time };
		out.push(row('S5', { id: `tag:${r.id}`, cat: 'plan', label: 'Verschieben', title: `${routineLabel(r.name)}: ${dayShort(day)} → ${dayShort(Number(to))} ${time}`,
			reason: `In ${n} von ${perWeek.length} Wochen am ${DAY_NAMES[to]} trainiert.`, lines: perWeek.map((e) => `${dm(serverDate(e.started))} ${DAY_NAMES[serverDate(e.started).getDay()]}`),
			note: 'Uhrzeit = Median der Startzeiten, auf 15\u00a0min gerundet (von der App festgelegt).', sources: [55, 'G'], edits: [edit] }));
	}
	return out;
}

// ---------- S6: Zone 2 wiederholt unter Soll ----------

function s6(c) {
	if (c.pause.resting) return [];
	// Wie S4 nur Wochen nach der letzten Planänderung: Kürzen ändert das Zone-2-Soll (neuer goal_log-Eintrag), sonst
	// käme auf denselben Wochen gleich die nächste Stufe
	const change = lastPlanChange(c);
	const weeks = dataWeeks(c.weeks).filter((w) => (!change || w.start > change) && c.goalOfWeek(w.start).zone2 > 0);
	if (weeks.length < HITS) return [];
	// Ist gegen Soll und WHO mit gezählten Minuten (zügig doppelt, brisk.js); sonstige Aktivitäten bewusst nicht
	// (sie ändern „Plan aktualisieren“ nie, fachliches.md)
	const z2 = (w) => w.entries.reduce((a, e) => a + (e.cardio || []).reduce((b, x) => b + (Number(x.minutes) || 0) + briskExtra(x), 0), 0);
	const stats = weeks.map((w) => ({ w, soll: c.goalOfWeek(w.start).zone2, ist: z2(w), total: z2(w) }));
	const low = stats.filter((x) => x.ist < ZONE2_RATIO * x.soll);
	if (low.length < HITS) return [];
	c.fired.add('S6');
	const ratio = stats.reduce((a, x) => a + Math.min(1, x.ist / x.soll), 0) / stats.length;
	const avgTotal = stats.reduce((a, x) => a + x.total, 0) / stats.length;
	const out = [];
	const counted = c.own.filter((r) => (c.planned.get(r.id) || []).some((e) => !isOptional(e)));
	for (const r of counted) {
		for (const b of r.blocks.filter(isZone2)) {
			const from = minutesOf(b);
			if (from <= ZONE2_FLOOR) continue;
			const to = Math.max(ZONE2_FLOOR, Math.min(from - ZONE2_STEP, Math.floor((from * ratio) / ZONE2_STEP) * ZONE2_STEP));
			const edit = { type: 'minutes', blockId: b.id, from, to };
			c.s6Blocks.add(`${r.id}:${b.id}`);
			const changed = applyChanges(r, [{ routineId: r.id, key: 'x', edits: [edit] }], c.exercises).routine;
			const after = goalFromPlan(c.plan, c.own.map((x) => (x.id === r.id ? changed : x)), { phaseKey: c.phaseKey, exercises: c.exercises });
			out.push(row('S6', { routine: r, id: b.id, cat: 'plan', label: 'Kürzen', title: `${b.name}: ${from} → ${to}\u00a0min`,
				reason: `Ausdauer in ${low.length} von ${stats.length} Wochen unter 70\u00a0% des Solls – kürzer statt streichen.`,
				lines: [...stats.map((x) => `Woche ab ${dm(x.w.start)}: Ausdauer ${x.ist} von ${x.soll}\u00a0min`), `Soll Ausdauer ${c.goalNow.zone2} → ${after.zone2}\u00a0min (das Soll folgt dem Plan)`, `Ausdauer Ø ${Math.round(avgTotal)}\u00a0min pro Woche (WHO: 150–300\u00a0min)`, ...(c.gw.endurance ? [`Ausdauer-Ziel aus deinen Zielen: ${c.gw.endurance}\u00a0min pro Woche`] : [])],
				note: 'Abschnitte jeder Länge zählen; 70\u00a0% und 15\u00a0min sind von der App festgelegt.', sources: [6, 35, 'G'], edits: [edit], goal: { before: c.goalNow, after } }));
		}
	}
	return out;
}

// ---------- S7, S8, S9: Dauer und Zeitbudget ----------

function durationData(c, r) {
	const est = planSeconds(r.blocks, {}, c.mctx.est) / 60;
	// dieselbe Stichprobe wie die angezeigte Dauer (duration.js, 23. 12. 2026)
	return { est, ...sampleDurations(c.data[r.id].traced, est) };
}

/** Einzelübungen nebeneinander, verschiedener Hauptmuskel, keine schweren Grundübungen (Knie/Hüfte, G). */
function linkable(c, a, b, single) {
	if (!single.has(a.id) || !single.has(b.id)) return false;
	const ea = c.byKey[a.exercise];
	const eb = c.byKey[b.exercise];
	if (!ea || !eb) return false;
	if (['knie', 'huefte'].includes(patternOf(ea)) || ['knie', 'huefte'].includes(patternOf(eb))) return false;
	const pa = primaryOf(ea);
	return !!pa && pa !== primaryOf(eb);
}

function s7(c, r) {
	const { est, list, med } = durationData(c, r);
	if (med == null) return [];
	const target = [30, 45, 60, 75, 90].includes(c.coach.minutes) ? c.coach.minutes : est;
	if (!(med > target + LONG_MIN)) return [];
	c.long.add(r.id);
	const excess = (med - target) * 60;
	// Schätzung der Routine in 5er-Schritten wie überall (Lukas 20. 12. 2026), Trainingsprofil-Minuten genau
	const shownTarget = target === est ? approxMin(est) : Math.round(target);
	const lines = [`Letzte Einheiten: ${list.map((e) => `${e.duration}\u00a0min`).join(', ')} (Median ${Math.round(med)}\u00a0min)`, `Ziel: ${shownTarget}\u00a0min (${[30, 45, 60, 75, 90].includes(c.coach.minutes) ? 'Trainingsprofil' : 'Schätzung der Routine'})`,
		...(c.gw.zone2First ? ['Kraft bzw. Muskelaufbau ist dir laut deinen Zielen wichtiger als Ausdauer: Ausdauer (bis 15\u00a0min) kommt vor den Sätzen dran.'] : [])];
	const reason = `In ${list.filter((e) => e.duration > target + LONG_MIN).length} von ${list.length} Einheiten über ${shownTarget + LONG_MIN}\u00a0min.`;
	const note = 'Über „Kürzer“ gekürzte Einheiten und solche über der doppelten Schätzung („vergessen zu beenden“) zählen nicht. „Ziel + 10\u00a0min“ und die Reihenfolge sind von der App festgelegt; Pausen und die Vorbereitung bleiben.';
	const out = [];
	let saved = 0;
	const add = (id, label, title, edits, save, sources) => {
		if (saved >= excess) return;
		saved += save;
		out.push(row('S7', { routine: r, id, cat: 'plan', label, title, reason, lines, note, sources, edits }));
	};
	for (const b of r.blocks.filter((x) => roleOf(x) === 'warm')) {
		const from = minutesOf(b);
		if (from > WARM_FLOOR) add(b.id, 'Kürzen', `${b.name}: ${from} → ${WARM_FLOOR}\u00a0min`, [{ type: 'minutes', blockId: b.id, from, to: WARM_FLOOR }], (from - WARM_FLOOR) * 60, [11, 'G']);
	}
	for (const b of r.blocks.filter((x) => x.type === 'stretch')) {
		const many = b.items.filter((it) => Number(it.sets) > 1);
		if (many.length) {
			const after = { ...b, items: b.items.map((it) => ({ ...it, sets: 1 })) };
			add(b.id, 'Kürzen', `${b.name}: je 1 Satz`, many.map((it) => ({ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: 1 })), blockSeconds(b, c.mctx.est) - blockSeconds(after, c.mctx.est), [11, 'G']);
		} else if (!b.optional) add(b.id, 'Weglassbar', `${b.name}: weglassbar`, [{ type: 'optional', blockId: b.id, from: false, to: true }], blockSeconds(b, c.mctx.est), [11, 'G']);
	}
	for (const b of setsBlocks(r)) {
		const single = new Set(runs(b.items).filter((x) => x.length === 1).map(([i]) => b.items[i].id));
		for (let i = 0; i < b.items.length - 1; i++) {
			const [a, n] = [b.items[i], b.items[i + 1]];
			if (!linkable(c, a, n, single)) continue;
			const after = { ...b, items: b.items.map((it) => (it.id === a.id || it.id === n.id ? { ...it, group: '#' } : it)) };
			const save = blockSeconds(b, c.mctx.est) - blockSeconds({ ...after, items: normalizeGroups(after.items) }, c.mctx.est);
			add(a.id, 'Supersatz', `${exName(c, a.exercise)} + ${exName(c, n.exercise)} als Supersatz`, [{ type: 'link', blockId: b.id, itemId: a.id, next: n.id, from: false, to: true }], save, [11, 27, 'G']);
			i++;
		}
	}
	// Ziele mit Kraft vor Ausdauer (K > A, Z3): Zone 2 bis 15 min vor dem Sätze-Kürzen (G); nicht, wenn S6 denselben
	// Block schon kürzt (sonst zwei Zeilen zur selben Änderung)
	if (c.gw.zone2First) {
		for (const b of r.blocks.filter((x) => isZone2(x) && !c.s6Blocks.has(`${r.id}:${x.id}`))) {
			const from = minutesOf(b);
			if (from > ZONE2_FLOOR) add(b.id, 'Kürzen', `${b.name}: ${from} → ${ZONE2_FLOOR}\u00a0min`, [{ type: 'minutes', blockId: b.id, from, to: ZONE2_FLOOR }], (from - ZONE2_FLOOR) * 60, ['G']);
		}
	}
	for (const b of [...setsBlocks(r)].reverse()) {
		for (const run of runs(b.items).reverse()) {
			const group = run.map((i) => b.items[i]).filter((it) => Number(it.sets) > MIN_SETS);
			if (!group.length) continue;
			const edits = group.map((it) => ({ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: Number(it.sets) - 1 }));
			const after = { ...b, items: b.items.map((it) => (group.includes(it) ? { ...it, sets: Number(it.sets) - 1 } : it)) };
			add(group[0].id, 'Kürzen', `${group.map((it) => exName(c, it.exercise)).join(' + ')}: 1 Satz weniger`, edits, blockSeconds(b, c.mctx.est) - blockSeconds(after, c.mctx.est), [1, 'G']);
		}
	}
	return out;
}

function s8(c, r) {
	if (!c.planned.has(r.id) || c.fired.has('S6')) return [];
	const { est, list, med } = durationData(c, r);
	// Mit Zielen ersetzt das Ausdauer-Wochenziel (Z1/Z3) die 150 min im Auslöser
	const need = c.gw.endurance || WHO_MIN;
	if (med == null || !(med < est - SHORT_MIN) || !(c.goalNow.zone2 < need)) return [];
	const b = r.blocks.find(isZone2);
	if (!b) return [];
	const from = minutesOf(b);
	if (from + ZONE2_STEP > ZONE2_MAX) return [];
	const to = from + ZONE2_STEP;
	const afterWeek = c.goalNow.zone2 + ZONE2_STEP * countedDays(c, r);
	const lose = c.gw.direction === 'lose';
	const lines = [`Letzte Einheiten: ${list.map((e) => `${e.duration}\u00a0min`).join(', ')} (Median ${Math.round(med)}\u00a0min)`, `Schätzung der Routine: ${approxMin(est)}\u00a0min`];
	if (c.gw.endurance) lines.push(`Ausdauer-Ziel aus deinen Zielen: ${c.gw.endurance}\u00a0min pro Woche`);
	if (lose) lines.push('Mehr Ausdauer, Kraft bleibt, um Muskelmasse zu halten.');
	if (c.gw.endurance && afterWeek < need) {
		// „Ein weiterer Ausdauertag“ = die Zone 2 der eigenen Ausdauer-Routine, sonst die übliche Länge (G)
		const aus = c.own.find((x) => x.kind === 'ausdauer' && c.planned.has(x.id)) || c.own.find((x) => x.kind === 'ausdauer');
		const freeDay = new Set(c.plan.map((e) => e.day)).size < 7;
		lines.push(enduranceGapText(afterWeek, need, { dayMin: aus ? zone2Minutes(aus) : DAY_MIN, freeDay, existing: !!aus }));
	}
	return [row('S8', { routine: r, id: b.id, cat: 'plan', label: 'Mehr', title: `${b.name}: ${from} → ${to}\u00a0min`,
		reason: `Einheiten meist ${approxMin(est) - Math.round(med)}\u00a0min kürzer als geplant; Ausdauer im Plan ${c.goalNow.zone2} von ${need}\u00a0min pro Woche.`,
		lines,
		note: `Obergrenze ${ZONE2_MAX}\u00a0min je Kraft-Einheit; mehr Ausdauer über eigene Ausdauer-Einheiten (von der App festgelegt).`, sources: lose ? [6, 71, 61, 'G'] : [6, 'G'], edits: [{ type: 'minutes', blockId: b.id, from, to }] })];
}

function s9(c, r) {
	const recent = c.data[r.id].recent;
	if (recent.length < MIN_SESSIONS) return [];
	// nur „Kürzer“ vor dem Start: „Rest kürzen“ (budget.rest) sagt nichts über die Länge der Routine
	const with_ = recent.filter((e) => Number(e.planTrace.budget?.minutes) > 0 && !e.planTrace.budget.rest);
	if (with_.length < HITS) return [];
	const counts = {};
	for (const e of with_) counts[e.planTrace.budget.minutes] = (counts[e.planTrace.budget.minutes] || 0) + 1;
	const minutes = Number(Object.entries(counts).sort((a, b) => b[1] - a[1] || Number(b[0]) - Number(a[0]))[0][0]);
	const cut = cutPlan(r.blocks.map((b) => ({ ...b, items: (b.items || []).map((it) => ({ ...it, name: exName(c, it.exercise) })) })), minutes, { minSets: MIN_SETS, tracking: c.mctx.est.tracking, zone2First: c.gw.zone2First });
	const reason = `„Kürzer“ in ${with_.length} von ${recent.length} Einheiten genutzt, meist ${minutes}\u00a0min.`;
	const lines = [`Routine dauerhaft auf etwa ${minutes}\u00a0min (Schätzung jetzt ${approxMin(Math.round(cut.before / 60))}\u00a0min)`];
	const note = `Gekürzt in derselben Reihenfolge wie „Kürzer“, aber nie unter ${MIN_SETS} Sätze je Übung; die Schulter-Vorbereitung bleibt.`;
	const out = [];
	for (const ch of cut.changes) {
		const b = r.blocks.find((x) => x.id === ch.blockId);
		if (!b || ch.kind === 'prep' || b.type === 'check') continue;
		let edits = [];
		let label = 'Kürzen';
		let title = `${ch.label}: ${ch.from} → ${ch.to}\u00a0min`;
		if (ch.kind === 'skip') {
			if (!removableBlock(r.blocks, b)) continue;
			edits = [{ type: 'removeBlock', blockId: b.id, blockType: b.type }];
			label = 'Weg';
			title = `${b.name} weglassen`;
		} else if (['warm', 'cool', 'zone2'].includes(ch.kind)) {
			edits = [{ type: 'minutes', blockId: b.id, from: ch.from, to: ch.to }];
		} else if (ch.kind === 'stretch') {
			edits = b.items.filter((it) => ch.itemIds.includes(it.id)).map((it) => ({ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: 1 }));
			title = `${b.name}: je 1 Satz`;
		} else if (ch.kind === 'sets') {
			edits = b.items.filter((it) => ch.itemIds.includes(it.id)).map((it) => ({ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: Number(it.sets) - 1 }));
			title = `${ch.label}: 1 Satz weniger`;
		}
		if (!edits.length) continue;
		// [11] zum Zeitaufwand ist nicht am Original geprüft (Konzept, Korrekturen): bis dahin (G)
		out.push(row('S9', { routine: r, id: edits[0].itemId || b.id, cat: 'plan', label, title, reason, lines, note, sources: ['G'], edits }));
	}
	return out;
}

/** Block entfernen nur, wenn dadurch keine Alt-ID (warm, cardio, prep, kraft) auf einen anderen Block wandert (G). */
function removableBlock(blocks, b) {
	const id = legacyId(b);
	return !id || blocks.filter((x) => x !== b && legacyId(x) === id).length === 0;
}

// ---------- S10, S11: Tausch ----------

function s10s11(c, r) {
	const recent = c.data[r.id].recent;
	if (recent.length < MIN_SESSIONS) return [];
	const out = [];
	for (const b of setsBlocks(r)) {
		for (const it of b.items) {
			const swaps = recent.map((e) => swapOf(e, it.id)).filter(Boolean);
			if (swaps.length < HITS) continue;
			const counts = {};
			for (const s of swaps) counts[s.to] = (counts[s.to] || 0) + 1;
			const [to, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
			const lines = swaps.map((s) => `${exName(c, s.from)} → ${exName(c, s.to)}`);
			const target = c.byKey[to];
			const excluded = !target || target.archived || c.mctx.missing.has(to) || c.mctx.dislikes.has(to) || stressOf(target).some((t) => c.mctx.avoid.has(t));
			if (n >= HITS && !excluded) {
				out.push(row('S10', { routine: r, id: it.id, cat: 'leistung', label: 'Tauschen', title: `${exName(c, it.exercise)} → ${target.name}`,
					reason: `In ${n} von ${recent.length} Einheiten gegen ${target.name} getauscht.`, lines,
					note: 'Platz in der Routine und Verlauf je Übung bleiben. Fehlt das Gerät dauerhaft, lässt es sich im Trainingsprofil als fehlend markieren.', sources: ['G'], // [11] ungeprüft
					edits: [swapEdit(c, b, it, to)], missing: it.exercise }));
			} else if (n < HITS) {
				out.push(row('S11', { routine: r, id: it.id, cat: 'komfort', label: 'Hinweis', title: `${exName(c, it.exercise)}: Gerät oft besetzt?`,
					reason: `In ${swaps.length} von ${recent.length} Einheiten getauscht, jedes Mal anders. Ausweichübung festlegen?`, lines, sources: ['G'], picker: { blockId: b.id, itemId: it.id } }));
			}
		}
	}
	return out;
}

// ---------- S12: Block oft weggelassen ----------

function s12(c, r) {
	const recent = c.data[r.id].recent.filter((e) => !skipUnknown(e));
	if (recent.length < MIN_SESSIONS) return [];
	const out = [];
	for (const b of r.blocks) {
		// [11] ist nur für Aufwärmen und Dehnen am Original geprüft (Zitate bei S7), sonst (G)
		const srcOf = roleOf(b) === 'warm' || b.type === 'stretch' ? [11, 'G'] : ['G'];
		const skipped = recent.filter((e) => {
			if (budgetSkip(e).has(b.id)) return false;
			if (traceSkip(e).has(b.id)) return true;
			return b.type === 'check' && b.items.length > 0 && !b.items.some((it) => (e.prepDone || []).includes(it.exercise));
		});
		if (skipped.length < HITS) continue;
		const reason = `In ${skipped.length} von ${recent.length} Einheiten weggelassen.`;
		const lines = [routineLine(r, b), 'Was „Kürzer“ weggelassen hat, zählt hier nicht.'];
		const base = { routine: r, id: b.id, cat: 'plan', reason, lines };
		if (b.type === 'check') {
			out.push(row('S12', { ...base, label: 'Hinweis', title: `${b.name} oft ausgelassen`, reason: `${reason} Die Vorbereitung bleibt im Plan.`, sources: ['regel'] }));
		} else if (isZone2(b)) {
			const from = minutesOf(b);
			if (from > ZONE2_FLOOR) out.push(row('S12', { ...base, label: 'Kürzen', title: `${b.name}: ${from} → ${ZONE2_FLOOR}\u00a0min`, sources: [6, 35, 'G'], edits: [{ type: 'minutes', blockId: b.id, from, to: ZONE2_FLOOR }] }));
			else if (!b.optional) out.push(row('S12', { ...base, label: 'Weglassbar', title: `${b.name}: weglassbar`, sources: ['G'], edits: [{ type: 'optional', blockId: b.id, from: false, to: true }] }));
		} else if (!b.optional) {
			out.push(row('S12', { ...base, label: 'Weglassbar', title: `${b.name}: weglassbar`, sources: srcOf, edits: [{ type: 'optional', blockId: b.id, from: false, to: true }] }));
		} else if (roleOf(b) === 'warm' && minutesOf(b) > WARM_FLOOR) {
			const from = minutesOf(b);
			out.push(row('S12', { ...base, label: 'Kürzen', title: `${b.name}: ${from} → ${WARM_FLOOR}\u00a0min`, sources: [11, 'G'], edits: [{ type: 'minutes', blockId: b.id, from, to: WARM_FLOOR }] }));
		} else if (b.type === 'stretch' && b.items.some((it) => Number(it.sets) > 1)) {
			out.push(row('S12', { ...base, label: 'Kürzen', title: `${b.name}: je 1 Satz`, sources: [11, 'G'], edits: b.items.filter((it) => Number(it.sets) > 1).map((it) => ({ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: 1 })) }));
		} else if (removableBlock(r.blocks, b)) {
			out.push(row('S12', { ...base, label: 'Weg', title: `${b.name} entfernen`, sources: srcOf, edits: [{ type: 'removeBlock', blockId: b.id, blockType: b.type }] }));
		} else {
			out.push(row('S12', { ...base, label: 'Hinweis', title: `${b.name} oft ausgelassen`, reason: `${reason} Er ist schon weglassbar.`, sources: ['G'] }));
		}
	}
	return out;
}

// ---------- S13: Plan-Übung ohne Arbeitssatz ----------

function s13(c, r) {
	const recent = c.data[r.id].recent.filter((e) => !skipUnknown(e));
	if (recent.length < MIN_SESSIONS) return [];
	const out = [];
	for (const b of setsBlocks(r)) {
		for (const it of b.items) {
			const missed = recent.filter((e) => {
				if (traceSkip(e).has(b.id) || budgetSkip(e).has(b.id)) return false;
				if (swapOf(e, it.id)) return false; // getauscht: Sätze gehören zur neuen Übung
				return !(e.sets || []).some((s) => s.key === it.exercise && isWork(s));
			});
			if (missed.length < HITS) continue;
			const name = exName(c, it.exercise);
			const base = { routine: r, id: it.id, cat: 'plan', reason: `In ${missed.length} von ${recent.length} Einheiten ohne Arbeitssatz (weder getauscht noch weggelassen).`, lines: missed.map((e) => `${dm(serverDate(e.started))}: kein Arbeitssatz`), sources: ['G'] };
			out.push(b.items.length > 1
				? row('S13', { ...base, label: 'Weg', title: `${name} entfernen`, note: 'Der Plan-Check vorher/nachher zeigt, ob dadurch eine große Muskelgruppe an weniger als 2 Tagen trainiert wird.', edits: [{ type: 'remove', blockId: b.id, itemId: it.id, from: it.exercise }], picker: { blockId: b.id, itemId: it.id } })
				: row('S13', { ...base, label: 'Hinweis', title: `${name}: entfernen oder tauschen`, picker: { blockId: b.id, itemId: it.id } }));
		}
	}
	return out;
}

// ---------- S14: Sätze je Gruppe dauerhaft unter Plan ----------

function s14(c) {
	const weeks = dataWeeks(c.weeks);
	if (weeks.length < WINDOW) return [];
	const ist = weeks.map((w) => entriesVolume(w.entries, c.exercises, { from: w.start, to: w.end }));
	const causes = ['S4', 'S9', 'S12'].filter((s) => c.fired.has(s));
	const causeText = causes.length ? ` Ursache eher: ${causes.map((s) => ({ S4: 'Kraft ausgefallen', S9: 'oft „Kürzer“', S12: 'Blöcke weggelassen' })[s]).join(', ')}.` : ' Ursache eher Zeit oder Ausfälle, keine zusätzlichen Sätze.';
	const hits = [];
	const check = (g, plan, value, min) => {
		const vals = ist.map(value);
		const low = vals.filter((v) => v < min).length;
		if (!(plan >= min) || low < HITS) return;
		hits.push({ g, plan, vals, low, min });
	};
	const focus = new Set(c.coach.focus || []);
	for (const g of MAJOR_GROUPS) if (!focus.has(g)) check(g, c.volume.groups[g]?.sets || 0, (v) => v.groups[g]?.sets || 0, GROUP_MIN);
	for (const g of focus) check(g, c.volume.focus[g]?.sets || 0, (v) => v.focus[g]?.sets || 0, FOCUS_SETS);
	// Einzeln abgelehnte Gruppen bleiben auch in der Sammelzeile draußen (Gegenprüfung U5–U7)
	const open = hits.filter((h) => !changeResting(`S14:w:${h.g}`, c.tips, c.now));
	hits.length = 0;
	hits.push(...open);
	if (!hits.length) return [];
	const note = `Gezählt werden Arbeitssätze, Hauptmuskel 1, weitere Muskeln 0,5. Als Mindestmaß gelten ${GROUP_MIN} Sätze je Muskelgruppe und Woche, bei einem Schwerpunkt ${FOCUS_SETS}.`;
	const sources = [11, 1, 9, 'G'];
	if (hits.length === 1) {
		const { g, plan, vals, low, min } = hits[0];
		return [row('S14', { id: g, cat: 'plan', label: 'Hinweis', title: `${groupLabel(g)}: weniger Sätze als geplant`,
			reason: `In ${low} von ${vals.length} Wochen unter ${min} Sätzen (Plan ${fmtSets(plan)}).${causeText}`,
			lines: weeks.map((w, i) => `Woche ab ${dm(w.start)}: ${fmtSets(vals[i])} Sätze`), note, sources })];
	}
	// Mehrere Gruppen mit derselben Ursache: eine Zeile statt einer je Gruppe (S17 der Prüfung 14. 12. 2026, Ebene-1-Regel 9)
	const lows = hits.map((h) => h.low);
	const n = weeks.length;
	const when = Math.min(...lows) === n ? `In allen ${n} Wochen` : `In ${Math.min(...lows) === Math.max(...lows) ? lows[0] : `${Math.min(...lows)}–${Math.max(...lows)}`} von ${n} Wochen`;
	const names = hits.map((h) => groupLabel(h.g));
	const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0];
	// Schlüssel aus den Gruppen: eine abgelehnte Kombination verdeckt keine neue
	const id = `gruppen:${hits.map((h) => h.g).sort().join('+')}`;
	return [row('S14', { id, cat: 'plan', label: 'Hinweis', title: `${list}: weniger Sätze als geplant`,
		reason: `${when} unter dem Mindestmaß.${causeText}`,
		lines: [`Wochen ab ${weeks.map((w) => dm(w.start)).join(' · ')}`, ...hits.map((h) => `${groupLabel(h.g)}: ${h.vals.map(fmtSets).join(' · ')} Sätze (Plan ${fmtSets(h.plan)}, mindestens ${h.min})`)], note, sources })];
}

// ---------- S15, S16, S17: Sätze im Plan ----------

const countedDays = (c, r) => (c.planned.get(r.id) || []).filter((e) => !isOptional(e)).length;

function s15(c) {
	const out = [];
	for (const g of c.coach.focus || []) {
		const f = c.volume.focus[g];
		if (!f || f.sets >= FOCUS_SETS) continue;
		let sets = f.sets;
		for (const r of c.own.filter((x) => countedDays(c, x) > 0 && !c.long.has(x.id) && !c.shortened.has(x.id))) {
			for (const b of setsBlocks(r)) {
				for (const it of b.items) {
					if (sets >= FOCUS_SETS) break;
					if (!f.unit.includes(primaryOf(c.byKey[it.exercise])) || Number(it.sets) >= FOCUS_ITEM_MAX) continue;
					sets += countedDays(c, r);
					out.push(row('S15', { routine: r, id: it.id, cat: 'plan', label: 'Hinzu', title: `${exName(c, it.exercise)}: ${it.sets} → ${Number(it.sets) + 1} Sätze`,
						reason: `Schwerpunkt ${groupLabel(g)}: ${fmtSets(f.sets)} Sätze pro Woche im Plan, Orientierung etwa ${FOCUS_SETS}.`, lines: [`Nach allen Vorschlägen dieser Art: etwa ${fmtSets(sets)} Sätze`],
						note: 'Nur wenn die Einheit nicht ohnehin zu lang ist.', sources: [1, 9, 11, 10], edits: [{ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: Number(it.sets) + 1 }] }));
				}
			}
		}
	}
	return out;
}

function s16(c, taken) {
	const out = [];
	for (const [m, v] of Object.entries(c.volume.muscles)) {
		if (!(v.sets > OVER_SETS)) continue;
		for (const r of c.own.filter((x) => c.long.has(x.id) && countedDays(c, x) > 0)) {
			for (const b of setsBlocks(r)) {
				for (const it of b.items) {
					if (primaryOf(c.byKey[it.exercise]) !== m || Number(it.sets) <= MIN_SETS || taken.has(it.id)) continue;
					out.push(row('S16', { routine: r, id: it.id, cat: 'plan', label: 'Kürzen', title: `${exName(c, it.exercise)}: ${it.sets} → ${Number(it.sets) - 1} Sätze`,
						reason: `Über ${OVER_SETS} Sätze pro Woche für diesen Muskel und die Einheit ist zu lang.`, lines: [`Sätze pro Woche im Plan: ${fmtSets(v.sets)}`],
						note: 'Mehr bringt ab hier wenig zusätzlich, schadet aber nicht.', sources: [1, 'G'], edits: [{ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: Number(it.sets) - 1 }] }));
				}
			}
		}
	}
	return out;
}

function s17(c, r) {
	return setsBlocks(r).flatMap((b) => b.items.filter((it) => Number(it.sets) === 1).map((it) =>
		row('S17', { routine: r, id: it.id, cat: 'plan', label: 'Hinzu', title: `${exName(c, it.exercise)}: 1 → 2 Sätze`, reason: 'Empfohlen sind mindestens 2 Sätze je Übung.', lines: [routineLine(r, b)], sources: [1],
			edits: [{ type: 'sets', blockId: b.id, itemId: it.id, from: 1, to: 2 }] })));
}

// ---------- S25: Lücke im Plan-Check (Bein/Zug/Druck fehlt, große Gruppe an < 2 Tagen) ----------
// Minimaler Diff aus dem Planvorschlag: nur wo der Plan-Check auslöst, je Lücke eine Übung aus suggestPlan, deren Platz
// (buildDay → slots) die Lücke füllt. Hinzugefügt wird an Kraft-Routinen im Wochenplan (Soll-Tage), die nicht ohnehin zu
// lang oder gekürzt sind (wie S15); geprüft wird mit dem Plan-Check danach, ob die Lücke wirklich kleiner wird.

const PATTERN_NEEDS = { Beine: ['knie', 'huefte'], Ziehen: ['zug_h', 'zug_v'], Drücken: ['druck_h', 'druck_v'] };

/** Lücken laut Plan-Check: fehlende Grundmuster und große Gruppen an weniger als 2 Tagen. */
function gapsOf(c, list) {
	const res = planCheck({ plan: c.plan, list, exercises: c.exercises, coach: c.rawCoach, profile: c.profile, phaseKey: c.phaseKey, hidden: new Set(), now: c.now, legacy: c.legacy });
	const fired = new Set(res.items.map((x) => x.id));
	const patterns = new Set(res.volume.days.flatMap((d) => d.volume.items).filter((it) => it.sets > 0).map((it) => it.pattern));
	return {
		miss: fired.has('leg_pull_push') ? Object.keys(PATTERN_NEEDS).filter((l) => !PATTERN_NEEDS[l].some((p) => patterns.has(p))) : [],
		groups: res.items.find((x) => x.id === 'major_twice')?.data.groups || [],
		days: (g) => res.volume.groups[g]?.days || 0,
		title: (g) => groupGapTitle(res.volume, g)
	};
}

/**
 * Übungen eines Vorschlags-Tags mit Platz und Pause (Einzelübung: Pause der Gruppe). `perSide` wie im Planvorschlag
 * (Dead Bug, Bird-Dog, Pallof Press „je Seite“); dort steht es nur im Block-Hinweis, nicht am Item.
 */
function slotItems(day, c) {
	const items = (day.blocks || []).filter((b) => b.type === 'sets').flatMap((b) => b.items);
	const restOfGroup = (it) => (Number(it.rest) > 0 ? Number(it.rest) : Number(items.findLast((x) => x.group && x.group === it.group && Number(x.rest) > 0)?.rest) || 60);
	return items.filter((it) => day.slots?.[it.id]).map((it) => ({
		exercise: it.exercise, sets: Number(it.sets) || 2, reps: it.reps, rest: restOfGroup(it), slot: day.slots[it.id],
		perSide: !!slotTarget(c.byKey[it.exercise], { slot: day.slots[it.id], reps: it.reps }).perSide,
		eased: (day.reasons?.[it.id] || []).find((x) => x.ease) || null
	}));
}

/** Neue Übung vor der ersten Runde ohne Grundübung (mehrgelenkig vor eingelenkig, Plan-Check „Reihenfolge“), sonst ans Ende. */
function insertBefore(block, exercise, c) {
	if (!MULTI_JOINT.includes(patternOf(c.byKey[exercise]))) return '';
	const run = runs(block.items).find((idx) => idx.every((i) => !MULTI_JOINT.includes(patternOf(c.byKey[block.items[i].exercise]))));
	return run ? block.items[run[0]].id : '';
}

function withItem(r, blockId, it, before) {
	return {
		...r,
		blocks: r.blocks.map((b) => {
			if (b.id !== blockId) return b;
			const i = before ? b.items.findIndex((x) => x.id === before) : -1;
			const items = [...b.items];
			items.splice(i < 0 ? items.length : i, 0, it);
			return { ...b, items };
		})
	};
}

/** Dosis ohne Umbruch im Wert („2 × 30–45 s“): geschützte Leerzeichen, Wortverbinder nach dem Gedankenstrich. */
const dose = (sets, reps, time, perSide) => `${sets}\u00a0×\u00a0${String(reps).replace(/–/g, '–\u2060')}${time ? '\u00a0s' : ''}${perSide ? '\u00a0je\u00a0Seite' : ''}`;
const sideNote = (ex, reps) => `${ex.name}: ${reps} je Seite.`;

function s25(c) {
	const start = gapsOf(c, c.list);
	if (!start.miss.length && !start.groups.length) return [];
	const firstDay = (r) => Math.min(...(c.planned.get(r.id) || []).filter((e) => !isOptional(e)).map((e) => WEEK_ORDER.indexOf(e.day)));
	const targets = c.own
		.filter((r) => r.kind === 'kraft' && countedDays(c, r) > 0 && setsBlocks(r).length && !c.long.has(r.id) && !c.shortened.has(r.id))
		.sort((a, b) => firstDay(a) - firstDay(b));
	if (!targets.length) return [];
	// Ohne Ziele: Plan aktualisieren zieht Wdh-Bereich und Pausen der Ziele nicht nach (ziele-steuerung.md Z2, A8)
	const sug = suggestPlan({ coach: isObj(c.rawCoach) ? { ...c.rawCoach, goals: [] } : {}, profile: c.profile, body: c.body, exercises: c.exercises, entries: c.entries, current: { plan: c.plan, list: c.list }, now: c.now, phaseKey: c.phaseKey, legacy: c.legacy });
	const days = sug.routines.filter((r) => r.kind === 'kraft');
	if (!days.length) return [];
	// Vorschlags-Tag i passt zur i-ten Kraft-Routine der Woche (A zu A, B zu B), danach die übrigen
	const pool = (i) => [days[i % days.length], ...days.filter((_, j) => j !== i % days.length)].flatMap((d) => slotItems(d, c));
	// Gewählt wird nacheinander (`list` = Plan mit den bisher gewählten Ergänzungen), damit zwei Zeilen nicht dieselbe
	// Lücke doppelt füllen. Die Zeilen sind aber einzeln wählbar: Begründung und „Danach“ rechnen deshalb gegen den
	// Ausgangsplan mit nur dieser einen Ergänzung; was erst zusammen mit einer anderen Zeile reicht, steht dabei.
	let list = c.list;
	const current = (r) => list.find((x) => x.id === r.id) || r;
	const out = [];
	const raised = []; // je Zeile: Übungsname und welche Gruppen-Tage sie allein erhöht (für „Zusammen mit …“)

	// Wirkung einer einzelnen Ergänzung auf den Ausgangsplan: geschlossene Grundmuster, Gruppen mit mehr Tagen
	const effectsOf = (alone) => ({
		miss: start.miss.filter((l) => !alone.miss.includes(l)),
		groups: start.groups.filter((g) => alone.days(g) > start.days(g))
	});

	// Versucht, an Routine `ti` die erste passende Übung zu ergänzen; ok(gaps) sagt, ob die Lücke danach kleiner ist.
	// Abgelehnte bzw. ruhende Zeilen (`upd:<key>`) überspringt sie und nimmt den nächsten Kandidaten.
	function tryAdd(ti, fits, ok, gap) {
		const orig = targets[ti];
		const r = current(orig);
		const block = setsBlocks(r)[0];
		const origBlock = setsBlocks(orig).find((b) => b.id === block.id);
		const inRoutine = new Set(setsBlocks(r).flatMap((b) => b.items.map((it) => it.exercise)));
		for (const cand of pool(ti).filter((x) => fits(x) && !inRoutine.has(x.exercise))) {
			const ex = c.byKey[cand.exercise];
			if (!ex) continue;
			const id = `${block.id}:${cand.exercise}`;
			if (changeResting(`S25:${r.id}:${id}`, c.tips, c.now)) continue;
			const item = { id: newId('i', 6), exercise: cand.exercise, sets: cand.sets, reps: cand.reps, ...(cand.rest > 0 ? { rest: cand.rest } : {}) };
			// Stelle im Ausgangsblock, damit die Zeile auch allein übernommen an die richtige Stelle kommt
			const before = insertBefore(origBlock, cand.exercise, c);
			const nextList = list.map((x) => (x.id === r.id ? withItem(r, block.id, item, before) : x));
			const after = gapsOf(c, nextList);
			if (!ok(after)) continue;
			list = nextList;
			const alone = gapsOf(c, c.list.map((x) => (x.id === orig.id ? withItem(orig, block.id, item, before) : x)));
			const fx = effectsOf(alone);
			const time = trackingOf(ex) === 'time';
			const lines = [
				...fx.miss.map((l) => `Danach: Übung für ${l} im Plan`),
				...fx.groups.map((g) => `Danach: ${groupLabel(g)} an ${alone.days(g)} von 2 Tagen`)
			];
			if (gap.group && after.days(gap.group) > alone.days(gap.group)) {
				const with_ = raised.filter((x) => x.groups.includes(gap.group)).map((x) => `„${x.name}“`);
				if (with_.length) lines.push(`Zusammen mit ${with_.join(' und ')}: ${groupLabel(gap.group)} an ${after.days(gap.group)} von 2 Tagen`);
			}
			const sources = [...new Set([...(fx.miss.length || gap.miss ? [11] : []), ...(fx.groups.length || gap.group ? [3, 6] : [])])];
			const reason = gap.miss
				? `Plan-Check: Im Wochenplan fehlt eine Übung für ${gap.miss}. Minimum ist je eine Übung für Beine, Ziehen und Drücken.`
				: `Plan-Check: ${start.title(gap.group)}.`;
			// L-T38/L-T39: die Begründung steht nur im Warum-Sheet (erste Zeile dort), die Seite zeigt den Befund
			const why = gap.group ? ['Leitlinien: alle großen Muskelgruppen an mindestens 2 Tagen pro Woche.'] : [];
			const plus = Math.max(1, Math.round(runSeconds([item], { last: false, tracking: c.mctx.est.tracking }) / 60));
			raised.push({ name: ex.name, groups: fx.groups });
			out.push(row('S25', { routine: r, id, cat: 'plan', label: 'Hinzu', title: `${ex.name} ergänzen (${dose(cand.sets, cand.reps, time, cand.perSide)})`, ...withEase(cand, reason, [...sources, 'G']),
				lines: [...why, `Routine: ${orig.name} · ${block.name}`, ...lines, `Wie im Planvorschlag; die Einheit wird etwa ${approxMin(plus)}\u00a0min länger.`],
				note: `Übernommen wird nur diese eine Übung${cand.perSide ? ' (mit „je Seite“ im Hinweis des Blocks)' : ''}; alles andere in der Routine bleibt.`,
				edits: [{ type: 'add', blockId: block.id, item, before, ...(cand.perSide ? { note: sideNote(ex, cand.reps) } : {}) }] }));
			return true;
		}
		return false;
	}

	for (const l of start.miss) {
		if (!gapsOf(c, list).miss.includes(l)) continue; // durch eine Ergänzung oben schon erledigt
		const needs = PATTERN_NEEDS[l];
		for (let i = 0; i < targets.length; i++) {
			if (tryAdd(i, (x) => needs.includes(x.slot.split(':')[0]), (g) => !g.miss.includes(l), { miss: l })) break;
		}
	}
	for (const g of start.groups) {
		const inGroup = (x) => (g === 'rumpf' ? x.slot === 'rumpf' : groupOfMuscle(primaryOf(c.byKey[x.exercise])) === g);
		for (let i = 0; i < targets.length && gapsOf(c, list).days(g) < 2; i++) {
			const had = gapsOf(c, list).days(g);
			tryAdd(i, inGroup, (a) => a.days(g) > had, { group: g });
		}
	}
	return out;
}

// ---------- S18: Stagnation ----------

function s18(c) {
	if (c.pause.resting) return [];
	const out = [];
	const seenKeys = new Set();
	const focusMuscles = new Set((c.coach.focus || []).flatMap((g) => MUSCLE_GROUPS.find((x) => x.key === g)?.muscles || []));
	const variantRests = (r) => changeResting(`S18v:${r.id}`, c.tips, c.now);
	for (const r of c.own.filter((x) => c.planned.has(x.id))) {
		let variant = variantRests(r);
		for (const b of setsBlocks(r)) {
			for (const it of b.items) {
				const key = it.exercise;
				const ex = c.byKey[key];
				if (seenKeys.has(key) || trackingOf(ex) !== 'weight_reps') continue;
				seenKeys.add(key);
				const best = sinceBest(c.entries, key, 'weight_reps', c.now);
				if (!best.since || best.n < STAG_SESSIONS) continue;
				// Nur Einheiten seit der letzten inhaltlichen Änderung der Routine (z. B. +1 Satz übernommen), sonst
				// schlägt derselbe Stillstand gleich die nächste Stufe vor
				const changed = c.data[r.id].changed;
				const from = later(best.since, changed);
				const sessions = exerciseSessions(c.entries, key, c.now).filter((x) => x.started >= best.since && (!changed || x.started > changed));
				const n = sessions.filter((x) => x.started > best.since).length;
				if (n < STAG_SESSIONS) continue;
				const pauseDays = 7 * c.pause.emptyStarts.filter((w) => w >= weekStart(from)).length;
				if (daysBetween(from, c.now) - pauseDays < STAG_DAYS) continue;
				const top = upper(it.reps);
				const triggered = top > 0 && sessions.some((x) => x.sets.every((s) => Number(s.reps) >= top + 1));
				const lines = [`${ex.name}: letzter Bestwert am ${dm(best.since)}`, `Einheiten ohne neuen Bestwert${from > best.since ? ' seit der letzten Änderung der Routine' : ' seitdem'}: ${n}`];
				const base = { routine: r, id: it.id, cat: 'leistung', lines };
				if (!triggered) {
					out.push(row('S18', { ...base, label: 'Hinweis', title: `${ex.name}: erst Wdh ausreizen`, reason: `Seit ${n} Einheiten gleich; die Wdh lagen nie über ${top}. Die Karte in der Einheit schlägt mehr Gewicht vor, sobald alle Sätze darüber liegen.`, sources: [2] }));
					continue;
				}
				const g = groupOfMuscle(primaryOf(ex));
				if ((c.volume.groups[g]?.sets || 0) < FOCUS_SETS && !c.long.has(r.id) && !c.shortened.has(r.id) && Number(it.sets) < STAG_ITEM_MAX) {
					out.push(row('S18', { ...base, label: 'Hinzu', title: `${ex.name}: ${it.sets} → ${Number(it.sets) + 1} Sätze`, reason: `Seit ${n} Einheiten gleich, obwohl die Steigerung schon angeboten war.`,
						lines: [...lines, `${groupLabel(g)}: ${fmtSets(c.volume.groups[g]?.sets || 0)} Sätze pro Woche im Plan`], sources: [1, 'G'], edits: [{ type: 'sets', blockId: b.id, itemId: it.id, from: Number(it.sets), to: Number(it.sets) + 1 }], rest: true }));
					continue;
				}
				if (variant || focusMuscles.has(primaryOf(ex))) continue; // Hauptübung des Schwerpunkts bleibt
				const cand = candidateFor(c, ex, r, { same: (x) => primaryOf(x) === primaryOf(ex) && patternOf(x) === patternOf(ex) });
				if (!cand) continue;
				variant = true;
				out.push(row('S18', { ...base, label: 'Tauschen', title: `${ex.name} → ${cand.name}`, ...withEase(cand, `Seit ${n} Einheiten gleich. Variante für denselben Muskel – Wirkung unklar.`, [1, 12, 'G']),
					note: 'Höchstens eine Variante je Routine in 8 Wochen; zu häufiger Wechsel kann ungünstig sein.', edits: [swapEdit(c, b, it, cand.key)], variant: true }));
			}
		}
	}
	return out;
}

// ---------- S21: Anstrengung nach Supersätzen ----------

function s21(c, r) {
	if (!setsBlocks(r).some((b) => b.items.some((it) => it.group))) return [];
	const cur = c.data[r.id].traced.filter((e) => e.rpe > 0).slice(-WINDOW);
	if (cur.length < MIN_SESSIONS) return [];
	const first = serverDate(c.data[r.id].traced[0].started);
	const prev = c.data[r.id].all.filter((e) => e.rpe > 0 && serverDate(e.started) < first).slice(-WINDOW);
	if (prev.length < MIN_SESSIONS) return [];
	const [ra, rb] = [median(cur.map((e) => e.rpe)), median(prev.map((e) => e.rpe))];
	const [da, db] = [median(cur.map((e) => e.duration)), median(prev.map((e) => e.duration))];
	if (!(ra >= rb + RPE_RISE) || !(da < db)) return [];
	return [row('S21', { routine: r, cat: 'leistung', label: 'Hinweis', title: 'Anstrengung höher, Einheit kürzer', reason: 'Mit Supersätzen fühlt sich eine Einheit oft anstrengender an, dauert aber kürzer. Keine Änderung nötig.',
		lines: [`Anstrengung (Median): ${fmt1(rb)} → ${fmt1(ra)}`, `Dauer (Median): ${Math.round(db)} → ${Math.round(da)}\u00a0min`], note: 'Die Übertragung auf die Anstrengung je Einheit ist eine Annahme.', sources: [27, 80] })];
}

// ---------- S22: Erfolge ----------

function s22(c) {
	if (!c.entries.length) return null;
	const since = dateOnly(addDays(c.now, -HEAD_DAYS));
	const tracking = (key) => trackingOf(c.byKey[key]);
	// dieselbe Zählung wie die Meilensteine „Bestwerte“ (P3 B12)
	const records = countRecords(c.entries, tracking, { from: since });
	const cur = weekStart(c.now);
	const first = weekStart(serverDate(c.entries[0].started));
	const weeks = [];
	for (let w = weekStart(since); w < cur; w = addDays(w, 7)) if (w >= since && w >= first) weeks.push(w);
	const counted = weeks.map((w) => ({ soll: c.goalOfWeek(w).kraft, ist: c.entries.filter((e) => { const d = serverDate(e.started); return e.kind === 'kraft' && d >= w && d < addDays(w, 7); }).length })).filter((x) => x.soll > 0);
	const met = counted.filter((x) => x.ist >= x.soll).length;
	// Nur Erreichtes nennen (Leitlinie 7: keine 0 anzeigen); bleibt nichts, keine Kopfzeile
	const parts = [];
	if (records) parts.push(`${records} ${records === 1 ? 'Bestwert' : 'Bestwerte'}`);
	if (met) parts.push(`Soll in ${met} von ${counted.length} Wochen`);
	if (!parts.length) return null;
	return { since, records, met, weeks: counted.length, text: `Seit ${dm(since)}: ${parts.join(' · ')}`, sources: [84] };
}

// ---------- S23, S24: Woche ----------

function s23(c) {
	if (Number.isInteger(c.coach.days?.kraft) || c.goalNow.kraft >= 3) return [];
	const kraft = c.entries.filter((e) => e.kind === 'kraft');
	if (!kraft.length || daysBetween(serverDate(kraft[0].started), c.now) < EXPERIENCE_DAYS) return [];
	const cur = weekStart(c.now);
	const weeks = [];
	for (let w = weekStart(serverDate(kraft[0].started)); w < cur; w = addDays(w, 7)) {
		const soll = c.goalOfWeek(w).kraft;
		if (soll > 0) weeks.push(kraft.filter((e) => { const d = serverDate(e.started); return d >= w && d < addDays(w, 7); }).length >= soll);
	}
	if (!weeks.length || weeks.filter(Boolean).length / weeks.length < EXPERIENCE_RATE) return [];
	return [row('S23', { id: 'tage', cat: 'plan', label: 'Hinweis', title: 'Dritte Kraft-Einheit möglich', reason: `Seit über einem halben Jahr dabei, Soll in ${weeks.filter(Boolean).length} von ${weeks.length} Wochen erfüllt. Eine dritte Kraft-Einheit pro Woche ist eine Option, kein Muss.`,
		lines: [`Erste Kraft-Einheit am ${dm(serverDate(kraft[0].started))}`], note: 'Für Muskelaufbau zählt bei gleichem Volumen die Häufigkeit kaum, für Kraft etwas. 80\u00a0% und 26 Wochen sind von der App festgelegt.', sources: [2, 1, 10, 'G'] })];
}

function s24(c) {
	const weeks = dataWeeks(c.weeks);
	if (weeks.length < WINDOW) return [];
	const out = [];
	for (const e of c.plan) {
		const r = routineFor(e, c.own);
		if (!r || r.kind !== 'ausdauer' || !isOptional(e)) continue;
		const done = weeks.filter((w) => w.entries.some((x) => x.kind === 'ausdauer' && serverDate(x.started).getDay() === e.day)).length;
		if (done < HITS) continue;
		const edit = { type: 'dayOptional', day: e.day, routine: r.id, from: true, to: false };
		const after = goalFromPlan(applyPlanChanges(c.plan, [{ edits: [edit] }], c.own).plan, c.own, { phaseKey: c.phaseKey, exercises: c.exercises });
		out.push(row('S24', { id: `soll:${e.day}`, cat: 'plan', label: 'Zum Soll', title: `${onDay(routineLabel(r.name), e.day)} zählt zum Soll`, reason: `In ${done} von ${weeks.length} Wochen gemacht.`,
			lines: [`Soll Kraft ${c.goalNow.kraft} → ${after.kraft}`, `Soll Ausdauer ${c.goalNow.zone2} → ${after.zone2}\u00a0min`, 'Empfohlen sind 150–300\u00a0min Ausdauer pro Woche.'], sources: [6, 'G'], edits: [edit], goal: { before: c.goalNow, after } }));
	}
	return out;
}

// ---------- Gesamt ----------

const sortRows = (rows) => rows.map((r, i) => [r, i]).sort((a, b) => CATS.indexOf(a[0].cat) - CATS.indexOf(b[0].cat) || a[1] - b[1]).map(([r]) => r);

/**
 * Abgleich. ctx: { list (Routinen bzw. Vorlagen), exercises, coach, goalLog, plan (notify.plan), entries (buildEntries inkl.
 * Outbox), tips (users.tips), now, legacy, profile, body (users.body_log, aktuelles Gewicht für Ziele), phaseKey, hold (Halteplan ausdrücklich gewünscht) }.
 * → { head (S22 oder null), routines: [{ id, name, planned, changes, data: { entries, traced, unknown, older } }],
 *     week: changes, skipped: { unknown, older }, holdOffer (S4 hat ausgelöst, Halteplan auf Wunsch möglich),
 *     trainedWeeks (Wochen mit Einheit im Fenster, höchstens WINDOW), ease (Kopfzeile der BMI-Automatik oder null) }
 * Abgelehnte bzw. ruhende Vorschläge (tips.seen `upd:<key>`) fehlen.
 */
export function planUpdate(input) {
	const c = context(input);
	const byRoutine = Object.fromEntries(c.own.map((r) => [r.id, []]));
	const week = [];
	const put = (rows) => { for (const x of rows) (x.routineId ? byRoutine[x.routineId] : week).push(x); };

	put(s1s2(c));
	put(s3(c));
	put(s4(c));
	put(s5(c));
	put(s6(c));
	for (const r of c.own) {
		const s9rows = s9(c, r);
		if (s9rows.length) { c.fired.add('S9'); c.shortened.add(r.id); put(s9rows); } // das Zeitbudget ist der ausdrückliche Wunsch: geht vor S7
		else put(s7(c, r));
		if (c.long.has(r.id)) c.shortened.add(r.id);
		// S8 verlängert Zone 2: nicht in einer Routine, die S7 bzw. S9 gerade kürzen (sonst widersprechen sich die Zeilen)
		if (!s9rows.length && !c.long.has(r.id)) put(s8(c, r));
		put(s10s11(c, r));
		const s12rows = s12(c, r);
		if (s12rows.length) c.fired.add('S12');
		put(s12rows);
		put(s13(c, r));
		put(s17(c, r));
		put(s21(c, r));
	}
	put(s14(c));
	put(s15(c));
	put(s25(c));
	const taken = new Set(Object.values(byRoutine).flat().filter((x) => x.signal === 'S7').flatMap((x) => x.edits.map((e) => e.itemId)));
	put(s16(c, taken));
	put(s18(c));
	put(s23(c));
	put(s24(c));

	const live = (x) => !changeResting(x.key, c.tips, c.now);
	const outside = (r) => !c.planned.has(r.id);
	const OUTSIDE = new Set(['S1', 'S2', 'S15', 'S17', 'S7']); // Routinen außerhalb des Wochenplans (G)
	const routines = c.own.map((r) => ({
		id: r.id,
		name: r.name,
		planned: !outside(r),
		changes: sortRows(byRoutine[r.id].filter((x) => live(x) && (!outside(r) || OUTSIDE.has(x.signal)))),
		data: { entries: c.data[r.id].all.length, traced: c.data[r.id].traced.length, unknown: c.data[r.id].unknown, older: c.data[r.id].older, needed: MIN_SESSIONS }
	}));
	const weekRows = sortRows(week.filter(live));
	// Kopfzeile nur aus den Zeilen, die die Seite zeigt (abgelehnte, ruhende und ausgefilterte zählen nicht)
	const autoEased = [...routines.flatMap((r) => r.changes), ...weekRows].some((x) => x.ease === 'auto');
	return {
		head: s22(c),
		routines,
		week: weekRows,
		skipped: Object.values(c.data).reduce((a, d) => ({ unknown: a.unknown + d.unknown, older: a.older + d.older }), { unknown: 0, older: 0 }),
		holdOffer: !c.hold && c.fired.has('S4') && holdAllowed(c) && live({ key: 'S4:w:halten' }),
		// Wochen mit Einheit im Fenster der Wochen-Signale (S14 braucht WINDOW): die Seite unterscheidet „zu wenig Daten“
		trainedWeeks: dataWeeks(c.weeks).length,
		// Kopfzeile „Übungen ohne Boden zuerst, weil BMI ≥ 30“ nur, wenn die Automatik einen Kandidaten geändert hat
		// (plan-aktualisieren.md 5.2; eine eigene Angabe steht nur in der Begründung der Zeile)
		ease: autoEased ? { line: easeLine({ floor: 'auto' }), auto: true, open: c.mctx.ease.open, ...easeWhy({ floor: 'auto' }) } : null
	};
}

// ---------- Übernehmen (rein) ----------

const findBlock = (form, id) => form.blocks.find((b) => b.id === id) || null;
const formLegacyId = (b) => legacyId(b.type === 'cardio' ? { type: 'cardio', cardio: { role: b.role, zone2: b.zone2 } } : b);

function editState(form, e) {
	const b = findBlock(form, e.blockId);
	if (e.type === 'removeBlock') return b ? (b.type === e.blockType ? 'from' : 'stale') : 'to';
	if (!b) return 'stale';
	const same = (v, x) => String(v) === String(x);
	if (e.type === 'minutes') return same(b.minutes, e.to) ? 'to' : same(b.minutes, e.from) ? 'from' : 'stale';
	if (e.type === 'optional') return !!b.optional === !!e.to ? 'to' : !!b.optional === !!e.from ? 'from' : 'stale';
	if (e.type === 'add') return b.items.some((it) => it.id === e.item.id || it.exercise === e.item.exercise) ? 'to' : 'from';
	const i = b.items.findIndex((it) => it.id === e.itemId);
	if (e.type === 'remove') return i < 0 ? 'to' : b.items[i].exercise === e.from ? 'from' : 'stale';
	if (i < 0) return 'stale';
	const it = b.items[i];
	if (e.type === 'sets') return same(it.sets, e.to) ? 'to' : same(it.sets, e.from) ? 'from' : 'stale';
	// gewählte Pause aus der Einheit (L-E12)
	if (e.type === 'rest') return same(it.rest, e.to) ? 'to' : same(it.rest || 0, e.from) ? 'from' : 'stale';
	if (e.type === 'swap') return it.exercise === e.to ? 'to' : it.exercise === e.from ? 'from' : 'stale';
	if (e.type === 'link') {
		const n = b.items[i + 1];
		if (!n || n.id !== e.next) return 'stale';
		if (it.group && it.group === n.group) return 'to';
		const alone = (k) => runs(b.items).some((x) => x.length === 1 && x[0] === k);
		return alone(i) && alone(i + 1) ? 'from' : 'stale';
	}
	return 'stale';
}

function doEdit(form, e) {
	const b = findBlock(form, e.blockId);
	if (e.type === 'removeBlock') {
		const id = formLegacyId(b);
		if (id && form.blocks.some((x) => x !== b && formLegacyId(x) === id)) return false; // Alt-ID würde wandern
		form.blocks = form.blocks.filter((x) => x !== b);
		return true;
	}
	if (e.type === 'minutes') b.minutes = String(e.to);
	else if (e.type === 'optional') b.optional = !!e.to;
	else if (e.type === 'add') {
		// neue Übung als Einzelübung (eigene Pause), vor `before` oder am Ende; Item-ID aus dem Vorschlag (i<6>)
		const r = String(e.item.reps ?? '').split(/[–-]/).map((x) => x.trim());
		const it = { id: e.item.id, exercise: e.item.exercise, sets: String(e.item.sets), repsFrom: r[0] || '', repsTo: r[1] || '', rest: String(e.item.rest ?? 0), group: '', hold: '', side: false };
		const i = e.before ? b.items.findIndex((x) => x.id === e.before) : -1;
		b.items.splice(i < 0 ? b.items.length : i, 0, it);
		if (b.type === 'sets') b.items = normalizeGroups(b.items);
		// „je Seite“ wie im Planvorschlag (sideNote) im Hinweis des Blocks; nur wenn er dadurch gültig bleibt (≤ 300)
		const hint = String(b.hint || '').trim();
		if (e.note && !hint.includes(e.note) && `${hint} ${e.note}`.trim().length <= 300) b.hint = `${hint} ${e.note}`.trim();
	}
	else {
		const i = b.items.findIndex((it) => it.id === e.itemId);
		const it = b.items[i];
		if (e.type === 'sets') it.sets = String(e.to);
		else if (e.type === 'rest') it.rest = String(e.to);
		else if (e.type === 'swap') {
			it.exercise = e.to;
			if (e.reps) Object.assign(it, { repsFrom: e.reps.from, repsTo: e.reps.to });
		} else if (e.type === 'link') b.items = linkNext(b.items, i);
		else if (e.type === 'remove') {
			// Pause am Ende eines Supersatzes geht auf das neue letzte Item über (Pausen nie ändern)
			const prev = b.items[i - 1];
			if (b.type === 'sets' && it.group && prev?.group === it.group && b.items[i + 1]?.group !== it.group) prev.rest = it.rest;
			b.items = b.items.filter((x) => x !== it);
			if (b.type === 'sets') b.items = normalizeGroups(b.items);
		}
	}
	return true;
}

/**
 * Änderungen einer Routine übernehmen (rein, idempotent), auf dem Formular wie im Editor: toForm → Edits →
 * validateRoutine → fromForm → assignBlockIds. Jede Änderung prüft ihren Ausgangswert: schon übernommen = noop,
 * abweichend = stale (veraltet), nichts wird überschrieben. Item-IDs bleiben; ein Block wird nur entfernt, wenn
 * keine Alt-ID wandert (sonst rejected).
 * → { ok, routine: { ...routine, name, kind, blocks, format: 2 }, form, applied, noop, stale, rejected, errors }
 */
export function applyChanges(routine, changes, exercises = []) {
	const form = toForm(routine);
	const applied = [];
	const noop = [];
	const stale = [];
	const rejected = [];
	for (const ch of changes.filter((x) => x.routineId === routine.id && x.edits?.length)) {
		const states = ch.edits.map((e) => editState(form, e));
		if (states.every((s) => s === 'to')) noop.push(ch.key);
		else if (states.includes('stale')) stale.push(ch.key);
		else {
			const snapshot = JSON.stringify(form);
			const ok = ch.edits.every((e, i) => states[i] === 'to' || doEdit(form, e));
			if (ok) applied.push(ch.key);
			else {
				Object.assign(form, JSON.parse(snapshot));
				rejected.push(ch.key);
			}
		}
	}
	const errors = validateRoutine(form, exercises);
	const data = fromForm(form, exercises);
	const blocks = assignBlockIds(data.blocks);
	blocks.forEach((b, i) => { if (b.id !== data.blocks[i].id) errors[`blocks.${i}.id`] = 'Block-ID würde wandern'; });
	return { ok: !Object.keys(errors).length, routine: { ...routine, name: data.name, kind: data.kind, blocks, format: 2 }, form, applied, noop, stale, rejected, errors };
}

/**
 * Wochenplan-Änderungen übernehmen (rein, idempotent): `dayOptional` (Bonus ↔ Soll), `dayMove` (anderer Tag, nur auf
 * einen freien). Einträge nur über planEntry (routine String, optional Bool). → { plan, applied, noop, stale }
 */
export function applyPlanChanges(plan, changes, list = []) {
	let next = [...(plan || [])];
	const applied = [];
	const noop = [];
	const stale = [];
	const own = (day, rid) => dayEntries(next, day).filter((e) => routineFor(e, list)?.id === rid);
	for (const ch of changes.filter((x) => x.edits?.some((e) => e.type === 'dayOptional' || e.type === 'dayMove'))) {
		const states = ch.edits.map((e) => {
			if (e.type === 'dayOptional') {
				const [entry] = own(e.day, e.routine);
				if (!entry) return 'stale';
				return isOptional(entry) === !!e.to ? 'to' : isOptional(entry) === !!e.from ? 'from' : 'stale';
			}
			if (e.type === 'dayMove') {
				if (own(e.toDay, e.routine).length && !own(e.fromDay, e.routine).length) return 'to';
				return own(e.fromDay, e.routine).length && !dayEntries(next, e.toDay).length ? 'from' : 'stale';
			}
			return 'stale';
		});
		if (states.every((s) => s === 'to')) { noop.push(ch.key); continue; }
		if (states.includes('stale')) { stale.push(ch.key); continue; }
		ch.edits.forEach((e, i) => {
			if (states[i] === 'to') return;
			const r = list.find((x) => x.id === e.routine);
			if (e.type === 'dayOptional') {
				const [entry] = own(e.day, e.routine);
				next = next.map((x) => (x === entry ? { ...planEntry(e.day, entry.time, r, !!e.to), ...(entry.once ? { once: entry.once } : {}), ...(entry.ahead ? { ahead: entry.ahead } : {}) } : x));
			} else {
				const [entry] = own(e.fromDay, e.routine);
				next = [...next.filter((x) => x !== entry), planEntry(e.toDay, e.time, r, isOptional(entry))];
			}
		});
		applied.push(ch.key);
	}
	return { plan: next, applied, noop, stale };
}

/**
 * Gilt ein `upd:`-Schlüssel noch (für pruneUpd)? Wochen-Schlüssel immer; Routinen-Schlüssel nur, solange die Routine
 * aktiv ist und das Item bzw. der Block (dritter Teil) noch existiert.
 */
export function validUpdKey(key, list = []) {
	const [, rid, id] = String(key).split(':');
	if (rid === 'w') return true;
	const r = list.find((x) => x.id === rid && isOwnRoutine(x));
	if (!r) return false;
	if (!id) return true;
	return r.blocks.some((b) => b.id === id || (b.items || []).some((it) => it.id === id));
}

/**
 * Nach dem Übernehmen zu merken (tips.seen, „ok“ 8 Wochen): übernommene Varianten (S18) sperren weitere je Routine;
 * Zeilen mit `rest` (S4 kürzen bei Soll 2, S18 +1 Satz) ruhen selbst, damit nicht gleich die nächste Stufe folgt –
 * auch wenn die Einheiten vor der Änderung keine Spur (rv) haben und die Änderung deshalb nicht erkennbar ist.
 */
export const appliedMarks = (changes) => [...new Set(changes.flatMap((x) => [
	...(x.variant && x.routineId ? [`S18v:${x.routineId}`] : []),
	...(x.rest ? [x.key] : [])
]))];
