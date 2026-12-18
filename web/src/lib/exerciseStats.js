// Gemeinsame Übungsseite (Variante A, Lukas 18. 12. 2026): Kennzahlen der Reiter „Verlauf“ und „Bestwerte“ aus
// der Reihe je Einheit (`exerciseSeries` in stats.js). Rein, damit Einheit, Plan und Verlauf dasselbe zeigen.

/** Kennzahlen je Erfassungsart: [Schlüssel in der Reihe, Segment, Einheit, Überschrift]. */
export const EX_METRICS = {
	weight_reps: [['kg', 'Gewicht', 'kg', 'Bester Satz'], ['reps', 'Wdh', 'Wdh', 'Ø Wiederholungen pro Satz'], ['volume', 'Volumen', 'kg', 'Volumen (kg × Wdh)']],
	assisted: [['kg', 'Gegengewicht', 'kg', 'Geringstes Gegengewicht'], ['reps', 'Wdh', 'Wdh', 'Ø Wiederholungen pro Satz']],
	bodyweight: [['maxReps', 'Meiste Wdh', 'Wdh', 'Meiste Wiederholungen'], ['reps', 'Ø Wdh', 'Wdh', 'Ø Wiederholungen pro Satz']],
	time: [['seconds', 'Haltezeit', 's', 'Längste Haltezeit (s)'], ['kg', 'Zusatzgewicht', 'kg', 'Zusatzgewicht']]
};

export const metricsOf = (tracking) => EX_METRICS[tracking] || EX_METRICS.weight_reps;

/** Bestwert einer Kennzahl über die Reihe; beim Gegengewicht ist weniger besser. */
export function bestValue(series, key, tracking) {
	const vals = series.map((p) => p[key]).filter((v) => Number.isFinite(v));
	if (!vals.length) return 0;
	return tracking === 'assisted' && key === 'kg' ? Math.min(...vals) : Math.max(...vals);
}

/**
 * Kacheln des Reiters „Bestwerte“: je Erfassungsart die Werte, die es dort gibt, ohne leere (nie „0 kg“).
 * [{ key, label, value, unit }]
 */
export function bestTiles(series, tracking = 'weight_reps') {
	if (!series.length) return [];
	const t = tracking || 'weight_reps';
	const tiles = {
		weight_reps: [['kg', 'Schwerster Satz', 'kg'], ['maxReps', 'Meiste Wdh', ''], ['volume', 'Bestes Volumen', 'kg']],
		assisted: [['kg', 'Geringstes Gegengewicht', 'kg'], ['maxReps', 'Meiste Wdh', '']],
		bodyweight: [['maxReps', 'Meiste Wdh', ''], ['reps', 'Bester Ø je Satz', '']],
		time: [['seconds', 'Längste Haltezeit', 's'], ['kg', 'Meistes Zusatzgewicht', 'kg']]
	}[t] || [];
	return tiles
		.map(([key, label, unit]) => ({ key, label, unit, value: bestValue(series, key, t) }))
		// beim Gegengewicht ist 0 kg der beste Wert („ohne Gegengewicht“), sonst fallen leere Werte weg
		.filter((x) => x.value > 0 || (t === 'assisted' && x.key === 'kg'));
}
