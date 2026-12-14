// Inventar „einheit“ (Prüfdurchgang 14. 12. 2026): fehlende Zustände der laufenden Einheit. Kein Test im engeren Sinn.
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions, startRoutine, endTraining, goToStep } from '../helpers/mock-api.js';

const OUT = process.env.INVENTAR_OUT || 'build-stats/inventar-einheit';
const MODES = (process.env.INVENTAR_MODES || 'light,dark').split(',');
const ago = (d, h = 17) => { const t = new Date(Date.now() - d * 86400e3); t.setHours(h, 0, 0, 0); return t.toISOString(); };
function richPreset() {
	const base = presetRoutines();
	const list = [];
	for (let w = 0; w < 6; w++) {
		const bump = (6 - w) * 2.5;
		list.push({ started: ago(w * 7 + 2), kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 55, shoulder: w % 3, rpe: 7, sets: [
			{ key: 'bp', kg: 60 + bump, reps: 12 }, { key: 'bp', kg: 60 + bump, reps: 12 },
			{ key: 'br', kg: 40 + bump, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 10 },
			{ key: 'kz', kg: 30, reps: 8 }, { key: 'plk', seconds: 45 }
		], cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }, { phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 20, level: 8 }] });
	}
	return { ...base, ...presetSessions(list), body_log: undefined };
}
async function snap(page, name) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForTimeout(450);
	await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
	await page.screenshot({ path: `${dir}/${name}--erster-blick.png` });
	for (const mode of test.info().project.name === 'iphone12' ? MODES : ['light']) {
		await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
		await page.waitForTimeout(150);
		await page.screenshot({ path: `${dir}/${name}--${mode}.png`, fullPage: true });
	}
	const text = await page.evaluate(() => document.body.innerText);
	const aria = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n'));
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
}
const esc = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(450); };
const safe = async (fn) => { try { await fn(); } catch (e) { console.log('skip:', e.message.split('\n')[0]); } };

test('Einheit: Kraft, Sheets, Cardio, Abschluss, Bestwert', async ({ page }) => {
	test.setTimeout(300_000);
	page.setDefaultTimeout(8000);
	await mockApi(page, { preset: richPreset() });
	await login(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await goToStep(page, 'Beinpresse');
	await snap(page, 'e-kraft');
	await safe(async () => { await page.getByRole('button', { name: /^Mehr zu Beinpresse/ }).first().click(); await snap(page, 'e-sheet-mehr'); await esc(page); });
	await safe(async () => { await page.getByRole('button', { name: /^Verlauf und Notiz zu Beinpresse/ }).first().click(); await snap(page, 'e-sheet-verlauf'); await esc(page); });
	await safe(async () => { await page.getByRole('button', { name: /^Alternative für Beinpresse/ }).first().click(); await snap(page, 'e-sheet-tauschen'); await esc(page); });
	await safe(async () => { await page.getByRole('button', { name: /^Aufwärm- oder Drop-Satz zu Beinpresse/ }).first().click(); await snap(page, 'e-sheet-plus'); await esc(page); });
	await safe(async () => { await page.getByRole('button', { name: /^Warum: / }).first().click(); await snap(page, 'e-warum-steigerung'); await page.getByRole('button', { name: /^Warum: / }).first().click(); });
	// Satz 1 erfassen: Rückmeldung, Pause, Reserve-Frage
	await safe(async () => { await page.getByRole('button', { name: 'Übernehmen', exact: true }).first().click(); });
	await page.getByRole('button', { name: /^Satz 1$/ }).first().click();
	await page.waitForTimeout(200);
	await snap(page, 'e-satz1-pause');
	await safe(async () => { await page.getByRole('button', { name: /^Satz 1/ }).first().click(); await snap(page, 'e-sheet-satz-aendern'); await esc(page); });
	await safe(async () => { await page.getByRole('button', { name: /^Aufwärm- oder Drop-Satz zu Beinpresse/ }).first().click(); await page.getByRole('dialog').getByRole('button', { name: /^Drop-Satz/ }).click(); await page.waitForTimeout(400); await snap(page, 'e-sheet-drop'); await esc(page); });
	// Bestwert: Gewicht hoch und Satz 2
	await safe(async () => {
		await page.getByRole('button', { name: /Weiter$/ }).last().click().catch(() => {});
		const kg = page.getByRole('textbox', { name: 'Gewicht Beinpresse' });
		await kg.fill('120'); await kg.blur();
		await page.getByRole('button', { name: /^Satz 2$/ }).first().click();
		await page.waitForTimeout(250);
		await snap(page, 'e-bestwert-toast');
	});
	// Schulter-Vorbereitung (Checkliste)
	await safe(async () => { await goToStep(page, 'Schulter'); await snap(page, 'e-checkliste'); });
	// Cardio-Hauptteil (letzter Schritt)
	await safe(async () => {
		await goToStep(page, 'Ausdauer');
		await page.getByRole('button', { name: /^Start$/ }).first().click().catch(() => {});
		await page.waitForTimeout(1200);
		await snap(page, 'e-cardio-laeuft');
		await page.getByRole('button', { name: /^Anpassen/ }).first().click();
		await snap(page, 'e-cardio-anpassen');
	});
	// Steuerung: Beenden-Frage und Verwerfen-Frage
	await safe(async () => {
		await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
		await page.getByRole('dialog', { name: 'Training' }).getByRole('button', { name: 'Training beenden' }).click();
		await snap(page, 'e-sheet-beenden');
		await esc(page);
		await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
		await page.getByRole('dialog', { name: 'Training' }).getByRole('button', { name: 'Einheit verwerfen' }).click();
		await snap(page, 'e-sheet-verwerfen');
		await esc(page);
	});
	await safe(async () => { await page.getByRole('button', { name: /^Kein Puls|^Puls/ }).first().click({ timeout: 1000 }); await snap(page, 'e-sheet-gurt'); await esc(page); });
	await endTraining(page);
	await page.getByRole('radio', { name: /^7 / }).click();
	await snap(page, 'e-abschluss-rpe');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.waitForTimeout(2200);
	await snap(page, 'e-gespeichert-bestwert');
});

test('Einheit: offline speichern', async ({ page }) => {
	test.setTimeout(200_000);
	let off = false;
	await mockApi(page, { preset: richPreset(), offline: () => off });
	await login(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	off = true;
	await page.context().setOffline(true);
	await goToStep(page, 'Beinpresse');
	await page.getByRole('button', { name: /^Satz 1$/ }).first().click();
	await snap(page, 'e-offline-satz');
	await endTraining(page);
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await snap(page, 'e-offline-gespeichert');
	await page.context().setOffline(false);
});

test('Einheit: langer Supersatz-Titel', async ({ page }) => {
	page.setDefaultTimeout(8000);
	await mockApi(page, { preset: richPreset() });
	await login(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await goToStep(page, 'Bizeps');
	await snap(page, 'e-lang-supersatz');
	await goToStep(page, 'Hyperextension');
	await snap(page, 'e-einzeluebung');
});

for (const width of [390, 360]) test(`Einheit 844 hoch (PWA) ${width}`, async ({ page }) => {
	page.setDefaultTimeout(8000);
	await page.setViewportSize({ width, height: 844 });
	await mockApi(page, { preset: richPreset() });
	await login(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await snap(page, `pwa${width}-start`);
	await goToStep(page, 'Beinpresse');
	await page.getByRole('button', { name: /^Satz 1$/ }).first().click();
	await page.waitForTimeout(250);
	await snap(page, `pwa${width}-satz1`);
	await goToStep(page, 'Bizeps');
	await snap(page, `pwa${width}-bizeps`);
});
