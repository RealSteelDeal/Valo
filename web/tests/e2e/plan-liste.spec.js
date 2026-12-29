import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines, touchDrag } from '../helpers/mock-api.js';

// Routinenliste im Plan (Lukas 20. 12. 2026, Variante B): zwei Gruppen „Im Wochenplan“ (fest nach Wochentag, Tagesspalte
// wie die Wochenleiste) und „Nicht im Wochenplan“ (am Griff sortierbar). Starten nur als ▷ mit Namen „Starten: …“, jede
// Angabe in einer eigenen Zeile: Kraft- und Ausdauer-Minuten, Gesamtdauer, Blöcke; Schätzungen in 5-Minuten-Schritten.
const fourRoutines = () => {
	const p = presetRoutines();
	const kraft = p.templates.find((t) => t.kind === 'kraft');
	p.templates = p.templates.map((t) => ({ ...t, name: t.kind === 'kraft' ? 'Ganzkörper · Kraft' : 'Ausdauer' }));
	p.templates.push({ ...kraft, id: 'own_b', key: 'b.u.x', name: 'Ganzkörper · Beine', sort: 3 }, { ...kraft, id: 'own_r', key: 'r.u.x', name: 'Ganzkörper · Rücken', sort: 4 });
	return p;
};
const minutesOf = (t) => Number(t.match(/(\d+)\u00a0min/)[1]);

for (const width of [390, 360]) for (const mode of ['dark', 'light']) {
	test(`Routinenliste ${width} px ${mode}: Gruppen, ▷ ohne Wort, eine Angabe je Zeile`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
		await page.emulateMedia({ colorScheme: mode });
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: fourRoutines() });
		await login(page);
		await page.goto('/plan');
		const planned = page.getByTestId('routines-planned');
		const unplanned = page.getByTestId('routines-unplanned');
		await expect(planned.locator('h3')).toHaveText(/^Im Wochenplan\s*nach Wochentag$/);
		await expect(unplanned.locator('h3')).toHaveText(/^Nicht im Wochenplan\s*am Griff sortieren$/);
		// Geplant nach dem ersten Wochentag, Tage in der Spalte; ungeplant gestrichelt mit Griff
		await expect(planned.locator('.rtx b')).toHaveText(['Ganzkörper · Kraft', 'Ausdauer']);
		await expect(planned.locator('.rdl')).toHaveText(['MoFr', 'Mi']);
		await expect(planned.locator('.rtx .sr-only')).toHaveText(['Im Wochenplan: Montag, Freitag', 'Im Wochenplan: Mittwoch']);
		await expect(planned.locator('.grip')).toHaveCount(0);
		await expect(unplanned.locator('.rtx b')).toHaveText(['Ganzkörper · Beine', 'Ganzkörper · Rücken']);
		await expect(unplanned.getByRole('button', { name: 'Ganzkörper · Beine verschieben' })).toBeVisible();

		const card = planned.locator('.rcard', { hasText: 'Ganzkörper · Kraft' });
		const go = card.getByRole('button', { name: 'Starten: Ganzkörper · Kraft', exact: true });
		await expect(go).toHaveText('');
		for (const b of [go, card.getByRole('button', { name: 'Mehr zu Ganzkörper · Kraft' })]) {
			const box = await b.boundingBox();
			expect(box.width).toBeGreaterThanOrEqual(44);
			expect(box.height).toBeGreaterThanOrEqual(44);
		}
		const lines = card.locator('.rmeta small');
		// Ausdauer genau (geplant, wie im Soll), Kraft und Insgesamt geschätzt in 5er-Schritten
		await expect(lines).toHaveText([/^Kraft ca\. \d+\u00a0min$/, /^Ausdauer \d+\u00a0min$/, /^Insgesamt ca\. \d+\u00a0min$/, /^\d+ Blöcke?$/]);
		const [k, , sum] = (await lines.allTextContents()).map((t) => (t.includes('min') ? minutesOf(t) : 0));
		expect([k % 5, sum % 5]).toEqual([0, 0]);
		for (const el of await lines.all()) {
			await expect(el.locator('svg')).toHaveCount(1);
			const { h, lh } = await el.evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) }));
			expect(h).toBeLessThan(lh * 1.5);
		}
		// Reine Ausdauer-Routine: keine Kraft-Zeile
		await expect(planned.locator('.rcard').nth(1).locator('.rmeta small').first()).toHaveText(/^Ausdauer \d+\u00a0min$/);
		await oneLine(page, ['Ganzkörper · Kraft', 'Ausdauer', 'Ganzkörper · Beine', 'Ganzkörper · Rücken']);
		// Kopf: „Übungen“ und „Neu“ in derselben Zeile wie der Titel
		const head = await page.locator('#routines-h').boundingBox();
		const neu = await page.getByRole('button', { name: 'Neu: Routine anlegen' }).boundingBox();
		expect(Math.abs(neu.y + neu.height / 2 - (head.y + head.height / 2))).toBeLessThan(head.height);
	});
}

test('Nicht im Wochenplan: am Griff ziehen sortiert, geplante behalten ihren Platz', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const db = await mockApi(page, { preset: fourRoutines() });
	await login(page);
	await page.goto('/plan');
	const unplanned = page.getByTestId('routines-unplanned');
	await unplanned.scrollIntoViewIfNeeded();
	const grip = await unplanned.getByRole('button', { name: 'Ganzkörper · Rücken verschieben' }).boundingBox();
	const top = await unplanned.locator('.rcard').first().boundingBox();
	await touchDrag(page, { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2, dy: top.y - grip.y - 30, steps: 12, ms: 400 });
	await expect(unplanned.locator('.rtx b')).toHaveText(['Ganzkörper · Rücken', 'Ganzkörper · Beine']);
	await expect.poll(() => db.templates.filter((t) => t.user && !t.archived).sort((x, y) => x.sort - y.sort).map((t) => t.id)).toEqual(['own_gk', 'own_mi', 'own_r', 'own_b']);
	// Menü: „Nach oben/Nach unten“ nur in der Gruppe zum Sortieren
	await page.getByRole('button', { name: 'Mehr zu Ganzkörper · Kraft' }).click();
	await expect(page.getByRole('button', { name: 'Nach oben' })).toHaveCount(0);
});

// Test-Lücken BAUST-18, SEITEN-26: Ein Anruf oder die Systemgeste bricht das Ziehen ab – nichts sortiert, nichts klebt
test('Sortieren vom System abgebrochen: Reihenfolge bleibt, keine Zeile hängt, danach lässt sich wieder ziehen', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const db = await mockApi(page, { preset: fourRoutines() });
	await login(page);
	await page.goto('/plan');
	const unplanned = page.getByTestId('routines-unplanned');
	await unplanned.scrollIntoViewIfNeeded();
	const names = unplanned.locator('.rtx b');
	const grip = unplanned.getByRole('button', { name: 'Ganzkörper · Rücken verschieben' });
	const drag = async (end) => {
		const g = await grip.boundingBox();
		const top = await unplanned.locator('.rcard').first().boundingBox();
		await touchDrag(page, { x: g.x + g.width / 2, y: g.y + g.height / 2, dy: top.y - g.y - 30, steps: 12, ms: 400, end });
	};
	const sent = db.patches.length;
	await drag('touchCancel');
	await expect(unplanned.locator('.lifted')).toHaveCount(0);
	await expect(unplanned.locator('[data-dragging]')).toHaveCount(0);
	expect(await unplanned.locator('li').evaluateAll((l) => l.map((e) => e.style.transform).join(''))).toBe('');
	await expect(names).toHaveText(['Ganzkörper · Beine', 'Ganzkörper · Rücken']);
	expect(db.patches.length).toBe(sent);
	await drag();
	await expect(names).toHaveText(['Ganzkörper · Rücken', 'Ganzkörper · Beine']);
});

async function oneLine(page, names) {
	for (const name of names) {
		const b = page.locator('#routinen .rtx b').filter({ hasText: new RegExp(`^${name}$`) });
		await expect(b).toHaveCount(1);
		const { h, lh } = await b.evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) }));
		expect(h, name).toBeLessThan(lh * 1.5);
	}
}
