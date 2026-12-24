// Laufende Einheit geräteübergreifend (Konzept docs/konzepte/einheit-geraete.md, Entscheidung „Fließend mitnehmen“):
// zwei Geräte (eigene Browser-Kontexte, gemeinsamer Mock-Server) setzen dieselbe Einheit fort.
import { test, expect } from '@playwright/test';
import { mockApi, login, loginOnly, startRoutine, goToStep, endTraining, saveSession, discardTraining } from '../helpers/mock-api.js';

const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

const item = (page, name) => page.locator('section.step .it').filter({ has: page.locator('h3', { hasText: name }) });
const setsIn = (db) => Object.values(db.live?.state?.sets || {}).reduce((a, l) => a + l.length, 0);
const wake = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

async function device(browser, db, ua, flag = null) {
	const ctx = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
	const page = await ctx.newPage();
	await mockApi(page, { db, ...(flag ? { offline: () => flag.off } : {}) });
	return { ctx, page };
}

test('Am iPad begonnen, am iPhone weiter eingetragen und gespeichert; das iPad folgt', async ({ browser }) => {
	const ipad = await device(browser, null, IPAD);
	const db = await mockApi(ipad.page);
	db.user.notify = { plan: [] };
	await login(ipad.page);
	await startRoutine(ipad.page);
	await goToStep(ipad.page, 'Beinpresse');
	await ipad.page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await item(ipad.page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await expect.poll(() => setsIn(db)).toBe(1);
	expect(db.live.device).toBe('iPad');

	// iPhone ohne eigene Einheit: übernimmt die laufende beim Start
	const iphone = await device(browser, db, IPHONE);
	await loginOnly(iphone.page);
	// L-E21: unter „Einheit fortsetzen“ steht, wo zuletzt eingetragen wurde
	await expect(iphone.page.getByTestId('live-from')).toHaveText(/^Zuletzt am iPad · \d\d:\d\d · 1 Satz$/);
	await expect(iphone.page.getByTestId('live-from-more')).toHaveCount(0);
	await iphone.page.getByRole('button', { name: 'Einheit fortsetzen' }).or(iphone.page.getByRole('link', { name: 'Einheit fortsetzen' })).first().click();
	await expect(iphone.page).toHaveURL(/\/einheit$/);
	await goToStep(iphone.page, 'Beinpresse');
	await expect(item(iphone.page, 'Beinpresse').locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'true');
	await iphone.page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '35');
	await item(iphone.page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await expect.poll(() => setsIn(db)).toBe(2);
	expect(db.live.device).toBe('iPhone');

	// iPad wieder im Vordergrund: holt den Satz vom iPhone ohne Rückfrage
	await wake(ipad.page);
	await expect(item(ipad.page, 'Latzug').locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'true');
	await expect(ipad.page.getByRole('dialog', { name: 'Auf zwei Geräten geändert' })).toHaveCount(0);

	// Am iPhone speichern: eine Einheit am Server, das Ende kommt am iPad an
	const sid = db.live.sid;
	await endTraining(iphone.page);
	await saveSession(iphone.page);
	await expect.poll(() => db.live.ended.includes(sid) && db.live.state === null).toBe(true);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.set_logs.length).toBe(2);

	await wake(ipad.page);
	const gone = ipad.page.getByRole('dialog', { name: 'Einheit schon gespeichert' });
	// L-E21: Gerät, gespeichert und Uhrzeit vom beendenden Gerät
	await expect(gone).toContainText(/Auf deinem iPhone um \d\d:\d\d gespeichert\./);
	expect(db.live.lastEnd).toMatchObject({ sid, device: 'iPhone', saved: true });
	await gone.getByRole('button', { name: 'Zum Start' }).click();
	await expect(ipad.page).toHaveURL(/\/$/);
	await expect(ipad.page.getByText('Einheit fortsetzen')).toHaveCount(0);
	expect(await ipad.page.evaluate(() => localStorage.getItem('tl-live'))).toBeNull();
	await expect.poll(() => db.sessions.length).toBe(1);
	await ipad.ctx.close();
	await iphone.ctx.close();
});

test('Beide ohne Netz an derselben Übung: die App fragt; andere Übungen werden still zusammengeführt', async ({ browser }) => {
	const ipad = await device(browser, null, IPAD);
	const net = { off: false };
	const db = await mockApi(ipad.page, { offline: () => net.off });
	db.user.notify = { plan: [] };
	await login(ipad.page);
	await startRoutine(ipad.page);
	await goToStep(ipad.page, 'Beinpresse');
	await ipad.page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await item(ipad.page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await expect.poll(() => setsIn(db)).toBe(1);

	const iphone = await device(browser, db, IPHONE, net);
	await loginOnly(iphone.page);
	await iphone.page.getByText('Einheit fortsetzen').first().click();
	await goToStep(iphone.page, 'Beinpresse');

	// Funkloch auf beiden Geräten
	net.off = true;
	await ipad.ctx.setOffline(true);
	await iphone.ctx.setOffline(true);
	await ipad.page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await item(ipad.page, 'Beinpresse').locator('.set[data-set$=":1"]').click();
	await iphone.page.fill('[aria-label="Gewicht Beinpresse"]', '70');
	await item(iphone.page, 'Beinpresse').locator('.set[data-set$=":1"]').click();
	await iphone.page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '35');
	await item(iphone.page, 'Latzug').locator('.set[data-set$=":0"]').click();

	// Erst das iPad wieder online: kommt ohne Rückfrage hoch
	net.off = false;
	await ipad.ctx.setOffline(false);
	await expect.poll(() => setsIn(db)).toBe(2);
	// Dann das iPhone: Latzug zusammengeführt, Beinpresse strittig
	await iphone.ctx.setOffline(false);
	const sheet = iphone.page.getByRole('dialog', { name: 'Auf zwei Geräten geändert' });
	await expect(sheet).toContainText('auch auf dem iPad');
	await sheet.getByRole('button', { name: 'Stand vom iPad nehmen' }).click();
	await expect(sheet).toHaveCount(0);
	await expect.poll(() => setsIn(db)).toBe(3); // 2 Beinpresse (iPad) + 1 Latzug (iPhone)
	const bp = Object.entries(db.live.state.sets).find(([, l]) => l.length === 2)[1];
	expect(bp.map((x) => Number(x.kg))).toEqual([60, 60]);

	await wake(ipad.page);
	await expect(item(ipad.page, 'Latzug').locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'true');
	await ipad.ctx.close();
	await iphone.ctx.close();
});

test('Verwerfen meldet das Ende an die anderen Geräte', async ({ page }) => {
	const db = await mockApi(page);
	db.user.notify = { plan: [] };
	await login(page);
	await startRoutine(page);
	await expect.poll(() => db.live?.rev || 0).toBeGreaterThan(0);
	const sid = db.live.sid;
	await discardTraining(page);
	await expect(page).toHaveURL(/\/$/);
	await expect.poll(() => db.live.ended.includes(sid)).toBe(true);
	expect(db.live.state).toBeNull();
});

test('Zwei Einheiten: „Diese hier behalten“ lädt sie hoch, ohne erneut zu fragen; die andere endet auf dem iPad', async ({ browser }) => {
	const net = { off: false };
	const iphone = await device(browser, null, IPHONE);
	const db = await mockApi(iphone.page, { offline: () => net.off });
	db.user.notify = { plan: [] };
	await login(iphone.page);
	// iPhone startet ohne Netz eine eigene Einheit, während am iPad eine andere läuft (Plan-Tab vorher einmal mit Netz geladen)
	await iphone.page.locator('nav a[href="/plan"]').first().click();
	await expect(iphone.page.locator('#routinen')).toBeVisible();
	net.off = true;
	await iphone.ctx.setOffline(true);
	await startRoutine(iphone.page);
	await expect(iphone.page).toHaveURL(/\/einheit$/);
	const mine = await iphone.page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).sid);

	const ipad = await device(browser, db, IPAD);
	await login(ipad.page);
	await startRoutine(ipad.page);
	await expect.poll(() => db.live?.state?.sid || '').not.toBe('');
	const other = db.live.sid;
	expect(other).not.toBe(mine);

	net.off = false;
	await iphone.ctx.setOffline(false);
	const sheet = iphone.page.getByRole('dialog', { name: 'Zwei Einheiten laufen' });
	await expect(sheet).toContainText('Auf dem iPad läuft seit');
	// Prüfung 23. 12. 2026 (E-006): beide Seiten beim Namen, kein doppeldeutiges „die andere“
	await expect(sheet).toContainText(/Auf diesem Gerät: „.+“, \d+ (Satz|Sätze)\. Nur eine kann laufen, die nicht gewählte wird verworfen\./);
	await expect(sheet.getByRole('button', { name: 'Einheit vom iPad fortsetzen' })).toBeVisible();
	// Hauptknopf ist die Einheit auf diesem Gerät (Lukas 24. 12. 2026)
	const mineBtn = sheet.getByRole('button', { name: 'Einheit von diesem Gerät fortsetzen' });
	await expect(mineBtn).toHaveClass(/primary/);
	await expect(sheet.locator('button[data-live]').first()).toHaveText('Einheit von diesem Gerät fortsetzen');
	await mineBtn.click();
	await expect.poll(() => db.live.sid).toBe(mine);
	expect(db.live.ended).toContain(other);
	await wake(iphone.page);
	await iphone.page.waitForTimeout(500);
	await expect(sheet).toHaveCount(0);

	await wake(ipad.page);
	await expect(ipad.page.getByRole('dialog', { name: 'Einheit schon gespeichert' })).toBeVisible();
	await ipad.ctx.close();
	await iphone.ctx.close();
});
