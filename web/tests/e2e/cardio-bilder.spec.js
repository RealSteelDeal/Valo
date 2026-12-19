import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining, goToStep, presetRoutines, actGroup, chooseAct, startEditing } from '../helpers/mock-api.js';
import { ACTIVITIES } from '../../src/lib/cardio.js';
import { iconOf } from '../../src/lib/activityIcons.js';

// Cardio-Bilder: Vorschaubild des gewählten Geräts auf der Timer-Karte, Piktogramme in der Aktivitätswahl.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

// seit der ruhigen Einheit (18. 12. 2026) im Titel des Schritts; die Gerät-Kacheln tragen eigene, verdeckte Bilder
const thumb = (page) => page.locator('section.step .thead .thumb');
// Titel der Aufwärm-Karte = Name der Katalogübung „warm“
const WARM = 'Crosstrainer, Rad oder Laufband, locker';

async function startKraft(page) {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	// Liste statt Einzelwert: wartet, bis die Einheit die Startseite ersetzt hat (die Adresse wechselt beim Seitenübergang
	// einen Frame vor dem Inhalt), und verlangt dann genau ein h2
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Aufwärmen']);
	await expect(page.getByText('Welches Gerät?')).toBeVisible();
}

// Farbe eines Elements als Zahlen (rgb/oklch über ein Canvas aufgelöst), zum Vergleich mit --foreground
const rgbOf = (loc, prop = 'color') => loc.evaluate((el, prop) => {
	const c = document.createElement('canvas').getContext('2d');
	c.fillStyle = getComputedStyle(el)[prop];
	c.fillRect(0, 0, 1, 1);
	return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
}, prop);

// WCAG-Kontrast zweier sRGB-Farben (0–255)
const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const scheme of ['light', 'dark']) {
	test(`Timer-Karte: Vorschaubild des gewählten Geräts in der Textfarbe, öffnet die Anleitung mit diesem Gerät (${scheme === 'light' ? 'hell' : 'dunkel'})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await startKraft(page);
		await chooseAct(page, 'Aufwärmen', 'Rad');
		const t = thumb(page);
		await expect(t).toHaveAttribute('data-state', 'bild');
		await expect(t).toHaveAttribute('data-thumb', 'rad');
		const btn = page.getByRole('button', { name: `Anleitung: ${WARM} – Rad: Strichzeichnung – Abgebildet ist ein Indoor-Rad, kein Ergometer.` });
		await expect(btn).toBeVisible();
		// Die Zeichnung selbst (direktes Kind); das Info-Symbol in der Ecke liegt in .tap
		const svg = t.locator(':scope > svg');
		await expect(svg).toHaveAttribute('aria-hidden', 'true');
		// Linien in der Textfarbe (--foreground), Fläche --muted
		const fg = await page.evaluate(() => { const d = document.createElement('div'); d.style.color = 'var(--foreground)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
		expect(await svg.evaluate((el) => getComputedStyle(el).color)).toBe(fg);
		// Klein neben dem Titel: höchstens 56 px, Timer-Ring und Start bleiben sichtbar
		const box = await t.boundingBox();
		expect(box.width).toBeLessThanOrEqual(56);
		expect(box.height).toBeLessThanOrEqual(56);
		const head = await page.locator('section.step .it .head').boundingBox();
		expect(head.height).toBeLessThanOrEqual(60);
		await expect(page.locator('.dial')).toBeVisible();
		// Als Knopf erkennbar: Rahmen in --control-border mit ≥ 3 : 1 gegen die Karte und das Info-Symbol in der Ecke
		const border = await rgbOf(t, 'borderTopColor');
		expect(await t.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('1px');
		// der Ausdauer-Teil hat seit der ruhigen Einheit keine eigene Fläche: gegen den Seitenhintergrund
		expect(contrast(border, await rgbOf(page.locator('body'), 'backgroundColor'))).toBeGreaterThanOrEqual(3);
		const tap = t.locator('.tap');
		await expect(tap.locator('svg')).toBeVisible();
		await expect(tap).toHaveAttribute('aria-hidden', 'true');
		expect(contrast(await rgbOf(tap), await rgbOf(tap, 'backgroundColor'))).toBeGreaterThanOrEqual(3);
		await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
		// Wechsel des Geräts wechselt das Bild
		await chooseAct(page, 'Aufwärmen', 'Rudern');
		await expect(t).toHaveAttribute('data-thumb', 'rudern');
		await expect(t).toHaveAttribute('data-state', 'bild');
		// Antippen: Übungshilfe mit großem Bild des gewählten Geräts und Nachweis
		await page.getByRole('button', { name: `Anleitung: ${WARM} – Rudern: Strichzeichnung` }).click();
		const sheet = page.getByRole('dialog');
		await expect(sheet.getByRole('radiogroup', { name: 'Gerät im Bild' }).getByRole('radio', { name: 'Rudern' })).toHaveAttribute('aria-checked', 'true');
		await expect(sheet.locator('figure.media')).toHaveAttribute('data-media', 'cardio-rudern');
		await expect(sheet.locator('.credit')).toContainText('CC BY-SA 4.0');
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toBeHidden();
	});
}

test('Aktivitätswahl: je Aktivität ein Bild bzw. Piktogramm auf der Timer-Karte, Piktogramm im Abschluss, der Name bleibt der Name des Knopfs', async ({ page }) => {
	await startKraft(page);
	const radios = (await actGroup(page, 'Aufwärmen')).getByRole('radio');
	await expect(radios).toHaveCount(ACTIVITIES.length);
	for (const a of ACTIVITIES) {
		const r = (await actGroup(page, 'Aufwärmen')).getByRole('radio', { name: a.label, exact: true });
		// Text des Knopfs = Name (die Zeichnung trägt Nachweis-Metadaten, ist aber verdeckt)
		await expect(r).toHaveAccessibleName(a.label);
		await expect(r.locator(':scope > span:not(.thumb)')).toHaveText(a.label);
		// Ruhige Einheit (18. 12. 2026): Geräte mit Zeichnung zeigen sie klein (nur Schmuck), draußen das Piktogramm
		const img = r.locator('.thumb');
		if (await img.count()) {
			await expect(img).toHaveAttribute('aria-hidden', 'true');
			await expect(img).toHaveAttribute('data-thumb', a.key);
		} else {
			await expect(r.locator('svg.act-ico')).toHaveAttribute('data-icon', iconOf(a.key));
			await expect(r.locator('svg.act-ico')).toHaveAttribute('aria-hidden', 'true');
		}
	}
	await expect(radios.locator('.thumb')).toHaveCount(ACTIVITIES.filter((a) => !/draußen/.test(a.label)).length);
	await chooseAct(page, 'Aufwärmen', 'Crosstrainer');
	await endTraining(page);
	await page.locator('details.part').first().locator('summary').click();
	const fin = await actGroup(page, 'Aufwärmen');
	await expect(fin.getByRole('radio')).toHaveCount(ACTIVITIES.length);
	await expect(fin.locator('svg.act-ico')).toHaveCount(ACTIVITIES.length);
	await expect(fin.getByRole('radio', { name: 'Crosstrainer' })).toHaveAttribute('aria-checked', 'true');
});

test('Ohne Netz: Piktogramm statt Bild, Hinweis im Namen der Fläche; wieder online kommt das Bild', async ({ page }) => {
	// ohne Netz schon vor dem Start: die Gerät-Kacheln laden ihre Bilder sonst gleich mit
	await page.route('**/media/**', (r) => r.abort('internetdisconnected'));
	await startKraft(page);
	await chooseAct(page, 'Aufwärmen', 'Stepper');
	const t = thumb(page);
	await expect(t).toHaveAttribute('data-state', 'offline');
	await expect(t.locator('svg[data-icon=stepper]')).toBeVisible();
	await expect(page.getByRole('button', { name: `Anleitung: ${WARM} – Stepper: Piktogramm, Bild noch nicht geladen – es braucht einmal Netz.` })).toBeVisible();
	// Kein Status-Text auf der Karte (Ebene 1): der Hinweis steht nur im Namen und in der Übungshilfe
	await expect(page.locator('section.step').getByText('Bild noch nicht geladen', { exact: false })).toHaveCount(0);
	await page.unroute('**/media/**');
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect(t).toHaveAttribute('data-state', 'bild');
});

test('Draußen ohne Bild: Piktogramm ohne Knopf; Laufband aus dem Cache auch offline', async ({ page }) => {
	const preset = presetRoutines();
	const z2 = preset.templates.find((t) => t.id === 'own_gk').blocks.find((b) => b.id === 'cardio');
	Object.assign(z2, { name: 'Zone 2 · draußen' });
	z2.cardio = { role: 'main', zone2: true, activity: 'gehen', watts: 0, speed_kmh: 0, incline_pct: 0 };
	await mockApi(page, { preset });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Zone 2 · draußen');
	const step = page.locator('section.step');
	const pict = step.getByRole('img', { name: 'Gehen (draußen): Piktogramm' });
	await expect(pict).toBeVisible();
	await expect(pict).toHaveAttribute('data-state', 'piktogramm');
	await expect(step.getByRole('button', { name: /^Anleitung:/ })).toHaveCount(0);
	// Nicht antippbar sieht anders aus als der Knopf: kein Rahmen, kein Info-Symbol
	expect(await pict.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px');
	await expect(pict.locator('.tap')).toHaveCount(0);
	// Gerät aus der Vorgabe gesetzt: eine Zeile mit „Ändern“ statt der Auswahl (E8)
	await expect(step.getByRole('radiogroup', { name: /^Aktivität/ })).toHaveCount(0);
	// L-E18: nach jeder Wahl klappt die Liste zu, „Ändern“ öffnet sie wieder
	const change = () => step.getByRole('button', { name: /^(Aktivität ändern|Gerät ändern): Aktivität / }).click();
	const choose = async (name) => { await change(); await step.getByRole('radio', { name }).click(); };
	await step.getByRole('button', { name: /^(Aktivität ändern|Gerät ändern): Aktivität .*, Gehen \(draußen\)$/ }).click();
	await step.getByRole('radio', { name: 'Laufen (draußen)' }).click();
	await expect(step.getByRole('radiogroup', { name: /^Aktivität/ })).toHaveCount(0);
	await expect(step.getByRole('img', { name: 'Laufen (draußen): Piktogramm' }).locator('svg')).toHaveAttribute('data-icon', 'laufen');
	// Ein Studiogerät auf derselben Karte zeigt sein Bild; einmal geladen, bleibt es in der Sitzung ohne Netz
	await choose('Laufband gehen');
	await expect(thumb(page)).toHaveAttribute('data-state', 'bild');
	await choose('Gehen (draußen)');
	await page.route('**/media/**', (r) => r.abort('internetdisconnected'));
	await choose('Laufband gehen');
	await expect(thumb(page)).toHaveAttribute('data-state', 'bild');
});

test('Studio-Block mit gewähltem Draußen-Gerät: Piktogramm bleibt der Knopf zur Anleitung, sie öffnet ohne Gerät', async ({ page }) => {
	await startKraft(page);
	for (const name of ['Gehen (draußen)', 'Laufen (draußen)']) {
		await (await actGroup(page, 'Aufwärmen')).getByRole('radio', { name }).click();
		const btn = page.getByRole('button', { name: `Anleitung: ${WARM} – ${name}: Piktogramm` });
		await expect(btn).toBeVisible();
		await expect(btn).toHaveAttribute('data-state', 'piktogramm');
		await expect(btn.locator('.tap svg')).toBeVisible();
	}
	await page.getByRole('button', { name: /^Anleitung: / }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet).toContainText(WARM);
	// Kein Gerät vorausgewählt: das eigene Bild der Übung (Aufwärmen zeigt den Crosstrainer)
	await expect(sheet.getByRole('radiogroup', { name: 'Gerät im Bild' }).getByRole('radio', { name: 'Crosstrainer' })).toHaveAttribute('aria-checked', 'true');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
});

test('Bearbeiten: Piktogramm der gewählten Aktivität vor dem Auswahlfeld, Altwert „laufband“ wie Laufband', async ({ page }) => {
	const db = await mockApi(page, { preset: {
		sessions: [{ id: 's1', template: '', title: 'Alt', kind: 'ausdauer', phase: '', started: '2026-11-23T16:05:00.000Z', duration_min: 40, shoulder: 0, client_id: 'c1' }],
		set_logs: [],
		cardio_logs: [
			{ id: 'c1', session: 's1', phase: 'ausdauer', device: 'laufband', minutes: 20 },
			{ id: 'c2', session: 's1', phase: 'ausdauer', device: 'gemischt', minutes: 20 }
		]
	} });
	expect(db).toBeTruthy();
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	await startEditing(page);
	// Reihenfolge der Einträge legt die Seite fest: über den Wert suchen
	const sel = page.locator('.dsel').filter({ has: page.locator('select') });
	const lauf = sel.filter({ has: page.locator('option[value=laufband]') });
	const mixed = sel.filter({ has: page.locator('option[value=gemischt]') });
	await expect(lauf.locator('svg.act-ico')).toHaveAttribute('data-icon', 'laufband_gehen');
	await expect(mixed.locator('svg.act-ico')).toHaveAttribute('data-icon', 'lucide:heart-pulse');
	await expect(lauf.locator('select')).toHaveClass(/withicon/);
	const first = page.locator('.dsel').nth(0);
	await first.locator('select').selectOption('rudern');
	await expect(first.locator('svg.act-ico')).toHaveAttribute('data-icon', 'rudern');
	await first.locator('select').selectOption('');
	await expect(first.locator('svg.act-ico')).toHaveCount(0);
});

test('Routineneditor: Cardio-Block-Sheet zeigt je Aktivität ein Piktogramm', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await page.getByRole('article', { name: 'Block Aufwärmen', exact: true }).locator('.crow').click();
	const sheet = page.getByRole('dialog', { name: 'Cardio', exact: true });
	const group = sheet.getByRole('radiogroup', { name: 'Aktivität' });
	await expect(group.getByRole('radio')).toHaveCount(ACTIVITIES.length + 1);
	await expect(group.getByRole('radio', { name: 'Keine Vorgabe (zuletzt gewählt)' }).locator('svg.act-ico')).toHaveAttribute('data-icon', 'lucide:rotate-ccw');
	for (const a of ACTIVITIES) await expect(group.getByRole('radio', { name: a.label, exact: true }).locator('svg.act-ico')).toHaveAttribute('data-icon', iconOf(a.key));
});
