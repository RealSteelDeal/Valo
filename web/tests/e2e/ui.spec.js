import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, endTraining, touchDrag, presetRoutines, presetSessions, startRoutine, openBudget, presetNewAccount, presetDashboard, presetAskPrivacy, loginOnly, cardMenu, plusMenu, actGroup, chooseAct, startEditing, showTab, platesText } from '../helpers/mock-api.js';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';
import { openSetting, settingRow } from '../helpers/settings.js';

// Übungsbild: bei Bildfolgen liegen alle Bilder übereinander, sichtbar ist die Ebene `.layer.on` (seit 18. 12. 2026)
const SHOWN = ':is(.layer.on > svg, :scope > svg)';

// Bedienelemente unter 44 px (sichtbar) in einem Bereich
// Gemessen wird erst, wenn an den Elementen und ihren Vorfahren keine Animation mehr läuft: Während des Einblendens
// (Aufklappen mit Weg, A3 b; Sheets) ergibt der Versatz Bruchteile (43,9999 px statt 44).
const smallIn = async (page, sel) => {
	await expect.poll(() => page.evaluate((sel) => {
		const els = [...document.querySelectorAll(sel)];
		return document.getAnimations().every((a) => a.playState !== 'running' || !els.some((el) => a.effect?.target?.contains?.(el)));
	}, sel), { message: `Animationen um ${sel} beendet` }).toBe(true);
	return page.evaluate((sel) =>
		[...document.querySelectorAll(sel)]
			.filter((el) => el.offsetParent)
			.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim(), w: r.width, h: r.height }; })
			.filter((r) => r.w < 44 || r.h < 44), sel);
};
// Sheet fertig eingeblendet (Maße erst nach der Einblend-Animation)
const still = (loc) => expect.poll(() => loc.evaluate((el) => !el.matches('[data-starting-style],[data-ending-style]') && el.getAnimations({ subtree: true }).length === 0)).toBe(true);

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
// Gemessen werden ruhende Größen; seitliches Scrollen während der Bewegung prüft raum.spec.js (28. 12. 2026)
test.use({ ...iphone12, contextOptions: { reducedMotion: 'reduce' } });

const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });

async function startKraft(page) {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
}

test('Hilfe-Sheet zeigt Gerät, Ausführung und Schulter-Hinweis', async ({ page }) => {
	await startKraft(page);
	await goToStep(page, 'Hyperextension');
	await cardMenu(page, 'Hyperextension', 'Anleitung: Hyperextension');
	const sheet = page.getByRole('dialog', { name: 'Hyperextension' });
	await expect(sheet).toBeVisible();
	await expect(sheet).toContainText('Hyperextension-Bank');
	await expect(sheet).toContainText('So geht');
	await expect(sheet).toContainText('Arme vor der Brust verschränken');
	await expect(sheet).toContainText('Alternativen');
	// Übungsbild oben im Sheet, mit Kurz-Nachweis
	await expect(sheet.getByRole('img', { name: 'Hyperextension: Strichzeichnung, Ausgangsstellung' }).locator(SHOWN)).toBeVisible();
	await expect(sheet.locator('.credit')).toContainText('CC BY-SA 4.0');
	// Der Bildnachweis klappt im Sheet auf und führt nicht aus der Einheit heraus
	await sheet.locator('details.credits summary', { hasText: 'Bildnachweis' }).click();
	await expect(sheet.locator('details.credits')).toContainText('Greg Priday');
	expect(await sheet.locator('a').evaluateAll((as) => as.filter((a) => a.target !== '_blank').map((a) => a.getAttribute('href')))).toEqual([]);
	await expect(page).toHaveURL(/\/einheit$/);
	await sheet.getByRole('button', { name: 'Schließen', exact: true }).click();
	await expect(sheet).toBeHidden();

	await goToStep(page, 'Schulter-Vorbereitung');
	await item(page, 'Face Pulls').getByRole('button', { name: /^Face Pulls.*: Mehr$/ }).click();
	await page.getByRole('dialog').getByRole('button', { name: /^Anleitung:/ }).click(); // Menü ⋯; das Bild am Namen heißt auch „Anleitung: …“
	await expect(page.locator('[role=dialog][data-state=open]', { hasText: 'Schulterhöhe' })).toContainText('Schulterhöhe');
	await page.keyboard.press('Escape');
	await expect(page.locator('[role=dialog][data-state=open]')).toHaveCount(0);
});

for (const width of [390, 360]) {
	test(`Timer-Karte mit Vorschaubild und Piktogrammen bei ${width} px: Touch-Ziele ≥ 44 px, kein Überlauf`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await startKraft(page);
		await chooseAct(page, 'Aufwärmen', 'Laufen (draußen)');
		await expect(page.locator('section.step .thead .thumb')).toHaveAttribute('data-state', 'piktogramm');
		await chooseAct(page, 'Aufwärmen', 'Crosstrainer');
		await expect(page.locator('section.step .thead .thumb')).toHaveAttribute('data-state', 'bild');
		expect(await smallIn(page, 'section.step button')).toEqual([]);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		// L-E18: nach der Wahl zugeklappt; „Ändern“ öffnet die Liste wieder
		const acts = await actGroup(page, 'Aufwärmen');
		expect(await smallIn(page, 'section.step button')).toEqual([]);
		// Namen brechen höchstens in den Knopf um, ragen nie hinaus; die Knöpfe bleiben niedrig
		const boxes = await acts.getByRole('radio').evaluateAll((els) => els.map((b) => ({ t: b.textContent, over: b.scrollWidth > b.clientWidth, h: b.getBoundingClientRect().height })));
		for (const b of boxes) {
			expect(b.over, b.t).toBe(false);
			expect(b.h, b.t).toBeLessThanOrEqual(48);
		}
		const thumb = await page.locator('section.step .thead .thumb').boundingBox();
		expect(thumb.x + thumb.width).toBeLessThanOrEqual(width);
	});
}

for (const width of [390, 360]) {
	test(`Übungsbild im Hilfe-Sheet und Bildnachweise bei ${width} px: Touch-Ziele ≥ 44 px, kein horizontaler Scroll`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page);
		await login(page);
		await page.goto('/plan/uebungen');
		await page.getByLabel('Übung suchen').fill('crosstrainer, rad');
		await page.getByRole('button', { name: /^Crosstrainer.*: Anleitung/ }).first().click();
		const sheet = page.getByRole('dialog', { name: /Crosstrainer/ });
		await still(sheet);
		await expect(sheet.locator('.stage').locator(SHOWN)).toBeVisible();
		const fig = await sheet.locator('figure.media').boundingBox();
		expect(fig.x).toBeGreaterThanOrEqual(0);
		expect(fig.x + fig.width).toBeLessThanOrEqual(width);
		expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		await sheet.locator('details.credits summary').click();
		expect(await smallIn(page, '[role=dialog] figure.media button, [role=dialog] details.credits a, [role=dialog] details.credits summary')).toEqual([]);
		await page.keyboard.press('Escape');
		await page.goto('/einstellungen/bildnachweise');
		await expect(page.locator('article.entry').first()).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'main a, main button')).toEqual([]);
		await page.goto('/einstellungen');
		await expect(settingRow(page, 'puls')).toBeVisible();
		expect(await smallIn(page, 'main a, main button')).toEqual([]);
	});
}

for (const width of [390, 360]) {
	test(`Datenschutz, Hilfe und Info und Lizenzen bei ${width} px ohne Anmeldung: Touch-Ziele ≥ 44 px, kein horizontaler Scroll`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const db = await mockApi(page);
		db.about = { ...db.about, operator: { name: 'Beispiel Betrieb mit einem recht langen Namen', contact: 'eine-sehr-lange-adresse@beispiel-betrieb.example.org', place: 'Musterort' }, host_backup_days: 14 };
		await page.goto('/');
		expect(await smallIn(page, 'nav.legal a')).toEqual([]);
		for (const url of ['/datenschutz', '/ueber', '/ueber/lizenzen']) {
			await page.goto(url);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			if (url === '/datenschutz') for (const s of await page.locator('details summary').all()) await s.click();
			expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(width);
			expect(await smallIn(page, 'main a, main button, main summary'), url).toEqual([]);
		}
	});
}

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Einwilligung (F6) bei ${width} px ${scheme}: Pflicht und freiwillig, Touch-Ziele ≥ 44 px, Hauptaktion ganz sichtbar, kein horizontaler Scroll`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width, height: 844 });
			for (const preset of [presetDashboard(), presetAskPrivacy()]) {
				await page.unrouteAll({ behavior: 'ignoreErrors' });
				await page.goto('about:blank');
				await page.context().clearCookies();
				await mockApi(page, { preset });
				await page.goto('/');
				await page.evaluate(() => localStorage.clear());
				await loginOnly(page);
				await expect(page).toHaveURL(/\/einwilligung/);
				await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
				expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
				expect(await smallIn(page, 'main a, main button, main label')).toEqual([]);
				await expect(page.locator('.cs-bar button.primary')).toBeInViewport({ ratio: 1 });
				await expect(page.locator('button.primary')).toHaveCount(1);
			}
		});
	}
}

test('Fokus: ein Schritt nach dem anderen, Supersatz zusammen, Stepper und Satz-Anzeige', async ({ page }) => {
	await startKraft(page);
	const h = page.getByRole('heading', { level: 2 });
	await expect(h).toHaveText(['Aufwärmen']); // Liste: wartet auf die Einheit statt der Startseite (Seitenübergang), genau ein h2
	await expect(page.locator('.it')).toHaveCount(1);
	await expect(page.getByRole('button', { name: 'Nächster Schritt' })).toHaveAttribute('aria-label', /^Weiter: nächster Schritt$/);
	// Ausdauer ohne Timer erledigt: im Menü ⋯ (ruhige Einheit 18. 12. 2026)
	await page.locator('section.step .thead').getByRole('button', { name: 'Mehr zu Crosstrainer, Rad' }).click();
	await page.getByRole('dialog').getByRole('button', { name: /^Ohne Timer erledigt/ }).click();
	// während der Übergangspause nur der Pfeil, der Name bleibt (UX-Prüfung E17)
	await expect(page.getByRole('button', { name: 'Nächster Schritt' })).toHaveAttribute('aria-label', /^Weiter:/);
	await expect(page.getByRole('button', { name: 'Nächster Schritt' })).toHaveAttribute('data-mode', 'next');
	await page.getByRole('button', { name: 'Nächster Schritt' }).click();
	await expect(h).toHaveText('Schulter-Vorbereitung');
	await expect(page.locator('.it')).toHaveCount(3);
	for (const n of ['Kabel-Außenrotation', 'Pull-Aparts', 'Face Pulls']) await item(page, n).getByRole('button', { name: 'Erledigt' }).click();
	await page.getByRole('button', { name: 'Nächster Schritt' }).click();
	// Supersatz A: Reiter je Übung, der Titel ist die gezeigte Übung (ruhige Einheit 18. 12. 2026)
	await expect(h).toHaveText('Beinpresse');
	await expect(page.locator('section.step .grptabs button > span:not(.tabflag):not(.sr-only)')).toHaveText(['Beinpresse', /^Latzug/]);
	await expect(page.locator('section.step .grptabs .gl')).toHaveText([/^A/, /^B/]);
	await expect(item(page, 'Beinpresse').locator('.plan')).toHaveText('Satz 1 von 2 · 12–\u206015 Wiederholungen');
	// ohne Pause dazwischen nennt „Danach“ die Übung im Wechsel mit dem Buchstaben ihres Reiters (Prüfung 18. 12. 2026, E5)
	await expect(page.locator('.then b')).toHaveText(/^B\sLatzug/);
	await expect(page.locator('.then .nopause')).toHaveText('· ohne Pause');

	const bp = item(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await bp.getByRole('button', { name: 'Gewicht Beinpresse mehr' }).click();
	await bp.getByRole('button', { name: 'Gewicht Beinpresse mehr' }).click();
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('65');
	await bp.getByRole('button', { name: 'Gewicht Beinpresse weniger' }).click();
	await bp.getByRole('button', { name: 'Wiederholungen Beinpresse weniger' }).click();
	await expect(page.locator('[aria-label="Wiederholungen Beinpresse"]')).toHaveValue('14');
	await bp.locator('.set[data-set$=":0"]').click();
	await expect(bp.locator('.set[data-set$=":0"]')).toContainText('62,5 × 14');

	await page.reload();
	await page.locator('section.step .grptabs button').first().waitFor();
	await showTab(page, 'Beinpresse');
	await expect(h).toHaveText('Beinpresse');
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('62,5');

	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	await expect(ov.locator('.ovrow')).toHaveCount(7);
	await expect(ov.locator('.ovrow[aria-current="step"] .ovst')).toHaveText('1 von 4');
	await expect(ov.locator('.ovrow').first()).toContainText('erledigt');
	await ov.getByRole('button', { name: 'Schließen' }).click();
	await page.getByRole('button', { name: 'Vorheriger Schritt' }).click();
	await expect(h).toHaveText('Schulter-Vorbereitung');
});

test('Unplausibles Gewicht wird nicht als Satz erfasst', async ({ page }) => {
	await startKraft(page);
	await goToStep(page, 'Beinpresse');
	const bp = item(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '1025');
	await bp.locator('.set[data-set$=":0"]').click();
	await expect(page.locator('.toast')).toContainText('prüfen');
	await expect(page.locator('.toast').getByRole('button', { name: 'Rückgängig' })).toHaveCount(0);
	await expect(bp.locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'false');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '102,5');
	await bp.locator('.set[data-set$=":0"]').click();
	await expect(bp.locator('.set[data-set$=":0"]')).toContainText('102,5 × ');

	// Im Sheet „Satz ändern“ erscheint der Fehler im Sheet, das Sheet bleibt offen
	await bp.locator('.set[data-set$=":0"]').click();
	const ed = page.getByRole('dialog', { name: 'Satz 1 ändern' });
	await ed.getByLabel('Gewicht Satz 1').fill('1025');
	await ed.getByRole('button', { name: 'Speichern' }).click();
	await expect(ed.getByRole('alert')).toContainText('prüfen');
	await expect(ed.getByLabel('Gewicht Satz 1')).toHaveAttribute('aria-invalid', 'true');
	await ed.getByLabel('Gewicht Satz 1').fill('105');
	await expect(ed.getByRole('alert')).toHaveCount(0);
	await ed.getByRole('button', { name: 'Speichern' }).click();
	await expect(bp.locator('.set[data-set$=":0"]')).toContainText('105 × ');
});

test('Satz antippen ändert ihn, Rückgängig nimmt ihn zurück, Pause ±15 s', async ({ page }) => {
	await startKraft(page);
	await goToStep(page, 'Beinpresse');
	const bp = item(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await bp.locator('.set[data-set$=":0"]').click();
	await expect(page.locator('.toast')).toContainText(/Beinpresse: Satz 1( von \d| ·)/);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(bp.locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'false');

	await bp.locator('.set[data-set$=":0"]').click();
	await bp.locator('.set[data-set$=":0"]').click();
	const ed = page.getByRole('dialog', { name: 'Satz 1 ändern' });
	await ed.getByLabel('Wiederholungen Satz 1').fill('11');
	await ed.getByRole('button', { name: 'Gewicht mehr' }).click();
	await ed.getByRole('button', { name: 'Speichern' }).click();
	await expect(bp.locator('.set[data-set$=":0"]')).toContainText('62,5 × 11');
	await bp.locator('.set[data-set$=":0"]').click();
	await page.getByRole('dialog', { name: 'Satz 1 ändern' }).getByRole('button', { name: 'Satz löschen' }).click();
	await expect(bp.locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'false');

	// Pause nach dem Supersatz, verlängern/kürzen, unsichtbar nicht erreichbar
	await expect(page.locator('.rest')).toHaveAttribute('inert', '');
	await bp.locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	const rest = page.locator('.rest.show');
	await expect(rest).toContainText(/Pause 1:1\d/);
	await rest.getByRole('button', { name: '+15 s: Pause länger' }).click();
	await expect(rest).toContainText(/Pause 1:[23]\d/);
	await rest.getByRole('button', { name: '−15 s: Pause kürzer' }).click();
	await rest.getByRole('button', { name: '−15 s: Pause kürzer' }).click();
	await expect(rest).toContainText(/Pause 1:0\d|Pause 0:5\d/);
	await rest.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('.rest.show')).toHaveCount(0);
});

test('Hinweis gleitet mit dem Pausen-Panel, laufender Timer-Ring ohne Dauer-Transition', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await startKraft(page);
	const fill = page.locator('.dial .fill');
	// Füllstand gleitet nur am stehenden Ring; Farbe und Stärke der Countdown-Stufen blenden immer über (600 ms)
	const dur = () => fill.evaluate((el) => { const c = getComputedStyle(el); return c.transitionProperty.split(', ').map((p, i) => `${p} ${c.transitionDuration.split(', ')[i]}`).join(', '); });
	await expect.poll(dur).toBe('stroke-dasharray 0.3s, stroke 0.6s, stroke-width 0.6s');
	await page.locator('.timer').getByRole('button', { name: /Start/ }).click();
	await expect(page.locator('.timer.running')).toHaveCount(1);
	await expect.poll(dur).toBe('stroke 0.6s, stroke-width 0.6s');

	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '40');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	const toast = page.locator('.toast');
	const shift = () => toast.evaluate((el) => getComputedStyle(el).translate);
	await expect(page.locator('.rest.show')).toBeVisible();
	await expect.poll(shift).toBe('0px -138px');
	await page.locator('.rest').getByRole('button', { name: 'Weiter' }).click();
	await expect.poll(shift).toBe('none');
	await expect(toast).toContainText('Latzug');
});

test('Schriften kommen vom eigenen Server, nicht von Google', async ({ page }) => {
	const external = [];
	page.on('request', (r) => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) external.push(r.url()); });
	await mockApi(page);
	await login(page);
	const loaded = await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all([document.fonts.load('600 16px Inter'), document.fonts.load('800 28px Archivo')]);
		return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`);
	});
	expect(loaded).toEqual(expect.arrayContaining([expect.stringMatching(/Inter/), expect.stringMatching(/Archivo.* 800/)]));
	expect(external).toEqual([]);
	for (const f of ['inter-latin.woff2', 'archivo-800-latin.woff2', 'archivo-800-latin-ext.woff2']) expect((await page.request.get(`/fonts/${f}`)).ok()).toBe(true);
});

test('Startseite zeigt die Woche sofort aus dem letzten Stand, nicht erst 0', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.waitForFunction(() => localStorage.getItem('tl-stats') !== null); // erster Abgleich nach dem Login ist durch
	await page.evaluate(() => localStorage.setItem('tl-stats', JSON.stringify({ at: 'x', user: 'u1', sessions: [{ id: 's0', kind: 'kraft', started: new Date().toISOString(), duration_min: 60, shoulder: 0 }], sets: [], cardio: [] })));
	// Server antwortet langsam (schlechter Empfang im Studio)
	await page.route(/collections\/sessions\/records\?.*fields=/, async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.fallback(); });
	await page.reload();
	await expect(page.getByTestId('week-line')).toContainText('Kraft 1/2', { timeout: 2000 });
	await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
});

test('Cardio-Art direkt am Gerät wählen, im Abschluss schon gesetzt; Wischen wechselt den Schritt', async ({ page }) => {
	await startKraft(page);
	const warm = await actGroup(page, 'Aufwärmen');
	await warm.getByRole('radio', { name: 'Rad' }).click();
	await page.getByLabel('Stufe Aufwärmen').fill('9'); // Rad: Stufe und U/min vorne (18. 12. 2026), Watt unter „Weitere Werte“
	const h = page.getByRole('heading', { level: 2 });
	// langsamer, weiter Wisch mit gebogenem Daumenweg (60 px senkrecht) wechselt trotzdem (auf dem Titel; Wischen über Feldern bleibt beim Feld)
	await touchDrag(page, { x: 300, y: 230, dx: -200, dy: 60, ms: 400 });
	await expect(h).toHaveText('Schulter-Vorbereitung');
	// kurzer, schneller Wisch (Tempo statt Weg)
	await touchDrag(page, { x: 100, y: 230, dx: 80, steps: 4, ms: 20 });
	await expect(h).toHaveText('Rad');
	// zu kurz und langsam: Karte federt zurück
	await touchDrag(page, { x: 200, y: 230, dx: -50, ms: 500 });
	await expect(h).toHaveText('Rad');
	// am ersten Schritt nach rechts: Widerstand, kein Wechsel
	await touchDrag(page, { x: 100, y: 230, dx: 200, ms: 300 });
	await expect(h).toHaveText('Rad');
	await expect.poll(() => page.locator('section.step').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
	// senkrechtes Scrollen wechselt nicht
	await touchDrag(page, { x: 200, y: 500, dx: 30, dy: -200, ms: 200 });
	await expect(h).toHaveText('Rad');
	await goToStep(page, 'Ausdauer');
	await chooseAct(page, 'Ausdauer', 'Laufband gehen');
	await page.getByLabel('km/h Ausdauer').fill('5,5');
	await endTraining(page);
	await expect(page.locator('details.part').first().locator('summary')).toContainText('Rad · 0 min');
	await page.locator('details.part').first().locator('summary').click();
	await expect((await actGroup(page, 'Aufwärmen')).getByRole('radio', { name: 'Rad' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByLabel('Stufe Aufwärmen')).toHaveValue('9');
	await expect(page.getByLabel('km/h Ausdauer')).toHaveValue('5,5');
});

test('Routine mit 3 Sätzen: die Einheit zeigt 3 Sätze', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines({ phase: 'b' }) });
	await login(page);
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Trainingsphase' })).toHaveCount(0); // Phasen gibt es nicht mehr, die Routine hat feste Sätze
	await page.getByRole('link', { name: 'Start' }).click();
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await expect(item(page, 'Beinpresse').locator('.set[data-set]')).toHaveCount(3);
});

for (const width of [390, 360]) {
	test(`Kein horizontaler Scroll und Touch-Ziele ≥ 44 px bei ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await startKraft(page);
		await goToStep(page, 'Beinpresse');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const small = await page.evaluate(() =>
			[...document.querySelectorAll('main button, main input:not([type=range]), main select, main a, header a, header button')]
				.filter((el) => el.offsetParent)
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim(), w: r.width, h: r.height }; })
				.filter((r) => r.w < 44 || r.h < 44)
		);
		expect(small).toEqual([]);
		await page.goto('/');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		await page.goto('/verlauf');
		await expect(page.getByRole('tab', { name: 'Überblick' })).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		await page.goto('/koerper');
		await page.getByText('Körperfett, Umfänge und mehr').click();
		await expect(page.getByLabel('Oberschenkel (cm)')).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const smallBody = await page.evaluate(() =>
			[...document.querySelectorAll('main button, main input, main select, main a, main summary, nav.tabbar a')]
				.filter((el) => el.offsetParent)
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim(), w: r.width, h: r.height }; })
				.filter((r) => r.w < 44 || r.h < 44)
		);
		expect(smallBody).toEqual([]);
	});
}

for (const width of [390, 360]) {
	test(`Auswertung „Sätze je Muskelgruppe“ aufgeklappt bei ${width} px ohne horizontalen Scroll`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const started = new Date(Date.now() - 5 * 60e3).toISOString();
		await mockApi(page, { preset: presetSessions([{ started, sets: [{ key: 'bp', kg: 60, reps: 12 }, { key: 'hy', kg: 0, reps: 12 }, { key: 'br', kg: 40, reps: 12 }] }]) });
		await login(page);
		await page.goto('/verlauf');
		const sec = page.locator('details.vol'); // Akkordeon seit E3 (V17 b)
		await sec.locator('summary').first().click();
		await sec.getByRole('button', { name: /Beine & Gesäß/ }).click();
		await sec.getByRole('button', { name: /Rücken/ }).click();
		await expect(sec.locator('.vt-sub').first()).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'details.vol button, details.vol summary')).toEqual([]);
	});
}

for (const width of [390, 360]) {
	test(`Trainingsprofil und Einschränkung-Sheet bei ${width} px: Touch-Ziele ≥ 44 px, kein horizontaler Scroll`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page);
		await login(page);
		await page.goto('/einstellungen/training');
		await expect(page.locator('.rest.legacy')).toBeVisible();
		// jede Frage ist seit E2 neu ein Akkordeon: alle aufklappen (auch die Erklärungen darin)
		const openAll = () => page.evaluate(() => document.querySelectorAll('main details').forEach((d) => { d.open = true; }));
		await openAll();
		await page.getByRole('radio', { name: 'Sitzend' }).click(); // Stepper „Stunden Sitzen“ sichtbar
		await page.getByRole('radio', { name: 'Kleines Studio' }).click(); // Ausrüstungsfrage mit allen 12 Chips
		await expect(page.getByRole('group', { name: 'Was gibt es dort?' }).getByRole('button')).toHaveCount(12);
		await openAll();
		await still(page.locator('main')); // Maße erst nach dem Aufklappen (A3 b: Inhalt gleitet 220 ms über transform)
		await expect(page.locator('.savebar')).toBeVisible(); // erst mit einer Änderung
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		// Schalter (32 px) sitzt in einer 52 px hohen Zeile, die ihn bedient
		expect(await smallIn(page, 'main button, main input:not(.switch), main a, main summary, main textarea, main label.swrow, .savebar button')).toEqual([]);

		// Picker mit Filterknopf und Filter-Ansicht (Art, Muskelgruppe, Gerät)
		await page.getByRole('button', { name: /^Einzelne Übungen ausschließen/ }).click();
		const picker = page.getByRole('dialog', { name: 'Übungen ausschließen' });
		await picker.getByRole('button', { name: /Filter ändern$/ }).click();
		await still(picker);
		expect(await smallIn(page, '[role=dialog] .fview button')).toEqual([]);
		await picker.getByRole('radiogroup', { name: 'Gerät' }).getByRole('radio', { name: 'Ohne Gerät' }).click();
		await picker.getByRole('button', { name: /Übungen? zeigen$/ }).click();
		await still(picker);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect((await picker.boundingBox()).width).toBeLessThanOrEqual(width);
		expect(await smallIn(page, '[role=dialog] .pick, [role=dialog] .info, [role=dialog] .fbtn, [role=dialog] .pbar button')).toEqual([]);
		await page.keyboard.press('Escape');
		await expect(picker).toBeHidden();

		await page.getByRole('button', { name: 'Einschränkung hinzufügen' }).click();
		const sheet = page.getByRole('dialog', { name: 'Einschränkung' });
		await expect(sheet.getByRole('button', { name: 'Übernehmen' })).toBeDisabled(); // ohne Vorbelegung (Konzept Einfach 3.7)
		await sheet.getByRole('radio', { name: 'Schulter' }).click();
		await sheet.getByText('Weitere Belastungen').click();
		await expect(sheet.getByRole('radio', { name: /^Meiden: Sprünge, Stoßbelastung$/ })).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const sheetBox = await sheet.boundingBox();
		expect(sheetBox.width).toBeLessThanOrEqual(width);
		expect(await smallIn(page, '[role=dialog] button, [role=dialog] summary, [role=dialog] textarea')).toEqual([]);
		// Kein Segment ragt aus dem Sheet
		const over = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] .seg')].filter((el) => el.scrollWidth > el.clientWidth + 1).length);
		expect(over).toBe(0);
	});
}

for (const width of [390, 360]) {
	test(`Plan-Check als Akkordeon und Editor-Sheet „Sätze je Muskelgruppe“ bei ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const preset = presetRoutines({ phase: 'b' });
		preset.user.coach = { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['dips'], ask: ['overhead', 'abd_er'] }] };
		await mockApi(page, { preset });
		await login(page);
		await page.goto('/plan');
		const card = page.locator('section.pc[data-plancheck]');
		await expect(card.locator('summary')).toContainText('3 Hinweise');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'section.pc summary')).toEqual([]);
		await card.locator('summary').click();
		await expect(card).toContainText('Mit dem Behandlungsteam klären');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'section.pc button, section.pc a')).toEqual([]);
		await card.getByRole('button', { name: /^Warum: Mit dem Behandlungsteam/ }).click();
		await expect(page.getByRole('dialog', { name: 'Warum dieser Hinweis?' })).toContainText('Villarreal-Espinosa 2024');
		await page.keyboard.press('Escape');
		await page.waitForFunction(() => !document.querySelector('[role=dialog]'));

		await page.goto('/plan/routine?id=own_gk');
		await page.locator('button.volbtn').click();
		const vol = page.getByRole('dialog', { name: 'Sätze je Muskelgruppe' });
		await expect(vol).toContainText('Mit dem Behandlungsteam klären');
		await still(vol);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, '[role=dialog] button, [role=dialog] a')).toEqual([]);
	});
}

for (const width of [390, 360]) {
	test(`Plan vorschlagen bei ${width} px: Fragen und Vorschau – Touch-Ziele ≥ 44 px, kein horizontaler Scroll`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const preset = presetRoutines({ phase: 'b' });
		preset.user.coach = { v: 1, days: { kraft: 2, ausdauer: 1 }, minutes: 60, focus: ['ruecken'], restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['dips'], ask: ['overhead', 'abd_er'], note: '' }] };
		await mockApi(page, { preset });
		await login(page);
		await page.goto('/plan');
		expect((await page.locator('a.suggest').boundingBox()).height).toBeGreaterThanOrEqual(44);
		const check = async () => {
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			expect(await smallIn(page, 'main.ob button, main.ob a, main.ob summary')).toEqual([]);
			const over = await page.evaluate(() => [...document.querySelectorAll('main.ob .pp-item, main.ob [data-week-preview] li, main.ob .ob-chips, main.ob table')].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => `${el.className}: ${el.scrollWidth}/${el.clientWidth} ${el.textContent.trim().slice(0, 40)}`));
			expect(over).toEqual([]);
		};
		await page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' }).click();
		for (const title of ['Über dich', 'Erfahrung und Zeit', 'Deine Ziele', 'Gesundheit']) {
			await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
			await check();
			await page.locator('.ob-bar').getByRole('button', { name: 'Ohne Angaben weiter' }).click();
		}
		await expect(page.getByRole('heading', { level: 1, name: 'Dein Plan' })).toBeVisible();
		await check();
		await page.locator('[data-plan-preview] summary', { hasText: 'Ganzkörper · Beine' }).click();
		await page.getByText('Tage und Minuten ändern').click();
		await check();
	});
}

for (const width of [390, 360]) {
	test(`Onboarding bei ${width} px: alle Bildschirme ohne horizontalen Scroll, Kopf mit Etappe im Bild, Leiste unten`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetNewAccount() });
		await loginOnly(page);
		await expect(page).toHaveURL(/\/willkommen$/);
		// Konto mit A (F6): „Deine Daten“ steht als /einwilligung im eigenen Test (Einwilligung bei 390/360 px)
		const steps = [['Willkommen', 'Los geht’s'], ['Über dich', 'Ohne Angaben weiter'], ['Erfahrung und Zeit', 'Ohne Angaben weiter'], ['Deine Ziele', 'Ohne Angaben weiter'], ['Gesundheitsangaben', 'Einwilligen'], ['Gesundheit', 'Ohne Angaben weiter'], ['Dein Plan', null]];
		for (const [title, go] of steps) {
			await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
			expect(await page.evaluate(() => document.documentElement.scrollWidth), title).toBeLessThanOrEqual(width);
			const count = page.locator('main.ob .ob-count');
			if (await count.count()) await expect(count, title).toBeInViewport({ ratio: 1 });
			const bar = await page.locator('.ob-bar').boundingBox();
			expect(bar.x + bar.width, title).toBeLessThanOrEqual(width + 0.5);
			expect(bar.y + bar.height, title).toBeLessThanOrEqual(844 + 0.5);
			expect(await smallIn(page, 'main.ob button, main.ob a, main.ob summary')).toEqual([]);
			if (go) await page.locator('.ob-bar').getByRole('button', { name: go, exact: true }).click();
		}
	});
}

for (const width of [390, 360]) {
	test(`Tipps bei ${width} px: Karte auf Start, Warum-Sheet, Tipp-Zeile in der Einheit`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const preset = presetRoutines({ phase: 'b' });
		preset.user.notify.plan = [{ day: new Date().getDay(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }];
		const ago = (d) => new Date(Date.now() - d * 86400000 - 3600000).toISOString();
		const vals = [1, 1, 2, 1, 1, 2, 1, 1, 5];
		const weekly = [29, 22, 15, 8];
		Object.assign(preset, presetSessions([
			...weekly.map((d) => ({ started: ago(d + 0.5), shoulder: 1, sets: [{ key: 'bp', kg: 100, reps: 12 }, { key: 'bp', kg: 100, reps: 12 }] })),
			...vals.map((v, i) => ({ started: ago(vals.length - i), shoulder: v, sets: i === vals.length - 1 ? [{ key: 'bp', kg: 100, reps: 12 }] : [] }))
		]));
		await mockApi(page, { preset });
		await login(page);
		await page.goto('/');
		const card = page.locator('article.tipcard');
		await expect(card).toContainText('Schulter: zuletzt 5');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'article.tipcard button, article.tipcard a')).toEqual([]);
		const foot = await card.locator('.tc-foot').boundingBox();
		expect(foot.width).toBeLessThanOrEqual(width - 32);
		await card.getByRole('button', { name: 'Warum: Schulter: zuletzt 5' }).click();
		const why = page.getByRole('dialog', { name: 'Schulter: zuletzt 5' });
		await expect(why).toContainText('Kolber 2010');
		await still(why);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect((await why.boundingBox()).width).toBeLessThanOrEqual(width);
		expect(await smallIn(page, '[role=dialog] button, [role=dialog] a')).toEqual([]);
		await page.keyboard.press('Escape');
		await page.waitForFunction(() => !document.querySelector('[role=dialog]'));

		await startRoutine(page);
		await goToStep(page, 'Beinpresse');
		await expect(page.locator('.tipline')).toHaveCount(1);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, '.tipline button')).toEqual([]);
	});
}

test('Kopfzeile verkleinert sich beim Scrollen und bleibt oben', async ({ page }) => {
	await startKraft(page);
	await goToStep(page, 'Beinpresse');
	const bar = page.locator('header.bar');
	// Ruhige Einheit (18. 12. 2026): Kopf nur mit Name, Zeit und ✕; keine Zähler (Sätze im ✕-Sheet, Schritte in der Übersicht)
	await expect(bar.locator('h1')).toHaveCSS('font-size', '16px');
	await expect(bar).not.toContainText(/Schritt \d|Sätze/);
	await expect(page.getByRole('button', { name: /^\d+\/\d+ Übersicht: Schritt \d+ von \d+$/ })).toBeVisible();
	const tall = (await bar.boundingBox()).height;
	expect(tall).toBeLessThan(100); // L-E23: „Beenden“ neben der Uhr, der Titel darf zweizeilig werden
	await page.mouse.wheel(0, 1500);
	await expect(bar).toHaveClass(/compact/);
	const box = await bar.boundingBox();
	expect(box.y).toBe(0);
	expect(box.height).toBeLessThan(tall);
	await expect(page.getByRole('button', { name: 'Beenden', exact: true })).toBeVisible();
});

test('Steuerung: Pause über die Uhr, Beenden über den Kopfknopf (L-E23, M-04), Abschlussfragen erst danach', async ({ page }) => {
	await startKraft(page);
	await expect(page.getByRole('heading', { name: 'Einheit abschließen' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Speichern', exact: true })).toHaveCount(0);

	// Ruhige Einheit (18. 12. 2026): ein Tipp auf die Uhr pausiert direkt, ein zweiter setzt fort; kein Sheet
	const clock = page.locator('header.bar button.clock');
	await expect(clock).toHaveAccessibleName(/^\d+:\d\d – Zeit pausieren$/);
	await clock.click();
	await expect(clock).toHaveAccessibleName(/– Zeit läuft nicht, fortsetzen$/);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await clock.click();
	await expect(clock).toHaveAccessibleName(/– Zeit pausieren$/);

	// Ohne Satz: Zustand 2 (Rückfrage zum Verwerfen), Gefahr-Knopf nicht in --primary, „Trotzdem speichern“
	const head = page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true });
	await head.click();
	const ask = page.getByRole('dialog', { name: 'Einheit verwerfen?' });
	await expect(ask).toContainText('Noch kein Satz erfasst. Ohne Sätze zählt die Einheit nicht.');
	await expect(ask.locator('button.primary')).toHaveCount(0);
	// Rückfrage ohne ×: der Gegenknopf führt zurück und hat den Fokus
	await expect(ask.getByRole('button', { name: 'Schließen' })).toHaveCount(0);
	await expect(ask.getByRole('button', { name: 'Weitermachen' })).toBeFocused();
	await ask.getByRole('button', { name: 'Weitermachen' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();

	// Mit Satz: Zustand 1 zeigt Zeit und Sätze; von den offenen Schritten nur die Schulter-Vorbereitung (Skizze komplett-11, Nie verstecken)
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await page.locator('article.it', { hasText: 'Beinpresse' }).first().locator('.set[data-set$=":0"]').click();
	await head.click();
	const confirm = page.getByRole('dialog', { name: 'Einheit beenden?' });
	await expect(confirm.locator('.warnline')).toHaveText('Schulter-Vorbereitung noch offen.');
	await expect(confirm).not.toContainText('Noch offen:');
	await confirm.getByRole('button', { name: 'Einheit beenden', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Einheit abschließen' })).toBeVisible();
	await expect(page.locator('.it')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Zeit pausieren' })).toHaveCount(0);

	await page.reload();
	await expect(page.getByRole('heading', { name: 'Einheit abschließen' })).toBeVisible();
	await page.getByRole('button', { name: 'Zurück zur Einheit' }).click();
	await expect(page.locator('.it:visible').first()).toBeVisible();
	await expect(page.locator('.stepnav')).toBeVisible();
});

test('Verwerfen nur nach Sicherheitsfrage', async ({ page }) => {
	await startKraft(page);
	const head = page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true });
	await head.click();
	const confirm = page.getByRole('dialog', { name: 'Einheit verwerfen?' });
	await confirm.getByRole('button', { name: 'Weitermachen' }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await head.click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit verwerfen', exact: true }).click();
	await expect(page).toHaveURL(/\/$/);
	expect(await page.evaluate(() => localStorage.getItem('tl-live'))).toBeNull();
});

test('Kopfzeile flackert nicht an der Umschaltschwelle', async ({ page }) => {
	await startKraft(page);
	await goToStep(page, 'Beinpresse');
	for (const y of [30, 40, 50, 64, 70]) {
		await page.evaluate((v) => scrollTo(0, v), y);
		const states = await page.evaluate(() => new Promise((res) => {
			const out = [];
			const f = () => { out.push(document.querySelector('header.bar').classList.contains('compact')); out.length < 10 ? requestAnimationFrame(f) : res(out); };
			f();
		}));
		expect(new Set(states.slice(3)).size, `scrollY ${y}`).toBe(1);
	}
});

test('Steigerungsvorschlag: anzeigen, übernehmen, nur wenn alle Sätze oben waren', async ({ page }) => {
	const db = await mockApi(page);
	const add = (key, set_no, kg, reps) => db.set_logs.push({ id: `${key}${set_no}`, session: 's_alt', set_no, kg, reps, expand: { exercise: { key }, session: { id: 's_alt' } } });
	add('bp', 2, 60, 16); add('bp', 1, 60, 16);
	add('lz', 2, 35, 13); add('lz', 1, 35, 15);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');

	const bp = item(page, 'Beinpresse');
	await expect(bp.locator('.prog-hint')).toContainText('Steigern auf 62,5 kg');
	await expect(item(page, 'Latzug').locator('.prog-hint')).toHaveCount(0);
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('60');

	await bp.locator('.prog-hint .ph-row').click(); // Warum und Übernehmen hinter dem Tipp auf die Zeile
	await bp.getByRole('button', { name: /^Übernehmen: Steigerung für Beinpresse/ }).click();
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('62,5');
	await expect(page.locator('[aria-label="Wiederholungen Beinpresse"]')).toHaveValue('12');
	await expect(bp.locator('.prog-hint')).toContainText('übernommen');
	await page.reload();
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('62,5');
});

test('Sheet: nach unten ziehen schließt, kurzer Zug federt zurück, Inhalt bleibt beim Ausblenden', async ({ page }) => {
	await startKraft(page);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	await expect(ov).toBeVisible();
	await page.waitForTimeout(600);
	const box = await ov.boundingBox();
	await touchDrag(page, { x: 195, y: box.y + 30, dy: 50, ms: 500 });
	await expect(ov).toBeVisible();
	await expect.poll(() => ov.evaluate((el) => el.style.transform)).toBe('');
	await touchDrag(page, { x: 195, y: box.y + 30, dy: 320, ms: 250 });
	await expect(ov).toHaveCount(0);

	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
	const menu = page.getByRole('dialog', { name: 'Einheit verwerfen?' });
	await expect(menu).toBeVisible();
	await menu.getByRole('button', { name: 'Weitermachen' }).click();
	await expect(page.locator('[data-slot="sheet-content"][data-ending-style]')).toContainText('Einheit verwerfen');
	await expect(menu).toHaveCount(0);
});

test('Verlauf-Sheet öffnet ohne Fokus im Notizfeld', async ({ page }) => {
	await startKraft(page);
	await goToStep(page, 'Beinpresse');
	await page.getByRole('button', { name: 'Verlauf und Notiz zu Beinpresse' }).click();
	const sheet = page.getByRole('dialog', { name: 'Beinpresse' });
	await expect(sheet).toBeVisible();
	await expect(sheet.locator('textarea')).not.toBeFocused();
	await expect(sheet).toBeFocused();
});

for (const width of [390, 360]) {
	test(`Im Studio bei ${width} px: RIR-Zeile, Aufwärmsätze, Scheiben, Drop, Zeitbudget ohne horizontalen Scroll, Ziele ≥ 44 px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const p = presetRoutines({ phase: 'b' });
		p.user.plates = { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { bp: { base: 0, sides: 2 } } };
		await mockApi(page, { preset: p });
		await login(page);

		// Startseite: Routinenliste mit Zeitbudget-Knopf und das Sheet
		const noScroll = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		await noScroll();
		expect(await smallIn(page, 'main button, main a')).toEqual([]);
		await openBudget(page, 'Ausdauer');
		const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
		await sheet.getByRole('radio', { name: 'Eigene' }).click();
		await sheet.getByRole('textbox', { name: 'Eigene Zeit in Minuten' }).fill('15');
		await expect(sheet.locator('.tl-msg--warning')).toBeVisible();
		await noScroll();
		expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		expect(await smallIn(page, '[role=dialog] button, [role=dialog] input')).toEqual([]);
		await sheet.getByRole('button', { name: 'Schließen' }).click();
		await page.waitForFunction(() => !document.body.style.overflow);

		await startRoutine(page);
		await goToStep(page, 'Beinpresse');
		const bp = item(page, 'Beinpresse');
		await page.fill('[aria-label="Gewicht Beinpresse"]', '62,5');
		expect(await platesText(page, 'Beinpresse')).toBe('je Seite 25 + 5 + 1,25');
		await plusMenu(page, 'Beinpresse', 'Aufwärmsätze');
		await bp.locator('.warm button.wset').first().click();
		await bp.locator('.set[data-set$=":0"]').click();
		await expect(bp.locator('.rir')).toBeVisible();
		await expect(page.locator('section.step .thead').getByRole('button', { name: 'Mehr zu Beinpresse' })).toBeVisible();
		await noScroll();
		expect(await smallIn(page, 'main button, main input:not([type=range]), main select, main a, header a, header button')).toEqual([]);
		// RIR-Knöpfe gleich breit in einer Zeile
		const rir = await bp.locator('.rir [role=radio]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
		expect(new Set(rir).size).toBe(1);
	});
}

for (const width of [390, 360]) {
	test(`Nachtragen bei ${width} px: Schritt 1 und 2 ohne horizontalen Scroll, Ziele ≥ 44 px, Satz-Sheet`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		await page.goto('/verlauf?tab=einheiten');
		const noScroll = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const targets = 'main button, main select, main input:not([type=range]), main a, main textarea';
		expect(await smallIn(page, 'main header a')).toEqual([]);
		await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
		await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
		await noScroll();
		expect(await smallIn(page, targets)).toEqual([]);
		await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
		await expect(page.getByRole('radiogroup', { name: 'Art', exact: true })).toBeVisible();
		await noScroll();
		expect(await smallIn(page, targets)).toEqual([]);

		await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
		await page.getByRole('button', { name: 'Weiter' }).click();
		await expect(page.locator('section.ex .extoggle').first()).toBeVisible();
		await noScroll();
		expect(await smallIn(page, targets)).toEqual([]);
		// Kurzzeilen (Einfach 3.3): erst die Übung aufklappen
		const bp = page.locator('section.ex .extoggle').first();
		await expect(bp).toContainText('Beinpresse');
		if ((await bp.getAttribute('aria-expanded')) !== 'true') await bp.click();
		await expect(bp).toHaveAttribute('aria-expanded', 'true');
		await noScroll();
		expect(await smallIn(page, targets)).toEqual([]);
		await page.getByRole('button', { name: /^Satz 1( · [^:]+)?: Art und Reserve ändern, Beinpresse$/ }).click();
		const sheet = page.getByRole('dialog', { name: 'Satz 1 ändern' }); // seit L-E24 wie in der Einheit
		await expect(sheet.getByRole('radiogroup', { name: /Wiederholungen in Reserve/ })).toBeVisible();
		await noScroll();
		expect(await smallIn(page, '[role=dialog] button')).toEqual([]);
		const rir = await sheet.locator('[role=radio][aria-label$="in Reserve"]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
		expect(new Set(rir).size).toBe(1);
	});
}

for (const width of [390, 360]) {
	test(`Puls aus Apple Health bei ${width} px: Schlüssel, offene Importe, Anleitung, Bearbeiten – kein horizontaler Scroll, Ziele ≥ 44 px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const pb = (t) => new Date(t).toISOString().replace('T', ' ');
		const t0 = Math.floor((Date.now() - 3 * 3600000) / 1000) * 1000;
		const imp = { id: 'imp1', user: 'u1', from: pb(Date.now() - 6 * 3600000), to: pb(Date.now() - 6 * 3600000 + 299000), n: 300, source: 'Polar Flow mit sehr langem Quellnamen', samples: { t: Array.from({ length: 300 }, (_, i) => i), bpm: Array(300).fill(120) } };
		await mockApi(page, { preset: { ...presetSessions([{ started: pb(t0), ended: pb(t0 + 3600000), duration_min: 60 }]), hr_imports: [imp] } });
		await login(page);
		await openSetting(page, 'health-puls');
		const sec = page.locator('#health-puls');
		const noScroll = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		await sec.getByRole('button', { name: 'Import-Schlüssel erzeugen' }).click();
		await expect(sec.getByLabel('Import-Schlüssel')).toBeVisible();
		await expect(sec.locator('.openimp')).toContainText('keine passende Einheit');
		await sec.getByText('Kurzbefehl selbst bauen', { exact: true }).click();
		await noScroll();
		expect(await smallIn(page, '#health-puls button, #health-puls a.btn, #health-puls input, #health-puls summary')).toEqual([]);
		expect(await sec.getByLabel('Import-Schlüssel').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
		await openSetting(page, 'health-puls');
		await sec.getByRole('button', { name: 'Neuen Schlüssel erzeugen' }).click();
		const ask = page.getByRole('dialog', { name: 'Neuen Schlüssel erzeugen?' });
		await still(ask);
		await noScroll();
		expect(await smallIn(page, '[role=dialog] button')).toEqual([]);
		await ask.getByRole('button', { name: 'Abbrechen' }).click();

		await page.goto('/einheiten/bearbeiten?id=ps0');
		await startEditing(page);
		await expect(page.getByRole('link', { name: 'Puls aus Apple Health holen' })).toBeVisible();
		await noScroll();
		expect(await smallIn(page, '.hrinfo a, .hrinfo button')).toEqual([]);
	});
}

// „Plan aktualisieren“ (U4): Konto mit Routinen, zweiter Kraft-Routine, Latzug als fehlend und Bonus-Ausdauer am Mittwoch
for (const width of [390, 360]) {
	test(`Plan aktualisieren bei ${width} px: kein Querscrollen, Touch-Ziele, Warum-Sheet`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const p = presetRoutines({ phase: 'b' });
		const gk = p.templates.find((t) => t.id === 'own_gk');
		p.templates.push({ ...structuredClone(gk), id: 'own_b', key: 'rbbbbbbbb.u.u1', name: 'Kraft B', sort: 3 });
		p.user.coach = { v: 1, missing: ['lz'] };
		const wed = (k) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * k + 2); d.setHours(8, 0, 0, 0); return d.toISOString(); };
		Object.assign(p, presetSessions([1, 2, 3, 4].map((k) => ({ started: wed(k), kind: 'ausdauer', template: 'own_mi', title: 'Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 }] }))));
		await mockApi(page, { preset: p });
		await login(page);
		await page.goto('/plan/aktualisieren');
		await expect(page.getByRole('heading', { name: 'Plan aktualisieren' })).toBeVisible();
		await expect(page.getByRole('checkbox').first()).toBeVisible();
		const closed = page.locator('main details:not([open]) > summary:visible');
		for (let i = 0; i < 20 && await closed.count(); i++) await closed.first().click();
		await expect(closed).toHaveCount(0);
		// Maße erst nach der Einblendung der Aufklapp-Bereiche (A3 b: translateY ergibt sonst Bruchteile unter 44 px)
		await still(page.locator('main'));
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'main button, main a, main summary, .savebar button')).toEqual([]);
		const bar = await page.locator('.savebar').boundingBox();
		expect(bar.x + bar.width).toBeLessThanOrEqual(width);

		await page.getByRole('button', { name: /^Warum: Latzug/ }).first().click();
		const why = page.getByRole('dialog');
		await still(why);
		expect((await why.boundingBox()).width).toBeLessThanOrEqual(width);
		expect(await smallIn(page, '[role=dialog] button, [role=dialog] a')).toEqual([]);
	});
}

// Einstiege (U5): Karte „Plan aktualisieren“ auf /plan, Karte „Plan“ im Trainingsprofil, Einstieg über den Soll-Tipp
for (const width of [390, 360]) {
	test(`Einstiege „Plan aktualisieren“ bei ${width} px: Touch-Ziele ≥ 44 px, kein Querscrollen`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const p = presetRoutines({ phase: 'b' });
		p.user.coach = { v: 1, missing: ['lz'] };
		await mockApi(page, { preset: p });
		await login(page);
		await page.goto('/plan');
		const card = page.locator('a.updcard');
		await expect(card.locator('.uptop')).toContainText('Ganzkörper · Kraft: Latzug');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'a.updcard, button.suggest')).toEqual([]);
		const box = await card.boundingBox();
		expect(box.x + box.width).toBeLessThanOrEqual(width);

		await page.goto('/einstellungen/training');
		await expect(page.locator('a.planlink .dc-title')).toHaveText('Plan aktualisieren');
		expect(await smallIn(page, 'a.planlink')).toEqual([]);

		await page.goto('/plan/aktualisieren?von=soll');
		await expect(page.getByRole('region', { name: 'Weniger Sätze als geplant' })).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		expect(await smallIn(page, 'main button, main a, .savebar button')).toEqual([]);
	});
}

// Fortschrittsfotos (P4-6): Raster, Vergleich und Sheets in hell und dunkel ohne horizontalen Scroll, Ziele ≥ 44 px.
for (const width of [390, 360]) {
	for (const colorScheme of ['light', 'dark']) {
		test(`Fotos bei ${width} px (${colorScheme}): Raster, Vergleich, Sheets – Touch-Ziele ≥ 44 px, kein horizontaler Scroll`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme });
			const db = await mockApi(page);
			await login(page);
			const b64 = await page.evaluate(async () => {
				const c = new OffscreenCanvas(360, 480);
				const x = c.getContext('2d');
				x.fillStyle = 'gray';
				x.fillRect(0, 0, 360, 480);
				const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg' })).arrayBuffer());
				return btoa(String.fromCharCode(...u));
			});
			for (const [i, date] of ['2026-09-01', '2026-10-01', '2026-11-01', '2026-11-20'].entries()) {
				const id = `photo${String(i).padStart(10, '0')}`;
				db.photos.push({ id, collectionId: 'pbc_body_photos', collectionName: 'body_photos', user: 'u1', client_id: `c${i}`, date, pose: 'vorne', width: 1200, height: 1600, file: `f${i}.jpg`, thumb: `t${i}.jpg`, enc: null, created: `${date} 10:00:00Z` });
				db.photoFiles[`f${i}.jpg`] = db.photoFiles[`t${i}.jpg`] = Buffer.from(b64, 'base64');
			}
			const small = () => smallIn(page, 'main button, main input:not([type=file]), main a, main summary, nav.tabbar a, [role="dialog"] button, [role="dialog"] input');
			const noScroll = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			await page.goto('/koerper/fotos');
			await expect(page.locator('ul.grid .tile img')).toHaveCount(4);
			await page.getByText('Wie werden Fotos gespeichert?').click();
			await noScroll();
			expect(await small()).toEqual([]);
			await page.getByRole('radio', { name: 'Vergleich' }).click();
			await noScroll();
			expect(await small()).toEqual([]); // Plätze Vorher/Nachher ohne Auswahl (L-V23)
			const pick = page.getByRole('list', { name: 'Auswahl für den Vergleich' });
			await pick.getByRole('button').first().click();
			await pick.getByRole('button').last().click();
			await expect(page.locator('.stage img.layer')).toHaveCount(2);
			await noScroll();
			expect(await small()).toEqual([]);
			await page.getByRole('radio', { name: 'Raster' }).click();
			await page.getByRole('button', { name: /Foto vom 1\. Oktober/ }).click();
			const sheet = page.getByRole('dialog', { name: 'Foto' });
			await still(sheet);
			await expect(sheet.getByRole('img')).toBeVisible();
			await noScroll();
			expect(await small()).toEqual([]);
			await sheet.getByRole('button', { name: 'Ändern' }).click();
			await still(page.getByRole('dialog', { name: 'Datum und Ansicht' }));
			expect(await small()).toEqual([]);
		});
	}
}

// Redesign R4: Puls und Klar ändern Formen, Größen und Abstände (Radien, Knöpfe, Zahlen, Tab-Leiste). Je Theme die
// Hauptseiten und die Einheit: Touch-Ziele ≥ 44 px und kein horizontaler Scroll, hell und dunkel.
for (const theme of ['puls', 'klar']) {
	for (const width of [390, 360]) {
		test(`Theme ${theme} bei ${width} px: Touch-Ziele ≥ 44 px, kein horizontaler Scroll`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.addInitScript((t) => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: t, mode: 'auto' })), theme);
			await mockApi(page, { preset: presetRoutines() });
			for (const scheme of ['light', 'dark']) {
				await page.emulateMedia({ colorScheme: scheme });
				if (scheme === 'light') await login(page);
				const pages = ['/', '/einheiten', '/koerper', '/auswertung', '/plan', '/einstellungen'];
				for (const url of pages) {
					await page.goto(url);
					await expect(page.locator('main h1').first()).toBeVisible();
					expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), url).toBe(theme);
					expect(await page.evaluate(() => document.documentElement.scrollWidth), `${url} ${scheme}`).toBeLessThanOrEqual(width);
					expect(await smallIn(page, 'main a, main button, main summary, nav.tabbar a'), `${url} ${scheme}`).toEqual([]);
				}
			}
			await page.goto('/');
			await startRoutine(page);
			await expect(page).toHaveURL(/\/einheit$/);
			await goToStep(page, 'Beinpresse');
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			expect(await smallIn(page, 'section.step button, nav.stepnav button')).toEqual([]);
		});
	}
}

// Seiten der Einstellungen (28. 12. 2026) je Theme und Modus, Seltenes aufgeklappt
for (const theme of ['puls', 'klar']) {
	for (const scheme of ['light', 'dark']) {
		test(`Einstellungen im Theme ${theme} (${scheme}): Touch-Ziele ≥ 44 px, kein horizontaler Scroll`, async ({ page }) => {
			await page.addInitScript((t) => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: t, mode: 'auto' })), theme);
			await page.emulateMedia({ colorScheme: scheme });
			await mockApi(page, { preset: presetRoutines() });
			await login(page);
			for (const url of SETTINGS_PAGES) {
				await page.goto(url);
				await expect(page.locator('main h1')).toBeVisible();
				await page.evaluate(() => document.querySelectorAll('main details').forEach((d) => { d.open = true; }));
				await still(page.locator('main'));
				for (const width of [390, 360]) {
					await page.setViewportSize({ width, height: 844 });
					expect(await page.evaluate(() => document.documentElement.scrollWidth), `${url} ${width}`).toBeLessThanOrEqual(width);
					expect(await smallIn(page, 'main a, main button, main summary, nav.tabbar a'), `${url} ${width}`).toEqual([]);
				}
			}
		});
	}
}

// Korrektur B7: Platzhalter (oft der letzte Wert) in --muted-foreground (≥ 4,5 : 1) statt der Browser-Vorgabe, hell und dunkel
for (const scheme of ['light', 'dark']) {
	test(`Platzhalter in --muted-foreground statt der Browser-Vorgabe (${scheme})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		const p = presetRoutines();
		p.user.body_log = [{ date: '2026-11-01', kg: 80.5 }];
		await mockApi(page, { preset: p });
		await login(page);
		for (const url of ['/koerper', '/plan/uebungen']) {
			await page.goto(url);
			await expect(page.locator('input[placeholder]').first()).toBeVisible();
			const bad = await page.evaluate(() => {
				const probe = document.createElement('i');
				probe.style.cssText = 'display:none;color:var(--muted-foreground)';
				document.body.append(probe);
				const want = getComputedStyle(probe).color;
				probe.remove();
				return [...document.querySelectorAll('input[placeholder], textarea[placeholder]')].filter((el) => el.offsetParent)
					.map((el) => ({ ph: el.placeholder, c: getComputedStyle(el, '::placeholder').color, o: getComputedStyle(el, '::placeholder').opacity, want }))
					.filter((x) => x.c !== x.want || x.o !== '1');
			});
			expect(bad, url).toEqual([]);
		}
	});
}

// U6 Barrierefreiheit (Prüfung 14. 12. 2026, T9): Tastatur, Tab der Unterseite, h1 und Seitentitel
test('U6: Segmente in Verlauf und Tage im Wochenplan mit Pfeiltasten, Eltern-Tab auf Unterseiten, ein h1 und Titel „… · Valo“', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await expect(page).toHaveTitle('Valo'); // Start bleibt „Valo“ (K39)
	const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });

	// V30: ein Tab-Stopp, Pfeiltasten und Pos1/Ende wechseln das Segment
	await page.goto('/verlauf');
	await expect(page).toHaveTitle('Verlauf · Valo');
	const tabs = page.getByRole('tablist', { name: 'Bereich' });
	await expect(tabs.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
	await tabs.getByRole('tab', { name: 'Überblick' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(tabs.getByRole('tab', { name: 'Übungen' })).toHaveAttribute('aria-selected', 'true');
	await expect(tabs.getByRole('tab', { name: 'Übungen' })).toBeFocused();
	await expect(page).toHaveURL(/tab=uebung/);
	await page.keyboard.press('End');
	await expect(tabs.getByRole('tab', { name: 'Einheiten' })).toHaveAttribute('aria-selected', 'true');
	await page.keyboard.press('ArrowRight'); // am Ende wieder vorn
	await expect(tabs.getByRole('tab', { name: 'Überblick' })).toHaveAttribute('aria-selected', 'true');
	await expect(tabs.getByRole('tab', { name: 'Überblick' })).toBeFocused();

	// S32 abgelöst durch L-S01: die Tage sind Knöpfe, jeder öffnet das Tag-Sheet (keine Wahl ohne Wirkung)
	await page.goto('/plan');
	await expect(page.locator('.week .dbtn')).toHaveCount(7);
	await page.locator('.dbtn[aria-label*="– Dienstag:"]').focus();
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('day-sheet')).toBeVisible();
	await page.keyboard.press('Escape');

	// S20/V39: Unterseite direkt geöffnet → Eltern-Tab, nicht „Start“
	for (const [url, tab, title] of [['/plan/uebungen', 'Plan', 'Übungen · Valo'], ['/koerper/fotos', 'Körper', 'Fotos · Valo']]) {
		await page.goto(url);
		await expect(nav.getByRole('link', { name: tab, exact: true })).toHaveAttribute('aria-current', 'true');
		await expect(nav.locator('[aria-current]')).toHaveCount(1);
		await expect(page).toHaveTitle(title);
		await expect(page.locator('h1')).toHaveCount(1);
	}

	// E43: die Einheit hat genau ein h1 (Routinenname), Titel mit Routine
	await page.goto('/');
	await startRoutine(page);
	// Anzeigename nach M-13 (`routineLabel`), wie im Abschluss
	await expect(page.getByRole('heading', { level: 1, name: 'Ganzkörper · Kraft' })).toBeVisible();
	await expect(page.locator('h1')).toHaveCount(1);
	await expect(page).toHaveTitle('Ganzkörper · Kraft · Valo');
});

test('L-Z04: Links außerhalb langer Lesetexte sind Knöpfe oder Zeilen ≥ 44 px, Fließtext-Links in der Akzentfarbe', async ({ page }) => {
	await mockApi(page);
	await login(page);
	for (const url of ['/einstellungen', '/einstellungen/sicherheit', '/einstellungen/training']) {
		await page.goto(url);
		await expect(page.locator('h1')).toBeVisible();
		await page.evaluate(() => document.querySelectorAll('main details').forEach((d) => (d.open = true)));
		const small = await page.evaluate(() =>
			[...document.querySelectorAll('main a')]
				.filter((el) => el.offsetParent && !el.closest('.prose, .tl-bubble, .cite'))
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.textContent.trim(), h: r.height }; })
				.filter((r) => r.h < 44)
		);
		expect(small, url).toEqual([]);
	}
	// Fließtext-Link ohne eigene Klasse: Akzentfarbe statt Browser-Blau
	await page.goto('/einstellungen');
	await expect(page.locator('main h1')).toBeVisible();
	const color = await page.evaluate(() => {
		const p = document.createElement('p');
		const a = document.createElement('a');
		a.href = '#';
		a.textContent = 'x';
		p.append(a);
		document.querySelector('main').append(p);
		return getComputedStyle(a).color;
	});
	expect(color).not.toBe('rgb(0, 0, 238)');
});
