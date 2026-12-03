// Bestwerte je Übung: schwerstes Gewicht (bei unterstützten Übungen: wenigste Unterstützung)
// und, beim bisherigen Bestgewicht, die meisten Wiederholungen. Bei 0 kg zählen nur Wiederholungen.

const best = (sets, assisted) => {
	const loaded = sets.filter((s) => s.kg > 0);
	if (!loaded.length) return { kg: 0, reps: Math.max(0, ...sets.map((s) => s.reps)) };
	const kg = assisted ? Math.min(...loaded.map((s) => s.kg)) : Math.max(...loaded.map((s) => s.kg));
	return { kg, reps: Math.max(...loaded.filter((s) => s.kg === kg).map((s) => s.reps)) };
};

/**
 * sets: [{ key, kg, reps }] der neuen Einheit; history: frühere Sätze [{ key, kg, reps }].
 * Liefert [{ key, type: 'kg' | 'reps' | 'first', kg, reps, prevKg?, prevReps? }].
 */
export function findRecords(sets, history, assistedKeys = new Set()) {
	const out = [];
	const keys = [...new Set(sets.map((s) => s.key))];
	for (const key of keys) {
		const now = sets.filter((s) => s.key === key && s.reps > 0);
		if (!now.length) continue;
		const assisted = assistedKeys.has(key);
		const prev = history.filter((s) => s.key === key && s.reps > 0);
		const n = best(now, assisted);
		if (!prev.length) { out.push({ key, type: 'first', ...n }); continue; }
		const p = best(prev, assisted);
		const heavier = n.kg > 0 && (p.kg === 0 || (assisted ? n.kg < p.kg : n.kg > p.kg));
		if (heavier) { out.push({ key, type: 'kg', ...n, prevKg: p.kg }); continue; }
		if (n.kg === p.kg) {
			const repsAt = Math.max(0, ...now.filter((s) => s.kg === p.kg).map((s) => s.reps));
			if (repsAt > p.reps) out.push({ key, type: 'reps', kg: p.kg, reps: repsAt, prevReps: p.reps });
		}
	}
	return out;
}

/**
 * Aufeinanderfolgende Wochen (bis zur letzten abgeschlossenen bzw. der laufenden, wenn schon erreicht)
 * mit erfülltem Kraft-Soll. Wochen ohne Kraft-Soll zählen nicht und unterbrechen die Serie nicht.
 */
export function weekStreak(weeks) {
	const met = (w) => w.kraft >= w.kraftSoll;
	let n = 0;
	const list = [...weeks];
	const current = list.pop();
	if (current && current.kraftSoll > 0 && met(current)) n++;
	for (let i = list.length - 1; i >= 0; i--) {
		if (!(list[i].kraftSoll > 0)) continue;
		if (!met(list[i])) break;
		n++;
	}
	return n;
}
