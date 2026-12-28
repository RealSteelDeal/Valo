import { readFileSync } from 'node:fs';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';

// „Einstellungen“ ist seit 28. 12. 2026 eine Liste mit einer Seite je Thema (`settingsRoutes.js`). Tests, die den Quelltext
// lesen, meinen Liste und Seiten zusammen: hintereinander, alle Stile in einem Block am Ende.
export const SETTINGS_FILES = ['/einstellungen', ...SETTINGS_PAGES].map((p) => `routes${p}/+page.svelte`);

export function settingsSource() {
	let code = '';
	let css = '';
	for (const f of SETTINGS_FILES) {
		const t = readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
		const m = t.match(/<style>([\s\S]*?)<\/style>/);
		code += (m ? t.replace(m[0], '') : t) + '\n';
		css += m ? m[1] : '';
	}
	return `${code}<style>${css}</style>\n`;
}
