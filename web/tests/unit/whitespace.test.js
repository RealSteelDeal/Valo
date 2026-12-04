import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'svelte/compiler';

// Svelte 5 entfernt Leerraum am Anfang und Ende eines Blocks bzw. Elements. Steht davor bzw. danach kein
// Leerraum (z. B. `kg</b>{#if x}<span> · …`), klebt der Text am Nachbarn: dann `{' · '}` schreiben.
const SRC = new URL('../../src', import.meta.url).pathname;
const files = readdirSync(SRC, { recursive: true })
	.filter((f) => f.endsWith('.svelte') && !f.includes('components/ui'))
	.map((f) => join(SRC, f));

const isWs = (n) => n?.type === 'Text' && !/\S/.test(n.data);

/** Nachbar außerhalb: so weit nach oben, wie der Knoten erster bzw. letzter seines Fragments ist. */
function outside(node, parents, dir) {
	for (let n = node; ; ) {
		const p = parents.get(n);
		if (!p) return null;
		const i = p.list.indexOf(n);
		const j = i + dir;
		if (j >= 0 && j < p.list.length) return p.list[j];
		if (!p.owner || p.owner.type === 'Root') return null;
		n = p.owner;
	}
}

function gluedWhitespace(src) {
	const ast = parse(src, { modern: true });
	const parents = new Map();
	const frags = [];
	const walk = (node) => {
		if (!node || typeof node !== 'object') return;
		if (Array.isArray(node)) return node.forEach(walk);
		for (const [k, v] of Object.entries(node)) {
			if (k === 'metadata') continue;
			if (v?.type === 'Fragment') {
				frags.push({ owner: node, list: v.nodes });
				for (const c of v.nodes) parents.set(c, { owner: node, list: v.nodes });
			}
			walk(v);
		}
	};
	walk(ast.fragment);
	const line = (i) => src.slice(0, i).split('\n').length;
	const found = [];
	for (const { owner, list } of frags) {
		if (owner.type === 'Root' || !list.length) continue;
		const first = list[0], last = list.at(-1);
		if (first.type === 'Text' && /^[ \t]+\S/.test(first.data)) {
			const prev = outside(owner, parents, -1);
			if (prev && !isWs(prev) && !(prev.type === 'Text' && /\s$/.test(prev.data))) found.push(line(first.start));
		}
		if (last.type === 'Text' && /\S[ \t]+$/.test(last.data)) {
			const next = outside(owner, parents, 1);
			if (next && !isWs(next) && !(next.type === 'Text' && /^\s/.test(next.data))) found.push(line(last.end));
		}
	}
	return found;
}

test('Erkennt Leerraum, den Svelte am Blockrand entfernt und der dann fehlt', () => {
	assert.deepEqual(gluedWhitespace('<p>Heute <b>1</b>{#if x}<span> · Ø 2</span>{/if}</p>'), [1]);
	assert.deepEqual(gluedWhitespace('<p>Text.{#if x} Mehr.{/if}</p>'), [1]);
	assert.deepEqual(gluedWhitespace('<p>{#if x}A {/if}B</p>'), [1]);
	// zwischen Blöcken auf eigenen Zeilen bleibt ein Leerzeichen stehen
	assert.deepEqual(gluedWhitespace('<p>\n\t{#if a}A{/if}\n\t{#if b} · B{/if}\n</p>'), []);
	assert.deepEqual(gluedWhitespace("<p>Heute <b>1</b>{#if x}<span>{' · '}Ø 2</span>{/if}</p>"), []);
});

test('Keine Komponente verliert so ein Leerzeichen', () => {
	const found = files.flatMap((f) => gluedWhitespace(readFileSync(f, 'utf8')).map((l) => `${relative(SRC, f)}:${l}`));
	assert.deepEqual(found, []);
});
