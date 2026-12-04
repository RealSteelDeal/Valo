// Energieumsatz – nur mit am Original geprüften Quellen:
// • 2024 Adult Compendium of Physical Activities (Herrmann et al., J Sport Health Sci 2024;
//   PMC10818145): 1 MET = 3,5 ml O2/kg/min ≈ 1,0 kcal/kg/h; MET-Werte mit Aktivitätscode.
// • FAO/WHO/UNU 2004, Human energy requirements, Kap. 5: Tabelle 5.2 Grundumsatz nach
//   Schofield (inkl. Standardfehler), Tabelle 5.3 PAL-Bereiche, Tabelle 5.1 Büro-Beispiel PAL 1,53.
// Aktive kcal = Brutto (MET × kg × h) − eigener Grundumsatz im gleichen Zeitraum.
// Angezeigt wird ein Bereich aus unsicherem MET (Intensität unbekannt) und Standardfehler.

// [ab Alter, bis Alter, kcal je kg, Konstante, Standardfehler kcal]
const SCHOFIELD = {
	m: [[18, 30, 15.057, 692.2, 153], [30, 60, 11.472, 873.1, 167], [60, 200, 11.711, 587.7, 164]],
	f: [[18, 30, 14.818, 486.6, 119], [30, 60, 8.126, 845.6, 111], [60, 200, 9.082, 658.5, 108]]
};

export const PAL_SEDENTARY = [1.4, 1.53]; // Untergrenze „sitzend/leicht aktiv“ bis Büro-Beispiel der FAO

export const ageOf = (birthYear, now = new Date()) => (birthYear ? now.getFullYear() - birthYear : null);

/** Grundumsatz kcal/Tag nach Schofield; null, wenn Angaben fehlen oder unter 18. */
export function bmr(profile, now = new Date()) {
	const age = ageOf(profile?.birth_year, now);
	const w = Number(profile?.weight_kg);
	const rows = SCHOFIELD[profile?.sex];
	if (!rows || !(age >= 18) || !(w >= 30 && w <= 250)) return null;
	const [, , k, c, see] = rows.find(([a, b]) => age >= a && age < b);
	return { kcal: k * w + c, see };
}

const KMH_PER_MPH = 1.609344;
const m = (met, code, low = met, high = met) => ({ met, low, high, codes: [code] });

// Stationäres Rad nach Watt (01210–01248). Zwischen 251 und 269 W gibt es keinen Eintrag: 01240.
const BIKE = [[30, 3.5, '01210'], [50, 4.0, '01214'], [60, 5.0, '01216'], [80, 5.8, '01218'], [100, 6.0, '01220'], [125, 6.8, '01224'], [150, 8.0, '01228'], [199, 10.3, '01232'], [229, 10.8, '01236'], [269, 12.5, '01240'], [325, 13.8, '01244'], [Infinity, 16.3, '01248']];
// Rudergerät nach Watt (02071–02074)
const ROW = [[99, 5.0, '02071'], [149, 7.5, '02072'], [199, 11.0, '02073'], [Infinity, 14.0, '02074']];
// Laufband gehen, 0 % Steigung, nach mph (17360–17366); Schwelle = Untergrenze des Eintrags
const WALK = [[0, 2.1, '17360'], [1.0, 2.3, '17364'], [1.2, 2.8, '17368'], [2.0, 3.0, '17342'], [2.5, 3.5, '17346'], [3.0, 3.8, '17350'], [3.5, 4.8, '17354'], [4.0, 5.8, '17358'], [4.5, 6.8, '17362'], [5.0, 8.3, '17366']];
// Gehen draußen, eben, fester Untergrund, nach mph (17151–17231; geprüft auf pacompendium.com, Kategorie Walking)
const WALK_OUT = [[0, 2.3, '17151'], [2.0, 2.8, '17152'], [2.5, 3.0, '17170'], [2.8, 3.8, '17190'], [3.5, 4.8, '17200'], [4.0, 5.5, '17220'], [4.5, 7.0, '17230'], [5.0, 8.5, '17231']];
// Gehen bergauf ohne Last nach Steigung % (17034–17036)
const HILL = [[5, 5.3, '17034'], [10, 7.0, '17035'], [Infinity, 8.8, '17036']];
// Laufen nach mph (12026–12132, Kategorie Running, nicht nur Laufband); Schwelle = Untergrenze des Eintrags
const RUN = [[0, 3.3, '12026'], [4.0, 6.5, '12028'], [4.3, 7.8, '12029'], [5.0, 8.5, '12030'], [5.5, 9.0, '12045'], [6.0, 9.3, '12050'], [6.7, 10.5, '12060'], [7.0, 11.0, '12070'], [7.5, 11.8, '12080'], [8.0, 12.0, '12090'], [8.6, 12.5, '12100'], [9.0, 13.0, '12110'], [9.3, 14.8, '12115'], [11.0, 16.8, '12130'], [12.0, 18.5, '12132']];

const upTo = (table, v) => table.find(([max]) => v <= max);
const from = (table, v) => [...table].reverse().find(([min]) => v >= min);

// Aufwärmen und Cool-down sind locker; Hauptteil auch ohne Zone 2 mit den Hauptwerten. Altzeilen ohne Rolle: über phase.
const isLight = (role, phase) => (role ? role === 'warm' || role === 'cool' : phase === 'aufwaermen');

/** MET für einen Cardio-Eintrag; ohne Intensitätsangabe mit Bereich. */
export function cardioMet({ device, phase, role, watts, speed_kmh, incline_pct }) {
	const W = Number(watts) || 0;
	const v = (Number(speed_kmh) || 0) / KMH_PER_MPH;
	const inc = Number(incline_pct) || 0;
	switch (device) {
		case 'rudern': {
			if (W) { const [, met, code] = upTo(ROW, W); return m(met, code); }
			return { met: 5.0, low: 5.0, high: 7.3, codes: ['02071', '02070'] };
		}
		case 'crosstrainer':
		case 'gemischt':
			return m(5.0, '02048'); // nur „moderate“ (5,0) und „vigorous“ (9,0) verfügbar
		case 'stepper':
			return m(9.3, '02065'); // „Stair treadmill ergometer, general“ – einziger Eintrag
		case 'laufen':
		case 'laufband_laufen': {
			if (v) { const [, met, code] = from(RUN, v); return m(met, code); }
			return { met: 7.5, low: 6.5, high: 9.3, codes: ['12020', '12028', '12050'] };
		}
		case 'gehen': {
			if (v) { const [, met, code] = from(WALK_OUT, v); return m(met, code); }
			// ohne Tempo: zum Vergnügen bis zügig
			return { met: 3.8, low: 3.5, high: 4.8, codes: ['17190', '17160', '17200'] };
		}
		case 'laufband_gehen':
		case 'laufband': {
			if (inc >= 1) { const [, met, code] = upTo(HILL, inc); return m(met, code); }
			if (v) { const [, met, code] = from(WALK, v); return m(met, code); }
			return { met: 3.8, low: 3.5, high: 4.8, codes: ['17350', '17346', '17354'] };
		}
		default: {
			if (W) { const [, met, code] = upTo(BIKE, W); return m(met, code); }
			return isLight(role, phase)
				? { met: 4.0, low: 3.5, high: 5.0, codes: ['01214', '01210', '01216'] }
				: { met: 5.0, low: 4.0, high: 6.0, codes: ['01216', '01214', '01220'] };
		}
	}
}

// Krafttraining „multiple exercises, 8–15 reps“ (02054); obere Grenze Supersatz-Zirkel (02055)
export const STRENGTH = { met: 3.5, low: 3.5, high: 5.8, codes: ['02054', '02055'] };
// Schulter-Vorbereitung und Übergänge: Calisthenics, light (02024)
export const LIGHT = m(2.8, '02024');
export const PREP_MIN = 4;

const cardioLabel = (c) => (c.role === 'cool' ? 'Cool-down' : c.role === 'warm' || (!c.role && c.phase === 'aufwaermen') ? 'Aufwärmen' : c.phase === 'ausdauer' ? 'Ausdauer' : 'Cardio');

/**
 * Aktive kcal einer Einheit. session: { kind, duration_min, cardio: [{ phase, role?, device, minutes, … }] }.
 * Kraft = Dauer − Cardio − Vorbereitung; bei Ausdauertagen zählt der Rest als leichte Aktivität.
 */
export function sessionEnergy(session, profile, now = new Date()) {
	const base = bmr(profile, now);
	if (!base) return null;
	const kg = Number(profile.weight_kg);
	const parts = [];
	let cardioMin = 0;
	for (const c of session.cardio || []) {
		const min = Number(c.minutes) || 0;
		if (!(min > 0)) continue;
		cardioMin += min;
		parts.push({ label: cardioLabel(c), minutes: min, ...cardioMet(c) });
	}
	const rest = Math.max(0, (Number(session.duration_min) || 0) - cardioMin);
	if (session.kind === 'kraft') {
		const prep = Math.min(PREP_MIN, rest);
		if (prep) parts.push({ label: 'Schulter-Vorbereitung', minutes: prep, ...LIGHT });
		if (rest - prep > 0) parts.push({ label: 'Kraft', minutes: rest - prep, ...STRENGTH });
	} else if (rest > 0) {
		parts.push({ label: 'Vorbereitung und Übergänge', minutes: rest, ...LIGHT });
	}
	const perMin = (bmrKcal) => bmrKcal / 1440;
	const active = (met, min, bmrKcal) => Math.max(0, met * kg * (min / 60) - perMin(bmrKcal) * min);
	const sum = (pick, bmrKcal) => parts.reduce((a, p) => a + active(p[pick], p.minutes, bmrKcal), 0);
	return {
		active: Math.round(sum('met', base.kcal)),
		low: Math.round(sum('low', base.kcal + base.see)),
		high: Math.round(sum('high', Math.max(0, base.kcal - base.see))),
		gross: Math.round(parts.reduce((a, p) => a + p.met * kg * (p.minutes / 60), 0)),
		parts: parts.map((p) => ({ ...p, active: Math.round(active(p.met, p.minutes, base.kcal)) }))
	};
}

/** Tagesbedarf ohne Training: Grundumsatz × PAL 1,40–1,53 (FAO), Training kommt aktiv dazu. */
export function dailyNeed(profile, now = new Date()) {
	const base = bmr(profile, now);
	if (!base) return null;
	return { bmr: Math.round(base.kcal), see: base.see, low: Math.round(base.kcal * PAL_SEDENTARY[0]), high: Math.round(base.kcal * PAL_SEDENTARY[1]) };
}
