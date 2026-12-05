import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { FONTS, LIBRARIES, SERVER_LIBRARIES, LICENSE_URLS } from '../../src/lib/licenses.js';

// Lizenzseite /ueber/lizenzen (Freunde-Paket F3): Lizenz je Bibliothek wie im Paket, nichts im Bundle fehlt.
const pkg = (name) => JSON.parse(readFileSync(new URL(`../../node_modules/${name}/package.json`, import.meta.url), 'utf8'));
const app = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const gomod = readFileSync(new URL('../../../backend/go.mod', import.meta.url), 'utf8');

test('Bibliotheken: Lizenz wie in package.json, alle Laufzeit-Abhängigkeiten und Bundle-Bibliotheken genannt', () => {
	for (const l of LIBRARIES.filter((x) => x.npm)) {
		const p = pkg(l.npm);
		const lic = p.license ?? (/MIT License/.test(readFileSync(new URL(`../../node_modules/${l.npm}/LICENSE`, import.meta.url), 'utf8')) ? 'MIT' : undefined);
		assert.equal(lic, l.license, l.npm);
		assert.ok(l.license in LICENSE_URLS, l.license);
	}
	const listed = new Set(LIBRARIES.map((l) => l.npm));
	for (const d of Object.keys(app.dependencies)) assert.ok(listed.has(d), `${d} fehlt`);
	// im Browser-Bundle: Komponenten- und Stil-Bibliotheken aus den devDependencies
	for (const d of ['svelte', '@sveltejs/kit', 'bits-ui', 'clsx', 'tailwind-merge', 'tailwind-variants', '@lucide/svelte', 'tw-animate-css', 'tailwindcss']) assert.ok(listed.has(d), `${d} fehlt`);
	// Laufzeit-Abhängigkeiten von bits-ui
	for (const d of Object.keys(pkg('bits-ui').dependencies)) if (!d.startsWith('@internationalized') && !d.startsWith('@floating-ui')) assert.ok(listed.has(d), `bits-ui → ${d} fehlt`);
});

test('Server: Go-Module aus go.mod, Schriften mit Lizenztext', () => {
	for (const l of SERVER_LIBRARIES) assert.ok(gomod.includes(`\t${l.go} v`), l.go);
	for (const f of FONTS) {
		assert.equal(f.license, 'OFL-1.1');
		if (f.file) {
			const path = new URL(`../../static${f.file}`, import.meta.url);
			assert.ok(existsSync(path), f.file);
			assert.ok(readFileSync(path, 'utf8').includes('SIL OPEN FONT LICENSE'), f.file);
		}
	}
	assert.ok(existsSync(new URL('../../../design/licenses/OFL-barlowcondensed.txt', import.meta.url)));
});
