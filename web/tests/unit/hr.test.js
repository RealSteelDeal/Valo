import '../helpers/env.js';
import { readFileSync } from 'node:fs';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { binSeries, seriesStats, rangesAvg, tanakaMax, hrZones, zoneOf, zoneMinutes, restingFrom, rememberSeenMax, seenMax, savedDevice, saveDevice, startRecording, stopRecording, hrSupported, connect, beltStatus, BELT_STATES, openSettings, startErrorOf, knownState, stopOrphanRecording } from '../../src/lib/hr.js';
import { validateProfile, profileValues, readProfile, profileLine } from '../../src/lib/profile.js';

beforeEach(() => { localStorage.clear(); delete globalThis.__tlHeartRate; delete globalThis.__tlSystem; });

const T0 = Date.parse('2026-12-01T16:00:00Z');
const at = (sec, bpm) => ({ t: T0 + sec * 1000, bpm });

test('Reihe: Mittel je 5 s ab Start, Lücken null, nichts nach dem Ende', () => {
	const list = [at(0, 100), at(1, 102), at(4, 104), at(5, 120), at(16, 130), at(19, 132), at(40, 200)];
	const s = binSeries(list, T0, T0 + 20000);
	assert.deepEqual(s, { step: 5, bpm: [102, 120, null, 131] });
	assert.deepEqual(binSeries([], T0, T0 + 20000), { step: 5, bpm: [] });
	assert.deepEqual(binSeries([at(-3, 90), at(2, 0)], T0, T0 + 20000).bpm, []);
});

test('Kennzahlen: Ø und Max über 5-s-Mittel, im Zeitraum', () => {
	const s = { step: 5, bpm: [100, 120, null, 140, 160] };
	assert.deepEqual(seriesStats(s), { avg: 130, max: 160, seconds: 20 });
	assert.deepEqual(seriesStats(s, 15, 25), { avg: 150, max: 160, seconds: 10 });
	assert.equal(seriesStats(s, 10, 15), null);
	assert.equal(seriesStats(null), null);
	// gewichtet nach Messdauer
	assert.equal(rangesAvg(s, [[0, 5], [15, 25]]), Math.round((100 * 5 + 150 * 10) / 15));
	assert.equal(rangesAvg(s, []), null);
});

test('HFmax nach Tanaka: 208 − 0,7 × Alter', () => {
	assert.equal(tanakaMax(40), 180);
	assert.equal(tanakaMax(41), 179);
});

test('Zonen: Karvonen mit Ruhepuls, sonst % HFmax; gemessenes Max ersetzt Schätzung, eigene Angabe hat Vorrang', () => {
	const now = new Date('2026-12-01');
	const base = { birth_year: 1986 }; // 40 Jahre → 180
	assert.deepEqual(hrZones(base, 0, now), { max: 180, source: 'geschätzt (Tanaka)', rest: 0, z2: [115, 137], method: '% HFmax' });
	const k = hrZones({ ...base, hr_rest: 60 }, 0, now);
	assert.deepEqual(k.z2, [108, 131]); // 60 + 0,40 × 120 / 60 + 0,59 × 120
	assert.equal(k.method, 'Herzfrequenzreserve');
	assert.equal(hrZones(base, 186, now).max, 186);
	assert.equal(hrZones(base, 186, now).source, 'gemessen');
	assert.equal(hrZones(base, 170, now).max, 180);
	assert.equal(hrZones({ ...base, hr_max: 175 }, 186, now).max, 175);
	assert.equal(hrZones({ hr_max: 175 }, 0, now).max, 175);
	assert.equal(hrZones({}, 0, now), null);
});

test('Zone eines Werts und Minuten je Bereich', () => {
	const z = { z2: [110, 130] };
	assert.equal(zoneOf(109, z), 'below');
	assert.equal(zoneOf(110, z), 'z2');
	assert.equal(zoneOf(131, z), 'above');
	assert.equal(zoneOf(null, z), '');
	const bpm = [...Array(24).fill(100), ...Array(240).fill(120), ...Array(36).fill(150), null];
	assert.deepEqual(zoneMinutes({ step: 5, bpm }, z), { below: 2, z2: 20, above: 3 });
	assert.deepEqual(zoneMinutes(null, z), { below: 0, z2: 0, above: 0 });
});

test('Ruhepuls: niedrigstes gleitendes 30-s-Mittel', () => {
	const list = [];
	for (let i = 0; i <= 120; i++) list.push(at(i, i < 60 ? 70 : i < 95 ? 58 : 64));
	assert.equal(restingFrom(list), 58);
	assert.equal(restingFrom(list.slice(0, 10)), null);
});

test('Gemessenes Maximum wird nur erhöht', () => {
	rememberSeenMax(170);
	rememberSeenMax(160);
	rememberSeenMax(undefined);
	assert.equal(seenMax(), 170);
});

test('Profil: Ruhepuls und HFmax optional, plausibel, gespeichert', () => {
	const p = { ...readProfile({ sex: 'm', birth_year: 1986, weight_kg: 90, hr_rest: 58 }) };
	assert.equal(p.hr_rest, '58');
	assert.deepEqual(validateProfile(p), {});
	assert.ok(validateProfile({ ...p, hr_rest: '20' }).hr_rest);
	assert.ok(validateProfile({ ...p, hr_max: '250' }).hr_max);
	assert.ok(validateProfile({ ...p, hr_rest: '100', hr_max: '100' }).hr_max);
	assert.equal(profileValues({ ...p, hr_max: '' }).hr_max, null);
});

test('Geburtsjahr: Fehlertext nennt vierstellig und Mindestalter (Korrektur B2, B42)', () => {
	const now = new Date('2026-12-06T12:00:00');
	const text = 'Bitte das Geburtsjahr vierstellig eingeben (mindestens 14 Jahre).';
	for (const y of ['86', '2015', '1900']) assert.equal(validateProfile({ birth_year: y, weight_kg: '', body_fat_pct: '' }, now).birth_year, text, y);
	assert.equal(validateProfile({ birth_year: '1986', weight_kg: '', body_fat_pct: '' }, now).birth_year, undefined);
	// Altersgrenze 14 wie Registrierung und Datenschutz (UX-Prüfung K1)
	assert.equal(validateProfile({ birth_year: '2012', weight_kg: '', body_fat_pct: '' }, now).birth_year, undefined);
	assert.equal(validateProfile({ birth_year: '2013', weight_kg: '', body_fat_pct: '' }, now).birth_year, text);
});

test('Aufzeichnung über das native Modul: nur mit gekoppeltem Gurt', async () => {
	const calls = [];
	globalThis.__tlHeartRate = {
		startRecording: async (o) => calls.push(['start', o]),
		connect: async (o) => calls.push(['connect', o]),
		disconnect: async () => calls.push(['disconnect']),
		stopRecording: async () => ({ t: [T0, T0 + 1000], bpm: [90, 92] })
	};
	assert.equal(hrSupported(), true);
	assert.equal(await startRecording(), false);
	saveDevice({ id: 'ABC', name: 'Polar H10 1234', extra: 1 });
	assert.deepEqual(savedDevice(), { id: 'ABC', name: 'Polar H10 1234' });
	assert.equal(await startRecording(true), true);
	assert.deepEqual(calls, [['start', { resume: true }], ['connect', { id: 'ABC' }]]);
	assert.deepEqual(await stopRecording(), [{ t: T0, bpm: 90 }, { t: T0 + 1000, bpm: 92 }]);
	assert.deepEqual(calls.at(-1), ['disconnect']);
});

test('Profil offline gespeichert: sofort gültig, später hochgeladen', async () => {
	const { pb } = await import('../../src/lib/pb.js');
	const { saveProfile, profileField } = await import('../../src/lib/profile.js');
	localStorage.clear();
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', profile: { sex: 'm', birth_year: 1985, weight_kg: 90 } });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	assert.equal(readProfile().weight_kg, '90');
	pb.collection = () => ({ update: async () => { throw new Error('offline'); }, getOne: async () => { throw new Error('offline'); } });
	saveProfile({ ...readProfile(), weight_kg: '88,6' });
	await profileField.sync();
	assert.equal(readProfile().weight_kg, '88.6');
	assert.equal(profileField.pending(), true);
	const sent = [];
	pb.collection = () => ({ update: async (id, d) => sent.push(d), getOne: async () => ({}) });
	await profileField.sync();
	assert.equal(sent.at(-1).profile.weight_kg, 88.6);
	assert.equal(profileField.pending(), false);
});

test('Gurt-Status: jeder Zustand des nativen Moduls hat Text und passende Aktion', () => {
	// Zustände aus HeartRateRecorder.swift (setState/problem); unbekannte gelten als nicht verbunden.
	assert.deepEqual([...BELT_STATES].sort(), ['connected', 'connecting', 'disconnected', 'noData', 'notFound', 'off', 'searching', 'unauthorized', 'unsupported']);
	const expect = {
		connected: [/^Verbunden$/, null],
		searching: [/gesucht/, null],
		connecting: [/Verbinde/, null],
		notFound: [/Nicht gefunden.*Hautkontakt/, 'retry'],
		noData: [/Verbunden, aber keine Werte.*feuchten Elektroden.*neu verbinden/, 'retry'],
		off: [/Bluetooth ist aus/, null],
		unauthorized: [/nicht erlaubt/, 'settings'],
		unsupported: [/kein Bluetooth/, null],
		disconnected: [/Nicht verbunden/, 'retry']
	};
	for (const [state, [text, action]] of Object.entries(expect)) {
		const st = beltStatus(state);
		assert.match(st.text, text, state);
		assert.equal(st.action, action, state);
		assert.ok(['ok', 'wait', 'problem'].includes(st.tone), state);
	}
	assert.equal(beltStatus('connected').tone, 'ok');
	assert.equal(beltStatus('noData').tone, 'problem');
	// Knopftext: suchen nur, wo gesucht wird; ein verbundener, stiller Gurt wird neu verbunden.
	assert.equal(beltStatus('notFound').label, 'Erneut suchen');
	assert.equal(beltStatus('disconnected').label, 'Erneut suchen');
	assert.equal(beltStatus('noData').label, 'Neu verbinden');
	for (const st of BELT_STATES) if (beltStatus(st).action === 'retry') assert.ok(beltStatus(st).label, st);
	// Warten vs. Problem (Farbe der Puls-Anzeige in der Kopfzeile)
	for (const st of ['searching', 'connecting', '']) assert.equal(beltStatus(st).tone, 'wait', st);
	for (const st of ['notFound', 'noData', 'off', 'unauthorized', 'unsupported', 'disconnected']) assert.equal(beltStatus(st).tone, 'problem', st);
	// noch nichts gemeldet: verbindet gerade; Unbekanntes: nicht verbunden (mit „Erneut suchen“)
	assert.equal(beltStatus('').text, beltStatus('connecting').text);
	assert.equal(beltStatus(undefined).action, null);
	assert.equal(beltStatus('toString').action, 'retry');
	assert.equal(beltStatus('etwasNeues').text, beltStatus('disconnected').text);
});

test('Gurt-Status: jeder Zustand, den das Swift-Modul meldet, ist in der Oberfläche bekannt', () => {
	const swift = readFileSync(new URL('../../ios/App/App/HeartRateRecorder.swift', import.meta.url), 'utf8');
	const states = new Set([...swift.matchAll(/setState\("(\w+)"\)/g), ...swift.matchAll(/return \("(\w+)", "/g), ...swift.matchAll(/state = (?:[^"\n]*\? )?"(\w+)"/g)].map((m) => m[1]));
	for (const m of swift.matchAll(/"(\w+)" : "(\w+)"/g)) { states.add(m[1]); states.add(m[2]); }
	assert.ok(states.size >= 8, [...states].join());
	for (const st of states) assert.ok(BELT_STATES.includes(st), `Swift meldet „${st}“, hr.js kennt ihn nicht`);
});

test('connect wartet auf das native Modul und gibt dessen Fehler weiter', async () => {
	assert.equal(await connect('X'), undefined); // ohne Modul (Browser): nichts zu tun
	let done = false;
	globalThis.__tlHeartRate = { connect: async ({ id }) => { await new Promise((r) => setTimeout(r, 10)); done = id === 'ABC'; } };
	await connect('ABC');
	assert.equal(done, true);
	globalThis.__tlHeartRate = { connect: async () => { throw Object.assign(new Error('Geräte-ID fehlt'), { code: 'badId' }); } };
	await assert.rejects(connect('kaputt'), { message: 'Geräte-ID fehlt', code: 'badId' });
});

test('startRecording meldet Fehler des Moduls (Einheit zeigt sie im Puls-Sheet)', async () => {
	saveDevice({ id: 'ABC', name: 'Polar H10 1234' });
	globalThis.__tlHeartRate = { startRecording: async () => { throw new Error('Speicher voll'); }, connect: async () => {} };
	await assert.rejects(startRecording(), /Speicher voll/);
	globalThis.__tlHeartRate = { startRecording: async () => ({ count: 0 }), connect: async () => { throw new Error('Bluetooth-Zugriff nicht erlaubt'); } };
	await assert.rejects(startRecording(true), /nicht erlaubt/);
});

test('iOS-Einstellungen öffnen: über das Modul „System“, im Browser nichts', async () => {
	assert.equal(await openSettings(), undefined);
	let opened = 0;
	globalThis.__tlSystem = { openSettings: async () => { opened++; } };
	await openSettings();
	assert.equal(opened, 1);
});

test('Startfehler: deutsche Texte, bei ungültiger Geräte-ID und nach dem zweiten Fehlschlag neu koppeln', () => {
	assert.deepEqual(startErrorOf(Object.assign(new Error('Geräte-ID fehlt'), { code: 'badId' })), { text: 'Die gespeicherte Kennung des Gurts ist ungültig.', relink: true });
	const mod = startErrorOf(Object.assign(new Error('"HeartRate" plugin is not implemented on ios'), { code: 'UNIMPLEMENTED' }));
	assert.match(mod.text, /App aktualisieren/);
	assert.doesNotMatch(mod.text, /plugin/);
	assert.equal(mod.relink, false);
	assert.deepEqual(startErrorOf(new Error('Speicher voll')), { text: 'Aufzeichnung startet nicht: Speicher voll', relink: false });
	assert.deepEqual(startErrorOf(new Error('Speicher voll'), 2), { text: 'Aufzeichnung startet nicht: Speicher voll', relink: true });
	assert.deepEqual(startErrorOf(null), { text: 'Aufzeichnung startet nicht. Gurt anfeuchten, anlegen und noch einmal versuchen.', relink: false });
});

test('knownState: Stand für eine frisch geöffnete Anzeige, „disconnected“ und Fehler zählen als nichts Neues', async () => {
	globalThis.__tlHeartRate = { status: async () => ({ state: 'off', recording: false, count: 0 }) };
	assert.equal(await knownState(), 'off');
	globalThis.__tlHeartRate = { status: async () => ({ state: 'noData', recording: true, count: 3 }) };
	assert.equal(await knownState(), 'noData');
	globalThis.__tlHeartRate = { status: async () => ({ state: 'disconnected', recording: false, count: 0 }) };
	assert.equal(await knownState(), '');
	globalThis.__tlHeartRate = { status: async () => { throw new Error('weg'); } };
	assert.equal(await knownState(), '');
	delete globalThis.__tlHeartRate;
});

test('profileLine: Kurzfassung des Körperprofils für den Teaser, ungültige Werte fehlen', () => {
	assert.equal(profileLine({ weight_kg: '78.4', height_cm: 180, birth_year: 1990, sex: 'm' }), '78,4\u00a0kg · 180\u00a0cm · Jahrgang 1990');
	assert.equal(profileLine({ weight_kg: 78, height_cm: '' }), '78\u00a0kg');
	assert.equal(profileLine({ weight_kg: 900, birth_year: 1990 }, { weight_kg: 'zu hoch' }), 'Jahrgang 1990');
	assert.equal(profileLine({}), '');
});

test('LOG1-08/09: unplausibler Höchstpuls wird nicht gemerkt; Ruhepuls wertet kein Fenster mit einem Einzelwert nach einer Lücke', () => {
	rememberSeenMax(185);
	rememberSeenMax(250);
	assert.equal(seenMax(), 185);
	localStorage.setItem('tl-hr-seen', '250');
	assert.equal(seenMax(), 0, 'ein früher gemerkter Messfehler gilt nicht mehr');
	assert.equal(restingFrom([{ t: 0, bpm: 70 }, { t: 1000, bpm: 70 }, { t: 100000, bpm: 40 }]), null);
	const steady = Array.from({ length: 60 }, (_, i) => ({ t: i * 1000, bpm: 60 }));
	assert.equal(restingFrom(steady), 60);
});

test('Verwaiste Aufzeichnung: ohne laufende Einheit mit Puls beenden, sonst nicht (SW-20)', async () => {
	let stops = 0;
	const fake = (recording) => { globalThis.__tlHeartRate = { status: async () => ({ state: 'connected', recording }), stopRecording: async () => { stops++; return { t: [], bpm: [] }; }, disconnect: async () => {} }; };
	fake(true);
	assert.equal(await stopOrphanRecording(() => false), false, 'ohne gemerkten Gurt wird das Modul nicht gefragt');
	assert.equal(stops, 0);
	saveDevice({ id: 'AA', name: 'Gurt' });
	assert.equal(await stopOrphanRecording(() => true), false, 'Einheit mit Puls läuft');
	assert.equal(stops, 0);
	assert.equal(await stopOrphanRecording(() => false), true);
	assert.equal(stops, 1);
	fake(false);
	assert.equal(await stopOrphanRecording(() => false), false, 'nichts zu beenden');
	// Einheit beginnt, während der Status gefragt wird: nicht beenden
	let asked = false;
	globalThis.__tlHeartRate = { status: async () => { asked = true; return { recording: true }; }, stopRecording: async () => { stops++; return {}; }, disconnect: async () => {} };
	assert.equal(await stopOrphanRecording(() => asked), false);
	assert.equal(stops, 1);
	delete globalThis.__tlHeartRate;
	assert.equal(await stopOrphanRecording(() => false), false, 'im Browser ohne Modul');
});
