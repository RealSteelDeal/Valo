import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTDOWN, BLOCK, SESSION, PULS, fill, pick, seeded, spoken, countdownHint, blockLine, sessionLage, sessionVoice } from '../../src/lib/voice.js';
import { einheitSource } from '../helpers/einheitSource.js';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
beforeEach(() => mem.clear());

const all = [
	...Object.values(COUNTDOWN).flatMap((p) => [...p.titles, ...p.neutral, ...p.vals, ...p.plain]),
	...Object.values(BLOCK).flat(),
	...Object.values(SESSION).flatMap((p) => [...p.titles, ...p.lines]),
	...Object.values(PULS)
];
const words = (t) => t.replace(/\{\w+\}/g, 'x').split(/\s+/).filter(Boolean).length;

// Wording-Konzept 18. 12. 2026 (E1–E6, Regeln 12, 13, Prüfregeln 10)
test('Vorräte: mindestens 3 Sätze je Stelle und Lage, Zwischenstände reichen für 120 min', () => {
	for (const [k, p] of Object.entries(COUNTDOWN)) assert.ok(p.titles.length >= 3, `Countdown ${k}`);
	for (const [k, p] of Object.entries(BLOCK)) assert.ok(p.length >= 3, `Bereich ${k}`);
	for (const [k, p] of Object.entries(SESSION)) assert.ok(p.titles.length >= 3 && p.lines.length >= 3, `Einheit ${k}`);
	assert.ok(COUNTDOWN.mid.titles.length >= 7, '120 min: 7 Zwischenstände');
});

test('kein Ausrufezeichen, kein Emoji, keine Zeichen für die Ansage, Verbotsliste, Sätze kurz', () => {
	const BANNED = /Vollgas|alles geben|Endspurt|nicht nachlassen|Versagen|quälen|Gains|Beast|verpasst|endlich/i;
	for (const t of all) {
		assert.ok(!t.includes('!'), t);
		assert.ok(!/\p{Extended_Pictographic}/u.test(t), t);
		assert.ok(!/[¼½¾×↑→–—]/.test(t), `sprechbar: ${t}`);
		assert.ok(!BANNED.test(t), t);
		assert.ok(words(t) <= 12, `höchstens 12 Wörter: ${t}`);
	}
	for (const p of [...Object.values(COUNTDOWN), ...Object.values(SESSION)]) for (const t of p.titles) assert.ok(words(t) <= 5, `Titel: ${t}`);
	for (const t of all.filter((x) => /\d\s?(km|kg)/.test(x) || /\{\w+\}.?(km|kg)/.test(x))) assert.ok(!/ (km|kg)/.test(t), `geschütztes Leerzeichen: ${t}`);
});

test('Platzhalter: fehlt ein Wert, gibt es den Satz nicht', () => {
	assert.equal(fill('{n} Sätze', { n: 4 }), '4 Sätze');
	assert.equal(fill('{n} Sätze', {}), null);
	assert.equal(fill('{n} Sätze', { n: NaN }), null);
	const h = countdownHint('half', { sid: 'a', n: 15, m: 15, t: 30 });
	assert.ok(!h.sub.includes('{') && !h.sub.includes('km'), 'ohne Tempo die Fassung ohne Werte');
	const k = countdownHint('half', { sid: 'a', n: 15, m: 15, t: 30, km: 2.5 });
	assert.match(k.sub, /Etwa 2,5\u00a0km in 15\u00a0Minuten/);
});

test('gleiche Wahl für gleiche Einheit, keine Wiederholung in der Einheit, nächste Einheit beginnt anders', () => {
	assert.deepEqual(seeded([1, 2, 3, 4], 'x'), seeded([1, 2, 3, 4], 'x'));
	const pool = ['a', 'b', 'c'];
	const first = [0, 1, 2].map((n) => pick('t', 's1', pool, n));
	assert.equal(new Set(first).size, 3, 'je Stelle kein Satz zweimal');
	assert.equal(pick('t', 's1', pool, 0), first[0], 'gleiche sid, gleiche Wahl (Neuladen, anderes Gerät)');
	for (let i = 2; i < 40; i++) {
		const before = JSON.parse(mem.get('tl-voice-last')).t.used;
		assert.notEqual(pick('t', `s${i}`, pool, 0), before, `Einheit s${i} beginnt nicht mit dem letzten Satz der vorigen`);
	}
});

test('Puls nur auf der Karte, nie in Ansage oder Mitteilung (E6); über dem Ausdauer-Puls ohne Wertung', () => {
	const h = countdownHint('three', { sid: 'p', n: 3, m: 27, t: 30, bpm: 151, zone: 'above' });
	assert.match(h.sub, /Puls 151/);
	assert.ok(!/151/.test(h.plain) && !/151/.test(h.plainSub));
	assert.ok(COUNTDOWN.three.neutral.includes(h.title), 'neutraler Titel');
	const one = countdownHint('one', { sid: 'p', n: 1, m: 29, t: 30, bpm: 140, zone: 'z2' });
	assert.equal(one.big, '1');
	assert.ok(!one.plain.includes('140'));
	assert.equal(countdownHint('mid', { sid: 'p', n: 45, m: 15, t: 60 }).big, '45');
});

test('Lage der Einheit: erste vor wieder da vor gekürzt vor Bestwert vor normal; Sätze mit Bedingung nur, wenn sie stimmt', () => {
	assert.equal(sessionLage({ first: true, gapDays: 30, cut: true, record: {} }), 'first');
	assert.equal(sessionLage({ gapDays: 15, cut: true }), 'back');
	assert.equal(sessionLage({ gapDays: 14, cut: true }), 'cut');
	assert.equal(sessionLage({ record: {} }), 'record');
	assert.equal(sessionLage(), 'normal');
	for (let i = 0; i < 30; i++) {
		const v = sessionVoice('normal', `n${i}`, { s: 12, d: null, same: false, all: false });
		assert.ok(SESSION.normal.titles.includes(v.title));
		assert.ok(!/mehr als|so viele wie|Alles aus|Ausdauer/.test(v.line), v.line);
	}
	const r = sessionVoice('record', 'r', { x: 'Kniebeuge', kg: '80', w: null });
	assert.ok(!r.line.includes('Wiederholungen'));
	assert.match(r.line, /Kniebeuge/);
	assert.match(blockLine('kraft', 'b', { n: 12, k: 4 }), /\S/);
	assert.ok(!blockLine('warm', 'b', {}).includes('{'), 'ohne Minuten die Fassung ohne Zahl');
});

test('Gegenprüfung: kein „1 Sätze“, „alles“ nur ohne Weggelassenes, Wdh-Bestwert ohne „mehr als je zuvor“', () => {
	assert.equal(fill('{n} Sätze', { n: 1 }), null);
	for (let i = 0; i < 20; i++) {
		const t = blockLine('kraft', `w${i}`, { n: 9, k: 3, whole: false });
		assert.ok(!/alles|stolz/.test(t), t);
		assert.ok(!/Dehnungen/.test(blockLine('stretch', `w${i}`, { n: 1 }) || ''), 'mit 1 die Fassung ohne Zahl');
		const r = sessionVoice('record', `w${i}`, { x: 'Rudern', kg: '40', w: 12 });
		assert.ok(!r.line.includes('mehr als je zuvor'), r.line);
	}
});

test('Prüfung 18. 12. 2026 (T4): Zahl und Einheit mit geschütztem Leerzeichen in der Anzeige, normale Leerzeichen in Ansage und Mitteilung', () => {
	const UNIT = /(\{\w+\}|\d) (Minuten?|Sätze|Übungen|Tagen?|Dehnungen|Wiederholungen|km|kg)\b/;
	for (const t of all) assert.doesNotMatch(t, UNIT, `geschütztes Leerzeichen: ${t}`);
	assert.equal(spoken('Noch 12\u00a0Minuten.'), 'Noch 12 Minuten.');
	assert.equal(spoken(null), null);
	for (const spot of Object.keys(COUNTDOWN)) for (let i = 0; i < 8; i++) {
		const h = countdownHint(spot, { sid: `nb${i}`, i, n: 12, m: 18, t: 30, km: 2.5 });
		for (const k of ['plain', 'plainSub', 'plainTitle']) assert.ok(!h[k].includes('\u00a0'), `${spot} ${k}: ${h[k]}`);
		assert.equal(spoken(h.title), h.plainTitle);
	}
	const half = countdownHint('half', { sid: 'nb', n: 15, m: 15, t: 30, km: 2.5 });
	assert.match(half.sub, /in 15\u00a0Minuten/);
	assert.match(blockLine('kraft', 'nb', { n: 12, k: 4 }) || '', /\S/);
	// Ansage (say) bekommt nur plain, die Mitteilung nur plainTitle und plainSub
	const page = einheitSource();
	assert.match(page, /countdownMessage\(m\.spot, m\.at, h\)/);
	assert.match(page, /say\(h\.plain\)/);
	assert.match(page, /ended\(end, done\?\.plain \|\| timerSpeech\(it\)\)/);
	assert.doesNotMatch(page, /say\(h\.(title|sub)\)|schedulePush\([^\n]*(body: h\.sub\b|title: h\.title\b)/);
});

test('Bestwert nach einem Satz und Pause vor dem letzten Satz (25. 12. 2026): Vorrat, Wert, ohne Wiederholung', async () => {
	const { RECORD, LAST_SET, recordLine, lastSetLine } = await import('../../src/lib/voice.js');
	const val = '62,5\u00a0kg\u00a0×\u00a012';
	const said = [0, 1, 2].map((n) => recordLine('sid-rec', val, n));
	assert.equal(new Set(said).size, RECORD.length);
	for (const t of said) {
		assert.ok(t.includes(val) && t.includes('Bestwert'), t);
		assert.doesNotMatch(t, /!/);
		assert.ok(t.split(/\s+/).length <= 9, 'kurz (T1 im Hinweis)');
	}
	assert.equal(recordLine('sid-rec', '', 0), null, 'ohne Wert kein Satz');
	const last = [0, 1, 2].map((n) => lastSetLine('sid-last', 'Rudern', n));
	assert.equal(new Set(last).size, LAST_SET.length);
	assert.ok(last.every((t) => /Letzter Satz|Noch ein Satz/.test(t) && !/!/.test(t)));
	assert.ok(last.some((t) => t.includes('Rudern')));
});

test('Block fertig: je Vorrat höchstens ein Satz ohne Wert, kein Lob von der Stange (Lukas 31. 12. 2026)', () => {
	for (const [kind, pool] of Object.entries(BLOCK)) {
		assert.ok(pool.filter((t) => !t.includes('{n}')).length <= 1, kind);
		for (const t of pool) assert.doesNotMatch(t, /gut gemacht|stolz/, t);
	}
	const seen = new Set(Array.from({ length: 40 }, (_, i) => blockLine('warm', `dev${i}`, { n: 8, on: 'auf dem Rad' })));
	assert.ok(seen.has('Warm. 8\u00a0min auf dem Rad.'));
	for (let i = 0; i < 40; i++) assert.ok(!/undefined|null|\{/.test(blockLine('warm', `ohne${i}`, { n: 8, on: null })), 'ohne Gerät fällt der Satz weg');
});
