import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pb } from '../../src/lib/pb.js';
import {
	progress, validProgress, mergeProgress, pausedWeek, pausedOf, pauseState, startPause, extendPause, endPause, changePauses,
	streakWeeks, shortDay, weekdayDay, PAUSE_MAX_WEEKS, PAUSES_MAX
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
	assert.deepEqual(validProgress(null), { v: 1, pauses: [] });
	assert.deepEqual(validProgress([]), { v: 1, pauses: [] });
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

test('validProgress: höchstens 30 Pausen (die jüngsten), 30 Pausen passen in maxSize 10 000', () => {
	const many = [];
	const d = new Date(2024, 0, 1); // Montag
	for (let i = 0; i < 35; i++) {
		const from = new Date(d);
		from.setDate(d.getDate() + i * 14);
		const to = new Date(from);
		to.setDate(from.getDate() + 6);
		const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
		many.push({ from: key(from), to: key(to), at: '2026-12-09T09:00:00.000Z' });
	}
	const v = validProgress({ pauses: many });
	assert.equal(v.pauses.length, PAUSES_MAX);
	assert.equal(v.pauses[0].from, many[5].from);
	// Reserve für die Meilensteine (EF-2: 25 Kennungen mit Datum) und unbekannte Schlüssel
	const celebrated = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`reihe-${i}-schwelle-1000`, '2026-12-09']));
	assert.ok(JSON.stringify({ ...v, celebrated }).length < 10000);
});

test('pauseState frei: Beginn Montag dieser Woche, 1–4 Wochen bis Sonntag; auch am Sonntag noch die laufende Woche', () => {
	const st = pauseState({}, WED);
	assert.equal(st.mode, 'free');
	assert.equal(st.from, '2026-12-07');
	assert.deepEqual(st.options.map((o) => o.to), ['2026-12-13', '2026-12-20', '2026-12-27', '2027-01-03']);
	assert.equal(st.options.length, PAUSE_MAX_WEEKS);
	const p = startPause({}, 1, WED);
	assert.deepEqual(p.pauses, [{ from: '2026-12-07', to: '2026-12-13', at: WED.toISOString() }]);
	assert.equal(startPause({}, 5, WED), null);
	assert.equal(startPause({}, 0, WED), null);
	assert.equal(pauseState({}, new Date(2026, 11, 13, 22)).from, '2026-12-07', 'Sonntagabend: laufende Woche');
	assert.equal(pauseState({}, new Date(2026, 11, 14, 0, 5)).from, '2026-12-14', 'Montag: neue Woche');
});

test('pauseState pausiert: verlängern bis insgesamt 4 Wochen, beenden zum Sonntag dieser Woche', () => {
	const one = startPause({}, 1, WED);
	const st = pauseState(one, WED);
	assert.equal(st.mode, 'paused');
	assert.equal(st.weeks, 1);
	assert.deepEqual(st.extend.map((o) => [o.weeks, o.to]), [[2, '2026-12-20'], [3, '2026-12-27'], [4, '2027-01-03']]);
	assert.equal(st.canEnd, false, 'endet ohnehin am Sonntag dieser Woche');
	assert.equal(endPause(one, WED), null);
	assert.equal(startPause(one, 2, WED), null, 'keine zweite Pause neben der laufenden');
	const four = extendPause(one, 4, WED);
	assert.equal(four.pauses[0].to, '2027-01-03');
	assert.equal(four.pauses[0].from, '2026-12-07');
	assert.equal(extendPause(four, 5, WED), null);
	assert.deepEqual(pauseState(four, WED).extend, []);
	// in Woche 3 einer Pause, die in Woche 1 begann: nur noch 4 Wochen insgesamt möglich
	const later = new Date(2026, 11, 23, 12);
	assert.deepEqual(pauseState(extendPause(one, 3, WED), later).extend.map((o) => o.to), ['2027-01-03']);
	// beenden: laufende Woche bleibt pausiert, die folgenden nicht mehr
	assert.equal(pauseState(four, WED).canEnd, true);
	const ended = endPause(four, WED);
	assert.deepEqual(ended.pauses.map((p) => [p.from, p.to]), [['2026-12-07', '2026-12-13']]);
	assert.equal(pausedWeek(ended, '2026-12-07'), true);
	assert.equal(pausedWeek(ended, new Date(2026, 11, 14)), false);
});

test('pauseState warten: neue Pause frühestens eine volle Woche nach dem Ende der letzten', () => {
	const last = { pauses: [P('2026-11-30', '2026-12-06')] };
	const st = pauseState(last, WED);
	assert.equal(st.mode, 'wait');
	assert.equal(st.next, '2026-12-14');
	assert.equal(startPause(last, 1, WED), null);
	assert.equal(pauseState(last, new Date(2026, 11, 14, 8)).mode, 'free');
	assert.equal(pauseState({ pauses: [P('2026-11-23', '2026-11-29')] }, WED).mode, 'free', 'eine volle Woche dazwischen');
	assert.equal(shortDay('2026-12-13'), '13. 12.');
	assert.equal(weekdayDay('2026-12-14'), 'Mo 14. 12.');
	assert.equal(weekdayDay('2026-12-13'), 'So 13. 12.');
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
	const prev = changePauses((p) => startPause(p, 1, WED));
	assert.ok(prev, 'gibt den Stand davor zurück');
	await progress.sync();
	assert.equal(progress.pending(), true, 'offline: wartet');
	online = true;
	await progress.sync();
	assert.equal(progress.pending(), false);
	assert.deepEqual(server.progress.pauses.map((p) => p.from), ['2026-11-02', '2026-12-07'], 'Pause des anderen Geräts bleibt');
	assert.deepEqual(server.progress.celebrated, { x: '2026-11-01' }, 'unbekannte Schlüssel bleiben');
	// Rückgängig (nach dem Abgleich): vorheriger Stand – die neue Pause verschwindet auch am Server
	progress.set(validProgress({ ...progress.get(), pauses: progress.get().pauses.filter((p) => p.from !== '2026-12-07') }));
	await progress.sync();
	assert.deepEqual(server.progress.pauses.map((p) => p.from), ['2026-11-02']);
	assert.equal(changePauses((p) => startPause(p, 9, WED)), null, 'nicht erlaubt: nichts gespeichert');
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
	for (const f of ['lib/push.js', 'lib/localNotify.js', 'lib/health.js', 'lib/stats.js', 'lib/csv.js', 'lib/body.js', 'service-worker.js']) {
		const s = await src(f);
		for (const word of ['progressField', 'progress', 'pausedOf', 'pausedWeek', 'pauseState']) assert.equal(s.includes(word), false, `${f} enthält ${word}`);
	}
	assert.equal(CSV_HEADER.some((h) => /paus|serie/i.test(h)), false, 'CSV unverändert');
	// kein Grund-Feld in Modul und Sheet (ein Grund wie „Krank“ wäre ein Gesundheitsdatum)
	for (const f of ['lib/progressField.js', 'lib/StreakSheet.svelte']) assert.equal(/grund|reason|krank|urlaub/i.test((await src(f)).replace(/\/\/.*|<!--[\s\S]*?-->/g, '')), false, f);
});
