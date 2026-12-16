// Cardio-Aktivitäten (cardio_logs.device). fields: welche optionalen Intensitätsangaben passen.
// "laufband" und "gemischt" sind ältere Werte und bleiben für bestehende Einträge lesbar.

export const ACTIVITIES = [
	{ key: 'rad', label: 'Rad', fields: ['watts', 'rpm', 'distance_km'] },
	{ key: 'crosstrainer', label: 'Crosstrainer', fields: ['level', 'incline_pct', 'watts', 'spm', 'steps', 'distance_km'] },
	{ key: 'laufband_gehen', label: 'Laufband gehen', fields: ['speed_kmh', 'incline_pct', 'distance_km'] },
	{ key: 'laufband_laufen', label: 'Laufband laufen', fields: ['speed_kmh', 'incline_pct', 'distance_km'] },
	{ key: 'rudern', label: 'Rudern', fields: ['watts', 'distance_km'] },
	{ key: 'stepper', label: 'Stepper', fields: ['distance_km'] },
	{ key: 'gehen', label: 'Gehen (draußen)', fields: ['speed_kmh', 'distance_km'] },
	{ key: 'laufen', label: 'Laufen (draußen)', fields: ['speed_kmh', 'distance_km'] }
];

// Draußen ohne Gerät (Ausdauer draußen im Planvorschlag zuhause)
export const OUTDOOR_ACTIVITIES = ['gehen', 'laufen'];
export const isOutdoor = (key) => OUTDOOR_ACTIVITIES.includes(key);

/** Auswahl für einen Cardio-Teil: bei einer Draußen-Vorgabe die Draußen-Aktivitäten zuerst. */
export const activitiesFor = (preset) => (isOutdoor(preset) ? [...ACTIVITIES.filter((a) => isOutdoor(a.key)), ...ACTIVITIES.filter((a) => !isOutdoor(a.key))] : ACTIVITIES);

const LEGACY = { laufband: 'Laufband', gemischt: 'Gemischt' };

export const activityLabel = (key) => ACTIVITIES.find((a) => a.key === key)?.label || LEGACY[key] || '';
export const activityFields = (key) => ACTIVITIES.find((a) => a.key === key)?.fields || [];

// Vorgaben am Cardio-Block einer Routine: nur die Intensität wie bisher (alte Clients kennen keine weiteren Felder)
const PRESET = ['speed_kmh', 'incline_pct', 'watts'];
export const presetFields = (key) => activityFields(key).filter((f) => PRESET.includes(f) && !(key === 'crosstrainer' && f === 'incline_pct'));

export const DETAIL_LABELS = { speed_kmh: 'km/h', incline_pct: 'Steigung %', watts: 'Watt', level: 'Stufe', rpm: 'U/min', spm: 'Schritte/min', steps: 'Schritte', distance_km: 'Distanz km', avg_hr: 'Ø Puls' };
/** Beschriftung eines Felds; am Crosstrainer ist die Steigung eine Stufe des Geräts, kein Prozentwert. */
export const detailLabel = (field, device = '') => (field === 'incline_pct' && device === 'crosstrainer' ? 'Steigung' : DETAIL_LABELS[field] || field);

/** Alle optionalen Werte eines Cardio-Teils (cardio_logs), Reihenfolge wie in den Formularen. */
export const DETAIL_FIELDS = ['speed_kmh', 'incline_pct', 'watts', 'level', 'rpm', 'spm', 'steps', 'distance_km', 'avg_hr'];
// Ergebnis am Ende des Teils (vom Display abgelesen): erst nach dem Start des Timers bzw. im Abschluss gefragt (G)
export const RESULT_FIELDS = ['rpm', 'spm', 'steps', 'distance_km'];
// Hängen an der Dauer: nie als „zuletzt“ vorgeschlagen
const TOTAL_FIELDS = ['steps', 'distance_km'];
// [min (exklusiv bei 0), max, Nachkommastellen]; wie die Feldgrenzen der Collection
const RANGE = { avg_hr: [30, 230, 0], watts: [1, 1000, 0], speed_kmh: [0, 30, 1], incline_pct: [0, 30, 1], level: [1, 40, 0], rpm: [1, 250, 0], spm: [1, 300, 0], steps: [1, 100000, 0], distance_km: [0.01, 200, 2] };

/** Felder der Timer-Karte: Einstellungen des Geräts immer, Ergebnisse erst, wenn der Teil gelaufen ist (`ran`) oder schon ein Wert dasteht. */
export function cardFields(device, part = {}, ran = false) {
	return activityFields(device).filter((f) => ran || !RESULT_FIELDS.includes(f) || String(part[f] ?? '').trim() !== '');
}

/**
 * L-E18: Felder der Timer-Karte nach dem Start aufteilen. Sichtbar bleiben Felder mit Wert und die (höchstens) `n`
 * zuletzt am Gerät genutzten (`last` = letzter Teil am selben Gerät), aufgefüllt in Feldreihenfolge; der Rest steht
 * hinter „Weitere Werte (n)“. → { shown, more } in Feldreihenfolge.
 */
export function splitFields(fields, part = {}, last = null, n = 2) {
	const has = (f) => String(part?.[f] ?? '').trim() !== '';
	const used = fields.filter((f) => Number(last?.[f]) > 0).slice(0, n);
	const pick = new Set([...fields.filter(has), ...used]);
	for (const f of fields) if (pick.size < Math.max(n, used.length) && !pick.has(f)) pick.add(f);
	// Lohnt kein Aufklappen für ein einzelnes Feld: dann alles zeigen
	if (fields.length - pick.size <= 1) return { shown: [...fields], more: [] };
	return { shown: fields.filter((f) => pick.has(f)), more: fields.filter((f) => !pick.has(f)) };
}

export const ROWING_HINT = 'Rudern nur, wenn die Schulter es zulässt – nicht mit den Armen reißen.';

const num = (v) => {
	const n = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(n) ? n : null;
};
// Schritte sind ganze Zahlen: „4.560“ bzw. „4 560“ vom Display sind Tausender, kein Komma
const whole = (v) => num(String(v ?? '').replace(/[\s\u00a0.]/g, ''));

/** Optionale Detailwerte für cardio_logs; nur passende und gültige Angaben. */
export function cardioDetails(device, d = {}) {
	const out = {};
	for (const f of [...activityFields(device), 'avg_hr']) {
		const v = f === 'steps' ? whole(d[f]) : num(d[f]);
		if (v == null) continue;
		const [min, max, digits] = RANGE[f];
		if (v < min || v > max) continue;
		const p = 10 ** digits;
		out[f] = Math.round(v * p) / p;
	}
	return out;
}

const show = (f, v) => (f === 'steps' ? Number(v).toLocaleString('de-AT') : String(v).replace('.', ','));
const SHORT = { speed_kmh: (v) => `${v}\u00a0km/h`, incline_pct: (v, dev) => (dev === 'crosstrainer' ? `Steigung\u00a0${v}` : `${v}\u00a0% Steigung`), watts: (v) => `${v}\u00a0W`, level: (v) => `Stufe\u00a0${v}`, rpm: (v) => `${v}\u00a0U/min`, spm: (v) => `${v}\u00a0Schritte/min`, steps: (v) => `${v}\u00a0Schritte`, distance_km: (v) => `${v}\u00a0km` };
/** Werte eines Teils als Kurztext: „Stufe 8 · Steigung 6 · 150 Schritte/min“. */
export function detailsText(device, d = {}, fields = activityFields(device)) {
	return fields.filter((f) => Number(d[f]) > 0).map((f) => SHORT[f](show(f, d[f]), device)).join(' · ');
}

/**
 * Vorschlag „zuletzt …“ für leere Felder eines Teils: Werte des letzten Teils am selben Gerät, nie Summen wie
 * Schritte oder Distanz (hängen an der Dauer). Nichts wird still übernommen, erst „Übernehmen“ füllt die leeren Felder.
 * → { values: { feld: wert }, text } oder null.
 */
export function lastSuggestion(device, part = {}, last = null, fields = activityFields(device)) {
	if (!device || !last) return null;
	const values = {};
	for (const f of fields) {
		if (TOTAL_FIELDS.includes(f) || String(part[f] ?? '').trim() !== '' || !(Number(last[f]) > 0)) continue;
		values[f] = last[f];
	}
	const keys = Object.keys(values);
	return keys.length ? { values, text: detailsText(device, values, keys) } : null;
}
/** Vorschlag in die leeren Felder schreiben (Zahlen mit Komma wie von Hand eingegeben). */
export function applySuggestion(part, sug) {
	for (const [f, v] of Object.entries(sug?.values || {})) if (String(part[f] ?? '').trim() === '') part[f] = String(v).replace('.', ',');
	return part;
}
