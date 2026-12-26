import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, startEditing } from '../helpers/mock-api.js';

// Nachprüfung R2: Umbrüche, Größenverhältnisse und Überläufe der Überschriften und Bausteine bei 360 und 390 px,
// Rand der shadcn-Karte, Tastaturbedienung des Segments.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

const TEXT = '.tl-page-title, .tl-section-title, .tl-card-title, .tl-seg > button, .kpi .k';

/** Wörter, die ohne Trennstelle (weiches Trennzeichen, Nullbreite, Bindestrich, Schrägstrich) über zwei Zeilen laufen. */
const brokenWords = (page, sel = TEXT) => page.evaluate((sel) => {
	const out = [];
	for (const el of document.querySelectorAll(sel)) {
		if (!el.offsetParent) continue;
		const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode(); n; n = walk.nextNode()) {
			for (const m of n.data.matchAll(/\S+/g)) {
				if (/[­​/-]/.test(m[0])) continue;
				const r = document.createRange();
				r.setStart(n, m.index);
				r.setEnd(n, m.index + m[0].length);
				if (new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) out.push(m[0]);
			}
		}
	}
	return out;
}, sel);
/** Elemente, deren Inhalt breiter ist als sie selbst (Text ragt in den Nachbarn). */
const overflowing = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)]
	.filter((el) => el.offsetParent && el.scrollWidth > el.clientWidth + 0.5)
	.map((el) => `${el.textContent.trim()} ${el.scrollWidth}/${el.clientWidth}`), sel);
const px = (loc, prop = 'fontSize') => loc.evaluate((el, prop) => parseFloat(getComputedStyle(el)[prop]), prop);
const settle = (page) => page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));

for (const width of [360, 390]) {
	test(`Überschriften und Bausteine bei ${width} px: kein Wort ohne Trennstelle umbrochen, nichts ragt über, Seitentitel ≥ 1,25 × Abschnitt`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		const sub = ['/einstellungen/training', '/plan/uebungen', '/plan/aktualisieren', '/einheiten/bearbeiten?neu'];
		for (const url of ['/', '/plan', '/verlauf', '/verlauf?tab=einheiten', '/koerper', '/einstellungen', ...sub]) {
			await page.goto(url);
			await expect(page.locator('h1').first()).toBeVisible();
			await settle(page);
			expect(await brokenWords(page), url).toEqual([]);
			expect(await overflowing(page, '.kpi .k, .tl-seg > button, nav.tabbar a'), url).toEqual([]);
			// Seitentitel ≥ 1,25 × Abschnittstitel, gegen die gemessene Größe (Titeltreppe, Verschlanken N3/N4)
			const section = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--section-title-size')));
			expect(section, url).toBeGreaterThan(0);
			expect(await px(page.locator('.tl-page-title')), url).toBeGreaterThanOrEqual(1.25 * section);
			// Tab-Beschriftung ab 360 px mindestens 10,3 px (Konzept 7)
			if (await page.locator('nav.tabbar').count()) expect(await px(page.locator('nav.tabbar a').first()), url).toBeGreaterThanOrEqual(10.3);
		}
		// Abschnittstitel daneben: das Verhältnis gilt gegen die tatsächliche Größe, nicht gegen eine Konstante
		await page.goto('/plan');
		await expect(page.locator('.tl-section-title').first()).toBeVisible();
		expect(await px(page.locator('.tl-page-title'))).toBeGreaterThanOrEqual(1.25 * await px(page.locator('.tl-section-title').first()));

		// Sheet „Einschränkung“ (Segmente Seite/Art/Belastung) und die Cardio-Segmente beim Nachtragen
		await page.goto('/einstellungen/training');
		await page.getByRole('button', { name: 'Einschränkung hinzufügen' }).click();
		const sheet = page.getByRole('dialog', { name: 'Einschränkung' });
		// neu ohne Vorbelegung (Konzept Einfach 3.7): Seite und Art erscheinen erst mit dem Bereich
		await sheet.getByRole('radio', { name: 'Schulter' }).click();
		await expect(sheet.getByRole('radio', { name: 'Links' })).toBeVisible();
		await settle(page);
		expect(await brokenWords(page, '[role=dialog] .tl-seg > button')).toEqual([]);
		expect(await overflowing(page, '[role=dialog] .tl-seg > button')).toEqual([]);
		await page.keyboard.press('Escape');

		await page.goto('/einheiten/bearbeiten?neu');
		await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
		await page.getByRole('button', { name: 'Weiter' }).click();
		await expect(page.getByRole('radiogroup', { name: 'Art Ausdauer-Teil 1' })).toBeVisible();
		await settle(page);
		expect(await brokenWords(page)).toEqual([]);
		expect(await overflowing(page, '.tl-seg > button')).toEqual([]);
	});
}

for (const width of [360, 390]) {
	test(`Titeltreppe bei ${width} px: Seitentitel 24 px, Abschnitt 18 px mit freiem Icon, ohne Kachel und Linie, 24 px Abstand`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		// Einstellungen haben seit E2 neu keine Abschnittstitel mehr, nur Gruppen (Verschlanken N14, unten geprüft)
		for (const url of ['/plan', '/einstellungen/training']) {
			await page.goto(url);
			await expect(page.locator('.tl-section-title').first()).toBeVisible();
			await settle(page);
			expect(await px(page.locator('.tl-page-title')), url).toBe(24);
			const title = page.locator('.tl-section-title').first();
			expect(await px(title), url).toBe(18);
			expect(await title.evaluate((el) => getComputedStyle(el).borderBottomStyle), url).toBe('solid');
			expect(await px(title, 'borderBottomWidth'), url).toBe(0);
			expect(await title.evaluate((el) => getComputedStyle(el, '::after').width), url).toBe('0px');
			const tile = title.locator('.tl-section-tile');
			expect(await tile.evaluate((el) => getComputedStyle(el).backgroundColor), url).toBe('rgba(0, 0, 0, 0)');
			expect(await px(tile, 'width'), url).toBe(20);
			// Icon in der Icon-Farbe (--icon), verglichen mit einem Fühler in derselben Farbe
			expect(await tile.evaluate((el) => {
				const probe = document.createElement('span');
				probe.style.color = 'var(--icon)';
				document.body.append(probe);
				const want = getComputedStyle(probe).color;
				probe.remove();
				return getComputedStyle(el).color === want;
			}), url).toBe(true);
			// eine Zeile Titel: höchstens Schriftgröße × Zeilenhöhe plus Rundung
			expect((await title.boundingBox()).height, url).toBeLessThanOrEqual(24);
		}
		// Abstand zwischen Abschnitten 24 px, Titel → Inhalt 8 px
		await page.goto('/plan');
		const sec = page.locator('main section').nth(1);
		expect(await px(sec, 'marginTop')).toBe(24);
		const head = page.locator('.tl-section-head').first();
		expect(await px(head, 'marginBottom')).toBe(8);
		// Einstellungen (E2 neu, N14): Gruppen als Stufe 3 (12 px versal), 24 px zwischen den Gruppen, 8 px zur Liste
		await page.goto('/einstellungen');
		const groups = page.locator('main h2.tl-group-label');
		await expect(groups).toHaveText(['Über dich', 'In der App', 'Konto']); // Trainingsprofil als Karte „Dein Training“ darüber (Refresh 8. 12. 2026)
		await expect(page.locator('main .profcard')).toContainText('Dein Training');
		expect(await px(groups.nth(1))).toBe(12);
		expect(await groups.nth(1).evaluate((el) => getComputedStyle(el).textTransform)).toBe('uppercase');
		expect(await px(groups.nth(1), 'marginTop')).toBe(24);
		expect(await px(groups.nth(1), 'marginBottom')).toBe(8);
		await expect(page.locator('main .tl-section-title')).toHaveCount(0);
	});
}

test('Plan aktualisieren: Anzahl der Vorschläge als eigene Zeile unter dem Kartentitel, nie „·“ am Zeilenanfang', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 844 });
	const p = presetRoutines({ phase: 'b' });
	p.user.coach = { v: 1, missing: ['lz'] };
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/plan/aktualisieren');
	const head = page.getByRole('region', { name: 'Ganzkörper · Kraft', exact: true }).getByRole('heading');
	// Anzahl offen (seit U5 kommt S25 „Lücke im Plan-Check“ dazu); Screenreader hören den Trennpunkt weiter
	await expect(head).toHaveText(/^Ganzkörper · Kraft · \d+ Vorschläge?$/);
	const count = head.locator('small');
	await expect(count).toBeVisible();
	// sichtbar nur die Anzahl, der Trennpunkt steht visuell verborgen davor
	expect(await count.evaluate((el) => [...el.childNodes].filter((n) => !n.classList?.contains('sr-only')).map((n) => n.textContent).join('').trim())).toMatch(/^\d+ Vorschläge?$/);
	expect(await count.locator('.sr-only').evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
	// die Anzahl beginnt links unter dem Titel
	const [h, c] = [await head.boundingBox(), await count.boundingBox()];
	expect(Math.abs(c.x - h.x)).toBeLessThan(1);
});

test('Tab-Leiste bei 360 px: vier gleich breite Tabs, „Einstellungen“ etwas breiter; eine breitere Beschriftung bekommt Platz, statt überzuragen', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 844 });
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/');
	const tabs = page.locator('nav.tabbar a');
	await expect(tabs).toHaveCount(5);
	await settle(page);
	const widths = () => tabs.evaluateAll((els) => els.map((a) => a.getBoundingClientRect().width));
	const normal = await widths();
	const four = normal.slice(0, 4);
	expect(Math.max(...four) - Math.min(...four)).toBeLessThan(0.5);
	expect(normal[4] / four[0]).toBeGreaterThan(1.1);
	expect(normal[4] / four[0]).toBeLessThan(1.2);
	// breitere Glyphen nachgestellt (wie in einer CI ohne Subpixel-Positionierung oder mit Ersatzschrift)
	await page.addStyleTag({ content: 'nav.tabbar a { letter-spacing: 0.1em !important; }' });
	await settle(page);
	expect(await overflowing(page, 'nav.tabbar a')).toEqual([]);
	const wide = await widths();
	expect(wide.at(-1)).toBeGreaterThan(Math.max(...normal));
	expect(wide.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(360);
});

test('Karten: die shadcn-Karte hat in Studio einen Rand von 1 px, die Heute-Karte ihren 2-px-Akzentrand', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines({ notify: { plan: [{ day: new Date().getDay(), time: '23:59', kind: 'kraft' }] } }) });
	await login(page);
	const week = page.locator('[data-slot=card].week');
	await expect(week).toBeVisible();
	expect(await week.evaluate((el) => { const s = getComputedStyle(el); return [s.borderTopWidth, s.borderTopStyle, s.borderBottomWidth]; })).toEqual(['1px', 'solid', '1px']);
	const hero = page.locator('.today-card');
	await expect(hero).toBeVisible();
	expect(await px(hero, 'borderTopWidth')).toBe(2);
	// „Heute“ steht nur einmal als Wort im Titel der Karte: Uhrzeit als Überzeile, Titel = Routinenname
	await expect(hero.locator('.tl-eyebrow')).toHaveText('Heute · 23:59'); // spät am Tag stünde „geplant“ davor (G-W23)
	await expect(hero.getByRole('heading', { level: 3 })).toHaveText('Ganzkörper · Kraft');
	await expect(hero.getByText('Heute geplant')).toHaveCount(0);
});

test('Segment: Pfeiltasten wählen und fokussieren das nächste Feld, nur das gewählte ist per Tab erreichbar, Abwählen mit deselect', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen/training#q-goal');
	// numerische Schlüssel (1–3) im Gewichts-Segment der Ziele; seit E2 neu Chips mit Gewicht 2, „Gewichten“ aufklappbar
	await page.getByRole('button', { name: 'Gesundheit' }).click();
	await page.locator('details.weigh > summary').click();
	const goal = page.getByRole('radiogroup', { name: 'Gesundheit' });
	const radios = goal.getByRole('radio');
	await expect(radios).toHaveCount(3);
	await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
	expect(await radios.evaluateAll((els) => els.map((el) => el.tabIndex))).toEqual([-1, 0, -1]);
	await radios.nth(1).focus();
	await page.keyboard.press('ArrowRight');
	await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'true');
	await expect(radios.nth(2)).toBeFocused();
	expect(await radios.evaluateAll((els) => els.map((el) => el.tabIndex))).toEqual([-1, -1, 0]);
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft'); // läuft am Anfang ans Ende
	await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'true');
	await expect(radios.nth(2)).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(radios.nth(0)).toBeFocused();
	await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');

	// Tab springt vom gewählten Feld aus der Gruppe heraus, nicht ins Nachbarfeld
	await radios.nth(1).click();
	await radios.nth(1).focus();
	await page.keyboard.press('Tab');
	expect(await page.evaluate(() => document.activeElement.closest('[role=radiogroup]')?.getAttribute('aria-labelledby'))).not.toBe(await goal.getAttribute('aria-labelledby'));

	// leerer Schlüssel und Abwählen: zweiter Klick auf das gewählte Feld wählt ab (Trainingsprofil)
	await page.locator('#q-day > summary').click();
	const work = page.getByRole('radiogroup', { name: 'Arbeit' });
	await work.getByRole('radio', { name: 'Gemischt' }).click();
	await expect(work.getByRole('radio', { name: 'Gemischt' })).toHaveAttribute('aria-checked', 'true');
	await work.getByRole('radio', { name: 'Gemischt' }).click();
	await expect(work.getByRole('radio', { checked: true })).toHaveCount(0);
	// ohne Auswahl ist das erste Feld per Tab erreichbar, die Pfeiltaste wählt von dort aus
	expect(await work.getByRole('radio').evaluateAll((els) => els.map((el) => el.tabIndex))).toEqual([0, -1, -1, -1]);
	await work.getByRole('radio', { name: 'Sitzend' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(work.getByRole('radio', { name: 'Gemischt' })).toHaveAttribute('aria-checked', 'true');
	await expect(work.getByRole('radio', { name: 'Gemischt' })).toBeFocused();
});

/** Zeilen, über die `text` im ersten Treffer von `sel` mit diesem Text läuft (1 = nicht umbrochen, -1 = nicht gefunden). */
const linesOf = (page, sel, text) => page.evaluate(([sel, text]) => {
	const el = [...document.querySelectorAll(sel)].find((x) => x.textContent.replace(/\s/g, ' ').includes(text));
	if (!el) return -1;
	const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
	let all = '', nodes = [];
	for (let n = walk.nextNode(); n; n = walk.nextNode()) { nodes.push([n, all.length]); all += n.data; }
	const at = all.replace(/\s/g, ' ').indexOf(text);
	if (at < 0) return -1;
	const pos = (i) => { const [n, o] = nodes.findLast(([, o]) => o <= i); return [n, i - o]; };
	const r = document.createRange();
	r.setStart(...pos(at));
	r.setEnd(...pos(at + text.length - 1));
	r.setEnd(r.endContainer, r.endOffset + 1);
	return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
}, [sel, text]);

test('Nachprüfung E1 bei 360 px: Wochentabelle passt, Zahl und Einheit bleiben zusammen, „in Reserve“ bricht nicht', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 844 });
	const day = 864e5;
	// fünf Wochen mit je zwei langen Einheiten: Last vierstellig, Ausdauer mit Soll
	const list = [];
	// die beiden der laufenden Woche wenige Sekunden zurück: „2 Tage“ bzw. „1 h“ lägen montags oder kurz nach 0 Uhr in der Vorwoche
	const at = (w, d) => (w === 0 ? Date.now() - (d + 1) * 1000 : Date.now() - (w * 7 + d) * day - 3600e3);
	for (let w = 0; w < 5; w++) for (const d of [0, 2]) list.push({
		started: new Date(at(w, d)).toISOString(), title: 'Ganzkörper · Kraft', sets_planned: 14, duration_min: 95, rpe: 7,
		sets: [{ key: 'bp', kg: 60, reps: 12, rpe: 6 }, { key: 'bp', kg: 60, reps: 12, rpe: 8 }, { key: 'bp', kg: 60, reps: 10, rpe: 10, failure: true }],
		cardio: [{ phase: 'aufwaermen', role: 'warm', minutes: 10 }, { minutes: 20 }]
	});
	await mockApi(page, { preset: { ...presetRoutines(), ...presetSessions(list) } });
	await login(page);

	await page.goto('/verlauf');
	await page.locator('#wochen > summary').click(); // Wochen im Detail als Akkordeon (V17 b)
	const wrap = page.locator('#wochen .tablewrap');
	await expect(wrap.locator('tbody tr').first()).toBeVisible();
	await settle(page);
	const [sw, cw] = await wrap.evaluate((el) => [el.scrollWidth, el.clientWidth]);
	expect(sw).toBeLessThanOrEqual(cw); // „Last“ nicht abgeschnitten, kein inneres Scrollen
	expect(await brokenWords(page, '#wochen .tablewrap th')).toEqual([]);
	expect(await linesOf(page, '#wochen .tablewrap thead', 'Ausdauer')).toBe(1);
	// Kennzahlenzeile (N13): „Ausdauer 60 min“ (je Einheit 10 min Aufwärmen + 20 min), Zahl und Einheit zusammen
	await expect(page.locator('.now .tl-kpi-item', { hasText: 'Ausdauer' }).locator('.tl-kpi-value')).toHaveText('60\u00a0min');
	// Wert und Einheit in einer Zeile (verschiedene Schriftgrößen: Höhe statt Zeilenzählung)
	expect((await page.locator('.now .tl-kpi-item', { hasText: 'Ausdauer' }).locator('.tl-kpi-value').boundingBox()).height).toBeLessThan(30);
	// L-T26: WHO-Hinweis in der Info-Blase; „Warum N min?“ und der Satz darin brechen nicht zwischen Zahl und Einheit
	expect(await linesOf(page, '.now .wmore', 'min?')).toBe(1);
	await page.locator('.now .wmore button').click();
	expect(await linesOf(page, '#who-why', 'Die WHO empfiehlt 150 min.')).toBe(1);

	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.list li').first()).toContainText('Ausdauer 30 min');
	await settle(page);
	expect(await linesOf(page, '.list li', 'Ausdauer 30 min')).toBe(1);

	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	// seit L-E24 Satz-Kacheln wie in der Einheit
	const no = page.locator('.tiles .tile');
	await expect(no.first()).toContainText('4+ in Reserve');
	await settle(page);
	expect(await overflowing(page, '.tiles .tile, .tiles .tile small')).toEqual([]);
	expect(await linesOf(page, '.tiles .tile small', 'in Reserve')).toBe(1);
	// alle Satzknöpfe mit Reserve oder Versagen gleich hoch
	const hs = await no.evaluateAll((els) => els.filter((el) => el.querySelector('small')).map((el) => Math.round(el.getBoundingClientRect().height)));
	expect(new Set(hs).size, hs.join('/')).toBe(1);
});

/** Zahl mit Einheit („104 kcal“, „2 min“, „3,8 MET“) bzw. MET-Bereich („(3,5–4,8)“), die über zwei Zeilen laufen. */
const splitUnits = (page, sel) => page.evaluate((sel) => {
	const out = [];
	for (const el of document.querySelectorAll(sel)) {
		const nodes = [];
		let text = '';
		const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode(); n; n = walk.nextNode()) { nodes.push([n, text.length]); text += n.data; }
		const at = (i) => { let k = nodes.length - 1; while (k > 0 && nodes[k][1] > i) k--; return [nodes[k][0], i - nodes[k][1]]; };
		for (const m of text.matchAll(/\([\d,]+–[\d,]+\)|\d[\d,   ]*\s(?:min|MET|kcal)/g)) {
			const r = document.createRange();
			r.setStart(...at(m.index));
			const [end, off] = at(m.index + m[0].length - 1);
			r.setEnd(end, off + 1);
			if (new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) out.push(m[0]);
		}
	}
	return out;
}, sel);

for (const width of [360, 390]) {
	test(`Energie beim Bearbeiten bei ${width} px: Zahl und Einheit bzw. MET-Bereich bleiben in einer Zeile`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const db = await mockApi(page, { preset: {
			sessions: [{ id: 's1', kind: 'ausdauer', phase: '', started: new Date(Date.now() - 60e3).toISOString(), duration_min: 40, shoulder: 0, rpe: 4, sets_planned: 0, client_id: 'c1' }],
			set_logs: [],
			cardio_logs: [
				{ id: 'c1', session: 's1', phase: 'ausdauer', role: 'main', device: 'laufband_gehen', minutes: 30 },
				{ id: 'c2', session: 's1', phase: 'ausdauer', role: 'main', device: 'rudern', minutes: 8 }
			]
		} });
		db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90 };
		await login(page);
		await page.goto('/einheiten/bearbeiten?id=s1');
		await startEditing(page);
		const box = page.locator('.energy');
		await box.getByText('Wie wird gerechnet?').click(); // Teile stehen seit V13 im Akkordeon
		await expect(box).toContainText('Ausdauer · 30 min · 3,8 MET (3,5–4,8)');
		await expect(box).toContainText('Vorbereitung und Übergänge · 2 min · 2,8 MET');
		await settle(page);
		expect(await splitUnits(page, '.eparts li')).toEqual([]);
		expect(await overflowing(page, '.eparts li')).toEqual([]);
	});
}

for (const width of [360, 390]) {
	test(`Routineneditor bei ${width} px: der Name steht ganz im Feld, der Stift weicht statt ihn abzuschneiden (Review E9)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		await page.goto('/plan/routine?id=own_gk');
		const name = page.getByLabel('Name der Routine');
		await expect(name).toHaveValue('Ganzkörper · Kraft');
		await settle(page);
		expect(await overflowing(page, '.ename')).toEqual([]);
		// sichtbar ist der Stift nur, wenn er ganz in die Zeile neben den Namen passt
		const fits = await page.evaluate(() => {
			const w = document.querySelector('.enamew').getBoundingClientRect();
			const p = document.querySelector('.enamew .epen').getBoundingClientRect();
			return p.top >= w.bottom || (p.right <= w.right + 0.5 && p.bottom <= w.bottom + 0.5);
		});
		expect(fits).toBe(true);
		// ein kurzer Name: Stift direkt daneben
		await name.fill('Kraft B');
		await name.blur();
		await settle(page);
		const near = await page.evaluate(() => {
			const i = document.querySelector('.ename').getBoundingClientRect();
			const p = document.querySelector('.enamew .epen').getBoundingClientRect();
			const w = document.querySelector('.enamew').getBoundingClientRect();
			return p.bottom <= w.bottom && p.left >= i.right - 1 && p.left - i.right < 12;
		});
		expect(near).toBe(true);
	});
}

// Korrektur B5: Routinenname in der Kopfleiste und Schritt-Titel in der Übersicht der Einheit stehen ganz da
// (höchstens zwei Zeilen statt „…“); auch der Supersatz-Titel mit beiden Übungen.
for (const width of [360, 390]) {
	test(`Einheit bei ${width} px: Kopfleiste und Übersicht ohne abgeschnittene Titel`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		// über den Tab „Plan“: Start zeigt „Starten“ nur am Trainingstag (sonst hinge der Test vom Wochentag ab)
		await page.goto('/plan');
		await page.getByRole('button', { name: 'Starten: Ganzkörper · Kraft', exact: true }).first().click();
		const title = page.locator('.bar .ttl .rn');
		await expect(title).toHaveText('Ganzkörper · Kraft');
		await settle(page);
		const clipped = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)]
			.filter((el) => el.offsetParent && (el.scrollWidth > el.clientWidth + 0.5 || el.scrollHeight > el.clientHeight + 0.5))
			.map((el) => `${el.textContent.trim()} ${el.scrollWidth}/${el.clientWidth} ${el.scrollHeight}/${el.clientHeight}`), sel);
		expect(await clipped('.bar .ttl .rn')).toEqual([]);
		// Landkarte 19. 12. 2026: mit der Pille „Kein Netz“ bleibt der Name einzeilig (Kopf springt nicht)
		const lines = () => title.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
		expect(await lines()).toBe(1);
		await page.context().setOffline(true);
		await expect(page.locator('header.bar').getByRole('button', { name: 'Kein Netz' })).toBeVisible();
		expect(await lines()).toBe(1);
		expect(await clipped('.bar .ttl .rn')).toEqual([]);
		await page.context().setOffline(false);
		await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
		const ov = page.getByRole('dialog', { name: 'Übersicht' });
		await expect(ov.locator('.ovtxt b', { hasText: ' + ' }).first()).toBeVisible();
		await page.waitForTimeout(600); // Sheet eingeblendet
		expect(await clipped('[role=dialog] .ovtxt b')).toEqual([]);
	});
}
