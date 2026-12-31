import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEXTS, dayIndex, reminderMessage, weeklyMessage, catchUpMessage, restTitle, timerMessage, uploadMessage, testMessage, countdownMessage, countdownPushes, COUNTDOWN_PUSH } from '../../src/lib/notifyText.js';
import { countdownHint } from '../../src/lib/voice.js';
import { hintMarks } from '../../src/lib/countdown.js';

const table = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/messages.json', import.meta.url), 'utf8'));

test('Tabellen gleichen messages.json (dieselbe Datei prüft texts_test.go)', () => {
	const { _, ...shared } = table;
	assert.deepEqual(JSON.parse(JSON.stringify(TEXTS)), shared);
});

test('Jeder Titel beginnt mit genau einem Emoji, kein Text enthält eines', () => {
	const emoji = /\p{Extended_Pictographic}/gu;
	// planAppend und weekAhead sind keine eigenen Texte, sondern je ein Satz am Ende des Wochenrückblicks (dessen Titel trägt das Emoji)
	const { planAppend, weekAhead, ...own } = TEXTS;
	assert.equal(`${planAppend}${weekAhead}`.match(/\p{Extended_Pictographic}/gu), null);
	const all = Object.values(own).flat().map((t) => (typeof t === 'string' ? { title: t, body: '' } : t));
	assert.ok(all.length >= 25);
	for (const t of all) {
		assert.equal(t.title.match(emoji)?.length, 1, t.title);
		assert.match(t.title, /^\p{Extended_Pictographic}\uFE0F? \S/u, t.title);
		assert.equal(t.body.match(emoji), null, t.body);
	}
});

test('Rotation: fest je Datum, nie zwei Tage gleich, ein Wochentag sieht alle Varianten', () => {
	const day = (i) => new Date(2026, 10, 30 + i, 16);
	assert.equal(dayIndex(new Date(2026, 10, 30, 0, 5)), dayIndex(new Date(2026, 10, 30, 23, 55)));
	assert.equal(dayIndex(new Date(2026, 10, 30)), 20787); // wie dayIndex in texts.go
	const seen = new Set();
	for (let i = 0; i < 42; i++) {
		const m = reminderMessage('kraft', 'Kraft A', false, day(i));
		assert.notEqual(m.title, reminderMessage('kraft', 'Kraft A', false, day(i + 1)).title);
		assert.ok(m.title.includes('Kraft A') && !/[{}]/.test(m.title + m.body));
		if (i % 7 === 0) seen.add(m.title);
	}
	assert.equal(seen.size, TEXTS.kraft.length);
	// Sommerzeit-Wechsel: der Tageszähler springt nicht
	assert.equal(dayIndex(new Date(2027, 2, 29)) - dayIndex(new Date(2027, 2, 27)), 2);
});

test('Wochenrückblick: Lob je nach Stand, neutral ohne Ziel und bei Bestandskonten ab Schulter Ø 4', () => {
	const w = { week: 50, sessions: 3, kraft: 3, kraftSoll: 3, zone2: 90, soll: 90, shoulder: 1, noShoulder: true };
	assert.deepEqual(weeklyMessage(w), { title: '📊 Volle Woche! KW 50', body: 'Alles abgeliefert: Kraft 3/3 · Ausdauer 90/90\u00a0min.', url: '/auswertung' });
	assert.equal(weeklyMessage({ ...w, zone2: 89.6 }).title, '📊 Volle Woche! KW 50');
	assert.equal(weeklyMessage({ ...w, zone2: 45 }).body, 'Kraft 3/3 · Ausdauer 45/90\u00a0min. Da geht noch was.');
	assert.equal(weeklyMessage({ ...w, kraft: 1, zone2: 30 }).title, '📊 Dran geblieben, KW 50');
	assert.equal(weeklyMessage({ ...w, kraft: 2, kraftSoll: 2, zone2: 20, soll: 0 }).body, 'Alles abgeliefert: Kraft 2/2 · Ausdauer 20\u00a0min.');
	assert.equal(weeklyMessage({ ...w, kraftSoll: 0, soll: 0 }).title, '📊 Deine Woche, KW 50');
	// Prinzip 12 nur, wo der Schulterwert ohnehin im Text steht; neue Konten ohne jeden Bezug dazu
	assert.equal(weeklyMessage({ ...w, shoulder: 4 }).title, '📊 Volle Woche! KW 50');
	assert.deepEqual(weeklyMessage({ ...w, shoulder: 4, noShoulder: false }), { title: '📊 Deine Woche, KW 50', body: 'Kraft 3/3 · Ausdauer 90/90\u00a0min · Schulter Ø 4.', url: '/auswertung' });
	assert.notEqual(weeklyMessage({ week: 50, sessions: 0 }).title, weeklyMessage({ week: 51, sessions: 0 }).title);
});

test('Umplanen, Pause, Timer, Upload, Test', () => {
	const c = { miss: { name: 'Kraft A', label: 'Montag' }, options: [{ when: 'am Donnerstag' }], pick: 0 };
	assert.deepEqual([0, 1, 2].map((i) => catchUpMessage(c, new Date(2026, 11, 9 + i)).body), [
		'Montag hat nicht geklappt, kein Drama. Vorschlag: am Donnerstag. Tippen zum Verschieben.',
		'Montag ist geplatzt, am Donnerstag wäre frei. Tippen, um den Termin zu verschieben.',
		'Kein Problem. Wie wär’s am Donnerstag? Tippen zum Verschieben.'
	]);
	assert.deepEqual([0, 1, 2, 3, 4].map(restTitle), [...TEXTS.rest, TEXTS.rest[0]]);
	assert.deepEqual(timerMessage('Aufwärmen', 0), { title: '✅ Aufwärmen: geschafft!', body: 'Zeit ist um. Tippen, um weiterzumachen.', url: '/einheit' });
	assert.equal(timerMessage('Dehnen', 1).title, '✅ Dehnen: im Ziel');
	assert.equal(uploadMessage().url, '/');
	assert.match(testMessage().title, /Valo/);
});

test('Routinenname in Mitteilungen als Anzeigename (M-13, Gegenprüfung 19. 12. 2026)', () => {
	const day = new Date(2026, 11, 7);
	assert.match(reminderMessage('kraft', 'Ganzkörper · Krafttag', false, day).title, /Ganzkörper · Kraft(?!tag)/);
	assert.ok(!reminderMessage('ausdauer', 'Mittwoch · Ausdauertag', false, day).title.includes('Ausdauertag'));
	const c = { miss: { name: 'Ganzkörper · Krafttag', label: 'Montag' }, options: [{ when: 'am Donnerstag' }], pick: 0 };
	assert.ok(!JSON.stringify(catchUpMessage(c, day)).includes('Krafttag'));
});

test('Prüfung Mitteilungen 19. 12. 2026: ein festes Emoji je Art, keines doppelt belegt', () => {
	const first = (t) => (typeof t === 'string' ? t : t.title).split(' ')[0];
	const kinds = { kraft: ['kraft', 'pauseEndKraft'], ausdauer: ['ausdauer', 'pauseEndAusdauer'], bonus: ['bonus'], plan: ['catchup', 'plan'], weigh: ['weigh'], weekly: ['weeklyEmpty', 'weeklyAll', 'weeklySome', 'weeklyNone', 'weeklyNeutral', 'weeklyPaused'], rest: ['rest'], timer: ['timer'], upload: ['upload'], test: ['test'] };
	const byKind = {};
	for (const [kind, keys] of Object.entries(kinds)) {
		const set = new Set(keys.flatMap((k) => [TEXTS[k]].flat().map(first)));
		assert.equal(set.size, 1, `${kind}: ${[...set].join(' ')}`);
		byKind[kind] = [...set][0];
	}
	const used = Object.values(byKind);
	assert.ok(!used.includes('⏳'), '⏳ gehört dem Countdown');
	assert.equal(new Set(used).size, used.length, used.join(' '));
	// Art „Plan“ (Umplanen, Woche planen; Wochenplanung 20. 12. 2026): 🗓️, kein neues Emoji; „Morgen geht’s weiter“ wie die Erinnerung
	assert.equal(byKind.plan, '🗓️');
	assert.deepEqual(Object.keys(TEXTS).filter((k) => !['planAppend', 'weekAhead'].includes(k)).sort(), Object.values(kinds).flat().sort());
});

test('Countdown als Mitteilung: nur Halbzeit und noch 3 min, Restzeit gleich nach ⏳ (bis 10 als Zahlen-Emoji), Zahl nicht doppelt', () => {
	assert.deepEqual([...COUNTDOWN_PUSH], ['half', 'three']);
	const half = countdownMessage('half', 600, { plainTitle: 'Die Hälfte hast du.', plainSub: 'Noch 10 Minuten, gleiches Tempo.' });
	assert.deepEqual(half, { title: '⏳ 🔟 Minuten übrig', body: 'Die Hälfte hast du. Gleiches Tempo.', url: '/einheit' });
	const three = countdownMessage('three', 180, { plainTitle: 'Noch 3 Minuten.', plainSub: 'Gleiches Tempo bis zum Schluss.' });
	assert.deepEqual(three, { title: '⏳ 3\uFE0F\u20E3 Minuten übrig', body: 'Gleiches Tempo bis zum Schluss.', url: '/einheit' });
	assert.equal(countdownMessage('half', 60, { plainTitle: 'Halbzeit.', plainSub: '' }).title, '⏳ 1\uFE0F\u20E3 Minute übrig');
	assert.equal(countdownMessage('half', 1800, { plainTitle: 'Halbzeit.', plainSub: 'Noch 30 Minuten, gleiches Tempo.' }).title, '⏳ 30 Minuten übrig');
	assert.equal(countdownMessage('half', 660, {}).title, '⏳ 11 Minuten übrig');
	// Halbzeit nur mit 2 min Abstand zu „noch 3“; das Ende kommt über timerMessage
	assert.deepEqual(hintMarks(1200).filter(countdownPushes).map((m) => m.at), [600, 180]);
	assert.deepEqual(hintMarks(480).filter(countdownPushes).map((m) => m.spot), ['three']);
	assert.deepEqual(hintMarks(600).filter(countdownPushes).map((m) => m.spot), ['half', 'three']);
	assert.deepEqual(hintMarks(3600).filter(countdownPushes).map((m) => m.at), [1800, 180]);
	for (const spot of COUNTDOWN_PUSH) for (let i = 0; i < 6; i++) {
		const h = countdownHint(spot, { sid: `p${i}`, i, n: spot === 'half' ? 15 : 3, m: 15, t: 30 });
		const m = countdownMessage(spot, spot === 'half' ? 900 : 180, h);
		assert.doesNotMatch(m.body, /\d/, `${spot}: ${m.body}`);
		assert.match(m.body, /^\p{Lu}.*\.$/u, m.body);
		assert.equal(m.body.match(/\p{Extended_Pictographic}/gu), null);
	}
});
