import { userField } from './userField.js';
import { dayKey } from './phase.js';

// Kontofeld users.progress (Erfolge, Konzept docs/konzepte/erfolge.md; Schnitt EF-1 = Paket 3 P3-4, auswertung-p3.md
// 3.5). Zuerst nur die Pausen der Wochenserie: { v: 1, pauses: [{ from (Montag), to (Sonntag), at (ISO-Zeitpunkt der
// letzten Änderung) }] }; seit EF-2 (P3-5) `celebrated` { <Meilenstein-ID>: Tag der Feier }; seit EF-3 `show` (Bool,
// Schalter „Erfolge zeigen“, fehlt = an; Abgleich wie jeder übrige Schlüssel: hier geändert gewinnt); seit EF-4 `year`
// ('YYYY-MM-DD', Tag, an dem „Dein Jahr“ zuletzt geöffnet wurde; Abgleich: der spätere Tag gewinnt, damit „Neu“ auf
// keinem Gerät zurückkommt). Schlüssel, die dieser Stand nicht kennt, bleiben unverändert.
// Kein Pausengrund (P3 B7a: „Krank“ wäre ein Gesundheitsdatum) – das Feld enthält nur Datumswerte und bleibt Klartext.
// Nie in Mitteilungen, CSV, Health oder Push (Tests). Heißt nicht progress.js: das ist der Fortschritt der Einheit.

/** Längste Pause am Stück (G, P3 A9). */
export const PAUSE_MAX_WEEKS = 4;
/**
 * Höchstens so viele Pausen bleiben gespeichert, die ältesten fallen weg (G). Eine weggefallene Pause könnte eine Serie
 * rückwirkend brechen; mit 80 liegt sie aber mindestens 159 Wochen zurück (je Pause ≥ 1 Woche, dazwischen ≥ 1 Woche
 * Wartezeit), weit hinter dem höchsten Serien-Meilenstein (52 Wochen). 80 Pausen ≈ 7 kB von 10 000 (Test).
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
const mondayOf = (d) => {
	const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
	m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
	return m;
};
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
	const out = { ...src, v: 1, pauses };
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
export function mergeProgress(base, local, server) {
	base = validProgress(base);
	local = validProgress(local);
	server = validProgress(server);
	const out = { ...server };
	for (const k of new Set([...Object.keys(base), ...Object.keys(local)])) {
		if (k === 'pauses' || k === 'v' || k === 'celebrated' || k === 'year' || same(base[k], local[k])) continue;
		if (local[k] === undefined) delete out[k];
		else out[k] = local[k];
	}
	const map = (x) => new Map(x.pauses.map((p) => [p.from, p]));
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
	out.pauses = [...res.values()];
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
	return validProgress(out);
}

export const progress = userField('progress', {}, validProgress, { merge: mergeProgress });

/** Ist die Woche mit dem Montag `monday` (Date oder 'YYYY-MM-DD') pausiert? */
export function pausedWeek(prog, monday) {
	const k = typeof monday === 'string' ? monday : dayKey(monday);
	return validProgress(prog).pauses.some((p) => p.from <= k && k <= p.to);
}

/** Für `weekStreak(weeks, { paused })`: Woche aus `weekSummary` (Montag in `start`) → pausiert? */
export function pausedOf(prog) {
	const pauses = validProgress(prog).pauses;
	return (w) => {
		const k = dayKey(w.start);
		return pauses.some((p) => p.from <= k && k <= p.to);
	};
}

const weeksOf = (p) => (ord(p.to) - ord(p.from) + 1) / 7;
const sundayAfter = (monday, weeks) => dayKey(addDays(monday, weeks * 7 - 1));

/**
 * Was „Serie pausieren“ gerade anbietet (rein, Regeln P3 A9, G):
 * - `paused`: die laufende Woche ist pausiert (`current`); `extend` = längere Gesamtdauern bis 4 Wochen ab Beginn,
 *   `canEnd` = die Pause reicht über diese Woche hinaus („Pause beenden“ lässt die laufende Woche pausiert).
 * - `wait`: eine neue Pause frühestens eine volle Woche nach dem Ende der letzten (`next` = dieser Montag).
 * - `free`: neue Pause ab Montag dieser Woche, `options` 1–4 Wochen mit Ende (Sonntag).
 */
export function pauseState(prog, now = new Date()) {
	const monday = mondayOf(now);
	const mon = dayKey(monday);
	const sun = sundayAfter(monday, 1);
	const pauses = validProgress(prog).pauses;
	const current = pauses.filter((p) => p.from <= mon && mon <= p.to).sort((a, b) => ord(b.to) - ord(a.to))[0] || null;
	if (current) {
		const start = toDate(current.from);
		const extend = [];
		for (let n = weeksOf(current) + 1; n <= PAUSE_MAX_WEEKS; n++) extend.push({ weeks: n, to: sundayAfter(start, n) });
		return { mode: 'paused', current, weeks: weeksOf(current), extend, canEnd: current.to > sun };
	}
	const last = pauses.filter((p) => p.to < mon).at(-1);
	const next = last ? dayKey(addDays(toDate(last.to), 8)) : null;
	if (next && next > mon) return { mode: 'wait', next, last };
	const options = [];
	for (let n = 1; n <= PAUSE_MAX_WEEKS; n++) options.push({ weeks: n, to: sundayAfter(monday, n) });
	return { mode: 'free', from: mon, options };
}

const stamp = (now) => now.toISOString();
const withPause = (prog, pause) => {
	const v = validProgress(prog);
	return validProgress({ ...v, pauses: [...v.pauses.filter((p) => p.from !== pause.from), pause] });
};

/** Neue Pause ab Montag dieser Woche über `weeks` Wochen (rein); null, wenn es die Regeln nicht erlauben. */
export function startPause(prog, weeks, now = new Date()) {
	const st = pauseState(prog, now);
	const opt = st.mode === 'free' && st.options.find((o) => o.weeks === weeks);
	return opt ? withPause(prog, { from: st.from, to: opt.to, at: stamp(now) }) : null;
}

/**
 * Vorwoche nachträglich pausieren (L-S07 Variante B, G15; von der App festgelegt, G): nur in der Woche nach einer
 * verpassten Woche (`missed`: Kraft-Soll der Vorwoche nicht erreicht), nur die Vorwoche (genau eine Woche) und nur,
 * solange keine Pause die Vorwoche oder spätere Tage deckt (also einmal); die Wartezeit gilt wie sonst (die Vorwoche
 * beginnt frühestens eine volle Woche nach dem Ende der letzten Pause). → { from, to } bzw. null.
 */
export function lastWeekOption(prog, missed, now = new Date()) {
	if (!missed) return null;
	const monday = mondayOf(now);
	const from = dayKey(addDays(monday, -7));
	const to = dayKey(addDays(monday, -1));
	const pauses = validProgress(prog).pauses;
	if (pauses.some((p) => p.to >= from)) return null;
	const last = pauses.at(-1);
	if (last && ord(from) - ord(last.to) < 8) return null;
	return { from, to };
}

/** Vorwoche pausieren (rein); null, wenn `lastWeekOption` es nicht anbietet. */
export function pauseLastWeek(prog, missed, now = new Date()) {
	const opt = lastWeekOption(prog, missed, now);
	return opt ? withPause(prog, { ...opt, at: stamp(now) }) : null;
}

/** Laufende Pause auf insgesamt `weeks` Wochen ab ihrem Beginn verlängern (rein); null, wenn nicht erlaubt. */
export function extendPause(prog, weeks, now = new Date()) {
	const st = pauseState(prog, now);
	const opt = st.mode === 'paused' && st.extend.find((o) => o.weeks === weeks);
	return opt ? withPause(prog, { ...st.current, to: opt.to, at: stamp(now) }) : null;
}

/** Laufende Pause mit dem Sonntag dieser Woche enden lassen (rein); die laufende Woche bleibt pausiert. */
export function endPause(prog, now = new Date()) {
	const st = pauseState(prog, now);
	if (st.mode !== 'paused' || !st.canEnd) return null;
	return withPause(prog, { ...st.current, to: sundayAfter(mondayOf(now), 1), at: stamp(now) });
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

/**
 * „Rückgängig“ als Gegenoperation auf dem aktuellen Stand `cur` (rein): jede Pause, die die eigene Änderung (`prev` →
 * `next`) angelegt oder geändert hat, kehrt zu ihrer Fassung in `prev` zurück bzw. fällt weg – aber nur, solange sie
 * noch genau der eigenen neuen Fassung entspricht (gleiches `at`). Hat ein anderes Gerät sie inzwischen geändert, bleibt
 * dessen Fassung; übrige Pausen und Schlüssel bleiben unberührt. null = nichts zurückzunehmen.
 */
export function undoPauses(cur, prev, next) {
	const v = validProgress(cur);
	const p = new Map(validProgress(prev).pauses.map((x) => [x.from, x]));
	const n = new Map(validProgress(next).pauses.map((x) => [x.from, x]));
	const res = new Map(v.pauses.map((x) => [x.from, x]));
	let changed = false;
	for (const from of new Set([...p.keys(), ...n.keys()])) {
		const mine = n.get(from), before = p.get(from);
		if (same(mine, before) || !mine || !same(res.get(from), mine)) continue;
		if (before) res.set(from, before);
		else res.delete(from);
		changed = true;
	}
	return changed ? validProgress({ ...v, pauses: [...res.values()] }) : null;
}

/** „Rückgängig“ für `changePauses` ausführen (speichert nur, wenn sich etwas ändert). */
export function revertPauses(change) {
	const next = change && undoPauses(progress.get(), change.prev, change.next);
	if (next) progress.set(next);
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
 * Wochen für das Band im Sheet (rein): je Woche aus `weekSummary` 'met' (Kraft-Soll erreicht), 'paused' (pausiert und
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
