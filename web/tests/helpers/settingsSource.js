import { readFileSync } from 'node:fs';

// „Einstellungen“ ist seit 25. 12. 2026 in Teile geschnitten (`routes/einstellungen/context.js`). Tests, die
// den Quelltext lesen, meinen die Seite als Ganzes: Seite und Teile hintereinander, alle Stile in einem Block am Ende.
export const SETTINGS_PARTS = ['ProfileSettings', 'PulseSettings', 'GearSettings', 'NotifySettings'];
export const SETTINGS_FILES = ['routes/einstellungen/+page.svelte', ...SETTINGS_PARTS.map((n) => `routes/einstellungen/${n}.svelte`)];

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
