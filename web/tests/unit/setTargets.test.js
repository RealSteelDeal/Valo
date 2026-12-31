import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseOf, targetAt, shiftOf, varies, planRun, hintForBase, variesKg, inputId, lastOfItem, followInput } from '../../src/lib/setTargets.js';

const last = [{ kg: 20, reps: 10, type: 'warmup' }, { kg: 30, reps: 12 }, { kg: 32.5, reps: 10 }, { kg: 35, reps: 8 }, { kg: 25, reps: 8, type: 'drop' }];

test('Grundlage: nur Arbeitssätze, Zeit-Übungen ohne', () => {
	assert.deepEqual(baseOf(last, 'weight_reps'), [{ kg: 30, reps: 12 }, { kg: 32.5, reps: 10 }, { kg: 35, reps: 8 }]);
	assert.deepEqual(baseOf(last, 'time'), []);
	assert.deepEqual(baseOf(undefined, 'weight_reps'), []);
});

test('Sollwert je Satz wie letztes Mal, ohne Abweichung', () => {
	const b = baseOf(last, 'weight_reps');
	assert.deepEqual(targetAt(b, [], 0, 'weight_reps'), { kg: 30, reps: 12 });
	assert.deepEqual(targetAt(b, [{ kg: 30, reps: 12 }], 1, 'weight_reps'), { kg: 32.5, reps: 10 });
	assert.deepEqual(targetAt(b, [], 5, 'weight_reps'), { kg: 35, reps: 8 }, 'über die Zahl hinaus wie der letzte');
	assert.equal(targetAt([], [], 0, 'weight_reps'), null);
});

test('Satz 1 schwerer: der Rest rückt um dieselbe Differenz', () => {
	const b = baseOf(last, 'weight_reps');
	const done = [{ kg: 32.5, reps: 12 }];
	assert.equal(shiftOf(b, done, 'weight_reps'), 2.5);
	assert.deepEqual(targetAt(b, done, 1, 'weight_reps'), { kg: 35, reps: 10 });
	assert.deepEqual(targetAt(b, done, 2, 'weight_reps'), { kg: 37.5, reps: 8 });
	// Satz 2 dann wieder wie geplant (35 = 32,5 + 2,5) → Differenz bleibt; Satz 2 leichter → gilt der neue Satz
	assert.deepEqual(targetAt(b, [...done, { kg: 32.5, reps: 10 }], 2, 'weight_reps'), { kg: 35, reps: 8 });
	assert.deepEqual(targetAt(b, [{ kg: 27.5, reps: 12 }], 1, 'weight_reps'), { kg: 30, reps: 10 });
});

test('Eigengewicht: nur Wdh je Satz', () => {
	const b = baseOf([{ kg: 0, reps: 12 }, { kg: 0, reps: 9 }], 'bodyweight');
	assert.deepEqual(targetAt(b, [{ kg: 0, reps: 15 }], 1, 'bodyweight'), { kg: 0, reps: 9 });
});

test('Gleiche Sätze brauchen keine Liste, Pyramide schon', () => {
	assert.equal(varies(baseOf([{ kg: 30, reps: 10 }, { kg: 30, reps: 10 }, { kg: 30, reps: 10 }], 'weight_reps'), 0, 2), false);
	assert.equal(varies(baseOf(last, 'weight_reps'), 0, 2), true);
	assert.equal(varies(baseOf(last, 'weight_reps'), 2, 4), false, 'über die Zahl hinaus wie der letzte');
	assert.equal(varies([], 0, 2), false, 'ohne Verlauf');
});

test('Satz 3 direkt: erster mit dem Regler, Rest wie geplant und verschoben', () => {
	const b = baseOf(last, 'weight_reps');
	assert.deepEqual(planRun(b, 0, 2, { kg: 30, reps: 12 }, 'weight_reps'), [{ kg: 30, reps: 12 }, { kg: 32.5, reps: 10 }, { kg: 35, reps: 8 }]);
	assert.deepEqual(planRun(b, 0, 2, { kg: 32.5, reps: 11 }, 'weight_reps'), [{ kg: 32.5, reps: 11 }, { kg: 35, reps: 10 }, { kg: 37.5, reps: 8 }]);
	assert.deepEqual(planRun([], 0, 1, { kg: 30, reps: 12 }, 'weight_reps'), [{ kg: 30, reps: 12 }, { kg: 30, reps: 12 }]);
});

test('Auffälliger Satz (Tippfehler) verschiebt nichts', () => {
	const b = baseOf(last, 'weight_reps');
	assert.equal(shiftOf(b, [{ kg: 425, reps: 12, check: 'jump' }], 'weight_reps'), 0);
	assert.deepEqual(targetAt(b, [{ kg: 0, reps: 12, check: 'nokg' }], 1, 'weight_reps'), { kg: 32.5, reps: 10 });
});

test('Gleiche Gewichte/Wdh: alle wie der Regler', () => {
	const b = baseOf([{ kg: 40, reps: 12 }, { kg: 40, reps: 11 }, { kg: 40, reps: 10 }], 'weight_reps');
	assert.equal(variesKg(b), false);
	assert.deepEqual(planRun(b, 0, 2, { kg: 42.5, reps: 12 }, 'weight_reps'), [{ kg: 42.5, reps: 12 }, { kg: 42.5, reps: 11 }, { kg: 42.5, reps: 10 }]);
	const u = baseOf([{ kg: 40, reps: 12 }, { kg: 40, reps: 12 }], 'weight_reps');
	assert.deepEqual(planRun(u, 0, 1, { kg: 40, reps: 9 }, 'weight_reps'), [{ kg: 40, reps: 9 }, { kg: 40, reps: 9 }]);
});

test('Gegengewicht: Differenz mit Vorzeichen wie erfasst', () => {
	const b = baseOf([{ kg: 30, reps: 10 }, { kg: 25, reps: 8 }], 'assisted');
	assert.equal(shiftOf(b, [{ kg: 27.5, reps: 10 }], 'assisted'), -2.5);
	assert.deepEqual(targetAt(b, [{ kg: 27.5, reps: 10 }], 1, 'assisted'), { kg: 22.5, reps: 8 });
});

test('Hinweis bei Pyramide: Differenz auf Satz 1 statt Wert des schwersten Satzes', () => {
	const b = baseOf(last, 'weight_reps');
	assert.deepEqual(hintForBase({ type: 'up', from: 35, kg: 37.5, reps: 8 }, b), { type: 'up', from: 35, kg: 32.5, reps: 8, per: 2.5 });
	assert.deepEqual(hintForBase({ type: 'hold', from: 35, kg: 35, weeks: 3 }, b), { type: 'hold', from: 35, kg: 30, weeks: 3, per: 0 });
	const flat = { type: 'up', from: 30, kg: 32.5 };
	assert.equal(hintForBase(flat, baseOf([{ kg: 30, reps: 12 }, { kg: 30, reps: 10 }], 'weight_reps')), flat, 'gleiche Gewichte: unverändert');
	assert.equal(hintForBase({ type: 'reps', kg: 35, reps: 13 }, b).kg, 30, 'Wdh-Hinweis: Gewicht von Satz 1');
});

test('Eigener Regler je Item; Einheit eines älteren Stands bringt ihren Eintrag je Übung mit', () => {
	const it = { id: 'a', key: 'bp' };
	assert.equal(inputId({}, it), 'a|bp');
	assert.equal(inputId({ bp: {} }, it), 'bp');
	assert.equal(inputId({ bp: {}, 'a|bp': {} }, it), 'a|bp');
});

test('Dieselbe Übung zweimal: jedes Item bekommt seinen Teil vom letzten Mal, nur wenn die Zahl der Sätze passt', () => {
	const items = [{ id: 'a', key: 'bp', type: 'sets', sets: 2 }, { id: 'x', key: 'row', type: 'sets', sets: 3 }, { id: 'b', key: 'bp', type: 'sets', sets: 1 }];
	const sets = [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 40, reps: 12, type: 'drop' }, { kg: 45, reps: 12 }];
	assert.deepEqual(lastOfItem(sets, items, items[0]), { sets: [sets[0], sets[1]], own: true });
	assert.deepEqual(lastOfItem(sets, items, items[2]), { sets: [sets[3]], own: true });
	assert.deepEqual(lastOfItem(sets.slice(0, 2), items, items[2]), { sets: sets.slice(0, 2), own: false });
	assert.deepEqual(lastOfItem(sets, items.slice(0, 2), items[0]), { sets: [sets[0], sets[1], sets[3]], own: false });
	assert.equal(lastOfItem(sets, [...items, { id: 'z', key: 'bp', type: 'sets', sets: 2, added: true }], items[2]).own, true, 'heute Hinzugefügtes zählt nicht');
	assert.deepEqual(lastOfItem(undefined, items, items[0]), { sets: [], own: false });
});

test('Regler rückt nach „Satz ändern“ und „Löschen“ nach, selbst Eingestelltes bleibt', () => {
	const b = baseOf(last, 'weight_reps'); // 30 × 12 · 32,5 × 10 · 35 × 8
	const one = [{ kg: 30, reps: 12 }];
	assert.deepEqual(followInput(b, one, [{ kg: 32.5, reps: 12 }], { kg: 32.5, reps: 10 }, 'weight_reps'), { kg: 35 });
	assert.deepEqual(followInput(b, one, [], { kg: 32.5, reps: 10 }, 'weight_reps'), { kg: 30, reps: 12 });
	assert.deepEqual(followInput(b, one, [], { kg: 40, reps: 6 }, 'weight_reps'), {}, 'von Hand gestellt');
	assert.deepEqual(followInput(b, one, one, { kg: 30, reps: 12 }, 'weight_reps'), {}, 'nur die Reserve geändert');
	assert.deepEqual(followInput(b, one, [{ kg: 32.5, reps: 12 }], { kg: 30, reps: 10 }, 'weight_reps'), {}, 'bewusst zurückgestellt');
	const three = [...one, { kg: 32.5, reps: 10 }, { kg: 35, reps: 7 }];
	assert.deepEqual(followInput(b, three, three.slice(0, 2), { kg: 35, reps: 7 }, 'weight_reps', true), { reps: 8 }, 'letzten Satz gelöscht: sein Sollwert');
	assert.deepEqual(followInput([{ kg: 60, reps: 8 }], [{ kg: 62.5, reps: 8 }], [], { kg: 62.5, reps: 8 }, 'weight_reps'), {}, 'gewähltes Gewicht bleibt');
	// alle Sätze gleich: der Regler steht auf dem letzten Satz und folgt dessen Korrektur
	const flat = baseOf([{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }], 'weight_reps');
	assert.deepEqual(followInput(flat, [{ kg: 600, reps: 8 }], [{ kg: 60, reps: 8 }], { kg: 600, reps: 8 }, 'weight_reps'), { kg: 60 });
	assert.deepEqual(followInput([], [{ kg: 20, reps: 8 }], [{ kg: 25, reps: 8 }], { kg: 20, reps: 8 }, 'weight_reps'), { kg: 25 }, 'erstes Mal');
	assert.deepEqual(followInput([], [{ kg: 20, reps: 8 }], [], { kg: 20, reps: 8 }, 'weight_reps'), {}, 'ohne Grundlage bleibt er');
	assert.deepEqual(followInput(b, one, [], { kg: 0, reps: 10 }, 'bodyweight'), { reps: 12 });
	assert.deepEqual(followInput([], one, [], { kg: 0, reps: 0 }, 'time'), {});
});
