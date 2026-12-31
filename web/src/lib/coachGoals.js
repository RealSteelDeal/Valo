// Ziele des Trainingsprofils als Stellschrauben (Z1–Z3, docs/konzepte/ziele-steuerung.md 5; A6, A8, A23 aus
// docs/konzepte/entscheidungen.md). Rein. Ziele verschieben nur Vorgaben: Ausdauer-Wochenziel, schwererer Bereich
// an der ersten Hauptübung, Muskelaufbau (Sätze je große Gruppe, Mindestpause) und den Vorrang beim Kürzen.
// Profilangaben zu Tagen und Minuten gehen vor; ohne Ziele bleibt alles wie ohne diese Datei. Gerechnet wird nur
// lokal; Texte nennen keine Körperwerte, nichts davon geht in Mitteilungen, CSV oder Apple Health.
// Je Stellschraube gilt das Maximum der Ziele (G). Die Gewichtung 1–3 wählt nur den Wert innerhalb einer belegten
// Spanne und den Vorrang beim Kürzen (G).
import { GOALS, GOAL_WEIGHTS } from './coach.js';
import { GOAL_TOLERANCE_KG, goalStand } from './body.js';

export const ENDURANCE_MIN = 150; // [6] Gesundheits-Minimum
export const ENDURANCE_BY_WEIGHT = [0, 150, 225, 300]; // [6] Spanne 150–300 min, Zwischenwert (G)
export const LOSE_BY_WEIGHT = [0, 150, 200, 250]; // [71][61] Spanne 150–250 min, Werte (G)
export const HEAVY = { trained: { reps: '6–8', rest: 120 }, novice: { reps: '8–10', rest: 0 } }; // Bereiche (F) [1][72][2]; Pause (G) [75]
export const MUSCLE_REST_MIN = 75; // (G) A8: über 60 s eventuell ein kleiner Vorteil [77]
export const MUSCLE_SETS = 10; // A6: etwa 10 Sätze je große Gruppe [1][9]
// (G) Annahme für die Vorgabe der Ausdauertage: Zone 2 je Krafttag höchstens 30 min, ein Ausdauertag etwa 45 min
const KRAFT_ZONE2_MIN = 30;
export const DAY_MIN = 45;
export const EXTRA_DAYS_MAX = 2; // A23: ohne Profilangabe höchstens 2 Ausdauertage (G)
const TRAINED = ['6m_2y', 'gt2y']; // (G) „trainiert“ ab 6 Monaten, angelehnt an [2]

const num = (v) => {
	const x = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(x) && x > 0 ? x : null;
};

/** Aktuelles Gewicht: neuester `body_log`-Eintrag mit kg, sonst `profile.weight_kg`; null ohne Angabe. */
export function currentWeight(profile = {}, body = []) {
	const list = (Array.isArray(body) ? body : []).filter((e) => e && typeof e.date === 'string' && num(e.kg) != null);
	const last = list.reduce((a, e) => (!a || e.date > a.date ? e : a), null);
	return last ? num(last.kg) : num(profile?.weight_kg);
}

/** Richtung aus Zielgewicht gegen aktuelles Gewicht (Z1): 'lose' | 'gain' | 'reached' (±0,3 kg) | 'none'. */
export function weightDirection(current, goal) {
	const c = num(current);
	const g = num(goal);
	if (c == null || g == null) return 'none';
	const rest = Math.round((g - c) * 10) / 10;
	if (Math.abs(rest) <= GOAL_TOLERANCE_KG) return 'reached';
	return rest < 0 ? 'lose' : 'gain';
}

/**
 * Gewichtung und Stellschrauben der Ziele. → { w: { key: 0–3 }, any, direction, endurance (min/Woche | null),
 * A (Ausdauer-Seite), K (Kraft-Seite), zone2First (K > A), heavy (Kraft vor Muskelaufbau), muscle, missing }
 * `log`/`start` (Gewichtsverlauf, gemerkter Start aus body_more): ein erreichtes Ziel bleibt es bis 1 kg daneben (`goalStand`).
 * `missing`: 'goal' | 'weight' | '' – was für die Richtung fehlt (nur mit Ziel Gewicht).
 */
export function goalWeights(coach = {}, { weight = null, goalKg = null, log = [], start = null } = {}) {
	const w = Object.fromEntries(GOALS.map((g) => [g.key, 0]));
	for (const g of Array.isArray(coach?.goals) ? coach.goals : []) if (g && g.key in w && [1, 2, 3].includes(g.weight)) w[g.key] = g.weight;
	const any = Object.values(w).some((x) => x > 0);
	const direction = w.gewicht ? (goalStand(log, start, num(goalKg)) ? 'reached' : weightDirection(weight, goalKg)) : 'none';
	const missing = w.gewicht && direction === 'none' ? (num(goalKg) == null ? 'goal' : 'weight') : '';
	const parts = [];
	if (w.gesundheit) parts.push(ENDURANCE_MIN);
	if (w.ausdauer) parts.push(ENDURANCE_BY_WEIGHT[w.ausdauer]);
	if (w.gewicht) parts.push(direction === 'lose' ? LOSE_BY_WEIGHT[w.gewicht] : ENDURANCE_MIN);
	const A = Math.max(w.ausdauer, w.gesundheit, direction === 'lose' ? w.gewicht : 0);
	const K = Math.max(w.kraft, w.muskel);
	return {
		w, any, direction, missing,
		endurance: parts.length ? Math.max(...parts) : null,
		A, K,
		zone2First: any && K > A,
		heavy: w.kraft > w.muskel,
		muscle: w.muskel > 0
	};
}

/** Wdh und Pause der ersten Hauptübung (Z2) oder null: ab 6 Monaten „6–8“ und 120 s, sonst „8–10“ ohne Pausenänderung. */
export const heavyTarget = (gw, experience) => (gw?.heavy ? (TRAINED.includes(experience) ? HEAVY.trained : HEAVY.novice) : null);

/**
 * Vorgabe der Ausdauertage aus der Lücke zum Ausdauer-Wochenziel (G): ceil((Ziel − Krafttage × 30) / 45), mindestens 1,
 * höchstens 2 (A23) und höchstens 7 − Krafttage. Nur ohne eigene Angabe im Profil.
 */
export function enduranceDays(target, kraftDays) {
	const gap = target - kraftDays * KRAFT_ZONE2_MIN;
	const days = Math.min(EXTRA_DAYS_MAX, Math.max(1, Math.ceil(gap / DAY_MIN)));
	return Math.max(0, Math.min(days, 7 - kraftDays));
}

/**
 * Lücke zum Ausdauer-Wochenziel als neutraler Satz. „Mit einer weiteren Ausdauer-Einheit erreichbar“ nur, wenn ein freier
 * Wochentag da ist und ein Tag mit `dayMin` Minuten Ausdauer die Lücke wirklich schließt; sonst ohne Versprechen.
 * `existing`: eine vorhandene Ausdauer-Routine (bleibt im Planvorschlag unverändert).
 */
export function enduranceGapText(planned, target, { dayMin = DAY_MIN, freeDay = true, existing = false } = {}) {
	const p = Math.round(planned);
	const d = Math.round(dayMin);
	let how;
	if (freeDay && p + d >= target) how = 'mit einer weiteren Ausdauer-Einheit erreichbar';
	else if (freeDay) how = existing ? 'mehr geht mit weiteren Ausdauer-Einheiten oder einer längeren Ausdauer-Routine' : 'mehr geht mit weiteren oder längeren Ausdauer-Einheiten';
	else how = existing ? 'mehr geht mit einer längeren Ausdauer-Routine' : 'mehr geht mit längeren Ausdauer-Einheiten';
	return `Ausdauer: ${p} von ${target}\u00a0min pro Woche – ${how}`;
}

const LABEL = Object.fromEntries(GOALS.map((g) => [g.key, g.label]));
const WEIGHT_LABEL = Object.fromEntries(GOAL_WEIGHTS.map((g) => [g.key, g.label]));

/** „Deine Ziele: Ausdauer (sehr wichtig), Muskelaufbau (wichtig).“ – höchste Gewichtung zuerst; '' ohne Ziele. */
export function goalsLine(gw) {
	if (!gw?.any) return '';
	const list = GOALS.filter((g) => gw.w[g.key] > 0).sort((a, b) => gw.w[b.key] - gw.w[a.key]);
	return `Deine Ziele: ${list.map((g) => `${LABEL[g.key]} (${WEIGHT_LABEL[gw.w[g.key]]})`).join(', ')}.`;
}

/** Beitrag des Ziels Gewicht (Z1) als Begründung, ohne Körperwerte. → { text, sources } | null */
export function weightReason(gw) {
	if (!gw?.w.gewicht) return null;
	switch (gw.direction) {
		case 'lose':
			return { text: `Ziel Gewicht: mehr Ausdauer (Ziel ${LOSE_BY_WEIGHT[gw.w.gewicht]}\u00a0min pro Woche), Kraft bleibt, um Muskelmasse zu halten. Einheiten allein bringen im Mittel höchstens 2–3\u00a0kg.`, sources: [71, 61, 'G'] };
		case 'reached':
			return { text: 'Zielgewicht erreicht – das Ziel Gewicht bringt nur das Gesundheits-Minimum ein (150\u00a0min Ausdauer pro Woche).', sources: [6, 'G'] };
		case 'gain':
			return { text: 'Für ein höheres Zielgewicht ändert der Vorschlag nichts; es bleibt beim Gesundheits-Minimum (150\u00a0min Ausdauer pro Woche).', sources: [6, 'G'] };
		default:
			return { text: `Ohne ${gw.missing === 'weight' ? 'aktuelles Gewicht' : 'Zielgewicht'} bringt das Ziel Gewicht nur das Gesundheits-Minimum ein (150\u00a0min Ausdauer pro Woche). ${gw.missing === 'weight' ? 'Gewicht' : 'Zielgewicht'} im Tab „Körper“ eintragen.`, sources: [6] };
	}
}
