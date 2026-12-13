import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { nextIndex } from '../../src/lib/radioGroup.js';

// Prüfung B2 (13. 12. 2026): Auswahlgruppen per Pfeiltaste, ein Tab-Stopp je Gruppe.
test('nextIndex: Pfeile im Kreis, Pos1/Ende, andere Tasten nicht', () => {
	assert.equal(nextIndex('ArrowRight', 0, 3), 1);
	assert.equal(nextIndex('ArrowDown', 2, 3), 0);
	assert.equal(nextIndex('ArrowLeft', 0, 3), 2);
	assert.equal(nextIndex('ArrowUp', 1, 3), 0);
	assert.equal(nextIndex('Home', 2, 3), 0);
	assert.equal(nextIndex('End', 0, 3), 2);
	assert.equal(nextIndex('Enter', 0, 3), -1);
	assert.equal(nextIndex('ArrowRight', 0, 0), -1);
});

const files = (dir) => readdirSync(dir).flatMap((n) => {
	const p = join(dir, n);
	return statSync(p).isDirectory() ? files(p) : p.endsWith('.svelte') ? [p] : [];
});

test('jede radiogroup hat Tastatur (use:radioGroup, außer Segment und ThemePicker mit eigener)', () => {
	const own = /(Segment|ThemePicker)\.svelte$/;
	const missing = [];
	for (const f of files(new URL('../../src', import.meta.url).pathname)) {
		if (own.test(f) || f.includes('components/ui')) continue;
		for (const m of readFileSync(f, 'utf8').matchAll(/<[a-z]+[^>]*role="radiogroup"[^>]*>/g)) if (!m[0].includes('use:radioGroup')) missing.push(`${f}: ${m[0].slice(0, 80)}`);
	}
	assert.deepEqual(missing, []);
});
