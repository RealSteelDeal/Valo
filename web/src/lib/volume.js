// Sätze je Muskelgruppe: Soll aus Wochenplan und Routinen, Ist aus erfassten Arbeitssätzen.
// Gewichtung Hauptmuskel 1, jeder weitere Muskel 0,5: der Faktor 0,5 für mitarbeitende Muskeln hat in Pelland 2026
// (Quelle 10, „fractional“) die stärkste Stütze; welche Muskeln eine Übung mitzählt, bleibt eine Setzung (G).
import { MUSCLES, MUSCLE_GROUPS } from './muscles.js';
import { isWork } from './sets.js';
import { fromLegacy } from './data.js';
import { routineFor, isOptional } from './schedule.js';
import { weekStart } from './stats.js';
import { patternOf } from './exercises.js';
import { dayKey, serverDate } from './dates.js';

export const PRIMARY_WEIGHT = 1; // (G)
export const SECONDARY_WEIGHT = 0.5; // [10], Zuordnung der Muskeln (G)
export const COUNTED = MUSCLES.map((m) => m.key).filter((k) => k !== 'ganzkoerper');
export const GROUPS = MUSCLE_GROUPS.filter((g) => g.key !== 'ganzkoerper');
// (G) Die Liste ist eine Setzung; belegt ist nur „alle großen Muskelgruppen“ (WHO 2020, ACSM).
export const MAJOR_GROUPS = ['brust', 'ruecken', 'beine', 'rumpf', 'schultern'];
// (G) Einheiten für „etwa 10 Sätze je Muskelgruppe“ (ACSM): Rücken (Lat + oberer) zählt als eine,
// Arme und Beine je Muskel getrennt; der Schwerpunktwert einer Gruppe ist das Minimum.
export const FOCUS_UNITS = {
	brust: [['brust']],
	ruecken: [['ruecken_lat', 'ruecken_oben']],
	schultern: [['schultern']],
	arme: [['bizeps'], ['trizeps']],
	beine: [['quadrizeps'], ['gesaess'], ['beinbeuger']],
	rumpf: [['bauch']]
};
const CORE_MUSCLES = MUSCLE_GROUPS.find((g) => g.key === 'rumpf').muscles;

/** Hauptmuskel: ex.primary, wenn in muscles, sonst der erste gezählte Muskel; ganzkoerper zählt nicht. */
export function primaryOf(ex) {
	const muscles = Array.isArray(ex?.muscles) ? ex.muscles : [];
	if (ex?.primary && muscles.includes(ex.primary)) return COUNTED.includes(ex.primary) ? ex.primary : '';
	return muscles.find((m) => COUNTED.includes(m)) || '';
}

/** { primary, secondary: [] } nur mit Keys aus COUNTED. */
export function musclesOf(ex) {
	const primary = primaryOf(ex);
	const secondary = [...new Set((Array.isArray(ex?.muscles) ? ex.muscles : []).filter((m) => COUNTED.includes(m) && m !== primary))];
	return { primary, secondary };
}

/** Gewichtete Sätze einer Übung je Muskel: { brust: 3, trizeps: 1.5, … }. */
export function creditByMuscle(ex, sets) {
	const { primary, secondary } = musclesOf(ex);
	const out = {};
	if (!(sets > 0)) return out;
	if (primary) out[primary] = sets * PRIMARY_WEIGHT;
	for (const m of secondary) out[m] = sets * SECONDARY_WEIGHT;
	return out;
}

// Eine Übung zählt je Muskelmenge höchstens einmal: ganz, wenn ihr Hauptmuskel darin liegt, sonst halb.
function creditIn(list, { primary, secondary }, sets) {
	if (primary && list.includes(primary)) return sets * PRIMARY_WEIGHT;
	return secondary.some((m) => list.includes(m)) ? sets * SECONDARY_WEIGHT : 0;
}

/** Gewichtete Sätze je Gruppe, je Gruppe höchstens einmal: { brust: 3, arme: 1.5, … }. */
export function creditByGroup(ex, sets) {
	const out = {};
	if (!(sets > 0)) return out;
	const ms = musclesOf(ex);
	for (const g of GROUPS) {
		const n = creditIn(g.muscles, ms, sets);
		if (n) out[g.key] = n;
	}
	return out;
}

/** Je Gruppe die Gutschrift jeder Schwerpunkt-Einheit: { arme: [3, 0], … }. */
function creditByFocus(ex, sets) {
	const ms = musclesOf(ex);
	return Object.fromEntries(Object.entries(FOCUS_UNITS).map(([g, units]) => [g, units.map((u) => creditIn(u, ms, sets))]));
}

// Rumpf-Tag (G) nur mit einer Rumpf-Übung (Muster rumpf oder Hauptmuskel im Rumpf), nie über Nebenmuskeln.
const isCoreExercise = (ex) => patternOf(ex) === 'rumpf' || CORE_MUSCLES.includes(primaryOf(ex));

const addTo = (acc, add) => {
	for (const [k, v] of Object.entries(add)) acc[k] = (acc[k] || 0) + v;
};

/** Ein Tag aus [{ key, sets }]: gewichtete Sätze je Muskel, Gruppe und Schwerpunkt-Einheit. */
function tally(items, byKey) {
	const muscles = {};
	const groups = {};
	const units = Object.fromEntries(Object.entries(FOCUS_UNITS).map(([g, u]) => [g, u.map(() => 0)]));
	let total = 0;
	let core = false;
	let coreSets = 0;
	for (const { key, sets } of items) {
		if (!(sets > 0)) continue;
		total += sets;
		const ex = byKey[key];
		if (!ex) continue;
		addTo(muscles, creditByMuscle(ex, sets));
		addTo(groups, creditByGroup(ex, sets));
		for (const [g, list] of Object.entries(creditByFocus(ex, sets))) list.forEach((n, i) => (units[g][i] += n));
		if (isCoreExercise(ex)) {
			core = true;
			coreSets += sets;
		}
	}
	return { muscles, groups, units, core, coreSets, total };
}

const byKeyOf = (exercises = []) => Object.fromEntries(exercises.map((e) => [e.key, e]));
const routineItems = (r) => (r?.blocks || []).filter((b) => b?.type === 'sets').flatMap((b) => b.items || []);

/**
 * Ein Tag (eine Routine, Format 1 oder 2, oder ein Formular über fromForm): nur sets-Blöcke.
 * → { muscles: { key: n }, groups: { key: n }, total (ungewichtete Sätze), items: [{ key, sets, primary, pattern }] }
 */
export function routineVolume(routine, exercises, { phaseKey }) {
	const byKey = byKeyOf(exercises);
	const r = fromLegacy(routine, phaseKey, exercises);
	const items = routineItems(r).map((it) => ({ key: it.exercise, sets: Number(it.sets) || 0 }));
	const t = tally(items, byKey);
	return {
		muscles: t.muscles,
		groups: t.groups,
		core: t.coreSets,
		total: t.total,
		items: items.map((it) => ({ ...it, primary: primaryOf(byKey[it.key]), pattern: patternOf(byKey[it.key]) }))
	};
}

/** Tage (je Tag die zusammengefassten Items) zur Wochenform: Sätze und Tage je Muskel und Gruppe. */
function weekFrom(dayItems, byKey) {
	const tallies = dayItems.map((items) => tally(items, byKey));
	const muscles = {};
	const groups = {};
	const unitSums = Object.fromEntries(Object.entries(FOCUS_UNITS).map(([g, u]) => [g, u.map(() => 0)]));
	let total = 0;
	let kraftDays = 0;
	const core = { sets: 0, days: 0 };
	const bump = (acc, k, n, day) => {
		acc[k] ||= { sets: 0, days: 0 };
		acc[k].sets += n;
		if (day) acc[k].days++;
	};
	for (const t of tallies) {
		total += t.total;
		if (t.total > 0) kraftDays++;
		core.sets += t.coreSets;
		if (t.coreSets > 0) core.days++;
		for (const [k, n] of Object.entries(t.muscles)) bump(muscles, k, n, n >= 1);
		for (const [k, n] of Object.entries(t.groups)) bump(groups, k, n, n >= 1 && (k !== 'rumpf' || t.core));
		for (const [g, list] of Object.entries(t.units)) list.forEach((n, i) => (unitSums[g][i] += n));
	}
	const focus = {};
	for (const [g, units] of Object.entries(FOCUS_UNITS)) {
		let best = 0;
		unitSums[g].forEach((n, i) => { if (n < unitSums[g][best]) best = i; });
		focus[g] = { sets: unitSums[g][best], unit: units[best] };
	}
	return { muscles, groups, core, focus, total, kraftDays };
}

/**
 * Woche aus dem Plan. includeBonus: Bonus-Einträge mitzählen. Gezählt werden Kraft-Routinen und jede
 * Routine mit Übungsblock; mehrere Einträge am selben Tag (Altdaten) zählen alle, aber als ein Tag.
 * → { muscles: { key: { sets, days } }, groups: { key: { sets, days } }, focus: { group: { sets, unit } },
 *     total, kraftDays, days: [{ day, routine, volume }] }
 */
export function planVolume(plan, list, exercises, { phaseKey, includeBonus = false }) {
	const byKey = byKeyOf(exercises);
	const byDay = new Map();
	const days = [];
	for (const e of plan || []) {
		if (!e || (!includeBonus && isOptional(e))) continue;
		const routine = routineFor(e, list);
		if (!routine) continue;
		const r = fromLegacy(routine, phaseKey, exercises);
		const items = routineItems(r);
		if (routine.kind !== 'kraft' && !(r.blocks || []).some((b) => b?.type === 'sets')) continue;
		const flat = items.map((it) => ({ key: it.exercise, sets: Number(it.sets) || 0 }));
		byDay.set(e.day, [...(byDay.get(e.day) || []), ...flat]);
		days.push({ day: e.day, routine, volume: routineVolume(r, exercises, { phaseKey }) });
	}
	return { ...weekFrom([...byDay.values()], byKey), days };
}

const dateKey = dayKey;

/** Ist aus Einheiten (buildEntries) im Zeitraum [from, to): nur Arbeitssätze, gleiche Form wie planVolume (days = Tage mit Einheit). */
export function entriesVolume(entries, exercises, { from, to }) {
	const byKey = byKeyOf(exercises);
	const byDay = new Map();
	for (const e of entries || []) {
		const d = serverDate(e.started);
		if (!(d >= from && d < to)) continue;
		const k = dateKey(d);
		const items = byDay.get(k) || [];
		for (const s of e.sets || []) if (isWork(s)) items.push({ key: s.key, sets: 1 });
		byDay.set(k, items);
	}
	const keys = [...byDay.keys()].sort();
	return { ...weekFrom(keys.map((k) => byDay.get(k)), byKey), days: keys.map((day) => ({ day })) };
}

const scale = (acc, n) => Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, { ...v, sets: v.sets / n, ...('days' in v ? { days: v.days / n } : {}) }]));

/**
 * Mittel über die abgeschlossenen Wochen vor der laufenden, höchstens `weeks`, frühestens ab der Woche der
 * ersten Einheit (Server + Outbox). → { weeks: n (0–4), muscles, groups, focus } (n = 0: keine Werte).
 */
export function avgVolume(entries, exercises, { now, weeks = 4 }) {
	const cur = weekStart(now);
	const times = (entries || []).map((e) => serverDate(e.started).getTime()).filter((t) => !Number.isNaN(t));
	if (!times.length) return { weeks: 0, muscles: {}, groups: {}, core: { sets: 0, days: 0 }, focus: {} };
	const first = weekStart(new Date(Math.min(...times)));
	let n = 0;
	let from = cur;
	while (n < weeks) {
		const prev = new Date(from);
		prev.setDate(prev.getDate() - 7);
		if (prev < first) break;
		from = prev;
		n++;
	}
	if (!n) return { weeks: 0, muscles: {}, groups: {}, core: { sets: 0, days: 0 }, focus: {} };
	const v = entriesVolume(entries, exercises, { from, to: cur });
	return { weeks: n, muscles: scale(v.muscles, n), groups: scale(v.groups, n), core: scale({ c: v.core }, n).c, focus: scale(v.focus, n) };
}

// L-S11: Die Zeile „Rumpf“ zählt Sätze von Rumpf-Übungen (Muster rumpf oder Hauptmuskel Bauch bzw. unterer Rücken)
// ganz, wie die Rumpf-Tage im Plan-Check; der untere Rücken steht als Muskel nur unter „Rücken“ (vorher zählten
// Nebenmuskeln halb in „Rumpf“ mit, der Editor sagte „Rumpf 1“, der Plan-Check „Rumpf an 0 von 2 Tagen“).
export const CORE_LABEL = 'Rumpf-Übungen (Bauch, Stütz)';
const CORE_SHORT = 'Rumpf-Übungen';
const coreOf = (vol) => (vol ? (typeof vol.core === 'number' ? vol.core : vol.core?.sets || 0) : null);
const coreDays = (vol) => (vol ? vol.core?.days || 0 : null);

/**
 * Tabellenzeilen je Gruppe (GROUPS-Reihenfolge) mit Unterzeilen je Muskel:
 * [{ key, label, soll, ist, avg, sollDays, istDays, muscles: [{ key, label, soll, ist, avg, sollDays }] }].
 * Werte null = keine Angabe (z. B. noch keine abgeschlossene Woche). Zeilen ohne Soll, Ist und Ø
 * fallen weg, außer MAJOR_GROUPS (zeigen 0); Muskelzeilen nur mit einem Wert.
 */
export function volumeRows({ soll = null, ist = null, avg = null } = {}) {
	const avgOk = avg && avg.weeks > 0 ? avg : null;
	const get = (vol, part, k) => (vol ? vol[part]?.[k]?.sets || 0 : null);
	const days = (vol, k) => (vol ? vol.groups?.[k]?.days || 0 : null);
	const label = Object.fromEntries(MUSCLES.map((m) => [m.key, m.label]));
	const some = (r) => [r.soll, r.ist, r.avg].some((v) => v > 0);
	const muscleRow = (m) => ({ key: m, label: label[m], soll: get(soll, 'muscles', m), ist: get(ist, 'muscles', m), avg: get(avgOk, 'muscles', m), sollDays: soll ? soll.muscles?.[m]?.days || 0 : null });
	return GROUPS.map((g) =>
		g.key === 'rumpf'
			? { key: g.key, label: CORE_LABEL, soll: coreOf(soll), ist: coreOf(ist), avg: coreOf(avgOk), sollDays: coreDays(soll), istDays: coreDays(ist), muscles: [] }
			: {
				key: g.key,
				label: g.label,
				soll: get(soll, 'groups', g.key),
				ist: get(ist, 'groups', g.key),
				avg: get(avgOk, 'groups', g.key),
				sollDays: days(soll, g.key),
				istDays: days(ist, g.key),
				muscles: g.muscles.filter((m) => COUNTED.includes(m)).map(muscleRow).filter(some)
			}
	).filter((r) => MAJOR_GROUPS.includes(r.key) || some(r));
}

/** „4,5“ bzw. „4“ (eine Nachkommastelle, Dezimalkomma). */
export const fmtSets = (n) => String(Math.round((Number(n) || 0) * 10) / 10).replace('.', ',');

// Reihenfolge der Kurzzeile „Sätze pro Woche“ (Plan-Check, Routineneditor)
export const LINE_ORDER = ['brust', 'ruecken', 'beine', 'rumpf', 'arme', 'schultern'];

const setsIn = (v) => (typeof v === 'number' ? v : v?.sets || 0);

/** Zeilen „Sätze pro Woche“ (Plan-Check, L-S11: je Zeile ein Wert) aus einem Volumen ({ groups, core }), alle sechs Gruppen. */
export function volumeLines(vol = {}) {
	return LINE_ORDER.map((k) => ({ key: k, label: k === 'rumpf' ? CORE_SHORT : GROUPS.find((g) => g.key === k).label, sets: k === 'rumpf' ? coreOf(vol) || 0 : setsIn(vol?.groups?.[k]) }));
}

/** Kurzzeile „Brust 6 · Rücken 15 · …“ aus einem Volumen ({ groups, core }), alle sechs Gruppen. */
export const volumeLine = (vol = {}) => volumeLines(vol).map((r) => `${r.label} ${fmtSets(r.sets)}`).join(' · ');

/** routineVolume in der Form von planVolume (für volumeRows): { muscles: { k: { sets } }, groups: { k: { sets } } }. */
export const asWeek = (v) => ({
	core: { sets: v?.core || 0, days: v?.core ? 1 : 0 },
	muscles: Object.fromEntries(Object.entries(v?.muscles || {}).map(([k, n]) => [k, { sets: n }])),
	groups: Object.fromEntries(Object.entries(v?.groups || {}).map(([k, n]) => [k, { sets: n }]))
});

// „Zuletzt belastet“ (Paket 3, 3.4): Tage seit der letzten Belastung je Gruppe und Sätze der letzten 7 Tage. Reine
// Daten, keine Aussage zur Erholung (dafür gibt es keine geprüfte Quelle). Stufen von der App festgelegt (G).
export const RECENT_DAYS = 28;
/** 1 = heute oder gestern, 2 = vor 2–3 Tagen, 3 = vor 4–7 Tagen, 4 = länger her bzw. nicht in den letzten 4 Wochen. */
export const recencyLevel = (daysAgo) => (daysAgo == null ? 4 : daysAgo <= 1 ? 1 : daysAgo <= 3 ? 2 : daysAgo <= 7 ? 3 : 4);
export const RECENCY_LABELS = ['heute, gestern', 'vor 2–3 Tagen', 'vor 4–7 Tagen', 'länger her'];
export const recencyText = (daysAgo) => (daysAgo == null ? 'nicht in den letzten 4\u00a0Wochen' : daysAgo === 0 ? 'heute' : daysAgo === 1 ? 'gestern' : `vor ${daysAgo}\u00a0Tagen`);

/**
 * Je Gruppe aus `GROUPS`: `daysAgo` seit dem letzten Tag, an dem sie gezählt hat (ab 1 gewichteten Satz am Tag, Rumpf
 * nur mit einer Rumpf-Übung, wie in der Tabelle „Sätze je Muskelgruppe“), null = nicht in den letzten `days` Tagen;
 * `sets7` = gewichtete Sätze von heute und den sechs Tagen davor. Nur Arbeitssätze.
 * → [{ key, label, daysAgo, sets7, level }] in der Reihenfolge von `GROUPS`
 */
export function lastByGroup(entries, exercises, { now = new Date(), days = RECENT_DAYS } = {}) {
	const byKey = byKeyOf(exercises);
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const byDay = new Map();
	for (const e of entries || []) {
		const d = serverDate(e.started);
		const ago = Math.round((today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
		if (!(ago >= 0 && ago < days)) continue;
		const items = byDay.get(ago) || [];
		for (const s of e.sets || []) if (isWork(s)) items.push({ key: s.key, sets: 1 });
		byDay.set(ago, items);
	}
	const out = Object.fromEntries(GROUPS.map((g) => [g.key, { daysAgo: null, sets7: 0 }]));
	for (const ago of [...byDay.keys()].sort((a, b) => a - b)) {
		const t = tally(byDay.get(ago), byKey);
		for (const g of GROUPS) {
			const n = g.key === 'rumpf' ? t.coreSets : t.groups[g.key] || 0;
			if (ago < 7) out[g.key].sets7 += n;
			if (n >= 1 && out[g.key].daysAgo == null) out[g.key].daysAgo = ago;
		}
	}
	return GROUPS.map((g) => ({ key: g.key, label: g.label, ...out[g.key], level: recencyLevel(out[g.key].daysAgo) }));
}
