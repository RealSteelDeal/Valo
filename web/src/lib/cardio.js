// Cardio-Aktivitäten (cardio_logs.device). Je Gerät zwei Werte sichtbar (`main`, in der Reihenfolge der Konsole: Steigung
// bzw. Widerstand links, Tempo rechts) und drei hinter „Weitere Werte“ (`more`); Ø Puls steht immer davor (Lukas 18. 12. 2026,
// recherchiert an der deutschen Anleitung der Life-Fitness-Konsole und am Concept2-Monitor). `legacy`: früher abgefragt, wird
// nicht mehr angeboten, bleibt aber gespeichert, lesbar und beim Bearbeiten erhalten.
// "laufband" und "gemischt" sind ältere Werte und bleiben für bestehende Einträge lesbar.

export const ACTIVITIES = [
	{ key: 'rad', label: 'Rad', main: ['level', 'rpm'], more: ['watts', 'distance_km', 'kcal'] },
	{ key: 'crosstrainer', label: 'Crosstrainer', main: ['incline_pct', 'level'], more: ['spm', 'watts', 'distance_km'], legacy: ['steps'] },
	{ key: 'laufband_gehen', label: 'Laufband gehen', main: ['incline_pct', 'speed_kmh'], more: ['distance_km', 'elev_m', 'kcal'] },
	{ key: 'laufband_laufen', label: 'Laufband laufen', main: ['incline_pct', 'speed_kmh'], more: ['distance_km', 'elev_m', 'kcal'] },
	{ key: 'rudern', label: 'Rudern', main: ['level', 'spm'], more: ['watts', 'distance_km', 'kcal'] },
	{ key: 'stepper', label: 'Stepper', main: ['level', 'spm'], more: ['floors', 'steps', 'kcal'], legacy: ['distance_km'] },
	{ key: 'gehen', label: 'Gehen (draußen)', main: ['speed_kmh', 'distance_km'], more: ['steps', 'elev_m', 'kcal'] },
	{ key: 'laufen', label: 'Laufen (draußen)', main: ['speed_kmh', 'distance_km'], more: ['steps', 'elev_m', 'kcal'] }
].map((a) => ({ ...a, fields: [...a.main, ...a.more], legacy: a.legacy || [] }));

// Draußen ohne Gerät (Ausdauer draußen im Planvorschlag zuhause)
export const OUTDOOR_ACTIVITIES = ['gehen', 'laufen'];
export const isOutdoor = (key) => OUTDOOR_ACTIVITIES.includes(key);

/** Auswahl für einen Cardio-Teil: bei einer Draußen-Vorgabe die Draußen-Aktivitäten zuerst. */
export const activitiesFor = (preset) => (isOutdoor(preset) ? [...ACTIVITIES.filter((a) => isOutdoor(a.key)), ...ACTIVITIES.filter((a) => !isOutdoor(a.key))] : ACTIVITIES);

const LEGACY = { laufband: 'Laufband', gemischt: 'Gemischt' };

export const activityLabel = (key) => ACTIVITIES.find((a) => a.key === key)?.label || LEGACY[key] || '';
const activity = (key) => ACTIVITIES.find((a) => a.key === key);
/** Felder, die die App für das Gerät abfragt (sichtbare zuerst). */
export const activityFields = (key) => activity(key)?.fields || [];
export const mainFields = (key) => activity(key)?.main || [];
export const moreFields = (key) => activity(key)?.more || [];
/** Alle Felder, die ein Teil am Gerät tragen kann: abgefragte und früher abgefragte (`legacy`). */
export const storedFields = (key) => [...activityFields(key), ...(activity(key)?.legacy || [])];

/** Felder zum Bearbeiten eines Teils: alle abgefragten und früher abgefragte, die einen Wert tragen (bleiben sichtbar). */
export function editFields(key, part = {}) {
	const asked = activityFields(key);
	return [...asked, ...(activity(key)?.legacy || []).filter((f) => !asked.includes(f) && Number(String(part?.[f] ?? '').replace(/[\s\u00a0.]/g, '').replace(',', '.')) > 0)];
}

// Vorgaben am Cardio-Block einer Routine: nur die Intensität wie bisher (alte Clients kennen keine weiteren Felder)
const PRESET = ['speed_kmh', 'incline_pct', 'watts'];
export const presetFields = (key) => activityFields(key).filter((f) => PRESET.includes(f) && !(key === 'crosstrainer' && f === 'incline_pct'));

export const DETAIL_LABELS = { speed_kmh: 'km/h', incline_pct: 'Steigung %', watts: 'Watt', level: 'Stufe', rpm: 'U/min', spm: 'Schritte/min', steps: 'Schritte', distance_km: 'Strecke km', kcal: 'kcal', elev_m: 'Höhenmeter', floors: 'Stockwerke', avg_hr: 'Ø Puls' };
// Am Crosstrainer ist die Steigung eine Stufe des Geräts (kein Prozentwert); am Rudergerät heißt die Stufe Widerstand
// (Luftklappe 1–10) und Schritte/min sind Schläge/min.
const DEVICE_LABELS = { crosstrainer: { incline_pct: 'Steigung' }, rudern: { level: 'Widerstand', spm: 'Schläge/min' } };
/** Beschriftung eines Felds am Gerät. */
export const detailLabel = (field, device = '') => DEVICE_LABELS[device]?.[field] || DETAIL_LABELS[field] || field;

/** Alle optionalen Werte eines Cardio-Teils (cardio_logs), Reihenfolge wie in den Formularen. */
export const DETAIL_FIELDS = ['speed_kmh', 'incline_pct', 'watts', 'level', 'rpm', 'spm', 'steps', 'distance_km', 'kcal', 'elev_m', 'floors', 'avg_hr'];
// Hängen an der Dauer: nie als „zuletzt“ vorgeschlagen
export const TOTAL_FIELDS = ['steps', 'distance_km', 'kcal', 'elev_m', 'floors'];
// [min (exklusiv bei 0), max, Nachkommastellen]; wie die Feldgrenzen der Collection
const RANGE = { avg_hr: [30, 230, 0], watts: [1, 1000, 0], speed_kmh: [0, 30, 1], incline_pct: [0, 30, 1], level: [1, 40, 0], rpm: [1, 250, 0], spm: [1, 300, 0], steps: [1, 100000, 0], distance_km: [0.01, 200, 2], kcal: [1, 5000, 0], elev_m: [1, 10000, 0], floors: [1, 2000, 0] };

const filled = (part, f) => String(part?.[f] ?? '').trim() !== '';
/**
 * Sind die drei weiteren Werte offen? Die eigene Wahl am Knopf zählt (`choice` true/false); ohne sie öffnet ein Wert,
 * der dort schon dasteht (z. B. nach „Übernehmen“).
 */
export const extraOpen = (device, part = {}, choice) => choice ?? moreFields(device).some((f) => filled(part, f));
/**
 * Felder der Timer-Karte (18. 12. 2026): zugeklappt die zwei Hauptwerte des Geräts, offen alle. Seit 30. 12. 2026 (Lukas)
 * verschwinden zugeklappt auch ausgefüllte weitere Werte; der Knopf nennt sie (`extraText`). → { shown, more }
 */
export function splitFields(device, open = false) {
	const more = open ? [] : moreFields(device);
	return { shown: activityFields(device).filter((f) => !more.includes(f)), more };
}
/** Ausgefüllte weitere Werte als Kurztext für den zugeklappten Knopf: „120 W · 1,8 km“; '' ohne. */
export const extraText = (device, part = {}) => detailsText(device, cardioDetails(device, part), moreFields(device));

/** Knopf unter den Gerätewerten (Timer-Karte und Abschluss): offen „Weniger Werte“, zu mit dem, was dort schon steht. */
export const moreLabel = (device, part, open) => {
	if (open) return 'Weniger Werte';
	const kept = extraText(device, part);
	return kept ? `Weitere Werte: ${kept}` : `Weitere Werte (${moreFields(device).length})`;
};

export const ROWING_HINT = 'Rudern nur, wenn die Schulter es zulässt – nicht mit den Armen reißen.';

const num = (v) => {
	const n = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(n) ? n : null;
};
// Schritte sind ganze Zahlen: „4.560“ bzw. „4 560“ vom Display sind Tausender, kein Komma; auf englisch eingestellten
// Geräten steht „4,560“ (LOG1-10)
const whole = (v) => num(String(v ?? '').replace(/[\s\u00a0.]/g, '').replace(/^([1-9]\d{0,2})((?:,\d{3})+)$/, (_, a, b) => a + b.replaceAll(',', '')));

/** Optionale Detailwerte für cardio_logs; nur passende und gültige Angaben. */
export function cardioDetails(device, d = {}) {
	const out = {};
	for (const f of [...storedFields(device), 'avg_hr']) {
		const v = ['steps', 'kcal', 'elev_m', 'floors'].includes(f) ? whole(d[f]) : num(d[f]);
		if (v == null) continue;
		const [min, max, digits] = RANGE[f];
		if (v < min || v > max) continue;
		const p = 10 ** digits;
		out[f] = Math.round(v * p) / p;
	}
	return out;
}

const show = (f, v) => (['steps', 'kcal', 'elev_m', 'floors'].includes(f) ? Number(v).toLocaleString('de-AT') : String(v).replace('.', ','));
const SHORT = {
	speed_kmh: (v) => `${v}\u00a0km/h`,
	incline_pct: (v, dev) => (dev === 'crosstrainer' ? `Steigung\u00a0${v}` : `${v}\u00a0% Steigung`),
	watts: (v) => `${v}\u00a0W`,
	level: (v, dev) => `${dev === 'rudern' ? 'Widerstand' : 'Stufe'}\u00a0${v}`,
	rpm: (v) => `${v}\u00a0U/min`,
	spm: (v, dev) => `${v}\u00a0${dev === 'rudern' ? 'Schläge' : 'Schritte'}/min`,
	steps: (v) => `${v}\u00a0Schritte`,
	distance_km: (v) => `${v}\u00a0km`,
	kcal: (v) => `${v}\u00a0kcal laut Gerät`,
	elev_m: (v) => `${v}\u00a0Höhenmeter`,
	floors: (v) => `${v}\u00a0Stockwerke`
};
/** Werte eines Teils als Kurztext: „Steigung 6 · Stufe 8 · 150 Schritte/min“. */
export function detailsText(device, d = {}, fields = storedFields(device)) {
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
	return keys.length ? { values, text: detailsText(device, values, keys), date: last.date || null } : null;
}
/** Kopfzeile des Vorschlags: „Letztes Mal, 14.12.“ (ohne Datum nur „Letztes Mal“). */
export function lastWhen(date) {
	const d = date ? new Date(date) : null;
	return d && !Number.isNaN(d.getTime()) ? `Letztes Mal, ${d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' }).replace(/\s/g, '')}` : 'Letztes Mal';
}
/** Vorschlag in die leeren Felder schreiben (Zahlen mit Komma wie von Hand eingegeben). */
export function applySuggestion(part, sug) {
	for (const [f, v] of Object.entries(sug?.values || {})) if (String(part[f] ?? '').trim() === '') part[f] = String(v).replace('.', ',');
	return part;
}
