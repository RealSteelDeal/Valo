import { readFileSync } from 'node:fs';

// „Einheit bearbeiten“ ist seit 25. 12. 2026 in Teile geschnitten (`routes/einheiten/bearbeiten/context.js`). Tests, die
// den Quelltext lesen, meinen die Seite als Ganzes: Seite und Teile hintereinander, alle Stile in einem Block am Ende.
export const EDIT_PARTS = ['ReadView', 'SetsEdit', 'CardioEdit', 'PulseCard', 'EnergyCard'];
export const EDIT_FILES = ['routes/einheiten/bearbeiten/+page.svelte', ...EDIT_PARTS.map((n) => `routes/einheiten/bearbeiten/${n}.svelte`)];

export function editSource() {
	let code = '';
	let css = '';
	for (const f of EDIT_FILES) {
		const t = readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
		const m = t.match(/<style>([\s\S]*?)<\/style>/);
		code += (m ? t.replace(m[0], '') : t) + '\n';
		css += m ? m[1] : '';
	}
	return `${code}<style>${css}</style>\n`;
}
