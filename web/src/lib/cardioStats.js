// Cardio-Auswertung (rein): Teile je Gerät, Hauptwert, Verlauf, Bestwerte, „weniger Puls bei gleicher Leistung“ und
// der Vorschlag „zuletzt …“. Quelle sind die Cardio-Teile der Einheiten (`knownEntries`: Server + Outbox). Alle
// Schwellen und die Wahl der Hauptwerte sind Gestaltungsentscheidungen (G); nichts davon geht in Mitteilungen,
// Apple Health oder Push.
import { serverDate } from './dates.js';
import { ACTIVITIES, activityLabel, activityFields, detailLabel, TOTAL_FIELDS } from './cardio.js';

const NB = ' ';
const dec = (v, digits = 1) => Number(v).toLocaleString('de-AT', { maximumFractionDigits: digits });
/** Tempo als „5:30“ (min/km). */
export const fmtPace = (min) => {
	const sec = Math.round(min * 60);
	return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

// Raten gelten als Bestwert erst ab dieser Dauer, sonst zählte ein kurzer Sprint (G)
export const RECORD_MIN_MINUTES = 10;
// „Gleiche Leistung“ für den Pulsvergleich: Hauptwert innerhalb ±5 % (G)
export const SAME_LOAD = 0.05;
export const PERIODS = [['30', '30 T'], ['90', '90 T'], ['365', '1 J'], ['', 'Alle']];

const speedOf = (p) => (p.speed_kmh > 0 ? p.speed_kmh : p.distance_km > 0 && p.minutes > 0 ? (p.distance_km / p.minutes) * 60 : 0);

/**
 * Kennzahlen: value(teil) → Zahl oder 0 (= keine Angabe), `lower` = kleiner ist besser, `rate` = Bestwert erst ab
 * RECORD_MIN_MINUTES, `best` = als Bestwert geführt.
 */
export const METRICS = {
	watts: { label: 'Watt', title: 'Ø Watt', unit: 'W', value: (p) => p.watts, rate: true, best: true },
	spm: { label: 'Schritte/min', title: 'Schritte pro Minute', unit: 'Schritte/min', value: (p) => p.spm, rate: true, best: true },
	level: { label: 'Stufe', title: 'Stufe', unit: '', value: (p) => p.level, rate: true, best: true },
	speed: { label: 'km/h', title: 'Tempo (km/h)', unit: 'km/h', value: speedOf, rate: true, best: true },
	pace: { label: 'min/km', title: 'Tempo (min je km)', unit: 'min/km', value: (p) => (speedOf(p) > 0 ? 60 / speedOf(p) : 0), lower: true, rate: true, best: true, fmt: fmtPace },
	rpm: { label: 'U/min', title: 'Umdrehungen pro Minute', unit: 'U/min', value: (p) => p.rpm, rate: true, best: true },
	dist10: { label: 'km je 10\u00a0min', title: 'Strecke je 10\u00a0min', unit: 'km', value: (p) => (p.distance_km > 0 && p.minutes > 0 ? (p.distance_km / p.minutes) * 10 : 0), digits: 2 },
	distance: { label: 'Strecke', title: 'Strecke', unit: 'km', value: (p) => p.distance_km, digits: 2, best: true },
	steps: { label: 'Schritte', title: 'Schritte', unit: 'Schritte', value: (p) => p.steps, digits: 0, best: true },
	minutes: { label: 'Dauer', title: 'Dauer', unit: 'min', value: (p) => p.minutes, best: true },
	hr: { label: 'Puls', title: 'Ø Puls', unit: '', value: (p) => p.avg_hr, digits: 0 }
};
// Hauptwert je Gerät, der erste mit Daten gilt (Crosstrainer und Stepper: Schritte/min, sonst Stufe). Am Rudergerät
// bleibt es Watt: dort hießen Schritte/min Schläge/min, die Auswertung kennt nur Schritte (G). Seit 18. 12. 2026 stehen
// an Rad und Rudergerät Stufe/U/min bzw. Widerstand vorne auf der Karte: ohne Watt zählen sie als Hauptwert.
const MAIN = {
	rad: ['watts', 'level', 'rpm'], rudern: ['watts', 'level'], crosstrainer: ['spm', 'level', 'watts'], laufband_gehen: ['speed'], laufband_laufen: ['speed'], laufband: ['speed'],
	gehen: ['pace'], laufen: ['pace'], stepper: ['spm', 'level'], gemischt: []
};
const ORDER = ['watts', 'spm', 'level', 'speed', 'pace', 'rpm', 'dist10', 'distance', 'steps', 'minutes', 'hr'];
const allowed = (device) => [...(MAIN[device] || []), ...(['crosstrainer', 'stepper'].includes(device) ? ['steps'] : []), 'dist10', 'distance', 'minutes', 'hr'];

export const metricValue = (part, key) => Number(METRICS[key]?.value(part)) || 0;
/** Name der Kennzahl am Gerät: am Rudergerät heißt die Stufe wie auf der Karte „Widerstand“ (cardio.js). */
export const metricLabel = (key, device = '') => (key === 'level' ? detailLabel('level', device) : METRICS[key].label);
export const metricTitle = (key, device = '') => (key === 'level' ? detailLabel('level', device) : METRICS[key].title);
/** „152 Schritte/min“, „5:30 min/km“, „Stufe 8“ bzw. am Rudergerät „Widerstand 8“. */
export function metricText(key, value, device = '') {
	const m = METRICS[key];
	if (key === 'level') return `${metricLabel(key, device)}${NB}${dec(value, 0)}`;
	const v = m.fmt ? m.fmt(value) : dec(value, m.digits ?? 1);
	return m.unit ? `${v}${NB}${m.unit}` : v;
}

const at = (iso) => serverDate(iso);

/** Alle Cardio-Teile mit Gerät, älteste zuerst: { date, device, role, minutes, …Werte, pending, session }. */
export function cardioParts(entries = []) {
	const out = [];
	for (const e of entries) {
		const date = at(e.started);
		if (Number.isNaN(date.getTime())) continue;
		for (const c of e.cardio || []) {
			if (!c.device || !(Number(c.minutes) > 0)) continue;
			out.push({
				date, session: e.id, kind: e.kind || '', pending: !!e.pending, device: c.device, role: c.role || '', minutes: Number(c.minutes) || 0,
				watts: Number(c.watts) || 0, speed_kmh: Number(c.speed_kmh) || 0, incline_pct: Number(c.incline_pct) || 0, level: Number(c.level) || 0,
				rpm: Number(c.rpm) || 0, spm: Number(c.spm) || 0, steps: Number(c.steps) || 0, distance_km: Number(c.distance_km) || 0, avg_hr: Number(c.avg_hr) || 0,
				kcal: Number(c.kcal) || 0, elev_m: Number(c.elev_m) || 0, floors: Number(c.floors) || 0
			});
		}
	}
	return out.sort((a, b) => a.date - b.date);
}

/** Geräte-Tabs: meist genutzt zuerst, bei Gleichstand zuletzt genutzt (G). */
export function deviceTabs(parts) {
	const by = {};
	for (const p of parts) {
		const d = (by[p.device] ||= { key: p.device, label: activityLabel(p.device) || p.device, count: 0, last: p.date });
		d.count++;
		if (p.date > d.last) d.last = p.date;
	}
	return Object.values(by).sort((a, b) => b.count - a.count || b.last - a.last);
}

/** Beginn des Zeitraums (Tage zurück, '' = alles). */
export function periodStart(days, now = new Date()) {
	const n = Number(days);
	if (!(n > 0)) return null;
	const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	d.setDate(d.getDate() - n);
	return d;
}
export const inPeriod = (parts, days, now = new Date()) => {
	const from = periodStart(days, now);
	return from ? parts.filter((p) => p.date >= from) : parts;
};
/** „In 30 Tagen“, „In 1 Jahr“, ohne Zeitraum „Insgesamt“. */
export const periodLabel = (days) => (days ? `In ${days === '365' ? '1 Jahr' : `${days} Tagen`}` : 'Insgesamt');
/** Umschalter erst, wenn der kürzeste Zeitraum etwas weglässt (sonst zeigte er überall dasselbe). */
export const periodUseful = (parts, now = new Date()) => inPeriod(parts, PERIODS[0][0], now).length < parts.length;

/** Kennzahlen eines Geräts, für die es Werte gibt; Hauptwert zuerst. */
export function metricsFor(device, parts) {
	const own = parts.filter((p) => p.device === device);
	const main = mainMetric(device, own);
	const keys = allowed(device).filter((k) => own.some((p) => metricValue(p, k) > 0));
	return [...new Set([...(main ? [main] : []), ...ORDER.filter((k) => keys.includes(k))])];
}
/** Hauptwert des Geräts: der erste aus der Liste, zu dem ein Wert vorliegt; null = keiner eingetragen. */
export function mainMetric(device, parts) {
	const own = parts.filter((p) => p.device === device);
	return (MAIN[device] || []).find((k) => own.some((p) => metricValue(p, k) > 0)) || null;
}

/** Verlauf einer Kennzahl: je Teil ein Punkt. */
export function cardioSeries(parts, device, key) {
	return parts.filter((p) => p.device === device && metricValue(p, key) > 0).map((p) => ({ date: p.date, value: metricValue(p, key), pending: p.pending, part: p }));
}

/** Summen des Zeitraums: Einheiten (Teile), Minuten, Distanz. */
export function cardioTotals(parts, device) {
	const own = parts.filter((p) => p.device === device);
	return { count: own.length, minutes: own.reduce((a, p) => a + p.minutes, 0), distance: Math.round(own.reduce((a, p) => a + p.distance_km, 0) * 100) / 100 };
}

const better = (m, a, b) => (m.lower ? a < b : a > b);
// L-E19: Aufwärmen und Cool-down zählen nie zu Dauer-Bestwerten (die Dauer gibt der Plan vor)
const SIDE_ROLES = new Set(['warm', 'cool']);
const counts = (m, p) => (!m.rate || p.minutes >= RECORD_MIN_MINUTES) && !(m === METRICS.minutes && SIDE_ROLES.has(p.role));
/** Bester Teil je Kennzahl (über alle Zeit): [{ key, label, value, text, date }]. Bei Gleichstand der frühere. */
export function cardioBests(parts, device) {
	const own = parts.filter((p) => p.device === device);
	const out = [];
	for (const key of ORDER) {
		const m = METRICS[key];
		if (!m.best || !allowed(device).includes(key)) continue;
		let best = null;
		for (const p of own) {
			const v = metricValue(p, key);
			if (!(v > 0) || !counts(m, p)) continue;
			if (!best || better(m, v, best.value)) best = { value: v, date: p.date };
		}
		if (best) out.push({ key, label: metricLabel(key, device), value: best.value, text: metricText(key, best.value, device), date: best.date });
	}
	return out;
}

/**
 * Neue Bestwerte der gerade gespeicherten Teile gegen alle früheren desselben Geräts. Nie „zum ersten Mal“: ohne
 * früheren Wert kein Bestwert. Je Gerät und Kennzahl höchstens einer.
 * → [{ key: 'cardio:<gerät>:<kennzahl>', type: 'cardio', name, device, metric, value, prev, prevDate }]
 */
export function findCardioRecords(fresh = [], before = []) {
	const out = [];
	for (const device of [...new Set(fresh.map((p) => p.device).filter(Boolean))]) {
		const prevBest = Object.fromEntries(cardioBests(before, device).map((b) => [b.key, b]));
		for (const b of cardioBests(fresh, device)) {
			const prev = prevBest[b.key];
			if (!prev || !better(METRICS[b.key], b.value, prev.value)) continue;
			out.push({ key: `cardio:${device}:${b.key}`, type: 'cardio', name: activityLabel(device) || device, device, metric: b.key, value: b.value, prev: prev.value, prevDate: prev.date.toISOString() });
		}
	}
	return out;
}
/** Teile einer noch nicht gespeicherten Einheit (cardio-Zeilen der Outbox) in der Form von `cardioParts`. */
export const partsOf = (cardio = [], started = new Date().toISOString(), kind = '') => cardioParts([{ id: '', started, kind, cardio }]);

/**
 * „Weniger Puls bei gleicher Leistung“: jüngster Teil mit Hauptwert und Puls gegen den frühesten Teil mit gleichem
 * Hauptwert (±SAME_LOAD) und Puls. Reine Gegenüberstellung, keine Bewertung; null ohne zwei passende Teile.
 */
export function pulseTrend(parts, device) {
	const key = mainMetric(device, parts);
	if (!key) return null;
	const own = parts.filter((p) => p.device === device && p.avg_hr > 0 && metricValue(p, key) > 0 && p.minutes >= RECORD_MIN_MINUTES);
	const last = own.at(-1);
	if (!last) return null;
	const load = metricValue(last, key);
	const first = own.find((p) => p !== last && Math.abs(metricValue(p, key) - load) <= load * SAME_LOAD);
	if (!first || first.date >= last.date) return null;
	return { key, load, loadText: metricText(key, load, device), from: first.avg_hr, to: last.avg_hr, since: first.date, diff: last.avg_hr - first.avg_hr };
}
export function pulseTrendText(t, fmtDay) {
	if (!t) return '';
	const word = t.diff < 0 ? `${-t.diff} Schläge weniger` : t.diff > 0 ? `${t.diff} Schläge mehr` : 'gleich';
	return `Bei ${t.loadText}: Ø${NB}Puls ${t.from} am ${fmtDay(t.since)}, zuletzt ${t.to} (${word}).`;
}

/** Werte des jüngsten Teils am Gerät, der überhaupt einen Wert trägt (für den Vorschlag „zuletzt …“); null ohne. */
export function lastCardioValues(parts, device) {
	// Summen (Distanz, kcal …) schlägt „Zuletzt“ nie vor: ein Teil nur mit Summen verdrängt kein älteres mit Stufe
	const fields = activityFields(device).filter((f) => !TOTAL_FIELDS.includes(f));
	return parts.filter((p) => p.device === device && fields.some((f) => p[f] > 0)).at(-1) || null;
}

/** Geräte mit eigenen Feldern, zu denen in `days` Tagen mindestens `min` Teile ohne jeden Wert stehen (Tipp „Werte eintragen“). */
export function devicesWithoutValues(parts, { now = new Date(), days = 28, min = 3 } = {}) {
	const recent = inPeriod(parts, days, now);
	return ACTIVITIES.filter((a) => {
		const own = recent.filter((p) => p.device === a.key);
		return own.length >= min && !own.some((p) => a.fields.some((f) => p[f] > 0));
	}).map((a) => a.key);
}
