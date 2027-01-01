// Ungenutzte Stile: svelte-check meldet sie nur, solange der Compiler alle Klassen einer Datei kennt. Ein zusammengesetzter
// Name (`class="x--{ton}"`) könnte auf jeden Selektor passen und schaltet die Meldung für die ganze Datei still ab
// (1. 1. 2027, `einheit/+page.svelte`). Große Dateien nehmen deshalb feste Namen mit `class:`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { compile } from 'svelte/compiler';

const SRC = new URL('../../src', import.meta.url).pathname;
const LARGE = 400; // Zeilen; kleinere Dateien überblickt man ohne die Meldung
const files = readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.svelte')).map((f) => join(SRC, f));

function reportsUnused(file) {
	const src = readFileSync(file, 'utf8');
	const at = src.lastIndexOf('<style');
	if (at < 0) return true;
	const start = src.indexOf('>', at) + 1;
	const probe = `${src.slice(0, start)}.tl-probe-unused { color: red; }${src.slice(start)}`;
	return compile(probe, { filename: file }).warnings.some((w) => w.code === 'css_unused_selector' && w.message.includes('tl-probe-unused'));
}

test('Große Komponenten melden ungenutzte Stile', () => {
	const large = files.filter((f) => readFileSync(f, 'utf8').split('\n').length >= LARGE);
	assert.ok(large.some((f) => f.endsWith('einheit/+page.svelte')));
	assert.deepEqual(large.filter((f) => !reportsUnused(f)).map((f) => relative(SRC, f)), []);
});
