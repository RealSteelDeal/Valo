import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pb } from '../../src/lib/pb.js';
import {
	progress, validProgress, mergeProgress, pausedWeek, pausedOf, pausedDays, pauseSpans, pauseNow, pauseDaysOf, pauseRun, pauseTitle, addBreak, changeBreakEnd, endBreak, dropBreak,
	breakGoal, breakBounds, offOf, changePauses, BREAKS_MAX,
	streakWeeks, shortDay, weekdayDay, PAUSES_MAX, CELEBRATED_MAX, undoPauses, revertPauses
} from '../../src/lib/progressField.js';
import { weekStreak } from '../../src/lib/records.js';
import { CSV_HEADER } from '../../src/lib/stats.js';
import { DEVICE_KEYS, clearAccountData } from '../../src/lib/account.js';

// Erfolge EF-1 (= Paket 3 P3-4): Kontofeld users.progress mit den Pausen der Wochenserie, Regeln auswertung-p3.md 3.5.
// Kalender: Mo 7. 12. 2026 bis So 13. 12. 2026; „jetzt“ ist Mittwoch, 9. 12. (Wien).

const src = (p) => readFile(new URL(`../../src/${p}`, import.meta.url), 'utf8');
const WED = new Date(2026, 11, 9, 10, 0);
const AT = '2026-12-01T08:00:00.000Z';
const P = (from, to, at = AT) => ({ from, to, at });

test('validProgress: nur Montag bis Sonntag, 1–4 volle Wochen, je Montag die zuletzt geänderte, unbekannte Schlüssel bleiben', () => {
	assert.deepEqual(validProgress(null), { v: 1, pauses: [], breaks: [] });
	assert.deepEqual(validProgress([]), { v: 1, pauses: [], breaks: [] });
	const v = validProgress({
		v: 1,
		celebrated: { 'serie-4': '2026-11-01' },
		pauses: [
			P('2026-12-07', '2026-12-13'),
			P('2026-12-08', '2026-12-13'), // Dienstag
			P('2026-12-07', '2026-12-12'), // Samstag
			P('2026-11-02', '2026-12-06'), // 5 Wochen
			P('2026-12-07', '2026-12-09'), // keine volle Woche
			P('2026-02-30', '2026-03-08'), // kein Datum
			P('2026-11-16', '2026-11-22', 'gestern'),
			P('2026-11-16', '2026-11-29', '2026-11-20T00:00:00.000Z'),
			P('2026-11-16', '2026-11-22', '2026-11-18T00:00:00.000Z'), // gleicher Montag, früher geändert
			{ from: '2026-11-02', to: '2026-11-08', at: AT, grund: 'Urlaub' }
		]
	});
	assert.deepEqual(v.celebrated, { 'serie-4': '2026-11-01' }, 'unbekannte Schlüssel späterer Schnitte bleiben');
	assert.deepEqual(v.pauses, [P('2026-11-02', '2026-11-08'), P('2026-11-16', '2026-11-29', '2026-11-20T00:00:00.000Z'), P('2026-12-07', '2026-12-13')]);
	assert.equal('grund' in v.pauses[0], false, 'kein Grund am Konto');
});

test('validProgress: höchstens 80 Pausen (die jüngsten), auch mit langem `at` in maxSize 40 000; die weggefallene liegt ≥ 159 Wochen zurück', () => {
	assert.equal(PAUSES_MAX, 80);
	const many = [];
	const d = new Date(2020, 0, 6); // Montag
	for (let i = 0; i < PAUSES_MAX + 5; i++) {
		const from = new Date(d);
		from.setDate(d.getDate() + i * 14);
		const to = new Date(from);
		to.setDate(from.getDate() + 6);
		const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
		// längstes erlaubtes `at` (40 Zeichen), damit die Größenprüfung den ungünstigsten Fall rechnet
		many.push({ from: key(from), to: key(to), at: 'Wed Dec 09 2026 09:00:00 GMT+0100 (MEZX)' });
	}
	const v = validProgress({ pauses: many });
	assert.equal(v.pauses.length, PAUSES_MAX);
	assert.equal(v.pauses[0].from, many[5].from);
	// kürzeste Abfolge (1 Woche Pause, 1 Woche Wartezeit): die älteste behaltene beginnt 158 Wochen vor der jüngsten
	const weeksBack = (Date.parse(v.pauses.at(-1).from) - Date.parse(v.pauses[0].from)) / (7 * 86400000);
	assert.ok(weeksBack >= 158 && weeksBack > 52 * 3, 'weit hinter dem höchsten Meilenstein (52 Wochen)');
	// Reserve für die Meilensteine (EF-2: höchstens 40 Kennungen mit Datum, die längste erlaubte) und unbekannte Schlüssel
	const celebrated = Object.fromEntries(Array.from({ length: CELEBRATED_MAX }, (_, i) => [`${String(i).padStart(2, '0')}-${'x'.repeat(37)}`, '2026-12-09']));
	// dazu Schalter (EF-3) und Tag des letzten „Dein Jahr“ (EF-4)
	const full = validProgress({ ...v, celebrated, show: false, year: '2026-12-16' });
	assert.equal(full.year, '2026-12-16');
	assert.equal(Object.keys(full.celebrated).length, CELEBRATED_MAX);
	assert.ok(JSON.stringify(full).length < 10000, `${JSON.stringify(full).length}`);
	// dazu 40 Pausen auf den Tag genau mit je 9 Wochen Abzügen (ungünstigster Fall) in maxSize 40 000 (Migration week_plan)
	const breaks = Array.from({ length: BREAKS_MAX }, (_, i) => {
		const from = new Date(2024, 0, 1 + i * 63);
		const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
		const off = Object.fromEntries(Array.from({ length: 9 }, (_, w) => [key(new Date(from.getFullYear(), from.getMonth(), from.getDate() - ((from.getDay() + 6) % 7) + w * 7)), { kraft: 14, zone2: 3000 }]));
		return { from: key(from), to: key(new Date(from.getFullYear(), from.getMonth(), from.getDate() + 55)), at: 'Wed Dec 09 2026 09:00:00 GMT+0100 (MEZX)', off };
	});
	const big = validProgress({ ...full, breaks });
	assert.equal(big.breaks.length, BREAKS_MAX);
	assert.ok(Object.keys(big.breaks[0].off).length >= 8);
	assert.ok(JSON.stringify(big).length < 40000, `${JSON.stringify(big).length}`);
});

test('validProgress: celebrated (EF-2) nur gültige Kennungen und Tage, höchstens 40 (die frühesten); fehlt es, bleibt es weg', () => {
	assert.equal(CELEBRATED_MAX, 40);
	assert.equal('celebrated' in validProgress({}), false, 'fehlt = erster Start');
	assert.deepEqual(validProgress({ celebrated: null }).celebrated, {});
	assert.deepEqual(validProgress({ celebrated: ['serie-4'] }).celebrated, {});
	const v = validProgress({ celebrated: { 'serie-4': '2026-11-01', 'Serie-8': '2026-11-01', 'einheiten-10': '2026-02-30', 'zone2-500': 5, 'soll-10': '2026-12-01' } });
	assert.deepEqual(v.celebrated, { 'serie-4': '2026-11-01', 'soll-10': '2026-12-01' });
	const many = Object.fromEntries(Array.from({ length: 45 }, (_, i) => [`m-${i}`, `2026-01-${String(i % 28 + 1).padStart(2, '0')}`]));
	const c = validProgress({ celebrated: many }).celebrated;
	assert.equal(Object.keys(c).length, 40);
	assert.ok(!Object.values(c).includes('2026-01-28'), 'die spätesten fallen weg');
});

test('mergeProgress: celebrated als Vereinigung, je Meilenstein das frühere Datum; keine Feier geht verloren', () => {
	const base = { celebrated: { 'serie-4': '2026-11-01' } };
	const local = { celebrated: { 'serie-4': '2026-11-01', 'einheiten-10': '2026-12-09' } };
	const server = { celebrated: { 'serie-4': '2026-11-01', 'einheiten-10': '2026-12-08', 'soll-10': '2026-12-08' } };
	assert.deepEqual(mergeProgress(base, local, server).celebrated, { 'serie-4': '2026-11-01', 'einheiten-10': '2026-12-08', 'soll-10': '2026-12-08' });
	assert.deepEqual(mergeProgress({}, { celebrated: { 'zone2-500': '2026-12-09' } }, {}).celebrated, { 'zone2-500': '2026-12-09' });
	assert.deepEqual(mergeProgress({}, {}, { celebrated: { 'zone2-500': '2026-12-09' } }).celebrated, { 'zone2-500': '2026-12-09' });
	assert.equal('celebrated' in mergeProgress({}, {}, {}), false);
	// ein älterer Stand auf einem Gerät ohne den Schlüssel löscht nichts
	assert.deepEqual(mergeProgress(server, {}, server).celebrated, server.celebrated);
});

test('Pause auf den Tag genau (20. 12. 2026): bis 14 Tage zurück, bis 8 Wochen voraus, höchstens 56 Tage, keine Wartezeit, keine Überschneidung', () => {
	assert.deepEqual(breakBounds(WED), { min: '2026-11-25', max: '2027-02-03', today: '2026-12-09' });
	const p = addBreak({}, { from: '2026-12-10', to: '2026-12-12', off: { '2026-12-07': { kraft: 1, zone2: 0 } } }, WED);
	assert.deepEqual(p.breaks.map((b) => [b.from, b.to]), [['2026-12-10', '2026-12-12']]);
	assert.deepEqual(p.pauses, [], 'keine volle Woche: kein Spiegel');
	assert.equal(pausedDays(p)('2026-12-10'), true);
	assert.equal(pausedDays(p)('2026-12-09'), false);
	assert.equal(pausedWeek(p, '2026-12-07'), false);
	assert.equal(addBreak({}, { from: '2026-11-24', to: '2026-11-30' }, WED), null, 'mehr als 14 Tage zurück');
	assert.equal(addBreak({}, { from: '2027-02-04', to: '2027-02-05' }, WED), null, 'mehr als 8 Wochen voraus');
	assert.equal(addBreak({}, { from: '2026-12-10', to: '2027-02-04' }, WED), null, '57 Tage');
	assert.ok(addBreak({}, { from: '2026-12-10', to: '2027-02-03' }, WED), '56 Tage');
	assert.equal(addBreak(p, { from: '2026-12-12', to: '2026-12-20' }, WED), null, 'überschneidet sich');
	assert.ok(addBreak(p, { from: '2026-12-13', to: '2026-12-20' }, WED), 'direkt danach, ohne Wartezeit');
});

test('Spiegel: volle Wochen Mo–So stehen für ältere Clients in `pauses` (je höchstens 4 Wochen, gleiches `at`)', () => {
	const p = addBreak({}, { from: '2026-12-09', to: '2027-01-31' }, WED);
	assert.equal(p.breaks.length, 1);
	assert.deepEqual(p.pauses.map((x) => [x.from, x.to]), [['2026-12-14', '2027-01-10'], ['2027-01-11', '2027-01-31']]);
	assert.ok(p.pauses.every((x) => x.at === p.breaks[0].at));
	assert.deepEqual(pauseSpans(p).length, 1, 'Spiegel zählt nicht doppelt');
	assert.equal(pausedWeek(p, '2026-12-14'), true);
	assert.equal(pausedWeek(p, '2026-12-07'), false);
	// ältere Wochen-Pause ohne Partner gilt weiter
	const legacy = { pauses: [P('2026-11-30', '2026-12-06')] };
	assert.equal(pauseSpans(legacy)[0].legacy, true);
	assert.equal(pausedDays(legacy)('2026-12-02'), true);
	assert.equal(addBreak(legacy, { from: '2026-12-06', to: '2026-12-08' }, WED), null, 'auch gegen ältere Pausen keine Überschneidung');
});

test('Soll mit Pause: ganz pausierte Woche 0, teilweise ohne die eingefrorenen Termine, nie unter 0', () => {
	const p = addBreak({}, { from: '2026-12-10', to: '2026-12-20', off: { '2026-12-07': { kraft: 1, zone2: 30 }, '2026-12-14': { kraft: 2, zone2: 150 } } }, WED);
	const goal = breakGoal({ kraft: 2, zone2: 150 }, p);
	assert.deepEqual(goal(new Date(2026, 11, 7)), { kraft: 1, zone2: 120 });
	assert.deepEqual(goal(new Date(2026, 11, 14)), { kraft: 0, zone2: 0 });
	assert.deepEqual(goal(new Date(2026, 11, 21)), { kraft: 2, zone2: 150 });
	assert.deepEqual(breakGoal((s) => ({ kraft: 1, zone2: 10, s }), p)(new Date(2026, 11, 7)).kraft, 0, 'nie unter 0');
	assert.deepEqual(offOf(p, '2026-12-07'), { kraft: 1, zone2: 30 });
	assert.equal(validProgress({ breaks: [{ from: '2026-12-10', to: '2026-12-11', at: AT, off: { '2026-12-08': { kraft: 1 } } }] }).breaks[0].off['2026-12-08'], undefined, 'Abzug nur je Montag');
});

test('pauseNow, Ende ändern, heute beenden, geplante löschen', () => {
	const p = addBreak({}, { from: '2026-12-08', to: '2026-12-13' }, WED);
	const { current, next } = pauseNow(p, WED);
	assert.equal(current.from, '2026-12-08');
	assert.equal(next, null);
	const longer = changeBreakEnd(p, current, '2026-12-20', {}, WED);
	assert.deepEqual(longer.breaks.map((b) => [b.from, b.to]), [['2026-12-08', '2026-12-20']]);
	assert.deepEqual(longer.pauses.map((x) => x.from), ['2026-12-14']);
	const ended = endBreak(longer, pauseNow(longer, WED).current, WED, () => ({ '2026-12-07': { kraft: 1, zone2: 0 } }));
	assert.deepEqual(ended.breaks.map((b) => [b.from, b.to]), [['2026-12-08', '2026-12-08']]);
	assert.deepEqual(ended.pauses, [], 'Spiegel der weggefallenen Woche geht mit');
	assert.deepEqual(ended.breaks[0].off, { '2026-12-07': { kraft: 1, zone2: 0 } });
	const planned = addBreak({}, { from: '2026-12-21', to: '2026-12-27' }, WED);
	assert.equal(pauseNow(planned, WED).next.from, '2026-12-21');
	assert.deepEqual(endBreak(planned, pauseNow(planned, WED).next, WED).breaks, [], 'beginnt später: fällt weg');
	assert.deepEqual(dropBreak(planned, pauseNow(planned, WED).next).pauses, []);
	// ältere Wochen-Pause verlängern: wird zur Pause auf den Tag genau, alter Eintrag weg
	const legacy = { pauses: [P('2026-12-07', '2026-12-13')] };
	const ext = changeBreakEnd(legacy, pauseSpans(legacy)[0], '2026-12-16', {}, WED);
	assert.deepEqual(ext.breaks.map((b) => [b.from, b.to]), [['2026-12-07', '2026-12-16']]);
	assert.deepEqual(ext.pauses.map((x) => [x.from, x.at === ext.breaks[0].at]), [['2026-12-07', true]]);
});

test('Datumsschreibweise kurz und mit Wochentag', () => {
	// Schreibweise wie die übrigen Datumsangaben der App (de-AT, Wochentag kurz, Tag und Monat ohne führende Null)
	assert.equal(shortDay('2026-12-13'), '13.12.');
	assert.equal(shortDay('2026-02-03'), '3.2.');
	assert.equal(weekdayDay('2026-12-14'), 'Mo.,\u00a014.12.');
	assert.equal(weekdayDay('2026-12-13'), 'So.,\u00a013.12.');
	assert.equal(weekdayDay('2026-12-13'), new Date(2026, 11, 13).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' }).replace(' ', '\u00a0'));
});

test('mergeProgress: zwei Geräte vereinen ihre Pausen; Rückgängig über base bleibt gelöscht; später geändert gewinnt', () => {
	const a = P('2026-11-02', '2026-11-08');
	const b = P('2026-12-07', '2026-12-13', '2026-12-09T09:00:00.000Z');
	const base = validProgress({ pauses: [a] });
	// Gerät A legt b an, Server (Gerät B) unverändert: b kommt dazu
	assert.deepEqual(mergeProgress(base, validProgress({ pauses: [a, b] }), base).pauses, [a, b]);
	// Gerät B hat inzwischen eine andere Pause angelegt: beide bleiben
	const c = P('2026-11-16', '2026-11-22');
	assert.deepEqual(mergeProgress(base, validProgress({ pauses: [a, b] }), validProgress({ pauses: [a, c] })).pauses, [a, c, b]);
	// Rückgängig: hier gelöscht, Server noch auf base → bleibt gelöscht
	assert.deepEqual(mergeProgress(base, validProgress({}), base).pauses, []);
	// Rückgängig, aber der Server hat dieselbe Pause inzwischen geändert (verlängert): seine Fassung bleibt
	const aLong = P('2026-11-02', '2026-11-15', '2026-12-02T08:00:00.000Z');
	assert.deepEqual(mergeProgress(base, validProgress({}), validProgress({ pauses: [aLong] })).pauses, [aLong]);
	// beide haben b geändert: später geändert gewinnt, in beide Richtungen
	const bLocal = { ...b, to: '2026-12-20', at: '2026-12-09T10:00:00.000Z' };
	const bServer = { ...b, to: '2026-12-27', at: '2026-12-09T11:00:00.000Z' };
	const base2 = validProgress({ pauses: [b] });
	assert.deepEqual(mergeProgress(base2, validProgress({ pauses: [bLocal] }), validProgress({ pauses: [bServer] })).pauses, [bServer]);
	assert.deepEqual(mergeProgress(base2, validProgress({ pauses: [bServer] }), validProgress({ pauses: [bLocal] })).pauses, [bServer]);
	// hier unverändert: Serverstand
	assert.deepEqual(mergeProgress(base2, base2, validProgress({ pauses: [bServer] })).pauses, [bServer]);
	// unbekannte Schlüssel: hier geändert gewinnt, sonst Server
	const k = mergeProgress({ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 3, z: 4 });
	assert.deepEqual([k.x, k.y, k.z], [2, 3, 4]);
});

test('undoPauses: Rückgängig nimmt nur die eigene Änderung zurück, nicht die eines anderen Geräts dazwischen', () => {
	const other = P('2026-11-02', '2026-11-08');
	const prev = validProgress({ pauses: [other], celebrated: { x: '2026-11-01' } });
	const next = addBreak(prev, { from: '2026-12-07', to: '2026-12-20' }, WED);
	const mine = next.pauses.find((p) => p.from === '2026-12-07');
	// unverändert seit der eigenen Änderung: Pause fällt weg, alles andere bleibt
	assert.deepEqual(undoPauses(next, prev, next).pauses, [other]);
	assert.deepEqual(undoPauses(next, prev, next).breaks, []);
	// ein anderes Gerät hat sie in den 5 s verlängert (Abgleich hat dessen Fassung übernommen): bleibt stehen
	const longer = { ...mine, to: '2026-12-27', at: '2026-12-09T13:00:00.000Z' };
	const longerBreak = { ...next.breaks[0], to: '2026-12-27', at: longer.at };
	assert.equal(undoPauses(validProgress({ ...next, pauses: [other, longer], breaks: [longerBreak] }), prev, next), null);
	// dazwischen neue Schlüssel bzw. Pausen anderer Geräte bleiben unberührt (kein Zurücksetzen auf `prev`)
	const extra = P('2026-11-16', '2026-11-22');
	const cur = validProgress({ ...next, pauses: [other, extra, mine], celebrated: { x: '2026-11-01', 'serie-4': '2026-12-09' } });
	const u = undoPauses(cur, prev, next);
	assert.deepEqual(u.pauses, [other, extra]);
	assert.deepEqual(u.celebrated, { x: '2026-11-01', 'serie-4': '2026-12-09' });
	// Verlängern zurücknehmen: alte Fassung kommt zurück
	const ext = changeBreakEnd(next, pauseSpans(next)[1], '2027-01-03', {}, new Date(2026, 11, 9, 11));
	assert.deepEqual(undoPauses(ext, next, ext).pauses.find((p) => p.from === '2026-12-07'), mine);
	assert.deepEqual(undoPauses(ext, next, ext).breaks, next.breaks);
	// Beenden zurücknehmen: entfernte Pause und Spiegel kommen zurück
	const gone = dropBreak(next, pauseSpans(next)[1]);
	assert.deepEqual(undoPauses(gone, next, gone).breaks, next.breaks);
	// über mergeProgress: die Verlängerung des anderen Geräts übersteht ein Rückgängig
	const base = validProgress({ ...next, pauses: [other, longer], breaks: [longerBreak] });
	const local = undoPauses(base, prev, next) || base;
	assert.deepEqual(mergeProgress(base, local, base).pauses, [other, longer]);
	assert.deepEqual(mergeProgress(base, local, base).breaks, [longerBreak]);
});

test('Serie: pausierte Wochen aus dem Feld, Band im Sheet ohne Verlust-Zustand', () => {
	const prog = { pauses: [P('2026-11-23', '2026-11-29')] };
	const wk = (start, kraft, kraftSoll = 2) => ({ key: start, week: 0, start: new Date(`${start}T00:00`), kraft, kraftSoll });
	const weeks = [wk('2026-11-16', 2), wk('2026-11-23', 0), wk('2026-11-30', 2), wk('2026-12-07', 1)];
	const paused = pausedOf(prog);
	assert.equal(paused(weeks[1]), true);
	assert.equal(paused(weeks[0]), false);
	assert.equal(weekStreak(weeks), 1);
	assert.equal(weekStreak(weeks, { paused }), 2);
	assert.deepEqual(streakWeeks(weeks, paused).map((w) => w.state), ['met', 'paused', 'met', 'open']);
	assert.deepEqual(streakWeeks([wk('2026-11-30', 0, 0), wk('2026-12-07', 0)], paused).map((w) => w.state), ['rest', 'open']);
	assert.equal(streakWeeks(Array.from({ length: 12 }, (_, i) => wk(`2026-0${(i % 9) + 1}-01`, 2)), paused).length, 8);
});

test('Abgleich: offline gesetzte Pause wird nachgereicht, Rückgängig nach dem Abgleich löscht sie auch am Server', async () => {
	localStorage.clear();
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	let online = false;
	const server = { progress: { v: 1, pauses: [P('2026-11-02', '2026-11-08')], celebrated: { x: '2026-11-01' } } };
	const sent = [];
	pb.collection = () => ({
		getOne: async () => { if (!online) throw new Error('offline'); return structuredClone(server); },
		update: async (_id, d) => { if (!online) throw new Error('offline'); sent.push(structuredClone(d)); Object.assign(server, d); return structuredClone(server); }
	});
	const change = changePauses((p) => addBreak(p, { from: '2026-12-07', to: '2026-12-13' }, WED));
	assert.ok(change?.prev && change?.next, 'gibt den Stand davor und danach zurück');
	await progress.sync();
	assert.equal(progress.pending(), true, 'offline: wartet');
	online = true;
	await progress.sync();
	assert.equal(progress.pending(), false);
	assert.deepEqual(server.progress.pauses.map((p) => p.from), ['2026-11-02', '2026-12-07'], 'Pause des anderen Geräts bleibt');
	assert.deepEqual(server.progress.celebrated, { x: '2026-11-01' }, 'unbekannte Schlüssel bleiben');
	// Rückgängig (nach dem Abgleich): die neue Pause verschwindet auch am Server, die des anderen Geräts bleibt
	revertPauses(change);
	await progress.sync();
	assert.deepEqual(server.progress.pauses.map((p) => p.from), ['2026-11-02']);
	assert.equal(changePauses((p) => addBreak(p, { from: '2026-12-07', to: '2027-03-01' }, WED)), null, 'nicht erlaubt: nichts gespeichert');
	delete pb.authStore.isValid;
	pb.authStore.clear();
	localStorage.clear();
});

test('Datenschutz: Kontodatum, Seiteneffekt-Import im Layout, nie in Mitteilungen, CSV, Health oder Push', async () => {
	assert.equal(DEVICE_KEYS.has('tl-progress'), false);
	localStorage.setItem('tl-progress', JSON.stringify({ value: { v: 1, pauses: [] }, dirty: true }));
	clearAccountData();
	assert.equal(localStorage.getItem('tl-progress'), null);
	assert.match(await src('routes/+layout.svelte'), /import '\$lib\/progressField';/);
	// Erinnerungen fallen an pausierten Tagen weg (L-S07): localNotify liest nur `pausedDays` als Filter und `breakGoal`
	// für das Soll des Rückblicks, nie Zeiträume in einen Text
	const ln = await src('lib/localNotify.js');
	assert.equal([...ln.matchAll(/pausedDays\(/g)].length, 1, 'nur als Filter beim Planen');
	for (const word of ['pausedOf', 'pauseNow', 'pauseSpans', '.breaks', '.pauses']) assert.equal(ln.includes(word), false, `localNotify.js enthält ${word}`);
	for (const f of ['lib/push.js', 'lib/health.js', 'lib/stats.js', 'lib/csv.js', 'lib/body.js', 'service-worker.js']) {
		const s = await src(f);
		for (const word of ['progressField', 'progress', 'pausedOf', 'pausedWeek', 'pauseNow', 'breaks']) assert.equal(s.includes(word), false, `${f} enthält ${word}`);
	}
	assert.equal(CSV_HEADER.some((h) => /paus|serie/i.test(h)), false, 'CSV unverändert');
	// kein Grund-Feld in Modul und Sheet (ein Grund wie „Krank“ wäre ein Gesundheitsdatum)
	for (const f of ['lib/progressField.js', 'lib/StreakSheet.svelte']) assert.equal(/grund|reason|krank|urlaub/i.test((await src(f)).replace(/\/\/.*|<!--[\s\S]*?-->/g, '')), false, f);
	// Seit 22. 12. 2026 (Revision, Konzept 3.5) wählt das Pausen-Sheet einen freiwilligen Grund, gespeichert nur im
	// verschlüsselten Kontofeld `break_notes` (breakNotes.js), nie in progress und nie in pause.js
	assert.equal(/grund|reason/i.test((await src('lib/pause.js')).replace(/\/\/.*|<!--[\s\S]*?-->/g, '')), false, 'lib/pause.js');
	const sheet = await src('lib/PauseSheet.svelte');
	assert.match(sheet, /from '\.\/breakNotes\.js'/);
	assert.equal(/addBreak\([^)]*reason/.test(sheet), false, 'kein Grund im Pausen-Eintrag');
});

test('pauseDaysOf: vergangene Tage und „noch n“ mit heute gezählt (Pausen-Karte, 30. 12. 2026)', () => {
	const span = { from: '2026-12-28', to: '2027-01-08' };
	assert.deepEqual(pauseDaysOf(span, new Date(2026, 11, 28, 0, 5)), { total: 12, done: 0, left: 12 });
	assert.deepEqual(pauseDaysOf(span, new Date(2026, 11, 30, 23, 59)), { total: 12, done: 2, left: 10 });
	assert.deepEqual(pauseDaysOf(span, new Date(2027, 0, 8, 9)), { total: 12, done: 11, left: 1 });
	// über die Zeitumstellung
	assert.deepEqual(pauseDaysOf({ from: '2026-03-28', to: '2026-03-30' }, new Date(2026, 2, 30, 9)), { total: 3, done: 2, left: 1 });
});

test('pauseTitle: gleicher Titel auf Start und im Verlauf', () => {
	assert.equal(pauseTitle({ left: 10 }), 'Noch 10\u00a0Tage Pause');
	assert.equal(pauseTitle({ left: 1 }), 'Letzter Pausentag');
});

test('pauseRun: lückenlos anschließende und überlappende Pausen zählen als eine, mit Lücke nicht', () => {
	const run = (list, day) => pauseRun({ v: 1, pauses: [], breaks: list.map(([from, to], i) => ({ from, to, at: `2026-12-0${i + 1}T08:00:00.000Z`, off: {} })) }, new Date(2026, 11, day, 9));
	assert.equal(run([['2026-12-07', '2026-12-13']], 14), null);
	assert.deepEqual(run([['2026-12-07', '2026-12-13'], ['2026-12-14', '2026-12-20']], 13), { from: '2026-12-07', to: '2026-12-20' });
	assert.deepEqual(run([['2026-12-07', '2026-12-13'], ['2026-12-14', '2026-12-20']], 14), { from: '2026-12-07', to: '2026-12-20' });
	assert.deepEqual(run([['2026-12-07', '2026-12-13'], ['2026-12-15', '2026-12-20']], 13), { from: '2026-12-07', to: '2026-12-13' });
});

test('mergeProgress: überlappende Pausen von zwei Geräten werden eine, der Abzug zählt nicht doppelt', () => {
	const a = { from: '2026-12-09', to: '2026-12-22', at: '2026-12-08T08:00:00.000Z', off: { '2026-12-07': { kraft: 1, zone2: 30 }, '2026-12-14': { kraft: 2, zone2: 60 }, '2026-12-21': { kraft: 1, zone2: 0 } } };
	const b = { from: '2026-12-16', to: '2026-12-27', at: '2026-12-08T09:00:00.000Z', off: { '2026-12-14': { kraft: 1, zone2: 30 }, '2026-12-21': { kraft: 2, zone2: 60 } } };
	const on = (br) => validProgress({ breaks: [br], pauses: [] });
	const m = mergeProgress({}, on(a), on(b));
	assert.deepEqual(m.breaks, [{ from: '2026-12-09', to: '2026-12-27', at: b.at, off: { '2026-12-07': { kraft: 1, zone2: 30 }, '2026-12-14': { kraft: 2, zone2: 60 }, '2026-12-21': { kraft: 2, zone2: 60 } } }]);
	assert.deepEqual(mergeProgress({}, on(b), on(a)).breaks, m.breaks, 'auf beiden Geräten dasselbe');
	// Spiegel für ältere Stände: die ganz pausierten Wochen, ohne Rest der alten zwei
	assert.deepEqual(m.pauses, [{ from: '2026-12-14', to: '2026-12-27', at: b.at }]);
	assert.deepEqual(pauseSpans(m).length, 1);
	// getrennt angelegte Pausen ohne gemeinsamen Tag bleiben zwei; über 8 Wochen ebenso
	assert.equal(mergeProgress({}, on({ ...a, to: '2026-12-12' }), on(b)).breaks.length, 2);
	assert.equal(mergeProgress({}, on({ ...a, to: '2027-01-20' }), on({ ...b, to: '2027-02-08' })).breaks.length, 2);
	// das andere Gerät kennt nur seine eigene Pause: nach dem Abgleich gilt auch dort die vereinte
	assert.deepEqual(mergeProgress(on(b), on(b), m).breaks, m.breaks);
});
