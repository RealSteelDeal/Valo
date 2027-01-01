import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';

// Prüfkatalog B13, D3 und I12 als Messung (Vorschläge der Prüfung vom 23. 12. 2026, Lukas 31. 12. 2026): bei 360 px
// steht kein Trennpunkt am Zeilenrand und keine Zahl ohne ihre Einheit; ab Tablet fluchtet die feste Leiste mit der
// Inhaltsspalte, und Fließtext bleibt lesbar schmal.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

const DAY = 86400000;
const pb = (ms) => new Date(ms).toISOString().replace('T', ' ');
const preset = () => ({
	...presetRoutines(),
	...presetSessions([1, 3, 6, 9].map((d) => ({ started: pb(Date.now() - d * DAY), ended: pb(Date.now() - d * DAY + 4500000), duration_min: 75 })))
});
const PAGES = ['/', '/plan', '/plan/woche', '/plan/uebungen', '/plan/aktualisieren', '/verlauf', '/verlauf?tab=einheiten', '/verlauf?tab=cardio', '/koerper', '/koerper/aktivitaet', '/intervall',
	'/einheiten/bearbeiten?neu', '/einstellungen', '/einstellungen/training', ...SETTINGS_PAGES];

const settle = (page) => page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));

/** Sichtbare Zeilen je Textblock: [{ block, lines: [Text] }], gelesen aus den Zeichenkästen. */
const lines = (page) => page.evaluate(() => {
	const blocks = new Map();
	const walk = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	for (let n = walk.nextNode(); n; n = walk.nextNode()) {
		const el = n.parentElement;
		if (!n.data.trim() || !el?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.sr-only, svg, option, pre')) continue;
		let block = el;
		while (/^(inline|contents)/.test(getComputedStyle(block).display) && block.parentElement) block = block.parentElement;
		if (/flex|grid/.test(getComputedStyle(block).display)) block = el; // Spalten nebeneinander sind keine Zeile
		const list = blocks.get(block) ?? blocks.set(block, []).get(block);
		for (const m of n.data.matchAll(/\S/gu)) {
			range.setStart(n, m.index);
			range.setEnd(n, m.index + m[0].length);
			const r = range.getBoundingClientRect();
			if (!r.width) continue;
			const mid = (r.top + r.bottom) / 2;
			const last = list.at(-1);
			const gap = /\s/.test(n.data[m.index - 1] ?? '') ? ' ' : '';
			if (last && Math.abs(last.mid - mid) < r.height * 0.6) last.text += gap + m[0];
			else list.push({ mid, text: m[0] });
		}
	}
	return [...blocks.values()].filter((l) => l.length > 1).map((l) => l.map((x) => x.text));
});

test('360 px: kein Trennpunkt am Zeilenrand, Zahl und Einheit in einer Zeile', async ({ page }) => {
	test.slow();
	await page.setViewportSize({ width: 360, height: 844 });
	await mockApi(page, { preset: preset() });
	await login(page);
	const bad = [];
	for (const url of PAGES) {
		await page.goto(url);
		await expect(page.locator('h1').first()).toBeVisible();
		await settle(page);
		for (const block of await lines(page)) {
			block.forEach((text, i) => {
				const next = block[i + 1];
				if (i && /^[·|→]/.test(text)) bad.push(`${url}: Zeile beginnt mit Trennzeichen „${text}“`);
				if (next !== undefined && /[·|→]$/.test(text)) bad.push(`${url}: Zeile endet mit Trennzeichen „${text}“`);
				if (next !== undefined && /\d$/.test(text) && /^(kg|min|s|km|kcal|%|cm|h)(?![\p{L}\d])/u.test(next)) bad.push(`${url}: „${text} | ${next}“ getrennt`);
				if (next !== undefined && /\d[–-]$/.test(text) && /^\d/.test(next)) bad.push(`${url}: Bereich „${text} | ${next}“ getrennt`);
			});
		}
	}
	expect(bad).toEqual([]);
});

for (const width of [810, 1280]) {
	test(`${width} px: feste Leiste fluchtet mit der Inhaltsspalte, Fließtext höchstens 80 Zeichen je Zeile`, async ({ page }) => {
		test.slow();
		await page.setViewportSize({ width, height: 900 });
		await mockApi(page, { preset: preset() });
		await login(page);
		const bad = [];
		for (const url of PAGES) {
			await page.goto(url);
			await expect(page.locator('h1').first()).toBeVisible();
			await settle(page);
			for (const block of await lines(page)) {
				const long = block.length > 2 && block.slice(0, -1).find((t) => t.length > 80);
				if (long) bad.push(`${url}: ${long.length} Zeichen „${long.slice(0, 60)}…“`);
			}
			const edge = await page.evaluate(() => {
				const bar = document.querySelector('.tl-actionbar:not(.tl-actionbar--sticky) .tl-actionbar-in');
				// Kopf statt Titel: auf Unterseiten steht der Zurück-Knopf vor dem Titel
				const title = document.querySelector('.tl-page-head');
				if (!bar?.checkVisibility() || !title) return null;
				return { bar: Math.round(bar.getBoundingClientRect().left + parseFloat(getComputedStyle(bar).paddingLeft)), title: Math.round(title.getBoundingClientRect().left) };
			});
			if (edge && Math.abs(edge.bar - edge.title) > 2) bad.push(`${url}: Leiste ${edge.bar}, Inhalt ${edge.title}`);
		}
		expect(bad).toEqual([]);
	});
}
