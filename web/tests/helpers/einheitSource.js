import { readFileSync } from 'node:fs';

// Die Seite der Einheit ist seit 25. 12. 2026 in Teile geschnitten (`routes/einheit/context.js`). Tests, die ihren
// Quelltext lesen, meinen die Einheit als Ganzes: Seite und Teile hintereinander, alle Stile in einem Block am Ende.
// Die schon vorher eigenen Sheets (Übersicht, Mehr, Steuerung, Plus, Entfernen) gehören nicht dazu.
export const EINHEIT_PARTS = ['SessionHeader', 'TimerCard', 'DevicePick', 'SetsCard', 'StepperCol', 'LastBox', 'SetEditSheet', 'SkipSheet', 'FinishView'];
export const EINHEIT_FILES = ['routes/einheit/+page.svelte', ...EINHEIT_PARTS.map((n) => `routes/einheit/${n}.svelte`)];

export function einheitSource() {
	let code = '';
	let css = '';
	for (const f of EINHEIT_FILES) {
		const t = readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
		const m = t.match(/<style>([\s\S]*?)<\/style>/);
		code += (m ? t.replace(m[0], '') : t) + '\n';
		css += m ? m[1] : '';
	}
	return `${code}<style>${css}</style>\n`;
}
