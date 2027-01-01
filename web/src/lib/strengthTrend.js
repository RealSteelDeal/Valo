import { serverDate } from './dates.js';
import { numDe } from './num.js';
import { isWork } from './sets.js';
import { trackingOf } from './exercises.js';
import { loadUnit, loadRefOf } from './loadRef.js';
import { REVIEW_BEFORE, REVIEW_REFS } from './loadRefReview.js';

/** Spanne, in der Anstrengung „etwa wie sonst“ gilt: ±15 % um den Schnitt (G). */
export const LOAD_BAND = 0.15;

/** Vergleich der Wochen-Anstrengung mit dem Schnitt als Wort statt Zahl (L-X04). */
export function loadCompare(now, avg) {
	if (!(avg > 0) || !(now > 0)) return '';
	if (now > avg * (1 + LOAD_BAND)) return 'mehr als sonst ↑';
	if (now < avg * (1 - LOAD_BAND)) return 'weniger als sonst ↓';
	return 'etwa wie sonst';
}

const DAY = 864e5;
/** Fenster der Karte „Kraft · letzte 4 Wochen“ (G): heute zurück 28 Tage gegen die 28 Tage davor. */
export const TREND_DAYS = 28;
export const TREND_MAX = 4;

/** Bester Arbeitssatz einer Einheit für eine Übung: schwerstes Gewicht, bei Gleichstand mehr Wdh. Gegengewicht: weniger ist besser. */
function bestSet(entry, key, assisted) {
	let best = null;
	for (const s of entry.sets || []) {
		if (s.key !== key || !isWork(s) || !(s.reps > 0)) continue;
		const kg = Number(s.kg) || 0;
		if (!best) { best = { kg, reps: s.reps }; continue; }
		const better = assisted ? kg < best.kg || (kg === best.kg && s.reps > best.reps) : kg > best.kg || (kg === best.kg && s.reps > best.reps);
		if (better) best = { kg, reps: s.reps };
	}
	return best;
}

function compare(a, b, assisted) {
	if (a.kg !== b.kg) return (assisted ? a.kg < b.kg : a.kg > b.kg) ? 1 : -1;
	if (a.reps !== b.reps) return a.reps > b.reps ? 1 : -1;
	return 0;
}

/**
 * Kraftverlauf der Hauptübungen (L-V01, G): je Übung der beste Arbeitssatz der letzten 28 Tage
 * gegen den besten der 28 Tage davor. Nur Übungen mit Einheiten in beiden Fenstern; zuerst die häufigsten.
 * `damped` (Schulter zuletzt ≥ 4 oder ärztliche Freigabe offen): neutrale Überschrift ohne Pfeile.
 */
export function strengthTrend(entries, exercises, { now = Date.now(), damped = false, max = TREND_MAX } = {}) {
	const from = now - TREND_DAYS * DAY;
	const before = from - TREND_DAYS * DAY;
	const byKey = new Map();
	for (const e of entries || []) {
		const t = +serverDate(e.started);
		if (!(t >= before) || t > now) continue;
		const recent = t >= from;
		for (const key of new Set((e.sets || []).filter(isWork).map((s) => s.key))) {
			const ex = exercises.find((x) => x.key === key);
			if (!ex || ex.kind !== 'kraft') continue;
			const assisted = trackingOf(ex) === 'assisted';
			const b = bestSet(e, key, assisted);
			if (!b) continue;
			const row = byKey.get(key) || { key, name: ex.name, unit: loadUnit(ex, trackingOf(ex)), assisted, n: 0, now: null, then: null };
			row.n += recent ? 1 : 0;
			const slot = recent ? 'now' : 'then';
			if (!row[slot] || compare(b, row[slot], assisted) > 0) row[slot] = b;
			byKey.set(key, row);
		}
	}
	const rows = [...byKey.values()]
		.filter((r) => r.now && r.then)
		.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'de'))
		.slice(0, max)
		.map((r) => ({ key: r.key, name: r.name, unit: r.unit, now: r.now, then: r.then, dir: compare(r.now, r.then, r.assisted) }));
	const up = rows.filter((r) => r.dir > 0).length;
	const headline = !rows.length ? '' : damped ? 'Verlauf deiner Hauptübungen' : up ? `${up} von ${rows.length} Übungen stärker` : 'Gehalten – das zählt auch';
	return { rows, up, headline, damped };
}

/** Karte „Kraft · von Anfang bis heute“ (Lukas 23. 12. 2026, G): erst, wenn die erste Einheit der Übung vor dem Fenster der letzten 4 Wochen liegt. */
export const JOURNEY_MAX = 4;

/**
 * Der lange Bogen je Hauptübung (Gegenstück zu „Von Anfang bis heute“ bei Ausdauer, nur gemessene Werte): bester
 * Arbeitssatz der ersten Einheit gegen den besten der letzten 28 Tage. Nur Übungen, deren erste Einheit älter als
 * dieses Fenster ist und die darin vorkommen; die häufigsten zuerst. `gain` nur bei einer Verbesserung (Rückschritte
 * hebt die Karte nicht hervor, Erfolge-Prinzip „nie bestrafen“); `damped` wie bei `strengthTrend`.
 * → { rows: [{ key, name, unit, first, now, dir, gain }], since (Date der frühesten ersten Einheit) | null, up, damped }
 */
export function strengthJourney(entries, exercises, { now = Date.now(), damped = false, max = JOURNEY_MAX, checked = {} } = {}) {
	const from = now - TREND_DAYS * DAY;
	const byKey = new Map();
	for (const e of entries || []) {
		const t = +serverDate(e.started);
		if (!Number.isFinite(t) || t > now) continue;
		for (const key of new Set((e.sets || []).filter(isWork).map((s) => s.key))) {
			const ex = exercises.find((x) => x.key === key);
			if (!ex || ex.kind !== 'kraft') continue;
			const assisted = trackingOf(ex) === 'assisted';
			const b = bestSet(e, key, assisted);
			if (!b) continue;
			const row = byKey.get(key) || { key, name: ex.name, unit: loadUnit(ex, trackingOf(ex)), assisted, review: !checked?.[key] && REVIEW_REFS.includes(loadRefOf(ex, trackingOf(ex))), n: 0, firstAt: Infinity, oldAt: Infinity, first: null, now: null };
			row.n++;
			if (!e.imported) row.oldAt = Math.min(row.oldAt, t);
			if (t < row.firstAt) { row.firstAt = t; row.first = b; }
			if (t >= from && (!row.now || compare(b, row.now, assisted) > 0)) row.now = b;
			byKey.set(key, row);
		}
	}
	const rows = [...byKey.values()]
		.filter((r) => r.now && r.firstAt < from && !(r.review && r.oldAt < REVIEW_BEFORE))
		.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'de'))
		.slice(0, max)
		.map((r) => {
			const dir = compare(r.now, r.first, r.assisted);
			return { key: r.key, name: r.name, unit: r.unit, first: r.first, firstAt: r.firstAt, now: r.now, dir, gain: dir > 0 ? gainText(r.first, r.now) : '' };
		});
	return { rows, since: rows.length ? new Date(Math.min(...rows.map((r) => r.firstAt))) : null, up: rows.filter((r) => r.dir > 0).length, damped };
}

const NB = '\u00a0';
const num = (v) => Math.abs(v).toLocaleString('de-AT', { maximumFractionDigits: 2 });
/** „+22,5 kg“ bzw. bei gleichem Gewicht „+3 Wdh“; Gegengewicht sinkt („−10 kg“). */
function gainText(a, b) {
	if (a.kg !== b.kg) return `${b.kg > a.kg ? '+' : '−'}${num(b.kg - a.kg)}${NB}kg`;
	return `+${b.reps - a.reps}${NB}Wdh`;
}

/** „40 kg × 8“ bzw. „× 12“ ohne Gewicht; `unit` nach dem Gewichtsbezug (M-08, z. B. „kg je Hantel“); geschützte Leerzeichen. */
export function setShort(s, unit = 'kg') {
	return s.kg ? `${numDe(s.kg)}\u00a0${unit}\u00a0×\u00a0${s.reps}` : `×\u00a0${s.reps}`;
}
