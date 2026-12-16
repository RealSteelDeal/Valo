// Bedienungsprüfung „Vergleich mit anderen Apps“ (docs/pruefkatalog.md I13/I16): prüft, ob Kernaufgaben verbreiteter
// Trainings-Apps in Valo einen Weg haben. Nur Inventar, kein Test im engeren Sinn.
// Start: npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-vergleich.spec.js --project=iphone12 --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions, startRoutine, goToStep } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/vergleich';
const T0 = new Date('2026-12-14T15:55:00Z');
const ago = (d) => new Date(T0.getTime() - d * 86400e3).toISOString();
const found = {};

function preset() {
	const base = presetRoutines();
	const list = [0, 1, 2].map((w) => ({ started: ago(w * 7 + 3), kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 55, shoulder: 1, rpe: 7,
		sets: [{ key: 'bp', kg: 60, reps: 12 }, { key: 'bp', kg: 60, reps: 11 }, { key: 'br', kg: 40, reps: 12 }] }));
	return { ...base, ...presetSessions(list), body_log: undefined };
}
async function snap(page, name) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForTimeout(350);
	await page.screenshot({ path: `${dir}/${name}.png` });
	const text = await page.evaluate(() => document.body.innerText).catch(() => '');
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n`);
	return text;
}
const has = (t, re) => re.test(t);
const esc = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); };

test('VA: Einheit – was geht während der Einheit', async ({ page }) => {
	page.setDefaultTimeout(8000);
	await page.clock.install({ time: T0 });
	await mockApi(page, { preset: preset() });
	await login(page);
	const start = await snap(page, 'va-01-start');
	found.startLeer = has(start, /leere Einheit|ohne Routine|frei(e|es) (Einheit|Training)/i);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await goToStep(page, 'Beinpresse');
	const step = await snap(page, 'va-02-uebung');
	const card = page.locator('section.step .it', { hasText: 'Beinpresse' }).first();
	found.satzKnoepfe = await card.locator('.set').count();
	found.planZeile = (await card.locator('.sets').innerText().catch(() => '')).replace(/\s+/g, ' ');
	// Alle Sätze erfassen, dann schauen, ob ein weiterer Arbeitssatz möglich ist
	for (let i = 0; i < found.satzKnoepfe; i++) {
		const nx = card.locator('.set.next').first();
		if (!(await nx.count())) break;
		await nx.click();
		await page.waitForTimeout(300);
		const w = page.locator('.rest').getByRole('button', { name: /^Weiter/ }).first();
		if (await w.isVisible().catch(() => false)) await w.click().catch(() => {});
	}
	found.satzKnoepfeNachher = await card.locator('.set').count();
	await snap(page, 'va-03-alle-saetze');
	const plus = card.getByRole('button', { name: /Aufwärm- oder Drop-Satz/ });
	if (await plus.count()) {
		await plus.click();
		found.plusSheet = (await snap(page, 'va-04-plus')).split('\n').slice(2, 14).join(' | ');
		await esc(page);
	}
	const more = card.getByRole('button', { name: /^Mehr zu/ }).first();
	if (await more.count()) {
		await more.click();
		found.mehrSheet = (await snap(page, 'va-05-mehr')).split('\n').slice(2, 14).join(' | ');
		await esc(page);
	}
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = await snap(page, 'va-06-uebersicht');
	found.uebersichtHinzufuegen = has(ov, /Übung hinzufügen|hinzufügen/i);
	found.uebersichtSortieren = has(ov, /Sortieren|Reihenfolge/i);
	found.uebersichtKnoepfe = await page.getByRole('dialog').getByRole('button').allInnerTexts();
	await esc(page);
	found.einheitHinzufuegen = has(step, /Übung hinzufügen/i);
	writeFileSync(`${OUT}/${test.info().project.name}/befund.json`, JSON.stringify(found, null, 2));
});

test('VA: Routine offline anlegen bzw. speichern', async ({ page, context }) => {
	page.setDefaultTimeout(8000);
	await page.clock.install({ time: T0 });
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.locator('nav a[href="/plan"]').first().click();
	await page.waitForURL(/plan/);
	await snap(page, 'va-10-plan');
	await context.setOffline(true);
	const neu = page.getByRole('button', { name: /Neue Routine/ }).first();
	const r = {};
	if (await neu.count()) {
		await neu.click();
		r.neuSheet = (await snap(page, 'va-11-neue-routine-offline')).split('\n').slice(2, 20).join(' | ');
	}
	await context.setOffline(false);
	writeFileSync(`${OUT}/${test.info().project.name}/befund-offline.json`, JSON.stringify(r, null, 2));
});
