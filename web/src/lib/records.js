// Bestwerte je Übung, je nach Erfassungsart:
// • Gewicht × Wdh: schwerstes Gewicht und, beim bisherigen Bestgewicht, die meisten Wiederholungen
//   (bei 0 kg zählen nur Wiederholungen); Gegengewicht: wenigste Unterstützung.
// • Eigengewicht: meiste Wiederholungen.
// • Zeit: längste Haltezeit bei gleichem oder höherem Zusatzgewicht.
// Nur Arbeitssätze: Aufwärm- und Drop-Sätze sind weder Bestwert noch Vergleich.

import { serverDate } from './dates.js';
import { isWork } from './sets.js';

const best = (sets, assisted) => {
	// Gegengewicht: 0 kg (ohne Unterstützung) ist der beste Wert, kein fehlendes Gewicht (LOG1-02)
	if (assisted) {
		const done = sets.filter((s) => s.reps > 0);
		if (!done.length) return { kg: 0, reps: 0 };
		const kg = Math.min(...done.map((s) => Number(s.kg) || 0));
		return { kg, reps: Math.max(...done.filter((s) => (Number(s.kg) || 0) === kg).map((s) => s.reps)) };
	}
	const loaded = sets.filter((s) => s.kg > 0);
	if (!loaded.length) return { kg: 0, reps: Math.max(0, ...sets.map((s) => s.reps)) };
	const kg = assisted ? Math.min(...loaded.map((s) => s.kg)) : Math.max(...loaded.map((s) => s.kg));
	return { kg, reps: Math.max(...loaded.filter((s) => s.kg === kg).map((s) => s.reps)) };
};

// Ältere Aufrufer übergeben die Schlüssel der unterstützten Übungen als Set.
const trackingFn = (t) => (typeof t === 'function' ? t : (key) => (t?.has?.(key) ? 'assisted' : 'weight_reps'));

const secOf = (s) => Number(s.seconds) || 0;

function timeRecord(key, now, prev) {
	const top = now.reduce((a, s) => (secOf(s) > secOf(a) || (secOf(s) === secOf(a) && s.kg > a.kg) ? s : a));
	const kg = Number(top.kg) || 0;
	if (!prev.length) return { key, type: 'first', kg, reps: 0, seconds: secOf(top) };
	const atLoad = prev.filter((s) => (Number(s.kg) || 0) >= kg);
	const before = Math.max(0, ...(atLoad.length ? atLoad : prev).map(secOf));
	return secOf(top) > before ? { key, type: 'time', kg, reps: 0, seconds: secOf(top), prevSeconds: before } : null;
}

/**
 * sets: [{ key, kg, reps, seconds? }] der neuen Einheit; history: frühere Sätze gleicher Form.
 * tracking: Funktion Übungs-Key → Erfassungsart (oder ein Set unterstützter Übungen).
 * Liefert [{ key, type: 'kg' | 'reps' | 'time' | 'first', kg, reps, seconds?, prevKg?, prevReps?, prevSeconds? }].
 */
export function findRecords(sets, history, tracking = new Set()) {
	const trackingOf = trackingFn(tracking);
	// Auffällige Sätze ohne „Stimmt“ (set_logs.unsure, M-12) zählen weder als Bestwert noch als Vergleich
	sets = sets.filter((s) => isWork(s) && !s.unsure);
	history = history.filter((s) => isWork(s) && !s.unsure);
	const out = [];
	const keys = [...new Set(sets.map((s) => s.key))];
	for (const key of keys) {
		const t = trackingOf(key);
		if (t === 'time') {
			const now = sets.filter((s) => s.key === key && secOf(s) > 0);
			if (!now.length) continue;
			const r = timeRecord(key, now, history.filter((s) => s.key === key && secOf(s) > 0));
			if (r) out.push(r);
			continue;
		}
		const now = sets.filter((s) => s.key === key && s.reps > 0);
		if (!now.length) continue;
		const prev = history.filter((s) => s.key === key && s.reps > 0);
		if (t === 'bodyweight') {
			const reps = Math.max(...now.map((s) => s.reps));
			if (!prev.length) out.push({ key, type: 'first', kg: 0, reps });
			else {
				const before = Math.max(...prev.map((s) => s.reps));
				if (reps > before) out.push({ key, type: 'reps', kg: 0, reps, prevReps: before });
			}
			continue;
		}
		const assisted = t === 'assisted';
		const n = best(now, assisted);
		if (!prev.length) { out.push({ key, type: 'first', ...n }); continue; }
		const p = best(prev, assisted);
		const heavier = assisted ? n.kg < p.kg : n.kg > 0 && (p.kg === 0 || n.kg > p.kg);
		if (heavier) { out.push({ key, type: 'kg', ...n, prevKg: p.kg }); continue; }
		if (n.kg === p.kg) {
			const repsAt = Math.max(0, ...now.filter((s) => s.kg === p.kg).map((s) => s.reps));
			if (repsAt > p.reps) out.push({ key, type: 'reps', kg: p.kg, reps: repsAt, prevReps: p.reps });
		}
	}
	return out;
}

/**
 * Datum des bisherigen Bestwerts (Erfolge D2 „vorher (Datum) → heute“, Animationen M2; rein): Start der frühesten
 * Einheit, in der ein Arbeitssatz der Übung den Vergleichswert aus `findRecords` erreicht hat (`prevKg`, beim
 * Bestgewicht `prevReps`, `prevSeconds`). entries: Einheiten aus `buildEntries` vor dieser Einheit. → ISO-Text oder ''.
 */
export function prevBestDate(r, entries = []) {
	if (!r || r.type === 'first') return '';
	const kgOf = (s) => Number(s.kg) || 0;
	const mine = (s) => s.key === r.key && isWork(s);
	// Zeit wie `timeRecord`: verglichen wird mit Sätzen mit mindestens dem Zusatzgewicht, nur ohne solche mit allen.
	const atLoad = r.type === 'time' && entries.some((e) => (e.sets || []).some((s) => mine(s) && secOf(s) > 0 && kgOf(s) >= kgOf(r)));
	const hit = (s) => {
		if (!mine(s)) return false;
		if (r.type === 'kg') return s.reps > 0 && kgOf(s) === r.prevKg;
		if (r.type === 'time') return secOf(s) === r.prevSeconds && (!atLoad || kgOf(s) >= kgOf(r));
		// Ohne Gewicht (Eigengewicht, 0 kg) vergleicht `findRecords` die Wdh über alle Sätze, mit Gewicht beim Bestgewicht.
		return s.reps === r.prevReps && (kgOf(r) === 0 || kgOf(s) === kgOf(r));
	};
	// nach der Zeit sortiert, nicht als Text: „… …Z“ (PocketBase) stünde sonst vor „…T…Z“ (Outbox) desselben Tags (A35)
	const at = (v) => +serverDate(v);
	const found = [...entries].filter((e) => (e.sets || []).some(hit)).map((e) => String(e.started || '')).filter(Boolean).sort((a, b) => at(a) - at(b));
	return found[0] || '';
}

/**
 * Meiste Wiederholungen je Gewicht einer Übung (Auswertung → Übungen), nur Gewicht × Wdh und Gegengewicht.
 * entries: Einheiten aus `buildEntries` (Server + Outbox). Nur Arbeitssätze mit kg > 0 und Wdh > 0; Gewicht auf
 * 0,25 kg gerundet. Je Gewicht die meisten Wdh und die Einheit, in der dieser Wert zuerst erreicht wurde.
 * `beaten`: ein schwereres Gewicht (Gegengewicht: weniger Unterstützung) mit mindestens so vielen Wdh.
 * `trophy`: die nicht übertroffene Zeile mit dem jüngsten Datum (genau eine). Sortiert nach Gewicht absteigend,
 * Gegengewicht aufsteigend (G). Andere Erfassungsarten und nur 0 kg: [].
 * Liefert [{ kg, reps, date, pending, beaten, trophy }].
 */
export function repRecords(entries, key, tracking = 'weight_reps') {
	const t = tracking || 'weight_reps';
	if (t !== 'weight_reps' && t !== 'assisted') return [];
	const assisted = t === 'assisted';
	const byKg = new Map();
	const list = [...entries].sort((a, b) => serverDate(a.started) - serverDate(b.started));
	for (const e of list) {
		const date = serverDate(e.started);
		if (Number.isNaN(date.getTime())) continue;
		for (const set of e.sets || []) {
			if (set.key !== key || !isWork(set)) continue;
			const kg = Math.round((Number(set.kg) || 0) * 4) / 4;
			const reps = Number(set.reps) || 0;
			if (kg < 0 || reps <= 0 || (kg === 0 && !assisted)) continue;
			const row = byKg.get(kg);
			// Gleicher Wert später: das Datum des ersten Erreichens bleibt.
			if (!row || reps > row.reps) byKg.set(kg, { kg, reps, date, pending: !!e.pending });
		}
	}
	const better = (a, b) => (assisted ? a.kg < b.kg : a.kg > b.kg);
	const rows = [...byKg.values()]
		.sort((a, b) => (assisted ? a.kg - b.kg : b.kg - a.kg))
		.map((r, _, all) => ({ ...r, beaten: all.some((o) => better(o, r) && o.reps >= r.reps), trophy: false }));
	let top = null;
	for (const r of rows) if (!r.beaten && (!top || r.date > top.date)) top = r;
	if (top) top.trophy = true;
	return rows;
}

const withKey = (key, list) => list.map((x) => ({ ...x, key }));

/**
 * Bestwert live: Satz `set` der Übung `key` gegen den Verlauf und die früheren Arbeitssätze dieser Einheit
 * (`earlier`). „Zum ersten Mal“ gilt live nicht (ohne Verlauf wäre jeder Satz ein Bestwert).
 * Liefert den Rekord (ohne 'first') oder null.
 */
export function liveRecord(key, set, earlier, history, tracking) {
	const now = withKey(key, [set]);
	const vsHistory = findRecords(now, history, tracking)[0];
	if (!vsHistory || vsHistory.type === 'first') return null;
	return findRecords(now, [...history, ...withKey(key, earlier || [])], tracking)[0] || null;
}

/**
 * Index in `sets` (Arbeitssätze dieser Einheit für `key`, in Erfassungsreihenfolge) des ersten Satzes mit dem
 * besten neuen Wert, sonst -1. Genau ein Satz je Übung trägt die Markierung.
 */
export function recordSetIndex(key, sets, history, tracking) {
	const r = findRecords(withKey(key, sets), history, tracking).find((x) => x.type !== 'first');
	if (!r) return -1;
	const n = (v) => Number(v) || 0;
	return sets.findIndex((s) => isWork(s) && (r.type === 'time' ? n(s.seconds) === r.seconds && n(s.kg) === n(r.kg) : n(s.kg) === n(r.kg) && n(s.reps) === r.reps));
}

/**
 * Aufeinanderfolgende Wochen (bis zur letzten abgeschlossenen bzw. der laufenden, wenn schon erreicht)
 * mit erfülltem Kraft-Soll. Wochen ohne Kraft-Soll zählen nicht und unterbrechen die Serie nicht.
 * `paused(week)` (optional, Erfolge EF-1 = Paket 3 P3-4, G): Eine pausierte Woche verhält sich wie eine Woche ohne
 * Soll; ist ihr Kraft-Soll trotzdem erfüllt, zählt sie mit („Pause schützt, bestraft aber nicht“). Ohne `paused`
 * wie bisher.
 */
export function weekStreak(weeks, { paused } = {}) {
	const met = (w) => w.kraft >= w.kraftSoll;
	let n = 0;
	const list = [...weeks];
	const current = list.pop();
	if (current && current.kraftSoll > 0 && met(current)) n++;
	for (let i = list.length - 1; i >= 0; i--) {
		if (!(list[i].kraftSoll > 0)) continue;
		if (!met(list[i])) {
			if (paused?.(list[i])) continue;
			break;
		}
		n++;
	}
	return n;
}

/**
 * Bestwerte einer gespeicherten Einheit (Teilen, P56-2): Vergleich nur mit Einheiten, die **vor** ihr begonnen haben,
 * unabhängig davon, wann sie gespeichert wurden; die Einheit selbst nie. entry/entries aus `buildEntries`.
 */
export function recordsAt(entry, entries = [], tracking = new Set()) {
	const t0 = serverDate(entry.started).getTime();
	const id = entry.id || entry.client_id;
	const before = entries.filter((e) => e !== entry && (e.id || e.client_id) !== id && serverDate(e.started).getTime() < t0);
	return findRecords(entry.sets || [], before.flatMap((e) => e.sets || []), tracking);
}

/**
 * Letzte Bestwerte über alle Übungen (L-W02): je Einheit die neuen Bestwerte gegen alle früher begonnenen,
 * ohne „zum ersten Mal“. Neueste zuerst. → [{ key, type, kg, reps, seconds?, date }]
 */
export function recentRecords(entries = [], tracking = new Set()) {
	const sorted = [...entries].sort((a, b) => serverDate(a.started) - serverDate(b.started));
	// Frühere Sätze je Übung (Code-Review 23. 12. 2026, LOG1-06): `findRecords` vergleicht nur Sätze derselben Übung,
	// bekam aber je Einheit den ganzen bisherigen Verlauf und filterte ihn je Übung neu (quadratisch).
	const byKey = new Map();
	const out = [];
	for (const e of sorted) {
		const sets = e.sets || [];
		const history = [...new Set(sets.map((s) => s.key))].flatMap((k) => byKey.get(k) || []);
		for (const r of findRecords(sets, history, tracking)) if (r.type !== 'first') out.push({ ...r, date: serverDate(e.started) });
		for (const s of sets) {
			if (!byKey.has(s.key)) byKey.set(s.key, []);
			byKey.get(s.key).push(s);
		}
	}
	return out.reverse();
}
