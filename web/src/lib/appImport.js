// „Einheiten übernehmen“ (Backlog L-Z17, 1. 1. 2027): CSV-Export von Strong bzw. Hevy lesen, Übungen zuordnen und als
// nachgetragene Einheiten aufbereiten. Rein bis auf nichts: kein Netz, kein Speicher (Hochladen: `appImportRun.js`).
// Die Datei wird nur auf dem Gerät gelesen. Grundlage sind Beschreibungen der Exportformate, keine echte Datei: Spalten
// werden deshalb über ihren Namen gefunden, Unbekanntes wird gezählt statt geraten.
import { LIMIT } from './edit.js';
import { normalizeSet, isWork, isWarmup } from './sets.js';
import { trackingOf } from './exercises.js';
import { loadRefOf, volumeFactor, setsVolume } from './loadRef.js';
import { serverDate, pad2 } from './dates.js';
import { importPrefix, appOf, isImported } from './importMark.js';
import { ALIASES, nameKey } from './appImportNames.js';

export const APPS = { strong: 'Strong', hevy: 'Hevy' };
const LB = 0.45359237;
const MILE_M = 1609.344;

/** Endung einer großen Einheit, die erst zum Teil am Server steht (`appImportRun.js`). */
export const PART = '-teil';
export const isPartial = (clientId) => isImported(clientId) && clientId.endsWith(PART);

/** Trennzeichen der Kopfzeile außerhalb von Anführungszeichen (Strong schreibt je nach Region „,“ oder „;“). */
function delimiterOf(text) {
	const head = text.slice(0, text.search(/\r|\n|$/)).replace(/"[^"]*"/g, '');
	return [',', ';', '\t'].map((d) => [d, head.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
}

/** CSV → Zeilen aus Feldern (RFC 4180: Anführungszeichen, verdoppelte Anführungszeichen, Umbrüche im Feld). */
export function parseCsv(raw) {
	const text = String(raw ?? '').replace(/^\uFEFF/, '');
	const sep = delimiterOf(text);
	const rows = [];
	let row = [], field = '', quoted = false;
	const endField = () => { row.push(field); field = ''; };
	const endRow = () => { endField(); if (row.some((f) => f.trim() !== '')) rows.push(row); row = []; };
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (quoted) {
			if (c !== '"') field += c;
			else if (text[i + 1] === '"') { field += '"'; i++; }
			else quoted = false;
		} else if (c === '"' && field.trim() === '') { quoted = true; field = ''; }
		else if (c === sep) endField();
		else if (c === '\n') endRow();
		else if (c !== '\r') field += c;
		else if (text[i + 1] !== '\n') endRow();
	}
	if (field !== '' || row.length) endRow();
	return rows;
}

/** „82,5“ und „82.5“, auch „1,234.5“ bzw. „1.234,5“ → Zahl; leer oder unlesbar → 0. */
export function csvNum(v) {
	let s = String(v ?? '').replace(/[\s\u00a0]/g, '');
	if (!s) return 0;
	const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
	if (comma >= 0 && dot >= 0) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
	else s = s.replace(',', '.');
	const n = Number(s);
	return Number.isFinite(n) ? n : 0;
}

const MONTHS = { jan: 1, jän: 1, feb: 2, mar: 3, mär: 3, mrz: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
/** Ortszeit beider Apps: „2026-03-02 07:05:00“, „6 Sep 2026, 18:00“, „6. Sept. 2026, 18:00“, „Sep 6, 2026, 6:00 PM“ → Date oder null. */
export function parseDate(v) {
	const s = String(v ?? '').replace(/[\u00a0\u202f]/g, ' ').trim();
	let m = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s);
	let p = m && { y: m[1], mo: m[2], d: m[3], h: m[4], mi: m[5], s: m[6] };
	if (!p) {
		m = /^(?:(\d{1,2})\.? ([^\d\s.,]+)\.?,?|([^\d\s.,]+)\.? (\d{1,2}),?) (\d{4}),?(?: (?:at|um))? (\d{1,2}):(\d{2})(?::(\d{2}))? ?([ap])?\.?m?\.?/i.exec(s);
		if (!m) return null;
		const mo = MONTHS[(m[2] || m[3]).toLowerCase().slice(0, 3)];
		if (!mo) return null;
		const pm = (m[9] || '').toLowerCase();
		p = { y: m[5], mo, d: m[1] || m[4], h: pm ? (Number(m[6]) % 12) + (pm === 'p' ? 12 : 0) : m[6], mi: m[7], s: m[8] };
	}
	const [y, mo, d, h, mi, sec] = [p.y, p.mo, p.d, p.h, p.mi, p.s || 0].map(Number);
	const out = new Date(y, mo - 1, d, h, mi, sec);
	return out.getMonth() === mo - 1 && out.getDate() === d && h < 24 && mi < 60 && sec < 62 ? out : null;
}

/** Dauer bei Strong: „3900“ (Sekunden), „1h 5m“, „58m“, „45s“, „1:05:00“ → Minuten (gerundet). */
export function parseDuration(v) {
	const s = String(v ?? '').trim().toLowerCase();
	if (!s) return 0;
	if (/^\d+([.,]\d+)?$/.test(s)) return Math.round(csvNum(s) / 60);
	const clock = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(s);
	if (clock) return clock[3] ? Number(clock[1]) * 60 + Number(clock[2]) : Number(clock[1]);
	const part = (re) => Number(re.exec(s)?.[1] || 0);
	return Math.round(part(/(\d+)\s*(?:h|std)/) * 60 + part(/(\d+)\s*m/) + part(/(\d+)\s*s(?:ec|ek)?\b/) / 60);
}

const STRONG_TYPE = { w: 'warmup', d: 'drop', f: 'failure' };
const HEVY_TYPE = { warmup: 'warmup', warm_up: 'warmup', dropset: 'drop', drop_set: 'drop', drop: 'drop', failure: 'failure' };

/** Spalten über ihren Namen finden: „Weight (kg)“ → { at, unit: 'kg' }. */
function column(header, names) {
	for (let at = 0; at < header.length; at++) {
		const m = /^(.*?)(?:\s*\(([^)]*)\))?$/.exec(header[at].trim().toLowerCase());
		if (names.includes(m[1])) return { at, unit: (m[2] || '').trim() };
	}
	return null;
}
const weightUnit = (u) => (/^(lb|pound)/i.test(u || '') ? 'lb' : /^(kg|kilo)/i.test(u || '') ? 'kg' : '');
const METERS = { km: 1000, kilometers: 1000, mi: MILE_M, mile: MILE_M, miles: MILE_M, m: 1, meter: 1, meters: 1, ft: 0.3048, feet: 0.3048, yd: 0.9144, yards: 0.9144 };

const wrongFile = (text) => Object.assign(new Error(text), { code: 'import_file' });
const NOT_KNOWN = 'Diese Datei kommt nicht aus Strong oder Hevy. Wähle die CSV-Datei, die die App beim Export erstellt.';

/**
 * Exportdatei lesen → { app, workouts, needsUnit, badRows }.
 * workouts: [{ start: Date, minutes, title, note, sets: [{ name, type, failure, rpe, kg, unit ('kg'|'lb'|''), reps, meters,
 * miles (Strecke ohne Einheit, gilt je nach Gewichtseinheit als km bzw. Meilen), seconds }] }], nach Start sortiert.
 * `needsUnit`: Die Datei nennt die Gewichtseinheit nicht (älteres Strong). `badRows`: Zeilen ohne lesbares Datum bzw. Übung.
 * Wirft mit deutschem Text, wenn es keine Exportdatei ist.
 */
export function readExport(raw) {
	const rows = parseCsv(raw);
	const header = rows[0] || [];
	const col = (...names) => column(header, names);
	const hevy = col('exercise_title');
	const exercise = hevy || col('exercise name');
	const date = hevy ? col('start_time') : col('date');
	if (!exercise || !date) throw wrongFile(NOT_KNOWN);
	const c = hevy
		? { title: col('title'), end: col('end_time'), note: col('description'), exNote: col('exercise_notes'), type: col('set_type'), reps: col('reps'), seconds: col('duration_seconds'), rpe: col('rpe') }
		: { title: col('workout name'), duration: col('workout duration', 'duration'), no: col('workout #'), note: col('workout notes'), exNote: col('notes'), type: col('set order'), reps: col('reps'), seconds: col('seconds'), rpe: col('rpe'), weightUnit: col('weight unit'), distanceUnit: col('distance unit') };
	// Hevy nennt die Einheit im Spaltennamen mit Unterstrich („weight_kg“), Strong in Klammern, in einer eigenen Spalte oder nicht
	const suffixed = (name) => {
		const at = header.findIndex((h) => h.trim().toLowerCase().startsWith(`${name}_`));
		return at < 0 ? col(name) : { at, unit: header[at].trim().toLowerCase().slice(name.length + 1) };
	};
	c.weight = suffixed('weight');
	c.distance = suffixed('distance');
	if (!c.type || !c.reps) throw wrongFile(NOT_KNOWN);

	const get = (row, k) => (c[k] ? String(row[c[k].at] ?? '').trim() : '');
	const byKey = new Map();
	let badRows = 0, unitless = false;
	for (const row of rows.slice(1)) {
		const type = get(row, 'type').toLowerCase();
		if (!hevy && /rest/.test(type)) continue; // Pausen und Notizzeilen stehen bei Strong zwischen den Sätzen
		const name = String(row[exercise.at] ?? '').trim();
		const when = String(row[date.at] ?? '').trim();
		const start = parseDate(when);
		if (!start || !name) { badRows++; continue; }
		const title = get(row, 'title');
		const key = [when, title, get(row, 'no')].join('\u0000');
		let w = byKey.get(key);
		if (!w) {
			const end = hevy && parseDate(get(row, 'end'));
			w = { start, minutes: hevy ? (end ? Math.round((end - start) / 60000) : 0) : parseDuration(get(row, 'duration')), title, note: get(row, 'note'), exNotes: [], sets: [] };
			byKey.set(key, w);
		}
		const exNote = get(row, 'exNote');
		if (exNote && !w.exNotes.some((n) => n.name === name && n.text === exNote)) w.exNotes.push({ name, text: exNote });
		if (!hevy && type === 'note') continue;
		const kind = (hevy ? HEVY_TYPE : STRONG_TYPE)[type] || '';
		const kg = Math.abs(csvNum(get(row, 'weight')));
		const unit = weightUnit(get(row, 'weightUnit')) || weightUnit(c.weight?.unit);
		if (kg && !unit) unitless = true;
		const distance = csvNum(get(row, 'distance'));
		const perUnit = METERS[(get(row, 'distanceUnit') || c.distance?.unit || '').toLowerCase()];
		if (distance && !perUnit) unitless = true;
		w.sets.push({
			name, type: kind === 'failure' ? '' : kind, failure: kind === 'failure', rpe: csvNum(get(row, 'rpe')), kg, unit, reps: Math.round(csvNum(get(row, 'reps'))),
			meters: perUnit ? distance * perUnit : 0, miles: perUnit ? 0 : distance, seconds: Math.round(csvNum(get(row, 'seconds')))
		});
	}
	const workouts = [...byKey.values()].sort((a, b) => a.start - b.start);
	if (!workouts.length) throw wrongFile(rows.length > 1 ? 'In dieser Datei ist kein Datum lesbar. Exportiere sie in der anderen App noch einmal.' : 'In dieser Datei steht keine Einheit.');
	return { app: hevy ? 'hevy' : 'strong', workouts, needsUnit: unitless, badRows };
}

// ——— Übungen zuordnen ———

const meters = (s, unit) => s.meters || s.miles * (unit === 'lb' ? MILE_M : 1000);
export const isCardioTarget = (t) => String(t || '').startsWith('c:');
/** Schneller als so viele km/h im Mittel gilt Laufband ohne nähere Angabe als Laufen (G). */
const RUN_KMH = 7;

/** Passt das Ziel zu dem, was die Datei kennt (Ausdauer und Übungen nach Zeit brauchen Sekunden, die anderen Wiederholungen)? */
export function fitsTarget(target, row, exercises) {
	if (isCardioTarget(target)) return row.seconds;
	const ex = exercises.find((e) => e.key === target);
	return !!ex && (trackingOf(ex) === 'time' ? row.seconds : row.reps);
}
/** Meist mit einer Hantel: „Beide zusammen“ gilt für sie nicht. */
const ONE_DUMBBELL = new Set(['kh_konz', 'kh_trizeps_ok']);
/** Gewicht je Hantel: Nur solche Übungen betrifft die Frage „Je Hantel | Beide zusammen“. */
export const perDumbbell = (ex) => !!ex && !ONE_DUMBBELL.has(ex.key) && loadRefOf(ex, trackingOf(ex)) === 'per_dumbbell';

/**
 * Übungen der Datei → [{ name, n (Sätze), target (Übungs-Key, 'c:<Gerät>' oder ''), timed (nie Wiederholungen: Dauer bzw.
 * Strecke), reps, seconds (kommen vor), usual: { kg, unit, reps, seconds } | null (häufigster Arbeitssatz) }], die mit den meisten Sätzen zuerst.
 * Erkannt wird über die Namensliste und den Namen in Valo (auch eigene Übungen), und nur, wenn die Werte zur Übung passen;
 * archivierte nie. `unit`: gewählte Einheit, wo die Datei keine nennt (lb heißt auch Meilen).
 */
export function importNames({ workouts }, exercises, unit = 'kg') {
	const byName = new Map();
	for (const e of exercises) if (!e.archived && e.kind !== 'cardio' && !byName.has(nameKey(e.name))) byName.set(nameKey(e.name), e.key);
	const active = new Set(exercises.filter((e) => !e.archived).map((e) => e.key));
	const alias = new Map(ALIASES.filter((a) => !a.similar && (isCardioTarget(a.target) || active.has(a.target))).map((a) => [a.key, a.target]));
	const rows = new Map();
	for (const w of workouts) for (const s of w.sets) {
		if (!rows.has(s.name)) rows.set(s.name, []);
		rows.get(s.name).push(s);
	}
	return [...rows].map(([name, sets]) => {
		const timed = sets.every((s) => !s.reps);
		const k = nameKey(name);
		let target = byName.get(k) || alias.get(k) || '';
		if (target === 'c:laufband_laufen' && nameKey(name) === 'treadmill') {
			const t = sets.filter((s) => s.seconds && (s.meters || s.miles));
			const kmh = t.reduce((a, s) => a + meters(s, unit), 0) / 1000 / (t.reduce((a, s) => a + s.seconds, 0) / 3600);
			if (t.length && kmh < RUN_KMH) target = 'c:laufband_gehen';
		}
		// „Rowing“ nur mit Wiederholungen ist keine Ausdauer, „Mountain Climber“ nach Wiederholungen keine Halteübung
		const row = { reps: sets.some((s) => s.reps > 0), seconds: sets.some((s) => s.seconds > 0) };
		if (target && !fitsTarget(target, row, exercises)) target = '';
		return { name, n: sets.length, target, timed, ...row, usual: usualSet(sets) };
	}).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

function usualSet(sets) {
	const count = new Map();
	for (const s of sets.filter(isWork)) {
		const k = [s.kg, s.unit, s.reps, s.reps ? 0 : s.seconds].join('|');
		count.set(k, { n: (count.get(k)?.n || 0) + 1, s });
	}
	const top = [...count.values()].sort((a, b) => b.n - a.n)[0]?.s;
	return top && (top.reps || top.seconds) ? { kg: top.kg, unit: top.unit, reps: top.reps, seconds: top.reps ? 0 : top.seconds } : null;
}

const STOP = new Set(['machine', 'the', 'on', 'with', 'and', 'weighted', 'bodyweight']);
const words = (s) => new Set(nameKey(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w)).map((w) => w.replace(/s$/, '')));
/** Höchstens drei ähnliche Ziele zu einem nicht erkannten Namen (gemeinsame Wörter mit der Namensliste und den Namen in Valo). */
export function suggestTargets(name, exercises, timed = false) {
	const active = new Set(exercises.filter((e) => !e.archived).map((e) => e.key));
	const own = exercises.filter((e) => !e.archived && e.kind !== 'cardio').map((e) => ({ target: e.key, name: e.name }));
	const want = words(name);
	const best = new Map();
	for (const a of [...ALIASES, ...own]) {
		if (isCardioTarget(a.target) ? !timed : !active.has(a.target)) continue;
		const have = words(a.name);
		const hit = [...want].filter((w) => have.has(w)).length;
		const score = hit / Math.max(1, want.size + have.size - hit);
		if (score > (best.get(a.target) || 0)) best.set(a.target, score);
	}
	return [...best].filter(([, s]) => s >= 0.25).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
}

// ——— Einheiten aufbereiten ———

const round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

/** client_id je Einheit aus der Startzeit der Datei: dieselbe Datei noch einmal ergibt dieselben Kennungen (keine Doppelten). */
export function importIds(app, workouts) {
	const used = new Map();
	return workouts.map(({ start: d }) => {
		const base = `${importPrefix(app)}${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
		const n = (used.get(base) || 0) + 1;
		used.set(base, n);
		return n > 1 ? `${base}-${n}` : base;
	});
}

/** Ein Satz der Datei als Satz der Übung, null ohne brauchbare Werte. */
function toSet(s, ex, { unit, bothDumbbells }) {
	const tracking = trackingOf(ex);
	let kg = s.kg * ((s.unit || unit) === 'lb' ? LB : 1);
	if (bothDumbbells && perDumbbell(ex)) kg /= 2;
	const row = normalizeSet({ key: ex.key, kg: round(kg), reps: s.reps, seconds: 0, type: s.type, failure: s.failure, rpe: s.rpe });
	if (row.kg > LIMIT.kg) return null;
	if (tracking === 'time') return s.seconds >= 1 && s.seconds <= LIMIT.seconds ? { ...row, reps: 0, seconds: s.seconds } : null;
	return s.reps >= 1 && s.reps <= LIMIT.reps ? row : null;
}

/** Ausdauer-Teile einer Einheit: je Gerät einer, Minuten und Strecke summiert. */
function toCardio(list, unit) {
	const byDevice = new Map();
	for (const { s, device } of list) {
		const p = byDevice.get(device) || { seconds: 0, meters: 0 };
		p.seconds += s.seconds;
		p.meters += meters(s, unit);
		byDevice.set(device, p);
	}
	return [...byDevice].filter(([, p]) => p.seconds >= 30).map(([device, p]) => {
		const km = round(p.meters / 1000);
		return { phase: 'ausdauer', role: 'main', device, minutes: Math.min(LIMIT.minutes, Math.max(1, Math.round(p.seconds / 60))), ...(km > 0 && km <= 200 ? { distance_km: km } : {}) };
	});
}

/**
 * Alles für Vorschau und Hochladen. `targets` { Name: Ziel | '' }, `unit` 'kg'|'lb' (nur wo die Datei keine nennt),
 * `bothDumbbells`: Kurzhantel-Gewichte sind beide Hanteln zusammen. `existing`: Einheiten am Konto
 * [{ client_id, started, duration_min }]; schon übernommene und zeitgleiche bleiben weg.
 * → { records: [{ session, sets, cardio }], sets (Anzahl), known (schon übernommen), overlap, empty
 *   (ohne übrigen Satz), future (Datum in der Zukunft), lostSets (Sätze ohne brauchbare Werte), lostBy { Name: Anzahl }, from, to }
 */
export function buildRecords({ app, workouts }, { exercises, targets, unit = 'kg', bothDumbbells = false, existing: all = [], now = new Date() }) {
	const existing = all.filter((x) => !isPartial(x.client_id));
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const ids = importIds(app, workouts);
	const have = new Set(existing.map((x) => x.client_id).filter(Boolean));
	const spans = existing.map((x) => {
		const a = +serverDate(x.started);
		return [a, a + Math.max(1, Number(x.duration_min) || 0) * 60000];
	});
	const out = { records: [], sets: 0, known: 0, overlap: 0, empty: 0, future: 0, lostSets: 0, lostBy: {}, from: null, to: null };
	workouts.forEach((w, i) => {
		if (have.has(ids[i])) { out.known++; return; }
		if (+w.start > +now) { out.future++; return; }
		const sets = [], cardio = [], no = {};
		const lost = [];
		const count = () => { for (const n of lost) { out.lostSets++; out.lostBy[n] = (out.lostBy[n] || 0) + 1; } };
		for (const s of w.sets) {
			const target = targets[s.name];
			if (!target) continue;
			if (isCardioTarget(target)) {
				if (s.seconds > 0) cardio.push({ s, device: target.slice(2) });
				else lost.push(s.name);
				continue;
			}
			const row = byKey[target] && toSet(s, byKey[target], { unit, bothDumbbells });
			if (!row) { lost.push(s.name); continue; }
			sets.push({ ...row, set_no: (no[target] = (no[target] || 0) + 1) });
		}
		const parts = toCardio(cardio, unit);
		if (!sets.length && !parts.length) { out.empty++; count(); return; }
		const partMin = parts.reduce((a, p) => a + p.minutes, 0);
		// Über 10 h lief die andere App wohl vergessen weiter: dann zählt nur, was die Ausdauer-Teile belegen (sonst ohne Dauer)
		const minutes = Math.round(w.minutes >= 1 && w.minutes <= LIMIT.minutes ? w.minutes : Math.min(partMin, LIMIT.minutes));
		const start = +w.start, end = start + Math.max(1, minutes) * 60000;
		if (spans.some(([a, b]) => start < b && a < end)) { out.overlap++; return; }
		count();
		const note = [w.note, ...w.exNotes.filter((n) => targets[n.name]).map((n) => `${byKey[targets[n.name]]?.name || n.name}: ${n.text}`)].filter(Boolean).join('\n');
		out.records.push({
			session: {
				client_id: ids[i], title: w.title.slice(0, 120), kind: sets.some(isWork) ? 'kraft' : 'ausdauer', phase: '',
				started: new Date(start).toISOString(), ended: new Date(start + minutes * 60000).toISOString(), duration_min: minutes,
				shoulder: 0, shoulder_none: true, rpe: 0, note: note.slice(0, 1000), sets_planned: 0, prep_done: [],
				volume_kg: Math.round(sets.filter((s) => !isWarmup(s)).reduce((a, s) => a + setsVolume([s], volumeFactor(loadRefOf(byKey[s.key]))), 0))
			},
			sets, cardio: parts
		});
		out.sets += sets.length;
		out.from ??= w.start;
		out.to = w.start;
	});
	return out;
}

/** Übernommene Einheiten am Konto je App: [{ app, ids, from, to }] (Zeile „Übernommen“ mit „Zurücknehmen“). */
export function importedGroups(sessions) {
	const by = {};
	for (const s of sessions || []) {
		const app = appOf(s.client_id);
		if (!app) continue;
		const g = (by[app] ||= { app, ids: [], from: null, to: null });
		const d = serverDate(s.started);
		g.ids.push(s.id);
		if (!g.from || d < g.from) g.from = d;
		if (!g.to || d > g.to) g.to = d;
	}
	return Object.values(by);
}
