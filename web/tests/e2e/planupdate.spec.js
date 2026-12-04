import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

// „Plan aktualisieren“ (U4): /plan/aktualisieren nur per URL (Einstiege folgen in U5)
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const LZ = 'Latzug, enger neutraler Griff → Latzug am Kabelturm, V-Griff';
const S4 = 'Ganzkörper · Krafttag: je Übung 1 Satz weniger';
const S24 = 'Mittwoch: Mittwoch · Ausdauer zählt zum Soll';

/** Mittwoch 08:00 Ortszeit, k Wochen vor der laufenden. */
function wednesday(k) {
	const d = new Date();
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * k + 2);
	d.setHours(8, 0, 0, 0);
	return d.toISOString();
}

// Konto mit Routinen (Phase b), zweiter Kraft-Routine außerhalb des Wochenplans, Latzug im Profil als fehlend (S2,
// vorab angehakt) und Bonus-Ausdauer an den letzten 4 Mittwochen (S24, nicht angehakt); Krafttage fehlen (S4, S14).
function preset({ missing = ['lz'], sessions = true } = {}) {
	const p = presetRoutines({ phase: 'b' });
	const gk = p.templates.find((t) => t.id === 'own_gk');
	p.templates.push({ ...structuredClone(gk), id: 'own_b', key: 'rbbbbbbbb.u.u1', name: 'Kraft B', sort: 3 });
	p.user.coach = { v: 1, missing };
	if (!sessions) return p;
	return { ...p, ...presetSessions([1, 2, 3, 4].map((k) => ({ started: wednesday(k), kind: 'ausdauer', template: 'own_mi', title: 'Mittwoch · Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 }] }))) };
}

const box = (page, title) => page.getByRole('checkbox', { name: `Übernehmen: ${title}` });
const card = (page, name) => page.getByRole('region', { name, exact: true });
const lzOf = (t) => t.blocks.find((b) => b.id === 'kraft').items.find((it) => it.id === 'kraft-lz-1');

async function open(page) {
	await page.goto('/plan/aktualisieren');
	await expect(page.getByRole('heading', { name: 'Plan aktualisieren' })).toBeVisible();
	await expect(box(page, LZ).first()).toBeVisible();
}

test('Vorschläge je Routine und Woche, nur Sicherheit vorab angehakt, Warum? mit Quelle, keine Tab-Leiste', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await open(page);
	await expect(page.locator('nav.tabbar')).toHaveCount(0);
	await expect(page.getByText(/^Seit \d+\. \d+\.: 0 Bestwerte · Soll in 0 von \d Wochen$/)).toBeVisible();

	const gk = card(page, 'Ganzkörper · Krafttag');
	await expect(gk.getByRole('heading')).toHaveText('Ganzkörper · Krafttag · 2 Vorschläge');
	await expect(box(gk, LZ)).toHaveAttribute('aria-checked', 'true'); // S2 Sicherheit (A4)
	await expect(box(gk, S4)).toHaveAttribute('aria-checked', 'false');
	await expect(card(page, 'Kraft B').getByRole('checkbox')).toHaveAttribute('aria-checked', 'true'); // auch außerhalb des Plans
	const week = card(page, 'Woche');
	await expect(box(week, S24)).toHaveAttribute('aria-checked', 'false');
	await expect(week).toContainText('Soll: 2 → 2 Krafttage · Zone 2 40 → 85 min');
	await expect(week.getByText(/^Weitere Vorschläge \(\d\)$/)).toBeVisible(); // Hinweise ohne Änderung nach hinten
	await expect(page.getByText('Ohne Vorschläge: Mittwoch · Ausdauer')).toBeVisible();

	// genau eine Primäraktion: „2 Änderungen übernehmen“ (S2 in beiden Kraft-Routinen)
	await expect(page.locator('.primary:visible')).toHaveCount(1);
	await expect(page.getByRole('button', { name: '2 Änderungen übernehmen' })).toBeEnabled();
	await box(week, S24).click();
	await expect(page.getByRole('button', { name: '3 Änderungen übernehmen' })).toBeVisible();

	await gk.getByRole('button', { name: `Warum: ${LZ}` }).click();
	const why = page.getByRole('dialog', { name: LZ });
	await expect(why).toContainText('Im Trainingsprofil als fehlend markiert.');
	await expect(why).toContainText('Routine: Ganzkörper · Krafttag · Kraft');
	await expect(why).toContainText('Setzung der App, ohne Beleg');
	await page.keyboard.press('Escape');
	await expect(why).toBeHidden();
	await week.getByRole('button', { name: `Warum: ${S24}` }).click();
	await expect(page.getByRole('dialog', { name: S24 })).toContainText('WHO 2020');
});

test('Übernehmen schreibt format: 2 mit gleichen Item-IDs, Woche und plan_applied; ein Rückgängig für alles', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	const planBefore = structuredClone(db.user.notify.plan);
	await login(page);
	await open(page);
	await box(card(page, 'Woche'), S24).click();
	const patches = [];
	page.on('request', (r) => { if (r.method() === 'PATCH' && /templates\/records/.test(r.url())) patches.push(JSON.parse(r.postData())); });
	await page.getByRole('button', { name: '3 Änderungen übernehmen' }).click();

	const res = page.getByRole('region', { name: 'Ergebnis' });
	await expect(res).toContainText('Ganzkörper · Krafttag: übernommen');
	await expect(res).toContainText('Kraft B: übernommen');
	await expect(res).toContainText('Wochenplan: übernommen');
	expect(patches.length).toBe(2);
	for (const b of patches) expect(b.format).toBe(2);
	for (const id of ['own_gk', 'own_b']) {
		const t = db.templates.find((x) => x.id === id);
		expect(lzOf(t).exercise).toBe('lzk');
		expect(t.blocks.map((b) => b.id)).toEqual(preset().templates.find((x) => x.id === 'own_gk').blocks.map((b) => b.id));
	}
	expect(db.user.notify.plan.find((e) => e.day === 3).optional).toBe(false);
	await expect.poll(() => db.user.coach?.plan_applied).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	// Übernommenes ist weg, der S4-Vorschlag ruht nach der Planänderung
	await expect(box(page, LZ)).toHaveCount(0);
	await expect(box(page, S24)).toHaveCount(0);

	const toast = page.locator('[data-undo-toast]');
	await expect(toast).toContainText('3 Änderungen übernommen');
	await toast.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('Zurückgenommen');
	for (const id of ['own_gk', 'own_b']) expect(lzOf(db.templates.find((x) => x.id === id)).exercise).toBe('lz');
	expect(patches.at(-1).format).toBe(2);
	expect(db.user.notify.plan).toEqual(planBefore);
	await expect.poll(() => db.user.coach?.plan_applied ?? null).toBe(null);
	await expect(box(page, LZ)).toHaveCount(2);
});

test('Teilfehler: andere Routinen bleiben übernommen, „Erneut speichern“ nur für die fehlende', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	let fail = true;
	await page.route(/\/api\/collections\/templates\/records\/own_b/, (route) =>
		fail && route.request().method() === 'PATCH' ? route.fulfill({ status: 503, json: { message: 'Wartung' } }) : route.fallback()
	);
	await login(page);
	await open(page);
	await page.getByRole('button', { name: '2 Änderungen übernehmen' }).click();
	const res = page.getByRole('region', { name: 'Ergebnis' });
	await expect(res).toContainText('Ganzkörper · Krafttag: übernommen');
	await expect(res).toContainText('Kraft B: Nicht gespeichert (Wartung).');
	await expect(page.locator('[data-undo-toast]')).toContainText('1 Änderung übernommen, 1 Teil nicht');
	expect(lzOf(db.templates.find((x) => x.id === 'own_gk')).exercise).toBe('lzk');
	expect(lzOf(db.templates.find((x) => x.id === 'own_b')).exercise).toBe('lz');
	await expect(res.getByRole('button', { name: 'Erneut speichern' })).toHaveCount(1);
	// Der Vorschlag für Kraft B steht noch da (nicht verloren)
	await expect(box(card(page, 'Kraft B'), LZ)).toBeVisible();

	fail = false;
	await res.getByRole('button', { name: 'Erneut speichern' }).click();
	await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText('Kraft B: übernommen');
	expect(lzOf(db.templates.find((x) => x.id === 'own_b')).exercise).toBe('lzk');
	await expect(box(page, LZ)).toHaveCount(0);
});

test('„Nicht jetzt“ ruht nach Neuladen, Rückgängig im Hinweis, „Nicht mehr vorschlagen“', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await open(page);
	const gk = card(page, 'Ganzkörper · Krafttag');
	await gk.getByRole('button', { name: `Nicht jetzt: ${S4}` }).click();
	await expect(box(page, S4)).toHaveCount(0);
	await expect(page.locator('[data-undo-toast]')).toContainText('Ruht 8 Wochen');
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(box(page, S4)).toBeVisible();

	await gk.getByRole('button', { name: `Nicht jetzt: ${S4}` }).click();
	await expect.poll(() => db.user.tips?.seen?.['upd:S4:own_gk']?.state).toBe('ok');
	const until = new Date(db.user.tips.seen['upd:S4:own_gk'].until);
	expect(Math.round((until - Date.now()) / 864e5)).toBe(56);
	expect(db.user.tips.seen['upd:S4:own_gk'].first).toBeUndefined();
	await card(page, 'Kraft B').getByRole('button', { name: `Nicht mehr vorschlagen: ${LZ}` }).click();
	await expect.poll(() => db.user.tips?.seen?.['upd:S2:own_b:kraft-lz-1']?.state).toBe('never');
	await expect(card(page, 'Kraft B')).toHaveCount(0);

	await page.reload();
	await expect(box(page, LZ)).toHaveCount(1);
	await expect(box(page, S4)).toHaveCount(0);
	await expect(page.getByRole('button', { name: '1 Änderung übernehmen' })).toBeVisible();
});

test('Offline: ansehen ja, Übernehmen gesperrt mit Hinweis', async ({ page }) => {
	let offline = false;
	await mockApi(page, { preset: preset(), offline: () => offline });
	await login(page);
	await open(page);
	offline = true;
	await page.context().setOffline(true);
	const btn = page.getByRole('button', { name: '2 Änderungen übernehmen' });
	await expect(btn).toBeDisabled();
	await expect(page.getByText('Übernehmen nur mit Netz')).toBeVisible();
	await expect(page.getByText('Offline – ansehen geht, speichern nur mit Netz.')).toBeVisible();
	// Ablehnen geht offline (am Konto lokal zuerst)
	await card(page, 'Ganzkörper · Krafttag').getByRole('button', { name: `Nicht jetzt: ${S4}` }).click();
	await expect(box(page, S4)).toHaveCount(0);
	await page.context().setOffline(false);
	offline = false;
	await expect(btn).toBeEnabled();
});

test('Leerzustand: zu wenig Daten, Link zum ganz neuen Plan öffnet den Vorschlag', async ({ page }) => {
	await mockApi(page, { preset: preset({ missing: [], sessions: false }) });
	await login(page);
	await page.goto('/plan/aktualisieren');
	await expect(page.getByText('Noch zu wenig Trainings seit der letzten Änderung.')).toBeVisible();
	await expect(page.getByText('Ganzkörper · Krafttag: noch 3 Einheiten, dann vergleicht die App Dauer, Tausch und Weglassen.')).toBeVisible();
	await expect(page.locator('.savebar')).toHaveCount(0);
	await page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' }).click();
	await expect(page.getByRole('dialog', { name: 'Plan vorschlagen', exact: true })).toBeVisible();
	await expect(page).toHaveURL(/\/plan$/);
});
