import { pb } from './pb.js';
import { ROUTINE_FORMAT, fromLegacy, ownKey } from './data.js';
import { ACTIVITIES, activityFields, cardioDetails } from './cardio.js';
import { newId, trackingOf, createWithKey, defaultTarget } from './exercises.js';
import { move } from './reorder.js';

// Routinen (templates im Format 2): Formularmodell ↔ Routine, Prüfung, Blöcke und Supersätze
// bearbeiten, Speichern/Kopieren/Archivieren (nur online), Standard-Routinen für neue Konten und
// ein lokaler Entwurf je Routine. Jedes Update sendet `format: 2`, sonst lehnt die API-Regel es ab
// (so kann der alte Plan-Editor keine Routine überschreiben); gelöscht wird nie, nur archiviert.

export { fromLegacy, newId, ROUTINE_FORMAT };

export const BLOCK_TYPES = ['cardio', 'sets', 'check', 'stretch'];
export const ROLES = [
	{ key: 'warm', label: 'Aufwärmen' },
	{ key: 'main', label: 'Hauptteil' },
	{ key: 'cool', label: 'Cool-down' }
];
const ROLE_KEYS = ROLES.map((r) => r.key);
const KINDS = ['kraft', 'ausdauer'];

/** Name eines Cardio-Blocks, solange er nicht von Hand geändert wurde. */
export const roleName = (role, zone2) => (role === 'warm' ? 'Aufwärmen' : role === 'cool' ? 'Cool-down' : zone2 ? 'Zone 2' : 'Cardio');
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

/**
 * Geschätzte Sekunden eines Blocks (Routine oder aufgelöster Plan): Cardio = Dauer; Übungen = Sätze ×
 * (45 s + Pause), im Supersatz eine Pause je Runde; Checkliste 40 s je Item; Dehnen Sätze × Halten
 * (je Seite doppelt). Das Zeitbudget rechnet damit, damit Einsparungen nicht im Runden verschwinden.
 */
export function blockSeconds(b) {
	const items = b.items || [];
	let sec = 0;
	if (b.type === 'cardio') sec = items.reduce((a, it) => a + (num(it.seconds) || 0), 0);
	else if (b.type === 'check') sec = items.length * 40;
	else if (b.type === 'stretch') sec = items.reduce((a, it) => a + int(it.sets) * int(it.hold) * (it.side ? 2 : 1), 0);
	else {
		for (const run of runs(items)) {
			const group = run.map((i) => items[i]);
			const rounds = Math.max(...group.map((it) => int(it.sets)));
			sec += group.reduce((a, it) => a + int(it.sets) * 45, 0) + (group.length > 1 ? rounds * restOf(group.at(-1)) : int(group[0].sets) * restOf(group[0]));
		}
	}
	return sec;
}

/** Geschätzte Minuten eines Blocks (für Kacheln und alte Clients): gerundet, mindestens 1. */
export const estimateMinutes = (b) => Math.max(1, Math.round(blockSeconds(b) / 60));

const blocksOf = (r) => (Array.isArray(r) ? r : r?.blocks || []);

/** Zone-2-Minuten einer Routine: alle Cardio-Blöcke mit „Zählt als Zone 2“, auch weglassbare. */
export const zone2Minutes = (r) =>
	blocksOf(r)
		.filter((b) => b.type === 'cardio' && b.cardio?.zone2)
		.reduce((a, b) => a + (b.items || []).reduce((s, it) => s + (Number(it.seconds) || 0) / 60, 0), 0);

/** „Zählt als“ beim Anlegen: mit Übungsblock (oder leer) Krafttag, sonst Ausdauertag. */
export const deriveKind = (blocks) => (!blocks.length || blocks.some((b) => b.type === 'sets') ? 'kraft' : 'ausdauer');

/** Kopfzeile/Kacheln: Minuten, Sätze (Übungsblöcke), Blöcke. */
export function routineStats(r) {
	const blocks = blocksOf(r);
	return {
		minutes: blocks.reduce((a, b) => a + (Number(b.minutes) || 0), 0),
		sets: blocks.filter((b) => b.type === 'sets').reduce((a, b) => a + b.items.reduce((s, it) => s + (Number(it.sets) || 0), 0), 0),
		blocks: blocks.length
	};
}

// ---------- Block-IDs ----------

const LEGACY_IDS = ['warm', 'cardio', 'prep', 'kraft'];
function legacyId(b) {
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
					nameAuto: base.name === roleName(role, zone2),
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

/** Formular → { name, kind, blocks } im Format 2 (Supersätze normalisiert, Minuten geschätzt). */
export function fromForm(form) {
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
			return { ...block, minutes: estimateMinutes(block) };
		})
	};
}

const isInt = (v) => /^\d+$/.test(String(v ?? '').trim());
const between = (v, a, b) => isInt(v) && int(v) >= a && int(v) <= b;
const decBetween = (v, a, b) => Number.isFinite(num(v)) && num(v) >= a && num(v) <= b;
const INTENSITY = { watts: [1, 1000, '1–1000 W'], speed_kmh: [0, 30, '0–30 km/h'], incline_pct: [0, 30, '0–30 %'] };

/** Fehlertexte nach Pfad, z. B. { 'blocks.2.items.1.repsFrom': '1–99' }; leer = gültig. */
export function validateRoutine(form, exercises) {
	const err = {};
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const name = form.name.trim();
	if (!name || name.length > 60) err.name = '1–60 Zeichen';
	if (!KINDS.includes(form.kind)) err.kind = 'Krafttag oder Ausdauertag';
	let content = 0;
	form.blocks.forEach((b, bi) => {
		const p = `blocks.${bi}`;
		if (!BLOCK_TYPES.includes(b.type)) err[`${p}.type`] = 'Unbekannter Block';
		const bn = b.name.trim();
		if (!bn || bn.length > 60) err[`${p}.name`] = '1–60 Zeichen';
		if (b.hint.trim().length > 300) err[`${p}.hint`] = 'Höchstens 300 Zeichen';
		if (b.type === 'cardio') {
			if (b.items.length !== 1) err[`${p}.items`] = 'Genau ein Cardio-Teil';
			else content++;
			if (!between(b.minutes, 1, 180)) err[`${p}.minutes`] = '1–180 min';
			if (!ROLE_KEYS.includes(b.role)) err[`${p}.role`] = 'Rolle wählen';
			if (b.activity && !ACTIVITIES.some((a) => a.key === b.activity)) err[`${p}.activity`] = 'Aktivität wählen';
			for (const f of activityFields(b.activity)) {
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
				if (!between(it.hold, 5, 600)) err[`${q}.hold`] = '5–600 s';
				return;
			}
			const [lo, hi] = ex && trackingOf(ex) === 'time' ? [5, 600] : [1, 99];
			if (!between(it.repsFrom, lo, hi)) err[`${q}.repsFrom`] = `${lo}–${hi}`;
			if (String(it.repsTo).trim() !== '' && (!between(it.repsTo, lo, hi) || int(it.repsTo) < int(it.repsFrom))) err[`${q}.repsTo`] = `ab „von“ bis ${hi}`;
			if (b.type === 'sets' && String(it.rest).trim() !== '' && !between(it.rest, 0, 600)) err[`${q}.rest`] = '0–600 s';
		});
	});
	if (!content) err.blocks = 'Mindestens ein Block mit Inhalt';
	return err;
}

// ---------- Neue Blöcke und Zeilen (Formular) ----------

export const NEW_BLOCKS = [
	{ key: 'warm', label: 'Aufwärmen', hint: 'Cardio, 10 min' },
	{ key: 'zone2', label: 'Zone 2', hint: 'Cardio, 20 min, zählt als Zone 2' },
	{ key: 'cool', label: 'Cool-down', hint: 'Cardio, 5 min' },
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
		return { ...base, type: 'cardio', name: roleName(role, zone2), nameAuto: true, role, zone2, activity: '', minutes, speed_kmh: '', incline_pct: '', watts: '', items: [{ id: newId('i', 6) }] };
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
	const label = (title, p) => (p ? `${title} (${p.sets} Sätze, Zone 2 ${p.cardio_min} min)` : title);
	const out = [{ key: 'empty', label: 'Leer' }];
	if (gk) out.push({ key: 'einstieg', label: label('Standard Krafttag – Einstieg', ph('a')) }, { key: 'aufbau', label: label('Standard Krafttag – Aufbau', ph('b')) });
	if (gk) out.push({ key: 'ab', label: 'Ganzkörper A/B (2 Routinen)', hint: 'Zwei verschiedene Krafttage, jeder Muskel 2× pro Woche' });
	if (globalTpl(templates, 'mi')) out.push({ key: 'ausdauer', label: 'Standard Ausdauertag' });
	for (const r of own) out.push({ key: `copy:${r.id}`, label: `Kopie von ${r.name}` });
	return out;
}

/** { kind, blocks } für einen Startpunkt aus starterOptions. */
export function starterRoutine(start, templates, exercises) {
	const from = (t, phase) => ({ kind: t.kind, blocks: structuredClone(fromLegacy(t, phase, exercises).blocks) });
	if (start === 'einstieg' || start === 'aufbau') return from(globalTpl(templates, 'gk'), start === 'einstieg' ? 'a' : 'b');
	if (start === 'ausdauer') return from(globalTpl(templates, 'mi'), 'a');
	if (start?.startsWith('copy:')) {
		const src = templates.find((t) => t.id === start.slice(5));
		if (src) return from(src, 'a');
	}
	return { kind: 'kraft', blocks: [] };
}

// ---------- Startvorlage Ganzkörper A/B ----------

// Zwei verschiedene Krafttage nach dem Trainer-Bericht (Abschnitt 6); die Übungsauswahl ist
// allgemeines Trainingswissen, nicht fachlich geprüft. Bewusst nur im Client und nicht als Vorlage in
// der DB, damit alte Clients nichts davon sehen. Eine spätere Vorschlagslogik kann `starterAB` durch
// eine Funktion mit derselben Rückgabe ersetzen. Je Supersatz: [[Übung, Sätze, Wdh bzw. Sekunden], …], Pause.
const AB_DAYS = [
	{
		name: 'Ganzkörper A · Knie',
		hint: 'Knie-Schwerpunkt, Maschinen, etwas schwerer. Sätze mit 1–3 Wdh Reserve beenden.',
		groups: [
			[[['bp', 3, '8–12'], ['lz', 3, '10–12']], 90],
			[[['br', 3, '10–12'], ['ru', 3, '10–12']], 75],
			[[['hy', 2, '12–15'], ['plk', 2, '30–45']], 60],
			[[['tr', 3, '12–15'], ['bi', 3, '12–15']], 60]
		]
	},
	{
		name: 'Ganzkörper B · Hüfte',
		hint: 'Hüft- und Rücken-Schwerpunkt, andere Geräte. Bird-Dog: 8 je Seite. Sätze mit 1–3 Wdh Reserve beenden.',
		groups: [
			[[['gs', 3, '12–15'], ['rmb', 3, '10–12']], 90],
			[[['bpk', 3, '12–15'], ['lzk', 3, '12–15']], 75],
			[[['hy', 3, '12–15'], ['bd', 2, '8']], 60],
			[[['trm', 2, '12–15'], ['kc', 2, '12–15']], 60]
		]
	}
];
/** Namen der beiden Routinen aus `starterAB` (fest, später umbenennbar). */
export const AB_NAMES = AB_DAYS.map((d) => d.name);

/**
 * Startvorlage „Ganzkörper A/B“: [{ name, kind: 'kraft', blocks }, …] für Tag A und B. Grundlage ist je
 * Tag der Standard-Krafttag „Aufbau“ (Aufwärmen, Schulter-Vorbereitung, Zone 2); nur der Übungsblock
 * wird ersetzt. Übungen, die im Katalog fehlen oder archiviert sind, fallen weg (ein Supersatz mit nur
 * noch einer Übung wird zur Einzelübung mit der Pause). Ohne Standardvorlage: [].
 */
export function starterAB(templates, exercises) {
	if (!globalTpl(templates, 'gk')) return [];
	const usable = new Set(exercises.filter((e) => !e.archived).map((e) => e.key));
	return AB_DAYS.map((day) => {
		const items = day.groups.flatMap(([pairs, rest], g) => {
			const run = pairs.filter(([key]) => usable.has(key)).map(([exercise, sets, reps]) => ({ id: newId('i', 6), exercise, group: letter(g), sets, reps, rest: 0 }));
			if (run.length) run.at(-1).rest = rest;
			return run;
		});
		const block = (b) => {
			const out = { ...b, hint: day.hint, items: normalizeGroups(items).map(({ group, rest, ...it }) => ({ id: it.id, exercise: it.exercise, ...(group ? { group } : {}), sets: it.sets, reps: it.reps, ...(rest > 0 ? { rest } : {}) })) };
			return { ...out, minutes: estimateMinutes(out) };
		};
		const base = starterRoutine('aufbau', templates, exercises).blocks;
		const blocks = base.flatMap((b) => (b.type !== 'sets' ? [b] : items.length ? [block(b)] : []));
		return { name: day.name, kind: 'kraft', blocks: assignBlockIds(blocks) };
	});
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
 * Mehrere Routinen nacheinander anlegen (Ganzkörper A/B). Scheitert eine, werden die schon angelegten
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

/** Formular speichern: eigene Routine aktualisieren, sonst neu anlegen. */
export function saveRoutine(routine, form, own = []) {
	const data = fromForm(form);
	if (routine?.id && routine.user) {
		uidOrThrow();
		return pb.collection('templates').update(routine.id, { name: data.name, kind: data.kind, blocks: assignBlockIds(data.blocks), format: ROUTINE_FORMAT });
	}
	return createRoutine(data, own);
}

export const copyRoutine = (r, own = [], exercises = []) => createRoutine({ name: `${r.name} (Kopie)`, kind: r.kind, blocks: structuredClone(fromLegacy(r, 'a', exercises).blocks) }, own);
export const archiveRoutine = (r) => pb.collection('templates').update(r.id, { archived: true, format: ROUTINE_FORMAT });
export const restoreRoutine = (r) => pb.collection('templates').update(r.id, { archived: false, format: ROUTINE_FORMAT });
export const renameRoutine = (r, name) => pb.collection('templates').update(r.id, { name: name.trim().slice(0, 60), format: ROUTINE_FORMAT });

/** Reihenfolge der Routinenliste speichern (nur geänderte). */
export async function saveRoutineOrder(list) {
	const changed = list.map((r, i) => ({ r, sort: i + 1 })).filter(({ r, sort }) => r.sort !== sort);
	await Promise.all(changed.map(({ r, sort }) => pb.collection('templates').update(r.id, { sort, format: ROUTINE_FORMAT })));
	return changed.length;
}

const uniqueKeyError = (e) => e?.status === 400 && !!e?.response?.data?.key;

/**
 * Konto ohne Routinen (neu nach dem Deployment): Kraft- und Ausdauer-Routine aus den Standardvorlagen
 * (Phase a) anlegen. Eigene Kopien im Format 1, die ein alter Client geschrieben hat, werden mit
 * `phase` umgewandelt. Ein vergebener Schlüssel heißt: ein anderes Gerät war schneller → `conflict`,
 * der Aufrufer lädt den Katalog neu. Ohne Netz wirft es.
 */
export async function ensureRoutines(catalog, { phase = 'a' } = {}) {
	const res = { created: [], converted: [], conflict: false };
	const uid = pb.authStore.record?.id;
	if (!uid) return res;
	const own = catalog.templates.filter((t) => t.user === uid);
	const hadRoutines = own.some((t) => t.format === ROUTINE_FORMAT);
	for (const t of own) {
		if (t.format === ROUTINE_FORMAT) continue;
		const blocks = fromLegacy(t, phase, catalog.exercises).blocks;
		res.converted.push(await pb.collection('templates').update(t.id, { blocks, format: ROUTINE_FORMAT }));
	}
	if (hadRoutines) return res;
	for (const base of ['gk', 'mi']) {
		const src = globalTpl(catalog.templates, base);
		const key = ownKey(base, uid);
		if (!src || own.some((t) => t.key === key)) continue;
		try {
			res.created.push(
				await pb.collection('templates').create({
					key, name: src.name, kind: src.kind, sort: src.sort || 0, user: uid, phases: src.phases || [],
					blocks: fromLegacy(src, 'a', catalog.exercises).blocks, format: ROUTINE_FORMAT, archived: false
				})
			);
		} catch (e) {
			if (!uniqueKeyError(e)) throw e;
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
