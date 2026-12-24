// `.svelte.js`-Module (Runes) für node:test laden: mit dem Svelte-Compiler übersetzen und aus einer Datei in
// node_modules/.cache importieren (Code-Review 23. 12. 2026, TEST-08). Relative Importe zeigen danach auf die Quelle,
// weitere `.svelte.js` werden ebenso übersetzt.
import { compileModule } from 'svelte/compiler';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const OUT = fileURLToPath(new URL('../../node_modules/.cache/svelte-modules/', import.meta.url));
const done = new Map();

function build(file) {
	if (done.has(file)) return done.get(file);
	const src = readFileSync(file, 'utf8');
	const out = path.join(OUT, `${path.basename(file, '.js')}-${createHash('sha1').update(file + src).digest('hex').slice(0, 10)}.mjs`);
	done.set(file, out);
	let code = compileModule(src, { filename: file, generate: 'client', dev: false }).js.code;
	code = code.replace(/(from\s+|import\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]+)\2/g, (all, lead, q, rel) => {
		const target = path.resolve(path.dirname(file), rel);
		const url = target.endsWith('.svelte.js') ? pathToFileURL(build(target)).href : pathToFileURL(target).href;
		return `${lead}${q}${url}${q}`;
	});
	mkdirSync(OUT, { recursive: true });
	// Erst daneben schreiben, dann umbenennen: `node --test` startet je Testdatei einen Prozess, zwei könnten dieselbe
	// Datei gleichzeitig schreiben und der andere sie halb geschrieben laden.
	const tmp = `${out}.${process.pid}.tmp`;
	writeFileSync(tmp, code);
	renameSync(tmp, out);
	return out;
}

/** → das geladene Modul; `query` erzwingt eine frische Instanz (eigener Zustand je Test). */
export async function loadSvelteModule(url, query = '') {
	const out = build(fileURLToPath(url));
	return import(pathToFileURL(out).href + (query ? `?${query}` : ''));
}
