import { activityFields } from './cardio.js';
import { serverDate } from './dates.js';

// Cardio-Teile einer Einheit: jeder Timer (Cardio-Block, weitere Geräte) ist ein eigener Teil mit
// Aktivität, frei einstellbarer Dauer und optionalen Details. Rolle und „Zone 2“ kommen aus den
// Cardio-Vorgaben des Blocks (Format 2); ohne sie gilt die alte Regel über die Block-ID (warm/cardio).
// Weitere Geräte hängt der Nutzer an einen Zone-2-Block (s.extra, IDs „<block>-x-<n>“), Dauer-Änderungen
// liegen in s.dur (Item-ID → s).

export const EXTRA_SECONDS = 15 * 60;
export const MIN_SECONDS = 60;
export const MAX_SECONDS = 180 * 60;
export const CARDIO_BLOCK = 'cardio';

const isCardio = (b) => b.type === 'cardio' || (b.items || []).some((it) => it.type === 'timer');
const isZone2 = (b) => (b.cardio ? !!b.cardio.zone2 : b.id !== 'warm');

/** cardio_logs.phase: „ausdauer“ = zählt als Zone 2, sonst „aufwaermen“. */
export const phaseOf = (item) => (item.cardio ? (item.cardio.zone2 ? 'ausdauer' : 'aufwaermen') : item.block === 'warm' ? 'aufwaermen' : 'ausdauer');
/** cardio_logs.role: warm | main | cool. */
export const roleOf = (item) => item.cardio?.role || (item.block === 'warm' ? 'warm' : 'main');

/** In der Einheit weglassbar. Ohne Angabe am Block (alte Daten): am Ausdauertag Aufwärmen und Vorbereitung. */
export function skippable(block, kind) {
	if (!block) return false;
	if (typeof block.optional === 'boolean') return block.optional;
	return kind === 'ausdauer' && (block.id === 'warm' || block.id === 'prep');
}

/** Weiteres Gerät an einem Block; übernimmt dessen Cardio-Vorgaben als Hauptteil. */
export function extraItem(id, block, seconds = EXTRA_SECONDS) {
	return {
		id, block: block?.id ?? CARDIO_BLOCK, key: 'z2', name: 'Weiteres Gerät', hint: '', type: 'timer', group: '', sets: 1, reps: '', rest: 0, seconds,
		tracking: '', hold: 0, side: false, cardio: block?.cardio ? { ...block.cardio, role: 'main' } : null, optional: !!block?.optional, extra: true
	};
}

const extraBlockId = (id) => id.slice(0, Math.max(0, id.lastIndexOf('-x-')));

/**
 * Weitere Geräte an ihren Block hängen. Gibt es den Block der ID nicht (alte „cardio-x-n“ einer Routine
 * ohne Block „cardio“), an den letzten Zone-2-Block; ohne Zone-2-Block entsteht einer am Ende, damit
 * das Gerät weiter als Zone 2 zählt.
 */
export function withExtras(blocks, extra = []) {
	if (!extra.length) return blocks;
	const fallback = blocks.filter(isCardio).findLast(isZone2) || null;
	const add = {};
	let created = null;
	for (const id of extra) {
		const target = blocks.find((b) => b.id === extraBlockId(id) && isCardio(b)) || fallback;
		if (target) {
			if (!add[target.id]) add[target.id] = [];
			add[target.id].push(extraItem(id, target));
		} else {
			if (!created) created = { id: CARDIO_BLOCK, name: 'Ausdauer', hint: '', type: 'cardio', optional: false, minutes: 0, cardio: { role: 'main', zone2: true, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 }, items: [] };
			created.items.push(extraItem(id, created));
		}
	}
	const out = blocks.map((b) => (add[b.id] ? { ...b, items: [...b.items, ...add[b.id]] } : b));
	return created ? [...out, created] : out;
}

/** Bezeichnung nach Rolle: Aufwärmen, Ausdauer (Hauptteil), Cool-down. */
export const roleLabel = (item) => {
	const role = roleOf(item);
	return role === 'warm' ? 'Aufwärmen' : role === 'cool' ? 'Cool-down' : 'Ausdauer';
};

/**
 * Teile in Plan-Reihenfolge: { id, block, phase, role, label, extra }. Mit `blocks` heißt ein Teil wie
 * sein Block („Ausdauer“, „Ausdauer · 2“ …), sonst nach Rolle („Aufwärmen“, „Ausdauer“, „Cool-down“).
 */
export function cardioSections(items, blocks = null) {
	const names = blocks ? Object.fromEntries(blocks.map((b) => [b.id, b.name])) : {};
	const n = {};
	return items
		.filter((it) => it.type === 'timer')
		.map((it) => {
			const phase = phaseOf(it);
			const base = names[it.block] || roleLabel(it);
			n[base] = (n[base] || 0) + 1;
			return { id: it.id, block: it.block, phase, role: roleOf(it), label: n[base] > 1 ? `${base} · ${n[base]}` : base, extra: !!it.extra };
		});
}

/**
 * Pulsfenster (Sekunden ab Start) für Cardio-Teile ohne Timer-Laufzeit, nach der Rolle: Aufwärmen
 * nacheinander ab Beginn, Cool-down nacheinander bis zum Ende, Hauptteile nacheinander direkt davor.
 * parts: [{ id, role, minutes }] in Plan-Reihenfolge; Teile ohne Minuten bekommen kein Fenster.
 */
export function partWindows(parts, totalSec) {
	const out = {};
	const list = parts.filter((p) => p.minutes > 0);
	let start = 0;
	for (const p of list.filter((x) => x.role === 'warm')) {
		out[p.id] = [start, start + p.minutes * 60];
		start += p.minutes * 60;
	}
	let end = totalSec;
	const cool = list.filter((x) => x.role === 'cool');
	const main = list.filter((x) => x.role !== 'warm' && x.role !== 'cool');
	for (const p of [...main, ...cool].reverse()) {
		out[p.id] = [Math.max(0, end - p.minutes * 60), end];
		end -= p.minutes * 60;
	}
	return out;
}

/**
 * ID für ein in der Einheit hinzugefügtes Gerät: „<block>-x-<n><drei Zeichen>“. Die Zeichen machen sie eindeutig, wenn
 * zwei Geräte ohne Netz je eines hinzufügen (vorher bekamen beide „…-x-1“ und das Zusammenführen hielt sie für
 * dasselbe; Code-Review Rest zu Paket C). Ältere IDs ohne Zeichen bleiben gültig.
 */
export function nextExtraId(extra = [], blockId = CARDIO_BLOCK, tag = extraTag()) {
	const prefix = `${blockId}-x-`;
	const max = extra.filter((id) => id.startsWith(prefix)).reduce((m, id) => Math.max(m, parseInt(id.slice(prefix.length), 10) || 0), 0);
	return `${prefix}${max + 1}${tag}`;
}
// Buchstaben ohne Ziffern: die Nummer davor bleibt lesbar
const extraTag = () => Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => 'abcdefghijklmnopqrstuvwxyz'[b % 26]).join('');

export const clampSeconds = (sec) => Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(sec)));

/**
 * Gelaufene Zeit eines Timers in Sekunden, auch über die Sollzeit `total` hinaus (höchstens MAX_SECONDS).
 * `t.left` ist die Restzeit beim letzten Start bzw. Halt und wird in der Überzeit negativ.
 */
export const timerRan = (t, total, now) => (t ? Math.max(0, Math.min(MAX_SECONDS, total - t.left + (t.since ? (now - t.since) / 1000 : 0))) : 0);
/** Überzeit in Sekunden (0 = Sollzeit noch nicht überschritten). */
export const timerOver = (t, total, now) => Math.max(0, timerRan(t, total, now) - total);
/** Rückfrage im Abschluss: gemessene und geplante Minuten, wenn der Timer mindestens eine Minute länger lief (G); sonst null. */
export function overQuestion(t, total, now) {
	if (timerOver(t, total, now) < 60) return null;
	return { ran: Math.round(timerRan(t, total, now) / 60), plan: Math.round(total / 60) };
}

const field = (v) => (Number(v) > 0 ? String(v).replace('.', ',') : '');

/**
 * Vorbelegung eines neuen Cardio-Teils (ein schon belegter Teil bleibt, das prüft der Aufrufer):
 * Aktivität und Intensität aus dem Block, sonst die zuletzt gewählte Aktivität (`tl-cardio-last`:
 * { warm, cardio }, Cool-down nutzt warm), sonst leer.
 */
export function partPrefill(item, last = {}) {
	const c = item.cardio || {};
	if (c.activity) {
		const f = activityFields(c.activity);
		return { device: c.activity, speed_kmh: f.includes('speed_kmh') ? field(c.speed_kmh) : '', incline_pct: f.includes('incline_pct') ? field(c.incline_pct) : '', watts: f.includes('watts') ? field(c.watts) : '' };
	}
	const device = roleOf(item) === 'main' ? last?.cardio : last?.warm;
	return { device: device || '', speed_kmh: '', incline_pct: '', watts: '' };
}

/** Letztes Gerät einer Rolle in Einheiten derselben Routine (Einträge aus tl-stats, neueste zuerst gesucht). */
export function lastDeviceOf(history, routineId, role) {
	if (!routineId) return null;
	const list = [...history].filter((e) => e.template === routineId).sort((a, b) => serverDate(b.started) - serverDate(a.started));
	for (const e of list) {
		const c = (e.cardio || []).find((x) => x.role === role && x.device);
		if (c) return { device: c.device, started: e.started };
	}
	return null;
}

/** Zuletzt genutztes Gerät einer Rolle in irgendeiner Einheit (cardio_logs über tl-stats); '' ohne. */
export function lastRoleDevice(history, role) {
	const list = [...history].sort((a, b) => serverDate(b.started) - serverDate(a.started));
	for (const e of list) {
		const c = (e.cardio || []).find((x) => x.role === role && x.device);
		if (c) return c.device;
	}
	return '';
}

/**
 * Gerät eines neuen Cardio-Teils (L-E18, gleiche Reihenfolge wie beim Nachtragen, L-V08): Vorgabe des Blocks, dann
 * das Gerät derselben Rolle aus der letzten Einheit dieser Routine, dann `tl-cardio-last`, sonst das zuletzt genutzte
 * Gerät dieser Rolle. → { device, from } (`from` = Beginn der Einheit, aus der das Gerät stammt, sonst '').
 */
export function prefillDevice(item, { routineId = '', history = [], last = {} } = {}) {
	const pre = partPrefill(item, last);
	if (item?.cardio?.activity) return { device: pre.device, from: '' };
	const role = roleOf(item);
	const prev = lastDeviceOf(history, routineId, role);
	if (prev) return { device: prev.device, from: prev.started };
	return { device: pre.device || lastRoleDevice(history, role), from: '' };
}

/** Ältere laufende Einheiten hatten Teile je Block ('warm', 'cardio'): auf den ersten Teil der Phase übertragen. */
export function migrateParts(parts, sections) {
	if (!parts || !('warm' in parts || 'cardio' in parts)) return parts;
	const out = {};
	for (const sec of sections) {
		const old = sec.phase === 'aufwaermen' ? parts.warm : parts.cardio;
		if (old && !Object.values(out).includes(old)) out[sec.id] = old;
	}
	return out;
}

/** Zuletzt gewählte Cardio-Aktivität je Rolle (`tl-cardio-last`: { warm, cardio }), {} ohne Speicher oder bei Fehlern. */
export function readCardioLast() {
	try {
		const v = JSON.parse(localStorage.getItem('tl-cardio-last'));
		return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	} catch {
		return {};
	}
}
