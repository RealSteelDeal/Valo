// „Von Anfang bis heute“ je Cardio-Gerät (rein, 9. 12. 2026): Startwert, heutiger Wert und ein voraussichtliches Ziel.
// Werte trägt die App erst seit dem 9. 12. 2026; für Geräte, die schon vorher genutzt wurden, rechnet sie den Start
// aus dem ersten gemessenen Wert zurück. Das ist eine Annahme, keine Messung: Alle Raten und Grenzen sind
// Gestaltungsentscheidungen (G), keine geprüfte Quelle. Der Schätzwert wird nie gespeichert und geht nie in
// Bestwerte, Summen, Diagramm, CSV, Mitteilungen oder Apple Health; er hängt nur an echten, unveränderlichen Daten
// (erste Einheit am Gerät, erster gemessener Wert, Gewichtseinträge) und wandert deshalb nicht.
import { METRICS, metricValue, metricText, mainMetric } from './cardioStats.js';

const NB = ' ';
const DAY = 86400000;

// Rückrechnung: je Trainingswoche (Kalenderwoche mit mindestens einem Teil am Gerät) 1 %, höchstens 20 % (G)
export const GAIN_PER_WEEK = 0.01;
export const GAIN_MAX = 0.2;
// Geräte, an denen das Körpergewicht getragen wird: gleiches Tempo kostet mit mehr Gewicht mehr (G)
export const WEIGHT_BEARING = ['laufband_gehen', 'laufband_laufen', 'laufband', 'gehen', 'laufen', 'stepper'];
// Gewichtsfaktor höchstens ±15 %, Gewichtseintrag höchstens 30 Tage vom Stichtag entfernt (G)
export const WEIGHT_CLAMP = 0.15;
export const WEIGHT_DAYS = 30;
// Ziel: 12 Wochen voraus; eigener Trend ab 3 Werten über 21 Tage, sonst Annahme 0,5 % pro Woche; höchstens 15 % (G)
export const GOAL_WEEKS = 12;
export const GOAL_PER_WEEK = 0.005;
export const GOAL_MAX = 0.15;
export const TREND_MIN_POINTS = 3;
export const TREND_MIN_DAYS = 21;

// Kennzahlen des Vergleichs: Hauptwert des Geräts und, wo sie nicht dasselbe sagt, die Distanz je 10 min
const SPEED_KEYS = ['speed', 'pace'];

const mondayKey = (d) => {
	const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
	m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
	return `${m.getFullYear()}-${m.getMonth()}-${m.getDate()}`;
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Runden je Kennzahl: Watt auf 5, Stufe und Schritte/min ganz, sonst wie angezeigt. */
export function roundMetric(key, v) {
	if (key === 'watts') return Math.round(v / 5) * 5;
	if (key === 'level') return Math.max(1, Math.round(v));
	if (key === 'spm') return Math.round(v);
	if (key === 'dist10') return Math.round(v * 100) / 100;
	if (key === 'pace') return Math.round(v * 60) / 60;
	return Math.round(v * 10) / 10;
}

/** Gewicht (kg) am nächsten Eintrag um `date`, höchstens WEIGHT_DAYS entfernt; null ohne. */
export function weightAt(body = [], date) {
	let best = null;
	for (const e of body || []) {
		if (!(Number(e?.kg) > 0) || !e.date) continue;
		const dist = Math.abs(new Date(`${e.date}T12:00:00`) - date);
		if (dist <= WEIGHT_DAYS * DAY && (!best || dist < best.dist)) best = { kg: Number(e.kg), dist };
	}
	return best ? best.kg : null;
}

/** Kalenderwochen mit mindestens einem Teil am Gerät vor der Woche des ersten gemessenen Werts. */
export function trainedWeeks(own, anchor) {
	const stop = mondayKey(anchor.date);
	return new Set(own.filter((p) => p.date < anchor.date).map((p) => mondayKey(p.date)).filter((k) => k !== stop)).size;
}

const change = (m, from, to) => (from > 0 ? (m.lower ? (from - to) / from : (to - from) / from) : 0);

function goalOf(key, measured, now) {
	const m = METRICS[key];
	const last = measured.at(-1);
	const value = metricValue(last, key);
	const span = (last.date - measured[0].date) / DAY;
	let rel = GOAL_PER_WEEK * GOAL_WEEKS;
	let basis = 'assumed';
	if (measured.length >= TREND_MIN_POINTS && span >= TREND_MIN_DAYS) {
		// Ausgleichsgerade über die echten Werte, Steigung je Tag
		const xs = measured.map((p) => (p.date - measured[0].date) / DAY);
		const ys = measured.map((p) => metricValue(p, key));
		const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
		const my = ys.reduce((a, b) => a + b, 0) / ys.length;
		const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
		const slope = den > 0 ? xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den : 0;
		const perWeek = ((m.lower ? -slope : slope) * 7) / value;
		rel = clamp(perWeek * GOAL_WEEKS, 0, GOAL_MAX);
		basis = rel > 0 ? 'trend' : 'hold';
	}
	let goal = roundMetric(key, m.lower ? value / (1 + rel) : value * (1 + rel));
	// eine ganze Stufe ist der kleinste Schritt: sonst stünde als Ziel der heutige Wert
	if (key === 'level' && basis !== 'hold' && goal <= value) goal = value + 1;
	if (basis === 'hold') goal = value;
	const date = new Date(now.getTime() + GOAL_WEEKS * 7 * DAY);
	return { value: goal, text: metricText(key, goal), basis, rel, date, points: measured.length };
}

function rowOf(key, own, { body, device, now }) {
	const m = METRICS[key];
	const measured = own.filter((p) => metricValue(p, key) > 0);
	if (!measured.length) return null;
	const first = own[0];
	const anchor = measured[0];
	const last = measured.at(-1);
	const anchorValue = metricValue(anchor, key);
	const todayValue = metricValue(last, key);
	const start = { value: anchorValue, date: anchor.date, estimated: false };
	let why = null;
	if (first.date < anchor.date) {
		const weeks = trainedWeeks(own, anchor);
		const gain = Math.min(GAIN_MAX, weeks * GAIN_PER_WEEK);
		let weight = null;
		if (WEIGHT_BEARING.includes(device)) {
			const then = weightAt(body, first.date);
			const at = weightAt(body, anchor.date);
			weight = then && at ? { then, at, factor: clamp(at / then, 1 - WEIGHT_CLAMP, 1 + WEIGHT_CLAMP) } : { missing: true };
		}
		const factor = (1 - gain) * (weight?.factor || 1);
		const value = roundMetric(key, m.lower ? anchorValue / factor : anchorValue * factor);
		// ohne erkennbaren Abstand (z. B. erste Einheit in derselben Woche) bleibt der gemessene Wert der Start
		if (weeks > 0 || weight?.factor) {
			Object.assign(start, { value, date: first.date, estimated: true });
			why = { weeks, gain, weight, anchor: { value: anchorValue, text: metricText(key, anchorValue), date: anchor.date } };
		}
	}
	return {
		key, label: m.label,
		start: { ...start, text: metricText(key, start.value) },
		today: { value: todayValue, text: metricText(key, todayValue), date: last.date },
		// nur ein Wert und keine Schätzung: noch kein Vergleich
		single: !start.estimated && anchor === last,
		change: change(m, start.value, todayValue),
		why,
		goal: goalOf(key, measured, now)
	};
}

/**
 * Vergleich je Gerät: { device, first (Datum der ersten Einheit am Gerät), count, rows, minutes { start, today } }.
 * rows: Hauptwert zuerst, dazu Distanz je 10 min, wenn der Hauptwert kein Tempo ist. null ohne Teil bzw. ohne Wert.
 */
export function cardioJourney(parts = [], device, { body = [], now = new Date() } = {}) {
	const own = parts.filter((p) => p.device === device);
	if (!own.length) return null;
	const main = mainMetric(device, own);
	const keys = [...new Set([main, SPEED_KEYS.includes(main) ? null : 'dist10'].filter(Boolean))];
	const rows = keys.map((k) => rowOf(k, own, { body, device, now })).filter(Boolean);
	if (!rows.length) return null;
	return {
		device, first: own[0].date, count: own.length, rows,
		estimated: rows.some((r) => r.start.estimated),
		minutes: { start: own[0].minutes, today: own.at(-1).minutes }
	};
}

/** Wert und Einheit getrennt für die Kennzahlenzeile: { value: '152', unit: 'Schritte/min' }, Stufe als „Stufe 8“. */
export function metricParts(key, value) {
	const m = METRICS[key];
	if (key === 'level' || !m.unit) return { value: metricText(key, value), unit: '' };
	return { value: m.fmt ? m.fmt(value) : Number(value).toLocaleString('de-AT', { maximumFractionDigits: m.digits ?? 1 }), unit: m.unit };
}

const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100))}${NB}%`;
/** „+12 %“ bzw. „−4 %“ (Verbesserung positiv, auch bei min/km). */
export const changeText = (row) => pct(row.change);

/** Herleitung des Schätzwerts als Zeilen für die Blase; [] ohne Schätzung. */
export function journeyWhy(row, fmtDay) {
	const w = row?.why;
	if (!w) return [];
	const out = [`Erste Einheit an diesem Gerät am ${fmtDay(row.start.date)}, der erste eingetragene Wert stammt vom ${fmtDay(w.anchor.date)} (${w.anchor.text}).`];
	if (w.weeks > 0) out.push(`Zurückgerechnet: ${w.weeks} Trainingswoche${w.weeks === 1 ? '' : 'n'} davor × 1${NB}% = ${Math.round(w.gain * 100)}${NB}% weniger (höchstens 20${NB}%).`);
	if (w.weight?.factor) {
		const kg = (v) => `${Number(v).toLocaleString('de-AT', { maximumFractionDigits: 1 })}${NB}kg`;
		out.push(`Gewicht damals ${kg(w.weight.then)}, am ${fmtDay(w.anchor.date)} ${kg(w.weight.at)}: Beim Gehen und Laufen trägst du es mit, das Tempo ist um ${pct(w.weight.factor - 1)} angepasst.`);
	} else if (w.weight?.missing) out.push('Ohne Gewichtseintrag aus beiden Zeiträumen bleibt das Gewicht unberücksichtigt.');
	out.push('Das ist eine Annahme, keine Messung. Geschätzte Werte werden nicht gespeichert und zählen nie zu Bestwerten, Summen oder Diagramm.');
	return out;
}

/** Ein Satz zum Ziel: woraus es kommt. */
export function goalWhy(row) {
	const g = row?.goal;
	if (!g) return '';
	if (g.basis === 'trend') return `Aus deinen ${g.points} eingetragenen Werten weitergerechnet (${pct(g.rel)} in ${GOAL_WEEKS} Wochen, höchstens 15${NB}%). Kein Versprechen.`;
	if (g.basis === 'hold') return 'Deine letzten Werte zeigen gerade nicht nach oben. Ziel ist, den Wert zu halten.';
	return `Für einen eigenen Trend braucht es 3 Werte über 3 Wochen. Bis dahin eine Annahme: 0,5${NB}% pro Woche. Kein Versprechen.`;
}
