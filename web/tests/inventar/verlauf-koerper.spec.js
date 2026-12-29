// Inventar „verlauf-koerper“ (Prüfdurchgang 14. 12. 2026): fehlende Zustände von Verlauf, Einheiten, Körper, Aktivität, Fotos.
// Kein Test im engeren Sinn, schreibt nur Bilder und Texte nach INVENTAR_OUT.
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

const OUT = process.env.INVENTAR_OUT || 'build-stats/inventar-verlauf-koerper';
mkdirSync(OUT, { recursive: true });

const ago = (d, h = 17) => { const t = new Date(Date.now() - d * 86400e3); t.setHours(h, 0, 0, 0); return t.toISOString(); };
const today = () => new Date().toLocaleDateString('sv-SE');
const daysAgo = (n) => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

// Zwei Krafteinheiten pro Woche (Soll 2 erfüllt) → Serie, Meilensteine; Cardio mit Werten (Watt, Puls) für „Ausdauer“.
function streakPreset() {
	const base = presetRoutines();
	const list = [];
	for (let w = 0; w < 8; w++) {
		const bump = (8 - w) * 2.5;
		for (const off of [1, 4]) {
			list.push({ started: ago(w * 7 + off + 1), kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 58, shoulder: (w + off) % 4, rpe: 6 + (w % 3), sets: [
				{ key: 'bp', kg: 60 + bump, reps: 12 }, { key: 'bp', kg: 60 + bump, reps: 10 },
				{ key: 'br', kg: 40 + bump, reps: 12 }, { key: 'kz', kg: 30, reps: 8 }, { key: 'plk', seconds: 40 + w * 5 }
			], cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 8, watts: 90 + w * 5, avg_hr: 118 }, { phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 20, avg_hr: 128 - w, level: 6 + (w % 3) }] });
		}
	}
	return { ...base, ...presetSessions(list) };
}

async function snap(page, name, { full = true } = {}) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForLoadState('networkidle').catch(() => {});
	await page.waitForTimeout(400);
	await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
	await page.screenshot({ path: `${dir}/${name}--erster-blick.png` });
	if (full) {
		const css = await page.addStyleTag({ content: 'nav.tabbar{position:static!important}' });
		for (const mode of test.info().project.name === 'iphone12' ? ['light', 'dark'] : ['light']) {
			await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
			await page.waitForTimeout(150);
			await page.screenshot({ path: `${dir}/${name}--${mode}.png`, fullPage: true });
		}
		await css.evaluate((e) => e.remove());
	}
	const text = await page.evaluate(() => document.body.innerText);
	const aria = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n'));
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
}
const openAll = async (page) => {
	await page.evaluate(() => { document.querySelectorAll('main details').forEach((d) => (d.open = true)); });
	await page.waitForTimeout(300);
	for (const s of await page.locator('main details:not([open]) > summary').all()) { await s.click({ timeout: 800 }).catch(() => {}); await page.waitForTimeout(80); }
};

test.describe.configure({ mode: 'parallel' });

test('Verlauf mit Serie: Segmente und Sheets', async ({ page }) => {
	test.setTimeout(240_000);
	const db = await mockApi(page, { preset: streakPreset() });
	db.user.profile = { sex: 'm', birth_year: 1980, weight_kg: 84, height_cm: 180 };
	await login(page);
	await page.goto('/verlauf');
	await snap(page, 'serie-verlauf');
	await openAll(page);
	await snap(page, 'serie-verlauf-offen');
	for (const [id, name] of [['streak-row', 'sheet-serie'], ['miles-row', 'sheet-meilensteine'], ['month-row', 'sheet-monat']]) {
		await page.goto('/verlauf');
		const row = page.getByTestId(id);
		await row.waitFor({ timeout: 8000 }).catch(() => {});
		if (await row.count()) { await row.click(); await page.waitForTimeout(500); await snap(page, name, { full: false }); }
	}
	for (const t of ['ausdauer', 'schulter', 'einheiten']) { await page.goto(`/verlauf?tab=${t}`); await snap(page, `serie-verlauf-${t}`); }
	await page.goto('/verlauf?tab=ausdauer');
	await openAll(page);
	await snap(page, 'serie-verlauf-ausdauer-offen');
	for (const u of ['plk', 'kz', 'lz']) { await page.goto(`/verlauf?tab=uebung&u=${u}`); await snap(page, `serie-verlauf-uebung-${u}`); }
});

test('Einheit bearbeiten und nachtragen', async ({ page }) => {
	test.setTimeout(180_000);
	await mockApi(page, { preset: streakPreset() });
	await login(page);
	await page.goto('/verlauf?tab=einheiten');
	await page.locator('a[href*="bearbeiten?id="]').first().click();
	await page.waitForURL(/bearbeiten/);
	await snap(page, 'bearbeiten-server');
	await page.locator('input[type=datetime-local]').first().fill('');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click().catch(() => {});
	await snap(page, 'bearbeiten-fehler', { full: false });
	await page.getByRole('button', { name: 'Einheit löschen' }).click();
	await page.waitForTimeout(400);
	await snap(page, 'bearbeiten-loeschen', { full: false });
	await page.goto('/einheiten/bearbeiten?neu');
	await snap(page, 'nachtragen-1');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.waitForTimeout(400);
	await snap(page, 'nachtragen-2');
	await page.goto('/einheiten/bearbeiten?id=gibtsnicht');
	await snap(page, 'bearbeiten-404', { full: false });
});

test('Aktivität eintragen und bearbeiten', async ({ page }) => {
	test.setTimeout(120_000);
	const db = await mockApi(page, { preset: { ...presetRoutines(), activities: [{ id: 'act1', user: 'u1', client_id: 'c1', started: ago(2, 9), duration_min: 60, type: 'wandern', intensity: 'mittel', km: 8, note: '' }] } });
	db.user.profile = { sex: 'w', birth_year: 1990, weight_kg: 68 };
	await login(page);
	await page.goto('/koerper/aktivitaet?neu');
	await snap(page, 'aktivitaet-neu');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await page.waitForTimeout(400);
	await snap(page, 'aktivitaet-neu-fehler');
	await page.goto('/koerper/aktivitaet?id=act1');
	await snap(page, 'aktivitaet-server');
	await page.goto('/koerper/aktivitaet?id=weg');
	await snap(page, 'aktivitaet-404', { full: false });
});

test('Körper mit Einträgen, Ziel und Sheets', async ({ page }) => {
	test.setTimeout(180_000);
	const db = await mockApi(page, { preset: { ...presetRoutines(), activities: [{ id: 'act1', user: 'u1', client_id: 'c1', started: ago(2, 9), duration_min: 60, type: 'wandern', intensity: 'mittel', km: 8, note: '' }] } });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 81.3, height_cm: 180, goal_kg: 76 };
	db.user.body_log = Array.from({ length: 28 }, (_, i) => ({ date: daysAgo(28 - i), kg: Math.round((84 - 0.1 * i) * 10) / 10, ...(i % 7 === 0 ? { waist: 94 - i / 7, fat: 22 - i / 14 } : {}) }));
	db.user.body_more = { goal: { kg: 76, start: 84, from: daysAgo(28), seen: [] } };
	await login(page);
	await page.goto('/koerper');
	await snap(page, 'koerper-voll');
	await openAll(page);
	await snap(page, 'koerper-voll-offen');
	await page.goto('/koerper');
	await page.evaluate(() => { document.querySelectorAll('main details').forEach((d) => (d.open = true)); });
	await page.waitForTimeout(300);
	await page.getByRole('button', { name: /Eintrag bearbeiten/ }).first().click({ timeout: 3000 }).catch(() => {});
	await page.waitForTimeout(500);
	await snap(page, 'koerper-sheet-eintrag', { full: false });
	await page.goto('/koerper');
	await page.locator('.tl-kpi-cell', { hasText: 'Ziel' }).first().click({ timeout: 3000 }).catch(() => {});
	await page.waitForTimeout(500);
	await snap(page, 'koerper-sheet-ziel', { full: false });
	await page.goto('/koerper');
	const ch = page.getByRole('button', { name: 'Tag: anderen Tag eintragen' });
	if (await ch.count()) { await ch.click(); await page.waitForTimeout(300); }
	await page.getByRole('button', { name: /Körperfett, Umfänge und mehr/ }).click({ timeout: 3000 }).catch(() => {});
	await page.waitForTimeout(300);
	await snap(page, 'koerper-formular-mehr');
	await page.getByRole('button', { name: 'Messwert hinzufügen' }).click({ timeout: 3000 }).catch(() => {});
	await page.waitForTimeout(400);
	await snap(page, 'koerper-sheet-messwert', { full: false });
});

test('Fotos mit Einträgen', async ({ page }) => {
	test.setTimeout(120_000);
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	const b64 = await page.evaluate(async () => {
		const c = new OffscreenCanvas(360, 480); const x = c.getContext('2d'); x.fillStyle = 'slategray'; x.fillRect(0, 0, 360, 480);
		const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 })).arrayBuffer());
		let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s);
	});
	const bytes = Buffer.from(b64, 'base64');
	[daysAgo(40), daysAgo(10), daysAgo(1)].forEach((date, i) => {
		const id = `photo${String(i + 1).padStart(10, '0')}`;
		const rec = { id, collectionId: 'pbc_body_photos', collectionName: 'body_photos', user: 'u1', client_id: `c${i}`, pose: 'vorne', date, width: 1200, height: 1600, file: `foto_${id}.jpg`, thumb: `vorschau_${id}.jpg`, enc: null, created: `${date} 10:00:00.000Z` };
		db.photos.push(rec); db.photoFiles[rec.file] = bytes; db.photoFiles[rec.thumb] = bytes;
	});
	await page.goto('/koerper');
	await page.getByTestId('photos-link').click();
	await page.waitForURL(/fotos/);
	await snap(page, 'fotos-raster');
	await page.getByRole('radio', { name: 'Vergleich' }).click().catch(() => {});
	await page.waitForTimeout(600);
	await snap(page, 'fotos-vergleich');
	await page.getByRole('radio', { name: /Raster/ }).click().catch(() => {});
	await page.locator('ul.grid .tile:not(.add)').first().click().catch(() => {});
	await page.waitForTimeout(600);
	await snap(page, 'fotos-detail', { full: false });
});
