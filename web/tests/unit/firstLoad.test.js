import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// Erstaufruf (29. 12. 2026): Was Layout und Startseite fest importieren, lädt jeder erste Besuch mit. Große Module, die
// nur Unterseiten brauchen, dürfen dort nicht über einen Umweg landen (ein Import für eine kleine Funktion genügt).
const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
const resolve = (from, spec) => {
	const base = spec.startsWith('$lib/') ? join(SRC, 'lib', spec.slice(5)) : spec.startsWith('.') ? join(dirname(from), spec) : null;
	if (!base || /\.css$/.test(base)) return null;
	// TypeScript-Schreibweise: „index.js“ meint hier „index.ts“
	const file = [base, base.replace(/\.js$/, '.ts'), `${base}.js`, `${base}.ts`, `${base}/index.js`, `${base}/index.ts`].find((f) => /\.(js|ts|svelte)$/.test(f) && existsSync(f));
	assert.ok(file, `${relative(SRC, from)}: Import ${spec} nicht gefunden`);
	return file;
};
// feste Importe und Re-Exporte; `import('…')` lädt erst bei Bedarf und zählt nicht
const imports = (code) => [...code.matchAll(/^\s*(?:import|export)\s(?:[^'";]*?\sfrom\s)?\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);

function reach(entries) {
	const via = new Map(entries.map((f) => [join(SRC, f), null]));
	for (const file of via.keys()) {
		for (const spec of imports(readFileSync(file, 'utf8'))) {
			const to = resolve(file, spec);
			if (to && !via.has(to)) via.set(to, file);
		}
	}
	return via;
}

test('Erstaufruf: Planregeln und Datenschutztexte laden nicht mit der Startseite', () => {
	const via = reach(['hooks.client.js', 'routes/+layout.js', 'routes/+layout.svelte', 'routes/+error.svelte', 'routes/+page.svelte']);
	// Gegenprobe: die Suche folgt Importen wirklich
	for (const f of ['lib/planActions.js', 'lib/planApply.js', 'lib/ReportSheet.svelte', 'lib/about.js', 'lib/components/ui/button/button.svelte']) assert.ok(via.has(join(SRC, f)), `${f} gehört zum Erstaufruf`);
	assert.ok(via.size > 100, `${via.size} Dateien`);
	for (const f of ['lib/planupdate.js', 'lib/suggest.js', 'lib/plancheck.js', 'lib/privacy.js', 'lib/ForgotSheet.svelte']) {
		const chain = [];
		for (let x = join(SRC, f); x && via.has(x); x = via.get(x)) chain.push(relative(SRC, x));
		assert.deepEqual(chain, [], `${f} landet im Erstaufruf`);
	}
});
