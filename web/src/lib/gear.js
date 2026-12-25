// Ausrüstung (exercises.gear, users.coach.gear). Rein, ohne Abhängigkeiten, damit coach.js und
// exercises.js es ohne Zyklus nutzen. Liste und Semantik sind eine Setzung (G).
//
// exercises.gear: Liste = alles davon nötig; ein Eintrag, der selbst eine Liste ist, = eines davon;
// [] = ohne Gerät (Boden, Wand, Stuhl, Treppe und Tisch zählen nicht). Fehlt das Feld (eigene Übungen,
// warm/z2), ist die Ausrüstung unbekannt und die Übung gilt als machbar.

// `name` (L-S10, Paket C3): gemeinsamer Kurzname für Filter und Formular „Neue Übung“ (eine Quelle); `label` bleibt die
// ausführliche Form im Trainingsprofil („Was hast du zuhause?“), `short` die Kurzform in Listenzeilen.
export const GEAR = [
	{ key: 'kurzhantel', label: 'Kurzhanteln', short: 'Kurzhantel', name: 'Kurzhantel', home: true },
	{ key: 'kettlebell', label: 'Kettlebell', short: 'Kettlebell', name: 'Kettlebell', home: true },
	{ key: 'band', label: 'Widerstandsband', short: 'Band', name: 'Band', home: true },
	{ key: 'stange', label: 'Klimmzugstange', short: 'Stange', name: 'Klimmzugstange', home: true },
	{ key: 'bank', label: 'Hantelbank', short: 'Bank', name: 'Hantelbank', home: true },
	{ key: 'langhantel', label: 'Langhantel', short: 'Langhantel', name: 'Langhantel', home: true },
	{ key: 'sz', label: 'SZ-Stange', short: 'SZ-Stange', name: 'SZ-Stange', home: true },
	{ key: 'rack', label: 'Ständer (Rack)', short: 'Rack', name: 'Ständer (Rack)', home: true },
	{ key: 'barren', label: 'Dip-Barren', short: 'Barren', name: 'Dip-Barren', home: true },
	{ key: 'cardio', label: 'Ausdauer-Gerät', short: 'Ausdauer-Gerät', name: 'Ausdauer-Gerät', home: true },
	{ key: 'kabel', label: 'Kabelzug', short: 'Kabel', name: 'Kabelzug', home: false },
	{ key: 'maschine', label: 'Maschinen', short: 'Maschine', name: 'Maschine', home: false }
];
export const GEAR_KEYS = GEAR.map((g) => g.key);
export const HOME_GEAR = GEAR.filter((g) => g.home).map((g) => g.key);
const BY = Object.fromEntries(GEAR.map((g) => [g.key, g]));
export const gearLabel = (key) => BY[key]?.label || '';
/** Gemeinsamer Kurzname für Filter und Formular (L-S10). */
export const gearName = (key) => BY[key]?.name || '';
const gearShort = (key) => BY[key]?.short || '';

/** Gültige Ausrüstung: Keys bzw. ODER-Listen aus mindestens 2 Keys; Unbekanntes fällt weg; kein Array → null (unbekannt). */
export function validGear(v) {
	if (!Array.isArray(v)) return null;
	const out = [];
	for (const x of v) {
		if (Array.isArray(x)) {
			const any = [...new Set(x.filter((k) => GEAR_KEYS.includes(k)))];
			if (any.length > 1) out.push(any);
			else if (any.length === 1) out.push(any[0]);
		} else if (GEAR_KEYS.includes(x) && !out.includes(x)) out.push(x);
	}
	return out;
}

export const gearOf = (ex) => validGear(ex?.gear);

/** Reicht die verfügbare Ausrüstung? `avail` null = alles da; unbekannte Ausrüstung gilt als machbar. */
export function gearOk(ex, avail) {
	if (!avail) return true;
	const g = gearOf(ex);
	if (!g) return true;
	return g.every((x) => (Array.isArray(x) ? x.some((k) => avail.has(k)) : avail.has(x)));
}

/**
 * Verfügbare Ausrüstung aus dem Trainingsprofil (G): Studio bzw. ohne Angabe alles (null); kleines Studio
 * ohne Antwort alles, mit Antwort die Auswahl; zuhause ohne Antwort nichts (nur ohne Gerät), sonst die Auswahl,
 * davon nur Geräte für daheim (Kabelzug und Maschinen aus einem früheren „Kleines Studio“ zählen nicht).
 */
export function gearAvailable(coach) {
	const eq = coach?.equipment;
	const chosen = Array.isArray(coach?.gear) ? coach.gear.filter((k) => GEAR_KEYS.includes(k)) : null;
	if (eq === 'zuhause') return new Set((chosen || []).filter((k) => HOME_GEAR.includes(k)));
	if (eq === 'studio_klein' && chosen) return new Set(chosen);
	return null;
}

/**
 * „Heute ohne Studio“ in der Einheit (L-E39, G): zuhause die Geräte aus dem Profil, sonst alle Geräte für daheim
 * (ohne Kabelzug und Maschinen). Das Profil bleibt unverändert.
 */
export function homeAvailable(coach) {
	if (coach?.equipment === 'zuhause') return gearAvailable(coach);
	return new Set(HOME_GEAR);
}

/** Gilt eine eigene Ausrüstungsangabe (Kleines Studio oder Zuhause)? Steuert den Filter „Meine Geräte“. */
export const ownGear = (coach) => coach?.equipment === 'zuhause' || coach?.equipment === 'studio_klein';

/** Volltext: „Langhantel, Hantelbank, Ständer (Rack)“, ODER als „Kurzhanteln oder Kettlebell“, [] als „ohne Gerät“. */
export function gearText(ex) {
	const g = gearOf(ex);
	if (!g) return '';
	if (!g.length) return 'ohne Gerät';
	return g.map((x) => (Array.isArray(x) ? x.map(gearLabel).join(' oder ') : gearLabel(x))).join(', ');
}

/** Kurzform für Listenzeilen: nur der erste Eintrag, ODER als „Kurzhantel/Kettlebell“. */
export function gearShortText(ex) {
	const g = gearOf(ex);
	if (!g) return '';
	if (!g.length) return 'ohne Gerät';
	const first = g[0];
	return Array.isArray(first) ? first.map(gearShort).join('/') : gearShort(first);
}

/** Alle Ausrüstungs-Keys einer Übung (auch aus ODER-Gruppen). */
export const gearKeys = (ex) => (gearOf(ex) || []).flat();

// Filter im Picker: „Meine Geräte“, „Ohne Gerät“ und je Gerät (G).
const one = (key) => ({ key, label: BY[key].name, keys: [key] });
export const GEAR_FILTERS = [
	{ key: 'mine', label: 'Meine Geräte' },
	{ key: 'ohne', label: 'Ohne Gerät' },
	one('kurzhantel'),
	one('kettlebell'),
	one('band'),
	one('stange'),
	{ key: 'langhantel', label: 'Langhantel & SZ', keys: ['langhantel', 'sz'] },
	one('kabel'),
	one('maschine')
];

/**
 * Passt eine Übung zum Gerätefilter? „mine“: Ausrüstung reicht (unbekannte bleibt sichtbar); „ohne“: gear = [];
 * ein Gerät: irgendein Eintrag ist dieses Gerät. Bei „ohne“ und einem Gerät fällt Unbekanntes heraus.
 */
export function gearMatches(ex, filter, avail = null) {
	if (!filter) return true;
	if (filter === 'mine') return gearOk(ex, avail);
	const g = gearOf(ex);
	if (!g) return false;
	if (filter === 'ohne') return g.length === 0;
	const want = GEAR_FILTERS.find((f) => f.key === filter)?.keys || [];
	return g.flat().some((k) => want.includes(k));
}

/** Ausrüstung, die einer Übung bei `avail` noch fehlt (ODER-Gruppen als Liste). */
export function gearMissing(ex, avail) {
	const g = gearOf(ex);
	if (!g || !avail) return [];
	return g.filter((x) => (Array.isArray(x) ? !x.some((k) => avail.has(k)) : !avail.has(x)));
}

/** Text der fehlenden Ausrüstung: „Widerstandsband“ bzw. „Kurzhanteln oder Kettlebell“. */
export const missingText = (missing) => missing.map((x) => (Array.isArray(x) ? x.map(gearLabel).join(' oder ') : gearLabel(x))).join(' und ');
