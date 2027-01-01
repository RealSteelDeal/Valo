import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep } from '../helpers/mock-api.js';

// Intervall-Timer (Lukas 1. 1. 2027): Werkzeug ohne Einheit. Zeit über page.clock, Töne und Ansagen werden mitgezählt.
async function setup(page) {
	await page.clock.install({ time: new Date('2026-12-14T17:55:00+01:00') });
	await page.addInitScript(() => {
		window.__tones = [];
		window.AudioContext = class {
			state = 'running'; currentTime = 0; destination = {};
			resume() { return Promise.resolve(); }
			createOscillator() { const f = { set value(v) { window.__tones.push(v); }, setValueAtTime(v) { window.__tones.push(v); } }; return { frequency: f, connect: (x) => x, start() {}, stop() {}, disconnect() {} }; }
			createGain() { const p = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }; return { gain: p, connect: (x) => x, disconnect() {} }; }
			createBuffer() { return {}; }
			createBufferSource() { return { connect: (x) => x, start() {}, stop() {} }; }
		};
	});
	const db = await mockApi(page);
	await login(page);
	return db;
}
const btn = (page, name) => page.getByRole('button', { name, exact: true });
const kind = (page) => page.locator('main.run .kind');
const num = (page) => page.getByRole('timer');

test('Intervall-Timer: einstellen, starten, Wechsel mit Ton, Ende ohne Einheit', async ({ page }) => {
	const db = await setup(page);
	await page.getByTestId('other-routine').click();
	await page.getByTestId('start-interval').click();
	await expect(page).toHaveURL(/\/intervall\?von=start$/);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	for (let i = 0; i < 2; i++) await btn(page, 'Belastung weniger').click();
	await btn(page, 'Pause weniger').click();
	for (let i = 0; i < 6; i++) await btn(page, 'Runden weniger').click();
	await expect(page.getByTestId('iv-work')).toHaveText(/^20\s*s$/);
	await expect(page.getByTestId('iv-total')).toHaveText(/^Gesamt 1:05\s*min$/);

	await btn(page, 'Starten').click();
	await expect(kind(page)).toHaveText('Bereit machen');
	await expect(btn(page, 'Anhalten')).toBeFocused();
	await page.evaluate(() => (window.__tones = []));
	await page.clock.runFor(10_500);
	await expect(kind(page)).toHaveText('Belastung');
	await expect(page.locator('.round')).toHaveText('Runde 1 von 2');
	// 3, 2, 1 je ein tiefer Ton, am Wechsel zwei hohe
	expect(await page.evaluate(() => window.__tones)).toEqual([660, 660, 660, 880, 880]);
	await page.clock.runFor(20_000);
	await expect(kind(page)).toHaveText('Pause');
	await page.clock.runFor(25_000);
	await expect(page.locator('.round')).toHaveText('Runde 2 von 2');
	await expect(page.locator('.next')).toHaveText('Danach: geschafft');
	await page.clock.runFor(20_000);
	await expect(kind(page)).toHaveText('Geschafft');
	await expect(page.locator('.next')).toHaveText(/^2 Runden in 1:05\s*min$/);
	await btn(page, 'Fertig').click();
	await expect(btn(page, 'Starten')).toBeFocused();
	await expect(page.getByTestId('iv-rounds')).toHaveText('2');
	expect(db.sessions).toHaveLength(0);
	await page.reload();
	await expect(page.getByTestId('iv-work')).toHaveText(/^20\s*s$/); // gemerkt
	await page.getByRole('link', { name: /Start/ }).first().click();
	await expect(page).toHaveURL(/\/$/);
});

test('Intervall-Timer: anhalten, fortsetzen, neu laden, verlassen und beenden', async ({ page }) => {
	await setup(page);
	await page.goto('/?starten');
	await page.getByTestId('start-interval').click();
	await btn(page, 'Starten').click();
	await btn(page, 'Anhalten').click(); // Doppeltipp hält nicht gleich wieder an
	await expect(kind(page)).toHaveText('Bereit machen');
	await page.clock.runFor(15_000);
	await btn(page, 'Anhalten').click();
	const left = await num(page).textContent();
	await page.clock.runFor(60_000);
	await expect(kind(page)).toHaveText('Angehalten');
	await expect(num(page)).toHaveText(left);
	await btn(page, 'Fortsetzen').click();
	await page.clock.runFor(5000);
	await expect(kind(page)).toHaveText('Belastung');
	// Innerhalb der App verlassen hält an
	await page.goBack();
	await expect(page).toHaveURL(/\/$/);
	await page.clock.runFor(60_000);
	await page.goForward();
	await expect(kind(page)).toHaveText('Angehalten');
	await expect(page.locator('.round')).toHaveText('Runde 1 von 8');
	const rest = await num(page).textContent();
	await page.reload();
	await expect(kind(page)).toHaveText('Angehalten');
	await expect(num(page)).toHaveText(rest);
	await btn(page, 'Timer beenden').click();
	await expect(btn(page, 'Starten')).toBeVisible();
});

test('Intervall-Timer nach ausgesetztem JS: kein verspäteter Ton, richtiger Stand', async ({ page }) => {
	await setup(page);
	await page.goto('/intervall');
	await btn(page, 'Starten').click();
	await page.clock.runFor(1000);
	await page.evaluate(() => (window.__tones = []));
	await page.clock.fastForward(54_000); // Sekunde 55: Pause von Runde 1, 15 s alt
	await page.clock.runFor(300);
	await expect(kind(page)).toHaveText('Pause');
	expect(await page.evaluate(() => window.__tones)).toEqual([]);
});

test('Intervall-Timer aus der Einheit: im Menü des Ausdauer-Teils, zurück zur Einheit; im Start-Sheet nie gesperrt', async ({ page }) => {
	await setup(page);
	await startRoutine(page);
	await goToStep(page, 'Ausdauer');
	await page.getByRole('button', { name: /^Mehr/ }).first().click();
	await page.getByRole('link', { name: /^Intervall-Timer/ }).click();
	await expect(page).toHaveURL(/\/intervall\?von=einheit$/);
	await page.getByRole('link', { name: /Einheit/ }).first().click();
	await expect(page).toHaveURL(/\/einheit$/);
	await expect(page.locator('section.step')).toBeVisible();
	await page.goto('/?starten');
	await expect(page.getByTestId('start-free')).toBeDisabled();
	await page.getByTestId('start-interval').click();
	await expect(btn(page, 'Starten')).toBeVisible();
});

test('Intervall-Timer bei ausgeschaltetem Ton: Hinweis mit Weg zum Schalter', async ({ page }) => {
	await setup(page);
	await page.evaluate(() => localStorage.setItem('tl-sound', 'false'));
	await page.goto('/intervall');
	await page.getByRole('link', { name: 'Ton einschalten' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/studio$/);
});

test('Schnellzugriff: Intervall-Timer wählbar', async ({ page }) => {
	await setup(page);
	await page.getByRole('button', { name: 'Schnellzugriff anpassen' }).click();
	await page.getByRole('dialog').getByText('Intervall-Timer').click();
	await page.keyboard.press('Escape');
	await page.getByTestId('quick-interval').click();
	await expect(page).toHaveURL(/\/intervall\?von=start$/);
});

for (const [width, height] of [[360, 640], [390, 844], [844, 390], [1280, 800]]) {
	test(`Intervall-Timer bei ${width} × ${height}: nichts abgeschnitten, Ziele ab 44 px`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await setup(page);
		await page.evaluate(() => localStorage.setItem('tl-interval', JSON.stringify({ work: 600, rest: 570, rounds: 30 })));
		await page.goto('/intervall');
		const check = async (where) => {
			const bad = await page.evaluate(() => {
				const out = document.documentElement.scrollWidth > innerWidth ? ['quer'] : [];
				const full = !!document.querySelector('main.run');
				for (const el of document.querySelectorAll('main button, main .kind, main .num, main .next, main .round, main .val, .row .lbl')) {
					const r = el.getBoundingClientRect();
					if (r.left < -0.5 || r.right > innerWidth + 0.5 || (full && (r.top < 0 || r.bottom > innerHeight + 0.5))) out.push(el.textContent.trim());
					if (el.matches('button') && (r.width < 44 || r.height < 44)) out.push(`klein: ${el.textContent.trim()}`);
				}
				const texts = [...document.querySelectorAll('main.run .round, main.run .kind, main.run .num, main.run .next, main.run .bar, main.run .acts')].map((e) => e.getBoundingClientRect());
				for (let i = 1; i < texts.length; i++) if (texts[i].top < texts[i - 1].bottom - 12) out.push(`überlappt ${i}`);
				return out;
			});
			expect(bad, where).toEqual([]);
		};
		await check('einstellen');
		await btn(page, 'Starten').click();
		await page.clock.runFor(12_000);
		await expect(num(page)).toHaveText(/^9:5\d$/);
		await check('läuft');
		await btn(page, 'Anhalten').click();
		await check('angehalten');
	});
}
