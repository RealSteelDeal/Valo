import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions, startRoutine, endTraining, logSet, setShoulder } from '../helpers/mock-api.js';
import { mondayIn } from '../helpers/clock.js';

// Erfolge EF-3 (docs/konzepte/erfolge.md B3, D2, J3, K1) und Schnitt M3a der Animationen (animationen.md 14.5):
// „Woche geschafft“ in der Zusammenfassung mit einmal Haptik, Wochenziel-Moment auf Start einmal pro Woche, gedämpft ab
// Schulterwert 4, Schalter „Erfolge zeigen“ blendet alle Feiern aus, reduzierte Bewegung nur Schein, Zähler der wartenden
// Einheiten am Tab „Verlauf“, Offline-Hinweis über der Leiste, 390/360 px ohne waagrechtes Scrollen.

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// Eine Krafteinheit dieser Woche (vor wenigen Minuten): mit der gespeicherten zweiten ist das Kraft-Soll 2 erreicht.
// Kurz nach Montag 0 Uhr (Wien) lägen 10 Minuten zurück noch in der Vorwoche, dann eine Sekunde zurück.
const pbDate = (ms) => new Date(ms).toISOString().replace('T', ' ');
const thisWeekStart = () => {
	const now = Date.now();
	const earlier = now - 10 * 60_000;
	return mondayIn(earlier) === mondayIn(now) ? earlier : now - 1000;
};
const oneThisWeek = () => presetSessions([{ started: pbDate(thisWeekStart()), title: 'Kraft' }]);

async function record(page) {
	await page.addInitScript(() => {
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		const orig = Element.prototype.animate;
		Element.prototype.animate = function (frames, opts) {
			window.__anims = [...(window.__anims || []), JSON.stringify(frames)];
			return orig.call(this, frames, opts);
		};
	});
}
const successes = (page) => page.evaluate(() => (window.__tlHaptics || []).filter((k) => k === 'success').length);
const anims = (page) => page.evaluate(() => window.__anims || []);
const isHop = (a) => a.includes('translateY(-10px)') && a.includes('"offset":0.4');
const hop = (list) => list.some(isHop);
const hops = (list) => list.filter(isHop).length;

async function finish(page, { shoulder } = {}) {
	await startRoutine(page);
	await logSet(page); // ohne Arbeitssatz zählt die Einheit nicht als Kraft (Entscheidung 14. 12. 2026)
	await endTraining(page);
	if (shoulder != null) await setShoulder(page, shoulder);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
}

test('Woche geschafft: Zeile in der Zusammenfassung mit einmal Haptik, danach Wochenziel-Moment auf Start einmal', async ({ page }) => {
	await record(page);
	await mockApi(page, { preset: oneThisWeek() });
	await login(page);
	const before = await successes(page);
	await finish(page);
	const line = page.getByTestId('week-reached');
	await expect(line).toHaveText(/^(Kraft-Soll geschafft\. Serie jetzt 1\sWoche\.|Woche geschafft|Soll erfüllt)/);
	await expect(line).not.toHaveClass(/calm/);
	await expect.poll(() => successes(page)).toBe(before + 1);
	await expect(page.locator('.tipcard')).toHaveCount(0); // eine Erfolgszeile statt Tipp
	await expect(page.getByText(/Punkte|Rang|Platz \d/)).toHaveCount(0);

	// Start: Welle über die Tage, zwei Lichter (stroke-dashoffset) um die Wochenkarte, Flamme in Gold
	await page.evaluate(() => (window.__anims = []));
	await page.getByRole('link', { name: 'Fertig' }).click();
	// Serie als Zeile mit Flamme unter den Ringen (18. 12. 2026), nicht mehr in der Ringmitte
	await expect(page.getByTestId('week-status').locator('[data-icon="flame"]')).toHaveText(/^1\sWoche in Folge$/);
	await expect.poll(async () => hop(await anims(page))).toBe(true);
	// die Welle läuft nur über die Tage mit Haken (erledigt bzw. schon an einem anderen Tag erledigt), nicht über offene
	// oder geplante; je nach Wochentag des Laufs liegen die zwei Einheiten auf einem Termin oder daneben
	const doneDays = await page.locator(".week .days li:is([data-state='done'], [data-state='early'])").count();
	expect(doneDays).toBeGreaterThan(0);
	expect(doneDays).toBeLessThan(7);
	expect(hops(await anims(page))).toBe(doneDays);
	await expect.poll(async () => (await anims(page)).some((a) => a.includes('strokeDashoffset'))).toBe(true);
	await expect.poll(async () => (await anims(page)).some((a) => a.includes('scale(1.35)'))).toBe(true);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-moments')).week)).toMatch(/^\d{4}-W\d{2}$/);

	// nach dem Neuladen nicht noch einmal
	await page.reload();
	await page.locator('.week').waitFor();
	await page.waitForTimeout(2500);
	expect(hop(await anims(page))).toBe(false);
});

test('gedämpft ab Schulterwert 4: Zeile ohne Feier und ohne Haptik, Start ohne Wochenziel-Moment', async ({ page }) => {
	await record(page);
	await mockApi(page, { preset: oneThisWeek() });
	await login(page);
	const before = await successes(page);
	await finish(page, { shoulder: 5 });
	const line = page.getByTestId('week-reached');
	await expect(line).toBeVisible();
	await expect(line).toHaveClass(/calm/);
	await page.waitForTimeout(500);
	expect(await successes(page)).toBe(before);
	await page.evaluate(() => (window.__anims = []));
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.locator('.week').waitFor();
	await page.waitForTimeout(2500);
	expect(hop(await anims(page))).toBe(false);
	// trotzdem als gezeigt gemerkt: kommt später nicht nach
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-moments')).week)).toMatch(/^\d{4}-W\d{2}$/);
});

test('Schalter „Erfolge zeigen“: speichert am Konto, aus blendet Zeile, Feier und Serien-Badge aus', async ({ page }) => {
	await record(page);
	const db = await mockApi(page, { preset: oneThisWeek() });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	await login(page);

	await page.goto('/einstellungen/tipps');
	const sw = page.getByRole('switch', { name: /^Erfolge zeigen/ });
	await expect(sw).toBeChecked();
	await sw.click();
	await expect(sw).not.toBeChecked();
	await expect.poll(() => db.user.progress?.show).toBe(false);
	expect(db.user.progress.pauses).toEqual([]); // übrige Schlüssel bleiben

	await page.goto('/');
	await page.locator('.week').waitFor();
	const before = await successes(page);
	await finish(page);
	await page.waitForTimeout(500);
	await expect(page.getByTestId('week-reached')).toHaveCount(0);
	expect(await successes(page)).toBe(before);
	await page.evaluate(() => (window.__anims = []));
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.locator('.week').waitFor();
	await page.waitForTimeout(2500);
	expect(hop(await anims(page))).toBe(false);
	// Kraft-Soll erreicht, trotzdem keine Serienzeile; die Satzzeile der Woche bleibt
	await expect(page.getByTestId('week-status')).toHaveCount(0);
	await expect(page.getByTestId('week-line')).toContainText('Kraft 2/2');
});

test('reduzierte Bewegung: Wochenziel nur als kurzer Schein, keine Welle, keine Lichter', async ({ page }) => {
	await record(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await mockApi(page, { preset: oneThisWeek() });
	await login(page);
	await finish(page);
	await expect(page.getByTestId('week-reached')).toBeVisible();
	await page.evaluate(() => (window.__anims = []));
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.locator('.week').waitFor();
	await page.waitForTimeout(1500);
	const list = await anims(page);
	expect(hop(list)).toBe(false);
	expect(list.some((a) => a.includes('strokeDashoffset'))).toBe(false);
	expect(list.some((a) => a.includes('scale('))).toBe(false);
});

test('offline: Hinweis über der Tab-Leiste, wartende Einheit als Zähler am Tab „Verlauf“', async ({ page, context }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	let offline = false;
	await mockApi(page, { offline: () => offline });
	await login(page);
	await expect(page.getByTestId('tab-waiting')).toHaveCount(0);
	await startRoutine(page);
	// erst offline, wenn die Einheit geladen ist (sonst fehlt ihr Seiten-Chunk, wie in session.spec.js)
	await page.getByRole('button', { name: 'Beenden', exact: true }).waitFor();
	offline = true;
	await context.setOffline(true);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
	await page.getByRole('link', { name: 'Fertig' }).click();
	const bar = page.getByTestId('offline-bar');
	await expect(bar).toBeVisible();
	// „Offline“ steht nur einmal: die Leiste „Hochladen“ (L-S20) über dem Hinweis „Kein Netz“ (keine Dublette, Einfach Regel 8)
	await expect(page.getByTestId('upload-bar')).toContainText('1 Einheit wartet aufs Hochladen');
	await expect(page.getByTestId('upload-bar')).not.toContainText('Kein Netz');
	await expect(page.getByText(/Kein Netz/)).toHaveCount(1);
	await expect(bar).toHaveText('Kein Netz');
	await page.waitForTimeout(300); // Einblenden (200 ms) vorbei
	const b = await bar.boundingBox();
	const t = await page.locator('nav.tabbar').boundingBox();
	expect(b.y + b.height).toBeLessThanOrEqual(t.y);
	const count = page.getByTestId('tab-waiting');
	await expect(count).toHaveText('1');
	const link = page.getByRole('link', { name: /^Verlauf\s*, 1 wartende Einheit$/ });
	await expect(link).toBeVisible();
	expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);

	// wieder online: Upload, Zähler weg, „Alle Einheiten hochgeladen“
	offline = false;
	await context.setOffline(false);
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect(page.getByTestId('tab-waiting')).toHaveCount(0);
	await expect(page.getByTestId('uploaded-now')).toHaveText('Alle Einheiten hochgeladen');
	await expect(bar).toHaveCount(0);
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Start und Zusammenfassung mit Erfolg bei ${width} px (${scheme}) ohne waagrechtes Scrollen`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await mockApi(page, { preset: oneThisWeek() });
			await login(page);
			await finish(page);
			const line = page.getByTestId('week-reached');
			await expect(line).toBeVisible();
			const lb = await line.boundingBox();
			expect(lb.x).toBeGreaterThanOrEqual(0);
			expect(lb.x + lb.width).toBeLessThanOrEqual(width);
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			await page.getByRole('link', { name: 'Fertig' }).click();
			await page.locator('.week').waitFor();
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			await page.goto('/einstellungen/tipps');
			const row = page.getByRole('switch', { name: /^Erfolge zeigen/ });
			await expect(row).toBeVisible();
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		});
	}
}

test('Zusammenfassung „Woche hakt ab“: Kalender mit dem heutigen Tag abgehakt, Balken Kraft und Ausdauer, Serie', async ({ page }) => {
	await mockApi(page, { preset: oneThisWeek() });
	await login(page);
	await finish(page);
	const card = page.getByTestId('week-card');
	await expect(card).toBeVisible();
	await expect(card.locator('.wkdays li')).toHaveCount(7);
	const today = card.locator('.wkdays li.today');
	await expect(today).toHaveAttribute('data-kind', 'kraft');
	await expect(today).toHaveAttribute('aria-label', /^[A-Z][a-z] \d{1,2}(, .+)? – [A-Z][a-z]+: .*Kraft.*erledigt(, [^,]+)?, heute$/); // Name wie die WeekStrip (dayLabel)
	// wie auf Start (G-W10): offene Tage zeigen ihr Datum, geplante tragen ihre Art
	await expect(card.locator('.wkdays li:not([data-kind="kraft"]):not([data-kind="ausdauer"]) .wkc').first()).toHaveText(/^\d{1,2}$/);
	await expect(card.getByTestId('week-line')).toContainText(/Kraft\s*2\/2/); // „Ein Blick“: eine Zeile statt Balken
	await expect(card.locator('.wkstreak')).toHaveCount(0); // die Serie nennt schon die Zeile „Woche geschafft“ darunter
	for (const w of [390, 360]) {
		await page.setViewportSize({ width: w, height: 844 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	}
	await page.screenshot({ path: test.info().outputPath('woche.png'), fullPage: true });
});

test('Verlauf ohne Serie: „Diese Woche“ zuerst, darunter die Serie mit dem Satz, wie sie startet (V7)', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-09T10:00:00Z')); // Mittwoch, eine Kraft-Einheit am Montag, Soll 2× Kraft
	await mockApi(page, { preset: presetSessions([{ started: '2026-12-07T15:00:00.000Z', sets: [{ key: 'bp', kg: 60, reps: 10 }] }]) });
	await login(page);
	await page.goto('/verlauf');
	const series = page.getByTestId('series-path');
	await expect(series).toBeVisible();
	await expect(page.getByTestId('streak-row')).toHaveCount(0);
	const order = await page.evaluate(() => {
		const s = document.querySelector('[data-testid="series-path"]');
		const n = document.querySelector('section.card.now');
		return !!(n.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING);
	});
	expect(order).toBe(true);
	await expect(series.locator('.pnote')).toContainText(/Schaffst du diese Woche \d+× Kraft, startet deine Serie\./);
});
