import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const gk = seed.templates.find((t) => t.key === 'gk');
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

const preset = {
	sessions: [
		{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: daysAgo(8), duration_min: 60, rpe: 6, shoulder: 1, client_id: 'c1' },
		{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: daysAgo(2), duration_min: 60, rpe: 7, shoulder: 0, client_id: 'c2' }
	],
	set_logs: [
		{ id: 'l1', session: 's1', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 },
		{ id: 'l2', session: 's2', exercise: exId('bp'), set_no: 1, kg: 62.5, reps: 15 }
	],
	cardio_logs: [{ id: 'k1', session: 's1', phase: 'ausdauer', device: 'rad', minutes: 28 }]
};

/** Jeder sichtbare Aufklapper: Chevron im summary, kein nativer Marker, kein nacktes summary, keine Text-Glyphe. */
async function disclosures(page) {
	return page.evaluate(() => {
		const all = [...document.querySelectorAll('main summary')].filter((el) => el.offsetParent);
		return all.map((s) => {
			const cs = getComputedStyle(s);
			const r = s.getBoundingClientRect();
			return {
				text: s.textContent.trim(),
				inComponent: s.parentElement.matches('details.disclosure'),
				chevron: !!s.querySelector('svg.dc-chev[aria-hidden="true"]'),
				listStyle: cs.listStyleType,
				before: getComputedStyle(s, '::before').content,
				h: r.height
			};
		});
	});
}

function expectOk(list, names) {
	expect(list.map((d) => d.text)).toEqual(expect.arrayContaining(names));
	for (const d of list) {
		expect(d, d.text).toMatchObject({ inComponent: true, chevron: true, listStyle: 'none' });
		expect(['none', 'normal'], d.text).toContain(d.before);
		expect(d.h, d.text).toBeGreaterThanOrEqual(44);
	}
}

const chevTransform = (details) => details.locator('summary svg.dc-chev').evaluate((el) => getComputedStyle(el).transform);

test('Aufklapper in Einstellungen, Körper und Auswertung zeigen ein Chevron, das sich beim Öffnen dreht', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
	await mockApi(page, { preset });
	await login(page);

	await openSetting(page, 'koerperprofil');
	await expect(page.getByText('Wie wird der Ausdauer-Puls berechnet?')).toBeVisible();
	expectOk(await disclosures(page), ['Wie wird gerechnet?', 'Wie wird der Ausdauer-Puls berechnet?']);
	const kcal = page.locator('details.disclosure', { hasText: 'Wie wird gerechnet?' });
	expect(await chevTransform(kcal)).toBe('none');
	await expect(kcal.locator('.method')).toBeHidden();
	await kcal.locator('summary').click();
	await expect(kcal).toHaveAttribute('open', '');
	await expect(kcal.locator('.method')).toBeVisible();
	// 180° gedreht: matrix(-1, 0, 0, -1, 0, 0) bis auf Rundung
	await expect.poll(async () => (await chevTransform(kcal)).replace(/\s/g, '')).toMatch(/^matrix\(-1,[-0-9.e]+,[-0-9.e]+,-1,0,0\)$/);
	await kcal.locator('summary').click();
	await expect(kcal).not.toHaveAttribute('open', '');
	await expect.poll(() => chevTransform(kcal)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);

	await page.goto('/koerper');
	// „Körperfett, Umfänge und mehr“ ist seit N12 ein Textknopf mit aria-expanded, kein Aufklapper
	const moreBtn = page.getByRole('button', { name: 'Körperfett, Umfänge und mehr' });
	await expect(moreBtn).toHaveAttribute('aria-expanded', 'false');
	expectOk(await disclosures(page), ['Wie wird gerechnet?']);
	await expect(page.getByLabel('Taille (cm)')).toBeHidden();
	await moreBtn.click();
	await expect(moreBtn).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByLabel('Taille (cm)')).toBeVisible();

	await page.goto('/verlauf');
	// Seit E3 (V17 b) liegen die Erklärungen in den Akkordeons; auch deren Zeilen sind Aufklapper mit Chevron
	await expect(page.locator('#wochen')).toBeVisible();
	await expect(page.getByText('Wie wird das Soll berechnet?')).toBeHidden();
	expectOk(await disclosures(page), ['Sätze je Muskelgruppe', 'Trainingslast', 'Aktive kcal', 'Wochen im Detail'].map((t) => expect.stringContaining(t)));
	await page.locator('#wochen > summary').click();
	await page.locator('#trainingslast > summary').click();
	await expect(page.getByText('Wie wird das Soll berechnet?')).toBeVisible();
	expectOk(await disclosures(page), ['Wie wird das Soll berechnet?', 'Was ist Trainingslast?']);
	// Erklärungen dezent in --sup, Tabellen-Aufklapper in Textfarbe
	const info = page.locator('details.info summary').first();
	await expect(info).toHaveCSS('font-size', '14px');

	await page.getByRole('tab', { name: 'Übungen' }).click();
	// seit 18. 12. 2026 im Sheet der Übungsseite (außerhalb von main): dort nur der Aufklapper selbst
	await page.getByRole('list', { name: 'Trainierte Übungen' }).getByRole('button').first().click();
	await expect(page.getByText('Werte als Tabelle')).toBeVisible();
	const table = page.locator('details.disclosure', { hasText: 'Werte als Tabelle' });
	await expect(table.locator('table')).toBeHidden();
	await table.locator('summary').click();
	await expect(table.locator('table')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);

	await page.getByRole('tab', { name: 'Schulter' }).click();
	await expect(page.getByText('Werte als Tabelle')).toBeVisible();
	expectOk(await disclosures(page), ['Werte als Tabelle']);
});

test('Akkordeon mit Teaser (N8): „Weitere Werte“ zeigt den Stand zugeklappt, ein Anker öffnet es', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88, height_cm: 182 };
	db.user.body_log = [{ date: daysAgo(3).slice(0, 10), kg: 88.4 }, { date: daysAgo(1).slice(0, 10), kg: 88, waist: 94 }];
	await login(page);
	await page.goto('/koerper');
	const acc = page.locator('details.disclosure[data-variant="teaser"]#weitere-werte');
	await expect(acc).not.toHaveAttribute('open', '');
	const sum = acc.locator('summary');
	await expect(sum.locator('.dc-title')).toHaveText('Weitere Werte');
	// Teaser: Werte fett, fehlender Wert als Handlung, keine Frage, höchstens zwei Zeilen
	await expect(sum.locator('.dc-teaser')).toHaveText(/^BMI 26,6 · Taille\/Größe 0,52 · Körperfett eintragen$/);
	await expect(sum.locator('.dc-teaser b')).toHaveText(['26,6', '0,52']);
	await expect(sum.locator('.dc-teaser')).not.toContainText('?');
	const lines = await sum.locator('.dc-teaser').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
	expect(lines).toBeLessThanOrEqual(2);
	expectOk(await disclosures(page), ['Wie wird gerechnet?']);
	expect((await sum.boundingBox()).height).toBeGreaterThanOrEqual(60);
	await expect(acc.locator('.xrow').first()).toBeHidden();
	await sum.click();
	await expect(acc).toHaveAttribute('open', '');
	await expect(acc.locator('.xrow', { hasText: 'BMI' })).toContainText('Übergewicht');

	// Anker beim Laden und später (hashchange) öffnen das Akkordeon
	await page.goto('/koerper#weitere-werte');
	await expect(page.locator('#weitere-werte')).toHaveAttribute('open', '');
	await page.goto('/koerper');
	await expect(page.locator('#weitere-werte')).not.toHaveAttribute('open', '');
	await page.evaluate(() => { location.hash = 'weitere-werte'; });
	await expect(page.locator('#weitere-werte')).toHaveAttribute('open', '');
	// Ohne Einträge kein Akkordeon (leerer Zustand), die Kennzahlenzeile bietet nur „Ziel festlegen“
	db.user.body_log = [];
	await page.evaluate(() => localStorage.removeItem('tl-body_log'));
	await page.reload();
	await expect(page.getByRole('button', { name: /Ziel festlegen/ })).toBeVisible();
	await expect(page.locator('#weitere-werte')).toHaveCount(0);
});

test('Cardio-Teile im Abschluss als Akkordeon (N19): Piktogramm, Teaser, „Gerät wählen“, Puls ohne Glyphe', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	// mehrere offene Ausdauer-Teile stehen als eine Zeile „Ausdauer nicht gemacht“ (L-E20)
	await page.getByRole('button', { name: 'Eintragen: Ausdauer' }).click();
	const part = page.locator('details.part').first();
	await expect(part.locator('summary svg.dc-chev')).toHaveCount(1);
	expectOk(await disclosures(page), []);
	// zugeklappt; ohne Minuten keine Markierung, mit Minuten und ohne Aktivität markiert „Gerät wählen“ den Teil (UX-Prüfung E6)
	await expect(part).not.toHaveAttribute('open', '');
	await expect(part.locator('summary')).not.toContainText('Gerät wählen');
	await part.locator('summary').click();
	// „0“ (Anfang von „0,5“) macht den Teil nicht wieder zur Sammelzeile: das Feld bleibt unter dem Finger
	await part.getByLabel('Aufwärm-Minuten').fill('0');
	await expect(part.getByLabel('Aufwärm-Minuten')).toBeFocused();
	await part.getByLabel('Aufwärm-Minuten').fill('10');
	await part.locator('summary').click();
	await expect(part.locator('summary')).toContainText('Gerät wählen');
	await part.locator('summary').click();
	await part.getByRole('radio', { name: 'Rad', exact: true }).click();
	await part.locator('summary').click();
	await expect(part).not.toHaveAttribute('open', '');
	await expect(part.locator('summary')).not.toContainText('Gerät wählen');
	// Ø Puls seit 19. 12. 2026 im Akkordeon des Teils (Revision L-E03), der Teaser nennt ihn
	const hr = page.getByLabel('Ø Puls Aufwärmen', { exact: true });
	await expect(hr).toBeHidden();
	await part.locator('summary').click();
	await hr.fill('128');
	await hr.blur();
	await part.locator('summary').click();
	// Trenner mit Leerzeichen auf beiden Seiten (Svelte kürzt Leerraum am Anfang eines {#if})
	await expect(part.locator('summary .dc-teaser')).toHaveText(/^Rad · \d+\smin · Ø 128\s\/min$/);
	await expect(part.locator('summary')).not.toContainText('♥');
});

test('Reduzierte Bewegung: Chevron dreht ohne Animation', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await mockApi(page);
	await login(page);
	await openSetting(page, 'koerperprofil');
	const chev = page.locator('details.disclosure summary svg.dc-chev').first();
	await expect(chev).toHaveCSS('transition-duration', '0s');
});
