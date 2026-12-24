import '../helpers/tz.js';
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import { routineLabel } from '../../src/lib/routineName.js';
import assert from 'node:assert/strict';
import {
	selectable, isChecked, allRows, selectedRows, splitRows, opOf, goalLine, groupForSave, previewOf, applyLabel,
	outcomeLine, doneText, waiting, dataLines, rowTitle, topRow, VISIBLE_ROWS
} from '../../src/lib/planupdateView.js';
import { planEntry as entryOf, hasOwnKraft, isOwnRoutine, updateCount, UPDATE_PATH, SUGGEST_PATH } from '../../src/lib/planentry.js';
import { planUpdate } from '../../src/lib/planupdate.js';
import { planEntry } from '../../src/lib/notify.js';
import { goalFromPlan } from '../../src/lib/goal.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';

beforeEach(() => localStorage.clear());

const seed = loadSeed();
const exercises = seed.exercises;
const row = (signal, extra = {}) => ({ key: `${signal}:r1:${extra.id || 'i'}`, signal, routineId: 'r1', label: 'Kürzen', title: signal, reason: '', edits: [{ type: 'sets', blockId: 'kraft', itemId: 'i', from: 3, to: 2 }], checked: false, ...extra });

function migrated() {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: [{ phase: 'b', from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.filter((t) => t.user === 'u1');
}

test('Auswahl: nur Zeilen mit Änderung, Vorauswahl aus planUpdate, eigene Wahl geht vor', () => {
	const pre = row('S2', { checked: true });
	const off = row('S7', { id: 'b' });
	const hint = row('S14', { id: 'h', edits: [], checked: false });
	assert.equal(selectable(hint), false);
	assert.equal(isChecked(pre), true);
	assert.equal(isChecked(off), false);
	assert.equal(isChecked(pre, { [pre.key]: false }), false);
	assert.equal(isChecked(off, { [off.key]: true }), true);
	assert.equal(isChecked(hint, { [hint.key]: true }), false, 'Hinweis ohne Änderung nie angehakt');
	const result = { routines: [{ id: 'r1', name: 'A', changes: [pre, off, hint] }], week: [row('S24', { key: 'S24:w:soll:3', routineId: null, edits: [{ type: 'dayOptional', day: 3, routine: 'm', from: true, to: false }] })] };
	assert.equal(allRows(result).length, 4);
	assert.deepEqual(selectedRows(result, {}).map((x) => x.key), [pre.key]);
	assert.deepEqual(selectedRows(result, { 'S24:w:soll:3': true }).map((x) => x.key), [pre.key, 'S24:w:soll:3']);
	const g = groupForSave(result, { [off.key]: true, 'S24:w:soll:3': true });
	assert.deepEqual(g.routines, [{ id: 'r1', name: 'A', changes: [pre, off] }]);
	assert.deepEqual(g.week.map((x) => x.key), ['S24:w:soll:3']);
	assert.deepEqual(groupForSave(result, { [pre.key]: false }).routines, [], 'Routine ohne Auswahl fällt weg');
});

test('Sichtbar: höchstens 3 Zeilen, Sicherheit (S1–S3) nie unter „Weitere“', () => {
	const rows = ['S7', 'S7', 'S12', 'S17', 'S1', 'S3', 'S10'].map((s, i) => row(s, { id: `x${i}` }));
	const { shown, more } = splitRows(rows);
	assert.equal(VISIBLE_ROWS, 3);
	assert.deepEqual(shown.map((x) => x.signal), ['S1', 'S3', 'S7']);
	assert.deepEqual(more.map((x) => x.signal), ['S7', 'S12', 'S17', 'S10']);
	assert.deepEqual(splitRows(rows.slice(0, 2)).more, []);
	// Sicherheit (auch als reiner Hinweis) zuerst, dann Änderungen vor reinen Hinweisen
	const mixed = [row('S14', { id: 'h1', edits: [] }), row('S14', { id: 'h2', edits: [] }), row('S14', { id: 'h3', edits: [] }), row('S24', { id: 'w' }), row('S3', { id: 's', edits: [] })];
	const m = splitRows(mixed);
	assert.deepEqual(m.shown.map((x) => x.key), ['S3:r1:s', 'S24:r1:w', 'S14:r1:h1']);
	assert.deepEqual(m.more.map((x) => x.key), ['S14:r1:h2', 'S14:r1:h3']);
	// Mehrere Sicherheitshinweise ohne Änderung bleiben vor Kürzen, Mehr und Hinzu; mit Änderung nur innerhalb der Kategorie vorn
	const safety = [
		row('S4', { id: 'k', cat: 'plan' }),
		row('S8', { id: 'w', cat: 'plan' }),
		row('S18', { id: 'h', cat: 'leistung', edits: [] }),
		row('S17', { id: 'p', cat: 'plan' }),
		row('S10', { id: 't', cat: 'leistung' }),
		row('S1', { id: 'a', cat: 'sicherheit', edits: [] }),
		row('S3', { id: 'b', cat: 'sicherheit', edits: [] })
	];
	const sf = splitRows(safety);
	assert.deepEqual(sf.shown.map((x) => x.signal), ['S1', 'S3', 'S4']);
	assert.deepEqual(sf.more.map((x) => x.signal), ['S8', 'S17', 'S10', 'S18']);
});

test('Art der Zeile: weg, mehr, ändern, Hinweis', () => {
	assert.equal(opOf(row('S13', { edits: [{ type: 'remove', blockId: 'kraft', itemId: 'i', from: 'bi' }] })), 'remove');
	assert.equal(opOf(row('S9', { edits: [{ type: 'removeBlock', blockId: 'b1', blockType: 'stretch' }] })), 'remove');
	assert.equal(opOf(row('S17', { edits: [{ type: 'sets', from: 1, to: 2 }] })), 'add');
	assert.equal(opOf(row('S8', { edits: [{ type: 'minutes', from: 20, to: 25 }] })), 'add');
	assert.equal(opOf(row('S24', { edits: [{ type: 'dayOptional', from: true, to: false }] })), 'add');
	assert.equal(opOf(row('S4', { edits: [{ type: 'dayOptional', from: false, to: true }] })), 'change');
	assert.equal(opOf(row('S7', { edits: [{ type: 'sets', from: 3, to: 2 }] })), 'change');
	assert.equal(opOf(row('S1', { edits: [{ type: 'swap', from: 'a', to: 'b' }] })), 'change');
	assert.equal(opOf(row('S14', { edits: [] })), 'hint');
});

test('Soll-Zeile nennt Kraft und Ausdauer vorher → nachher', () => {
	assert.equal(goalLine(row('S4', { goal: { before: { kraft: 3, zone2: 60 }, after: { kraft: 2, zone2: 40 } } })), 'Soll: Kraft 3 → 2 · Ausdauer 60 → 40\u00a0min');
	assert.equal(goalLine(row('S24', { goal: { before: { kraft: 2, zone2: 40 }, after: { kraft: 1, zone2: 70 } } })), 'Soll: Kraft 2 → 1 · Ausdauer 40 → 70\u00a0min');
	assert.equal(goalLine(row('S7')), '');
});

test('Vorschau: angehakte Änderungen auf Routinen und Woche, ohne die Eingaben zu ändern', () => {
	const own = migrated();
	const kraftR = own.find((t) => t.kind === 'kraft');
	const ausdauerR = own.find((t) => t.kind === 'ausdauer');
	const plan = [planEntry(1, '16:00', kraftR, false), planEntry(3, '08:00', ausdauerR, true), planEntry(5, '16:00', kraftR, false)];
	const it = kraftR.blocks.find((b) => b.type === 'sets').items[0];
	const rows = [
		{ key: 'S17:x', signal: 'S17', routineId: kraftR.id, edits: [{ type: 'sets', blockId: 'kraft', itemId: it.id, from: Number(it.sets), to: Number(it.sets) + 1 }] },
		{ key: 'S24:w:soll:3', signal: 'S24', routineId: null, edits: [{ type: 'dayOptional', day: 3, routine: ausdauerR.id, from: true, to: false }] },
		{ key: 'S14:w:brust', signal: 'S14', routineId: null, edits: [] }
	];
	const before = JSON.stringify({ own, plan });
	const p = previewOf({ list: own, plan, exercises }, rows);
	assert.equal(JSON.stringify({ own, plan }), before, 'rein');
	const next = p.list.find((r) => r.id === kraftR.id).blocks.find((b) => b.type === 'sets').items[0];
	assert.equal(Number(next.sets), Number(it.sets) + 1);
	assert.equal(next.id, it.id);
	assert.equal(p.plan.find((e) => e.day === 3).optional, false);
	assert.ok(goalFromPlan(p.plan, p.list, { phaseKey: 'b', exercises }).zone2 > goalFromPlan(plan, own, { phaseKey: 'b', exercises }).zone2);
	assert.deepEqual(previewOf({ list: own, plan, exercises }, []), { list: own, plan });
});

test('Texte: Knopf, Ergebnis je Routine, Teilfehler, Rückgängig-Hinweis', () => {
	assert.equal(applyLabel(0), 'Änderungen übernehmen', 'L-S14: Handlung statt Zustand, gesperrt');
	assert.equal(applyLabel(1), '1 Änderung übernehmen');
	assert.equal(applyLabel(3), '3 Änderungen übernehmen');
	assert.deepEqual(outcomeLine({ name: 'Kraft A', ok: true, stale: [], rejected: [] }), { ok: true, text: 'Kraft A: übernommen', retry: false, recheck: false });
	assert.deepEqual(outcomeLine({ name: 'Kraft A', ok: true, stale: ['a'], rejected: ['b', 'c'] }), { ok: true, text: 'Kraft A: übernommen · 1 Vorschlag veraltet · 2 Vorschläge nicht möglich', retry: false, recheck: true });
	assert.deepEqual(outcomeLine({ name: 'Kraft B', ok: false, reason: 'error', net: true }), { ok: false, text: 'Kraft B: Keine Verbindung – nicht gespeichert. Mit Netz noch einmal versuchen.', retry: true, recheck: false });
	assert.equal(outcomeLine({ name: 'Kraft B', ok: false, reason: 'error', net: false, message: 'Wartung' }).text, 'Kraft B: Nicht gespeichert. Wartung.');
	assert.equal(outcomeLine({ name: 'Kraft B', ok: false, reason: 'changed' }).text, 'Kraft B: Inzwischen geändert – bitte neu prüfen.');
	assert.equal(outcomeLine({ name: 'Kraft B', ok: false, reason: 'changed' }).recheck, true);
	assert.equal(outcomeLine({ name: 'Kraft B', ok: false, reason: 'draft' }).recheck, false);
	assert.match(outcomeLine({ name: 'Wochenplan', ok: false, reason: 'stale' }).text, /^Wochenplan: Vorschläge passen nicht mehr/);
	for (const reason of ['draft', 'changed', 'stale', 'rejected', 'invalid']) assert.equal(outcomeLine({ name: 'X', ok: false, reason }).retry, false);
	assert.equal(doneText({ applied: 3, failed: 0 }), '3 Änderungen übernommen');
	assert.equal(doneText({ applied: 1, failed: 1 }), '1 Änderung übernommen, 1 Teil nicht');
	assert.equal(doneText({ applied: 0, failed: 2 }), 'Nichts übernommen');
});

test('Wartende Routinen und „Was die App ausgewertet hat“ aus dem echten Ergebnis', () => {
	const own = migrated();
	const kraftR = own.find((t) => t.kind === 'kraft');
	const ausdauerR = own.find((t) => t.kind === 'ausdauer');
	const plan = [planEntry(1, '16:00', kraftR, false), planEntry(3, '08:00', ausdauerR, true)];
	const entry = { id: 'e1', started: new Date(2026, 10, 23, 16).toISOString(), kind: 'kraft', template: kraftR.id, duration: 60, sets: [], cardio: [], planTrace: null, prepDone: [] };
	const res = planUpdate({ list: own, exercises, coach: {}, goalLog: [], plan, entries: [entry], tips: {}, now: new Date(2026, 11, 2, 12), legacy: false, profile: {}, phaseKey: 'b' });
	assert.deepEqual(waiting(res).map((w) => [w.name, w.missing]).sort(), [[routineLabel(kraftR.name), 3], [routineLabel(ausdauerR.name), 3]].sort());
	const lines = dataLines(res);
	assert.ok(lines.includes(`${routineLabel(kraftR.name)}: 1 Einheit, davon 0 seit der letzten Änderung der Routine`));
	assert.ok(lines.some((l) => l.startsWith('1 Einheit ohne Angaben zum Ablauf (nachgetragen oder mit einer älteren App-Version)')));
	assert.ok(!lines.some((l) => /Plan-Spur|Item/.test(l)));
	assert.ok(!lines.some((l) => l.includes('vor der letzten Änderung einer Routine')));
});

// ---------- Einstiege (U5) ----------

test('Verzweigung: mit eigener Kraft-Routine in den Abgleich (mit Herkunft), sonst Planvorschlag; archiviert, fremd, Format 1 zählen nicht', () => {
	const own = migrated();
	const kraft = own.find((r) => r.kind === 'kraft');
	const ausdauer = own.find((r) => r.kind === 'ausdauer');
	assert.ok(hasOwnKraft(own));
	assert.deepEqual(entryOf(own), { mode: 'update', href: UPDATE_PATH, label: 'Plan aktualisieren' });
	assert.deepEqual(entryOf(own, { from: 'soll' }), { mode: 'update', href: '/plan/aktualisieren?von=soll', label: 'Plan aktualisieren' });
	for (const list of [[], [ausdauer], [{ ...kraft, archived: true }], [{ ...kraft, user: '' }], [{ ...kraft, format: 0 }], seed.templates.filter((t) => !t.user), null]) {
		assert.deepEqual(entryOf(list), { mode: 'suggest', href: SUGGEST_PATH, label: 'Plan neu vorschlagen' });
	}
	assert.ok(isOwnRoutine(kraft));
});

test('Anzahl für den Einstieg: nur Zeilen mit Änderung, reine Hinweise zählen nicht (Prüfung 14. 12., S16)', () => {
	assert.equal(updateCount(null), 0);
	assert.equal(updateCount({ routines: [], week: [] }), 0);
	const result = { routines: [{ id: 'r1', changes: [row('S7'), row('S14', { edits: [] })] }, { id: 'r2', changes: [] }], week: [row('S24', { routineId: null })] };
	assert.equal(updateCount(result), 2);
	// echte Daten: Standardplan ohne Einheiten → nur die Rumpf-Lücke (S25)
	const own = migrated();
	const kraft = own.find((r) => r.kind === 'kraft');
	const ausdauer = own.find((r) => r.kind === 'ausdauer');
	const plan = [planEntry(1, '16:00', kraft, false), planEntry(3, '08:00', ausdauer, true), planEntry(5, '16:00', kraft, false)];
	const res = planUpdate({ list: own, exercises, coach: {}, goalLog: [], plan, entries: [], tips: {}, now: new Date(2026, 11, 2, 12), legacy: false, profile: {}, phaseKey: 'b' });
	assert.equal(updateCount(res), 1);
	assert.equal(opOf(topRow(res)), 'add');
});

test('Zeilen außerhalb der Routinenkarte tragen den Routinennamen; Vorschau-Zeile wie auf der Seite', () => {
	const names = { r1: 'Ganzkörper A' };
	assert.equal(rowTitle(row('S17', { title: 'Bankdrücken: 1 → 2 Sätze' }), names), 'Ganzkörper A: Bankdrücken: 1 → 2 Sätze');
	assert.equal(rowTitle(row('S4', { title: 'Ganzkörper A am Freitag als Bonus' }), names), 'Ganzkörper A am Freitag als Bonus', 'Name schon im Titel');
	assert.equal(rowTitle(row('S24', { routineId: null, title: 'Mittwoch · Ausdauer zählt zum Soll' }), names), 'Mittwoch · Ausdauer zählt zum Soll');
	assert.equal(rowTitle(row('S17', { title: 'X' })), 'X', 'ohne Namen (in der Karte) unverändert');
	const hint = row('S3', { edits: [], cat: 'sicherheit', title: 'Schulter' });
	const plan = row('S7', { cat: 'plan' });
	assert.equal(topRow({ routines: [{ id: 'r1', changes: [plan] }], week: [hint] }), hint, 'Sicherheit zuerst, auch als Hinweis');
	assert.equal(topRow({ routines: [], week: [] }), null);
	assert.equal(opOf({ edits: [{ type: 'add', blockId: 'kraft', item: { id: 'i', exercise: 'plk' } }] }), 'add');
});

test('Herkunft nach vorn (`first`): nach der Sicherheit, vor übernehmbaren Plan-Zeilen, und nie unter „Weitere“', () => {
	// Einstieg über den Tipp „Weniger Sätze als geplant“: S14 (Hinweis, plan) steht sonst hinter S4/S24 (wählbar)
	const week = [
		row('S4', { id: 'bonus', cat: 'plan' }),
		row('S24', { id: 'soll', cat: 'plan' }),
		row('S5', { id: 'tag', cat: 'plan' }),
		row('S14', { id: 'ruecken', cat: 'plan', edits: [] }),
		row('S14', { id: 'brust', cat: 'plan', edits: [] }),
		row('S3', { id: 'sch', cat: 'sicherheit', edits: [] })
	];
	const plain = splitRows(week);
	assert.deepEqual(plain.more.map((x) => x.key), ['S5:r1:tag', 'S14:r1:ruecken', 'S14:r1:brust'], 'ohne Herkunft: S14 hinten');
	const f = splitRows(week, VISIBLE_ROWS, 'S14');
	assert.deepEqual(f.shown.map((x) => x.key), ['S3:r1:sch', 'S14:r1:ruecken', 'S14:r1:brust']);
	assert.deepEqual(f.more.map((x) => x.key), ['S4:r1:bonus', 'S24:r1:soll', 'S5:r1:tag']);
	// mehr S14-Zeilen als `limit`: alle bleiben sichtbar
	const many = ['a', 'b', 'c', 'd'].map((id) => row('S14', { id, edits: [] }));
	const mf = splitRows([row('S24', { id: 'x' }), ...many], VISIBLE_ROWS, 'S14');
	assert.deepEqual(mf.shown.map((x) => x.signal), ['S14', 'S14', 'S14', 'S14']);
	assert.deepEqual(mf.more.map((x) => x.key), ['S24:r1:x']);
	assert.deepEqual(splitRows(week, VISIBLE_ROWS, 'S99'), plain, 'unbekanntes Signal ändert nichts');
});
