import { pb } from './pb.js';
import { approxMin } from './format.js';
import { routineLabel } from './routineName.js';
import { ROUTINE_FORMAT, fromLegacy, ownKey } from './data.js';
import { ACTIVITIES, presetFields, cardioDetails } from './cardio.js';
import { newId, trackingOf, createWithKey, uniqueKeyError, defaultTarget } from './exercises.js';
import { move } from './reorder.js';
import { TRANSITION_SEC, BLOCK_CHANGE_SEC } from './steps.js';

// Routinen (templates im Format 2): Formularmodell ↔ Routine, Prüfung, Blöcke und Supersätze
// bearbeiten, Speichern/Kopieren/Archivieren (nur online), Standard-Routinen für neue Konten und
// ein lokaler Entwurf je Routine. Jedes Update sendet `format: 2`, sonst lehnt die API-Regel es ab
// (so kann der alte Plan-Editor keine Routine überschreiben); gelöscht wird nie, nur archiviert.

export { fromLegacy, newId, ROUTINE_FORMAT, TRANSITION_SEC, BLOCK_CHANGE_SEC };

export const BLOCK_TYPES = ['cardio', 'sets', 'check', 'stretch'];
export const ROLES = [
	{ key: 'warm', label: 'Aufwärmen' },
	{ key: 'main', label: 'Ausdauer' },
	{ key: 'cool', label: 'Cool-down' }
];
const ROLE_KEYS = ROLES.map((r) => r.key);
const KINDS = ['kraft', 'ausdauer'];

/** Name eines Cardio-Blocks, solange er nicht von Hand geändert wurde. */
// Frühere automatische Namen (bis 7. 12. 2026): folgen beim Ändern der Rolle weiter dem neuen Namen.
const AUTO_NAMES_OLD = ['Zone 2', 'Cardio'];
export const roleName = (role) => (role === 'warm' ? 'Aufwärmen' : role === 'cool' ? 'Cool-down' : 'Ausdauer');
/** Übung eines Cardio-Items: Rückfallname für alte Clients. */
export const cardioExercise = (role) => (role === 'main' ? 'z2' : 'warm');

// ---------- Kennzahlen ----------

const num = (v) => {
	const n = Number(String(v ?? '').trim().replace(',', '.'));
	return Number.isFinite(n) ? n : NaN;
};
const int = (v) => Math.round(num(v)) || 0;
const restOf = (it) => (num(it.rest) > 0 ? num(it.rest) : 0);

/** Indizes aufeinanderfolgender Items mit gleichem, nicht leerem Buchstaben (Einzelitems: Länge 1). */
export function runs(items) {
	const out = [];
	items.forEach((it, i) => {
		const prev = out.at(-1);
		if (prev && it.group && items[prev.at(-1)].group === it.group) prev.push(i);
		else out.push([i]);
	});
	return out;
}

// Zeitschätzung (Gestaltungsentscheidung G bzw. Faustregel F, nicht fachlich geprüft). Gerechnet wird, was im
// Studio Zeit kostet: der Satz selbst, Einstellen, Wechsel zum Supersatz-Partner, Pausen und die Übergänge
// zwischen Übungen und Blöcken – dieselben Übergänge, die die Einheit als „Pause · gleich: …“ anzeigt
// (`transitionSeconds` in steps.js). Aufwärmsätze und Gerätesuche stecken pauschal drin.
export const REP_SEC = 3; // (F) ca. 3 s je Wiederholung: kontrolliert heben und senken
export const SET_SETUP_SEC = 15; // (G) je Satz: Gewicht stecken, Position einnehmen
export const PARTNER_SEC = 15; // (G) je Runde und weiterem Supersatz-Partner: zum nächsten Gerät
export const WARMUP_SEC = 90; // (G) je Übungsblock einmal: Aufwärmsätze an der ersten Übung
export const CHECK_SWITCH_SEC = 15; // (G) Checkliste: zur nächsten Übung
export const HOLD_SWITCH_SEC = 10; // (G) Dehnen: Position wechseln je Satz und Seite

const upper = (reps) => Math.round(parseFloat(String(reps ?? '').split(/[–-]/).pop().replace(',', '.'))) || 0;
/** Sekunden eines Satzes: Zeit = Haltedauer, sonst Wdh (obere Grenze) × REP_SEC; dazu das Einstellen. */
export function setSeconds(it, tracking = it.tracking) {
	const top = upper(it.reps);
	return SET_SETUP_SEC + (tracking === 'time' ? top : top * REP_SEC);
}

/**
 * Sekunden eines Supersatzes bzw. einer Einzelübung samt Pausen; `last` = letzte im Block (danach Blockwechsel).
 * Pause je Runde wie in der Einheit (nicht nach der letzten Runde); danach der Übergang.
 */
export function runSeconds(group, { last = true, tracking = null } = {}) {
	const rounds = Math.max(0, ...group.map((it) => int(it.sets)));
	const rest = restOf(group.at(-1));
	const work = group.reduce((a, it) => a + int(it.sets) * setSeconds(it, tracking?.(it) ?? it.tracking), 0);
	const partner = rounds * (group.length - 1) * PARTNER_SEC;
	return work + partner + Math.max(0, rounds - 1) * rest + (last ? Math.max(rest, BLOCK_CHANGE_SEC) : rest || TRANSITION_SEC);
}

/**
 * Geschätzte Sekunden eines Blocks (Routine oder aufgelöster Plan) inklusive Wechsel zum nächsten Block.
 * Cardio = Dauer; Übungen je Supersatz bzw. Einzelübung `runSeconds`, einmal Aufwärmsätze; Checkliste je Item
 * Sätze × (Einstellen + Wdh) bzw. Halten; Dehnen Sätze × Seiten × (Halten + Wechsel).
 * `tracking(item)` liefert die Erfassungsart, wo der Plan sie nicht trägt (Routine aus dem Katalog nachschlagen).
 * `b.warmed` („Rest kürzen“): Aufwärmsätze sind schon gemacht und zählen nicht mehr.
 * Das Zeitbudget rechnet damit, damit Einsparungen nicht im Runden verschwinden.
 */
export function blockSeconds(b, { tracking = null } = {}) {
	const items = b.items || [];
	if (b.type === 'cardio') return items.reduce((a, it) => a + (num(it.seconds) || 0), 0) + BLOCK_CHANGE_SEC;
	if (b.type === 'check') {
		return items.reduce((a, it) => a + Math.max(1, int(it.sets)) * (it.hold ? int(it.hold) * (it.side ? 2 : 1) : setSeconds(it, tracking?.(it) ?? it.tracking)) + CHECK_SWITCH_SEC, 0) + BLOCK_CHANGE_SEC;
	}
	if (b.type === 'stretch') return items.reduce((a, it) => a + int(it.sets) * (it.side ? 2 : 1) * (int(it.hold) + HOLD_SWITCH_SEC), 0) + BLOCK_CHANGE_SEC;
	if (!items.length) return 0;
	const all = runs(items);
	const warm = !b.warmed && items.some((it) => (tracking?.(it) ?? it.tracking ?? 'weight_reps') === 'weight_reps') ? WARMUP_SEC : 0;
	return warm + all.reduce((a, run, i) => a + runSeconds(run.map((j) => items[j]), { last: i === all.length - 1, tracking }), 0);
}

/**
 * Gespeicherte Minuten eines Blocks (Feld `minutes`, für Kacheln und alte Clients): Cardio = reine Dauer (ohne
 * Wechsel, wie bisher), sonst die Schätzung inkl. Wechsel; gerundet, mindestens 1.
 */
export const estimateMinutes = (b, opts) =>
	Math.max(1, Math.round((b.type === 'cardio' ? blockSeconds(b, opts) - BLOCK_CHANGE_SEC : blockSeconds(b, opts)) / 60));

/**
 * Geschätzte Sekunden einer Routine bzw. eines Plans: Summe der Blöcke ohne den Wechsel nach dem letzten
 * (danach ist die Einheit zu Ende, die Einheit zeigt dort auch keine Pause). Weggelassene Blöcke zählen 0.
 */
export function routineSeconds(blocks, skip = {}, opts) {
	const list = (blocks || []).filter((b) => !skip?.[b.id]);
	const sum = list.reduce((a, b) => a + blockSeconds(b, opts), 0);
	return list.length ? Math.max(0, sum - BLOCK_CHANGE_SEC) : 0;
}

/**
 * Minuten je Block für die Blockkarten im Editor, inklusive Wechsel zum nächsten Block (nach dem letzten nicht).
 * Gerundet nach größtem Rest, damit die Summe genau die Gesamtschätzung (`routineSeconds`) ergibt. `step` 5 rechnet
 * in 5-Minuten-Schritten gegen die angezeigte Gesamtschätzung (`approxMin`); ein kurzer Block kann dann 0 bekommen.
 */
export function blockMinutesList(blocks, opts, { step = 1 } = {}) {
	const list = blocks || [];
	const unit = 60 * step;
	const sec = list.map((b, i) => Math.max(0, blockSeconds(b, opts) - (i === list.length - 1 && list.length ? BLOCK_CHANGE_SEC : 0)));
	const total = Math.round(routineSeconds(list, {}, opts) / 60);
	const target = step === 1 ? total : approxMin(total) / step;
	const out = sec.map((x) => Math.floor(x / unit));
	let rest = target - out.reduce((a, x) => a + x, 0);
	const order = sec.map((x, i) => [x / unit - out[i], i]).sort((p, q) => q[0] - p[0]);
	for (let k = 0; rest > 0 && k < order.length; k++, rest--) out[order[k][1]]++;
	for (let k = order.length - 1; rest < 0 && k >= 0; k--) if (out[order[k][1]] > 0) { out[order[k][1]]--; rest++; }
	return out.map((x) => x * step);
}

/** Erfassungsart je Item aus dem Katalog (für Routinen, deren Items sie nicht tragen). */
export const trackingLookup = (exercises) => {
	const byKey = Object.fromEntries((exercises || []).map((e) => [e.key, e]));
	return (it) => it.tracking || (byKey[it.exercise] ? trackingOf(byKey[it.exercise]) : 'weight_reps');
};

const blocksOf = (r) => (Array.isArray(r) ? r : r?.blocks || []);

/** Zone-2-Minuten einer Routine: alle Cardio-Blöcke mit dem Merkmal `zone2`, auch weglassbare (Planvorschlag). */
export const zone2Minutes = (r) =>
	blocksOf(r)
		.filter((b) => b.type === 'cardio' && b.cardio?.zone2)
		.reduce((a, b) => a + (b.items || []).reduce((s, it) => s + (Number(it.seconds) || 0) / 60, 0), 0);

/** Ausdauer-Minuten einer Routine für das Wochen-Soll: alle Cardio-Blöcke, auch weglassbare (ein Topf, 7. 12. 2026). */
export const cardioMinutes = (r) =>
	blocksOf(r)
		.filter((b) => b.type === 'cardio')
		.reduce((a, b) => a + (b.items || []).reduce((s, it) => s + (Number(it.seconds) || 0) / 60, 0), 0);

/**
 * Minuten einer Routine nach Teil für die Routinenliste (Lukas 20. 12. 2026: steht Ausdauer mit Minuten da, dann auch
 * Kraft): `ausdauer` = alle Cardio-Blöcke wie fürs Soll (`cardioMinutes`), `kraft` = der Rest der Schätzung (Übungen,
 * Vorbereitung, Dehnen, Wechsel), nur wenn die Routine einen Übungsblock hat (G). Ungerundet; die Anzeige rundet
 * Schätzungen mit `approxMin`.
 */
export function routineParts(r, exercises = null) {
	const blocks = blocksOf(r);
	const total = routineSeconds(blocks, {}, { tracking: exercises ? trackingLookup(exercises) : null }) / 60;
	const ausdauer = cardioMinutes(blocks);
	return { total, ausdauer, kraft: blocks.some((b) => b.type === 'sets') ? Math.max(0, total - ausdauer) : 0 };
}

/** Kopfzeile/Kacheln: geschätzte Minuten (aus den Blöcken, nicht aus den gespeicherten `minutes`), Sätze, Blöcke. */
export function routineStats(r, exercises = null) {
	const blocks = blocksOf(r);
	const tracking = exercises ? trackingLookup(exercises) : null;
	return {
		minutes: Math.round(routineSeconds(blocks, {}, { tracking }) / 60),
		sets: blocks.filter((b) => b.type === 'sets').reduce((a, b) => a + b.items.reduce((s, it) => s + (Number(it.sets) || 0), 0), 0),
		blocks: blocks.length
	};
}

// ---------- Block-IDs ----------

const LEGACY_IDS = ['warm', 'cardio', 'prep', 'kraft'];
/** Alt-ID der Rolle eines Blocks (warm, cardio, prep, kraft) oder null; nur der erste Block der Rolle trägt sie. */
export function legacyId(b) {
	if (b.type === 'cardio') return b.cardio?.role === 'warm' ? 'warm' : b.cardio?.role === 'main' && b.cardio?.zone2 ? 'cardio' : null;
	return b.type === 'check' ? 'prep' : b.type === 'sets' ? 'kraft' : null;
}

/**
 * Der jeweils erste Block einer Rolle bekommt die ID, an der alte Clients hängen (warm, cardio, prep,
 * kraft); alle übrigen behalten eine eigene ID oder bekommen „b<5>“. Der neue Code wertet die IDs nicht aus.
 */
export function assignBlockIds(blocks) {
	const taken = new Set();
	const legacy = blocks.map((b) => {
		const id = legacyId(b);
		if (!id || taken.has(id)) return null;
		taken.add(id);
		return id;
	});
	return blocks.map((b, i) => {
		if (legacy[i]) return { ...b, id: legacy[i] };
		let id = b.id && !LEGACY_IDS.includes(b.id) && !taken.has(b.id) ? b.id : '';
		while (!id || taken.has(id)) id = newId('b', 5);
		taken.add(id);
		return { ...b, id };
	});
}

// ---------- Supersätze (Formular-Items) ----------

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const letter = (i) => (i < LETTERS.length ? LETTERS[i] : `Z${i - LETTERS.length + 2}`);
const zeroLike = (v) => (typeof v === 'number' ? 0 : '0');

/**
 * Gruppen fortlaufend A, B, … benennen. Nur aufeinanderfolgende Items mit gleichem Buchstaben bilden
 * einen Supersatz, Einzelitems bekommen ''. Die Pause steht nur am letzten Item der Gruppe.
 */
export function normalizeGroups(items) {
	const out = items.map((it) => ({ ...it }));
	let n = 0;
	for (const run of runs(out)) {
		if (run.length < 2) {
			out[run[0]].group = '';
			continue;
		}
		const g = letter(n++);
		const withRest = run.findLast((i) => restOf(out[i]) > 0);
		const rest = withRest == null ? zeroLike(out[run.at(-1)].rest) : out[withRest].rest;
		run.forEach((i, k) => {
			out[i].group = g;
			out[i].rest = k === run.length - 1 ? rest : zeroLike(out[i].rest);
		});
	}
	return out;
}

const runOf = (items, i) => runs(items).find((r) => r.includes(i)) || [i];

/** Item `i` mit dem nächsten zu einem Supersatz verbinden (zwei Gruppen verschmelzen). */
export function linkNext(items, i) {
	if (i < 0 || i >= items.length - 1) return items;
	const join = new Set([...runOf(items, i), ...runOf(items, i + 1)]);
	return normalizeGroups(items.map((it, k) => (join.has(k) ? { ...it, group: '#' } : it)));
}

/** Supersatz zwischen `i` und `i + 1` lösen; beide Teile behalten eine Pause. */
export function unlink(items, i) {
	const run = runOf(items, i);
	if (!run.includes(i + 1)) return items;
	const rest = items[run.at(-1)].rest;
	return normalizeGroups(
		items.map((it, k) => {
			if (k === i && restOf(it) === 0) return { ...it, rest };
			if (run.includes(k) && k > i) return { ...it, group: '#' };
			return it;
		})
	);
}

export const linked = (items, i) => i >= 0 && i < items.length - 1 && !!items[i].group && items[i].group === items[i + 1].group;

/** Übung verschieben; Supersätze danach neu bilden (siehe dissolvedGroups für den Hinweis). */
export const moveItem = (items, from, to) => normalizeGroups(move(items, from, to));
export const moveBlock = (blocks, from, to) => move(blocks, from, to);

/** Buchstaben der Supersätze aus `before`, die es in `after` so nicht mehr gibt. */
export function dissolvedGroups(before, after) {
	const sets = (items) => {
		const out = {};
		for (const it of items) if (it.group) (out[it.group] ||= []).push(it.id);
		return out;
	};
	const now = new Set(Object.values(sets(after)).map((ids) => ids.join('|')));
	return Object.entries(sets(before))
		.filter(([, ids]) => !now.has(ids.join('|')))
		.map(([g]) => g);
}

// ---------- Formular ----------

const str = (v) => (v == null ? '' : String(v));
const dec = (v) => (Number(v) > 0 ? String(v).replace('.', ',') : '');
function splitReps(reps) {
	const [from = '', to = ''] = String(reps ?? '').split(/[–-]/).map((s) => s.trim());
	return { from, to };
}
const repsText = (from, to) => {
	const a = String(from).trim(), b = String(to).trim();
	return b && b !== a ? `${a}–${b}` : a;
};

/** Routine (Format 2) → Formular mit Texten für die Eingaben. */
export function toForm(routine) {
	return {
		name: routine.name || '',
		kind: routine.kind === 'ausdauer' ? 'ausdauer' : 'kraft',
		blocks: blocksOf(routine).map((b) => {
			const base = { id: b.id, type: b.type, name: b.name || '', hint: b.hint || '', optional: !!b.optional };
			if (b.type === 'cardio') {
				const c = b.cardio || {};
				const role = ROLE_KEYS.includes(c.role) ? c.role : 'main';
				const zone2 = typeof c.zone2 === 'boolean' ? c.zone2 : role === 'main';
				const seconds = (b.items || []).reduce((a, it) => a + (Number(it.seconds) || 0), 0);
				return {
					...base,
					nameAuto: base.name === roleName(role) || AUTO_NAMES_OLD.includes(base.name),
					role,
					zone2,
					activity: c.activity || '',
					minutes: str(Math.round(seconds / 60)),
					speed_kmh: dec(c.speed_kmh),
					incline_pct: dec(c.incline_pct),
					watts: dec(c.watts),
					items: (b.items || []).map((it) => ({ id: it.id }))
				};
			}
			return {
				...base,
				items: (b.items || []).map((it) => {
					const r = splitReps(it.reps);
					return { id: it.id, exercise: it.exercise, sets: str(it.sets ?? 1), repsFrom: r.from, repsTo: r.to, rest: str(it.rest ?? 0), group: it.group || '', hold: b.type === 'stretch' ? str(it.hold) : '', side: !!it.side };
				})
			};
		})
	};
}

/** Formular → { name, kind, blocks } im Format 2 (Supersätze normalisiert, Minuten geschätzt; `exercises` liefert die Erfassungsart). */
export function fromForm(form, exercises = null) {
	const est = { tracking: exercises ? trackingLookup(exercises) : null };
	return {
		name: form.name.trim(),
		kind: form.kind,
		blocks: form.blocks.map((b) => {
			const base = { id: b.id, type: b.type, name: b.name.trim(), hint: b.hint.trim(), optional: !!b.optional };
			let block;
			if (b.type === 'cardio') {
				const seconds = Math.round(num(b.minutes) * 60) || 0;
				const d = cardioDetails(b.activity, { speed_kmh: b.speed_kmh, incline_pct: b.incline_pct, watts: b.watts });
				block = {
					...base,
					cardio: { role: b.role, zone2: !!b.zone2, activity: b.activity || '', watts: d.watts || 0, speed_kmh: d.speed_kmh || 0, incline_pct: d.incline_pct || 0 },
					items: b.items.map((it) => ({ id: it.id, exercise: cardioExercise(b.role), seconds }))
				};
			} else {
				const items = b.type === 'sets' ? normalizeGroups(b.items) : b.items;
				block = {
					...base,
					items: items.map((it) => {
						const o = { id: it.id, exercise: it.exercise };
						if (b.type === 'sets' && it.group) o.group = it.group;
						o.sets = int(it.sets);
						if (b.type === 'stretch') {
							o.hold = int(it.hold);
							o.side = !!it.side;
						} else o.reps = repsText(it.repsFrom, it.repsTo);
						if (b.type === 'sets' && restOf(it) > 0) o.rest = int(it.rest);
						return o;
					})
				};
			}
			return { ...block, minutes: estimateMinutes(block, est) };
		})
	};
}

const isInt = (v) => /^\d+$/.test(String(v ?? '').trim());
const between = (v, a, b) => isInt(v) && int(v) >= a && int(v) <= b;
const decBetween = (v, a, b) => Number.isFinite(num(v)) && num(v) >= a && num(v) <= b;
const INTENSITY = { watts: [1, 1000, '1–1000\u00a0W'], speed_kmh: [0, 30, '0–30\u00a0km/h'], incline_pct: [0, 30, '0–30\u00a0%'] };

export const NAME_EMPTY = 'Gib der Routine einen Namen.';
export const NAME_LONG = 'Höchstens 60 Zeichen.';

/** Fehlertexte nach Pfad, z. B. { 'blocks.2.items.1.repsFrom': '1–99' }; leer = gültig. */
export function validateRoutine(form, exercises) {
	const err = {};
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const name = form.name.trim();
	if (!name) err.name = NAME_EMPTY;
	else if (name.length > 60) err.name = NAME_LONG;
	if (!KINDS.includes(form.kind)) err.kind = 'Kraft oder Ausdauer';
	let content = 0;
	form.blocks.forEach((b, bi) => {
		const p = `blocks.${bi}`;
		if (!BLOCK_TYPES.includes(b.type)) err[`${p}.type`] = 'Unbekannter Block';
		const bn = b.name.trim();
		if (!bn) err[`${p}.name`] = 'Gib dem Block einen Namen.';
		else if (bn.length > 60) err[`${p}.name`] = NAME_LONG;
		if (b.hint.trim().length > 300) err[`${p}.hint`] = 'Höchstens 300 Zeichen.';
		if (b.type === 'cardio') {
			if (b.items.length !== 1) err[`${p}.items`] = 'Genau ein Ausdauer-Teil';
			else content++;
			if (!between(b.minutes, 1, 180)) err[`${p}.minutes`] = '1–180\u00a0min';
			if (!ROLE_KEYS.includes(b.role)) err[`${p}.role`] = 'Aufwärmen, Ausdauer oder Cool-down wählen';
			if (b.activity && !ACTIVITIES.some((a) => a.key === b.activity)) err[`${p}.activity`] = 'Gerät wählen';
			for (const f of presetFields(b.activity)) {
				const [lo, hi, text] = INTENSITY[f];
				if (String(b[f] ?? '').trim() !== '' && !decBetween(b[f], lo, hi)) err[`${p}.${f}`] = text;
			}
			return;
		}
		if (b.items.length) content++;
		b.items.forEach((it, ii) => {
			const q = `${p}.items.${ii}`;
			const ex = byKey[it.exercise];
			if (!ex) err[`${q}.exercise`] = 'Übung wählen';
			if (!between(it.sets, 1, 10)) err[`${q}.sets`] = '1–10';
			if (b.type === 'stretch') {
				if (!between(it.hold, 5, 600)) err[`${q}.hold`] = '5–600\u00a0s';
				return;
			}
			const [lo, hi] = ex && trackingOf(ex) === 'time' ? [5, 600] : [1, 99];
			if (!between(it.repsFrom, lo, hi)) err[`${q}.repsFrom`] = `${lo}–${hi}`;
			if (String(it.repsTo).trim() !== '' && (!between(it.repsTo, lo, hi) || int(it.repsTo) < int(it.repsFrom))) err[`${q}.repsTo`] = `ab „von“ bis ${hi}`;
			if (b.type === 'sets' && String(it.rest).trim() !== '' && !between(it.rest, 0, 600)) err[`${q}.rest`] = '0–600\u00a0s';
		});
	});
	if (!content) err.blocks = 'Mindestens ein Block mit Inhalt';
	return err;
}

// ---------- Neue Blöcke und Zeilen (Formular) ----------

export const NEW_BLOCKS = [
	{ key: 'warm', label: 'Aufwärmen', hint: 'Ausdauer, 10\u00a0min' },
	{ key: 'zone2', label: 'Ausdauer', hint: '20\u00a0min, locker im Sprechtempo' },
	{ key: 'cool', label: 'Cool-down', hint: 'Ausdauer, 5\u00a0min' },
	{ key: 'sets', label: 'Übungen', hint: 'Sätze & Supersätze' },
	{ key: 'check', label: 'Checkliste', hint: 'Mobilität, Vorbereitung' },
	{ key: 'stretch', label: 'Dehnen', hint: 'Halten in Sekunden' }
];
const CARDIO_NEW = { warm: ['warm', false, '10'], zone2: ['main', true, '20'], cool: ['cool', false, '5'] };

/** Leerer Formular-Block für eine Kachel aus NEW_BLOCKS. */
export function newBlock(key) {
	const base = { id: newId('b', 5), hint: '', optional: false };
	if (CARDIO_NEW[key]) {
		const [role, zone2, minutes] = CARDIO_NEW[key];
		return { ...base, type: 'cardio', name: roleName(role), nameAuto: true, role, zone2, activity: '', minutes, speed_kmh: '', incline_pct: '', watts: '', items: [{ id: newId('i', 6) }] };
	}
	return { ...base, type: key, name: NEW_BLOCKS.find((b) => b.key === key)?.label || 'Übungen', items: [] };
}

/** Neue Zeile: übernimmt Sätze, Wdh und Pause der vorigen Zeile (gleiche Erfassung), sonst Standardwerte. */
export function newItem(type, exercise, prev = null, exercises = []) {
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const time = trackingOf(byKey[exercise]) === 'time';
	const base = { id: newId('i', 6), exercise, group: '', hold: '', side: false };
	if (type === 'stretch') return { ...base, sets: prev?.sets || '1', repsFrom: '', repsTo: '', rest: '0', hold: prev?.hold || '30', side: prev ? !!prev.side : false };
	if (type === 'check') return { ...base, sets: '1', repsFrom: time ? '30' : '15', repsTo: '', rest: '0' };
	if (prev && (trackingOf(byKey[prev.exercise]) === 'time') === time) return { ...base, sets: prev.sets, repsFrom: prev.repsFrom, repsTo: prev.repsTo, rest: prev.rest };
	const d = defaultTarget(time ? 'time' : '');
	return { ...base, sets: '3', repsFrom: d.from, repsTo: d.to, rest: '90' };
}

// ---------- Startpunkte ----------

const globalTpl = (templates, key) => templates.find((t) => !t.user && t.key === key);

/** Auswahl „Starten mit“ für eine neue Routine. */
export function starterOptions(templates, own = []) {
	const gk = globalTpl(templates, 'gk');
	const ph = (k) => (gk?.phases || []).find((p) => p.key === k);
	// Ausdauer = alle Cardio-Blöcke der Kopie (ein Topf, 7. 12. 2026): Aufwärmen + Zone 2 der Phase
	const label = (title, p) => (p ? `${title} (${p.sets} Sätze, Ausdauer ${Math.round(cardioMinutes(fromLegacy(gk, p.key, [])))}\u00a0min)` : title);
	// L-S09 (G): oben „Leer“, die Kopie der ersten eigenen Kraft-Routine und der Vorschlag A/B (zwei Routinen),
	// alles Übrige unter „Weitere Startpunkte“ (`more`). A/B kommt aus dem Planvorschlag (suggest.js: starterAB).
	const kraftCopy = own.find((r) => r.kind === 'kraft');
	const out = [{ key: 'empty', label: 'Leer' }];
	if (kraftCopy) out.push({ key: `copy:${kraftCopy.id}`, label: `Kopie von ${routineLabel(kraftCopy.name)}` });
	out.push({ key: 'ab', label: 'Vorschlag: Ganzkörper A/B (2 Routinen)', hint: 'Zwei verschiedene Kraft-Einheiten, jeder Muskel 2× pro Woche' });
	if (gk) out.push({ key: 'einstieg', label: label('Standard Kraft – Einstieg', ph('a')), more: true }, { key: 'aufbau', label: label('Standard Kraft – Aufbau', ph('b')), more: true });
	if (globalTpl(templates, 'mi')) out.push({ key: 'ausdauer', label: 'Standard Ausdauer', more: true });
	for (const r of own) if (r !== kraftCopy) out.push({ key: `copy:${r.id}`, label: `Kopie von ${routineLabel(r.name)}`, more: true });
	return out;
}

/** { kind, blocks } für einen Startpunkt aus starterOptions. */
export function starterRoutine(start, templates, exercises) {
	const from = (t, phase) => ({ kind: t.kind, blocks: plainClone(fromLegacy(t, phase, exercises).blocks) });
	if (start === 'einstieg' || start === 'aufbau') return from(globalTpl(templates, 'gk'), start === 'einstieg' ? 'a' : 'b');
	if (start === 'ausdauer') return from(globalTpl(templates, 'mi'), 'a');
	if (start?.startsWith('copy:')) {
		const src = templates.find((t) => t.id === start.slice(5));
		if (src) return from(src, 'a');
	}
	return { kind: 'kraft', blocks: [] };
}

// ---------- Speichern (nur online) ----------

const uidOrThrow = () => {
	const uid = pb.authStore.record?.id;
	if (!uid) throw new Error('Nicht angemeldet');
	return uid;
};
export const routineKey = (uid) => `${newId('r', 8)}.u.${uid}`;
const nextSort = (own) => own.reduce((m, r) => Math.max(m, Number(r.sort) || 0), 0) + 1;

/** ID im Editor für eine Routine, die erst beim ersten Speichern angelegt wird (Startpunkt „Leer“). */
export const NEW_ROUTINE = 'neu';
/** Leeres Formular für eine neue Routine. */
export const emptyForm = (name = '', kind = 'kraft') => toForm({ name, kind, blocks: [] });

/**
 * Neue Routine anlegen; `own` = vorhandene eigene Routinen (für die Reihenfolge). `blocks` darf nicht
 * leer sein: Das Feld ist in PocketBase Pflicht, ein leeres Array gilt dort als leer (400).
 */
export async function createRoutine({ name, kind, blocks }, own = []) {
	if (!Array.isArray(blocks) || !blocks.length) throw new Error('Routine ohne Block');
	const uid = uidOrThrow();
	return createWithKey('templates', () => routineKey(uid), { name: name.trim().slice(0, 60), kind, sort: nextSort(own), user: uid, phases: [], blocks: assignBlockIds(blocks), format: ROUTINE_FORMAT, archived: false });
}

/**
 * Mehrere Routinen nacheinander anlegen (Startpunkt Ganzkörper A/B). Scheitert eine, werden die schon angelegten
 * wieder archiviert, damit kein halbes Paar stehen bleibt; der Fehler geht weiter, `e.partial` nennt
 * die Routinen, deren Archivieren auch scheiterte (bleiben sichtbar).
 */
export async function createRoutines(list, own = []) {
	const done = [];
	try {
		for (const r of list) done.push(await createRoutine(r, [...own, ...done]));
		return done;
	} catch (e) {
		const kept = await Promise.all(done.map((r) => archiveRoutine(r).then(() => null, () => r)));
		e.partial = kept.filter(Boolean);
		throw e;
	}
}

/** Formular speichern: eigene Routine aktualisieren, sonst neu anlegen; `restore` holt eine gelöschte zurück. */
export function saveRoutine(routine, form, own = [], exercises = null, { restore = false } = {}) {
	const data = fromForm(form, exercises);
	if (routine?.id && routine.user) {
		uidOrThrow();
		return pb.collection('templates').update(routine.id, { name: data.name, kind: data.kind, blocks: assignBlockIds(data.blocks), format: ROUTINE_FORMAT, ...(restore ? { archived: false } : {}) });
	}
	return createRoutine(data, own);
}

// Tiefe Kopie über JSON statt structuredClone: Routinen aus `$state` sind Proxys, die structuredClone ablehnt
// („DataCloneError“, L-S03). Blöcke sind reines JSON.
const plainClone = (v) => JSON.parse(JSON.stringify(v));
export const copyRoutine = (r, own = [], exercises = []) => createRoutine({ name: `${r.name} (Kopie)`, kind: r.kind, blocks: plainClone(fromLegacy(r, 'a', exercises).blocks) }, own);
export const archiveRoutine = (r) => pb.collection('templates').update(r.id, { archived: true, format: ROUTINE_FORMAT });
export const restoreRoutine = (r) => pb.collection('templates').update(r.id, { archived: false, format: ROUTINE_FORMAT });
export const renameRoutine = (r, name) => pb.collection('templates').update(r.id, { name: name.trim().slice(0, 60), format: ROUTINE_FORMAT });

/** Reihenfolge der Routinenliste speichern (nur geänderte). */
export async function saveRoutineOrder(list) {
	const changed = list.map((r, i) => ({ r, sort: i + 1 })).filter(({ r, sort }) => r.sort !== sort);
	await Promise.all(changed.map(({ r, sort }) => pb.collection('templates').update(r.id, { sort, format: ROUTINE_FORMAT })));
	return changed.length;
}

/**
 * Konto ohne Routinen (neu nach dem Deployment): Kraft- und Ausdauer-Routine aus den Standardvorlagen
 * (Phase a) anlegen. Eigene Kopien im Format 1, die ein alter Client geschrieben hat, werden mit
 * `phase` umgewandelt. Ein vergebener Schlüssel heißt: ein anderes Gerät war schneller → `conflict`,
 * der Aufrufer lädt den Katalog neu. Ohne Netz wirft es.
 * `create` (Einfach E7): false = nur umwandeln, nichts anlegen (neue Konten bekommen den Standardplan nie still).
 * `force` = Standardplan als ausdrückliche Wahl im Onboarding: zählt nur aktive Routinen (nach einem Rückgängig
 * liegen archivierte Kopien mit dem Schlüssel), ein vergebener Schlüssel bekommt einen neuen Zufallsteil.
 */
export async function ensureRoutines(catalog, { phase = 'a', create = true, force = false } = {}) {
	const res = { created: [], converted: [], conflict: false };
	const uid = pb.authStore.record?.id;
	if (!uid) return res;
	const own = catalog.templates.filter((t) => t.user === uid);
	const hadRoutines = own.some((t) => t.format === ROUTINE_FORMAT && (!force || !t.archived));
	for (const t of own) {
		if (t.format === ROUTINE_FORMAT) continue;
		const blocks = fromLegacy(t, phase, catalog.exercises).blocks;
		res.converted.push(await pb.collection('templates').update(t.id, { blocks, format: ROUTINE_FORMAT }));
	}
	if (hadRoutines || !(create || force)) return res;
	for (const base of ['gk', 'mi']) {
		const src = globalTpl(catalog.templates, base);
		const key = ownKey(base, uid);
		if (!src) continue;
		const taken = own.some((t) => t.key === key);
		if (taken && !force) continue;
		const data = { name: src.name, kind: src.kind, blocks: fromLegacy(src, 'a', catalog.exercises).blocks };
		try {
			res.created.push(
				taken
					? await createRoutine(data, [...own.filter((t) => !t.archived), ...res.created])
					: await pb.collection('templates').create({
							key, name: src.name, kind: src.kind, sort: src.sort || 0, user: uid, phases: src.phases || [],
							blocks: data.blocks, format: ROUTINE_FORMAT, archived: false
						})
			);
		} catch (e) {
			e.created = res.created; // Standardplan als Wahl: der Aufrufer archiviert schon Angelegtes
			if (!uniqueKeyError(e) || force) throw e;
			res.conflict = true;
			return res;
		}
	}
	return res;
}

// ---------- Entwurf (lokal je Routine) ----------

const DRAFT = 'tl-routine-draft:';

export function readDraft(id) {
	try {
		const d = JSON.parse(localStorage.getItem(DRAFT + id));
		return d && d.form ? d : null;
	} catch {
		return null;
	}
}
/** `base` = updated der Routine beim Öffnen; erkennt später Änderungen von einem anderen Gerät. */
export function writeDraft(id, base, form, at = new Date().toISOString()) {
	try {
		localStorage.setItem(DRAFT + id, JSON.stringify({ base: base || '', form, at }));
	} catch { /* voll oder gesperrt */ }
}
export function clearDraft(id) {
	try {
		localStorage.removeItem(DRAFT + id);
	} catch { /* gesperrt */ }
}
export const hasDraft = (id) => !!readDraft(id);
/** Serverstand neuer als der Stand, auf dem der Entwurf aufbaut. */
export const draftConflict = (draft, routine) => !!draft && !!routine?.updated && String(routine.updated) > String(draft.base);
