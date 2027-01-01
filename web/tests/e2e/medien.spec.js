import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

// Übungsbild: bei Bildfolgen liegen alle Bilder übereinander, sichtbar ist die Ebene `.layer.on` (seit 18. 12. 2026)
const SHOWN = ':is(.layer.on > svg, :scope > svg)';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

async function openHelp(page, query, name) {
	await page.goto('/plan/uebungen');
	await page.getByLabel('Übung suchen').fill(query);
	await page.getByRole('button', { name: new RegExp(`^${name.replace(/[()]/g, '\\$&')}.*: Anleitung`) }).first().click();
	const sheet = page.getByRole('dialog', { name });
	await expect(sheet).toBeVisible();
	return sheet;
}

// Relative Leuchtdichte einer berechneten CSS-Farbe (rgb(…) oder oklch(…) über ein Canvas aufgelöst)
const luminance = (loc) => loc.evaluate((el) => {
	const c = document.createElement('canvas').getContext('2d');
	c.fillStyle = getComputedStyle(el).color;
	c.fillRect(0, 0, 1, 1);
	const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => {
		const s = v / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
});

for (const scheme of ['light', 'dark']) {
	test(`Hilfe-Sheet zeigt das Übungsbild in der Textfarbe (${scheme === 'light' ? 'hell' : 'dunkel'})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await mockApi(page);
		await login(page);
		const requests = [];
		page.on('request', (r) => requests.push(r.url()));
		const sheet = await openHelp(page, 'hüftheben', 'Hüftheben am Boden (Glute Bridge)');
		const stage = sheet.getByRole('img', { name: 'Hüftheben am Boden (Glute Bridge): Strichzeichnung, Bild 1 von 3' });
		await expect(stage).toBeVisible();
		const svg = stage.locator(SHOWN);
		await expect(svg).toBeVisible();
		await expect(svg).toHaveAttribute('aria-hidden', 'true');
		const box = await svg.boundingBox();
		expect(box.height).toBeGreaterThan(150);
		// Linien in der Textfarbe der App: currentColor = Farbe der Fläche = --foreground
		const fill = await svg.locator('path').first().evaluate((p) => getComputedStyle(p).fill);
		const fg = await page.evaluate(() => {
			const probe = document.createElement('span');
			probe.style.color = 'var(--foreground)';
			document.body.append(probe);
			const c = getComputedStyle(probe).color;
			probe.remove();
			return c;
		});
		expect(fill).toBe(fg);
		expect(await stage.evaluate((el) => getComputedStyle(el).color)).toBe(fg);
		const lum = await luminance(stage);
		if (scheme === 'light') expect(lum).toBeLessThan(0.1);
		else expect(lum).toBeGreaterThan(0.6);

		// L-E36: die Bildfolge läuft von selbst (seit 18. 12. 2026 hin und zurück, 0,6 s je Stellung, weich überblendet); eine Ziffer zeigt die Stellung und hält an
		const frames = sheet.getByRole('radiogroup', { name: 'Bild der Bildfolge' });
		await expect(frames.getByRole('radio')).toHaveCount(3);
		await expect(sheet.getByRole('button', { name: 'Anhalten: Bildfolge' })).toBeVisible();
		await expect(sheet.getByRole('img', { name: /Bild 2 von 3/ })).toBeVisible({ timeout: 4000 });
		// Kurz-Nachweis der Folge wechselt nicht je Bild
		await expect(sheet.locator('.credit')).toHaveText('Bild: Bryl Lim (Workout Guide), Bild 1 nach Everkinetic (Greg Priday) · CC BY-SA 4.0 · Farben geändert');
		await frames.getByRole('radio', { name: 'Bild 2 von 3' }).click();
		await expect(sheet.getByRole('button', { name: 'Abspielen: Bildfolge' })).toBeVisible();
		await page.waitForTimeout(1500);
		await expect(sheet.getByRole('img', { name: 'Hüftheben am Boden (Glute Bridge): Strichzeichnung, Bild 2 von 3' }).locator(SHOWN)).toBeVisible();
		await expect(frames.getByRole('radio', { name: 'Bild 2 von 3' })).toHaveAttribute('aria-checked', 'true');

		// Nur vom eigenen Server, mit Prüfsumme im Query (seit 18. 12. 2026 auch Vorschaubilder der Katalog-Liste, daher jeder Ordner)
		const media = requests.filter((u) => u.includes('/media/'));
		expect(media.length).toBeGreaterThan(0);
		expect(media.every((u) => /^http:\/\/127\.0\.0\.1:\d+\/media\/[a-z0-9_]+\/\d\.svg\?v=[0-9a-f]{10}$/.test(u))).toBe(true);
		expect(requests.filter((u) => !u.startsWith('http://127.0.0.1') && !u.startsWith('data:'))).toEqual([]);
	});
}

test('Bildnachweis klappt im Sheet auf, ohne Seitenwechsel; Nachweis-Seite mit Anker in Alltagssprache', async ({ page }) => {
	await mockApi(page);
	await login(page);
	const sheet = await openHelp(page, 'hüftheben', 'Hüftheben am Boden (Glute Bridge)');
	await expect(sheet.locator('.stage').locator(SHOWN)).toBeVisible();
	// L-E35: außerhalb der Einheit genau ein Link in der App – „Alle Bildnachweise“ zur Karte der Übung
	const internal = await sheet.locator('details.credits a').evaluateAll((as) => as.filter((a) => !/^https:\/\//.test(a.getAttribute('href')) || a.target !== '_blank').map((a) => a.getAttribute('href')));
	expect(internal).toEqual(['/einstellungen/bildnachweise#m-gb']);
	const credits = sheet.locator('details.credits');
	// Bild 1 wählen (hält die Folge an): sein Nachweis nennt die Everkinetic-Vorlage
	await sheet.getByRole('radiogroup', { name: 'Bild der Bildfolge' }).getByRole('radio').first().click();
	await credits.locator('summary', { hasText: 'Bildnachweis' }).click();
	await expect(credits).toContainText('„Glute Bridge“ von Bryl Lim (Workout Guide), CC BY-SA 4.0.');
	await expect(credits).toContainText('Nach der Everkinetic-Datei');
	await expect(credits).toContainText('Änderungen für die App: Farben geändert (weiße Linien in der Textfarbe der App)');
	await expect(credits).not.toContainText('currentColor');
	await expect(credits.getByRole('link', { name: 'Alle Bildnachweise' })).toBeVisible();
	await expect(credits.getByRole('link', { name: 'Quelle' })).toHaveAttribute('href', /github\.com\/bryllim\/workout-guide\/blob\/[0-9a-f]{40}\//);
	await expect(credits.getByRole('link', { name: 'Vorlage' })).toHaveAttribute('href', /github\.com\/everkinetic\/data\/blob\/[0-9a-f]{40}\//);
	await expect(page).toHaveURL(/\/plan\/uebungen$/);
	await expect(sheet).toBeVisible();

	// 1 Tipp führt zur richtigen Stelle der Seite Bildnachweise
	await credits.getByRole('link', { name: 'Alle Bildnachweise' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/bildnachweise#m-gb$/);
	const card = page.locator('#m-gb');
	await expect(card).toBeInViewport();
	await expect(card.getByRole('heading')).toContainText('Hüftheben am Boden');
	await expect(card).toContainText('Bild 1: „Glute Bridge“ von Bryl Lim, CC BY-SA 4.0');
	// Änderungsvermerk einmal je Quelle, nicht auf jeder Karte
	await expect(card).not.toContainText('Änderungen für die App:');
	await expect(page.locator('ul.sources')).toContainText('Änderungen für die App: Farben geändert (weiße Linien in der Textfarbe der App)');
	await expect(card).toContainText('Änderungsvermerk der Vorlage (englisch): „Rasterized');
	await expect(card).not.toContainText('currentColor');
	await expect(card).not.toContainText('frame-1');
	await expect(card.getByRole('link', { name: 'Quelle' }).first()).toHaveAttribute('href', /github\.com\/bryllim\/workout-guide\/blob\/[0-9a-f]{40}\//);
	await expect(card.getByRole('link', { name: 'Vorlage' })).toHaveAttribute('href', /github\.com\/everkinetic\/data\/blob\/[0-9a-f]{40}\//);
	await expect(page.locator('nav.tabbar')).toHaveCount(0);
	// Bild 1 der App ist Originalbild 2 der Quelle: so benannt statt „frame-2“
	await expect(page.locator('#m-fp')).toContainText('Bild 1: „Face Pull“ (Originalbild 2)');
	await expect(page.locator('main')).not.toContainText('currentColor');
});

test('Einstellungen: „Hilfe und Info“, Bildnachweise; Lizenzdatei frei abrufbar', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await page.getByRole('link', { name: /^Hilfe und Info/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Hilfe und Info' })).toBeVisible();
	await page.getByRole('link', { name: /^Bildnachweise/ }).click();
	await expect(page).toHaveURL(/\/einstellungen\/bildnachweise$/);
	await expect(page.getByRole('heading', { name: 'Bildnachweise' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'CC BY-SA 4.0 (Lizenztext)' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0/legalcode.de');
	await expect(page.locator('article.entry')).toHaveCount(129);
	// Sprungliste A–Z: führt zur ersten Karte des Buchstabens (alphabetisch sortiert)
	const jump = page.getByRole('navigation', { name: 'Nach Anfangsbuchstabe springen' });
	await jump.getByRole('link', { name: 'R', exact: true }).click();
	const first = page.locator('article.entry:target');
	await expect(first).toBeInViewport();
	await expect(first.getByRole('heading')).toHaveText(/^R/);
	// Seit 18. 12. 2026 keine Lücke mehr: der Satz „Noch ohne Bild“ entfällt
	await expect(page.getByText(/Noch ohne Bild/)).toHaveCount(0);
	// Ein Ordner für mehrere Übungen: Verwendung nennt beide
	await expect(page.locator('#m-eg_rudern').getByRole('heading')).toContainText('Rudern unter dem Tisch');
	const res = await page.request.get('/media/LICENSES.md');
	expect(res.ok()).toBe(true);
	expect(await res.text()).toContain('CC BY-SA 4.0');
});

test('Cardio-Hilfe: Gerät im Bild wählbar; Lücke mit neutralem Platzhalter', async ({ page }) => {
	// Seit 18. 12. 2026 hat jede Übung ein Bild: eine globale Übung ohne Eintrag in der Auswahl prüft den Platzhalter
	const base = loadSeed().exercises.find((e) => e.key === 'dh_ge');
	const gap = { ...base, id: 'gapex000000001', key: 'zz_gap', name: 'Testdehnung ohne Bild' };
	await mockApi(page, { preset: { exercises: [gap] } });
	await login(page);
	let sheet = await openHelp(page, 'crosstrainer, rad', 'Crosstrainer, Rad oder Laufband, locker');
	const devicesGroup = sheet.getByRole('radiogroup', { name: 'Gerät im Bild' });
	await expect(devicesGroup.getByRole('radio', { name: 'Crosstrainer' })).toHaveAttribute('aria-checked', 'true');
	// Sichtbar beschriftet und unter dem Bild: erst die Zeichnung, dann die Wahl des Geräts im Bild
	await expect(sheet.getByText('Gerät im Bild', { exact: true })).toBeVisible();
	// beide Maße im selben Frame, sonst verschiebt die noch laufende Einblendung des Sheets das zweite
	const handles = [await sheet.locator('.stage').elementHandle(), await devicesGroup.elementHandle()];
	const [stageBottom, groupTop] = await page.evaluate(([stage, group]) => [stage.getBoundingClientRect().bottom, group.getBoundingClientRect().top], handles);
	expect(groupTop).toBeGreaterThan(stageBottom);
	await devicesGroup.getByRole('radio', { name: 'Rudern' }).click();
	await expect(sheet.getByRole('img', { name: 'Rudern: Strichzeichnung, Bild 1 von 2' }).locator(SHOWN)).toBeVisible();
	await expect(sheet.locator('figure.media')).toHaveAttribute('data-media', 'cardio-rudern');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	sheet = await openHelp(page, 'testdehnung', 'Testdehnung ohne Bild');
	await expect(sheet.getByRole('img', { name: 'Noch kein Bild für diese Übung' })).toBeVisible();
	await expect(sheet.locator('.stage')).toHaveCount(0);
	await expect(sheet.locator('.credit')).toHaveCount(0);
});

test('Katalog 3: Everkinetic-Bildfolge, geteilter Ordner mit Hinweis, frühere Lücke mit eigener Zeichnung', async ({ page }) => {
	await mockApi(page);
	await login(page);
	let sheet = await openHelp(page, 'bizeps-curls (langhantel)', 'Bizeps-Curls (Langhantel)');
	await expect(sheet.getByRole('img', { name: 'Bizeps-Curls (Langhantel): Strichzeichnung, Ausgangsstellung' }).locator(SHOWN)).toBeVisible();
	await expect(sheet.getByRole('radiogroup', { name: 'Bild der Bildfolge' }).getByRole('radio')).toHaveCount(2);
	await expect(sheet.locator('.credit')).toHaveText('Bild: Greg Priday (Everkinetic) · CC BY-SA 4.0 · Farben geändert');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	// Band-Übung mit dem Bild der Kurzhantel-Variante aus Teil 1: Hinweis zur Abweichung, Datei aus dem Ordner ar
	sheet = await openHelp(page, 'außenrotation (band)', 'Außenrotation (Band)');
	await expect(sheet.locator('figure.media')).toHaveAttribute('data-media', 'ar');
	await expect(sheet.locator('.similar')).toHaveText('Abgebildet mit Kurzhantel statt mit Band.');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	// Seit 18. 12. 2026 mit eigener KI-Zeichnung (Band am Türanker, vom Hilfetext gedeckt)
	sheet = await openHelp(page, 'brustdrücken (band)', 'Brustdrücken (Band)');
	await expect(sheet.locator('figure.media')).toHaveAttribute('data-media', 'ba_druck');
	await expect(sheet.locator('.similar')).toHaveCount(0);
});

test('Eigene KI-Zeichnungen (18. und 30. 12. 2026): Bildfolge, Kurz-Nachweis ohne fremden Urheber, Quelle auf der Nachweis-Seite', async ({ page }) => {
	await mockApi(page);
	await login(page);
	const sheet = await openHelp(page, 'turkish get-up', 'Turkish Get-up (Kettlebell)');
	await expect(sheet.locator('figure.media')).toHaveAttribute('data-media', 'kt_getup');
	await expect(sheet.getByRole('img', { name: 'Turkish Get-up (Kettlebell): Strichzeichnung, Ausgangsstellung' }).locator(SHOWN)).toBeVisible();
	await expect(sheet.locator('.similar')).toHaveText('Zeigt nur Anfang und Ende; dazwischen über den Ellbogen zum Sitzen, Bein durchfädeln, Kniestand.');
	await expect(sheet.locator('.credit')).toHaveText('Bild: Valo, KI-erzeugt · CC BY-SA 4.0 · nachbearbeitet');
	await sheet.getByText('Bildnachweis', { exact: true }).click();
	await expect(sheet.locator('.credits')).toContainText('„Turkish Get-up“: eigene Zeichnung der App, KI-erzeugt, CC BY-SA 4.0. Vorlage für den Zeichenstil: Everkinetic (Greg Priday)');
	await expect(sheet.locator('.credits').getByRole('link', { name: 'Quelle' })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	await page.goto('/einstellungen/bildnachweise');
	await expect(page.locator('ul.sources')).toContainText('Eigene Zeichnungen der App');
	await expect(page.locator('#m-eg_superman')).toContainText('Bild 2: „Superman“ (Endstellung), eigene Zeichnung der App, KI-erzeugt, CC BY-SA 4.0');
	await expect(page.locator('.gaps')).toHaveCount(0);
	await expect(page.locator('#m-dh_ge')).toContainText('„Gesäß-Dehnung in Rückenlage“ (Einzelbild), eigene Zeichnung der App, KI-erzeugt, CC BY-SA 4.0');
	for (const [id, title] of [['lz', 'Latzug eng'], ['eg_klimmzug', 'Klimmzüge'], ['kb_crossover', 'Crossover (Kabel)'], ['kb_crunch', 'Crunch kniend (Kabel)']]) {
		await expect(page.locator(`#m-${id}`)).toContainText(`Bild 2: „${title}“ (Endstellung), eigene Zeichnung der App, KI-erzeugt, CC BY-SA 4.0`);
	}
	await expect(page.locator('#m-eg_trizeps')).toContainText('Bild 2: „Trizepsstrecken an der Tischkante“ (Endstellung), eigene Zeichnung der App, KI-erzeugt, CC BY-SA 4.0');
});

test('Lücken geschlossen (16. 12. 2026): Brustpresse genau, Rückenstrecker, Beinbeuger-Dehnung und Bauchmaschine ähnlich mit Hinweis', async ({ page }) => {
	await mockApi(page);
	await login(page);
	const cases = [
		['brustpresse maschine', 'Brustpresse Maschine, neutraler Griff', 'br', 'Einzelbild', null],
		['rückenstrecker-maschine', 'Rückenstrecker-Maschine', 'rsm', 'Einzelbild', 'Abgebildet an der Rückenstrecker-Bank (45°) statt an der sitzenden Maschine.'],
		['beinbeuger-dehnung', 'Beinbeuger-Dehnung im Sitzen', 'dh_bb', 'Einzelbild', 'Abgebildet mit beiden Beinen gestreckt; das Bild zeigt nur den aufrechten Sitz vor dem Neigen.'],
		['crunch (maschine)', 'Crunch (Maschine)', 'ma_bauch', 'Ausgangsstellung', 'Abgebildet sitzend am Kabelzug statt an der Bauchmaschine.']
	];
	for (const [query, name, dir, label, note] of cases) {
		const sheet = await openHelp(page, query, name);
		await expect(sheet.locator('figure.media')).toHaveAttribute('data-media', dir);
		await expect(sheet.getByRole('img', { name: `${name}: Strichzeichnung, ${label}` }).locator(SHOWN)).toBeVisible();
		await expect(sheet.locator('.credit')).toBeVisible();
		if (note) await expect(sheet.locator('.similar')).toHaveText(note);
		else await expect(sheet.locator('.similar')).toHaveCount(0);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toBeHidden();
	}
});

test('Ohne Service Worker werden Bilder nicht vorab geladen: Startseite und Einheit-Liste ohne /media/-Anfragen', async ({ page }) => {
	const requests = [];
	page.on('request', (r) => requests.push(r.url()));
	await mockApi(page);
	await login(page);
	await page.goto('/verlauf?tab=einheiten');
	await page.goto('/einstellungen');
	expect(requests.filter((u) => u.includes('/media/'))).toEqual([]);
});

test('Übungsbild ohne Netz und ohne Cache: Hinweis statt leerer Fläche', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.route('**/media/**', (r) => r.abort('internetdisconnected'));
	const sheet = await openHelp(page, 'hüftheben', 'Hüftheben am Boden (Glute Bridge)');
	const hint = sheet.getByText('Bild noch nicht geladen – es braucht einmal Netz.');
	await expect(hint).toBeVisible();
	await expect(sheet.locator('.credit')).toBeVisible();
	// Für Screenreader: keine angekündigte Zeichnung, der Hinweis ist erreichbar (nicht in einer Rolle img)
	await expect(sheet.getByRole('img', { name: /Strichzeichnung/ })).toHaveCount(0);
	expect(await hint.evaluate((el) => !!el.closest('[role=img]'))).toBe(false);
	// Fläche niedrig wie der Platzhalter, Bildfolge erst mit einem geladenen Bild
	expect((await sheet.locator('.stage').boundingBox()).height).toBeLessThan(140);
	await expect(sheet.getByRole('radiogroup', { name: 'Bild der Bildfolge' })).toHaveCount(0);
	// Wieder Netz: das Bild kommt ohne Schließen des Sheets
	await page.unroute('**/media/**');
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect(sheet.getByRole('img', { name: 'Hüftheben am Boden (Glute Bridge): Strichzeichnung, Bild 1 von 3' }).locator(SHOWN)).toBeVisible();
	await expect(sheet.getByRole('radiogroup', { name: 'Bild der Bildfolge' })).toBeVisible();
});

test('L-E36: bei „Bewegung reduzieren“ steht Bild 1 mit „Abspielen“; Tipp auf das Bild hält an', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await mockApi(page);
	await login(page);
	const sheet = await openHelp(page, 'hüftheben', 'Hüftheben am Boden (Glute Bridge)');
	const play = sheet.getByRole('button', { name: 'Abspielen: Bildfolge' });
	await expect(play).toBeVisible();
	const box = await play.boundingBox();
	expect(box.height).toBeGreaterThanOrEqual(44);
	await page.waitForTimeout(1500);
	await expect(sheet.getByRole('img', { name: /Bild 1 von 3/ })).toBeVisible();
	// von Hand starten, dann mit einem Tipp auf das Bild anhalten
	await play.click();
	await expect(sheet.getByRole('img', { name: /Bild 2 von 3/ })).toBeVisible({ timeout: 4000 });
	await sheet.locator('.stage').click();
	await expect(sheet.getByRole('button', { name: 'Abspielen: Bildfolge' })).toBeVisible();
	const shown = await sheet.locator('.stage').getAttribute('aria-label');
	await page.waitForTimeout(1500);
	await expect(sheet.locator('.stage')).toHaveAttribute('aria-label', shown);
});
