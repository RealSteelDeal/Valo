import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pick, pickIndex, weekDoneLine, WEEK_DONE } from '../../src/lib/trainerLines.js';
import { monthDoneLine, monthDoneSentence, yearLine, activitySavedLine, bodyGoalLine } from '../../src/lib/momentLines.js';
import { MONTH_TASKS } from '../../src/lib/monthTask.js';

// Trainersätze außerhalb der Einheit (docs/konzepte/wording.md, WK4): fest je Zeitraum, sprechbar, ohne Ausrufezeichen.
const all = () => [
	...WEEK_DONE.map((f) => f({ both: true, streak: 6, kraftSoll: 2, kraft: 2, minutes: 90 })),
	weekDoneLine({ calm: true }),
	...MONTH_TASKS.map((t) => monthDoneLine({ task: t.id, title: t.title })),
	...MONTH_TASKS.map((t) => monthDoneSentence({ task: t.id, title: t.title })),
	yearLine(2026), activitySavedLine(45), activitySavedLine(45, true), activitySavedLine(0), bodyGoalLine('80\u00a0kg'), bodyGoalLine('80\u00a0kg', false)
];

test('Trainersätze: kein Ausrufezeichen, kein Emoji, sprechbar, höchstens 12 Wörter (wording.md Regeln 12, 13, T1)', () => {
	for (const t of all()) {
		assert.ok(t, 'Satz da');
		assert.doesNotMatch(t, /!|\p{Extended_Pictographic}/u, t);
		assert.doesNotMatch(t, /[¼½¾×↑–—]/, t);
		assert.ok(t.split(/\s+/).length <= 12, `zu lang: ${t}`);
		assert.doesNotMatch(t, /\d (kg|Minuten|Wochen)\b/, `geschütztes Leerzeichen: ${t}`);
	}
});

test('„Woche geschafft“: fest pro Woche, gleicher Satz mit und ohne Serie, gedämpft sachlich', () => {
	const a = weekDoneLine({ key: '2026-W51', streak: 6, kraft: 2, minutes: 90 });
	assert.equal(weekDoneLine({ key: '2026-W51', streak: 6, kraft: 2, minutes: 90 }), a);
	assert.equal(weekDoneLine({ key: '2026-W51', streak: 6, kraft: 2, minutes: 90, calm: true }), 'Woche geschafft.');
	// fehlt der Wert des gewählten Satzes, gilt der erste (Regel 3), nie ein leerer Satz
	for (let w = 1; w <= 52; w++) assert.match(weekDoneLine({ key: `2026-W${w}`, streak: 0 }), /^(Woche geschafft|Soll erfüllt)/);
	const keys = new Set(Array.from({ length: 52 }, (_, w) => pickIndex(`woche:2026-W${w + 1}`, WEEK_DONE.length)));
	assert.equal(keys.size, WEEK_DONE.length, 'über ein Jahr kommt jeder Satz vor');
	assert.equal(pick([() => null, 'b'], 'x'), pick([() => null, 'b'], 'x'));
	// ohne Ausdauer-Soll nennt kein Satz Kraft und Ausdauer zusammen (Gegenprüfung)
	for (let w = 1; w <= 52; w++) assert.doesNotMatch(weekDoneLine({ key: `2026-W${w}`, streak: 3, kraft: 2, minutes: 0, kraftSoll: 2, soll: 0 }), /Ausdauer/);
	// ohne Kraft-Soll keine Serie über das Kraft-Soll
	for (let w = 1; w <= 52; w++) assert.doesNotMatch(weekDoneLine({ key: `2026-W${w}`, streak: 3, kraft: 0, minutes: 90, kraftSoll: 0, soll: 60 }), /Kraft/);
});

test('Monatsaufgabe: je Art ein Satz, unbekannte Art mit Titel', () => {
	for (const t of MONTH_TASKS) assert.match(monthDoneLine({ task: t.id, title: t.title }), /^Monatsaufgabe geschafft: \p{Ll}/u);
	assert.equal(monthDoneLine({ title: 'Etwas' }), 'Monatsaufgabe geschafft: Etwas.');
	for (const t of MONTH_TASKS) assert.match(monthDoneSentence({ task: t.id, title: t.title }), /^\p{Lu}.*\.$/u);
});

test('Aktivität und Körper: Minuten nur, wenn sie zählen; Lob fürs Dranbleiben', () => {
	assert.equal(activitySavedLine(0), 'Aktivität gespeichert.');
	assert.equal(activitySavedLine(30), 'Aktivität gespeichert, 30\u00a0Minuten zählen zum Soll.');
	assert.equal(activitySavedLine(30, true), 'Aktivität gespeichert, 30\u00a0Minuten zählen doppelt zum Soll.');
	assert.match(bodyGoalLine('80\u00a0kg'), /drangeblieben/);
	assert.equal(bodyGoalLine('80\u00a0kg', false), 'Ziel 80\u00a0kg erreicht.');
});

test('Wieder da: fest pro Woche, mit Routine, gedämpft sachlich, ohne Ausrufezeichen', async () => {
	const { backLine } = await import('../../src/lib/trainerLines.js');
	const a = backLine({ key: '2026-W51', routine: 'Beine' });
	assert.deepEqual(backLine({ key: '2026-W51', routine: 'Beine' }), a);
	assert.match(a.sub, /Beine/);
	assert.equal(backLine({ key: '2026-W51' }).sub, '');
	assert.deepEqual(backLine({ calm: true }), { title: 'Willkommen zurück', sub: 'Die Pause ist vorbei.' });
	for (let w = 1; w <= 52; w++) for (const v of Object.values(backLine({ key: `2026-W${w}`, routine: 'Beine' }))) assert.doesNotMatch(v, /!|–|—/);
});
