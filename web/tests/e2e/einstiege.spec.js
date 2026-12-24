import { test, expect, devices } from '@playwright/test';
import { mockApi, presetRoutines, presetSessions } from '../helpers/mock-api.js';

// login() aus mock-api wartet auf die Kraft-Routine; hier gibt es Konten ohne
async function login(page) {
	await page.goto('/');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.click('button:text-is("Anmelden")');
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await page.waitForLoadState('networkidle');
}

// Einstiege „Plan aktualisieren“ (U5): Karte auf /plan, Tipp-Link auf der Startseite, Trainingsprofil; Verzweigung
// ohne eigene Kraft-Routine in den Planvorschlag.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const DAY = 86400000;
const LZ = 'Latzug, enger neutraler Griff → Latzug am Kabelturm, V-Griff';

/** Wochentag `wd` (0 = Montag) 10:00 Ortszeit, k Wochen vor der laufenden. */
function weekday(k, wd = 0) {
	const d = new Date();
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * k + wd);
	d.setHours(10, 0, 0, 0);
	return d.toISOString();
}

// Konto mit Routinen (Phase b), zweiter Kraft-Routine und Latzug als fehlend (S2) wie in planupdate.spec
function preset({ missing = ['lz'], sessions = [], plank = false } = {}) {
	const p = presetRoutines({ phase: 'b' });
	const gk = p.templates.find((t) => t.id === 'own_gk');
	// Unterarmstütz in der Routine: Plan-Check ruhig, ohne Einheiten dann gar kein Vorschlag (sonst S25 für den Rumpf)
	if (plank) gk.blocks.find((b) => b.id === 'kraft').items.push({ id: 'kraft-plk-7', exercise: 'plk', group: 'E', sets: 2, reps: '30', rest: 60 });
	p.templates.push({ ...structuredClone(gk), id: 'own_b', key: 'rbbbbbbbb.u.u1', name: 'Kraft B', sort: 3 });
	p.user.coach = { v: 1, missing };
	return sessions.length ? { ...p, ...presetSessions(sessions) } : p;
}
// Ohne eigene Kraft-Routine (nur die Ausdauer-Routine): Einstieg führt in den Planvorschlag
function noKraft() {
	const p = presetRoutines({ phase: 'b' });
	p.templates = p.templates.filter((t) => !(t.user && t.kind === 'kraft'));
	p.user.notify.plan = p.user.notify.plan.filter((e) => e.kind !== 'kraft');
	return p;
}

test('/plan: Karte „Plan aktualisieren“ mit Anzahl und erster Zeile samt Routinennamen, offline ansehbar', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/plan');
	const card = page.locator('a.updcard');
	await expect(card).toBeVisible();
	await expect(card.locator('b')).toHaveText('Plan aktualisieren');
	// V18 b: eine Zeile „n Vorschläge, z. B. <erste Zeile>“ bzw. „1 Vorschlag: …“ (S23)
	await expect(card.locator('small')).toHaveText(/^\d+ Vorschläge, z\.\u00a0B\. /);
	// Sicherheit zuerst; außerhalb der Routinenkarte trägt die Zeile den Routinennamen
	await expect(card.locator('.uptop')).toHaveText(`Ganzkörper · Kraft: ${LZ}`);
	// Karte direkt über „Plan vorschlagen“, beide Wege bleiben; mit Kraft-Routine ist der Vorschlag der zweite Weg
	await expect(page.locator('a.suggest')).toHaveText('Ganz neuen Plan vorschlagen');
	await expect(page.locator('a.suggest')).toHaveAttribute('href', '/willkommen?neustart=neu');
	const order = await page.evaluate(() => !!(document.querySelector('a.updcard').compareDocumentPosition(document.querySelector('a.suggest')) & Node.DOCUMENT_POSITION_FOLLOWING));
	expect(order).toBe(true);
	// Korrektur B2, B38: Titel bündig mit dem Akkordeon „Plan-Check“ darüber, Chevron in derselben Farbe
	const pcTitle = await page.locator('[data-plancheck] .dc-title').boundingBox();
	const upTitle = await card.locator('b').boundingBox();
	expect(Math.abs(pcTitle.x - upTitle.x)).toBeLessThan(1);
	const chev = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).color);
	expect(await chev('a.updcard .chev')).toBe(await chev('[data-plancheck] .dc-chev'));

	// Einmal online hin und zurück (in der App hält der Service Worker die Seite vor, die Vite-Vorschau nicht)
	await card.click();
	await expect(page).toHaveURL(/\/plan\/aktualisieren$/);
	await expect(page.getByRole('checkbox', { name: `Übernehmen: ${LZ}` }).first()).toBeVisible();
	await page.goBack();
	await expect(card).toBeVisible();
	await expect(card).not.toContainText('Übernehmen nur mit Netz');

	await page.context().setOffline(true);
	await expect(card).toContainText('· Übernehmen geht nur mit Netz.');
	// Fragen gehen auch offline (Onboarding), nur das Anlegen braucht Netz
	await expect(page.locator('a.suggest')).toContainText('Anlegen geht nur mit Netz.');
	// Hinweis unter dem Knopftext, nicht als eigene Spalte daneben (Review E9); Knopftext bleibt einzeilig
	const tx = await page.locator('a.suggest .sgtx').evaluate((el) => {
		const range = document.createRange();
		range.selectNodeContents(el.firstChild);
		const t = range.getClientRects();
		return { lines: t.length, textTop: t[0].top, smallTop: el.querySelector('small').getBoundingClientRect().top };
	});
	expect(tx.lines).toBe(1);
	expect(tx.smallTop).toBeGreaterThan(tx.textTop);
	await expect(page.locator('a.suggest small')).toHaveText('Anlegen geht nur mit Netz.');
	await card.click();
	await expect(page).toHaveURL(/\/plan\/aktualisieren$/);
	await expect(page.getByRole('checkbox', { name: `Übernehmen: ${LZ}` }).first()).toBeVisible();
	await expect(page.getByText('Übernehmen geht nur mit Netz.')).toBeVisible();
	await page.context().setOffline(false);
});

test('/plan: ohne eigene Kraft-Routine keine Karte, nur „Plan vorschlagen“', async ({ page }) => {
	await mockApi(page, { preset: noKraft() });
	await login(page);
	await page.goto('/plan');
	await expect(page.locator('a.suggest')).toHaveText('Plan vorschlagen');
	await expect(page.locator('a.suggest')).toHaveAttribute('href', '/willkommen?neustart');
	await expect(page.locator('a.updcard')).toHaveCount(0);
	await page.context().setOffline(true);
	await expect(page.locator('a.suggest')).toContainText('Anlegen geht nur mit Netz.');
	await page.context().setOffline(false);
});

test('/plan ohne Einheiten: Plan-Check-Lücke zählt „für deinen Plan“, nicht „aus deinen Trainings“; ohne Vorschlag bleibt die Karte', async ({ page }) => {
	await mockApi(page, { preset: preset({ missing: [] }) });
	await login(page);
	await page.goto('/plan');
	const card = page.locator('a.updcard');
	await expect(card.locator('small')).toHaveText(/^1 Vorschlag: /);
	await expect(card).not.toContainText('aus deinen Trainings');
	await expect(card.locator('.uptop')).toContainText('Unterarmstütz (Plank)');
	await expect(card.locator('.uptop')).not.toContainText('hinzu');
});

test('/plan mit Kraft-Routine und ohne Vorschläge: Karte führt zur Seite („Plan aktualisieren“ bleibt erreichbar)', async ({ page }) => {
	await mockApi(page, { preset: preset({ missing: [], plank: true }) });
	await login(page);
	await page.goto('/plan');
	const card = page.locator('a.updcard');
	await expect(card.locator('small')).toHaveText('Gerade keine Vorschläge');
	await expect(card.locator('.uptop')).toHaveCount(0);
	await page.context().setOffline(true);
	await expect(card).not.toContainText('Übernehmen nur mit Netz');
	await page.context().setOffline(false);
	await card.click();
	await expect(page).toHaveURL(/\/plan\/aktualisieren$/);
	await expect(page.getByText('Noch zu wenig Einheiten seit der letzten Änderung.')).toBeVisible();
});

test('Tipp „Plan prüfen“ auf der Startseite führt zu „Plan aktualisieren“', async ({ page }) => {
	const p = preset({ missing: [] });
	p.user.coach.plan_applied = new Date(Date.now() - 60 * DAY).toISOString().slice(0, 10);
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/');
	const tip = page.locator('article.tipcard');
	await expect(tip).toContainText('Dein Plan läuft seit 8 Wochen.');
	await tip.getByRole('link', { name: 'Plan aktualisieren' }).click();
	await expect(page).toHaveURL(/\/plan\/aktualisieren$/);
	await expect(page.getByRole('heading', { name: 'Plan aktualisieren' })).toBeVisible();
	await expect(page.getByText('Weniger Sätze als geplant')).toHaveCount(0);
});

test('Tipp „Weniger Sätze als geplant“ (im Verlauf) öffnet die Seite mit der Woche zuerst', async ({ page }) => {
	// 4 abgeschlossene Wochen mit je einer kurzen Einheit (2 Sätze): weit unter 70 % der geplanten Sätze; ab 4 Wochen
	// sieht die App auch das Muster je Muskelgruppe (S14) und zeigt die Karte „Woche“ zuerst
	// Dazu Bonus-Ausdauer an den letzten 4 Mittwochen: S24 („zählt zum Soll“) ist wählbar und stünde sonst vor S14
	const sessions = [1, 2, 3, 4].flatMap((k) => [
		{ started: weekday(k), template: 'own_gk', title: 'Ganzkörper · Kraft', duration_min: 30, sets: [{ key: 'bp', kg: 60, reps: 12 }, { key: 'bp', kg: 60, reps: 12 }] },
		{ started: weekday(k, 2), kind: 'ausdauer', template: 'own_mi', title: 'Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 }] }
	]);
	await mockApi(page, { preset: preset({ missing: [], sessions }) });
	await login(page);
	// seit der Prüfung 14. 12. nur im Verlauf, nicht zusätzlich auf Start (A4)
	await expect(page.getByText('Weniger Sätze als geplant')).toHaveCount(0);
	await page.goto('/verlauf');
	const tip = page.locator('article.tipcard');
	await expect(tip).toContainText('Weniger Sätze als geplant');
	await tip.getByRole('link', { name: 'Plan aktualisieren' }).click();
	await expect(page).toHaveURL(/\/plan\/aktualisieren\?von=soll$/);
	const intro = page.getByRole('region', { name: 'Weniger Sätze als geplant' });
	await expect(intro).toContainText('Wo und warum, steht in der Karte „Woche“.');
	const cards = await page.locator('main section.rc').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
	expect(cards[0]).toBe('Woche');
	expect(cards).toContain('Ganzkörper · Kraft');
	const week = page.getByRole('region', { name: 'Woche', exact: true });
	await expect(week.locator('li.cl-row').first()).toHaveAttribute('data-signal', 'S14');
	// alle S14-Zeilen sichtbar (nicht unter „Weitere Vorschläge“), wählbare Wochen-Zeilen wie S24 danach
	await expect(week.locator('li.cl-row[data-signal="S24"]')).toHaveCount(1);
	const visible = await week.locator(':scope > ul.cl > li.cl-row').evaluateAll((els) => els.map((el) => el.dataset.signal));
	const s14 = await week.locator('li.cl-row[data-signal="S14"]').count();
	expect(s14).toBe(1); // alle Gruppen in einer Zeile (Prüfung S17)
	expect(visible.slice(0, s14)).toEqual(Array(s14).fill('S14'));

	// Direkt geöffnet (ohne Tipp): Woche wie bisher nach den Routinen, ohne Einleitung
	await page.goto('/plan/aktualisieren');
	await expect(page.getByRole('heading', { name: 'Plan aktualisieren' })).toBeVisible();
	await expect(intro).toHaveCount(0);
	const after = await page.locator('main section.rc').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
	expect(after.at(-1)).toBe('Woche');
});

test('Trainingsprofil: Zeile „Plan“ verzweigt nach Routinen; ohne Kraft-Routine Planvorschlag, offline nur Hinweis', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/einstellungen/training');
	// Seit E2 (Verschlanken N15) eine Link-Zeile unter „Plan und Daten“ mit Kurzfassung
	const link = page.locator('a.planlink');
	await expect(link.locator('.dc-title')).toHaveText('Plan aktualisieren');
	await expect(link).toContainText('Routinen mit deinen Einheiten und diesem Profil abgleichen');
	await link.click();
	await expect(page).toHaveURL(/\/plan\/aktualisieren$/);
	await expect(page.getByRole('heading', { name: 'Plan aktualisieren' })).toBeVisible();
});

test('Trainingsprofil ohne Kraft-Routine: „Plan neu vorschlagen“ öffnet den Vorschlag, offline nur Hinweis', async ({ page }) => {
	await mockApi(page, { preset: noKraft() });
	await login(page);
	await page.goto('/einstellungen/training');
	const link = page.locator('a.planlink');
	await expect(link.locator('.dc-title')).toHaveText('Plan neu vorschlagen');
	await expect(link).toContainText('Routinen und Wochenplan aus diesem Profil vorschlagen');
	await page.context().setOffline(true);
	await expect(link).toHaveCount(0);
	await expect(page.locator('.offrow')).toContainText('Plan neu vorschlagen');
	await expect(page.locator('.offrow')).toContainText('Plan vorschlagen geht nur mit Netz.');
	await page.context().setOffline(false);
	await link.click();
	await expect(page).toHaveURL(/\/willkommen\?neustart$/);
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'restart');
});

// Verschlanken V20 b (N24): Plan bekommt einen Tab, „Verlauf“ vereint Auswertung und Einheiten-Liste
test('Tab-Leiste mit Plan: Start · Plan · Verlauf · Körper · Einstellungen, ohne Dubletten-Zeilen, alte Pfade leiten weiter', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	const bar = page.locator('nav.tabbar');
	await expect(bar.getByRole('link')).toHaveText(['Start', 'Plan', 'Verlauf', 'Körper', 'Einstellungen']);
	// Die Zeile „Routinen & Wochenplan“ entfällt auf Start und in den Einstellungen (Dublette zum Tab)
	await expect(page.getByRole('link', { name: /Routinen & Wochenplan/ })).toHaveCount(0);

	await bar.getByRole('link', { name: 'Plan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect(bar.getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'page');
	await expect(page.getByRole('heading', { level: 1, name: 'Plan' })).toBeVisible();
	await expect(page.locator('main .back')).toHaveCount(0); // Tab-Seite ohne Zurück-Knopf
	// Übungen ist Unterseite des Plans: Tab „Plan“ bleibt hervorgehoben
	await page.getByRole('link', { name: 'Übungen verwalten' }).click();
	await expect(page).toHaveURL(/\/plan\/uebungen$/);
	await expect(bar.getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'true');

	await page.goto('/einstellungen');
	await expect(page.locator('main a[href="/plan"]')).toHaveCount(0);
	await expect(page.locator('.tl-acc-link', { hasText: 'Trainingsprofil' })).toBeVisible();

	// Alte Pfade bleiben gültig: /einheiten → Segment „Einheiten“ (Hinweis bleibt), /auswertung → Überblick
	await page.goto('/einheiten/?gespeichert');
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&gespeichert$/);
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	await expect(page.getByRole('tab', { name: 'Einheiten' })).toHaveAttribute('aria-selected', 'true');
	await expect(bar.getByRole('link', { name: 'Verlauf' })).toHaveAttribute('aria-current', 'page');
	await expect(page.getByRole('link', { name: 'Nachtragen: Einheit' })).toBeVisible();
	// Segmentwechsel nimmt den einmaligen Hinweis mit
	await page.getByRole('tab', { name: 'Schulter' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=schulter$/);
	await page.getByRole('tab', { name: 'Einheiten' }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toHaveCount(0);
	// Wochenrückblick (Web Push und lokale Mitteilung) öffnet /auswertung
	await page.goto('/auswertung');
	await expect(page).toHaveURL(/\/verlauf$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Verlauf' })).toBeVisible();
	await expect(page.getByRole('tab', { name: 'Überblick' })).toHaveAttribute('aria-selected', 'true');
	await page.goto('/auswertung?tab=uebung&u=bp');
	await expect(page).toHaveURL(/\/verlauf\?tab=uebung&u=bp$/);
	await expect(page.getByRole('tab', { name: 'Übungen' })).toHaveAttribute('aria-selected', 'true');
});

// Prüfung N24: Das Segment „Einheiten“ lädt nur einmal, ein Segmentwechsel lädt nicht neu, und der Tab „Verlauf“ führt
// innerhalb von /verlauf zum Überblick zurück. Seit dem Code-Review (Paket H, 24. 12. 2026) nimmt die Liste den
// Auswertungsstand: ein Abruf für beide, das Auswertungs-Segment danach kommt 30 s lang ohne neuen Abruf aus.
test('Verlauf: Segment „Einheiten“ ohne doppelte Abrufe, Tab „Verlauf“ springt zum Überblick', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	const calls = { sessions: 0, sets: 0 };
	page.on('request', (r) => {
		const u = r.url();
		if (u.includes('/api/collections/sessions/records')) calls.sessions++;
		if (u.includes('/api/collections/set_logs/records')) calls.sets++;
	});
	await page.goto('/verlauf?tab=einheiten&gespeichert');
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	await expect(page.locator('[data-testid="list-skeleton"]')).toHaveCount(0);
	await page.waitForLoadState('networkidle');
	expect(calls.sessions).toBe(1); // ein Abruf für Liste und Auswertung
	expect(calls.sets).toBe(1);

	// Auswertungs-Segment: der Stand ist frisch, kein zweiter Abruf
	await page.getByRole('tab', { name: 'Schulter' }).click();
	await expect(page.getByText('Daten werden geladen …')).toHaveCount(0);
	await page.waitForLoadState('networkidle');
	expect(calls.sessions).toBe(1);
	const sets = calls.sets;
	// zurück zu „Einheiten“: kein neuer Abruf der Liste
	await page.getByRole('tab', { name: 'Einheiten' }).click();
	await expect(page.getByRole('tabpanel')).toBeVisible();
	await page.waitForLoadState('networkidle');
	expect(calls.sessions).toBe(1);
	expect(calls.sets).toBe(sets);

	// Tab „Verlauf“ in der Leiste: Adresse und Segment zurück auf den Überblick
	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await expect(page).toHaveURL(/\/verlauf$/);
	await expect(page.getByRole('tab', { name: 'Überblick' })).toHaveAttribute('aria-selected', 'true');
	await expect(page.getByRole('tab', { name: 'Einheiten' })).toHaveAttribute('aria-selected', 'false');
});
