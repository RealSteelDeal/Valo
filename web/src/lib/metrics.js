import { pb } from './pb.js';
import { unit } from './format.js';
import { countsAsSet } from './sets.js';

// Kennzahlen einer Einheit: erledigte/geplante Sätze, Ausdauer-Minuten (alle Cardio-Teile, seit 7. 12. 2026), Anstrengung
// (Session-RPE nach Foster 2001) und Trainingslast = Anstrengung × Dauer in Minuten.

export const RPE_ANCHORS = { 1: 'sehr, sehr leicht', 2: 'leicht', 3: 'moderat', 4: 'etwas schwer', 5: 'schwer', 7: 'sehr schwer', 10: 'maximal' };

/** Beschreibung zum Wert; Zwischenwerte (6, 8, 9) bekommen den nächstniedrigeren Anker. */
export function rpeLabel(v) {
	if (!(v >= 1 && v <= 10)) return '';
	for (let k = v; k >= 1; k--) if (RPE_ANCHORS[k]) return RPE_ANCHORS[k];
	return '';
}

/** Ausdauer-Minuten: alle Cardio-Teile zählen (ein Topf, 7. 12. 2026; vorher nur `phase` „ausdauer“). */
export const cardioMinutes = (list = []) => (list || []).reduce((a, c) => a + (Number(c.minutes) || 0), 0);

export const sessionLoad = (rpe, minutes) => (rpe >= 1 && minutes > 0 ? Math.round(rpe * minutes) : 0);

/** Sätze (nur Arbeitssätze) und Ausdauer-Minuten je Einheit (Server). Ohne Netz: leeres Ergebnis. */
export async function loadSessionStats(ids) {
	const out = Object.fromEntries(ids.map((id) => [id, { sets: 0, zone2: 0, cardio: [] }]));
	if (!ids.length) return out;
	const filter = ids.length <= 30 ? ids.map((id) => pb.filter('session = {:id}', { id })).join(' || ') : '';
	try {
		const [sets, cardio] = await Promise.all([
			pb.collection('set_logs').getFullList({ filter, fields: 'session,type' }),
			pb.collection('cardio_logs').getFullList({ filter, fields: 'session,phase,role,device,minutes,speed_kmh,incline_pct,watts,spm' })
		]);
		for (const s of sets) if (out[s.session] && countsAsSet(s)) out[s.session].sets++; // nur Arbeitssätze
		for (const c of cardio) {
			if (!out[c.session]) continue;
			out[c.session].cardio.push(c);
			out[c.session].zone2 += Number(c.minutes) || 0;
		}
	} catch {
		return {}; // offline: Zeile zeigt nur, was an der Einheit selbst hängt
	}
	return out;
}

/** Kennzahlen eines wartenden Outbox-Eintrags. */
export const pendingStats = (o) => ({
	sets: o.sets.filter(countsAsSet).length,
	cardio: o.cardio,
	zone2: cardioMinutes(o.cardio)
});

/** Kurzzeile für Listen, z. B. „Sätze 14/14 · Ausdauer 38 min“ (geschützte Leerzeichen: „Ausdauer 38 min“ bricht nie um). */
export function summaryParts({ kind, sets, setsPlanned, zone2, kcal }) {
	const parts = [];
	// sets undefined = noch nicht geladen bzw. offline: Strich statt falscher 0
	if (sets == null) { if (kind === 'kraft') parts.push(`Sätze –${setsPlanned ? `/${setsPlanned}` : ''}`); }
	else if (kind === 'kraft' || sets) parts.push(`Sätze ${sets}${setsPlanned ? `/${setsPlanned}` : ''}`);
	if (zone2) parts.push(`Ausdauer\u00a0${Math.round(zone2)}\u00a0min`);
	if (kcal) parts.push(unit(Math.round(kcal), 'kcal aktiv', { approx: true }));
	return parts;
}
