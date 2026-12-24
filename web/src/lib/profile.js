import { userField, mergeKeys } from './userField.js';

// Körperprofil (users.profile) für Grundumsatz, Kalorien und Pulszonen (hr_rest, hr_max: optional).
// Lokal zuerst gespeichert (userField), damit ein offline eingetragenes Gewicht sofort zählt.

export const profileField = userField('profile', {}, (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), { merge: mergeKeys, secret: true });

export const EMPTY_PROFILE = Object.freeze({ sex: '', birth_year: '', weight_kg: '', body_fat_pct: '', hr_rest: '', hr_max: '', height_cm: '', goal_kg: '' });

const n = (v) => {
	const x = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(x) ? x : null;
};

export function readProfile(raw = profileField.get()) {
	const p = raw && typeof raw === 'object' ? raw : {};
	return {
		sex: p.sex === 'm' || p.sex === 'f' ? p.sex : '',
		birth_year: p.birth_year ? String(p.birth_year) : '',
		weight_kg: p.weight_kg ? String(p.weight_kg) : '',
		body_fat_pct: p.body_fat_pct ? String(p.body_fat_pct) : '',
		hr_rest: p.hr_rest ? String(p.hr_rest) : '',
		hr_max: p.hr_max ? String(p.hr_max) : '',
		height_cm: p.height_cm ? String(p.height_cm) : '',
		goal_kg: p.goal_kg ? String(p.goal_kg) : ''
	};
}

/** Mindestalter wie Registrierung und Datenschutzerklärung (Entscheidung Lukas, 14. 12. 2026). */
export const MIN_AGE = 14;

/** Fehlertexte je Feld; leer = gültig (leere Felder sind erlaubt, dann keine Rechnung). */
export function validateProfile(p, now = new Date()) {
	const err = {};
	const y = n(p.birth_year);
	if (p.birth_year !== '' && !(Number.isInteger(y) && y >= 1920 && now.getFullYear() - y >= MIN_AGE)) err.birth_year = `Bitte das Geburtsjahr vierstellig eingeben (mindestens ${MIN_AGE} Jahre).`;
	const w = n(p.weight_kg);
	if (p.weight_kg !== '' && !(w >= 30 && w <= 250)) err.weight_kg = '30–250\u00a0kg';
	const bf = n(p.body_fat_pct);
	if (p.body_fat_pct !== '' && !(bf >= 3 && bf <= 60)) err.body_fat_pct = '3–60\u00a0%';
	const r = n(p.hr_rest);
	if ((p.hr_rest ?? '') !== '' && !(Number.isInteger(r) && r >= 30 && r <= 110)) err.hr_rest = '30–110 Schläge/min';
	const mx = n(p.hr_max);
	if ((p.hr_max ?? '') !== '' && !(Number.isInteger(mx) && mx >= 120 && mx <= 230)) err.hr_max = '120–230 Schläge/min';
	else if (r && mx && r >= mx) err.hr_max = 'muss über dem Ruhepuls liegen';
	const h = n(p.height_cm);
	if ((p.height_cm ?? '') !== '' && !(h >= 120 && h <= 230)) err.height_cm = '120–230\u00a0cm';
	const g = n(p.goal_kg);
	if ((p.goal_kg ?? '') !== '' && !(g >= 30 && g <= 250)) err.goal_kg = '30–250\u00a0kg';
	return err;
}

/** Für die Rechnung: Zahlen statt Text, nur vollständige Angaben. */
export function profileValues(p) {
	return { sex: p.sex, birth_year: n(p.birth_year), weight_kg: n(p.weight_kg), body_fat_pct: n(p.body_fat_pct), hr_rest: n(p.hr_rest), hr_max: n(p.hr_max), height_cm: n(p.height_cm), goal_kg: n(p.goal_kg) };
}

/** Speichert lokal und lädt hoch, sobald Netz da ist; profileField.pending() zeigt, ob es noch aussteht. */
export function saveProfile(p) {
	const v = profileValues(p);
	return profileField.set({ sex: v.sex || '', birth_year: v.birth_year, weight_kg: v.weight_kg, body_fat_pct: v.body_fat_pct, hr_rest: v.hr_rest, hr_max: v.hr_max, height_cm: v.height_cm, goal_kg: v.goal_kg });
}

/**
 * Kurzfassung des Körperprofils für den Teaser in den Einstellungen: „78,4 kg · 180 cm · Jahrgang 1990“; leer ohne
 * Angaben. err = Fehler aus validateProfile: ungültige Werte (noch nicht gespeichert) stehen nicht in der Kurzfassung.
 */
export function profileLine(p, err = {}) {
	const v = profileValues(p);
	const de = (x) => String(x).replace('.', ',');
	const ok = (k) => v[k] && !err[k];
	return [ok('weight_kg') ? `${de(v.weight_kg)}\u00a0kg` : '', ok('height_cm') ? `${de(v.height_cm)}\u00a0cm` : '', ok('birth_year') ? `Jahrgang ${v.birth_year}` : ''].filter(Boolean).join(' · ');
}

/** Feldnamen für Texte („Geburtsjahr ist nicht gespeichert.“), L-Z03. */
export const PROFILE_LABELS = {
	birth_year: 'Geburtsjahr', weight_kg: 'Gewicht', body_fat_pct: 'Körperfett', height_cm: 'Größe', hr_rest: 'Ruhepuls', hr_max: 'Maximalpuls', goal_kg: 'Zielgewicht'
};

/**
 * Feld für Feld speichern (L-Z03): gültige Felder aus `p`, ungültige behalten den gespeicherten Wert aus `saved`.
 * So hält ein falsches Geburtsjahr nur sich selbst zurück, nicht das richtig eingetragene Gewicht.
 */
export function profileSavable(p, err = validateProfile(p), saved = readProfile()) {
	const out = { ...p };
	for (const k of Object.keys(err)) out[k] = saved[k] ?? '';
	return out;
}

/** Rückfrage beim Verlassen mit ungültigen Feldern: „Geburtsjahr ist nicht gespeichert.“ bzw. „Geburtsjahr und Größe sind …“ */
export function unsavedFieldsText(err = {}) {
	const names = Object.keys(err).map((k) => PROFILE_LABELS[k]).filter(Boolean);
	if (!names.length) return '';
	const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`;
	return `${list} ${names.length === 1 ? 'ist' : 'sind'} nicht gespeichert.`;
}

/** Gewicht als Anzeige im Körperprofil (L-Z02): „92,1 kg · eingetragen am 14.12.“; Datum aus dem neuesten Eintrag. */
export function weightShown(profile = {}, log = []) {
	const list = (Array.isArray(log) ? log : []).filter((e) => e && typeof e.date === 'string' && Number.isFinite(Number(e.kg)) && e.kg !== null && e.kg !== '');
	const last = list.reduce((a, e) => (!a || e.date > a.date ? e : a), null);
	const kg = last ? Number(last.kg) : Number(profile?.weight_kg) || null;
	if (!kg) return '';
	const de = String(kg).replace('.', ',');
	if (!last) return `${de} kg`;
	const [, m, d] = last.date.split('-').map(Number);
	return `${de} kg · eingetragen am ${d}.${m}.`;
}
