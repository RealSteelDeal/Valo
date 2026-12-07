import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, presetNewAccount } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';

// Heute-Karte „erledigt“ (Paket heute-erledigt, vorgezogen aus E3): geplante Einheit schon absolviert, aus
// Server-Daten oder Outbox; Kalender und Karte aus derselben Quelle. Kalendertag in Wien.
test.use({ timezoneId: 'Europe/Vienna' });

const NAME = 'Ganzkörper · Krafttag';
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
		expect(box.height).toBeGreaterThanOrEqual(44);
		expect(box.width).toBeGreaterThanOrEqual(44);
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
		await expect(card).toContainText(NAME);
		await expect(card).toContainText('62 min · Sätze 2/14 · Zone 2 20 min');
		await expect(card).not.toContainText('noch nicht hochgeladen');
		await expect(page.locator('.today-card')).toHaveCount(0); // kein „Heute geplant“ mit „Starten“
		await expect(page.getByRole('button', { name: `${NAME} starten`, exact: true })).toHaveCount(0);
		await expect(card.getByRole('button', { name: `${NAME} nochmal starten` })).toBeVisible();
		await expect(card.getByRole('button', { name: `Wenig Zeit für ${NAME}?` })).toBeVisible();
		// Kalender: derselbe Tag ist erledigt
		await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
		// die anderen Routinen stehen weiter darunter
		await expect(page.getByRole('heading', { name: 'Weitere Routinen' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mittwoch · Ausdauer starten' })).toBeVisible();
		await layoutOk(page, 390);
		await layoutOk(page, 360);
		// Timer-Knopf wie sein Nachbar: Outline (gleiche Füllung in hell und dunkel), Icon 20 px wie unter „Weitere Routinen“
		const [again, timer] = await Promise.all([card.getByRole('button', { name: `${NAME} nochmal starten` }), card.getByRole('button', { name: `Wenig Zeit für ${NAME}?` })].map((l) => l.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, border: getComputedStyle(el).borderTopColor, icon: el.querySelector('svg').getBoundingClientRect().height }))));
		expect(timer.bg).toBe(again.bg);
		expect(timer.border).toBe(again.border);
		expect(timer.icon).toBe(20);
		await card.getByRole('link', { name: /Erledigt/ }).click();
		await expect(page).toHaveURL(/\/einheiten\/bearbeiten\?id=ps0$/);
	});

	test(`Wartende Outbox-Einheit zählt als erledigt, nach dem Upload ohne Rücksprung (${scheme})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		let blocked = true;
		const db = await mockApi(page, { preset: preset(), failWrites: () => blocked });
		await login(page);
		await expect(page.locator('.today-card')).toBeVisible(); // noch nichts erledigt: „Starten“
		await page.evaluate((started) => {
			localStorage.setItem('tl-outbox', JSON.stringify([{
				client_id: 'heute-1', tplId: 'own_gk', tplKey: 'gk.u.u1',
				session: { kind: 'kraft', phase: '', title: 'Ganzkörper · Krafttag', started, ended: started, duration_min: 47, volume_kg: 0, shoulder: 0, note: '', prep_done: [], sets_planned: 14 },
				sets: [{ key: 'bp', set_no: 1, kg: 40, reps: 12 }],
				cardio: [],
				sessionId: null, doneSets: 0, doneCardio: 0, error: ''
			}]));
		}, justNow());
		await page.reload();
		const card = page.locator('.today-done');
		await expect(card).toContainText('47 min · Sätze 1/14');
		await expect(card).toContainText('noch nicht hochgeladen');
		await expect(page.locator('.today-card')).toHaveCount(0);
		await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
		await expect(card.getByRole('link', { name: /Erledigt/ })).toHaveAttribute('href', '/einheiten/bearbeiten?pending=heute-1');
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
		await expect(card).not.toContainText('noch nicht hochgeladen');
		expect(await page.locator('.today-card').count()).toBe(0); // sofort, ohne Warten
		expect(statsDone).toBe(false); // Auswertungsstand noch nicht neu geladen
		await expect(card).toContainText('47 min · Sätze 1/14');
		await expect(card.getByRole('link', { name: /Erledigt/ })).toHaveAttribute('href', `/einheiten/bearbeiten?id=${db.sessions[0].id}`);
		await expect.poll(() => statsDone).toBe(true);
		await expect(page.locator('.today-card')).toHaveCount(0);
	});
}

test('Andere Art erledigt den Tag nicht; gestern zählt nicht', async ({ page }) => {
	const yesterday = new Date(Date.now() - 36 * 3600000).toISOString();
	await mockApi(page, { preset: preset([
		{ started: justNow(), kind: 'ausdauer', title: 'Mittwoch · Ausdauer', template: 'own_mi', duration_min: 30, cardio: [{ phase: 'ausdauer', role: 'main', minutes: 30 }] },
		{ started: yesterday, kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 60 }
	]) });
	await login(page);
	await expect(page.locator('.today-done')).toHaveCount(0);
	await expect(page.locator('.today-card').getByRole('button', { name: `${NAME} starten` })).toBeVisible();
	await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'ausdauer'); // Kalender zeigt die Ausdauer
});

test('Laufende Einheit der heutigen Routine: Karte nur mit Textzeile, „fortsetzen“ oben, Zeilen gesperrt', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: `${NAME} starten` }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await page.goto('/');
	await expect(page.locator('.today-done')).toHaveCount(0);
	const card = page.locator('.today-card');
	// Läuft eine Einheit, ist „fortsetzen“ oben die einzige Hauptaktion; die Karte zeigt nur eine Textzeile (Einfach 3.1)
	await expect(card.locator('.livenote')).toHaveText('Läuft gerade – oben fortsetzen.');
	await expect(card.getByRole('button')).toHaveCount(0);
	await expect(card.getByRole('link')).toHaveCount(0);
	const resume = page.getByRole('link', { name: 'Einheit fortsetzen' });
	await expect(resume).toBeVisible();
	// Routinenzeilen gesperrt (V13 b), die laufende trägt „Läuft gerade“ – hier ist es die Heute-Routine, die anderen sind nur gesperrt
	const other = page.locator('.tpls li').filter({ hasText: 'Mittwoch · Ausdauer' });
	await expect(other.getByRole('button', { name: 'Mittwoch · Ausdauer starten' })).toBeDisabled();
	await expect(other.getByRole('button', { name: 'Wenig Zeit für Mittwoch · Ausdauer?' })).toBeDisabled();
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		// Hauptknopf läuft nicht über: Text passt, der Chevron liegt nicht auf dem Text
		expect(await resume.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		const [text, chev] = await resume.evaluate((el) => [el.querySelector('span').getBoundingClientRect().right, el.querySelector(':scope > svg').getBoundingClientRect().left]);
		expect(text).toBeLessThanOrEqual(chev);
	}
});

test('Ohne Routine nachgetragen: kein „Nochmal starten“, die Plan-Routine steht unter „Weitere Routinen“ (V13 b) ohne Worttrennung', async ({ page }) => {
	await mockApi(page, { preset: preset([{ started: justNow(), kind: 'kraft', title: '', template: '', duration_min: 40 }]) });
	await login(page);
	const card = page.locator('.today-done');
	await expect(card).toContainText('Krafttag');
	await expect(card).toContainText('40 min');
	await expect(card.getByRole('button')).toHaveCount(0); // „Nochmal“ verspräche eine Wiederholung des Gezeigten
	await expect(page.getByRole('button', { name: `${NAME} nochmal starten` })).toHaveCount(0);
	const row = page.locator('.tpls li').filter({ hasText: NAME });
	await expect(row.getByRole('button', { name: `${NAME} starten`, exact: true })).toBeVisible();
	await expect(row.getByRole('button', { name: `Wenig Zeit für ${NAME}?` })).toBeVisible();
	// V13 b: der Zeilentext ist kein Knopf; rechts zwei Symbol-Ziele 44 × 44, Starten nur als Play mit Rahmen, nie gefüllt
	await expect(row.locator('.ttx')).not.toHaveAttribute('role');
	expect(await row.locator('.ttx').evaluate((el) => !!el.closest('button, a'))).toBe(false);
	await expect(row.getByRole('button')).toHaveCount(2);
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		const go = row.getByRole('button', { name: `${NAME} starten`, exact: true });
		await expect(go.getByText('Starten')).toHaveCount(0);
		const box = await go.boundingBox();
		expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
		const look = await go.evaluate((el) => {
			const probe = document.createElement('i'); probe.style.cssText = 'display:none;background:var(--primary);border-color:var(--control-border)'; el.append(probe);
			const c = getComputedStyle(el), p = getComputedStyle(probe); const out = { bg: c.backgroundColor, border: c.borderTopColor, primary: p.backgroundColor, control: p.borderTopColor };
			probe.remove(); return out;
		});
		expect(look.bg).not.toBe(look.primary);
		expect(look.border).toBe(look.control);
		// die Meta-Zeile „ca. 75 min · 4 Blöcke“ bleibt einzeilig, der Name hat Platz
		const metaLines = await row.locator('.ttx small').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
		expect(metaLines).toBe(1);
		// Namen brechen nur zwischen Wörtern um, nie mitten im Wort
		const split = await page.locator('.tpls .ttx b').evaluateAll((els) => els.flatMap((b) => {
			const node = b.firstChild;
			const out = [];
			for (const m of node.textContent.matchAll(/\S+/g)) {
				const r = document.createRange();
				r.setStart(node, m.index);
				r.setEnd(node, m.index + m[0].length);
				if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) out.push(m[0]);
			}
			return out;
		}));
		expect(split).toEqual([]);
	}
});

// Startseite E3 neu (Verschlanken V12 b, N16): Heute zuerst, Woche als Kalender mit Satzzeile (ganze Karte → Auswertung),
// Gewicht als eine Zeile, Weitere Routinen, „Zuletzt“ als eine Zeile; Sync-Status nur offline bzw. solange etwas wartet.
test('Start V12 b: Reihenfolge, Satzzeile statt Kacheln, „Zuletzt“ als Zeile, Woche führt zur Auswertung', async ({ page, context }) => {
	const yesterday = new Date(Date.now() - 30 * 3600000).toISOString();
	await mockApi(page, { preset: preset([{ started: yesterday, kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 64, sets_planned: 14, shoulder: 2, rpe: 7, sets: [{ key: 'bp', kg: 40, reps: 12 }], cardio: [{ phase: 'ausdauer', role: 'main', minutes: 20 }] }]) });
	await login(page);
	const hero = page.locator('.today-card');
	await expect(hero).toBeVisible();
	// Ablauf als Textzeile statt Chips, „Starten“ und daneben der Timer-Knopf 48 × 48
	await expect(hero.locator('.flow')).toHaveText(/^Aufwärmen · .+ · Ausdauer$/);
	await expect(hero.locator('.flow li')).toHaveCount(0);
	const timer = hero.getByRole('button', { name: 'Wenig Zeit?' });
	const tb = await timer.boundingBox();
	expect([Math.round(tb.width), Math.round(tb.height)]).toEqual([48, 48]);
	const sb = await hero.getByRole('button', { name: `${NAME} starten` }).boundingBox();
	expect(Math.round(sb.height)).toBe(48);
	expect(Math.abs(sb.y - tb.y)).toBeLessThan(1);
	// Reihenfolge Heute → Woche → Gewicht → Weitere Routinen → Zuletzt
	const ys = [];
	for (const l of [hero, page.locator('[data-slot=card].week'), page.locator('form.quick'), page.locator('.tpls'), page.locator('.recent')]) ys.push((await l.boundingBox()).y);
	expect([...ys].sort((a, b) => a - b)).toEqual(ys);
	// keine SectionTitles mehr auf Start, „Weitere Routinen“ als Gruppenbeschriftung
	await expect(page.locator('.tl-section-title')).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Weitere Routinen' })).toHaveClass(/tl-group-label/);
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
	await expect(page.getByTestId('offline-bar')).toContainText('Offline');
	await expect(page.locator('.sync')).toHaveCount(0);
	const bar = await page.getByTestId('offline-bar').boundingBox();
	const tabs = await page.locator('nav.tabbar').boundingBox();
	expect(bar.y + bar.height).toBeLessThanOrEqual(tabs.y);
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(page.getByTestId('offline-bar')).toHaveCount(0);
	await expect(page.locator('.sync')).toHaveCount(0);
	// Woche: die ganze Karte führt zur Auswertung (gestreckter Link), Treffer auch mitten im Kalender
	const week = page.locator('[data-slot=card].week');
	// eigener Name, damit der Tab „Auswertung“ eindeutig bleibt
	await expect(week.getByRole('link', { name: 'Diese Woche – Details' })).toHaveAttribute('href', '/verlauf');
	const wb = await week.boundingBox();
	await page.mouse.click(wb.x + wb.width / 2, wb.y + wb.height - 12);
	await expect(page).toHaveURL(/\/verlauf$/);
	await page.goBack();
	await last.getByRole('link').click();
	await expect(page).toHaveURL(/\/einheiten\/bearbeiten\?id=ps0$/);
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
	// Montag und Mittwoch lagen vor der Kontoerstellung: nicht gestrichelt („verpasst“), kein Plan-Titel
	await expect(days.nth(0)).toHaveAttribute('data-planned', '');
	expect(await days.nth(0).locator('.dm').evaluate((el) => getComputedStyle(el).borderTopStyle)).not.toBe('dashed');
	// Refresh 7. 12.: der Plan steht als Satz im Kopf (Tage vor der Kontoerstellung zählen nicht), nicht noch einmal in der Woche
	await expect(page.locator('h1')).toHaveText('Ruhetag');
	await expect(page.locator('.tl-page-sub')).toHaveText('Diese Woche: Krafttag am Freitag.');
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
	await expect(page.locator('.today-done')).toContainText('47 min · Sätze 1/14 · Zone 2 20 min · Schulter 2');
	await expect(page.getByText('47 min', { exact: false })).toHaveCount(1);
	await expect(page.locator('.recent')).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Alle Einheiten' })).toBeVisible();
});
