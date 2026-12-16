import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeApp, runMigration, loadSeed } from '../helpers/seed.js';

const OLD = 'Supersätze: beide Übungen direkt nacheinander, dann die Pause, dann die nächste Runde.';
const NEW = 'Beide Übungen direkt hintereinander, dann Pause.';

test('L-T03: Supersatz-Hinweis kürzer, ohne Pfeilkette; nur unveränderte Texte, down zurück', () => {
	const seed = loadSeed();
	const hints = seed.templates.flatMap((t) => (typeof t.blocks === 'string' ? JSON.parse(t.blocks) : t.blocks)).map((b) => b.hint).filter(Boolean);
	assert.ok(hints.includes(NEW));
	assert.ok(!hints.includes(OLD));
	assert.ok(hints.every((h) => !h.includes('→')));
	const out = { templates: [{ id: 't1', blocks: JSON.stringify([{ id: 'a', hint: OLD }, { id: 'b', hint: 'Eigener Text' }]) }], exercises: [] };
	const app = fakeApp(out);
	runMigration('1798732803_texts_supersatz.js', app);
	const after = JSON.parse(typeof out.templates[0].blocks === 'string' ? out.templates[0].blocks : JSON.stringify(out.templates[0].blocks));
	assert.deepEqual(after.map((b) => b.hint), [NEW, 'Eigener Text']);
	runMigration('1798732803_texts_supersatz.js', app, { down: true });
	const back = typeof out.templates[0].blocks === 'string' ? JSON.parse(out.templates[0].blocks) : out.templates[0].blocks;
	assert.equal(back[0].hint, OLD);
});
