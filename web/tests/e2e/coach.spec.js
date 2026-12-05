import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Trainingsprofil (users.coach): Speichern ohne Einschränkungen, Vorschlagskarte, Löschen, offline, Kontowechsel, Picker.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const coachPatches = (db) => db.patches.filter((p) => 'coach' in p).map((p) => p.coach);
const legacy = (page) => page.locator('.rest.legacy');

async function openProfile(page) {
	await page.goto('/einstellungen');
	await page.getByRole('link', { name: /Trainingsprofil/ }).click();
	await expect(page.getByRole('heading', { name: 'Trainingsprofil', level: 1 })).toBeVisible();
}

test('Speichern schreibt das Profil ohne Einschränkungen; „Übernehmen“ macht aus dem Vorschlag eine Einschränkung', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	await expect(page.getByRole('link', { name: /Trainingsprofil/ })).toHaveCount(0);
	await expect(legacy(page)).toContainText('Schulter · operiert');
	await expect(legacy(page)).toContainText('Vorschlag');

	// i-Knopf (N10): Blase „Warum fragen wir das?“ nennt Quellen mit Namen und Link statt nackter Nummern
	const expCard = page.locator('section.card', { has: page.getByRole('heading', { name: 'Erfahrung' }) });
	const infoExp = expCard.getByRole('button', { name: 'Warum: Erfahrung' });
	await expect(infoExp).toHaveAttribute('aria-expanded', 'false');
	await infoExp.click();
	await expect(infoExp).toHaveAttribute('aria-expanded', 'true');
	const whyExp = page.locator('#why-exp');
	await expect(whyExp).toBeVisible();
	await expect(whyExp).toContainText('Warum fragen wir das?');
	await expect(whyExp).toContainText('schon zum Steuern taugt [ACSM 2009, Helms 2016]');
	await expect(whyExp).not.toContainText('[2]');
	await expect(whyExp.getByRole('link', { name: /ACSM 2009 · Leitlinie/ })).toHaveAttribute('href', /^https:\/\//);
	// Blase direkt unter dem Kartentitel: auch in langen Karten nach dem Antippen im Bild
	const infoGoal = page.getByRole('button', { name: 'Warum: Ziele' });
	await infoGoal.click();
	await expect(page.locator('#why-goal')).toBeInViewport();
	const below = (await page.locator('#why-goal').boundingBox()).y - (await infoGoal.boundingBox()).y;
	expect(below).toBeLessThan(80);
	await infoGoal.click();

	await page.getByRole('radio', { name: '6 Monate bis 2 Jahre' }).click();
	await expect(page.getByRole('textbox', { name: 'Krafttage pro Woche' })).toHaveValue('3'); // Vorgabe nach Erfahrung
	await page.getByRole('button', { name: 'Krafttage pro Woche: 1 weniger' }).click();
	await page.getByRole('radio', { name: '60', exact: true }).click();
	await page.getByRole('button', { name: 'Rücken', exact: true }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Gespeichert' })).toBeVisible();
	await expect.poll(() => coachPatches(db).length).toBe(1);
	const saved = coachPatches(db)[0];
	expect(saved).toMatchObject({ v: 1, experience: '6m_2y', days: { kraft: 2 }, minutes: 60, focus: ['ruecken'] });
	expect(saved).not.toHaveProperty('restrictions');
	await expect(legacy(page)).toBeVisible();

	await legacy(page).getByRole('button', { name: 'Übernehmen', exact: true }).click();
	await expect.poll(() => coachPatches(db).length).toBe(2);
	const r = coachPatches(db)[1].restrictions;
	expect(r).toHaveLength(1);
	expect(r[0].avoid).toEqual(expect.arrayContaining(['dips']));
	expect(r[0].ask).toEqual(expect.arrayContaining(['overhead']));
	expect(coachPatches(db)[1].experience).toBe('6m_2y'); // das übrige Profil bleibt
	await expect(legacy(page)).toHaveCount(0);
	const card = page.locator('.rest').filter({ hasText: 'Schulter · operiert' });
	await expect(card).toContainText('Meiden: Dips');
	await expect(card.getByRole('button', { name: 'Bearbeiten' })).toBeVisible();

	// Bearbeiten im Sheet: „Arm über Schulterhöhe“ auf Meiden
	await card.getByRole('button', { name: 'Bearbeiten' }).click();
	const sheet = page.getByRole('dialog', { name: 'Einschränkung' });
	await sheet.getByRole('radio', { name: /^Arm über Schulterhöhe.*: Meiden$/ }).click();
	await sheet.getByRole('button', { name: 'Übernehmen', exact: true }).click();
	await expect.poll(() => coachPatches(db).at(-1).restrictions[0].avoid).toContain('overhead');
	expect(coachPatches(db).at(-1).restrictions[0].ask).not.toContain('overhead');

	// Löschen mit Rückgängig
	await card.getByRole('button', { name: 'Löschen' }).click();
	await expect.poll(() => coachPatches(db).at(-1).restrictions).toEqual([]);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => coachPatches(db).at(-1).restrictions?.length).toBe(1);
	await expect(page.locator('.rest').filter({ hasText: 'Schulter · operiert' })).toBeVisible();
});

test('„Nicht übernehmen“ speichert eine leere Liste, Rückgängig macht die Entscheidung rückgängig', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	await legacy(page).getByRole('button', { name: 'Nicht übernehmen' }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.restrictions).toEqual([]);
	await expect(legacy(page)).toHaveCount(0);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(legacy(page)).toBeVisible();
	await expect.poll(() => coachPatches(db).at(-1)).not.toHaveProperty('restrictions');
});

test('Neue Einschränkung: Vorschläge des Bereichs vorgewählt, Notiz', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	await page.getByRole('button', { name: 'Einschränkung hinzufügen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Einschränkung' });
	await sheet.getByRole('radio', { name: 'Knie' }).click();
	await expect(sheet.getByRole('radio', { name: /^Tiefe Kniebeugung unter Last: Hinweis$/ })).toHaveAttribute('aria-checked', 'true');
	await sheet.getByRole('radio', { name: 'Links' }).click();
	await sheet.getByRole('radio', { name: 'Chronisch' }).click();
	await sheet.getByLabel('Notiz (optional)').fill('Notiz-Probe');
	await sheet.getByRole('button', { name: 'Übernehmen', exact: true }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.restrictions).toEqual([
		{ area: 'knie', side: 'l', kind: 'chronisch', avoid: [], ask: ['deep_knee', 'impact'], note: 'Notiz-Probe' }
	]);
	await expect(page.locator('.rest').filter({ hasText: 'Knie · chronisch · links' })).toContainText('Nur Hinweis: Tiefe Kniebeugung, Sprünge');
	// Eine andere Einschränkung entscheidet nicht über den Schulter-Vorschlag: Karte und Meiden-Regel bleiben
	expect(coachPatches(db).at(-1).legacy_open).toBe(true);
	await expect(legacy(page)).toBeVisible();
	await legacy(page).getByRole('button', { name: 'Übernehmen', exact: true }).click();
	await expect.poll(() => coachPatches(db).at(-1).restrictions.map((r) => r.area)).toEqual(['knie', 'schulter']);
	expect(coachPatches(db).at(-1)).not.toHaveProperty('legacy_open');
	await expect(legacy(page)).toHaveCount(0);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => coachPatches(db).at(-1).restrictions.map((r) => r.area)).toEqual(['knie']);
	expect(coachPatches(db).at(-1).legacy_open).toBe(true);
	await expect(legacy(page)).toBeVisible();
});

test('Offline gespeichert, später hochgeladen', async ({ page }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline });
	await login(page);
	await openProfile(page);
	offline = true;
	await page.getByRole('radio', { name: 'Weniger als 6 Monate' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Gespeichert – wird hochgeladen, sobald Netz da ist')).toBeVisible();
	expect(coachPatches(db)).toEqual([]);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-coach')).value.experience)).toBe('lt6m');
	offline = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect.poll(() => db.user.coach?.experience).toBe('lt6m');
});

test('„Trainingsprofil löschen“ hinterlässt einen Grabstein, die Vorschlagskarte kommt nicht wieder; Kontowechsel löscht tl-coach', async ({ page }) => {
	const db = await mockApi(page);
	db.user.coach = { v: 1, experience: 'gt2y', minutes: 45 };
	await login(page);
	await openProfile(page);
	await expect(page.getByRole('radio', { name: 'Mehr als 2 Jahre' })).toHaveAttribute('aria-checked', 'true');
	page.on('dialog', (d) => d.accept());
	await page.getByRole('button', { name: 'Trainingsprofil löschen' }).click();
	await expect.poll(() => coachPatches(db).at(-1)).toMatchObject({ v: 1, cleared: true, restrictions: [] });
	expect(Object.keys(coachPatches(db).at(-1)).sort()).toEqual(['cleared', 'restrictions', 'updated', 'v']);
	await expect(page.getByRole('radio', { name: 'Mehr als 2 Jahre' })).toHaveAttribute('aria-checked', 'false');
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Einschränkungen' })).toBeVisible();
	await expect(legacy(page)).toHaveCount(0);
	await page.goto('/einstellungen');
	await expect(page.getByRole('link', { name: /Trainingsprofil/ })).toContainText('Noch nicht ausgefüllt');

	// Anderes Konto auf diesem Gerät: tl-coach gehört dem Konto und wird gelöscht
	expect(await page.evaluate(() => localStorage.getItem('tl-coach'))).not.toBeNull();
	let loads = 0;
	const onLoad = () => loads++;
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'anderes-konto');
		localStorage.setItem('tl-coach', JSON.stringify({ value: { v: 1, experience: 'none' }, dirty: false }));
	});
	page.on('load', onLoad);
	await page.reload();
	await expect.poll(() => loads).toBe(2);
	page.off('load', onLoad);
	// Das fremde Profil ist weg; danach steht höchstens wieder der Stand dieses Kontos vom Server da
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-coach') || 'null')?.value?.experience)).toBeUndefined();
});

test('Neues Konto (nach dem Stichtag angelegt): keine Vorschlagskarte, kein Meiden-Rückfall im Picker; eigene Einschränkung wirkt', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	p.user.created = '2026-12-04 10:00:00.000Z';
	p.exercises = [{ id: 'ex_dips', key: 'xdips001.u.u1', name: 'Dips', kind: 'kraft', user: 'u1', muscles: ['trizeps'], tracking: 'weight_reps', archived: false, hint: '', help: {} }];
	await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	await expect(page.getByRole('button', { name: 'Einschränkung hinzufügen' })).toBeVisible();
	await expect(legacy(page)).toHaveCount(0);
	await expect(page.getByText('Schulter · operiert')).toHaveCount(0);

	const openPicker = async () => {
		await page.goto('/plan/routine?id=own_gk');
		await page.getByRole('article', { name: 'Block Kraft', exact: true }).getByRole('button', { name: 'Übungen hinzufügen' }).click();
		const picker = page.getByRole('dialog', { name: 'Übungen hinzufügen', exact: true });
		await picker.getByRole('searchbox').or(picker.getByRole('textbox')).first().fill('Dips');
		return picker.locator('.prow', { hasText: 'Dips' }).first();
	};
	let row = await openPicker();
	await expect(row).toBeVisible();
	await expect(row).not.toContainText('Meiden');
	await expect(row.locator('.flag')).toHaveCount(0);

	// Eine selbst angelegte Schulter-Einschränkung wirkt wie bei jedem Konto
	await openProfile(page);
	await page.getByRole('button', { name: 'Einschränkung hinzufügen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Einschränkung' });
	await sheet.getByRole('radio', { name: 'Schulter', exact: true }).click();
	await sheet.getByRole('button', { name: 'Übernehmen', exact: true }).click();
	await expect(page.locator('.rest').filter({ hasText: 'Schulter' })).toContainText(/Meiden: .*Dips/);
	row = await openPicker();
	await expect(row).toContainText('Meiden (Schulter)');
});

test('Picker „Einzelne Übungen ausschließen“: Vorauswahl, „Übernehmen (n)“, kein Supersatz-Schalter', async ({ page }) => {
	const db = await mockApi(page);
	db.user.coach = { v: 1, missing: ['bp'] };
	await login(page);
	await openProfile(page);
	await page.getByRole('button', { name: 'Einzelne Übungen ausschließen (1)' }).click();
	const picker = page.getByRole('dialog', { name: 'Übungen ausschließen' });
	await expect(picker.getByRole('button', { name: /^Beinpresse/ })).toHaveAttribute('aria-pressed', 'true');
	await expect(picker.getByRole('button', { name: 'Übernehmen (1)' })).toBeVisible();
	await picker.getByRole('button', { name: /^Latzug, enger neutraler Griff/ }).click();
	await expect(picker.getByRole('switch')).toHaveCount(0);
	await expect(picker.getByText('Eigene Übung anlegen')).toHaveCount(0);
	await picker.getByRole('button', { name: 'Übernehmen (2)' }).click();
	await expect(picker).toBeHidden();
	await expect(page.getByRole('button', { name: 'Einzelne Übungen ausschließen (2)' })).toBeVisible();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.missing).toEqual(['bp', 'lz']);
});

test('Ungespeicherte Änderungen: Verlassen fragt nach', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openProfile(page);
	await page.getByRole('radio', { name: 'Mehr als 2 Jahre' }).click();
	let asked = '';
	page.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
	await page.getByRole('button', { name: 'Zurück' }).click();
	await expect.poll(() => asked).toBe('Änderungen verwerfen?');
	await expect(page.getByRole('heading', { name: 'Trainingsprofil', level: 1 })).toBeVisible();
});

test('Jede Karte des Trainingsprofils trägt ein Icon in der Überschrift', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openProfile(page);
	const titles = page.locator('section.card h2');
	await expect(titles).toHaveCount(11);
	for (const h of await titles.all()) {
		await expect(h.locator('svg[aria-hidden="true"]')).toHaveCount(1);
		const box = await h.locator('svg').boundingBox();
		expect(box.width).toBe(20);
	}
	await expect(titles).toHaveText(['Erfahrung', 'Alltag', 'Tage und Zeit', 'Ziele', 'Schwerpunkt', 'Geräte', 'Einschränkungen', 'Gesundheit', 'Vorlieben', 'Plan', 'Daten']);
});

test('E6 „Was fällt schwer?“: speichert sofort mit Rückgängig, „Speichern“ berührt es nicht, „Automatisch an“ ab BMI 30', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	p.user.profile = { sex: 'f', birth_year: 1980, weight_kg: 90, height_cm: 165 };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	const ease = page.locator('[data-ease]');
	const floor = ease.getByRole('switch', { name: /Am Boden/ });
	const impact = ease.getByRole('switch', { name: /Stoßbelastung/ });
	await expect(ease.locator('[data-ease-auto]')).toContainText('Am Boden und Stoßbelastung: automatisch an (BMI\u00a0≥\u00a030)');
	await expect(floor).toBeChecked();
	await expect(impact).toBeChecked();
	await expect(ease).not.toContainText('90');

	// „Nicht nötig“: beide offenen aus, mit Rückgängig
	await ease.getByRole('button', { name: 'Nicht nötig' }).click();
	await expect(ease.locator('[data-ease-auto]')).toHaveCount(0);
	await expect(floor).not.toBeChecked();
	await expect.poll(() => coachPatches(db).length).toBe(1);
	expect(coachPatches(db)[0].prefs).toEqual({ floor: false, impact: false });
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(ease.locator('[data-ease-auto]')).toBeVisible();
	await expect.poll(() => coachPatches(db).length).toBe(2);
	expect(coachPatches(db)[1].prefs).toEqual({});

	// Eigene Angabe: „Am Boden“ aus → gespeichert, Automatik gilt nur noch für „Stoßbelastung“
	await floor.click();
	await expect(floor).not.toBeChecked();
	await expect.poll(() => coachPatches(db).length).toBe(3);
	expect(coachPatches(db)[2].prefs).toEqual({ floor: false });
	await expect(ease.locator('[data-ease-auto]')).toHaveText(/^Stoßbelastung: automatisch an/);
	await floor.click();
	await expect(floor).toBeChecked();
	await expect.poll(() => coachPatches(db).length).toBe(4);
	expect(coachPatches(db)[3].prefs).toEqual({ floor: true });

	// „Speichern“ unten lässt floor/impact unberührt
	await page.getByRole('radio', { name: '60', exact: true }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => coachPatches(db).length).toBe(5);
	expect(coachPatches(db)[4].prefs).toMatchObject({ floor: true });
	expect(coachPatches(db)[4].prefs).not.toHaveProperty('impact');
	expect(coachPatches(db)[4].minutes).toBe(60);
});

test('E6 „Was fällt schwer?“: Einschränkung mit Stoßbelastung zeigt den Schalter an (gesperrt); „Nicht nötig“ in Info-Farbe', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	p.user.profile = { sex: 'f', birth_year: 1980, weight_kg: 90, height_cm: 165 };
	p.user.coach = { v: 1, restrictions: [{ area: 'knie', side: '', kind: 'chronisch', avoid: ['impact'], ask: [] }] };
	await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	const ease = page.locator('[data-ease]');
	const impact = ease.getByRole('switch', { name: /Stoßbelastung/ });
	await expect(impact).toBeChecked();
	await expect(impact).toBeDisabled();
	await expect(ease.locator('.swrow').filter({ hasText: 'Stoßbelastung' })).toContainText('an wegen deiner Einschränkung');
	// Die Automatik betrifft nur noch „Am Boden“; die Zeile nennt den Schalter
	await expect(ease.locator('[data-ease-auto]')).toHaveText(/^Am Boden: automatisch an/);
	const btn = ease.getByRole('button', { name: 'Nicht nötig' });
	const color = (sel) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).color, sel);
	const info = await page.evaluate(() => {
		const el = document.createElement('span');
		el.style.color = 'var(--info-ink)';
		document.body.append(el);
		const c = getComputedStyle(el).color;
		el.remove();
		return c;
	});
	await expect(btn).toBeVisible();
	expect(await color('[data-ease-auto] button')).toBe(info);
});

test('E6 „Was fällt schwer?“: ohne Körperdaten aus, kein „Automatisch an“; Schalter 44 px', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	const ease = page.locator('[data-ease]');
	await expect(ease.locator('[data-ease-auto]')).toHaveCount(0);
	const impact = ease.getByRole('switch', { name: /Stoßbelastung/ });
	await expect(impact).not.toBeChecked();
	const row = ease.locator('.swrow').filter({ hasText: 'Stoßbelastung' });
	expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
	await impact.click();
	await expect.poll(() => coachPatches(db).length).toBe(1);
	expect(coachPatches(db)[0].prefs).toEqual({ impact: true });
	await expect(page.getByText('Stoßbelastung: fällt schwer')).toBeVisible();
});

// Verschlanken S2, Prüfung: Ein unbeantwortetes Ziel („–“ = keine Angabe) ist gewählt, aber neutral; erst eine echte
// Gewichtung ist getönt. Die Akzentfarbe zeigt nie das Fehlen einer Wahl.
test('Ziele: „–“ gewählt neutral, eine Gewichtung getönt', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openProfile(page);
	const empty = page.getByRole('radio', { name: 'Kraft: keine Angabe' });
	const weight = page.getByRole('radio', { name: 'Kraft: wichtig', exact: true });
	await expect(empty).toHaveAttribute('aria-checked', 'true');
	const look = (l) => l.evaluate((el) => {
		const probe = document.createElement('i'); probe.style.cssText = 'display:none;background:var(--primary-soft);color:var(--card)'; el.append(probe);
		const c = getComputedStyle(el), p = getComputedStyle(probe); const out = { bg: c.backgroundColor, soft: p.backgroundColor, card: p.color };
		probe.remove(); return out;
	});
	const a = await look(empty);
	expect(a.bg).toBe(a.card);
	await weight.click();
	await expect(weight).toHaveAttribute('aria-checked', 'true');
	await expect(empty).toHaveAttribute('aria-checked', 'false');
	const b = await look(weight);
	expect(b.bg).toBe(b.soft);
});
