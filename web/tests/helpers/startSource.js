import { readFileSync } from 'node:fs';

// Die Startseite ist seit 25. 12. 2026 in Teile geschnitten (`lib/start/context.js`). Tests, die ihren Quelltext
// lesen, meinen Start als Ganzes: Seite und Teile hintereinander, alle Stile in einem Block am Ende.
export const START_PARTS = ['LoginView', 'TodayCards', 'StartHints', 'WeekCard', 'QuickSection'];
export const START_FILES = ['routes/+page.svelte', ...START_PARTS.map((n) => `lib/start/${n}.svelte`)];

export function startSource() {
	let code = '';
	let css = '';
	for (const f of START_FILES) {
		const t = readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
		const m = t.match(/<style>([\s\S]*?)<\/style>/);
		code += (m ? t.replace(m[0], '') : t) + '\n';
		css += m ? m[1] : '';
	}
	return `${code}<style>${css}</style>\n`;
}
