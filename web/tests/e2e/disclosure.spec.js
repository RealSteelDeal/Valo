import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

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
	await mockApi(page, { preset });
	await login(page);

	await page.goto('/einstellungen');
	await expect(page.getByText('Wie wird Zone 2 berechnet?')).toBeVisible();
	expectOk(await disclosures(page), ['Wie wird gerechnet?', 'Wie wird Zone 2 berechnet?']);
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
	await expect(page.getByText('Körperfett, Umfänge und mehr')).toBeVisible();
	expectOk(await disclosures(page), ['Körperfett, Umfänge und mehr', 'Wie wird gerechnet?']);
	const more = page.locator('details.disclosure', { hasText: 'Körperfett, Umfänge und mehr' });
	await more.locator('summary').click();
	await expect(page.getByLabel('Taille (cm)')).toBeVisible();

	await page.goto('/auswertung');
	await expect(page.getByText('Wie wird das Soll berechnet?')).toBeVisible();
	expectOk(await disclosures(page), ['Wie wird das Soll berechnet?', 'Was ist Trainingslast?']);
	// Erklärungen dezent in --sup, Tabellen-Aufklapper in Textfarbe
	const info = page.locator('details.info summary').first();
	await expect(info).toHaveCSS('font-size', '14px');

	await page.getByRole('tab', { name: 'Übungen' }).click();
	await expect(page.getByText('Werte als Tabelle')).toBeVisible();
	expectOk(await disclosures(page), ['Werte als Tabelle']);
	const table = page.locator('details.disclosure', { hasText: 'Werte als Tabelle' });
	await expect(table.locator('table')).toBeHidden();
	await table.locator('summary').click();
	await expect(table.locator('table')).toBeVisible();

	await page.getByRole('tab', { name: 'Schulter' }).click();
	await expect(page.getByText('Werte als Tabelle')).toBeVisible();
	expectOk(await disclosures(page), ['Werte als Tabelle']);
});

test('Cardio-Teile im Abschluss: Chevron neben „Ändern“, Puls mit Herz-Icon statt Glyphe', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	const part = page.locator('details.part').first();
	await expect(part.locator('summary svg.dc-chev')).toHaveCount(1);
	await expect(part.locator('summary .chg')).toHaveText('Ändern');
	expectOk(await disclosures(page), []);
	// ohne gewählte Aktivität steht der Teil schon offen
	await expect(part).toHaveAttribute('open', '');
	await part.getByLabel(/^Ø Puls /).fill('128');
	await part.getByLabel(/^Ø Puls /).blur();
	await part.locator('summary').click();
	await expect(part).not.toHaveAttribute('open', '');
	await expect(part.locator('summary')).toContainText('128');
	// Trenner mit Leerzeichen auf beiden Seiten (Svelte kürzt Leerraum am Anfang eines {#if})
	await expect(part.locator('summary small')).toHaveText(/^\S.* · \d+ min · 128$/);
	await expect(part.locator('summary')).not.toContainText('♥');
	await expect(part.locator('summary svg.hr-ico')).toHaveAttribute('aria-label', 'Ø Puls');
});

test('Reduzierte Bewegung: Chevron dreht ohne Animation', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	const chev = page.locator('details.disclosure summary svg.dc-chev').first();
	await expect(chev).toHaveCSS('transition-duration', '0s');
});
