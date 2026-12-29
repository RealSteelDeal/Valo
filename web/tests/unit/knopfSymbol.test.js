// Knöpfe und Links mit Symbol vor dem Text brauchen einen Abstand (`gap`): `button` und `.btn` sind Flex-Zeilen ohne
// eigenen Abstand, ohne Regel klebt das Symbol am Text (Fund 29. 12. 2026: „Bearbeiten“ in der Leseansicht).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const SRC = new URL('../../src/', import.meta.url);
const read = (f) => readFileSync(new URL(f, SRC), 'utf8');
// Selektoren aller Regeln mit `gap`, ohne Kommentare
const gapSelectors = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
	.filter((m) => /(^|[\s;])(column-)?gap:/.test(m[2])).map((m) => m[1].trim());
const global = gapSelectors(read('app.css'));
const BUTTON = /<(button|a)\b((?:[^>{]|\{(?:[^{}]|\{[^{}]*\})*\})*)>\s*(?:\{#if[^}]*\})?\s*<[A-Z]\w+[^>]*\/>\s*(?:\{\/if\})?\s*([^<\s][^<]*)/g;

const missing = (file, source) => {
	const own = gapSelectors(source.slice(source.indexOf('<style')));
	const out = [];
	for (const m of source.matchAll(BUTTON)) {
		if (m[3].startsWith('{:else}')) continue; // zwei Symbole zur Wahl, kein Text daneben
		const classes = (m[2].match(/class="([^"]*)"/)?.[1] ?? '').replace(/\{.*?\}/g, '').split(/\s+/).filter(Boolean);
		if (classes.some((c) => /^gap-\d/.test(c))) continue;
		const parts = [...own, ...global].flatMap((s) => s.split(',')).map((s) => s.trim());
		const byClass = classes.some((c) => parts.some((s) => new RegExp(`\\.${c}(?![\\w-])[^\\s]*$`).test(s)));
		const byTag = own.some((s) => /(^|[\s>(,])(button|\.btn)\)?$/.test(s));
		if (!byClass && !byTag) out.push(`${file}:${source.slice(0, m.index).split('\n').length} ${m[3].trim().slice(0, 40)}`);
	}
	return out;
};

test('Symbol vor dem Text im Knopf: überall mit Abstand', () => {
	const files = readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.svelte'));
	assert.ok(files.length > 100);
	assert.deepEqual(files.flatMap((f) => missing(f, read(f))), []);
	// Gegenprobe: ohne Regel gemeldet, mit Klasse oder Regel nicht
	const btn = (cls) => `<button class="${cls}" onclick={() => go()}><Pencil aria-hidden="true" />Bearbeiten</button>`;
	assert.equal(missing('x', `${btn('primary')}<style>\n.box { gap: 8px; }</style>`).length, 1);
	assert.equal(missing('x', btn('primary gap-2')).length, 0);
	assert.equal(missing('x', `${btn('go')}<style>.go { gap: 6px; }</style>`).length, 0);
});
