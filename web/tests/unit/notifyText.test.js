import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEXTS, dayIndex, reminderMessage, weeklyMessage, catchUpMessage, restTitle, timerMessage, uploadMessage, testMessage } from '../../src/lib/notifyText.js';

const table = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/messages.json', import.meta.url), 'utf8'));

test('Tabellen gleichen messages.json (dieselbe Datei prüft texts_test.go)', () => {
	const { _, ...shared } = table;
	assert.deepEqual(JSON.parse(JSON.stringify(TEXTS)), shared);
});

test('Jeder Titel beginnt mit genau einem Emoji, kein Text enthält eines', () => {
	const emoji = /\p{Extended_Pictographic}/gu;
	const all = Object.values(TEXTS).flat().map((t) => (typeof t === 'string' ? { title: t, body: '' } : t));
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
	assert.deepEqual(weeklyMessage(w), { title: '🎯 Volle Woche! KW 50', body: 'Alles abgeliefert: Kraft 3/3 · Ausdauer 90/90\u00a0min.', url: '/auswertung' });
	assert.equal(weeklyMessage({ ...w, zone2: 89.6 }).title, '🎯 Volle Woche! KW 50');
	assert.equal(weeklyMessage({ ...w, zone2: 45 }).body, 'Kraft 3/3 · Ausdauer 45/90\u00a0min. Da geht nächste Woche noch was.');
	assert.equal(weeklyMessage({ ...w, kraft: 1, zone2: 30 }).title, '👊 Dran geblieben, KW 50');
	assert.equal(weeklyMessage({ ...w, kraft: 2, kraftSoll: 2, zone2: 20, soll: 0 }).body, 'Alles abgeliefert: Kraft 2/2 · Ausdauer 20\u00a0min.');
	assert.equal(weeklyMessage({ ...w, kraftSoll: 0, soll: 0 }).title, '📊 Deine Woche, KW 50');
	// Prinzip 12 nur, wo der Schulterwert ohnehin im Text steht; neue Konten ohne jeden Bezug dazu
	assert.equal(weeklyMessage({ ...w, shoulder: 4 }).title, '🎯 Volle Woche! KW 50');
	assert.deepEqual(weeklyMessage({ ...w, shoulder: 4, noShoulder: false }), { title: '📊 Deine Woche, KW 50', body: 'Kraft 3/3 · Ausdauer 90/90\u00a0min · Schulter Ø 4. Schau dir die Details an.', url: '/auswertung' });
	assert.notEqual(weeklyMessage({ week: 50, sessions: 0 }).title, weeklyMessage({ week: 51, sessions: 0 }).title);
});

test('Umplanen, Pause, Timer, Upload, Test', () => {
	const c = { miss: { name: 'Kraft A', label: 'Montag' }, options: [{ when: 'am Donnerstag' }], pick: 0 };
	assert.deepEqual([0, 1, 2].map((i) => catchUpMessage(c, new Date(2026, 11, 9 + i)).body), [
		'Montag hat nicht geklappt, kein Drama. Vorschlag: am Donnerstag. Tippen zum Umplanen.',
		'Montag ist geplatzt, am Donnerstag wäre frei. Tippen, um die Woche umzuplanen.',
		'Kein Problem. Wie wär’s am Donnerstag? Tippen zum Umplanen.'
	]);
	assert.deepEqual([0, 1, 2, 3, 4].map(restTitle), [...TEXTS.rest, TEXTS.rest[0]]);
	assert.deepEqual(timerMessage('Aufwärmen', 0), { title: '✅ Aufwärmen: geschafft!', body: 'Zeit ist um. Tippen, um weiterzumachen.', url: '/einheit' });
	assert.equal(timerMessage('Dehnen', 1).title, '🏁 Dehnen: im Ziel');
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
