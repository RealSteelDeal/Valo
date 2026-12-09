// Cardio-Aktivitäten (cardio_logs.device). fields: welche optionalen Intensitätsangaben passen.
// "laufband" und "gemischt" sind ältere Werte und bleiben für bestehende Einträge lesbar.

export const ACTIVITIES = [
	{ key: 'rad', label: 'Rad', fields: ['watts'] },
	{ key: 'crosstrainer', label: 'Crosstrainer', fields: ['level', 'watts'] },
	{ key: 'laufband_gehen', label: 'Laufband gehen', fields: ['speed_kmh', 'incline_pct'] },
	{ key: 'laufband_laufen', label: 'Laufband laufen', fields: ['speed_kmh', 'incline_pct'] },
	{ key: 'rudern', label: 'Rudern', fields: ['watts'] },
	{ key: 'stepper', label: 'Stepper', fields: [] },
	{ key: 'gehen', label: 'Gehen (draußen)', fields: ['speed_kmh'] },
	{ key: 'laufen', label: 'Laufen (draußen)', fields: ['speed_kmh'] }
];

// Draußen ohne Gerät (Ausdauer draußen im Planvorschlag zuhause)
export const OUTDOOR_ACTIVITIES = ['gehen', 'laufen'];
export const isOutdoor = (key) => OUTDOOR_ACTIVITIES.includes(key);

/** Auswahl für einen Cardio-Teil: bei einer Draußen-Vorgabe die Draußen-Aktivitäten zuerst. */
export const activitiesFor = (preset) => (isOutdoor(preset) ? [...ACTIVITIES.filter((a) => isOutdoor(a.key)), ...ACTIVITIES.filter((a) => !isOutdoor(a.key))] : ACTIVITIES);

const LEGACY = { laufband: 'Laufband', gemischt: 'Gemischt' };

export const activityLabel = (key) => ACTIVITIES.find((a) => a.key === key)?.label || LEGACY[key] || '';
export const activityFields = (key) => ACTIVITIES.find((a) => a.key === key)?.fields || [];

export const DETAIL_LABELS = { speed_kmh: 'km/h', incline_pct: 'Steigung %', watts: 'Watt', level: 'Stufe', avg_hr: 'Ø Puls' };

// Widerstandsstufe (Crosstrainer): Geräte haben meist 16 bis 25 Stufen; 30 lässt Luft nach oben (G).
export const LEVEL_MAX = 30;

export const ROWING_HINT = 'Rudern nur, wenn die Schulter es zulässt – nicht mit den Armen reißen.';

const num = (v) => {
	const n = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(n) ? n : null;
};

/** Optionale Detailwerte für cardio_logs; nur passende und gültige Angaben. */
export function cardioDetails(device, d = {}) {
	const out = {};
	for (const f of [...activityFields(device), 'avg_hr']) {
		const v = num(d[f]);
		if (v == null) continue;
		if (f === 'avg_hr' && (v < 30 || v > 230)) continue;
		if (f === 'watts' && (v <= 0 || v > 1000)) continue;
		if (f === 'level' && (v < 1 || v > LEVEL_MAX)) continue;
		if ((f === 'speed_kmh' || f === 'incline_pct') && (v < 0 || v > 30)) continue;
		out[f] = f === 'watts' || f === 'avg_hr' || f === 'level' ? Math.round(v) : Math.round(v * 10) / 10;
	}
	return out;
}
