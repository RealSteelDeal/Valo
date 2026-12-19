import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, firstOpenStep, stepTitle, transitionSeconds, nextOpenStep, pauseLabel, TRANSITION_SEC, BLOCK_CHANGE_SEC, crumbName, sameHint, dosedHint, nextAfterRest, restDue } from '../../src/lib/steps.js';

const blocks = [
	{ id: 'warm', name: 'Aufwärmen', minutes: 10, items: [{ id: 'w', type: 'timer', name: 'Rad' }] },
	{ id: 'prep', name: 'Schulter-Vorbereitung', minutes: 4, items: [{ id: 'p1', type: 'check', name: 'AR' }, { id: 'p2', type: 'check', name: 'PA' }] },
	{ id: 'kraft', name: 'Kraft', minutes: 22, items: [
		{ id: 'a1', type: 'sets', group: 'A', name: 'Beinpresse' },
		{ id: 'a2', type: 'sets', group: 'A', name: 'Latzug, eng' },
		{ id: 'b1', type: 'sets', group: 'B', name: 'Brustpresse' },
		{ id: 'd1', type: 'sets', group: '', name: 'Hyperextension' },
		{ id: 'd2', type: 'sets', group: '', name: 'Plank' }
	] },
	{ id: 'cardio', name: 'Ausdauer', minutes: 28, items: [{ id: 'c', type: 'timer', name: 'Rad' }] }
];

test('Schritte: Timer einzeln, Haken als Block, Supersatz zusammen, Einzelübungen einzeln', () => {
	const st = buildSteps(blocks);
	assert.deepEqual(st.map((x) => [x.kind, x.items.map((i) => i.id).join('+')]), [
		['timer', 'w'], ['check', 'p1+p2'], ['sets', 'a1+a2'], ['sets', 'b1'], ['sets', 'd1'], ['sets', 'd2'], ['timer', 'c']
	]);
	assert.equal(stepTitle(st[2]), 'Beinpresse + Latzug');
	assert.equal(stepTitle(st[1]), 'Schulter-Vorbereitung');
	assert.equal(new Set(st.map((x) => x.id)).size, st.length);
});

test('Erster offener Schritt', () => {
	const st = buildSteps(blocks);
	const done = new Set(['w', 'p1', 'p2', 'a1']);
	assert.equal(firstOpenStep(st, (it) => done.has(it.id)), 2);
	assert.equal(firstOpenStep(st, () => true), st.length - 1);
	assert.equal(firstOpenStep([], () => true), 0);
});

test('Dehnblock und Checkliste: je Block ein Schritt mit Blocknamen', () => {
	const st = buildSteps([
		{ id: 'prep', type: 'check', name: 'Mobilität', minutes: 2, items: [{ id: 'm1', type: 'check', name: 'AR' }] },
		{ id: 'b1', type: 'stretch', name: 'Dehnen', minutes: 5, optional: true, items: [{ id: 's1', type: 'check', name: 'Hüftbeuger' }, { id: 's2', type: 'check', name: 'Wade' }] },
		{ id: 'b2', type: 'stretch', name: 'Dehnen 2', minutes: 1, items: [{ id: 's3', type: 'check', name: 'Gesäß' }] }
	]);
	assert.deepEqual(st.map((x) => [x.kind, x.blockType, x.optional, x.items.length, stepTitle(x)]), [
		['check', 'check', false, 1, 'Mobilität'], ['check', 'stretch', true, 2, 'Dehnen'], ['check', 'stretch', false, 1, 'Dehnen 2']
	]);
});

test('Übergang nach einem fertigen Schritt: Pause der Übung, im Block sonst 60 s, zum nächsten Block mindestens 90 s (G)', () => {
	const st = buildSteps([
		{ id: 'warm', name: 'Aufwärmen', items: [{ id: 'w', type: 'timer', name: 'Rad' }] },
		{ id: 'kraft', name: 'Kraft', items: [
			{ id: 'a1', type: 'sets', group: 'A', name: 'Beinpresse' }, { id: 'a2', type: 'sets', group: 'A', name: 'Latzug', rest: 90 },
			{ id: 'd1', type: 'sets', group: '', name: 'Hyperextension' }, { id: 'd2', type: 'sets', group: '', name: 'Plank', rest: 120 }
		] },
		{ id: 'cardio', name: 'Zone 2', items: [{ id: 'c', type: 'timer', name: 'Rad' }] }
	]);
	assert.equal(TRANSITION_SEC, 60);
	assert.equal(BLOCK_CHANGE_SEC, 90);
	assert.equal(transitionSeconds(st[0], st[1]), 90, 'Cardio → Kraft: Blockwechsel');
	assert.equal(transitionSeconds(st[1], st[2]), 90, 'Supersatz mit Pause 90 → Pause der Übung');
	assert.equal(transitionSeconds(st[2], st[3]), 60, 'ohne Pause im selben Block: 60 s');
	assert.equal(transitionSeconds(st[3], st[4]), 120, 'zum nächsten Block: längere Pause der Übung gilt');
});

test('Nächster offener Schritt: erst danach, sonst davor, alles erledigt -1', () => {
	const st = buildSteps(blocks);
	const done = new Set(['w', 'a1', 'a2']);
	const isDone = (it) => done.has(it.id);
	assert.equal(nextOpenStep(st, 2, isDone), 3);
	assert.equal(nextOpenStep(st, 0, isDone), 1);
	for (const id of ['b1', 'd1', 'd2', 'c']) done.add(id);
	assert.equal(nextOpenStep(st, 6, isDone), 1, 'davor noch offen: Checkliste');
	assert.equal(nextOpenStep(st, 1, isDone), -1, 'nur der eigene Schritt offen');
	done.add('p1'); done.add('p2');
	assert.equal(nextOpenStep(st, 1, isDone), -1);
});

test('Pausen-Text: Sekunden bis 2 min, danach Minuten', () => {
	assert.deepEqual([0, 45, 90, 119, 120, 150, 180, -5, 'x'].map(pauseLabel), ['0\u00a0s', '45\u00a0s', '90\u00a0s', '119\u00a0s', '2\u00a0min', '2:30\u00a0min', '3\u00a0min', '0\u00a0s', '0\u00a0s']);
});

test('Dubletten im Schritt: Bereichsname nur, wenn er nicht schon im Titel steht', () => {
	assert.equal(crumbName({ blockName: 'Aufwärmen' }, 'Aufwärmen'), '');
	assert.equal(crumbName({ blockName: 'Ausdauer' }, 'Ausdauer · 2'), ''); // weiteres Gerät
	assert.equal(crumbName({ blockName: 'Kraft' }, 'Beinpresse + Latzug'), 'Kraft');
	assert.equal(crumbName({ blockName: '' }, 'Beinpresse'), '');
});

test('Dubletten im Schritt: fast gleicher Übungshinweis unter dem Blockhinweis entfällt', () => {
	// Standardvorlage: Block „Aufwärmen“ und Übung „warm“
	assert.equal(sameHint('Puls langsam hochfahren, locker bleiben.', 'Aufwärmen, Puls langsam hochfahren'), true);
	assert.equal(sameHint('Zone 2, gleichmäßiges Tempo.', 'Zone 2: Du kannst noch in ganzen Sätzen reden'), false); // Sprechtest bleibt
	assert.equal(sameHint('Alles am Kabelzug, sehr leichtes Gewicht.', 'Ellbogen am Körper, nach außen drehen'), false);
	assert.equal(sameHint('Locker bleiben', 'Locker bleiben'), true);
	assert.equal(sameHint('', 'Locker bleiben'), false);
	assert.equal(sameHint('Locker bleiben', ''), false);
	assert.equal(sameHint('Puls langsam hochfahren', 'Puls ruhig halten, aufrecht sitzen'), false); // ein gemeinsames Wort reicht nicht
	assert.equal(sameHint('Locker bleiben, Puls langsam hochfahren', 'Locker'), true); // ganz enthalten
	// Füllwörter zählen nicht: Hinweise, die etwas anderes sagen, bleiben stehen
	assert.equal(sameHint('Nur die Arme bewegen, Rumpf ruhig', 'Nur die Beine bewegen'), false);
	assert.equal(sameHint('Mit der Hüfte führen', 'Mit der Ferse'), false);
	assert.equal(sameHint('Mit der Hüfte führen', 'Mit der Hüfte'), true); // Inhaltswort ganz enthalten
	assert.equal(sameHint('Nur die Arme', 'Nur die'), false); // nur Füllwörter
});

test('nextAfterRest: Einzelübung bleibt nach der Satzpause selbst dran, Supersatz wechselt zum Partner (A16)', () => {
	const items = [
		{ id: 'a', block: 'k', group: '', name: 'Bankdrücken' },
		{ id: 'b', block: 'k', group: '', name: 'Latzug' },
		{ id: 'c', block: 'k', group: 'A', name: 'Beinpresse' },
		{ id: 'd', block: 'k', group: 'A', name: 'Rudern' }
	];
	const done = new Set();
	const isDone = (x) => done.has(x.id);
	assert.equal(nextAfterRest(items, items[0], isDone).name, 'Bankdrücken');
	assert.equal(nextAfterRest(items, items[3], isDone).name, 'Beinpresse', 'Pause am letzten der Gruppe: erste offene der Gruppe');
	done.add('c');
	assert.equal(nextAfterRest(items, items[3], isDone).name, 'Rudern');
	done.add('a');
	assert.equal(nextAfterRest(items, items[0], isDone).name, 'Latzug', 'fertige Einzelübung: nächste offene');
});

test('restDue: Supersatz mit ungleicher Satzzahl hat auch vor der letzten Runde des Partners eine Pause (A19)', () => {
	const bp = { id: 'a', block: 'k', group: 'A', sets: 4, rest: 0, name: 'Beinpresse' };
	const lz = { id: 'b', block: 'k', group: 'A', sets: 3, rest: 90, name: 'Latzug' };
	const items = [bp, lz];
	const done = { a: 3, b: 3 }; // nach Latzug Satz 3, Beinpresse Satz 4 offen
	const isDone = (x) => done[x.id] >= x.sets;
	assert.equal(restDue(items, lz, 3, isDone), true);
	assert.equal(nextAfterRest(items, lz, isDone).name, 'Beinpresse');
	// Partner fertig: keine Satzpause mehr
	done.a = 4;
	assert.equal(restDue(items, lz, 3, isDone), false);
	// ohne Pause am Item nie, Einzelübung nur mit offenen Sätzen
	assert.equal(restDue(items, bp, 3, isDone), false);
	const solo = { id: 'c', block: 'k', group: '', sets: 3, rest: 60 };
	assert.equal(restDue([solo], solo, 2, () => false), true);
	assert.equal(restDue([solo], solo, 3, () => true), false);
});

test('Checkliste: Dosis des Hinweises nur einmal, „je Seite“ an die Planzeile (B25)', () => {
	assert.deepEqual(dosedHint('1 × 15', '1 × 15 je Seite, Kabel auf Ellbogenhöhe, Ellbogen am Körper'), { side: true, hint: 'Kabel auf Ellbogenhöhe, Ellbogen am Körper' });
	assert.deepEqual(dosedHint('1 × 15', '1 × 15, beide Kabel auf Brusthöhe, Griffe gekreuzt'), { side: false, hint: 'Beide Kabel auf Brusthöhe, Griffe gekreuzt' });
	assert.deepEqual(dosedHint('2 × 15', '1 × 15, Seil auf Stirnhöhe'), { side: false, hint: '1 × 15, Seil auf Stirnhöhe' }, 'andere Dosis bleibt stehen');
	assert.deepEqual(dosedHint('1 × 15', '1 × 150 Kabel'), { side: false, hint: '1 × 150 Kabel' }, 'nur ganze Zahl');
	assert.deepEqual(dosedHint('1 × 15', 'Seil auf Stirnhöhe'), { side: false, hint: 'Seil auf Stirnhöhe' });
});

test('nextOpenStep: zurückgestellte Kraftübung kommt am Ende wieder, offenes Aufwärmen nicht (L-E20)', () => {
	const st = buildSteps([
		{ id: 'warm', items: [{ id: 'w', type: 'timer', block: 'warm', cardio: { role: 'warm' } }] },
		{ id: 'kraft', items: [{ id: 'a', type: 'sets', sets: 3 }, { id: 'b', type: 'sets', sets: 3 }] },
		{ id: 'cardio', items: [{ id: 'c', type: 'timer', block: 'cardio', cardio: { role: 'main', zone2: true } }] }
	]);
	const open = new Set(['w', 'a']);
	const isDone = (it) => !open.has(it.id);
	assert.equal(nextOpenStep(st, 3, isDone), 1, 'Kraftübung „Später“ kommt wieder');
	open.delete('a');
	assert.equal(nextOpenStep(st, 3, isDone), -1, 'Aufwärmen gilt als nicht gemacht');
	assert.equal(nextOpenStep(st, 0, () => false), 1, 'nach vorne unverändert');
});
