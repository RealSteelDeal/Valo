import { userField } from './userField.js';
import { dayKey } from './phase.js';
import { weekStart } from './dates.js';

// Kontofeld users.progress (Erfolge, Konzept docs/konzepte/erfolge.md; Schnitt EF-1 = Paket 3 P3-4, auswertung-p3.md
// 3.5). Zuerst nur die Pausen der Wochenserie: { v: 1, pauses: [{ from (Montag), to (Sonntag), at (ISO-Zeitpunkt der
// letzten Änderung) }] }; seit EF-2 (P3-5) `celebrated` { <Meilenstein-ID>: Tag der Feier }; seit EF-3 `show` (Bool,
// Schalter „Erfolge zeigen“, fehlt = an; Abgleich wie jeder übrige Schlüssel: hier geändert gewinnt); seit EF-4 `year`
// ('YYYY-MM-DD', Tag, an dem „Dein Jahr“ zuletzt geöffnet wurde; Abgleich: der spätere Tag gewinnt, damit „Neu“ auf
// keinem Gerät zurückkommt); seit 20. 12. 2026 `breaks` (Pausen auf den Tag genau, siehe unten). Schlüssel, die dieser
// Stand nicht kennt, bleiben unverändert.
// Kein Pausengrund (P3 B7a: „Krank“ wäre ein Gesundheitsdatum) – das Feld enthält nur Datumswerte und bleibt Klartext.
// Nie in Mitteilungen, CSV, Health oder Push (Tests). Heißt nicht progress.js: das ist der Fortschritt der Einheit.

/** Längste Pause am Stück (G, P3 A9). */
export const PAUSE_MAX_WEEKS = 4;
/**
 * Höchstens so viele Pausen bleiben gespeichert, die ältesten fallen weg (G). Eine weggefallene Pause könnte eine Serie
 * rückwirkend brechen; mit 80 liegt sie aber mindestens 159 Wochen zurück (je Pause ≥ 1 Woche, dazwischen ≥ 1 Woche
 * Wartezeit), weit hinter dem höchsten Serien-Meilenstein (52 Wochen). 80 Pausen ≈ 7 kB von 40 000 (Test).
 */
export const PAUSES_MAX = 80;
/** Höchstens so viele gefeierte Meilensteine (EF-2: 25 bekannte, Rest Reserve für spätere Stufen; G). */
export const CELEBRATED_MAX = 40;
/** Monatsaufgaben (Erfolge EF-5, `monthTask.js`): Kennungen der Aufgaben. */
export const MONTH_TASK_IDS = ['kraft', 'ausdauer', 'anstrengung', 'reserve', 'neu'];
const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;
const CELEBRATED_ID = /^[a-z0-9-]{1,40}$/;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ord = (k) => {
	const [y, m, d] = k.split('-').map(Number);
	return Date.UTC(y, m - 1, d) / 86400000;
};
const toDate = (k) => {
	const [y, m, d] = k.split('-').map(Number);
	return new Date(y, m - 1, d);
};
const validDay = (k) => typeof k === 'string' && DAY.test(k) && dayKey(toDate(k)) === k;
const addDays = (d, n) => {
	const x = new Date(d);
	x.setDate(x.getDate() + n);
	return x;
};
const mondayOf = weekStart;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const time = (p) => Date.parse(p?.at) || 0;

/** Eine Pause: Montag bis Sonntag, 1–4 volle Wochen, mit Zeitpunkt der letzten Änderung; sonst null. */
function validPause(p) {
	if (!p || typeof p !== 'object' || !validDay(p.from) || !validDay(p.to)) return null;
	if (toDate(p.from).getDay() !== 1 || toDate(p.to).getDay() !== 0) return null;
	const days = ord(p.to) - ord(p.from) + 1;
	if (days < 7 || days > PAUSE_MAX_WEEKS * 7 || days % 7) return null;
	if (typeof p.at !== 'string' || p.at.length > 40 || !Number.isFinite(Date.parse(p.at))) return null;
	return { from: p.from, to: p.to, at: p.at };
}

/**
 * Gefeierte Meilensteine (EF-2) { '<id>': 'YYYY-MM-DD' } normalisieren: ungültige Kennungen und Tage fallen weg,
 * höchstens `CELEBRATED_MAX` (die frühesten). Fehlt der Schlüssel, bleibt er weg (= erster Start, `syncCelebrated`).
 */
function validCelebrated(c) {
	if (!c || typeof c !== 'object' || Array.isArray(c)) return {};
	const list = Object.entries(c).filter(([k, d]) => CELEBRATED_ID.test(k) && validDay(d));
	list.sort((a, b) => ord(a[1]) - ord(b[1]) || (a[0] < b[0] ? -1 : 1));
	return Object.fromEntries(list.slice(0, CELEBRATED_MAX));
}

/**
 * Feld normalisieren (rein): ungültige Pausen fallen weg, je Montag bleibt die zuletzt geänderte, nach Beginn sortiert,
 * höchstens `PAUSES_MAX` (die jüngsten); `celebrated` (wenn vorhanden) wie `validCelebrated`. Unbekannte Schlüssel
 * (spätere Schnitte, neuere Clients) bleiben.
 */
/** Monatsaufgabe `{ m: 'YYYY-MM', task, at, done? }` (EF-5) oder null. */
export function validMonth(v) {
	if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
	if (!MONTH_KEY.test(String(v.m)) || !MONTH_TASK_IDS.includes(v.task)) return null;
	const out = { m: v.m, task: v.task, at: typeof v.at === 'string' ? v.at.slice(0, 40) : '' };
	if (validDay(v.done)) out.done = v.done;
	return out;
}

export function validProgress(v) {
	const src = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
	const byFrom = new Map();
	for (const raw of Array.isArray(src.pauses) ? src.pauses : []) {
		const p = validPause(raw);
		if (!p) continue;
		const old = byFrom.get(p.from);
		if (!old || time(p) > time(old)) byFrom.set(p.from, p);
	}
	const pauses = [...byFrom.values()].sort((a, b) => ord(a.from) - ord(b.from)).slice(-PAUSES_MAX);
	const out = { ...src, v: 1, pauses, breaks: validBreaks(src.breaks) };
	if ('celebrated' in src) out.celebrated = validCelebrated(src.celebrated);
	// Schalter „Erfolge zeigen“ (EF-3, K1): nur als Bool, sonst fällt er weg (fehlt = an)
	if ('show' in src && typeof src.show !== 'boolean') delete out.show;
	// „Dein Jahr“ zuletzt geöffnet (EF-4, H2): nur als gültiger Tag, sonst fällt er weg (fehlt = noch nie)
	if ('year' in src && !validDay(src.year)) delete out.year;
	// Monatsaufgabe (EF-5, G2): nur gültig, sonst fällt sie weg (fehlt = keine gewählt)
	if ('month' in src) {
		const m = validMonth(src.month);
		if (m) out.month = m;
		else delete out.month;
	}
	return out;
}

/**
 * Drei Wege wie `mergeTips`/`mergeMore` (rein): `base` = zuletzt abgeglichener Stand, `local` = dieses Gerät,
 * `server` = anderes Gerät. Pausen je Montag: hier unverändert → Server; hier neu oder geändert → hier, außer der Server
 * hat sie seither auch geändert und später (`at`); hier gelöscht (Rückgängig) → bleibt gelöscht, solange der Server sie
 * nicht geändert hat. `celebrated` (EF-2): Vereinigung, je Meilenstein das frühere Datum – eine Feier auf einem Gerät
 * gilt für alle, keine geht verloren. `year` (EF-4): der spätere Tag. Übrige Schlüssel: hier geändert gewinnt, sonst
 * der Server.
 */
// Drei-Wege-Abgleich einer Liste mit Schlüssel `from` und Zeitpunkt `at` (Pausen, Pausen auf den Tag genau)
function mergeList(base, local, server) {
	const map = (x) => new Map(x.map((p) => [p.from, p]));
	const b = map(base), l = map(local), s = map(server);
	const res = new Map(s);
	for (const from of new Set([...b.keys(), ...l.keys()])) {
		const bp = b.get(from), lp = l.get(from), sp = s.get(from);
		if (same(bp, lp)) continue;
		const serverChanged = !!sp && !same(sp, bp);
		if (!lp) {
			if (!serverChanged) res.delete(from);
			continue;
		}
		if (serverChanged && time(sp) > time(lp)) continue;
		res.set(from, lp);
	}
	return [...res.values()];
}

export function mergeProgress(base, local, server) {
	base = validProgress(base);
	local = validProgress(local);
	server = validProgress(server);
	const out = { ...server };
	for (const k of new Set([...Object.keys(base), ...Object.keys(local)])) {
		if (k === 'pauses' || k === 'breaks' || k === 'v' || k === 'celebrated' || k === 'year' || same(base[k], local[k])) continue;
		if (local[k] === undefined) delete out[k];
		else out[k] = local[k];
	}
	out.pauses = mergeList(base.pauses, local.pauses, server.pauses);
	out.breaks = mergeList(base.breaks, local.breaks, server.breaks);
	if ('celebrated' in local || 'celebrated' in server) {
		const c = { ...(server.celebrated || {}) };
		for (const [k, d] of Object.entries(local.celebrated || {})) if (!c[k] || ord(d) < ord(c[k])) c[k] = d;
		out.celebrated = c;
	}
	// Monatsaufgabe (EF-5): dieselbe Wahl auf beiden Geräten → „gefeiert“ bleibt, sobald ein Gerät gefeiert hat
	if (out.month && server.month && local.month && out.month.m === server.month.m && out.month.task === server.month.task) {
		const done = [local.month.done, server.month.done].filter(Boolean).sort()[0];
		if (done && local.month.m === out.month.m && local.month.task === out.month.task) out.month = { ...out.month, done };
	}
	// „Dein Jahr“ gesehen (EF-4): der spätere Tag gewinnt, gesehen wird nie wieder „Neu“
	const years = [local.year, server.year].filter(Boolean).sort();
	if (years.length) out.year = years.at(-1);
	return joinBreaks(out);
}

export const progress = userField('progress', {}, validProgress, { merge: mergeProgress });

// ---------- Pausen auf den Tag genau (Wochenplanung neu, Lukas 20. 12. 2026, Konzept docs/konzepte/wochenplan-pause.md) ----------
// `breaks: [{ from, to, at, off }]`: Beginn und Ende auf den Tag genau (höchstens `BREAK_MAX_DAYS`), `off` = beim Anlegen
// eingefrorene Abzüge vom Soll pro Woche { '<Montag>': { kraft, zone2 } } (eine spätere Planänderung ändert vergangene
// Wochen nicht). Ältere Clients kennen `breaks` nicht und behalten den Schlüssel; damit sie die Serie bei vollen Wochen
// richtig sehen, steht jede ganz pausierte Woche zusätzlich als Spiegel in `pauses` (je Eintrag höchstens 4 Wochen,
// gleiches `at` wie die Pause). Einträge in `pauses` ohne Pause mit gleichem `at` stammen von älteren Ständen und gelten
// weiter (ganze Wochen). Alle Regeln (G).

/** Längste Pause in Tagen (8 Wochen, D3). */
export const BREAK_MAX_DAYS = 56;
/** So weit darf eine Pause zurückreichen (Ausgefallenes pausieren). */
export const BREAK_BACK_DAYS = 14;
/** So weit im Voraus darf eine Pause beginnen. */
export const BREAK_AHEAD_DAYS = 56;
/** Höchstens so viele Pausen bleiben gespeichert (die jüngsten). */
export const BREAKS_MAX = 40;
const OFF_MAX = 14;
const ZONE_MAX = 3000;

const keyAdd = (k, n) => dayKey(addDays(toDate(k), n));
const mondayKeyOf = (k) => dayKey(mondayOf(toDate(k)));

function validOff(o) {
	const out = {};
	if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
	for (const [k, v] of Object.entries(o)) {
		if (!validDay(k) || toDate(k).getDay() !== 1 || !v || typeof v !== 'object') continue;
		const kraft = Number.isInteger(v.kraft) && v.kraft >= 0 && v.kraft <= OFF_MAX ? v.kraft : 0;
		const zone2 = Number.isInteger(v.zone2) && v.zone2 >= 0 && v.zone2 <= ZONE_MAX ? v.zone2 : 0;
		if (kraft || zone2) out[k] = { kraft, zone2 };
	}
	return out;
}

/** Eine Pause auf den Tag genau oder null. */
export function validBreak(b) {
	if (!b || typeof b !== 'object' || !validDay(b.from) || !validDay(b.to) || b.to < b.from) return null;
	if (ord(b.to) - ord(b.from) + 1 > BREAK_MAX_DAYS) return null;
	if (typeof b.at !== 'string' || b.at.length > 40 || !Number.isFinite(Date.parse(b.at))) return null;
	return { from: b.from, to: b.to, at: b.at, off: validOff(b.off) };
}

function validBreaks(list) {
	const byFrom = new Map();
	for (const raw of Array.isArray(list) ? list : []) {
		const b = validBreak(raw);
		if (!b) continue;
		const old = byFrom.get(b.from);
		if (!old || time(b) > time(old)) byFrom.set(b.from, b);
	}
	return [...byFrom.values()].sort((a, b) => ord(a.from) - ord(b.from)).slice(-BREAKS_MAX);
}

/**
 * Alle Pausen als Zeiträume (rein): die neuen auf den Tag genau und die älteren Wochen-Pausen ohne Spiegel-Partner
 * (`legacy`). → [{ from, to, at, off, legacy }], nach Beginn sortiert.
 */
export function pauseSpans(prog) {
	const v = validProgress(prog);
	const ats = new Set(v.breaks.map((b) => b.at));
	const legacy = v.pauses.filter((p) => !ats.has(p.at)).map((p) => ({ ...p, off: {}, legacy: true }));
	return [...v.breaks.map((b) => ({ ...b, legacy: false })), ...legacy].sort((a, b) => ord(a.from) - ord(b.from));
}

/** Prüfer Tag → pausiert, für Termin-Modell und Erinnerungen (einmal gerechnet). */
export function pausedDays(prog) {
	const spans = pauseSpans(prog);
	return (key) => {
		const k = typeof key === 'string' ? key : dayKey(key);
		return spans.some((p) => p.from <= k && k <= p.to);
	};
}

/** Ist die ganze Woche mit dem Montag `monday` (Date oder 'YYYY-MM-DD') pausiert, Montag bis Sonntag? */
export function pausedWeek(prog, monday) {
	const k = typeof monday === 'string' ? monday : dayKey(monday);
	const day = pausedDays(prog);
	for (let i = 0; i < 7; i++) if (!day(keyAdd(k, i))) return false;
	return true;
}

/**
 * Für `weekStreak(weeks, { paused })` und Auswertungen: Woche aus `weekSummary` (Montag in `start`) → ganz pausiert?
 * Eine ganz pausierte Woche ist neutral (sie bricht die Serie nicht und zählt nicht mit, D3); eine teilweise pausierte
 * zählt gegen ihr verringertes Soll (`breakGoal`).
 */
export function pausedOf(prog) {
	const day = pausedDays(prog);
	return (w) => {
		const k = dayKey(w.start);
		for (let i = 0; i < 7; i++) if (!day(keyAdd(k, i))) return false;
		return true;
	};
}

/** Abzüge vom Soll der Woche `monday` aus allen Pausen: { kraft, zone2 }. */
export function offOf(prog, monday) {
	const k = typeof monday === 'string' ? monday : dayKey(monday);
	let kraft = 0, zone2 = 0;
	for (const b of validProgress(prog).breaks) {
		const o = b.off[k];
		if (o) { kraft += o.kraft; zone2 += o.zone2; }
	}
	return { kraft, zone2 };
}

/**
 * Soll mit Pausen (D2, rein): `goal` wie bei `weekSummary` (Objekt oder Wochenstart → { kraft, zone2 }). Eine ganz
 * pausierte Woche hat kein Soll, eine teilweise pausierte das Soll ohne die pausierten Termine (eingefroren beim
 * Anlegen), nie unter 0.
 */
export function breakGoal(goal, prog) {
	const full = pausedOf(prog);
	return (start) => {
		const g = typeof goal === 'function' ? goal(start) : goal;
		if (!g) return g;
		if (full({ start })) return { ...g, kraft: 0, zone2: 0 };
		const o = offOf(prog, mondayOf(start));
		if (!o.kraft && !o.zone2) return g;
		return { ...g, kraft: Math.max(0, (Number(g.kraft) || 0) - o.kraft), zone2: Math.max(0, (Number(g.zone2) || 0) - o.zone2) };
	};
}

/**
 * Pause heute bzw. die nächste geplante (rein): `current` deckt heute, `next` beginnt später. Beide als Zeitraum aus
 * `pauseSpans`.
 */
export function pauseNow(prog, now = new Date()) {
	const today = dayKey(now);
	const spans = pauseSpans(prog);
	const current = spans.filter((p) => p.from <= today && today <= p.to).sort((a, b) => ord(b.to) - ord(a.to))[0] || null;
	const next = spans.find((p) => p.from > today) || null;
	return { current, next };
}

/** Laufende Pause samt lückenlos anschließender oder überlappender Pausen (rein) → { from, to } oder null, für die Karte auf Start. */
export function pauseRun(prog, now = new Date()) {
	const { current } = pauseNow(prog, now);
	if (!current) return null;
	const off = pausedDays(prog);
	let { from, to } = current;
	while (off(keyAdd(to, 1))) to = keyAdd(to, 1);
	while (off(keyAdd(from, -1))) from = keyAdd(from, -1);
	return { from, to };
}

/** Stand einer laufenden Pause in Tagen (rein): `total` gesamt, `done` vor heute vorbei, `left` übrig mit heute. */
export function pauseDaysOf(span, now = new Date()) {
	const total = ord(span.to) - ord(span.from) + 1;
	const done = Math.min(total, Math.max(0, ord(dayKey(now)) - ord(span.from)));
	return { total, done, left: total - done };
}

/** Titel zu `pauseDaysOf`, gleich auf Start und im Verlauf. */
export const pauseTitle = ({ left }) => (left === 1 ? 'Letzter Pausentag' : `Noch ${left}\u00a0Tage Pause`);

/** Grenzen für eine neue Pause ab `now`: frühester Beginn, spätester Beginn. */
export function breakBounds(now = new Date()) {
	const today = dayKey(now);
	return { min: keyAdd(today, -BREAK_BACK_DAYS), max: keyAdd(today, BREAK_AHEAD_DAYS), today };
}

/** Erlaubt die Regel den Zeitraum? Überschneidung mit anderen Pausen (außer `skip`) ist nicht erlaubt. */
export function breakAllowed(prog, from, to, now = new Date(), skip = null) {
	if (!validDay(from) || !validDay(to) || to < from) return false;
	const { min, max } = breakBounds(now);
	if (from < min || from > max || ord(to) - ord(from) + 1 > BREAK_MAX_DAYS) return false;
	return !pauseSpans(prog).some((p) => p !== skip && !(skip && p.from === skip.from && p.at === skip.at) && p.from <= to && from <= p.to);
}

/** Volle Wochen Mo–So im Zeitraum als Spiegel für ältere Clients (je Eintrag höchstens 4 Wochen). */
export function mirrorOf(b) {
	let mon = toDate(b.from).getDay() === 1 ? b.from : keyAdd(mondayKeyOf(b.from), 7);
	const out = [];
	let run = null;
	while (keyAdd(mon, 6) <= b.to) {
		if (run && ord(mon) - ord(run.from) < PAUSE_MAX_WEEKS * 7) run.to = keyAdd(mon, 6);
		else {
			run = { from: mon, to: keyAdd(mon, 6), at: b.at };
			out.push(run);
		}
		mon = keyAdd(mon, 7);
	}
	return out;
}

const stamp = (now) => now.toISOString();

/** Pause `old` (aus `pauseSpans`, null = neu) durch `next` (null = weg) ersetzen, samt Spiegel (rein). */
function replaceBreak(prog, old, next) {
	const v = validProgress(prog);
	let breaks = v.breaks;
	let pauses = v.pauses;
	if (old) {
		breaks = breaks.filter((b) => !(b.from === old.from && b.at === old.at));
		pauses = pauses.filter((p) => p.at !== old.at && !(old.legacy && p.from === old.from));
	}
	if (next) {
		breaks = [...breaks.filter((b) => b.from !== next.from), next];
		pauses = [...pauses.filter((p) => !mirrorOf(next).some((m) => m.from === p.from)), ...mirrorOf(next)];
	}
	return validProgress({ ...v, breaks, pauses });
}

/**
 * Überlappende Pausen vereinen (rein; 1. 1. 2027): Auf einem Gerät entstehen sie nicht, erst beim Abgleich zweier, die
 * ohne Netz je eine angelegt haben. Getrennt zögen sie dieselben Termine doppelt vom Soll ab, und „Pause beenden“
 * beendete nur eine. Abzug je Woche: von der Pause, deren Tage in dieser Woche die der anderen einschließen; sonst der
 * größere (G, der genaue bräuchte den Plan von damals). Über `BREAK_MAX_DAYS` bleiben sie getrennt.
 */
function joinBreaks(prog) {
	let v = validProgress(prog);
	for (let i = 1; i < v.breaks.length; i++) {
		const a = v.breaks[i - 1], b = v.breaks[i];
		const to = a.to > b.to ? a.to : b.to;
		if (b.from > a.to || ord(to) - ord(a.from) + 1 > BREAK_MAX_DAYS) continue;
		const off = {};
		for (const w of new Set([...Object.keys(a.off), ...Object.keys(b.off)])) {
			const end = keyAdd(w, 6), x = a.off[w], y = b.off[w];
			const cut = (p) => [p.from > w ? p.from : w, p.to < end ? p.to : end];
			const [a1, a2] = cut(a), [b1, b2] = cut(b);
			const holds = (p1, p2, q1, q2) => q1 > q2 || (p1 <= q1 && q2 <= p2);
			off[w] = holds(a1, a2, b1, b2) ? x || y : holds(b1, b2, a1, a2) ? y || x : { kraft: Math.max(x?.kraft || 0, y?.kraft || 0), zone2: Math.max(x?.zone2 || 0, y?.zone2 || 0) };
		}
		v = replaceBreak(replaceBreak(v, b, null), a, { from: a.from, to, at: time(a) > time(b) ? a.at : b.at, off });
		i = 0; // die vereinte kann an die nächste stoßen
	}
	return v;
}

/** Neue Pause `from`–`to` mit den Abzügen `off` (rein); null, wenn die Regeln es nicht erlauben. */
export function addBreak(prog, { from, to, off = {} }, now = new Date()) {
	if (!breakAllowed(prog, from, to, now)) return null;
	return replaceBreak(prog, null, { from, to, at: stamp(now), off: validOff(off) });
}

/**
 * Ende einer Pause ändern (rein): `span` aus `pauseSpans`, `to` neues Ende, `off` die neuen Abzüge des ganzen
 * Zeitraums. Eine ältere Wochen-Pause wird dabei zur Pause auf den Tag genau. null, wenn nicht erlaubt.
 */
export function changeBreakEnd(prog, span, to, off = {}, now = new Date()) {
	if (!span || !validDay(to) || to < span.from || ord(to) - ord(span.from) + 1 > BREAK_MAX_DAYS) return null;
	if (pauseSpans(prog).some((p) => !(p.from === span.from && p.at === span.at) && p.from <= to && span.from <= p.to)) return null;
	return replaceBreak(prog, span, { from: span.from, to, at: stamp(now), off: validOff(off) });
}

/** Pause `span` ganz entfernen (rein), z. B. eine geplante, die noch nicht begonnen hat. */
export function dropBreak(prog, span) {
	if (!span) return null;
	return replaceBreak(prog, span, null);
}

/**
 * „Pause heute beenden“ (rein): Die Pause endet gestern, heute zählt wieder. Beginnt sie erst heute oder später, fällt
 * sie weg. `offFor(from, to)` rechnet die Abzüge des kürzeren Zeitraums neu.
 */
export function endBreak(prog, span, now = new Date(), offFor = () => ({})) {
	if (!span) return null;
	const yesterday = keyAdd(dayKey(now), -1);
	if (span.from > yesterday) return dropBreak(prog, span);
	return replaceBreak(prog, span, { from: span.from, to: yesterday, at: stamp(now), off: validOff(offFor(span.from, yesterday)) });
}

/**
 * Änderung am Konto speichern (lokal zuerst, offline nachgereicht); gibt `{ prev, next }` für „Rückgängig“ zurück
 * (`undoPauses`), null, wenn `fn` nichts ändert.
 */
export function changePauses(fn) {
	const prev = progress.get();
	const next = fn(prev);
	if (!next) return null;
	progress.set(next);
	return { prev, next };
}

// Rückgängig je Liste (Schlüssel `from`): kehrt zur Fassung in `prev` zurück, solange der Eintrag noch genau der
// eigenen neuen Fassung entspricht
function undoList(cur, prev, next) {
	const p = new Map(prev.map((x) => [x.from, x]));
	const n = new Map(next.map((x) => [x.from, x]));
	const res = new Map(cur.map((x) => [x.from, x]));
	let changed = false;
	for (const from of new Set([...p.keys(), ...n.keys()])) {
		const mine = n.get(from), before = p.get(from);
		if (same(mine, before)) continue;
		if (!mine) {
			// eigene Änderung hat den Eintrag entfernt: zurückholen, solange der Server keinen neuen hat
			if (before && !res.has(from)) { res.set(from, before); changed = true; }
			continue;
		}
		if (!same(res.get(from), mine)) continue;
		if (before) res.set(from, before);
		else res.delete(from);
		changed = true;
	}
	return { list: [...res.values()], changed };
}

/**
 * „Rückgängig“ als Gegenoperation auf dem aktuellen Stand `cur` (rein): jede Pause (und jeder Spiegel), die die eigene
 * Änderung (`prev` → `next`) angelegt, geändert oder entfernt hat, kehrt zu ihrer Fassung in `prev` zurück – aber nur,
 * solange sie noch genau der eigenen neuen Fassung entspricht. Hat ein anderes Gerät sie inzwischen geändert, bleibt
 * dessen Fassung; übrige Pausen und Schlüssel bleiben unberührt. null = nichts zurückzunehmen.
 */
export function undoPauses(cur, prev, next) {
	const v = validProgress(cur);
	const p = validProgress(prev), n = validProgress(next);
	const a = undoList(v.pauses, p.pauses, n.pauses);
	const b = undoList(v.breaks, p.breaks, n.breaks);
	return a.changed || b.changed ? validProgress({ ...v, pauses: a.list, breaks: b.list }) : null;
}

/** Hinweis, wenn „Rückgängig“ nichts mehr fand: Der Abgleich hat die Pause inzwischen mit der eines anderen Geräts vereint. */
export const UNDO_JOINED = 'Deine Pause hat sich auf einem anderen Gerät geändert. Passe sie unter Plan an.';
/** „Rückgängig“ für `changePauses` ausführen (speichert nur, wenn sich etwas ändert); false = nichts zurückzunehmen. */
export function revertPauses(change) {
	const next = change && undoPauses(progress.get(), change.prev, change.next);
	if (next) progress.set(next);
	return !!next;
}

// Schreibweise wie die übrigen Datumsangaben der App (`toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric',
// month: 'numeric' })`, z. B. in den Puls-Importen), hier ohne ICU gebaut, damit Browser und Tests gleich schreiben.
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
/** „13.12.“ */
export const shortDay = (k) => {
	const d = toDate(k);
	return `${d.getDate()}.${d.getMonth() + 1}.`;
};
/** „So., 13.12.“ (mit geschütztem Leerzeichen: Wochentag und Datum brechen nicht auseinander) */
export const weekdayDay = (k) => `${WD[toDate(k).getDay()]}.,\u00a0${shortDay(k)}`;

/**
 * Wochen für das Band im Sheet (rein): pro Woche aus `weekSummary` 'met' (Kraft-Soll erreicht), 'paused' (pausiert und
 * nicht erreicht), 'open' (laufende Woche, noch offen) oder 'rest' (kein Soll bzw. nicht erreicht – neutral, kein
 * Verlust-Zustand, Prinzip 2). Höchstens `n` Wochen, die jüngste zuletzt.
 */
export function streakWeeks(weeks, paused, n = 8) {
	const list = weeks.slice(-n);
	return list.map((w, i) => {
		const soll = w.kraftSoll > 0;
		const met = soll && w.kraft >= w.kraftSoll;
		const state = met ? 'met' : paused?.(w) ? 'paused' : i === list.length - 1 && soll ? 'open' : 'rest';
		return { key: w.key, week: w.week, state };
	});
}
