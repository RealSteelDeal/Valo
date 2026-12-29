import { readFileSync, readdirSync } from 'node:fs';

// Körper, Verlauf, Plan, „Plan einrichten“ und „Routine bearbeiten“ sind seit 29. 12. 2026 in Teile geschnitten, die
// neben der Seite liegen (`context.js` im selben Ordner). Tests, die den Quelltext lesen, meinen die Seite als Ganzes:
// Jeder Teil steht an der Stelle seines Tags, die Skripte der Teile folgen dem der Seite, alle Stile in einem Block am Ende.
const at = (f) => new URL(`../../src/routes/${f}`, import.meta.url);
const read = (f) => readFileSync(at(f), 'utf8');

/** Dateien der Seite unter `routes/<dir>`: erst die Seite, dann ihre Teile (ohne Unterseiten). */
export const pageFiles = (dir) => ['+page.svelte', ...readdirSync(at(dir)).filter((n) => /^[A-Z]\w*\.svelte$/.test(n)).sort()].map((n) => `routes/${dir}/${n}`);

export function pageSource(dir) {
	const cut = (t) => {
		const script = t.match(/<script>[\s\S]*?<\/script>/)?.[0] ?? '';
		const css = t.match(/<style>([\s\S]*?)<\/style>/);
		return { script, css: css?.[1] ?? '', markup: t.replace(script, '').replace(css?.[0] ?? '', '') };
	};
	const [page, ...parts] = pageFiles(dir).map((f) => ({ name: f.split('/').pop().replace('.svelte', ''), ...cut(read(f.slice('routes/'.length))) }));
	let { markup } = page;
	// zweimal: ein Teil kann einen anderen enthalten
	for (let i = 0; i < 2; i++) for (const p of parts) markup = markup.replace(new RegExp(`<${p.name}(\\s[^<]*?)?/>`, 'g'), () => p.markup.trim());
	return `${page.script}\n${parts.map((p) => p.script).join('\n')}\n${markup}\n<style>${page.css}${parts.map((p) => p.css).join('')}</style>\n`;
}
