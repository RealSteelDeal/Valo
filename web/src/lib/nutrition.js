// „Energie und Eiweiß“ im Körper-Tab (Paket 5+6, P56-1, Konzept docs/konzepte/extras-p56.md 3.2). Rein, nichts
// wird gespeichert. Tagesbedarf FAO 2004 und aktive kcal Compendium 2024 (energy.js), Eiweiß [58], Plateau [57].
import { ageOf, dailyNeed, sessionEnergy, activityEnergy } from './energy.js';
import { bmi } from './body.js';
import { currentWeight } from './coachGoals.js';

export const PROTEIN_G_PER_KG = [1.4, 2.0]; // [58] „1.4-2.0 g protein/kg body weight/day“
export const PROTEIN_PLATEAU = 1.6; // [57] „greater than ~1.6 g/kg/day do not further contribute“
export const PROTEIN_PORTION_G = [20, 40]; // [58] „an absolute dose of 20-40 g“
export const BMI_GRAMS_MAX = 30; // ab hier keine Gramm-Summe (G): die Quelle sagt nichts zu Adipositas
export const DAYS = 7; // Wochenmittel (G)

const round5 = (x) => Math.round(x / 5) * 5;
const round10 = (x) => Math.round(x / 10) * 10;
const parse = (v) => new Date(String(v ?? '').replace(' ', 'T'));

/** Eiweiß je Tag: { low, high } in g (auf 5 gerundet), bei BMI ≥ 30 { perKg: true }, unter 18 bzw. ohne Gewicht null. */
export function proteinRange(kg, { bmi: b = null, age = null } = {}) {
	if (age != null && age < 18) return null;
	if (!(kg > 0)) return null;
	if (b != null && b >= BMI_GRAMS_MAX) return { perKg: true, low: PROTEIN_G_PER_KG[0], high: PROTEIN_G_PER_KG[1] };
	return { low: round5(PROTEIN_G_PER_KG[0] * kg), high: round5(PROTEIN_G_PER_KG[1] * kg) };
}

/** Beginn des Zeitraums: Mitternacht (Ortszeit) von heute minus `days − 1`. */
export function windowStart(now = new Date(), days = DAYS) {
	const d = new Date(now);
	d.setHours(0, 0, 0, 0);
	d.setDate(d.getDate() - (days - 1));
	return d;
}

/**
 * Aktive kcal je Tag im Mittel der letzten `days` Kalendertage (heute eingeschlossen) aus Einheiten und sonstigen
 * Aktivitäten (gleiche Rechnung wie die Auswertung). null ohne Einheit/Aktivität im Zeitraum oder ohne Körperprofil.
 */
export function activeKcalPerDay(entries = [], activities = [], profile = {}, now = new Date(), days = DAYS) {
	const from = windowStart(now, days);
	const inside = (iso) => { const d = parse(iso); return d >= from && d <= now; };
	const list = [];
	for (const e of entries) if (inside(e.started)) list.push(sessionEnergy({ kind: e.kind, duration_min: e.duration, cardio: e.cardio, ...(e.prepKnown ? { prep_done: e.prepDone } : {}) }, profile, now));
	if (list.some((x) => x === null)) return null;
	let any = list.length > 0;
	for (const a of activities) if (inside(a.started)) {
		any = true;
		const x = activityEnergy({ type: a.type, intensity: a.intensity, duration_min: a.duration }, profile, now);
		if (x) list.push(x);
	}
	if (!any) return null;
	if (!dailyNeed(profile, now)) return null;
	const sum = list.reduce((s, x) => ({ low: s.low + x.low, high: s.high + x.high }), { low: 0, high: 0 });
	return { low: round10(sum.low / days), high: round10(sum.high / days) };
}

/**
 * Alles für den Bereich „Energie und Eiweiß“: `hidden` unter 18 (Geburtsjahr bekannt), `need` (Tagesbedarf ohne
 * Training) und `active` nur mit vollständigem Körperprofil (Geschlecht, Jahrgang, Gewicht), `protein` ab Gewicht.
 */
export function energyRef({ profile = {}, log = [], entries = [], activities = [], now = new Date() } = {}) {
	const age = ageOf(profile?.birth_year, now);
	if (age != null && age < 18) return { hidden: true };
	const weight = currentWeight(profile, log);
	const p = { ...profile, ...(weight ? { weight_kg: weight } : {}) };
	const need = dailyNeed(p, now);
	return {
		hidden: false,
		weight,
		need,
		active: need ? activeKcalPerDay(entries, activities, p, now) : null,
		protein: proteinRange(weight, { bmi: bmi(weight, Number(profile?.height_cm)), age }),
		missingProfile: !need
	};
}
