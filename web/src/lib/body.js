import { userField } from './userField.js';
import { dayKey } from './phase.js';
import { readProfile, saveProfile, profileField } from './profile.js';
import { csvCell } from './csv.js';

// Körperdaten am Konto (users.body_log): ein Eintrag je Tag, neuester zuletzt.
// { date: 'YYYY-MM-DD', kg?, fat?, waist?, chest?, arm?, hip?, thigh? } – jeder Wert optional.

export const MEASURES = [
	{ key: 'kg', label: 'Gewicht', unit: 'kg', min: 30, max: 250 },
	{ key: 'fat', label: 'Körperfett', unit: '%', min: 3, max: 60 },
	{ key: 'waist', label: 'Taille', unit: 'cm', min: 40, max: 200 },
	{ key: 'chest', label: 'Brust', unit: 'cm', min: 50, max: 200 },
	{ key: 'arm', label: 'Oberarm', unit: 'cm', min: 15, max: 70 },
	{ key: 'hip', label: 'Hüfte', unit: 'cm', min: 50, max: 200 },
	{ key: 'thigh', label: 'Oberschenkel', unit: 'cm', min: 25, max: 100 }
];
export const MEASURE = Object.fromEntries(MEASURES.map((m) => [m.key, m]));

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const round1 = (v) => Math.round(v * 10) / 10;

/**
 * Zahl aus einer Eingabe („88,5“, „1 500“): Leerzeichen und geschützte Leerzeichen (Tausendertrenner von de-AT) fallen
 * weg, sonst läse `parseFloat` aus „1 500“ nur 1; NaN, wenn keine Zahl.
 */
export const parseInput = (v) => (typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')));

/** Wert für ein Eingabefeld: Komma, ohne Tausendertrenner („1500“, „88,5“), damit `parseInput` ihn unverändert liest. */
export const inputValue = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));

/** Zahl aus Eingabe („88,5“) im erlaubten Bereich, auf 0,1 gerundet; sonst null. */
export function measureValue(key, v) {
	const m = MEASURE[key];
	const x = parseInput(v);
	if (!m || !Number.isFinite(x)) return null;
	const r = round1(x);
	return r >= m.min && r <= m.max ? r : null;
}

function cleanEntry(e) {
	if (!e || !DATE.test(e.date)) return null;
	const out = { date: e.date };
	for (const m of MEASURES) {
		const v = measureValue(m.key, e[m.key]);
		if (v != null) out[m.key] = v;
	}
	return Object.keys(out).length > 1 ? out : null;
}

/** Gültige Einträge, je Tag einer (der letzte gewinnt), nach Datum sortiert. */
export function validLog(log) {
	if (!Array.isArray(log)) return [];
	const byDay = new Map();
	for (const e of log) {
		const c = cleanEntry(e);
		if (c) byDay.set(c.date, c);
	}
	return [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * Zusammenführen je Tag und Wert (3-Wege): Was hier seit dem letzten Abgleich (`base`) gesetzt,
 * geändert oder gelöscht wurde, gilt wie hier; alles andere wie am Server – dort von einem anderen
 * Gerät Eingetragenes bleibt, auch am selben Tag. Ein Tag ohne Werte entfällt.
 */
export function mergeLog(base, local, server) {
	const byDate = (log) => new Map(log.map((e) => [e.date, e]));
	const b = byDate(base), l = byDate(local), out = byDate(server);
	for (const d of new Set([...b.keys(), ...l.keys()])) {
		const bd = b.get(d) || {}, ld = l.get(d) || {};
		const next = { ...(out.get(d) || {}), date: d };
		for (const { key } of MEASURES) {
			if (bd[key] === ld[key]) continue;
			if (ld[key] == null) delete next[key]; else next[key] = ld[key];
		}
		out.set(d, next);
	}
	return validLog([...out.values()]);
}

export const bodyLog = userField('body_log', [], validLog, { merge: mergeLog, secret: true });

const keyOf = (date) => (typeof date === 'string' ? date : dayKey(date));

/**
 * Werte eines Tages setzen. Schlüssel mit leerem Wert ('' oder null) werden entfernt, fehlende
 * Schlüssel bleiben; ungültige Werte ändern nichts. Bleibt nichts übrig, entfällt der Tag.
 */
export function withEntry(log, date, values) {
	const d = keyOf(date);
	if (!DATE.test(d)) return log;
	const prev = log.find((e) => e.date === d) || { date: d };
	const next = { ...prev };
	for (const [k, v] of Object.entries(values)) {
		if (!MEASURE[k]) continue;
		if (v === '' || v == null) { delete next[k]; continue; }
		const x = measureValue(k, v);
		if (x == null) return log;
		next[k] = x;
	}
	return validLog([...log.filter((e) => e.date !== d), next]);
}

export const withoutEntry = (log, date) => log.filter((e) => e.date !== keyOf(date));

/** Gewicht für einen Tag setzen (ersetzt das Gewicht desselben Tages, andere Werte bleiben). */
export function withWeight(log, kg, date = new Date()) {
	return measureValue('kg', kg) == null ? log : withEntry(log, date, { kg });
}

export const logWeight = (kg, date) => bodyLog.set(withWeight(bodyLog.get(), kg, date));
export const saveEntry = (date, values) => bodyLog.set(withEntry(bodyLog.get(), date, values));
export const deleteEntry = (date) => bodyLog.set(withoutEntry(bodyLog.get(), date));

/** [{ date, value }] eines Messwerts, alt → neu. */
export const series = (log, key) => log.filter((e) => e[key] != null).map((e) => ({ date: e.date, value: e[key] }));
export const latest = (log, key) => series(log, key).at(-1) ?? null;
/** Nur die Gewichtseinträge, wie früher: [{ date, kg }]. */
export const weights = (log) => log.filter((e) => e.kg != null).map((e) => ({ date: e.date, kg: e.kg }));

const dayNum = (key) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 864e5;

/** Veränderung gegenüber dem Eintrag von vor ~30 Tagen (nächstliegender älterer); Gewicht oder `key`. */
export function trend(log, days = 30, now = new Date(), key = 'kg') {
	const s = series(log, key);
	if (s.length < 2) return null;
	const last = s.at(-1);
	const cut = dayNum(dayKey(now)) - days;
	const ref = [...s].reverse().find((e) => dayNum(e.date) <= cut) || s[0];
	if (ref === last) return null;
	const from = { date: ref.date, [key]: ref.value }, to = { date: last.date, [key]: last.value };
	return { from, to, diff: round1(last.value - ref.value) };
}

/** Gleitendes Mittel: je Eintrag der Schnitt aller Werte der `days` Tage bis einschließlich dieses Tages. */
export function movingAverage(points, days = 7) {
	return points.map((p, i) => {
		const end = dayNum(p.date);
		let sum = 0, n = 0;
		for (let j = i; j >= 0 && dayNum(points[j].date) > end - days; j--) { sum += points[j].value; n++; }
		return { date: p.date, value: Math.round((sum / n) * 100) / 100 };
	});
}

/**
 * Tempo in kg/Woche: Steigung der Ausgleichsgeraden durch die Werte der letzten `window` Tage
 * (die Gerade glättet selbst; ein vorgeschaltetes Mittel würde das Tempo am Anfang unterschätzen).
 * Erst ab 14 Tagen Abstand und 4 Werten, sonst null (zu wenig für eine Aussage).
 */
export function weeklyRate(points, now = new Date(), window = 28) {
	const today = dayNum(dayKey(now));
	const avg = points.filter((p) => dayNum(p.date) > today - window);
	if (avg.length < 4) return null;
	const xs = avg.map((p) => dayNum(p.date)), ys = avg.map((p) => p.value);
	if (xs.at(-1) - xs[0] < 14) return null;
	const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
	let num = 0, den = 0;
	xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
	return den ? Math.round((num / den) * 7 * 100) / 100 : null;
}

/** (G) Innerhalb ±0,3 kg gilt ein Zielgewicht als erreicht (Prognose und Ziele-Steuerung im Planvorschlag). */
export const GOAL_TOLERANCE_KG = 0.3;

/**
 * Ziel: Rest bis zum Ziel und – wenn das Tempo in die richtige Richtung zeigt (mind. 0,05 kg/Woche) –
 * voraussichtliches Datum (höchstens 2 Jahre). Innerhalb ±0,3 kg gilt das Ziel als erreicht (`tolerance`; 0 für
 * Zwischenziele, die erst ab dem Wert selbst erreicht sind), mit `start` (Gewicht beim Festlegen) auch jenseits davon
 * in Zielrichtung.
 */
export function goalForecast(current, goal, rate, now = new Date(), { tolerance = GOAL_TOLERANCE_KG, start = null } = {}) {
	if (current == null || goal == null) return null;
	const diff = goal - current;
	const rest = round1(diff);
	// Ohne Toleranz (Zwischenziele) zählt der ungerundete Abstand, sonst gälte 78,04 → 78 schon als erreicht.
	const exact = !(tolerance > 0);
	if ((exact ? Math.abs(diff) : Math.abs(rest)) <= tolerance) return { rest, reached: true, date: null };
	// Mit bekanntem Start zählt die Richtung: wer über das Ziel hinaus ist (77,6 bei Ziel 78 beim Abnehmen), hat es
	// erreicht und nicht „noch 0,4 kg“ vor sich (Prüfung 23. 12. 2026, V-002); `past` = so weit darüber hinaus
	if (Number.isFinite(start) && start !== goal && Math.sign(goal - start) === -Math.sign(diff)) return { rest, reached: true, date: null, past: Math.abs(rest) };
	if (rate == null || Math.abs(rate) < 0.05 || Math.sign(rate) !== Math.sign(exact ? diff : rest)) return { rest, reached: false, date: null };
	const weeks = (exact ? diff : rest) / rate;
	if (weeks > 104) return { rest, reached: false, date: null };
	const date = new Date(now);
	date.setDate(date.getDate() + Math.round(weeks * 7));
	return { rest, reached: false, date };
}

/**
 * Zwischenziele zum Zielgewicht (G, Konzept koerper-p4.md 3.3): alle Vielfachen von `step` kg zwischen Start und
 * Ziel, vom Start aus in Richtung Ziel. Ausgelassen wird, was weniger als 1 kg vom Start oder vom Ziel entfernt ist;
 * unter 2 kg Spanne gibt es keine. Zunehmen geht symmetrisch.
 */
export function milestones(start, goal, step = 2) {
	if (!Number.isFinite(start) || !Number.isFinite(goal) || !(step > 0)) return [];
	if (Math.abs(goal - start) < step) return [];
	// in Hundertstel-Kilos rechnen, damit Kommawerte nicht an Gleitkomma-Resten hängen
	const s = Math.round(start * 100), g = Math.round(goal * 100), st = Math.round(step * 100), gap = 100;
	const lo = Math.min(s, g), hi = Math.max(s, g);
	const out = [];
	for (let m = Math.ceil(lo / st) * st; m <= hi; m += st) {
		if (Math.abs(m - s) < gap || Math.abs(m - g) < gap) continue;
		out.push(m / 100);
	}
	return g < s ? out.reverse() : out;
}

/**
 * Stand der Zwischenziele aus dem Verlauf „Ø 7 Tage“ (`points` = [{ date: 'YYYY-MM-DD', value }], alt → neu).
 * `goal` = { kg, start, from, seen }. Erreicht ist ein Zwischenziel am ersten Tag ab `from`, an dem das Mittel es
 * erreicht oder überschreitet (beim Abnehmen ≤, beim Zunehmen ≥), und es bleibt erreicht (G). Das Ziel selbst gilt
 * wie bei `goalForecast` schon innerhalb ±GOAL_TOLERANCE_KG als erreicht. `fresh` = erreichte, die `seen` noch
 * nicht kennt (einmaliger Hinweis); ein Ziel, das schon beim Start erreicht war, meldet sich nicht.
 * Mit `rate` (kg/Woche) bekommt das nächste Ziel die Prognose aus `goalForecast`.
 */
export function milestoneState(points, goal, { now = new Date(), rate = null } = {}) {
	if (!goal || !Number.isFinite(goal.kg) || !Number.isFinite(goal.start)) return null;
	const down = goal.kg < goal.start;
	const from = goal.from || '';
	const after = (points || []).filter((p) => p.date >= from && Number.isFinite(p.value));
	const firstDay = (hit) => after.find((p) => hit(p.value))?.date ?? null;
	const passes = (m) => (v) => (down ? v <= m : v >= m);
	const list = milestones(goal.start, goal.kg).map((kg) => ({ kg, goal: false, reached: firstDay(passes(kg)) }));
	const tol = GOAL_TOLERANCE_KG;
	const startReached = Math.abs(goal.kg - goal.start) <= tol;
	list.push({ kg: goal.kg, goal: true, reached: firstDay(passes(down ? goal.kg + tol : goal.kg - tol)) });
	const current = (points || []).at(-1)?.value ?? null;
	const next = list.find((m) => !m.reached) ?? null;
	const seen = new Set((goal.seen || []).map((v) => Math.round(v * 100)));
	const fresh = list.filter((m) => m.reached && !seen.has(Math.round(m.kg * 100)) && !(m.goal && startReached)).map((m) => m.kg);
	// Zum Zwischenziel ohne Toleranz: erreicht zählt dort erst ab dem Wert selbst, die Dauer soll bis dahin reichen.
	const forecast = next && current != null ? goalForecast(current, next.kg, rate, now, next.goal ? { start: goal.start } : { tolerance: 0, start: goal.start }) : null;
	return { list, next: next ? { ...next, date: forecast?.date ?? null } : null, fresh, current };
}

/** (F) So weit darf das Gewicht nach dem Erreichen wieder abweichen, bis das Ziel nicht mehr als gehalten gilt (Lukas 31. 12. 2026). */
export const GOAL_HOLD_KG = 1;

/**
 * Stand zum Zielgewicht `goalKg` aus dem Verlauf (`log`) und dem gemerkten Start (`goal` aus body_more): 'reached' am
 * letzten Eintrag, 'held' = am Ø 7 Tage schon erreicht und jetzt höchstens GOAL_HOLD_KG daneben, sonst ''.
 */
export function goalStand(log, goal, goalKg) {
	const kgS = series(log, 'kg');
	const mine = goal && goalKg != null && Math.round(goal.kg * 100) === Math.round(goalKg * 100) ? goal : null;
	const f = goalForecast(kgS.at(-1)?.value, goalKg, null, new Date(), { start: mine?.start ?? null });
	if (!f) return '';
	if (f.reached) return 'reached';
	return Math.abs(f.rest) <= GOAL_HOLD_KG && milestoneState(movingAverage(kgS), mine)?.list.at(-1).reached ? 'held' : '';
}

/**
 * Liste „Zwischenziele“ kurz halten (Leitlinie „einblenden nach Bedarf“, G): sichtbar das zuletzt erreichte, das
 * nächste und das Ziel. Ab zwei älteren erreichten steht eine Sammelzeile (`older`), ab zwei offenen zwischen dem
 * nächsten und dem Ziel ein Aufklapp-Bereich (`more`); einzelne bleiben als Zeile stehen. Ergebnis in Listenfolge:
 * [{ type: 'row', m } | { type: 'older', items } | { type: 'more', items }].
 */
export function milestoneView(state) {
	if (!state?.list?.length) return [];
	const list = state.list;
	const done = list.filter((m) => m.reached);
	const open = list.filter((m) => !m.reached);
	const row = (m) => ({ type: 'row', m });
	const out = [];
	const older = done.slice(0, -1);
	if (older.length >= 2) out.push({ type: 'older', items: older });
	else out.push(...older.map(row));
	if (done.length) out.push(row(done.at(-1)));
	if (open.length) out.push(row(open[0]));
	const tail = open.slice(1);
	const goal = tail.at(-1)?.goal ? tail.at(-1) : null;
	const middle = goal ? tail.slice(0, -1) : tail;
	if (middle.length >= 2) out.push({ type: 'more', items: middle });
	else out.push(...middle.map(row));
	if (goal) out.push(row(goal));
	return out;
}

/**
 * Zwischenziele im Verlauf (G, wie Musterbuch `charts`): höchstens zwei Linien, das zuletzt erreichte und das nächste
 * (das Ziel hat seine eigene Linie). Das nächste zuerst, damit es beim Platz für die Beschriftung Vorrang hat.
 */
export function chartMilestones(state) {
	if (!state?.list?.length) return [];
	const own = state.list.filter((m) => !m.goal);
	const next = own.find((m) => !m.reached);
	const last = own.filter((m) => m.reached).at(-1);
	return [next, last].filter(Boolean);
}

/** „ca. 10 Wochen“ bis zu einem Datum (mindestens 1 Woche, Zahl und Wort ohne Umbruch); ohne Datum ''. */
export function weeksUntil(date, now = new Date()) {
	if (!date) return '';
	const w = Math.max(1, Math.round((date - now) / (7 * 864e5)));
	return `ca. ${w}\u00a0${w === 1 ? 'Woche' : 'Wochen'}`;
}

/**
 * Start der Zwischenziele beim Festlegen eines Ziels: aktuelles „Ø 7 Tage“ (Mittel des neuesten Gewichtseintrags),
 * sonst das Profilgewicht; ohne beides null.
 */
export function goalStartValue(log, profileKg) {
	const avg = movingAverage(series(log, 'kg')).at(-1);
	if (avg) return avg.value;
	return Number.isFinite(profileKg) && profileKg > 0 ? profileKg : null;
}

/** BMI = kg / m² (WHO-Faktenblatt „Obesity and overweight“; NICE NG246, 1.9.10). */
export function bmi(kg, heightCm) {
	if (!(kg > 0) || !(heightCm > 0)) return null;
	return round1(kg / (heightCm / 100) ** 2);
}

/**
 * Einordnung nach NICE NG246 (Stand 08.01.2026), Empfehlung 1.9.10: gesundes Gewicht 18,5–24,9,
 * Übergewicht 25–29,9, Adipositas Grad 1 30–34,9, Grad 2 35–39,9, Grad 3 ab 40. Unter 18,5 nennt
 * die Leitlinie keine eigene Stufe; hier neutral „unter dem gesunden Bereich“.
 */
export function bmiClass(v) {
	if (v == null) return null;
	if (v < 18.5) return 'unter dem gesunden Bereich';
	if (v < 25) return 'gesundes Gewicht';
	if (v < 30) return 'Übergewicht';
	if (v < 35) return 'Adipositas Grad 1';
	if (v < 40) return 'Adipositas Grad 2';
	return 'Adipositas Grad 3';
}

/** Taille ÷ Größe (NICE NG246, Box 1). */
export function waistToHeight(waistCm, heightCm) {
	if (!(waistCm > 0) || !(heightCm > 0)) return null;
	return Math.round((waistCm / heightCm) * 100) / 100;
}

/**
 * NICE NG246, Empfehlung 1.9.14 (gilt bei BMI unter 35, für alle Geschlechter und Herkünfte, auch bei
 * viel Muskelmasse): 0,4–0,49 gesund, 0,5–0,59 erhöht, ab 0,6 hoch. Unter 0,4 nennt sie keine Stufe.
 */
export function whtrClass(v) {
	if (v == null || v < 0.4) return null;
	if (v < 0.5) return 'gesund';
	if (v < 0.6) return 'erhöht';
	return 'hoch';
}

/**
 * CSV der Körperdaten (Semikolon, Dezimalkomma wie der Einheiten-Export). `extra` = eigene Messwerte (P4-3,
 * `moreCsvColumns` und `body_more.log` aus bodyMore.js): zusätzliche Spalten am Ende, Zeilen für jeden Tag mit Wert.
 * Jede Zelle über `csvCell`: Namen eigener Messwerte sind Freitext und dürfen `;` oder `"` enthalten.
 */
export function bodyCsv(log, extra = null) {
	const cols = extra?.columns || [];
	const more = new Map((extra?.log || []).map((e) => [e.date, e.v]));
	const days = new Map(log.map((e) => [e.date, e]));
	if (cols.length) for (const d of more.keys()) if (!days.has(d)) days.set(d, { date: d });
	const num = (v) => (v != null ? String(v).replace('.', ',') : '');
	const head = ['Datum', ...MEASURES.map((m) => `${m.label} (${m.unit})`), ...cols.map((c) => c.head)];
	const rows = [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
		.map((e) => [e.date, ...MEASURES.map((m) => num(e[m.key])), ...cols.map((c) => num(more.get(e.date)?.[c.key]))]);
	return [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

const PROFILE_KEY = { kg: 'weight_kg', fat: 'body_fat_pct' };

/**
 * Nach einer Änderung der Werte `keys`: Profilgewicht und -körperfett = neuester Eintrag dieses Werts,
 * leer, wenn keiner mehr da ist. Nur für die geänderten Werte – ein im Profil geleerter Wert kommt
 * nicht durch eine andere Eingabe zurück. Kalorien rechnen mit dem Gewicht.
 */
export function profileFromLog(log, keys) {
	// Automatisch nachgezogen: bei gesperrtem Profil bzw. Verlauf (verschlüsselt, hier noch nicht entschlüsselt) nichts.
	if (profileField.locked() || bodyLog.locked()) return;
	const p = readProfile();
	const next = { ...p };
	for (const k of keys) {
		const pk = PROFILE_KEY[k];
		if (pk) next[pk] = latest(log, k) ? String(latest(log, k).value) : '';
	}
	if (Object.keys(PROFILE_KEY).some((k) => next[PROFILE_KEY[k]] !== p[PROFILE_KEY[k]])) saveProfile(next);
}
