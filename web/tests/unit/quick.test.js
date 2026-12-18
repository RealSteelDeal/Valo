import { weekDoneLine } from '../../src/lib/trainerLines.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readQuick, writeQuick, toggleQuick, quickOptions, quickRows, lastText, validQuick, QUICK_DEFAULT, QUICK_MAX } from '../../src/lib/quick.js';
import { weekRings, weekStatus } from '../../src/lib/today.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('Schnellzugriff: Vorgabe Gewicht und Routine, höchstens drei, ohne Dubletten', () => {
	const st = mem();
	assert.deepEqual(readQuick(st), QUICK_DEFAULT);
	assert.deepEqual(writeQuick(['kg', 'kg', 'waist', 'fat', 'routine'], st), ['kg', 'waist', 'fat']);
	assert.deepEqual(readQuick(st), ['kg', 'waist', 'fat']);
	assert.equal(QUICK_MAX, 3);
	assert.deepEqual(toggleQuick(['kg', 'waist', 'fat'], 'routine', true), ['kg', 'waist', 'fat'], 'voll: an ändert nichts');
	assert.deepEqual(toggleQuick(['kg', 'waist', 'fat'], 'waist', false), ['kg', 'fat']);
	assert.deepEqual(toggleQuick(['kg'], 'activity', true), ['kg', 'activity']);
	assert.equal(validQuick('kg'), null);
	st.setItem('tl-quick', '{kaputt');
	assert.deepEqual(readQuick(st), QUICK_DEFAULT);
	assert.deepEqual(writeQuick([], st), []);
	assert.deepEqual(readQuick(st), [], 'bewusst leer bleibt leer');
});

test('Optionen: Gewicht, Taille, Körperfett, aktive eigene Messwerte, Routine, Aktivität; Zeilen in dieser Reihenfolge', () => {
	const more = { v: 1, defs: [{ key: 'uabc123', label: 'Wade', unit: 'cm', min: 10, max: 80 }, { key: 'uoff111', label: 'Alt', unit: '', min: 0, max: 9, off: true }], hide: [], log: [] };
	const opts = quickOptions(more);
	assert.deepEqual(opts.map((o) => o.key), ['kg', 'waist', 'fat', 'uabc123', 'routine', 'activity']);
	assert.deepEqual(quickRows(['activity', 'uabc123', 'kg', 'ugone00'], opts).map((o) => o.key), ['kg', 'uabc123', 'activity']);
	assert.deepEqual(quickOptions(null).map((o) => o.key), ['kg', 'waist', 'fat', 'routine', 'activity'], 'gesperrt: ohne eigene');
});

test('Unterzeile „zuletzt …“', () => {
	const now = new Date(2026, 11, 7, 10); // Montag
	assert.equal(lastText(null, 'kg', now), 'neu');
	assert.equal(lastText({ date: '2026-12-04', value: 82.4 }, 'kg', now), 'zuletzt 82,4 kg · Fr');
	assert.equal(lastText({ date: '2026-12-04', value: 82.4 }, 'kg', now, { long: true }), 'zuletzt 82,4 kg am Freitag');
	assert.equal(lastText({ date: '2026-12-06', value: 94 }, 'cm', now), 'zuletzt 94 cm · gestern');
	assert.equal(lastText({ date: '2026-11-16', value: 94 }, 'cm', now), 'zuletzt 94 cm vor 3 Wochen');
	assert.equal(lastText({ date: '2026-09-01', value: 20 }, '%', now), 'zuletzt 20 % am 1.9.');
	assert.equal(lastText({ date: '2025-09-01', value: 4 }, '', now), 'zuletzt 4 am 1.9.2025');
});

test('Ringe: Anteil am Soll, ohne Soll leer, ohne alles keine Ringe', () => {
	assert.equal(weekRings(null), null);
	assert.equal(weekRings({ kraft: 0, kraftSoll: 0, zone2: 0, soll: 0 }), null);
	assert.deepEqual(weekRings({ kraft: 1, kraftSoll: 2, zone2: 20, soll: 40 }), { kraft: 0.5, ausdauer: 0.5, met: false });
	assert.deepEqual(weekRings({ kraft: 3, kraftSoll: 2, zone2: 85, soll: 40 }), { kraft: 1, ausdauer: 1, met: true });
	assert.deepEqual(weekRings({ kraft: 2, kraftSoll: 0, zone2: 10, soll: 0 }), { kraft: 0, ausdauer: 0, met: false });
});

test('Satz unter den Ringen', () => {
	const w = (kraft, kraftSoll = 2, zone2 = 30) => ({ kraft, kraftSoll, zone2, soll: 30 });
	assert.equal(weekStatus({ week: w(0), streak: 5 }), 'Noch 2× Kraft – dann 6 Wochen in Folge.');
	// ohne Serie kein Satz (18. 12. 2026): „Noch offen: …“ wiederholte nur Ringe und Wochenzeile
	assert.equal(weekStatus({ week: w(1, 2, 10), streak: 0 }), '');
	// Woche geschafft: Satz aus dem Vorrat, fest je Kalenderwoche (wording.md, WK4), gedämpft sachlich
	assert.equal(weekStatus({ week: { ...w(2), key: '2026-W51' }, streak: 6 }), weekDoneLine({ key: '2026-W51', streak: 6, kraft: 2, minutes: 30, kraftSoll: 2, soll: 30 }));
	assert.match(weekStatus({ week: w(2), streak: 1 }), /^(Woche geschafft|Soll erfüllt)/);
	assert.equal(weekStatus({ week: w(2), streak: 6, calm: true }), 'Woche geschafft.');
	// „Woche geschafft“ nur mit Kraft und Ausdauer (Entscheidung 14. 12., G-W2)
	assert.equal(weekStatus({ week: w(2, 2, 14), streak: 4 }), 'Kraft-Soll geschafft, noch 16\u00a0min Ausdauer – 4\u00a0Wochen in Folge.');
	assert.equal(weekStatus({ week: { ...w(2, 2, 14), extra: 6 }, streak: 4 }), 'Kraft-Soll geschafft, noch 16\u00a0min Ausdauer – 4\u00a0Wochen in Folge.', 'zügig steht hinter dem Info-Knopf');
	assert.equal(weekStatus({ week: w(0), streak: 3, pausedTo: '13.12.' }), 'Serie: 3 Wochen · pausiert bis 13.12.');
	assert.equal(weekStatus({ week: w(0), streak: 0, pausedTo: '13.12.' }), 'Serie: pausiert bis 13.12.');
	assert.equal(weekStatus({ week: w(0), streak: 5, show: false }), '', 'Erfolge aus: kein Satz');
	assert.equal(weekStatus({ week: w(0, 0), streak: 0 }), '', 'ohne Kraft-Soll kein Satz');
});
