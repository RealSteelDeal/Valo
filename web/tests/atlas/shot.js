import { mkdirSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = 'build-stats/atlas';

/** Wartet, bis keine Animation mehr läuft (Sheets, Eingang, Tiefe). */
export async function still(page) {
	await page.waitForTimeout(150);
	await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), null, { timeout: 5000 }).catch(() => {});
}

/**
 * Ein Bild der Landkarte. id: eindeutig je Bereich (kebab-case), art: Seite | Zustand | Sheet | Rückfrage | Menü | Popup | Hinweis | Akkordeon.
 * route: Pfad der Seite; quelle: Datei unter web/src; ausloeser: wie man hinkommt (sichtbarer Text der Knöpfe).
 * full: ganze Seite statt nur erstem Blick.
 */
export async function shot(page, testInfo, { bereich, id, titel, art, route, quelle, ausloeser = '', full = false }) {
	await still(page);
	const mode = testInfo.project.name;
	const file = join(ROOT, mode, bereich, `${id}.png`);
	mkdirSync(dirname(file), { recursive: true });
	await page.screenshot({ path: file, fullPage: full, animations: 'disabled', caret: 'hide' });
	const line = { bereich, id, titel, art, route, quelle, ausloeser, full, png: `${bereich}/${id}.png` };
	appendFileSync(join(ROOT, mode, 'manifest.jsonl'), JSON.stringify(line) + '\n');
}
