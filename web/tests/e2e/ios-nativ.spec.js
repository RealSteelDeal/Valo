import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

// iOS-Phase (25. 12. 2026): Studio-Erkennung (Einstellungen, Start, Einheit), Live-Aktivität und Widget „Valo heute“
// mit gemockten nativen Modulen (`__tlPlace`, `__tlLiveActivity`, `__tlWidget`). Die Swift-Seite prüft `ios.yml`.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const STUDIO = { lat: 47.3841, lon: 13.4562 };
const stored = (page, k) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);

/** Natives Ortsmodul: `auth` wie CoreLocation, `fix` der gelieferte Standort; Aufrufe in `window.__placeCalls`. */
async function fakePlace(page, { auth = 'notDetermined', fix = { ...STUDIO, accuracy: 20 }, place = null } = {}) {
	await page.addInitScript(({ auth, fix, place }) => {
		window.__placeCalls = [];
		let cur = sessionStorage.getItem('placeAuth') || auth;
		window.__tlPlace = {
			status: async () => ({ auth: cur, precise: true }),
			request: async () => { window.__placeCalls.push('request'); cur = 'whenInUse'; return { auth: cur, precise: true }; },
			locate: async () => { window.__placeCalls.push('locate'); return fix; },
			fullAccuracy: async () => ({ precise: true })
		};
		window.__tlSystem = { openSettings: async () => window.__placeCalls.push('openSettings') };
		if (place && !localStorage.getItem('tl-studio-test')) {
			// Kontodaten: erst nach der Anmeldung setzen (der Test lädt danach neu)
			window.__setStudio = () => localStorage.setItem('tl-studio', JSON.stringify({ v: 1, ...place, acc: 20, at: '2026-12-01T10:00:00.000Z', on: true }));
		}
	}, { auth, fix, place });
}

test('Einstellungen: erst erklären, dann fragt iOS; Ort merken, vergessen und zurückholen', async ({ page }) => {
	await fakePlace(page);
	await mockApi(page);
	await login(page);
	const acc = await openSetting(page, 'studio');
	const box = acc.getByTestId('studio-erkennung');
	const sw = box.getByRole('switch', { name: /Studio-Erkennung/ });
	await expect(sw).not.toBeChecked();
	await sw.click();
	// die eigene Erklärung steht vor dem Systemdialog; noch nichts gefragt, noch nichts gespeichert
	const card = box.getByRole('group', { name: 'Im Studio erkennen' });
	await expect(card).toContainText('bleibt auf diesem Gerät');
	expect(await page.evaluate(() => window.__placeCalls)).toEqual([]);
	await card.getByRole('button', { name: 'Später' }).click();
	await expect(sw).not.toBeChecked();
	expect(await stored(page, 'tl-studio')).toBeNull();

	await sw.click();
	await card.getByRole('button', { name: 'Weiter' }).click();
	await expect(sw).toBeChecked();
	expect(await page.evaluate(() => window.__placeCalls)).toEqual(['request']);
	await expect(box.getByTestId('studio-status')).toHaveText('Noch kein Ort gemerkt');

	await box.getByRole('button', { name: 'Ich bin im Studio: Ort merken' }).click();
	await expect(box.getByRole('button', { name: 'Ort neu merken' })).toBeVisible();
	await expect(box.getByTestId('studio-status')).toContainText('Ort gemerkt am');
	// auf 4 Nachkommastellen gerundet, nur auf dem Gerät
	expect(await stored(page, 'tl-studio')).toMatchObject({ on: true, lat: 47.3841, lon: 13.4562, acc: 20 });

	await box.getByRole('button', { name: 'Ort vergessen' }).click();
	await expect(box.getByTestId('studio-status')).toHaveText('Noch kein Ort gemerkt');
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(box.getByTestId('studio-status')).toContainText('Ort gemerkt am');
	expect((await stored(page, 'tl-studio')).lat).toBe(47.3841);
});

test('Einstellungen: zu ungenauer Standort wird nicht gemerkt, gesperrte Freigabe führt in die iOS-Einstellungen', async ({ page }) => {
	await fakePlace(page, { auth: 'whenInUse', fix: { ...STUDIO, accuracy: 180 } });
	await mockApi(page);
	await login(page);
	const acc = await openSetting(page, 'studio');
	const box = acc.getByTestId('studio-erkennung');
	await box.getByRole('switch', { name: /Studio-Erkennung/ }).click(); // Freigabe schon erteilt: ohne Erklärkarte an
	await box.getByRole('button', { name: 'Ich bin im Studio: Ort merken' }).click();
	await expect(box.getByRole('alert')).toContainText('Standort zu ungenau (±\u00a0180\u00a0m)');
	expect((await stored(page, 'tl-studio')).lat).toBeUndefined();

	await page.evaluate(() => sessionStorage.setItem('placeAuth', 'denied'));
	await page.reload();
	const box2 = (await openSetting(page, 'studio')).getByTestId('studio-erkennung');
	await expect(box2.getByTestId('studio-status')).toHaveText('Ortsfreigabe aus – Studio-Erkennung pausiert');
	await expect(box2.getByRole('button', { name: /Ort merken/ })).toHaveCount(0);
	await box2.getByRole('button', { name: 'Einstellungen öffnen' }).click();
	expect(await page.evaluate(() => window.__placeCalls)).toContain('openSettings');
});

test('Start: im Studio erscheint „Studio erkannt“ bzw. „Im Studio?“, „Nicht jetzt“ gilt für heute', async ({ page }) => {
	await fakePlace(page, { auth: 'whenInUse', place: STUDIO });
	await mockApi(page);
	await login(page);
	await page.evaluate(() => window.__setStudio());
	await page.reload();
	const line = page.getByTestId('studio-line');
	const card = page.getByTestId('studio-card');
	await expect(line.or(card).first()).toBeVisible();
	if (await card.isVisible()) {
		await expect(card).toContainText('Heute ist keine Einheit geplant.');
		await card.getByRole('button', { name: 'Nicht jetzt' }).click();
		await expect(card).toHaveCount(0);
		await page.reload();
		await page.getByTestId('other-routine').waitFor();
		await expect(card).toHaveCount(0);
	} else {
		await expect(line).toHaveText('Studio erkannt');
	}
});

test('Start: weit weg vom Studio erscheint nichts', async ({ page }) => {
	await fakePlace(page, { auth: 'whenInUse', place: STUDIO, fix: { lat: 47.40, lon: 13.50, accuracy: 20 } });
	await mockApi(page);
	await login(page);
	await page.evaluate(() => window.__setStudio());
	await page.reload();
	await page.getByTestId('other-routine').or(page.getByRole('button', { name: /^Starten: / })).first().waitFor();
	await expect.poll(() => page.evaluate(() => window.__placeCalls.includes('locate'))).toBe(true);
	await expect(page.getByTestId('studio-line')).toHaveCount(0);
	await expect(page.getByTestId('studio-card')).toHaveCount(0);
});

test('Einheit: weit weg und 20 min Laufzeit fragt einmal „Nicht mehr im Studio?“, nichts endet von selbst', async ({ page }) => {
	await fakePlace(page, { auth: 'whenInUse', place: STUDIO, fix: { lat: 47.40, lon: 13.50, accuracy: 20 } });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await page.waitForURL(/\/einheit/);
	await expect(page.getByTestId('studio-ask')).toHaveCount(0); // Erkennung aus
	await page.evaluate(() => window.__setStudio());
	// Erst beim Laden stellen: Ein Schreiben in die laufende Seite könnte ihr nächstes Speichern überholen.
	await page.addInitScript(() => {
		if (sessionStorage.getItem('clockSet')) return;
		const s = JSON.parse(localStorage.getItem('tl-live') || 'null');
		if (!s) return;
		s.clock = { acc: 21 * 60, since: Date.now() };
		localStorage.setItem('tl-live', JSON.stringify(s));
		sessionStorage.setItem('clockSet', '1');
	});
	await page.reload();
	const ask = page.getByTestId('studio-ask');
	await expect(ask).toContainText('Nicht mehr im Studio?');
	await ask.getByRole('button', { name: 'Weiter trainieren' }).click();
	await expect(ask).toHaveCount(0);
	expect((await stored(page, 'tl-live')).studioAsked).toBe('stay');
	await page.reload();
	await page.locator('header.bar').waitFor();
	await expect(page.getByTestId('studio-ask')).toHaveCount(0);
	expect((await stored(page, 'tl-live')).ended).toBeFalsy();
});

test('Live-Aktivität: Zustand geht nur bei Änderung ans Modul, ohne Puls, wenn der Schalter aus ist', async ({ page }) => {
	await page.addInitScript(() => {
		window.__la = [];
		window.__tlLiveActivity = {
			status: async () => ({ state: 'on' }),
			update: async (o) => window.__la.push(['update', o]),
			end: async () => window.__la.push(['end'])
		};
	});
	await mockApi(page);
	await login(page);
	const acc = await openSetting(page, 'studio');
	const box = acc.getByTestId('live-aktivitaet');
	const hr = box.getByRole('switch', { name: /Puls in der Live-Aktivität/ });
	await expect(box.getByRole('switch', { name: /^Live-Aktivität/ })).toBeChecked();
	await hr.click();
	expect(await stored(page, 'tl-live-activity-hr')).toBe(false);

	await page.goto('/');
	await startRoutine(page);
	await page.waitForURL(/\/einheit/);
	await expect.poll(() => page.evaluate(() => window.__la.filter((c) => c[0] === 'update').length)).toBeGreaterThan(0);
	const first = await page.evaluate(() => window.__la.find((c) => c[0] === 'update')[1]);
	expect(first).toMatchObject({ title: 'Ganzkörper · Kraft', mode: 'run', hr: false });
	expect(first.count).toMatch(/^1\/\d+$/);
	expect(first.step).not.toBe('');
	expect(first.session).not.toBe('');
	expect(first.accent).toMatch(/^#[0-9a-f]{6}$/);
	expect(JSON.stringify(first)).not.toMatch(/bpm|kg/); // weder Puls noch Gewichte
	// die laufende Uhr allein löst keine weiteren Aufrufe aus
	const n = await page.evaluate(() => window.__la.length);
	await page.waitForTimeout(2500);
	expect(await page.evaluate(() => window.__la.length)).toBe(n);

	// Uhr anhalten: ein neuer Zustand „Pausiert“
	await page.locator('header.bar button.clock').click();
	await expect.poll(() => page.evaluate(() => window.__la.at(-1)[1]?.mode)).toBe('paused');
});

test('Widget „Valo heute“: Start legt nur Plan und Wochenstand ab', async ({ page }) => {
	await page.addInitScript(() => {
		window.__wd = [];
		window.__tlWidget = { set: async (o) => window.__wd.push(['set', JSON.parse(o.json)]), clear: async () => window.__wd.push(['clear']) };
	});
	await mockApi(page);
	await login(page);
	await expect.poll(() => page.evaluate(() => window.__wd.filter((c) => c[0] === 'set').length)).toBeGreaterThan(0);
	const p = await page.evaluate(() => window.__wd.findLast((c) => c[0] === 'set')[1]);
	expect(p.v).toBe(1);
	expect(Array.isArray(p.days)).toBe(true);
	expect(p.tint.kraft).toMatch(/^#[0-9a-f]{6}$/);
	for (const d of p.days) expect(Object.keys(d).sort()).toEqual(['bonus', 'date', 'kind', 'time', 'title']);
	// nur Plan und Wochenstand: keine Gewichte, kein Puls, kein Profil
	expect(JSON.stringify(p)).not.toMatch(/kg|bpm|coach|mail/i);
});
