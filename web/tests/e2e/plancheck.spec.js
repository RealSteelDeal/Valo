import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Plan-Check auf /plan, Kopfzeile „Sätze je Gruppe“ im Editor, Hinweise im Picker
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const sheet = (page, name) => page.getByRole('dialog', { name, exact: true });
const dayRow = (page, name) => page.locator(`.dbtn.dayrow[aria-label*="– ${name}:"]`); // Tag-Knöpfe in „Diese Woche“ (L-S01)
const settled = (page) => page.waitForFunction(() => !document.body.style.overflow && !document.querySelector('[role=dialog]'));

// Wochenplan wie nach der Migration, der Mittwoch-Eintrag aber ohne Feld `optional` (älterer Stand: Ausdauer = Bonus)
function preset() {
	const p = presetRoutines({ phase: 'b' });
	p.user.notify.plan = p.user.notify.plan.map(({ optional, ...e }) => (e.day === 3 ? e : { ...e, optional }));
	return p;
}

test('Plan-Check: Hinweise, „Zum Soll zählen“ mit Rückgängig, „Warum?“ mit Quelle', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	const before = structuredClone(db.user.notify.plan);
	await login(page);
	await page.goto('/plan');
	const card = page.locator('section.pc');
	await expect(card.getByRole('heading', { name: 'Plan-Check' })).toBeVisible();
	// N21: Akkordeon mit Anzahl und erstem Hinweis im Teaser, zugeklappt
	const head = card.locator('#plan-check > summary');
	await expect(head).toContainText(/\d+ Hinweise? · zuerst: /);
	await expect(page.locator('#plan-check')).not.toHaveAttribute('open', '');
	await head.click();
	// L-S11: Zeilenliste, je Zeile ein Wert; Rumpf zählt nur Rumpf-Übungen (wie „Keine Rumpf-Übung am Mo und Fr“)
	await expect(card.getByRole('list', { name: 'Sätze pro Woche' }).getByRole('listitem')).toHaveText(['Brust6', 'Rücken15', 'Beine & Gesäß12', 'Rumpf-Übungen0', 'Arme21', 'Schultern3']);
	await expect(card.getByRole('link', { name: 'Vorschlag dazu in Plan aktualisieren' })).toHaveAttribute('href', '/plan/aktualisieren');
	await expect(card).toContainText(/Keine Rumpf-Übung \(Bauch, Stütz\) am \w\w und \w\w/); // L-S11
	await expect(card).toContainText('Mittwoch zählt als Bonus');
	await expect(card).toContainText('Drücken 6 : Ziehen 12 Sätze');
	await expect(card.getByText('Mit dem Behandlungsteam klären')).toHaveCount(0); // ohne Entscheidung im Profil

	// „Warum?“ zeigt Daten und Quelle
	await card.getByRole('button', { name: 'Warum: Mittwoch zählt als Bonus' }).click();
	const why = sheet(page, 'Mittwoch zählt als Bonus');
	await expect(why).toContainText('Ausdauer an Bonus-Tagen: 55 min');
	await why.getByText(/^Grundlage: /).click(); // Quellen zugeklappt (E-015)
	await expect(why).toContainText('WHO 2020');
	await expect(why).toContainText('Empfehlung einer Fachgesellschaft'); // Evidenz-Hinweis zur Leitlinie
	await expect(why.getByRole('link', { name: /Quelle öffnen/ }).first()).toBeVisible();
	await expect(why.getByRole('link', { name: /Quelle öffnen/ }).first()).toHaveAttribute('href', /^https:\/\//);
	await page.keyboard.press('Escape');
	await settled(page);

	// Sätze je Muskelgruppe als Tabelle; „Sätze pro Woche“ als Zeilenliste (L-S11)
	await card.getByRole('button', { name: /Sätze pro Woche/ }).click();
	const vol = sheet(page, 'Sätze je Muskelgruppe');
	await expect(vol.getByRole('row', { name: /Rücken/ }).getByRole('cell')).toHaveText(['15', '2']);
	await page.keyboard.press('Escape');
	await settled(page);

	// „Zum Soll zählen“ läuft über den Wochenplan mit Rückgängig
	await card.getByRole('button', { name: 'Zum Soll zählen' }).click();
	await expect(page.locator('.toast')).toContainText('Mittwoch zählt jetzt zum Soll');
	await expect.poll(() => db.user.notify.plan.find((e) => e.day === 3)?.optional).toBe(false);
	await expect.poll(() => db.user.goal_log?.at(-1)?.zone2).toBe(115); // Ausdauer = alle Cardio-Blöcke inkl. Aufwärmen
	await expect(dayRow(page, 'Mittwoch')).not.toHaveAccessibleName(/Bonus/);
	await expect(card).not.toContainText('Mittwoch zählt als Bonus');
	await expect(card).toContainText('Ausdauer im Plan: 115 min pro Woche');
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify.plan.find((e) => e.day === 3)).toEqual(before.find((e) => e.day === 3));
	expect(db.user.notify.plan.find((e) => e.day === 3)).not.toHaveProperty('optional');
	await expect(dayRow(page, 'Mittwoch')).toHaveAccessibleName(/Bonus/);
	await expect(card).toContainText('Mittwoch zählt als Bonus');

	// Ausblenden (am Konto unter users.tips)
	await card.locator('[data-check="push_pull"]').getByRole('button', { name: 'Ausblenden' }).click();
	await expect(card).not.toContainText('Drücken 6 : Ziehen 12');
	await expect.poll(() => db.user.tips?.seen?.['plan:push_pull']?.state).toBe('never');
});

test('Editor: Sätze je Gruppe live, Hinweise zur Routine', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	const btn = page.locator('button.volbtn');
	// Einfach 3.9: Knopf „Sätze je Gruppe ›“, die Zahlen stehen im Sheet
	await expect(btn).toHaveText('Sätze je Muskelgruppe');
	await btn.click();
	const s = sheet(page, 'Sätze je Muskelgruppe');
	await expect(s).toContainText('Diese Routine');
	await expect(s.getByRole('row', { name: /Brust/ }).getByRole('cell')).toHaveText('3');
	await expect(s.getByRole('row', { name: /Rücken/ }).getByRole('cell')).toHaveText('7,5');
	await expect(s).toContainText('Für die ganze Woche: Plan-Check im Tab „Plan“.');
	await page.keyboard.press('Escape');
	await settled(page);

	await page.locator('.ibtn', { hasText: 'Brustpresse' }).click();
	await sheet(page, 'Brustpresse Maschine, neutraler Griff').getByRole('button', { name: 'Entfernen' }).click();
	await btn.click();
	// ohne Brust-Übung ist die Zeile nicht mehr aufklappbar (kein Knopf)
	await expect(sheet(page, 'Sätze je Muskelgruppe').locator('.vt-grp', { hasText: 'Brust' }).locator('.vt-num')).toHaveText('0');
});

test('Picker: Meiden ohne Profil, „klären“ erst nach „Übernehmen“ der Vorschlagskarte', async ({ page }) => {
	const p = preset();
	p.exercises = [{ id: 'ex_dips', key: 'xdips001.u.u1', name: 'Dips', kind: 'kraft', user: 'u1', muscles: ['trizeps'], tracking: 'weight_reps', archived: false, hint: '', help: {} }];
	await mockApi(page, { preset: p });
	await login(page);
	const openPicker = async () => {
		await page.goto('/plan/routine?id=own_gk');
		await page.getByRole('article', { name: 'Block Kraft', exact: true }).getByRole('button', { name: 'Übungen hinzufügen' }).click();
		return sheet(page, 'Übungen hinzufügen');
	};
	let picker = await openPicker();
	await picker.getByRole('searchbox').or(picker.getByRole('textbox')).first().fill('Dips');
	await expect(picker.locator('.prow', { hasText: 'Dips' }).first()).toContainText('Meiden (Schulter)');
	await picker.getByRole('searchbox').or(picker.getByRole('textbox')).first().fill('Latzug am Kabelturm');
	await expect(picker.locator('.prow', { hasText: 'Latzug am Kabelturm' }).first()).not.toContainText('Behandlungsteam');

	await page.goto('/einstellungen/training');
	await page.locator('.rest.legacy').getByRole('button', { name: 'Übernehmen', exact: true }).click();
	await expect(page.locator('.rest.legacy')).toHaveCount(0);

	picker = await openPicker();
	await picker.getByRole('searchbox').or(picker.getByRole('textbox')).first().fill('Latzug am Kabelturm');
	const flag = picker.locator('.prow', { hasText: 'Latzug am Kabelturm' }).first().locator('.flag');
	await expect(flag).toHaveText('Mit Behandlungsteam klären: Arm über Schulterhöhe');
	await expect(flag).toHaveAttribute('title', 'Arm über Schulterhöhe (über 90°), z.\u00a0B. Latzug – mit Behandlungsteam klären');
	// ganz lesbar, nicht mit Ellipse gekürzt
	expect(await flag.locator('span').evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis')).toBe(true);
});

test('Plan-Check zugeklappt (N9/N21): Meiden und Klären stehen mit Anzahl im Teaser, ohne Aufklappen', async ({ page }) => {
	const p = preset();
	// Bestandskonto mit entschiedener Schulter-Einschränkung: Meiden (Dips) und Klären (Arm über Schulterhöhe)
	p.exercises = [{ id: 'ex_dips', key: 'xdips001.u.u1', name: 'Dips', kind: 'kraft', user: 'u1', muscles: ['trizeps'], tracking: 'weight_reps', archived: false, hint: '', help: {} }];
	const gk = p.templates.find((x) => x.id === 'own_gk');
	gk.blocks.find((b) => b.type === 'sets').items.push({ id: 'i000dip', exercise: 'xdips001.u.u1', group: '', sets: 2, reps: '10–12', rest: 60 });
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/einstellungen/training');
	await page.locator('.rest.legacy').getByRole('button', { name: 'Übernehmen', exact: true }).click();
	await expect(page.locator('.rest.legacy')).toHaveCount(0);
	await page.goto('/plan');
	const acc = page.locator('#plan-check');
	await expect(acc).not.toHaveAttribute('open', '');
	const summary = acc.locator('> summary');
	await expect(summary).toContainText(/1 × Meiden/);
	await expect(summary).toContainText(/\d+ × mit Behandlungsteam klären/);
	await expect(summary.locator('.tl-flag--avoid')).toBeVisible();
	await expect(summary.locator('.tl-flag--ask')).toBeVisible();

	// Editor: dieselbe Markierung mit Anzahl als Text (nicht nur ein Schild) und an der betroffenen Übung (Review E9)
	await page.goto('/plan/routine?id=own_gk');
	const flags = page.locator('[data-routine-flags]');
	await expect(flags.locator('.tl-flag--avoid')).toHaveText('1 × Meiden');
	await expect(flags.locator('.tl-flag--ask')).toHaveText(/^\d+ × mit Behandlungsteam klären$/);
	await expect(page.locator('.ibtn', { hasText: 'Dips' }).locator('.iflag')).toHaveText('Meiden');
	await expect(page.locator('.ibtn .iflag.tl-flag--ask').first()).toHaveText('Mit Behandlungsteam klären');
	await flags.click();
	await expect(sheet(page, 'Sätze je Muskelgruppe')).toContainText('Dips');
});

