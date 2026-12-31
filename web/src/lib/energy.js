// Energieumsatz – nur mit am Original geprüften Quellen:
// • 2024 Adult Compendium of Physical Activities, Website pacompendium.com (Kategorien Bicycling,
//   Conditioning Exercise, Running, Walking, Water Activities; Codes und MET-Werte am 5. 12. 2026 Zeile für Zeile
//   abgeglichen, 02049 am 9. 12. 2026; Kopie mit Beschreibungen in tests/unit/energy.test.js). Seite „Unit Conversions“:
//   1 MET = 3,5 ml/kg/min = 1 kcal/kg/h. Fachartikel: Herrmann et al., J Sport Health Sci 2024
//   (PMC10818145), hier nur als Literaturangabe, der Volltext ist nicht automatisch abrufbar.
// • FAO/WHO/UNU 2004, Human energy requirements, Kap. 5: Tabelle 5.2 Grundumsatz nach
//   Schofield (inkl. Standardfehler), Tabelle 5.3 PAL-Bereiche, Tabelle 5.1 Büro-Beispiel PAL 1,53.
// Aktive kcal = Brutto (MET × kg × h) − eigener Grundumsatz im gleichen Zeitraum.
// Angezeigt wird ein Bereich aus unsicherem MET (Intensität unbekannt) und Standardfehler.
// Belegt sind Code und MET-Wert je Eintrag; welcher Eintrag zu welcher Eingabe gehört (Lücken
// zwischen den Einträgen, Werte außerhalb, Bereiche ohne Intensität), ist eine Setzung der App (G).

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
// Eingaben in km/h, Grenzen im Original in mph: Grenze auf 0,1 km/h gerundet, wie die km/h-Angaben des
// Originals (z. B. 17355 „3.0 to 3.4 mph (4.8 to 5.5 km/h)“); Eingabe ebenfalls auf 0,1 km/h (G).
const tenth = (x) => Math.round(x * 10) / 10;
const kmhOf = (mph) => tenth(mph * KMH_PER_MPH);

// MET je Code, 2024 Adult Compendium (pacompendium.com, geprüft 5. 12. 2026). Nur Codes, die die App nutzt.
export const COMPENDIUM = {
	'01015': 4.3, '01016': 7.0, '01017': 9.0,
	'01210': 3.5, '01214': 4.0, '01216': 5.0, '01218': 5.8, '01220': 6.0, '01224': 6.8, '01228': 8.0,
	'01232': 10.3, '01236': 10.8, '01240': 12.5, '01244': 13.8, '01248': 16.3,
	'02024': 2.8, '02048': 5.0, '02049': 9.0, '02054': 3.5, '02055': 5.8, '02065': 9.3,
	'02070': 7.3, '02071': 5.0, '02072': 7.5, '02073': 11.0, '02074': 14.0,
	'12010': 6.0, '12020': 7.5, '12145': 10.5, '12026': 3.3, '12028': 6.5, '12029': 7.8, '12030': 8.5, '12045': 9.0, '12050': 9.3,
	'12060': 10.5, '12070': 11.0, '12080': 11.8, '12090': 12.0, '12100': 12.5, '12110': 13.0, '12115': 14.8,
	'12120': 14.8, '12130': 16.8, '12132': 18.5, '12134': 19.8, '12135': 23.0,
	'17034': 5.3, '17035': 7.0, '17036': 8.8, '17080': 6.0, '17081': 3.8, '17082': 5.3,
	'17151': 2.3, '17152': 2.8, '17160': 3.5, '17170': 3.0, '17190': 3.8, '17200': 4.8, '17220': 5.5, '17230': 7.0, '17231': 8.5,
	'17340': 2.1, '17343': 2.3, '17346': 2.8, '17349': 3.0, '17352': 3.5, '17355': 3.8, '17358': 4.8, '17361': 5.8, '17364': 6.8, '17367': 8.3,
	'18230': 9.8, '18265': 5.3, '18290': 8.0, '18292': 5.8
};

const met = (code) => COMPENDIUM[code];
const m = (code) => { const v = met(code); return { met: v, low: v, high: v, codes: [code] }; };
// Bereich ohne Intensitätsangabe: erster Code = Mittelwert, dazu die Codes der Grenzen (G)
const span = (mid, lo, hi) => ({ met: met(mid), low: met(lo), high: met(hi), codes: [mid, lo, hi].filter((c, i, a) => a.indexOf(c) === i) });

// Stationäres Rad nach ganzen Watt (01210–01248); Grenze = letzter Wert vor dem nächsten Eintrag.
// Zwischen zwei Einträgen gilt der untere (G): 31–49 W → 01210 (25–30 W), 51–59 W → 01214 (50 W),
// 61–69 W → 01216 (60 W), 81–89 W → 01218 (70–80 W), 251–269 W → 01240 (230–250 W),
// 306–325 W → 01244 (270–305 W); unter 25 W 01210, erst über 325 W 01248.
const BIKE = [[49, '01210'], [59, '01214'], [69, '01216'], [89, '01218'], [100, '01220'], [125, '01224'], [150, '01228'], [199, '01232'], [229, '01236'], [269, '01240'], [325, '01244'], [Infinity, '01248']];
// Rudergerät nach Watt (02071 < 100 W … 02074 ≥ 200 W)
const ROW = [[99, '02071'], [149, '02072'], [199, '02073'], [Infinity, '02074']];
// Laufband gehen, 0 % Steigung, nach mph (17340–17367); Schwelle = Untergrenze des Eintrags.
// 17343 gilt für „1.0 mph“, bis 1,2 mph (G); über 5,5 mph bleibt 17367 (G).
const WALK = [[0, '17340'], [1.0, '17343'], [1.2, '17346'], [2.0, '17349'], [2.5, '17352'], [3.0, '17355'], [3.5, '17358'], [4.0, '17361'], [4.5, '17364'], [5.0, '17367']];
// Gehen draußen, eben, fester Untergrund, nach mph (17151–17231, Kategorie Walking).
// 17170 („2.5 mph“) bis 2,8 mph, über 5,5 mph bleibt 17231 (G).
const WALK_OUT = [[0, '17151'], [2.0, '17152'], [2.5, '17170'], [2.8, '17190'], [3.5, '17200'], [4.0, '17220'], [4.5, '17230'], [5.0, '17231']];
// Steigung auf dem Laufband: Das Compendium hat keine Laufband-Einträge mit Steigung, nur „Climbing hills,
// no load“ nach Steigung (17034 1–5 %, 17035 6–10 %, 17036 11–20 %); Übertragung aufs Laufband, unabhängig
// vom Tempo, und über 20 % 17036 sind Setzung (G).
const HILL = [[5, '17034'], [10, '17035'], [Infinity, '17036']];
// Laufen nach mph (Kategorie Running, nicht nur Laufband); Schwelle = Untergrenze des Eintrags.
// Zwischen zwei Einträgen gilt der untere, unter 2,6 mph 12026 (Jogging 2.6–3.7 mph) (G).
const RUN = [[0, '12026'], [4.0, '12028'], [4.3, '12029'], [5.0, '12030'], [5.5, '12045'], [6.0, '12050'], [6.7, '12060'], [7.0, '12070'], [7.5, '12080'], [8.0, '12090'], [8.6, '12100'], [9.0, '12110'], [9.3, '12115'], [10.0, '12120'], [11.0, '12130'], [12.0, '12132'], [13.0, '12134'], [14.0, '12135']];

// Crosstrainer: ab so vielen Schritten/min „vigorous effort“ (G, das Compendium nennt keine Grenze)
export const CROSS_VIGOROUS_SPM = 150;

const upTo = (table, v) => table.find(([max]) => v <= max);
const from = (table, kmh) => [...table].reverse().find(([mph]) => kmh >= kmhOf(mph));

// Aufwärmen und Cool-down sind locker; Hauptteil (Ausdauer) mit den Hauptwerten. Altzeilen ohne Rolle: über phase.
const isLight = (role, phase) => (role ? role === 'warm' || role === 'cool' : phase === 'aufwaermen');

/** MET für einen Cardio-Eintrag; ohne Intensitätsangabe mit Bereich. */
export function cardioMet({ device, phase, role, watts, speed_kmh, incline_pct, spm }) {
	const W = Math.round(Number(watts) || 0); // ganze Watt wie gespeichert (cardio.js), sonst fielen Kommawerte in die Lücken der Tabellen
	const v = tenth(Number(speed_kmh) || 0);
	const inc = Number(incline_pct) || 0;
	switch (device) {
		case 'rudern': {
			if (W) return m(upTo(ROW, W)[1]);
			return span('02071', '02071', '02070'); // ohne Watt: moderat bis „general, vigorous“ (G)
		}
		case 'crosstrainer':
			// „moderate effort“ (02048) bzw. „vigorous effort“ (02049): anstrengend ab CROSS_VIGOROUS_SPM Schritten/min,
			// ohne Angabe moderat (G). Stufe, Steigung und Watt gehen nicht ein (Skala je Gerät verschieden).
			return m(Math.round(Number(spm) || 0) >= CROSS_VIGOROUS_SPM ? '02049' : '02048');
		case 'gemischt':
			return m('02048'); // Altwert gemischt: moderat (G)
		case 'stepper':
			return m('02065'); // „Stair treadmill ergometer, general“ – einziger Eintrag für ein Treppengerät
		case 'laufen':
		case 'laufband_laufen': {
			if (v) return m(from(RUN, v)[1]);
			return span('12020', '12028', '12050'); // ohne Tempo: Jogging allgemein, 4–6,3 mph (G)
		}
		case 'gehen': {
			if (v) return m(from(WALK_OUT, v)[1]);
			return span('17190', '17160', '17200'); // ohne Tempo: zum Vergnügen bis zügig (G)
		}
		case 'laufband_gehen':
		case 'laufband': {
			if (inc >= 1) return m(upTo(HILL, inc)[1]);
			if (v) return m(from(WALK, v)[1]);
			return span('17355', '17352', '17358'); // ohne Tempo: 2,5–3,9 mph (G)
		}
		default: {
			if (W) return m(upTo(BIKE, W)[1]);
			// ohne Watt: locker 25–60 W, sonst 50–100 W (G)
			return isLight(role, phase) ? span('01214', '01210', '01216') : span('01216', '01214', '01220');
		}
	}
}

// Krafttraining „multiple exercises, 8–15 reps“ (02054); obere Grenze Supersatz-Zirkel (02055)
export const STRENGTH = { met: met('02054'), low: met('02054'), high: met('02055'), codes: ['02054', '02055'] };
// Schulter-Vorbereitung und Übergänge: Calisthenics, light (02024)
export const LIGHT = m('02024');
export const PREP_MIN = 4;

const cardioLabel = (c) => (c.role === 'cool' ? 'Cool-down' : c.role === 'warm' || (!c.role && c.phase === 'aufwaermen') ? 'Aufwärmen' : 'Ausdauer');

/**
 * Aktive kcal einer Einheit. session: { kind, duration_min, prep_done?, cardio: [{ phase, role?, device, minutes, … }] }.
 * Kraft = Dauer − Cardio − Vorbereitung; bei Ausdauer-Einheiten zählt der Rest als leichte Aktivität.
 * Schulter-Vorbereitung (L-V18): nur, wenn `prep_done` Einträge hat; leer = weggelassen; fehlt das Feld (alte
 * Einheiten), zählt sie weiter und trägt `assumed` („angenommen“).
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
		const known = Array.isArray(session.prep_done);
		const prep = known && !session.prep_done.length ? 0 : Math.min(PREP_MIN, rest);
		if (prep) parts.push({ label: 'Schulter-Vorbereitung', minutes: prep, ...LIGHT, ...(known ? {} : { assumed: true }) });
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
		parts: parts.map((p) => ({ ...p, active: Math.round(active(p.met, p.minutes, base.kcal)), kcal: { low: active(p.low, p.minutes, base.kcal + base.see), high: active(p.high, p.minutes, Math.max(0, base.kcal - base.see)) } }))
	};
}

// Aktivitäten außerhalb des Studios (P4-1, Konzept koerper-p4.md 3.1.4): je Art und Intensitätsstufe ein Eintrag.
// Codes und Werte sind belegt (am Original geprüft am 5. 12. 2026, Kategorien Bicycling, Walking (mit Hiking),
// Running, Water Activities); welcher Eintrag zu welcher Stufe gehört, ist eine Setzung der App (G). „Sonstiges“ hat
// keinen Eintrag (keine kcal). Schwimmen anstrengend: Obergrenze des Bereichs 18230 („fast, vigorous effort“) (G).
export const OUTSIDE = {
	gehen: { leicht: ['17152'], mittel: ['17190'], anstrengend: ['17200'] },
	rad: { leicht: ['01015'], mittel: ['01016'], anstrengend: ['01017'] },
	laufen: { leicht: ['12010'], mittel: ['12020'], anstrengend: ['12145'] },
	schwimmen: { leicht: ['18265'], mittel: ['18292'], anstrengend: ['18290', '18230'] },
	wandern: { leicht: ['17081'], mittel: ['17082'], anstrengend: ['17080'] }
};

/** MET einer Aktivität (Art × Stufe) mit Bereich und Codes; null bei „Sonstiges“ oder unbekannter Eingabe. */
export function outsideMet(type, intensity) {
	const codes = OUTSIDE[type]?.[intensity];
	if (!codes) return null;
	const [code, top = code] = codes;
	return { met: met(code), low: met(code), high: met(top), codes: [...codes] };
}

/**
 * Aktive kcal einer Aktivität außerhalb des Studios wie bei Einheiten: MET × kg × h − eigener Grundumsatz im
 * Zeitraum, als Bereich über den Standardfehler nach Schofield. Die Strecke geht bewusst nicht ein (G).
 * null ohne vollständiges Körperprofil oder ohne MET (Sonstiges).
 */
export function activityEnergy({ type, intensity, duration_min }, profile, now = new Date()) {
	const base = bmr(profile, now);
	const x = outsideMet(type, intensity);
	const min = Number(duration_min) || 0;
	if (!base || !x || !(min > 0)) return null;
	const kg = Number(profile.weight_kg);
	const active = (v, bmrKcal) => Math.max(0, v * kg * (min / 60) - (bmrKcal / 1440) * min);
	return {
		active: Math.round(active(x.met, base.kcal)),
		low: Math.round(active(x.low, base.kcal + base.see)),
		high: Math.round(active(x.high, Math.max(0, base.kcal - base.see))),
		gross: Math.round(x.met * kg * (min / 60)),
		met: x.met,
		codes: x.codes
	};
}

/** Tagesbedarf ohne Training: Grundumsatz × PAL 1,40–1,53 (FAO), Training kommt aktiv dazu. */
export function dailyNeed(profile, now = new Date()) {
	const base = bmr(profile, now);
	if (!base) return null;
	return { bmr: Math.round(base.kcal), see: base.see, low: Math.round(base.kcal * PAL_SEDENTARY[0]), high: Math.round(base.kcal * PAL_SEDENTARY[1]) };
}

const KCAL_NEEDS = { sex: 'Geschlecht', birth_year: 'Geburtsjahr', weight_kg: 'Gewicht' };

/** Warum es keine kcal gibt: nennt nur, was im Körperprofil wirklich fehlt; '' wenn nichts im Weg steht. */
export function kcalGap(profile, now = new Date()) {
	const list = Object.keys(KCAL_NEEDS).filter((k) => !profile?.[k]).map((k) => KCAL_NEEDS[k]);
	if (list.length) return `Für kcal ${list.length > 1 ? `fehlen ${list.slice(0, -1).join(', ')} und ${list.at(-1)}` : `fehlt noch: ${list[0]}`}.`;
	return ageOf(profile.birth_year, now) < 18 ? 'Die kcal-Schätzung gilt erst ab 18 Jahren.' : '';
}
