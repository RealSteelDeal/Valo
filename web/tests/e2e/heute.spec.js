import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, presetNewAccount, startRoutine } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';

// Heute-Karte „erledigt“ (Paket heute-erledigt, vorgezogen aus E3): geplante Einheit schon absolviert, aus
// Server-Daten oder Outbox; Kalender und Karte aus derselben Quelle. Kalendertag in Wien.
test.use({ timezoneId: 'Europe/Vienna' });

const NAME = 'Ganzkörper · Kraft';
const SHOWN = 'Ganzkörper · Kraft'; // Anzeigename (M-13); gespeichert bleibt NAME
const preset = (sessions = []) => {
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	return { ...p, ...presetSessions(sessions) };
};
// Kurz vor jetzt gestartet: in Wien sicher derselbe Kalendertag wie „heute“ im Browser
const justNow = () => new Date(Date.now() - 1000).toISOString();

/** Alle sieben Kalendertage auf einer Linie, gleich hoch. */
async function expectDaysInLine(page) {
	const boxes = await page.locator('ol.days li .dm').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.height]; }));
	expect(boxes).toHaveLength(7);
	for (const [top, h] of boxes) {
		expect(Math.abs(top - boxes[0][0])).toBeLessThan(1);
		expect(Math.abs(h - boxes[0][1])).toBeLessThan(1);
	}
}

async function layoutOk(page, width) {
	await page.setViewportSize({ width, height: 844 });
	const card = page.locator('.today-done');
	await expect(card).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	for (const el of await card.locator('a, button').all()) {
		const box = await el.boundingBox();
		// Gleitkomma-Rest der Lage wie in ganzkoerper.spec: liegt die Karte im Steigen (depth.js, translateY mit
		// Bruchteil), maß die CI 43,99998 px
		expect(box.height).toBeGreaterThanOrEqual(43.99);
		expect(box.width).toBeGreaterThanOrEqual(43.99);
		expect(box.x + box.width).toBeLessThanOrEqual(width);
	}
}

for (const scheme of ['light', 'dark']) {
	test(`Server-Einheit heute: „Erledigt“ unter „Heute“ statt „Starten“, Link zur Einheit, Nochmal starten (${scheme})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await mockApi(page, { preset: preset([{ started: justNow(), kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 62, sets_planned: 14, sets: [{ key: 'bp', kg: 40, reps: 12 }, { key: 'bp', kg: 40, reps: 12 }, { key: 'bp', kg: 20, reps: 10, type: 'warmup' }], cardio: [{ phase: 'ausdauer', role: 'main', minutes: 20 }] }]) });
		await login(page);
		const card = page.locator('.today-done');
		await expect(card).toContainText('Erledigt');
		await expect(card).not.toContainText('Heute erledigt'); // „Heute“ steht schon als Abschnittsüberschrift darüber
		await expect(card).toContainText(SHOWN);
		await expect(card).toContainText('62 min · Sätze 2/14 · Ausdauer 20 min');
		await expect(card).not.toContainText('noch nicht hochgeladen');
		await expect(page.locator('.today-card')).toHaveCount(0); // kein „Heute geplant“ mit „Starten“
		await expect(page.getByRole('button', { name: `Starten: ${SHOWN}`, exact: true })).toHaveCount(0);
		await expect(card.getByRole('button', { name: `Nochmal starten: ${SHOWN}` })).toBeVisible();
		await expect(card.getByRole('button', { name: `Kürzer: ${SHOWN} gekürzt starten` })).toBeVisible();
		// Kalender: derselbe Tag ist erledigt
		await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
		// die anderen Routinen startet der Tab „Plan“; auf Start nur die Zeile dorthin (Refresh 7. 12., Variante B)
		await expect(page.getByTestId('other-routine')).toContainText('Andere Routine starten');
		await expect(page.getByRole('button', { name: /^Starten: Ausdauer/ })).toHaveCount(0);
		await layoutOk(page, 390);
		await layoutOk(page, 360);
		// Timer-Knopf wie sein Nachbar: Outline (gleiche Füllung in hell und dunkel), Icon 20 px wie unter „Weitere Routinen“
		const [again, timer] = await Promise.all([card.getByRole('button', { name: `Nochmal starten: ${SHOWN}` }), card.getByRole('button', { name: `Kürzer: ${SHOWN} gekürzt starten` })].map((l) => l.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, border: getComputedStyle(el).borderTopColor, icon: el.querySelector('svg').getBoundingClientRect().height }))));
		expect(timer.bg).toBe(again.bg);
		expect(timer.border).toBe(again.border);
		expect(timer.icon).toBe(20);
		await card.getByRole('link', { name: /Erledigt/ }).click();
		await expect(page).toHaveURL(/\/einheiten\/bearbeiten\?id=ps0(&von=\w+)?$/);
	});

	test(`Wartende Outbox-Einheit zählt als erledigt, nach dem Upload ohne Rücksprung (${scheme})`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
		await page.emulateMedia({ colorScheme: scheme });
		let blocked = true;
		const db = await mockApi(page, { preset: preset(), failWrites: () => blocked });
		await login(page);
		await expect(page.locator('.today-card')).toBeVisible(); // noch nichts erledigt: „Starten“
		await page.evaluate((started) => {
			localStorage.setItem('tl-outbox', JSON.stringify([{
				client_id: 'heute-1', tplId: 'own_gk', tplKey: 'gk.u.u1',
				session: { kind: 'kraft', phase: '', title: 'Ganzkörper · Kraft', started, ended: started, duration_min: 47, volume_kg: 0, shoulder: 0, note: '', prep_done: [], sets_planned: 14 },
				sets: [{ key: 'bp', set_no: 1, kg: 40, reps: 12 }],
				cardio: [],
				sessionId: null, doneSets: 0, doneCardio: 0, error: ''
			}]));
		}, justNow());
		await page.reload();
		const card = page.locator('.today-done');
		await expect(card).toContainText('47 min · Sätze 1/14');
		// Wartet: das sagt die Leiste „Hochladen“ (L-S20, vorher die Kopfzeile), die Karte trägt keinen eigenen Chip (G-W21)
		await expect(page.getByTestId('upload-bar')).toContainText('1 Einheit wartet aufs Hochladen');
		await expect(card).not.toContainText('noch nicht hochgeladen');
		await expect(page.locator('.today-card')).toHaveCount(0);
		await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
		await expect(card.getByRole('link', { name: /Erledigt/ })).toHaveAttribute('href', '/einheiten/bearbeiten?pending=heute-1&von=start'); // L-V02: Zurück führt zum Start
		await layoutOk(page, 390);
		await layoutOk(page, 360);

		// Upload: die Karte bleibt „erledigt“, auch bevor der Auswertungsstand neu geladen ist
		let statsDone = false;
		await page.route(/\/api\/collections\/cardio_logs\/records\?/, async (route) => {
			if (route.request().method() !== 'GET') return route.fallback();
			await new Promise((r) => setTimeout(r, 3000));
			statsDone = true;
			return route.fallback();
		});
		blocked = false;
		await page.evaluate(() => dispatchEvent(new Event('online')));
		await expect.poll(() => db.sessions.length).toBe(1);
		await expect(page.getByTestId('upload-bar')).toHaveCount(0);
		expect(await page.locator('.today-card').count()).toBe(0); // sofort, ohne Warten
		expect(statsDone).toBe(false); // Auswertungsstand noch nicht neu geladen
		await expect(card).toContainText('47 min · Sätze 1/14');
		await expect(card.getByRole('link', { name: /Erledigt/ })).toHaveAttribute('href', `/einheiten/bearbeiten?id=${db.sessions[0].id}&von=start`);
		await expect.poll(() => statsDone).toBe(true);
		await expect(page.locator('.today-card')).toHaveCount(0);
	});
}

test('Andere Art erledigt den Tag nicht; letzte Woche zählt nicht', async ({ page }) => {
	const yesterday = new Date(Date.now() - 8 * 86400000).toISOString(); // Termin-Modell: in derselben Woche wäre der Tag vorgezogen
	await mockApi(page, { preset: preset([
		{ started: justNow(), kind: 'ausdauer', title: 'Ausdauer', template: 'own_mi', duration_min: 30, cardio: [{ phase: 'ausdauer', role: 'main', minutes: 30 }] },
		{ started: yesterday, kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 60 }
	]) });
	await login(page);
	await expect(page.locator('.today-done')).toHaveCount(0);
	await expect(page.locator('.today-card').getByRole('button', { name: `Starten: ${SHOWN}` })).toBeVisible();
	await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'ausdauer'); // Kalender zeigt die Ausdauer
});

test('Laufende Einheit der heutigen Routine: Karte nur mit Textzeile, „fortsetzen“ oben, Zeilen gesperrt', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: `Starten: ${SHOWN}` }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await page.goto('/');
	await expect(page.locator('.today-done')).toHaveCount(0);
	const card = page.locator('.today-card');
	// Läuft eine Einheit, ist „fortsetzen“ oben die einzige Hauptaktion; die Karte zeigt nur eine Textzeile (Einfach 3.1)
	await expect(card.locator('.livenote')).toHaveCount(0); // Dublette zu „Einheit fortsetzen“ oben (L-T20)
	await expect(card.getByRole('button')).toHaveCount(0);
	await expect(card.getByRole('link')).toHaveCount(0);
	const resume = page.getByRole('link', { name: 'Einheit fortsetzen' });
	await expect(resume).toBeVisible();
	// Im Tab „Plan“ sind die Start-Knöpfe gesperrt, solange eine Einheit läuft
	await page.locator('nav a[href="/plan"]').first().click();
	await expect(page.locator('#routinen').getByRole('button', { name: /^Starten: Ausdauer/ })).toBeDisabled();
	await page.locator('nav a[href="/"]').first().click();
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		// Hauptknopf läuft nicht über: Text passt, der Chevron liegt nicht auf dem Text
		expect(await resume.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		const [text, chev] = await resume.evaluate((el) => [el.querySelector('span').getBoundingClientRect().right, el.querySelector(':scope > svg').getBoundingClientRect().left]);
		expect(text).toBeLessThanOrEqual(chev);
	}
});

test('Ohne Routine nachgetragen: kein „Nochmal starten“; die Plan-Routine startet im Tab „Plan“ mit Rahmenknopf (Refresh 7. 12.)', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	await mockApi(page, { preset: preset([{ started: justNow(), kind: 'kraft', title: '', template: '', duration_min: 40 }]) });
	await login(page);
	const card = page.locator('.today-done');
	await expect(card).toContainText('Kraft');
	await expect(card).toContainText('40 min');
	await expect(card.getByRole('button')).toHaveCount(0); // „Nochmal“ verspräche eine Wiederholung des Gezeigten
	await expect(page.getByRole('button', { name: `Nochmal starten: ${SHOWN}` })).toHaveCount(0);
	const other = page.getByTestId('other-routine');
	await expect(other).toContainText(/\d+ Routinen oder ohne Routine/);
	await page.goto('/plan#routinen');
	const go = page.locator('#routinen').getByRole('button', { name: `Starten: ${SHOWN}`, exact: true });
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		await expect(go).toHaveText(''); // nur ▷, der Name sagt „Starten: …“ (Lukas 20. 12. 2026, vorher „▷ Starten“)
		const box = await go.boundingBox();
		expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
		const look = await go.evaluate((el) => {
			const probe = document.createElement('i'); probe.style.cssText = 'display:none;background:var(--primary);border-color:var(--control-border)'; el.append(probe);
			const c = getComputedStyle(el), p = getComputedStyle(probe); const out = { bg: c.backgroundColor, border: c.borderTopColor, primary: p.backgroundColor, control: p.borderTopColor };
			probe.remove(); return out;
		});
		expect(look.bg).not.toBe(look.primary);
	}
	await go.click();
	await expect(page).toHaveURL(/\/einheit$/);
});

// Startseite E3 neu (Verschlanken V12 b, N16): Heute zuerst, Woche als Kalender mit Satzzeile (ganze Karte → Auswertung),
// Gewicht als eine Zeile, Andere Routine starten, „Zuletzt“ als eine Zeile; Sync-Status nur offline bzw. solange etwas wartet.
test('Start V12 b: Reihenfolge, Satzzeile statt Kacheln, „Zuletzt“ als Zeile, Woche führt zur Auswertung', async ({ page, context }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	const yesterday = new Date(Date.now() - 8 * 86400000).toISOString(); // letzte Woche: erledigt den heutigen Termin nicht vorab
	await mockApi(page, { preset: preset([{ started: yesterday, kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 64, sets_planned: 14, shoulder: 2, rpe: 7, sets: [{ key: 'bp', kg: 40, reps: 12 }], cardio: [{ phase: 'ausdauer', role: 'main', minutes: 20 }] }]) });
	await login(page);
	const hero = page.locator('.today-card');
	await expect(hero).toBeVisible();
	// Ablauf als Textzeile statt Chips, „Starten“ und daneben der Outline-Knopf „Kürzer“ mit Wort (L-S13), 48 hoch
	await expect(hero.locator('.flow:not([data-testid=late-note])')).toHaveText(/^Aufwärmen · .+ · Ausdauer$/); // abends steht zusätzlich die Spät-Zeile (U4)
	await expect(hero.locator('.flow li')).toHaveCount(0);
	const timer = hero.getByRole('button', { name: /^Kürzer:/ });
	const tb = await timer.boundingBox();
	expect(Math.round(tb.height)).toBe(48);
	await expect(timer).toHaveText('Kürzer');
	const sb = await hero.getByRole('button', { name: `Starten: ${SHOWN}` }).boundingBox();
	expect(Math.round(sb.height)).toBe(48);
	expect(Math.abs(sb.y - tb.y)).toBeLessThan(1);
	// Reihenfolge Heute → Woche → Gewicht → Andere Routine starten → Zuletzt
	const ys = [];
	for (const l of [hero, page.locator('[data-slot=card].week'), page.locator('form.quick'), page.getByTestId('other-routine'), page.locator('.recent')]) ys.push((await l.boundingBox()).y);
	expect([...ys].sort((a, b) => a - b)).toEqual(ys);
	// keine SectionTitles auf Start; statt der Routinenliste eine Zeile in den Tab „Plan“ (Refresh 7. 12.)
	await expect(page.locator('.tl-section-title')).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Weitere Routinen' })).toHaveCount(0);
	// Kalender: der heutige Tag steht auf derselben Linie wie die anderen sechs (Regel der Heute-Karte traf `li.today`)
	await expectDaysInLine(page);
	// Korrektur B2, B18: der heutige geplante, offene Tag bleibt gestrichelt (nur Breite und Farbe zeigen „heute“)
	const today = page.locator('.days li.today');
	await expect(today).not.toHaveAttribute('data-planned', '');
	await expect(today.locator('.dm')).toHaveCSS('border-top-style', 'dashed');
	await expect(today.locator('.dm')).toHaveCSS('border-top-width', '2px');
	// Woche: Satzzeile statt Kacheln
	await expect(page.locator('.kpi')).toHaveCount(0);
	await expect(page.locator('.wline')).toHaveText(/^Kraft \d/);
	// Gewicht: eine Zeile ohne Abschnittstitel, Feld 16 px und „Eintragen“ gleich hoch
	const quick = page.locator('form.quick');
	await expect(quick.getByLabel('Gewicht heute in kg')).toHaveCSS('font-size', '16px');
	const [ib, eb] = [await quick.getByLabel('Gewicht heute in kg').boundingBox(), await quick.getByRole('button', { name: 'Eintragen' }).boundingBox()];
	expect(Math.abs(ib.y - eb.y)).toBeLessThan(2);
	// „Zuletzt“: eine Zeile mit Schulterwert, ohne Anstrengung und kcal
	const last = page.locator('.recent li');
	await expect(last).toHaveCount(1);
	await expect(last).toContainText('Zuletzt:');
	await expect(last).toContainText('Kraft');
	await expect(last).toContainText('64 min');
	await expect(last).toContainText('Schulter 2');
	await expect(last).not.toContainText('Anstrengung');
	await expect(last).not.toContainText('kcal');
	await expect(page.getByRole('link', { name: 'Alle Einheiten' })).toHaveAttribute('href', '/verlauf?tab=einheiten');
	// Online ohne Wartendes: kein Status
	await expect(page.locator('.sync')).toHaveCount(0);
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	// F6 c: Offline-Hinweis unten über der Tab-Leiste, nicht in der Kopfzeile
	await expect(page.getByTestId('offline-bar')).toContainText('Kein Netz');
	await expect(page.locator('.sync')).toHaveCount(0);
	const bar = await page.getByTestId('offline-bar').boundingBox();
	const tabs = await page.locator('nav.tabbar').boundingBox();
	expect(bar.y + bar.height).toBeLessThanOrEqual(tabs.y);
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(page.getByTestId('offline-bar')).toHaveCount(0);
	await expect(page.locator('.sync')).toHaveCount(0);
	// Woche: der Titel „Diese Woche ›“ führt in den Verlauf; die Tage sind Knöpfe zum Tag-Sheet (L-S01), deshalb kein
	// gestreckter Link mehr über die ganze Karte
	const week = page.locator('[data-slot=card].week');
	const wlink = week.getByRole('link', { name: 'Diese Woche – Verlauf' });
	await expect(wlink).toHaveAttribute('href', '/verlauf');
	await wlink.click();
	await expect(page).toHaveURL(/\/verlauf$/);
	await page.goBack();
	await last.getByRole('link').click();
	await expect(page).toHaveURL(/\/einheiten\/bearbeiten\?id=ps0(&von=\w+)?$/);
});

test('Leere Woche (neues Konto): Plan als Satz im Kopf statt Zahlen, Tage vor der Kontoerstellung neutral, ohne „Zuletzt“', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-06T09:00:00Z')); // Sonntag 10:00 in Wien, Konto seit Freitag
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	const days = page.locator('ol.days li');
	await expect(days.nth(0)).toHaveAttribute('data-before', '');
	await expect(days.nth(3)).toHaveAttribute('data-before', '');
	await expect(days.nth(4)).not.toHaveAttribute('data-before', '');
	await expect(page.locator('.dlegend')).toBeVisible(); // erste Woche: Legende der Tageskreise (S29)
	// Montag und Mittwoch lagen vor der Kontoerstellung: nicht gestrichelt („verpasst“), kein Plan-Titel
	await expect(days.nth(0)).toHaveAttribute('data-planned', '');
	expect(await days.nth(0).locator('.dm').evaluate((el) => getComputedStyle(el).borderTopStyle)).not.toBe('dashed');
	// Refresh 7. 12.: der Plan steht als Satz im Kopf (Tage vor der Kontoerstellung zählen nicht), nicht noch einmal in der Woche
	await expect(page.locator('h1')).toHaveText('Ruhetag');
	// Rest der Woche vorbei: den nächsten Termin nennt nur die Karte „Als Nächstes“, der Kopf wiederholt ihn nicht
	await expect(page.locator('.tl-page-sub')).toHaveCount(0);
	await expect(page.locator('.wline')).toHaveCount(0);
	// Ruhetag ohne Erledigtes: statt „Heute“ die Karte „Als Nächstes“ ohne gefüllte Hauptaktion
	await expect(page.locator('section.heute')).toHaveAttribute('data-today', 'next');
	await expect(page.locator('.next-card .tl-eyebrow')).toHaveText('Als Nächstes · Morgen 16:00');
	await expect(page.locator('.next-card .primary')).toHaveCount(0);
	await expectDaysInLine(page);
	await expect(page.locator('.recent')).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Alle Einheiten' })).toHaveCount(0);
});

// Korrektur B6: Die eben erledigte Einheit steht im ersten Bildschirm nur einmal – auf der Karte „Erledigt“, nicht noch
// einmal unter „Zuletzt“; „Alle Einheiten“ bleibt.
test('Erledigt heute: dieselbe Einheit nicht noch einmal unter „Zuletzt“ (B6)', async ({ page }) => {
	const yesterday = new Date(Date.now() - 30 * 3600000).toISOString();
	await mockApi(page, { preset: preset([
		{ started: yesterday, kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 55, sets_planned: 14, shoulder: 1, sets: [{ key: 'bp', kg: 40, reps: 12 }] },
		{ started: justNow(), kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 47, sets_planned: 14, shoulder: 2, sets: [{ key: 'bp', kg: 40, reps: 12 }], cardio: [{ phase: 'ausdauer', role: 'main', minutes: 20 }] }
	]) });
	await page.setViewportSize({ width: 390, height: 844 });
	await login(page);
	await expect(page.locator('.today-done')).toContainText('47 min · Sätze 1/14 · Ausdauer 20 min · Schulter 2');
	await expect(page.getByText('47 min', { exact: false })).toHaveCount(1);
	await expect(page.locator('.recent')).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Alle Einheiten' })).toBeVisible();
});

// Variante C (7. 12. 2026): Ringe statt Badge und Satzzeile, Schnellzugriff mit höchstens drei Zeilen
test('Wochenkarte mit Ringen und Satz; Schnellzugriff anpassen und Taille eintragen', async ({ page }) => {
	const p = preset([{ started: justNow(), title: NAME, template: 'own_gk' }]);
	// eigenes Soll nach „ein Topf“ (2× Kraft): bleibt, auch wenn der Plan nur einen Tag hat (adoptPlanGoal greift nur bei älteren)
	p.user.goal_log = [{ from: '2026-12-07', kraft: 2, zone2: 0 }];
	const db = await mockApi(page, { preset: p });
	await login(page);
	const card = page.locator('[data-slot=card].week');
	await expect(card.locator('.wring > svg')).toBeVisible();
	await expect(card.getByTestId('week-line')).toContainText('Kraft 1/2');
	// ohne Serie kein Satz „Noch offen: …“ unter den Ringen (18. 12. 2026: wiederholte nur die Werte)
	await expect(card.getByTestId('week-status')).toHaveCount(0);
	// Ring außen halb gefüllt (1/2)
	await expect.poll(async () => Number(await card.locator('.wring circle.arc.k').evaluate((el) => getComputedStyle(el).strokeDashoffset.replace('px', '')))).toBeCloseTo(0.5, 2);

	const quick = page.locator('section.qsec');
	await expect(quick.getByRole('heading', { name: 'Schnellzugriff' })).toBeVisible();
	await expect(quick.locator('form.quick')).toHaveCount(1);
	await expect(quick.getByTestId('other-routine')).toBeVisible();
	await quick.getByRole('button', { name: 'Schnellzugriff anpassen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Schnellzugriff anpassen' });
	await expect(sheet).toContainText('Höchstens drei.');
	await sheet.getByRole('switch', { name: /Taille/ }).check();
	await expect(sheet).toContainText('Drei gewählt');
	await expect(sheet.getByRole('switch', { name: /Körperfett/ })).toBeDisabled();
	await sheet.getByRole('switch', { name: /Andere Routine starten/ }).uncheck();
	await expect(sheet.getByRole('switch', { name: /Körperfett/ })).toBeEnabled();
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await expect(quick.getByTestId('other-routine')).toHaveCount(0);
	const waist = quick.locator('form[data-quick="waist"]');
	await expect(waist).toContainText('neu');
	await waist.getByLabel('Taille heute in cm').fill('300');
	await waist.getByRole('button', { name: 'Eintragen' }).click();
	await expect(quick.getByRole('alert')).toContainText('zwischen 40 und 200');
	await waist.getByLabel('Taille heute in cm').fill('94,5');
	await waist.getByRole('button', { name: 'Eintragen' }).click();
	await expect(quick.locator('a[data-quick="waist"]')).toContainText('Taille heute 94,5 cm');
	await expect.poll(() => db.user.body_log?.at(-1)?.waist).toBe(94.5);
	// Auswahl bleibt nach dem Neuladen
	await page.reload();
	await expect(page.locator('section.qsec a[data-quick="waist"]')).toBeVisible();
	await expect(page.locator('section.qsec').getByTestId('other-routine')).toHaveCount(0);
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		const [ib, eb] = [await page.getByLabel('Gewicht heute in kg').boundingBox(), await page.locator('form[data-quick], form.quick').first().getByRole('button', { name: 'Eintragen' }).boundingBox()];
		expect(Math.abs(ib.height - eb.height)).toBeLessThan(1);
	}
});

test('Abends nach der Planzeit (G-W23): Überzeile „geplant“ und ein Satz, was noch geht', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-07T19:30:00Z')); // Montag 20:30 in Wien, Kraft geplant um 16:00
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	await mockApi(page, { preset: p });
	await login(page);
	const card = page.locator('.today-card');
	await expect(card.locator('.tl-eyebrow')).toHaveText('Heute · geplant 16:00');
	await expect(card.getByTestId('late-note')).toHaveText('Heute nicht mehr? Termin verschieben');
	await card.getByTestId('late-note').getByRole('button', { name: 'Termin verschieben' }).click(); // L-S01: öffnet das Tag-Sheet für heute
	await expect(page.getByRole('dialog', { name: /^Montag, / })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(card.getByRole('button', { name: `Starten: ${SHOWN}` })).toBeVisible();
});

test('Legende und leerer Ring nur, solange sie etwas erklären (S29)', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-07T08:00:00Z')); // Montag 9:00 in Wien, Einheit aus der Vorwoche
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: 3, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	await mockApi(page, { preset: { ...p, ...presetSessions([{ started: '2026-12-02T15:00:00.000Z', template: 'own_gk', sets: [{ key: 'bp', kg: 60, reps: 10 }] }]) } });
	await login(page);
	await expect(page.locator('ol.days li')).toHaveCount(7);
	await expect(page.getByTestId('week-line')).toBeVisible();
	await expect(page.locator('.dlegend')).toHaveCount(0);
	await expect(page.locator('.week .wring')).toHaveCount(0); // diese Woche noch kein Wert und keine Serie
});

// Termin-Modell (L-S02): am Donnerstag vorgezogen – Freitag zeigt „Schon erledigt (Do)“ und „Trotzdem starten“ statt STARTEN
test('Vorgezogen: Freitag „Schon erledigt (Do)“, kein STARTEN, Kalender mit hellem Haken', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-11T09:00:00Z'));
	const p = presetRoutines();
	p.user.notify = { plan: [{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	await mockApi(page, { preset: { ...p, ...presetSessions([{ started: '2026-12-10T16:00:00Z', kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 50, sets: [{ key: 'bp', kg: 40, reps: 12 }] }]) } });
	await login(page);
	const card = page.locator('.early-card');
	await expect(card).toContainText('Schon erledigt (Do)');
	await expect(card).not.toContainText('2/2');
	await expect(page.getByRole('button', { name: `Starten: ${SHOWN}`, exact: true })).toHaveCount(0);
	await expect(card.getByRole('button', { name: `Trotzdem starten: ${SHOWN}` })).toBeVisible();
	await expect(page.locator('ol.days li').nth(4)).toHaveAttribute('data-early', '');
	await expect(page.locator('ol.days li').nth(3)).toHaveAttribute('data-kind', 'kraft');
	// Tag-Sheet des Freitags erklärt es
	await page.locator('ol.days li').nth(4).getByRole('button').click();
	await expect(page.getByTestId('day-done')).toHaveText('Erledigt am Donnerstag');
});

// Muster M-11 (liveGate): seit über 3 h ohne Eingabe sagt Start, dass die Einheit vergessen sein könnte
test('Vergessene Einheit: Start nennt sie und wo man sie beendet', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	// Erst die Einheit verlassen, dann den Stand ändern: Beim Verlassen sichert die Einheit noch einmal und überschriebe
	// sonst je nach Zeitpunkt die geänderten Zeiten (der Test scheiterte so gelegentlich).
	await page.goto('/');
	await page.evaluate(() => {
		const s = JSON.parse(localStorage.getItem('tl-live'));
		s.startedAt = new Date(Date.now() - 5 * 3600e3).toISOString();
		s.touched = new Date(Date.now() - 5 * 3600e3 + 60e3).toISOString(); // letzte Eingabe (B1, liveGate)
		s.plan = { ...(s.plan || {}), minutes: 60 };
		localStorage.setItem('tl-live', JSON.stringify(s));
	});
	await page.reload();
	await expect(page.getByTestId('live-forgotten')).toHaveText('Seit über 3 Stunden keine Eingabe. Vergessen?');
	await expect(page.getByTestId('live-forgotten-end')).toHaveAttribute('href', '/einheit?ende=letzte');
	// B1: der Link beendet die Einheit gleich (Ende = letzte Eingabe), ohne die Rückfrage der Einheit
	await page.getByTestId('live-forgotten-end').click();
	await expect(page.getByRole('heading', { name: 'Einheit abschließen' })).toBeVisible();
});

// L-Z16 (B4) im Hinweisplatz von Start (M-07, B2): „Neues Gerät“ als Hinweis, „Später“ beendet ihn
test('Neues Gerät: Hinweis im Hinweisplatz, „Später“ blendet ihn aus', async ({ page }) => {
	await page.addInitScript(() => {
		if (!sessionStorage.getItem('seeded')) {
			localStorage.setItem('tl-device-setup', JSON.stringify({ open: ['mitteilungen', 'studio', 'puls'], hint: true }));
			sessionStorage.setItem('seeded', '1');
		}
	});
	await mockApi(page, { preset: preset() });
	await login(page);
	const hints = page.getByTestId('start-hints');
	await expect(hints).toHaveAttribute('data-first', 'new_device');
	await expect(hints.locator('[data-device-setup]')).toContainText('Neues Gerät: Mitteilungen einrichten');
	await hints.getByRole('button', { name: 'Später' }).click();
	// Fr–So kann danach „KW … planen“ stehen (Wochenplanung neu): nur der Gerätehinweis ist weg
	await expect(page.locator('[data-device-setup]')).toHaveCount(0);
	await page.reload();
	await expect(page.locator('[data-device-setup]')).toHaveCount(0);
});

test('Wieder da (wording.md): nach mehr als 14 Tagen ohne Einheit ein Trainersatz mit der heutigen Routine, mit „Erfolge zeigen“ aus sachlich', async ({ page }) => {
	const old = [{ started: new Date(Date.now() - 20 * 86400000).toISOString(), kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 50 }];
	const db = await mockApi(page, { preset: preset(old) });
	await login(page);
	const hint = page.locator('[data-hint="welcome_back"]');
	// steht nach Vorrang (M-07) evtl. hinter „Noch n Hinweise“
	await page.getByTestId('start-hints').waitFor();
	const more = page.getByRole('button', { name: /^Noch \d Hinweis/ });
	if (await more.isVisible()) await more.click();
	await expect(hint).toHaveText(/^(Schön, dass du zurück bist\.Heute Kraft\.|Neuer Anlauf\.Kraft ist dran\.)$/);
	await expect(hint).not.toContainText('!');
	db.user.progress = { v: 1, pauses: [], show: false };
	await page.reload();
	await page.getByTestId('start-hints').waitFor();
	if (await more.isVisible()) await more.click();
	await expect(hint).toHaveText('Willkommen zurückDie Pause ist vorbei.');
});

test('Wieder da: nicht bei einer Einheit vor 10 Tagen', async ({ page }) => {
	await mockApi(page, { preset: preset([{ started: new Date(Date.now() - 10 * 86400000).toISOString(), kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 50 }]) });
	await login(page);
	await expect(page.getByTestId('week-card').or(page.locator('[data-week]')).first()).toBeVisible();
	await expect(page.locator('[data-hint="welcome_back"]')).toHaveCount(0);
});
