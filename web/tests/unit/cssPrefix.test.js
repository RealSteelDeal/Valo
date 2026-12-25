import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// Seit Vite 8 verkleinert Lightning CSS die Stile. Steht `backdrop-filter` vor `-webkit-backdrop-filter`,
// bleibt im Build nur die Form mit Präfix: Chrome und Firefox zeigen dann kein Milchglas mehr.
// Erst die Form mit Präfix, dann die ohne (so bleiben beide erhalten).
const SRC = new URL('../../src', import.meta.url).pathname;
const files = readdirSync(SRC, { recursive: true })
	.filter((f) => /\.(svelte|css)$/.test(f) && !f.endsWith('tokens.css'))
	.map((f) => join(SRC, f));

test('backdrop-filter: Form mit -webkit- steht vor der ohne Präfix', () => {
	const bad = [];
	let pairs = 0;
	for (const f of files) {
		readFileSync(f, 'utf8')
			.split('\n')
			.forEach((line, i) => {
				for (const block of line.split(/[{}]/)) {
					const plain = block.search(/(?<![-\w])backdrop-filter\s*:/);
					const prefixed = block.indexOf('-webkit-backdrop-filter');
					if (plain < 0 && prefixed < 0) continue;
					pairs++;
					if (plain < 0 || prefixed < 0 || prefixed > plain) bad.push(`${relative(SRC, f)}:${i + 1}`);
				}
			});
	}
	assert.ok(pairs >= 15, `nur ${pairs} Stellen gefunden, Suchmuster prüfen`);
	assert.deepEqual(bad, []);
});
