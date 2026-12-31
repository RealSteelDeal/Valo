import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { footFrames } from '../helpers/footFrames.js';

// „Plan aktualisieren“ (U4): Seite /plan/aktualisieren; Einstiege (U5) in einstiege.spec.js
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const LZ = 'Latzug, enger neutraler Griff → Latzug am Kabelturm, V-Griff';
const S4 = 'Je Übung 1 Satz weniger'; // steht in der Karte „Ganzkörper · Kraft“, ohne den Namen zu wiederholen
const S24 = 'Ausdauer am Mittwoch zählt zum Soll'; // die Routine heißt nur „Ausdauer“, der Tag kommt aus dem Wochenplan (`onDay`)

/** Mittwoch 08:00 Ortszeit, k Wochen vor der laufenden. */
function wednesday(k) {
	const d = new Date();
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * k + 2);
	d.setHours(8, 0, 0, 0);
	return d.toISOString();
}

// Konto mit Routinen (Phase b), zweiter Kraft-Routine außerhalb des Wochenplans, Latzug im Profil als fehlend (S2,
// vorab angehakt) und Bonus-Ausdauer an den letzten 4 Mittwochen (S24, nicht angehakt); Krafttage fehlen (S4, S14).
// `plank`: Unterarmstütz in der Routine, damit der Plan-Check ruhig ist (sonst schlägt S25 ihn für den Rumpf vor).
function preset({ missing = ['lz'], sessions = true, birthYear = null, plank = false } = {}) {
	const p = presetRoutines({ phase: 'b' });
	const gk = p.templates.find((t) => t.id === 'own_gk');
	if (plank) gk.blocks.find((b) => b.id === 'kraft').items.push({ id: 'kraft-plk-7', exercise: 'plk', group: 'E', sets: 2, reps: '30', rest: 60 });
	p.templates.push({ ...structuredClone(gk), id: 'own_b', key: 'rbbbbbbbb.u.u1', name: 'Kraft B', sort: 3 });
	p.user.coach = { v: 1, missing };
	if (birthYear) p.user.profile = { sex: 'm', birth_year: birthYear, weight_kg: 80 };
	if (!sessions) return p;
	return { ...p, ...presetSessions([1, 2, 3, 4].map((k) => ({ started: wednesday(k), kind: 'ausdauer', template: 'own_mi', title: 'Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 }] }))) };
}

const box = (page, title) => page.getByRole('checkbox', { name: `Übernehmen: ${title}` });
const card = (page, name) => page.getByRole('region', { name, exact: true });
/** „Nicht jetzt“ bzw. „Nicht mehr vorschlagen“ im Fuß des Warum-Sheets der Zeile. */
async function dismiss(page, scope, title, name = 'Nicht jetzt') {
	await scope.getByRole('button', { name: `Warum: ${title}` }).click();
	// lange Titel stehen im Inhalt, die Titelzeile fragt kurz (S-029)
	const why = page.getByRole('dialog', { name: title.length > 36 ? 'Warum dieser Vorschlag?' : title });
	await why.getByRole('button', { name, exact: true }).click();
	await expect(why).toBeHidden();
}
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
	// Kopfzeile nur mit Erreichtem: ohne Bestwert und ohne erfülltes Soll keine Zeile mit Nullen
	await expect(page.getByText(/^Seit \d+\. \d+\.:/)).toHaveCount(0);

	const gk = card(page, 'Ganzkörper · Kraft');
	await expect(gk.getByRole('heading')).toHaveText('Ganzkörper · Kraft · 2 Vorschläge');
	await expect(box(gk, LZ)).toHaveAttribute('aria-checked', 'true'); // S2 Sicherheit (A4)
	await expect(box(gk, S4)).toHaveAttribute('aria-checked', 'false');
	await expect(card(page, 'Kraft B').getByRole('checkbox')).toHaveAttribute('aria-checked', 'true'); // auch außerhalb des Plans
	const week = card(page, 'Woche');
	await expect(box(week, S24)).toHaveAttribute('aria-checked', 'false');
	await expect(week).toContainText('Soll: Kraft 2 → 2 · Ausdauer 60 → 115 min');
	await expect(week.getByRole('heading')).toHaveText('Woche · 1 Vorschlag · 1 Hinweis'); // S17: Gruppen-Hinweise in einer Zeile, deshalb kein „Weitere Vorschläge“ mehr
	await expect(page.getByText('Ohne Vorschläge: Ausdauer')).toBeVisible();
	// je Zeile nur „Warum?“ (Ablehnen im Warum-Sheet), keine Knopfreihe
	await expect(gk.getByRole('button', { name: /^Nicht (jetzt|mehr vorschlagen)/ })).toHaveCount(0);

	// genau eine Primäraktion: „2 Änderungen übernehmen“ (S2 in beiden Kraft-Routinen)
	await expect(page.locator('.primary:visible')).toHaveCount(1);
	await expect(page.getByRole('button', { name: '2 Änderungen übernehmen' })).toBeEnabled();
	await box(week, S24).click();
	await expect(page.getByRole('button', { name: '3 Änderungen übernehmen' })).toBeVisible();

	await gk.getByRole('button', { name: `Warum: ${LZ}` }).click();
	const why = page.getByRole('dialog', { name: 'Warum dieser Vorschlag?' });
	await expect(why).toContainText(LZ);
	await expect(why).toContainText('Im Trainingsprofil als fehlend markiert.');
	await expect(why).toContainText('Routine: Ganzkörper · Kraft');
	await expect(why).toContainText('Von der App festgelegt, ohne Studie');
	// Korrektur B2, B16: „Nicht jetzt“ (shadcn outline) wie .secondary ohne eigene Fläche, auch dunkel;
	// „Nicht mehr vorschlagen“ als Textknopf
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
	await expect(why.getByRole('button', { name: 'Nicht jetzt', exact: true })).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await expect(why.getByRole('button', { name: 'Nicht mehr vorschlagen', exact: true })).toHaveClass(/tl-textbtn/);
	await page.emulateMedia({ colorScheme: 'light' });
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
	await expect(res).toContainText('Ganzkörper · Kraft: übernommen');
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

test('Teilfehler: andere Routinen bleiben übernommen, „Erneut versuchen“ nur für die fehlende', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	let fail = true;
	await page.route(/\/api\/collections\/templates\/records\/own_b/, (route) =>
		fail && route.request().method() === 'PATCH' ? route.fulfill({ status: 503, json: { message: 'Wartung' } }) : route.fallback()
	);
	await login(page);
	await open(page);
	await page.getByRole('button', { name: '2 Änderungen übernehmen' }).click();
	const res = page.getByRole('region', { name: 'Ergebnis' });
	await expect(res).toContainText('Ganzkörper · Kraft: übernommen');
	await expect(res).toContainText('Kraft B: Nicht gespeichert. Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.');
	await expect(page.locator('[data-undo-toast]')).toContainText('1 Änderung übernommen, 1 Teil nicht');
	expect(lzOf(db.templates.find((x) => x.id === 'own_gk')).exercise).toBe('lzk');
	expect(lzOf(db.templates.find((x) => x.id === 'own_b')).exercise).toBe('lz');
	await expect(res.getByRole('button', { name: 'Erneut versuchen' })).toHaveCount(1);
	// Der Vorschlag für Kraft B steht noch da (nicht verloren), aber nicht wieder angehakt: ein Weg, „Erneut versuchen“
	await expect(box(card(page, 'Kraft B'), LZ)).toHaveAttribute('aria-checked', 'false');
	await expect(page.getByRole('button', { name: 'Änderungen übernehmen' })).toBeDisabled();
	await expect(page.getByTestId('pick-hint')).toHaveText('Hake an, was du übernehmen willst.'); // L-S14

	fail = false;
	await res.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText('Kraft B: übernommen');
	expect(lzOf(db.templates.find((x) => x.id === 'own_b')).exercise).toBe('lzk');
	await expect(box(page, LZ)).toHaveCount(0);
	// Rückgängig nach „Erneut versuchen“ nimmt beide Durchgänge zurück
	const toast = page.locator('[data-undo-toast]');
	await expect(toast).toContainText('2 Änderungen übernommen');
	await toast.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('Zurückgenommen');
	for (const id of ['own_gk', 'own_b']) expect(lzOf(db.templates.find((x) => x.id === id)).exercise).toBe('lz');
	await expect(box(page, LZ)).toHaveCount(2);
});

test('„Nicht jetzt“ ruht nach Neuladen, Rückgängig im Hinweis, „Nicht mehr vorschlagen“', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await open(page);
	const gk = card(page, 'Ganzkörper · Kraft');
	await dismiss(page, gk, S4);
	await expect(box(page, S4)).toHaveCount(0);
	await expect(page.locator('[data-undo-toast]')).toContainText('Kommt in 8 Wochen wieder');
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(box(page, S4)).toBeVisible();

	await dismiss(page, gk, S4);
	await expect.poll(() => db.user.tips?.seen?.['upd:S4:own_gk']?.state).toBe('ok');
	const until = new Date(db.user.tips.seen['upd:S4:own_gk'].until);
	expect(Math.round((until - Date.now()) / 864e5)).toBe(56);
	expect(db.user.tips.seen['upd:S4:own_gk'].first).toBeUndefined();
	await dismiss(page, card(page, 'Kraft B'), LZ, 'Nicht mehr vorschlagen');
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
	await expect(page.getByText('Übernehmen geht nur mit Netz.')).toBeVisible();
	await expect(page.getByText(/^Offline – ansehen geht/)).toHaveCount(0); // ein Hinweis, an der gesperrten Aktion
	// Ablehnen geht offline (am Konto lokal zuerst); der Hinweis steht über der höheren Leiste
	await dismiss(page, card(page, 'Ganzkörper · Kraft'), S4);
	await expect(box(page, S4)).toHaveCount(0);
	const t = await page.locator('[data-undo-toast]').boundingBox();
	const bar = await page.locator('.savebar').boundingBox();
	expect(t.y + t.height).toBeLessThanOrEqual(bar.y - 8);
	await page.context().setOffline(false);
	offline = false;
	await expect(btn).toBeEnabled();
});

test('Leerzustand: zu wenig Daten, Link zum ganz neuen Plan öffnet den Vorschlag', async ({ page }) => {
	await mockApi(page, { preset: preset({ missing: [], sessions: false, plank: true }) });
	await login(page);
	await page.goto('/plan/aktualisieren');
	await expect(page.getByText('Noch zu wenig Einheiten seit der letzten Änderung.')).toBeVisible();
	await expect(page.getByText('Ganzkörper · Kraft: noch 3 Einheiten, dann sieht die App, ob Dauer und Übungen noch passen.')).toBeVisible();
	await expect(page.locator('.savebar')).toHaveCount(0);
	await page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' }).click();
	// Neustart des Onboardings (E7, A17) statt Sheet
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'restart');
});

test('„Nur halten?“ schon bei Soll 2 (S4 nur als Kürzen in der Routine)', async ({ page }) => {
	await mockApi(page, { preset: preset({ birthYear: 1985 }) });
	await login(page);
	await open(page);
	await expect(card(page, 'Woche').getByRole('checkbox', { name: /Halteplan/ })).toHaveCount(0);
	await page.getByRole('button', { name: 'Nur halten? Halteplan mit 1× Kraft zeigen' }).click();
	const halten = box(card(page, 'Woche'), 'Halteplan: 1× Kraft');
	await expect(halten).toHaveAttribute('aria-checked', 'false');
	await expect(card(page, 'Woche')).toContainText('Soll: Kraft 2 → 1 · Ausdauer');
	await expect(page.getByRole('button', { name: /^Nur halten\?/ })).toHaveCount(0);
	// Rückweg (31. 12. 2026): derselbe Knopf nimmt den Halteplan samt Haken wieder weg
	await halten.click();
	await expect(halten).toHaveAttribute('aria-checked', 'true');
	await page.getByRole('button', { name: 'Halteplan mit 1× Kraft ausblenden' }).click();
	await expect(halten).toHaveCount(0);
	await expect(page.locator('.savebar .primary')).toHaveText('2 Änderungen übernehmen'); // nur die Sicherheit
	await page.getByRole('button', { name: 'Nur halten? Halteplan mit 1× Kraft zeigen' }).click();
	await expect(halten).toHaveAttribute('aria-checked', 'false');
});

test('„Nur halten?“ fehlt ab 65', async ({ page }) => {
	await mockApi(page, { preset: preset({ birthYear: 1950 }) });
	await login(page);
	await open(page);
	await expect(box(page, S4)).toBeVisible();
	await expect(page.getByRole('button', { name: /^Nur halten\?/ })).toHaveCount(0);
});

test('Leerzustand offline: kein toter Link; /plan?vorschlagen führt auch offline ins Onboarding', async ({ page }) => {
	await mockApi(page, { preset: preset({ missing: [], sessions: false, plank: true }) });
	await login(page);
	await page.goto('/plan/aktualisieren');
	await expect(page.getByText('Noch zu wenig Einheiten seit der letzten Änderung.')).toBeVisible();
	await page.context().setOffline(true);
	await expect(page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' })).toHaveCount(0);
	await expect(page.getByText('Plan vorschlagen geht nur mit Netz.', { exact: true })).toBeVisible();
	await page.context().setOffline(false);

	// Direkt aufgerufen, ohne Netz: Fragen gehen, Anlegen erst mit Netz (Hinweis an „Plan übernehmen“)
	await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
	await page.goto('/plan?vorschlagen');
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'restart');
});

test('E6: Kopfzeile der BMI-Automatik; Fuß des Warum-Sheets bleibt beim Schließen „Nicht nötig“; speichert „aus“ mit Rückgängig', async ({ page }) => {
	// Brustpresse fehlt (S2): ohne Automatik wäre der Ersatz eine Übung am Boden, mit BMI ≥ 30 eine ohne
	const p = preset({ missing: ['lz', 'br', 'bpk'] });
	p.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 95, height_cm: 170 };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await open(page);
	const line = page.locator('[data-ease-line]');
	await expect(line).toContainText('Übungen ohne Boden zuerst, weil BMI\u00a0≥\u00a030');
	// Grund an der Zeile ohne Fachwort und ohne die Ursache doppelt
	await expect(page.getByText('Gewählt statt einer Übung am Boden.', { exact: false }).first()).toBeVisible();
	await expect(page.locator('main')).not.toContainText('Gestaltungsentscheidung');

	await line.getByRole('button', { name: 'Warum: Reihenfolge der Übungen' }).click();
	const why = page.getByRole('dialog', { name: 'Reihenfolge der Übungen' });
	await expect(why.locator('.seen li').first()).toHaveText('Aus Gewicht und Größe ergibt sich ein BMI ab 30. Deshalb stehen Übungen ohne Boden vorn.');
	await expect(why).not.toContainText('95');
	await expect(why.getByRole('button', { name: 'Nicht jetzt' })).toHaveCount(0);
	const frames = await footFrames(page, 'Reihenfolge der Übungen');
	await why.getByRole('button', { name: 'Nicht nötig' }).click();
	expect(new Set(await frames())).toEqual(new Set(['Nicht nötig']));
	await expect(why).toBeHidden();
	await expect(line).toHaveCount(0);
	const patches = () => db.patches.filter((x) => 'coach' in x).map((x) => x.coach);
	await expect.poll(() => patches().length).toBe(1);
	expect(patches()[0].prefs).toEqual({ floor: false, impact: false });
	await expect(page.getByText('Kommt in 8 Wochen wieder')).toHaveCount(0);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(line).toBeVisible();
});
