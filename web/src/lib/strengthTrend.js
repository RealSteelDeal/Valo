import { isWork } from './sets.js';
import { trackingOf } from './exercises.js';
import { loadUnit } from './loadRef.js';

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
		const t = +new Date(e.started);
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

/** „40 kg × 8“ bzw. „× 12“ ohne Gewicht; `unit` nach dem Gewichtsbezug (M-08, z. B. „kg je Hantel“); geschützte Leerzeichen. */
export function setShort(s, unit = 'kg') {
	return s.kg ? `${String(s.kg).replace('.', ',')}\u00a0${unit}\u00a0×\u00a0${s.reps}` : `×\u00a0${s.reps}`;
}
