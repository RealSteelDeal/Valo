import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bmr, cardioMet, sessionEnergy, dailyNeed, ageOf, COMPENDIUM, STRENGTH, LIGHT, OUTSIDE, outsideMet } from '../../src/lib/energy.js';

const now = new Date(2026, 10, 29);
const adult = { sex: 'm', birth_year: 1979, weight_kg: 80 };

test('Grundumsatz nach Schofield (FAO 2004, Tabelle 5.2) mit Standardfehler', () => {
	assert.equal(ageOf(1979, now), 47);
	assert.deepEqual(bmr(adult, now), { kcal: 11.472 * 80 + 873.1, see: 167 });
	assert.deepEqual(bmr({ sex: 'f', birth_year: 2000, weight_kg: 60 }, now), { kcal: 14.818 * 60 + 486.6, see: 119 });
	assert.deepEqual(bmr({ sex: 'm', birth_year: 1960, weight_kg: 80 }, now), { kcal: 11.711 * 80 + 587.7, see: 164 });
	assert.equal(bmr({ sex: 'm', birth_year: 2012, weight_kg: 50 }, now), null); // unter 18
	assert.equal(bmr({ sex: 'm', birth_year: 1979 }, now), null);
	assert.equal(bmr(null, now), null);
});

test('MET-Zuordnung je Aktivität und Intensität (Compendium-Codes)', () => {
	const c = (x) => [cardioMet(x).met, cardioMet(x).codes[0]];
	assert.deepEqual(c({ device: 'rad', watts: 50 }), [4.0, '01214']);
	assert.deepEqual(c({ device: 'rad', watts: 110 }), [6.8, '01224']);
	assert.deepEqual(c({ device: 'rad', watts: 400 }), [16.3, '01248']);
	assert.deepEqual(c({ device: 'rudern', watts: 120 }), [7.5, '02072']);
	assert.deepEqual(c({ device: 'crosstrainer' }), [5.0, '02048']);
	// Crosstrainer: ab 150 Schritten/min „vigorous effort“ (Grenze (G)), Stufe und Steigung gehen nicht ein
	assert.deepEqual(c({ device: 'crosstrainer', spm: 149 }), [5.0, '02048']);
	assert.deepEqual(c({ device: 'crosstrainer', spm: 150 }), [9.0, '02049']);
	assert.deepEqual(c({ device: 'gemischt', spm: 180 }), [5.0, '02048']);
	assert.deepEqual(c({ device: 'stepper' }), [9.3, '02065']);
	assert.deepEqual(c({ device: 'laufband_gehen', speed_kmh: 5.0 }), [3.8, '17355']); // 3,1 mph
	assert.deepEqual(c({ device: 'laufband_gehen', speed_kmh: 5.5, incline_pct: 8 }), [7.0, '17035']);
	assert.deepEqual(c({ device: 'laufband_laufen', speed_kmh: 9.7 }), [9.3, '12050']); // 6,03 mph
	assert.deepEqual(c({ device: 'laufband_laufen', speed_kmh: 8.5 }), [8.5, '12030']); // 5,28 mph
	const free = cardioMet({ device: 'rad', phase: 'ausdauer' });
	assert.deepEqual([free.met, free.low, free.high], [5.0, 4.0, 6.0]);
	const warm = cardioMet({ device: '', phase: 'aufwaermen' });
	assert.deepEqual([warm.met, warm.low, warm.high], [4.0, 3.5, 5.0]);
});

test('Aktive kcal einer Einheit: Brutto minus eigener Grundumsatz, als Bereich', () => {
	const e = sessionEnergy({ kind: 'kraft', duration_min: 64, cardio: [
		{ phase: 'aufwaermen', device: 'rad', minutes: 10, watts: 50 },
		{ phase: 'ausdauer', device: 'rad', minutes: 28, watts: 100 }
	] }, adult, now);
	const b = 11.472 * 80 + 873.1;
	const act = (met, min) => met * 80 * min / 60 - b / 1440 * min;
	assert.deepEqual(e.parts.map((p) => [p.label, p.minutes, p.met]), [['Aufwärmen', 10, 4.0], ['Ausdauer', 28, 6.0], ['Schulter-Vorbereitung', 4, 2.8], ['Kraft', 22, 3.5]]);
	assert.equal(e.active, Math.round(act(4, 10) + act(6, 28) + act(2.8, 4) + act(3.5, 22)));
	assert.ok(e.low < e.active && e.active < e.high, `${e.low} < ${e.active} < ${e.high}`);
	assert.ok(e.gross > e.active);
});

test('Ausdauer-Einheit: Rest als leichte Aktivität; ohne Profil keine Zahl', () => {
	const e = sessionEnergy({ kind: 'ausdauer', duration_min: 59, cardio: [{ phase: 'ausdauer', device: 'laufband_gehen', minutes: 45, speed_kmh: 5.5, incline_pct: 8 }] }, adult, now);
	assert.deepEqual(e.parts.map((p) => [p.label, p.minutes]), [['Ausdauer', 45], ['Vorbereitung und Übergänge', 14]]);
	assert.equal(sessionEnergy({ kind: 'kraft', duration_min: 60, cardio: [] }, {}, now), null);
});

test('Tagesbedarf ohne Training: Grundumsatz × PAL 1,40–1,53', () => {
	const d = dailyNeed(adult, now);
	const b = 11.472 * 80 + 873.1;
	assert.deepEqual(d, { bmr: Math.round(b), see: 167, low: Math.round(b * 1.4), high: Math.round(b * 1.53) });
});

test('Rolle der Cardio-Teile: Cool-down leicht, Hauptteil ohne Zone-2-Merkmal wie Hauptteil, Bezeichnungen', () => {
	const met = (c) => { const x = cardioMet({ device: '', ...c }); return [x.met, x.low, x.high]; };
	assert.deepEqual(met({ role: 'cool', phase: 'aufwaermen' }), met({ phase: 'aufwaermen' }));
	assert.deepEqual(met({ role: 'warm', phase: 'aufwaermen' }), met({ phase: 'aufwaermen' }));
	assert.deepEqual(met({ role: 'main', phase: 'aufwaermen' }), met({ phase: 'ausdauer' }));
	assert.deepEqual(met({ role: 'main', phase: 'ausdauer' }), met({ phase: 'ausdauer' }));
	const e = sessionEnergy({ kind: 'ausdauer', duration_min: 60, cardio: [
		{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 5 },
		{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 },
		{ phase: 'aufwaermen', role: 'main', device: 'rad', minutes: 10 },
		{ phase: 'aufwaermen', role: 'cool', device: 'rad', minutes: 5 }
	] }, adult, now);
	assert.deepEqual(e.parts.slice(0, 4).map((p) => p.label), ['Aufwärmen', 'Ausdauer', 'Ausdauer', 'Cool-down']);
});

test('Cardio draußen: Gehen nach Tempo (Gehen auf ebenem Boden), Laufen wie die Lauf-Tabelle', () => {
	const c = (x) => [cardioMet(x).met, cardioMet(x).codes[0]];
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 5.0 }), [3.8, '17190']); // 3,1 mph
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 6.5 }), [5.5, '17220']); // 4,0 mph
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 2.0 }), [2.3, '17151']);
	const g = cardioMet({ device: 'gehen' });
	assert.deepEqual([g.met, g.low, g.high], [3.8, 3.5, 4.8]);
	assert.deepEqual(c({ device: 'laufen', speed_kmh: 9.7 }), c({ device: 'laufband_laufen', speed_kmh: 9.7 }));
	const l = cardioMet({ device: 'laufen' });
	assert.deepEqual([l.met, l.low, l.high], [7.5, 6.5, 9.3]);
	// Steigung gibt es draußen nicht: wird ignoriert
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 5.0, incline_pct: 8 }), [3.8, '17190']);
});

// Abschrift von pacompendium.com (2024 Adult Compendium), Kategorien Bicycling, Conditioning Exercise,
// Running, Walking, Water Activities, abgeglichen am 5. 12. 2026: Code → [MET, Beschreibung] (Taylor-Kennungen weggelassen).
const ORIGINAL = {
	'01015': [4.3, 'Bicycling, self-selected easy pace'],
	'01016': [7.0, 'Bicycling, self-selected moderate pace'],
	'01017': [9.0, 'Bicycling, self-selected vigorous pace'],
	'01210': [3.5, 'Bicycling, stationary, 25-30 watts, very light to light effort'],
	'01214': [4.0, 'Bicycling, stationary, 50 watts, light effort'],
	'01216': [5.0, 'Bicycling, stationary, 60 watts, light to moderate effort'],
	'01218': [5.8, 'Bicycling, stationary, 70-80 watts'],
	'01220': [6.0, 'Bicycling, stationary, 90-100 watts, moderate to vigorous'],
	'01224': [6.8, 'Bicycling, stationary, 101-125 watts'],
	'01228': [8.0, 'Bicycling, stationary, 126-150 watts'],
	'01232': [10.3, 'Bicycling, stationary, 151-199 watts'],
	'01236': [10.8, 'Bicycling, stationary, 200-229 watts, vigorous'],
	'01240': [12.5, 'Bicycling, stationary, 230-250 watts, very vigorous'],
	'01244': [13.8, 'Bicycling, stationary, 270-305 watts, very vigorous'],
	'01248': [16.3, 'Bicycling, stationary, >325 watts, very vigorous'],
	'02024': [2.8, 'Calisthenics (e.g., curl ups, abdominal crunches, plank), light effort'],
	'02048': [5.0, 'Elliptical trainer, moderate effort'],
	'02049': [9.0, 'Elliptical trainer, vigorous effort'],
	'02054': [3.5, 'Resistance (weight) training, multiple exercises, 8-15 reps at varied resistance'],
	'02055': [5.8, 'Resistance Training, circuit, reciprocal supersets, peripheral heart action training'],
	'02065': [9.3, 'Stair treadmill ergometer, general'],
	'02070': [7.3, 'Rowing, stationary ergometer, general, vigorous effort'],
	'02071': [5.0, 'Rowing, stationary ergometer, general, <100 watts, moderate effort'],
	'02072': [7.5, 'Rowing, stationary, 100 to 149 watts, vigorous effort'],
	'02073': [11.0, 'Rowing, stationary, 150 to 199 watts, vigorous effort'],
	'02074': [14.0, 'Rowing, stationary, ≥ 200 watts, very vigorous effort'],
	'12010': [6.0, 'Jog/walk combination (jogging component of less than 10 minutes)'],
	'12020': [7.5, 'Jogging, general, self-selected pace'],
	'12026': [3.3, 'Jogging 2.6 to 3.7 mph'],
	'12028': [6.5, 'Running, 4 to 4.2 mph (13 min/mile)'],
	'12029': [7.8, 'Running 4.3 to 4.8 mph'],
	'12030': [8.5, 'Running, 5.0 to 5.2 mph (12 min/mile)'],
	'12045': [9.0, 'Running, 5.5 -5.8 mph'],
	'12050': [9.3, 'Running, 6-6.3 mph (10 min/mile)'],
	'12060': [10.5, 'Running, 6.7 mph (9 min/mile)'],
	'12070': [11.0, 'Running, 7 mph (8.5 min/mile)'],
	'12080': [11.8, 'Running, 7.5 mph (8 min/mile)'],
	'12090': [12.0, 'Running, 8 mph (7.5 min/mile)'],
	'12100': [12.5, 'Running, 8.6 mph (7 min/mile)'],
	'12110': [13.0, 'Running, 9 mph (6.5 min/mile)'],
	'12115': [14.8, 'Running, 9.3 to 9.6 mph'],
	'12120': [14.8, 'Running, 10 mph (6 min/mile)'],
	'12130': [16.8, 'Running, 11 mph (5.5 min/mile)'],
	'12132': [18.5, 'Running, 12 mph (5.0 min/mile)'],
	'12134': [19.8, 'Running, 13 mph (4.6 min/mile)'],
	'12135': [23.0, 'Running, 14 mph (4.3 min/mile)'],
	'12145': [10.5, 'Running, self-selected pace'],
	'17034': [5.3, 'Climbing hills, no load, 1 to 5% grade, moderate-to-brisk pace'],
	'17035': [7.0, 'Climbing hills, no load, 6 to 10% grade, moderate-to-brisk pace'],
	'17036': [8.8, 'Climbing hills, no load, 11 to 20% grade, slow-to-moderate pace'],
	'17080': [6.0, 'Hiking, cross country'],
	'17081': [3.8, 'Hiking slowly or ambling through fields and hillsides, no load'],
	'17082': [5.3, 'Hiking or walking at a normal pace through fields and hillsides, no load'],
	'17151': [2.3, 'Walking, less than 2.0 mph, level, strolling, very slow'],
	'17152': [2.8, 'Walking, 2.0 to 2.4 mph, level, slow pace, firm surface'],
	'17160': [3.5, 'Walking for pleasure'],
	'17170': [3.0, 'Walking, 2.5 mph, firm, level surface'],
	'17190': [3.8, 'Walking, 2.8 to 3.4 mph, level, moderate pace, firm surface'],
	'17200': [4.8, 'Walking, 3.5 to 3.9 mph, level, brisk, firm surface, walking for exercise'],
	'17220': [5.5, 'Walking, 4.0 to 4.4 mph (6.4 to 7.1 km/h), level, firm surface, very brisk pace'],
	'17230': [7.0, 'Walking, 4.5 to 4.9 mph, level, firm surface, very, very brisk'],
	'17231': [8.5, 'Walking, 5.0 to 5.5 mph (8.8 to 8.9 km/h), level, firm surface'],
	'17340': [2.1, 'Walking, treadmill, less than 1.0 mph, 0% grade'],
	'17343': [2.3, 'Walking, treadmill, 1.0 mph, 0% grade'],
	'17346': [2.8, 'Walking, treadmill, 1.2 to 1.9 mph, 0% grade (1.9 to 3.1 km/h)'],
	'17349': [3.0, 'Walking, treadmill, 2.0 to 2.4 mph (3.2 to 3.9 km/h), 0% grade'],
	'17352': [3.5, 'Walking, treadmill, 2.5 to 2.9 mph (4.0 to 4.7 km/h), 0% grade'],
	'17355': [3.8, 'Walking, treadmill, 3.0 to 3.4 mph (4.8 to 5.5 km/h), 0% grade'],
	'17358': [4.8, 'Walking, treadmill, 3.5 to 3.9 mph (5.6 to 6.3 km/h), 0% grade'],
	'17361': [5.8, 'Walking, treadmill, 4.0 to 4.4 mph (6.4 to 7.1 km/h), 0% grade'],
	'17364': [6.8, 'Walking, treadmill, 4.5 to 4.9 mph (7.2 to 7.9 km/h), 0% grade'],
	'17367': [8.3, 'Walking, treadmill, 5.0 to 5.5 mph (8.0 to 8.9 km/h), 0% grade'],
	'18230': [9.8, 'Swimming laps, freestyle, fast, vigorous effort'],
	'18265': [5.3, 'Swimming breaststroke, recreational'],
	'18290': [8.0, 'Swimming, crawl, medium speed, ~50 yards/minute, vigorous effort'],
	'18292': [5.8, 'Swimming, crawl, slow speed, 30-45 yards/minute, moderate effort']
};

const KMH = 1.609344;

test('Compendium: jeder Code und MET-Wert der App wie auf pacompendium.com', () => {
	assert.deepEqual(Object.keys(COMPENDIUM).sort(), Object.keys(ORIGINAL).sort());
	for (const [code, [met]] of Object.entries(ORIGINAL)) assert.equal(COMPENDIUM[code], met, code);
	assert.deepEqual([STRENGTH.met, STRENGTH.low, STRENGTH.high, STRENGTH.codes], [3.5, 3.5, 5.8, ['02054', '02055']]);
	assert.deepEqual([LIGHT.met, LIGHT.codes], [2.8, ['02024']]);
});

test('Compendium: jede Rechnung nutzt nur geprüfte Codes, MET und Bereich passen zu ihnen', () => {
	const devices = ['rad', 'rudern', 'crosstrainer', 'gemischt', 'stepper', 'laufen', 'laufband_laufen', 'gehen', 'laufband_gehen', 'laufband', ''];
	const inputs = [{}, { phase: 'aufwaermen' }, { role: 'cool' }, { role: 'main' }];
	for (let x = 1; x <= 400; x += 3) inputs.push({ watts: x });
	for (let x = 0.5; x <= 30; x += 0.1) inputs.push({ speed_kmh: Math.round(x * 10) / 10 });
	for (let x = 1; x <= 30; x++) inputs.push({ speed_kmh: 5, incline_pct: x });
	for (let x = 60; x <= 220; x += 10) inputs.push({ spm: x });
	for (const device of devices) {
		for (const i of inputs) {
			const r = cardioMet({ device, ...i });
			const mets = r.codes.map((c) => { assert.ok(ORIGINAL[c], `${device} ${JSON.stringify(i)}: ${c}`); return ORIGINAL[c][0]; });
			assert.equal(r.met, mets[0]);
			assert.ok(mets.includes(r.low) && mets.includes(r.high) && r.low <= r.met && r.met <= r.high);
		}
	}
});

test('Laufband gehen: Codes 17340–17367 je Tempobereich wie im Original', () => {
	const c = (mph) => cardioMet({ device: 'laufband_gehen', speed_kmh: mph * KMH }).codes[0];
	const cases = [[0.5, '17340'], [1.0, '17343'], [1.1, '17343'], [1.2, '17346'], [1.9, '17346'], [2.0, '17349'], [2.4, '17349'], [2.5, '17352'], [2.9, '17352'], [3.0, '17355'], [3.4, '17355'], [3.5, '17358'], [3.9, '17358'], [4.0, '17361'], [4.4, '17361'], [4.5, '17364'], [4.9, '17364'], [5.0, '17367'], [5.5, '17367'], [6.0, '17367']];
	for (const [mph, code] of cases) assert.equal(c(mph), code, `${mph} mph`);
	// Tempo innerhalb des Bereichs aus der Beschreibung
	for (const [mph, code] of cases.filter(([v]) => v <= 5.5 && v !== 1.1)) {
		const [lo, hi] = (ORIGINAL[code][1].match(/(\d\.\d) to (\d\.\d) mph/) || []).slice(1).map(Number);
		if (lo) assert.ok(mph >= lo && mph <= hi, `${mph} in ${ORIGINAL[code][1]}`);
	}
	// km/h-Angaben des Originals: beide Enden landen im Eintrag (Grenzen auf 0,1 km/h gerundet)
	const byKmh = (device, kmh) => cardioMet({ device, speed_kmh: kmh }).codes[0];
	let checked = 0;
	for (const [code, [, text]] of Object.entries(ORIGINAL)) {
		const k = text.match(/\((\d+\.\d) to (\d+\.\d) km\/h\)/);
		if (!k) continue;
		const device = text.includes('treadmill') ? 'laufband_gehen' : 'gehen';
		for (const kmh of [Number(k[1]), Number(k[2])]) assert.equal(byKmh(device, kmh), code, `${kmh} km/h: ${text}`);
		checked++;
	}
	assert.equal(checked, 10);
	assert.equal(byKmh('laufband_gehen', 4.7), '17352');
	assert.equal(byKmh('laufband_gehen', 4.8), '17355');
	assert.equal(byKmh('laufband_gehen', 4.84), '17355'); // Eingabe auf 0,1 km/h
	assert.equal(byKmh('laufband_gehen', 7.95), '17367');
	assert.equal(cardioMet({ device: 'laufband' }).codes.join(), '17355,17352,17358');
	assert.equal(cardioMet({ device: 'laufband', speed_kmh: 5.0 }).codes[0], '17355'); // Altwert wie Laufband gehen
	const free = cardioMet({ device: 'laufband_gehen' });
	assert.deepEqual([free.met, free.low, free.high], [3.8, 3.5, 4.8]);
});

test('Laufband mit Steigung: Climbing hills nach Steigung, unabhängig vom Tempo (Setzung)', () => {
	const c = (inc, kmh = 5) => cardioMet({ device: 'laufband_gehen', speed_kmh: kmh, incline_pct: inc }).codes[0];
	assert.equal(c(0.5), '17355'); // unter 1 % zählt als eben
	assert.equal(c(1), '17034');
	assert.equal(c(5), '17034');
	assert.equal(c(6), '17035');
	assert.equal(c(10), '17035');
	assert.equal(c(11), '17036');
	assert.equal(c(25), '17036');
	assert.equal(c(8, 3), c(8, 7));
});

test('Laufen: Codes je Tempo bis 14 mph, zwischen zwei Einträgen der untere', () => {
	const c = (mph, device = 'laufband_laufen') => cardioMet({ device, speed_kmh: mph * KMH }).codes[0];
	const cases = [[2.0, '12026'], [3.7, '12026'], [4.0, '12028'], [4.3, '12029'], [4.9, '12029'], [5.0, '12030'], [5.5, '12045'], [6.0, '12050'], [6.7, '12060'], [7.0, '12070'], [7.5, '12080'], [8.0, '12090'], [8.6, '12100'], [9.0, '12110'], [9.3, '12115'], [9.9, '12115'], [10.0, '12120'], [11.0, '12130'], [12.0, '12132'], [13.0, '12134'], [14.0, '12135'], [15.0, '12135']];
	for (const [mph, code] of cases) {
		assert.equal(c(mph), code, `${mph} mph`);
		assert.equal(c(mph, 'laufen'), code);
	}
	assert.equal(cardioMet({ device: 'laufen', speed_kmh: 10 * KMH }).met, 14.8);
	assert.equal(cardioMet({ device: 'laufen', speed_kmh: 13 * KMH }).met, 19.8);
	assert.equal(cardioMet({ device: 'laufen', speed_kmh: 14 * KMH }).met, 23.0);
});

test('Gehen draußen und Rad/Rudern: Codes an den Grenzen wie im Original', () => {
	const g = (mph) => cardioMet({ device: 'gehen', speed_kmh: mph * KMH }).codes[0];
	assert.deepEqual([1.9, 2.0, 2.4, 2.5, 2.8, 3.4, 3.5, 4.0, 4.5, 5.0, 6.0].map(g), ['17151', '17152', '17152', '17170', '17190', '17190', '17200', '17220', '17230', '17231', '17231']);
	const r = (watts, device = 'rad') => cardioMet({ device, watts }).codes[0];
	// zwischen zwei Einträgen der untere, wie „Wie wird gerechnet?“ es sagt
	assert.deepEqual([20, 30, 31, 49, 50, 55, 59, 60, 65, 69, 70, 80, 85, 89, 90, 100, 101, 125, 150, 199, 200, 229, 230, 250, 260, 270, 305, 325, 326].map((w) => r(w)),
		['01210', '01210', '01210', '01210', '01214', '01214', '01214', '01216', '01216', '01216', '01218', '01218', '01218', '01218', '01220', '01220', '01224', '01224', '01228', '01232', '01236', '01236', '01240', '01240', '01240', '01244', '01244', '01244', '01248']);
	// Kommawerte (Routinen-Vorgabe) zählen als ganze Watt, nicht als Lücke
	assert.deepEqual([49.4, 49.5, 99.4, 99.6].map((w) => r(w)), ['01210', '01214', '01220', '01220']);
	assert.deepEqual([99.4, 99.6].map((w) => r(w, 'rudern')), ['02071', '02072']);
	assert.deepEqual([50, 99, 100, 149, 150, 199, 200].map((w) => r(w, 'rudern')), ['02071', '02071', '02072', '02072', '02073', '02073', '02074']);
	assert.deepEqual(cardioMet({ device: 'rudern' }).codes, ['02071', '02070']);
	assert.deepEqual(cardioMet({ device: 'gemischt' }).codes, ['02048']);
});

test('Aktivitäten außerhalb: jeder Code der Tabelle OUTSIDE ist geprüft, Bereich aus seinen Codes', () => {
	for (const [type, rows] of Object.entries(OUTSIDE)) {
		for (const [intensity, codes] of Object.entries(rows)) {
			for (const c of codes) assert.ok(ORIGINAL[c], `${type} ${intensity}: ${c}`);
			const m = outsideMet(type, intensity);
			assert.equal(m.met, ORIGINAL[codes[0]][0]);
			assert.equal(m.high, ORIGINAL[codes.at(-1)][0]);
			assert.ok(m.low <= m.met && m.met <= m.high);
		}
	}
});

test('Schulter-Vorbereitung nur, wenn gemacht (L-V18): leer = weggelassen, ohne Feld angenommen', async () => {
	const { sessionEnergy } = await import('../../src/lib/energy.js');
	const p = { sex: 'm', birth_year: 1985, weight_kg: 85 };
	const now = new Date('2026-12-01T12:00:00Z');
	const labels = (e) => e.parts.map((x) => `${x.label}${x.assumed ? '?' : ''}:${x.minutes}`);
	assert.deepEqual(labels(sessionEnergy({ kind: 'kraft', duration_min: 60, prep_done: ['ex1'], cardio: [] }, p, now)), ['Schulter-Vorbereitung:4', 'Kraft:56']);
	assert.deepEqual(labels(sessionEnergy({ kind: 'kraft', duration_min: 60, prep_done: [], cardio: [] }, p, now)), ['Kraft:60']);
	assert.deepEqual(labels(sessionEnergy({ kind: 'kraft', duration_min: 60, cardio: [] }, p, now)), ['Schulter-Vorbereitung?:4', 'Kraft:56']);
});

test('kcalGap nennt nur, was im Körperprofil fehlt', async () => {
	const { kcalGap } = await import('../../src/lib/energy.js');
	const now = new Date(2026, 11, 31);
	assert.equal(kcalGap({}, now), 'Für kcal fehlen Geschlecht, Geburtsjahr und Gewicht.');
	assert.equal(kcalGap({ sex: 'm', birth_year: 1990 }, now), 'Für kcal fehlt noch: Gewicht.');
	assert.equal(kcalGap({ sex: 'm', birth_year: 2012, weight_kg: 60 }, now), 'Die kcal-Schätzung gilt erst ab 18 Jahren.');
	assert.equal(kcalGap({ sex: 'm', birth_year: 1990, weight_kg: 80 }, now), '');
});
