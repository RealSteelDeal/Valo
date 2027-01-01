import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Trainingsprofil (users.coach): Speichern ohne Einschränkungen, Vorschlagskarte, Löschen, offline, Kontowechsel, Picker.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const coachPatches = (db) => db.patches.filter((p) => 'coach' in p).map((p) => p.coach);
// Einwilligungen im Mock-Protokoll (Freunde F6)
const A = { kind: 'a', given: true, text: 'a2', policy: 23, source: 'register', at: '2026-12-04T10:00:00Z' };
const B = (given = true, at = '2026-12-04T10:01:00Z') => ({ kind: 'b', given, text: 'b1', policy: 23, source: 'settings', at });
const SHOULDER = { area: 'schulter', side: '', kind: 'op', avoid: ['dips'], ask: ['overhead', 'abd_er'], note: '' };
const legacy = (page) => page.locator('.rest.legacy');

// E2 (Verschlanken N15): jede Frage ist ein Akkordeon mit der Antwort im Teaser; aufklappen, falls zu
async function question(page, id) {
	const d = page.locator(`#q-${id}`);
	if ((await d.getAttribute('open')) === null) await d.locator(':scope > summary').click();
	await expect(d).toHaveAttribute('open', '');
	return d;
}
// Der Knopf heißt überall „Speichern“ (Lukas 29. 12. 2026, Revision L-Z02 „2 Antworten speichern“); welche Antworten sich
// geändert haben, sagt die Markierung „geändert“
const saveBtn = (page) => page.getByRole('button', { name: 'Speichern', exact: true });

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

	// Zugeklappt: Antwort bzw. „Noch offen“ im Teaser, keine Speicherleiste ohne Änderung (N15)
	await expect(page.locator('#q-exp > summary')).toContainText('Noch offen');
	await expect(page.locator('#q-time > summary')).toContainText('Noch offen · Vorgabe 2× Kraft');
	await expect(saveBtn(page)).toHaveCount(0);
	await expect(page.locator('.savebar')).toHaveCount(0);

	// i-Knopf (N10): Blase „Warum fragen wir das?“ nennt Quellen mit Namen und Link statt nackter Nummern
	const expCard = await question(page, 'exp');
	const infoExp = expCard.getByRole('button', { name: 'Warum: Erfahrung' });
	await expect(infoExp).toHaveAttribute('aria-expanded', 'false');
	await infoExp.click();
	await expect(infoExp).toHaveAttribute('aria-expanded', 'true');
	const whyExp = page.locator('#why-exp');
	await expect(whyExp).toBeVisible();
	await expect(whyExp).toContainText('Wozu braucht die App das?');
	await expect(whyExp).toContainText('schon zum Steuern taugt [ACSM 2009, Helms 2016]');
	await expect(whyExp).not.toContainText('[2]');
	await expect(whyExp.getByRole('link', { name: /ACSM 2009 · Leitlinie/ })).toHaveAttribute('href', /^https:\/\//);
	// Blase direkt unter der Frage: auch in langen Inhalten nach dem Antippen im Bild
	await question(page, 'goal');
	const infoGoal = page.getByRole('button', { name: 'Warum: Ziele' });
	await infoGoal.click();
	await expect(page.locator('#why-goal')).toBeInViewport();
	const below = (await page.locator('#why-goal').boundingBox()).y - (await infoGoal.boundingBox()).y;
	expect(below).toBeLessThan(80);
	await infoGoal.click();

	await page.getByRole('radio', { name: '6 Monate bis 2 Jahre' }).click();
	// Teaser zeigt die aktuelle Antwort, „geändert“ die offene Änderung (Lukas 20. 12. 2026, Revision L-Z03)
	await expect(page.locator('#q-exp > summary')).toContainText('6 Monate bis 2 Jahre');
	await expect(page.locator('#q-exp > summary')).not.toContainText('Noch offen');
	await expect(page.locator('#q-exp > summary')).toContainText('geändert');
	await expect(saveBtn(page)).toBeVisible();
	await question(page, 'time');
	await expect(page.getByRole('textbox', { name: 'Kraft: Tage pro Woche' })).toHaveValue('3'); // Vorgabe nach Erfahrung
	// ungültige Eingabe: Teaser zeigt sie nicht („9× Kraft“), nur „Eingabe prüfen“ (Gegenprüfung 20. 12. 2026)
	await page.getByRole('textbox', { name: 'Kraft: Tage pro Woche' }).fill('9');
	await expect(page.locator('#q-time > summary')).toContainText('Eingabe prüfen');
	await expect(page.locator('#q-time > summary')).not.toContainText('9×');
	await page.getByRole('textbox', { name: 'Kraft: Tage pro Woche' }).fill('3');
	await page.getByRole('button', { name: 'Kraft: Tage pro Woche: 1 weniger' }).click();
	await page.getByRole('radio', { name: '60', exact: true }).click();
	await expect(page.locator('#q-time > summary')).toContainText('2× Kraft');
	await (await question(page, 'focus')).getByRole('button', { name: 'Rücken', exact: true }).click();
	await saveBtn(page).click();
	await expect(page.getByRole('status').filter({ hasText: 'Gespeichert' })).toBeVisible();
	await expect(saveBtn(page)).toHaveCount(0);
	await expect(page.locator('#q-exp > summary')).not.toContainText('geändert');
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
	await sheet.getByRole('radio', { name: /^Meiden: Arm über Schulterhöhe/ }).click();
	await sheet.locator('[data-take]').click();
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
	// E2 (Konzept 3.7): ohne Vorbelegung; Seite, Art und Belastungen erst nach dem Bereich, „Übernehmen“ bis dahin gesperrt
	await expect(sheet.getByRole('radio', { name: 'Knie' })).toHaveAttribute('aria-checked', 'false');
	await expect(sheet.getByRole('radio', { name: 'Schulter', exact: true })).toHaveAttribute('aria-checked', 'false');
	await expect(sheet.getByRole('radio', { name: 'Links' })).toHaveCount(0);
	await expect(sheet.getByText('Erst den Bereich wählen')).toBeVisible();
	await expect(sheet.locator('[data-take]')).toBeDisabled();
	await sheet.getByRole('radio', { name: 'Knie' }).click();
	await expect(sheet.locator('[data-take]')).toBeEnabled();
	// L-Z09: Vorbelegung und Menge stehen vor dem Tipp
	await expect(sheet.locator('[data-preset]')).toHaveText('Für Knie vorgewählt: 2× Nur Hinweis. Das änderst du unter „Belastungen“.');
	await expect(sheet.locator('[data-take]')).toHaveText('2 Belastungen übernehmen');
	await expect(sheet.getByRole('radio', { name: 'Chronisch' })).toHaveAttribute('aria-checked', 'false');
	await expect(sheet.getByRole('radio', { name: /^Hinweis: Tiefe Kniebeugung unter Last$/ })).toHaveAttribute('aria-checked', 'true');
	await sheet.getByRole('radio', { name: 'Links' }).click();
	await sheet.getByRole('radio', { name: 'Chronisch' }).click();
	await sheet.getByText('Notiz (optional)').click();
	await sheet.getByLabel('Notiz', { exact: true }).fill('Notiz-Probe');
	// ein Ausgang (M-05, Landkarte 19. 12. 2026): nur ×, kein „Abbrechen“; mit Eingaben fragt × „Einschränkung verwerfen?“
	await expect(sheet.getByRole('button', { name: 'Abbrechen' })).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Schließen' }).click();
	await expect(sheet.getByText('Einschränkung verwerfen?')).toBeVisible();
	await sheet.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	// Fußzeile fest unten im Sheet
	const foot = sheet.locator('.pbar');
	await expect(foot).toHaveCSS('position', 'sticky');
	await expect(foot.locator('[data-take]')).toBeInViewport();
	await sheet.locator('[data-take]').click();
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
	await question(page, 'exp');
	await page.getByRole('radio', { name: 'Weniger als 6 Monate' }).click();
	await saveBtn(page).click();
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
	await expect(page.locator('#q-exp > summary')).toContainText('Mehr als 2 Jahre');
	await expect(page.locator('#q-time > summary')).toContainText('45 min');
	await question(page, 'exp');
	await expect(page.getByRole('radio', { name: 'Mehr als 2 Jahre' })).toHaveAttribute('aria-checked', 'true');
	// Löschen mit Rückfrage im Sheet (Konzept 3.7), nicht über window.confirm
	await (await question(page, 'data')).getByRole('button', { name: 'Trainingsprofil löschen' }).click();
	const ask = page.getByRole('dialog', { name: 'Trainingsprofil löschen?' });
	await expect(ask).toBeVisible();
	await expect(ask.getByRole('button', { name: 'Abbrechen' })).toBeFocused(); // A43: ConfirmSheet
	await expect(ask.getByRole('button', { name: 'Abbrechen' })).toHaveClass(/secondary/);
	await ask.getByRole('button', { name: 'Trainingsprofil löschen' }).click();
	await expect.poll(() => coachPatches(db).at(-1)).toMatchObject({ v: 1, cleared: true, restrictions: [] });
	expect(Object.keys(coachPatches(db).at(-1)).sort()).toEqual(['cleared', 'restrictions', 'updated', 'v']);
	await expect(page.getByRole('radio', { name: 'Mehr als 2 Jahre' })).toHaveAttribute('aria-checked', 'false');
	await expect(page.locator('#q-exp > summary')).toContainText('Noch offen');
	// Nichts mehr zu löschen: der Bereich „Daten“ entfällt
	await expect(page.locator('#q-data')).toHaveCount(0);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Einschränkungen' })).toBeVisible();
	await expect(legacy(page)).toHaveCount(0);
	await page.goto('/einstellungen');
	await expect(page.getByRole('link', { name: /Trainingsprofil/ })).toContainText('Noch offen');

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
	p.consent = [A, B()]; // seit F6: A Pflicht, Einschränkungen nur mit B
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
	await sheet.locator('[data-take]').click();
	await expect(page.locator('.rest').filter({ hasText: 'Schulter' })).toContainText(/Meiden: .*Dips/);
	row = await openPicker();
	await expect(row).toContainText('Meiden (Schulter)');
});

test('Picker „Einzelne Übungen ausschließen“: Vorauswahl, „Übernehmen (n)“, kein Supersatz-Schalter', async ({ page }) => {
	const db = await mockApi(page);
	db.user.coach = { v: 1, missing: ['bp'] };
	await login(page);
	await openProfile(page);
	await expect(page.locator('#q-eq > summary')).toContainText('1 Übung ausgeschlossen');
	await question(page, 'eq');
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
	await saveBtn(page).click();
	await expect.poll(() => coachPatches(db).at(-1)?.missing).toEqual(['bp', 'lz']);
});

test('Ungespeicherte Änderungen: Verlassen fragt nach', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openProfile(page);
	await question(page, 'exp');
	await page.getByRole('radio', { name: 'Mehr als 2 Jahre' }).click();
	// „Verwerfen“ nimmt die Änderung zurück, die Leiste verschwindet
	await page.getByRole('button', { name: 'Verwerfen' }).click();
	await expect(page.getByRole('radio', { name: 'Mehr als 2 Jahre' })).toHaveAttribute('aria-checked', 'false');
	await expect(saveBtn(page)).toHaveCount(0);
	await page.getByRole('radio', { name: 'Mehr als 2 Jahre' }).click();
	// Rückfrage als Sheet (R7, statt window.confirm); „Abbrechen“ bleibt auf der Seite
	await page.getByRole('button', { name: 'Zurück' }).click();
	const ask = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await ask.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await expect(ask).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Trainingsprofil', level: 1 })).toBeVisible();
	await expect(page.getByRole('radio', { name: 'Mehr als 2 Jahre' })).toHaveAttribute('aria-checked', 'true');
});

test('Trainingsprofil in drei Stufen: jede Frage ein Akkordeon mit Icon, Einschränkungen als offene Karte', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
	await mockApi(page);
	await login(page);
	await openProfile(page);
	await expect(page.locator('main h2.tl-group-label')).toHaveText(['Das Wichtigste', 'Genauer', 'Vorlieben', 'Plan und Löschen']);
	const qs = page.locator('details[id^="q-"]');
	await expect(qs.locator(':scope > summary .dc-title')).toHaveText(['Erfahrung', 'Tage und Zeit', 'Ziele', 'Gesundheit', 'Was fällt schwer?', 'Alltag', 'Schwerpunkt', 'Geräte', 'Aufteilung und Übungen', 'Löschen']);
	for (const d of await qs.all()) {
		await expect(d).not.toHaveAttribute('open', '');
		const icon = d.locator(':scope > summary .dc-icon svg');
		await expect(icon).toHaveCount(1);
		expect((await icon.boundingBox()).width).toBe(20);
	}
	// Einschränkungen stehen zwischen „Das Wichtigste“ und „Genauer“, immer offen, mit Icon im Abschnittstitel
	const res = page.locator('section.card h2');
	await expect(res).toHaveText(['Einschränkungen']);
	await expect(page.locator('section.card [data-suffix]')).toHaveText('speichert sofort'); // L-Z02/L-T54: Speicherart an der Überschrift
	await expect(res.locator('svg[aria-hidden="true"]')).toHaveCount(1);
	const y = async (l) => (await l.boundingBox()).y;
	expect(await y(res)).toBeGreaterThan(await y(page.locator('#q-med')));
	expect(await y(res)).toBeLessThan(await y(page.locator('#q-day')));
	// Ohne Profil nur „Einschränkungen löschen“ (das entscheidet beim Bestandskonto auch den Schulter-Vorschlag)
	await expect(page.locator('#q-data > summary')).toContainText('Einschränkungen löschen');
	await (await question(page, 'data')).getByRole('button', { name: 'Einschränkungen löschen' }).isVisible();
	await expect(page.locator('#q-data').getByRole('button', { name: 'Trainingsprofil löschen' })).toHaveCount(0);
	await expect(page.locator('a.planlink .dc-title')).toHaveText(/Plan/);
});

test('Review E2: Prüffehler im zugeklappten Akkordeon ist markiert, „Speichern“ öffnet es und springt zum Feld; Gruppe ohne Einzelkästen', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	// Akkordeon-Gruppe (N8): Zeilen ohne eigenen Rahmen und Radius, nur eine Trennlinie zwischen ihnen
	const rows = await page.locator('.tl-acc').first().locator(':scope > details').evaluateAll((els) => els.map((el) => {
		const cs = getComputedStyle(el);
		return { left: cs.borderLeftWidth, bottom: cs.borderBottomWidth, top: cs.borderTopWidth, radius: cs.borderTopLeftRadius, bg: cs.backgroundColor };
	}));
	expect(rows.length).toBeGreaterThan(1);
	rows.forEach((r, i) => {
		expect(r).toMatchObject({ left: '0px', bottom: '0px', radius: '0px', bg: 'rgba(0, 0, 0, 0)' });
		expect(r.top).toBe(i === 0 ? '0px' : '1px');
	});

	const day = await question(page, 'day');
	await day.getByRole('radio', { name: 'Sitzend' }).click();
	await day.getByRole('textbox', { name: 'Stunden Sitzen je Tag' }).fill('20');
	await expect(day.locator('.err')).toHaveText('0 bis 16 Stunden');
	await day.locator(':scope > summary').click();
	await expect(day).not.toHaveAttribute('open', '');
	await expect(day.locator(':scope > summary .tl-flag--error')).toHaveText('Eingabe prüfen');
	await expect(page.locator('.savebar')).toContainText('Bitte das markierte Feld prüfen.');
	const save = saveBtn(page);
	await expect(save).toBeEnabled();
	// Hauptaktion einzeilig auch bei 360 px (Speicherleiste)
	await page.setViewportSize({ width: 360, height: 640 });
	const box = await save.boundingBox();
	expect(box.height).toBeLessThanOrEqual(52);
	await save.click();
	await expect(day).toHaveAttribute('open', '');
	await expect(day.getByRole('textbox', { name: 'Stunden Sitzen je Tag' })).toBeFocused();
	expect(coachPatches(db)).toHaveLength(0);
	await day.getByRole('textbox', { name: 'Stunden Sitzen je Tag' }).fill('8');
	await expect(day.locator(':scope > summary .tl-flag--error')).toHaveCount(0);
	await expect(page.locator('.savebar')).not.toContainText('markierte Feld');
	await save.click();
	await expect.poll(() => coachPatches(db).length).toBe(1);
	expect(coachPatches(db)[0]).toMatchObject({ work: 'sitzend', sit_hours: 8 });
});

test('E6 „Was fällt schwer?“: speichert sofort mit Rückgängig, „Speichern“ berührt es nicht, „Automatisch an“ ab BMI 30', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	p.user.profile = { sex: 'f', birth_year: 1980, weight_kg: 90, height_cm: 165 };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	await question(page, 'ease');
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
	await question(page, 'time');
	await page.getByRole('radio', { name: '60', exact: true }).click();
	await saveBtn(page).click();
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
	await question(page, 'ease');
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
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Aufklappen
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	await question(page, 'ease');
	const ease = page.locator('[data-ease]');
	await expect(ease.locator('[data-ease-auto]')).toHaveCount(0);
	const impact = ease.getByRole('switch', { name: /Stoßbelastung/ });
	await expect(impact).not.toBeChecked();
	const row = ease.locator('.swrow').filter({ hasText: 'Stoßbelastung' });
	expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
	await impact.click();
	await expect.poll(() => coachPatches(db).length).toBe(1);
	expect(coachPatches(db)[0].prefs).toEqual({ impact: true });
	await expect(page.getByText('Stoßbelastung: fällt schwer', { exact: true })).toBeVisible();
	await expect(page.locator('#q-ease > summary')).toContainText('Stoßbelastung: fällt schwer');
});

// E2 (Konzept 3.7): Ziele als Chips mit Häkchen; gewählt mit „sehr wichtig“ (G), „Gewichten“ aufklappbar, Zielgewicht-Zeile.
// Nicht gewählt ist ein abgewählter Chip, nie eine getönte Fläche (N7).
test('Ziele: Chips mit Häkchen, „Wie wichtig?“ aufklappbar, Zielgewicht-Zeile, Teaser nach Gewicht', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	p.user.profile = { sex: 'm', birth_year: 1980, weight_kg: 90, height_cm: 180, goal_kg: 85 };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	const goal = await question(page, 'goal');
	const kraft = goal.getByRole('button', { name: 'Kraft', exact: true });
	await expect(kraft).toHaveAttribute('aria-pressed', 'false');
	await expect(goal.getByText('Wie wichtig?')).toHaveCount(0);
	await kraft.click();
	await expect(kraft).toHaveAttribute('aria-pressed', 'true');
	await goal.getByRole('button', { name: 'Gewicht', exact: true }).click();
	await expect(goal.locator('[data-weight-line]')).toBeVisible();
	await expect(goal.locator('[data-weight-line]')).not.toContainText('90');
	await goal.getByText('Wie wichtig?').click();
	await expect(goal.getByRole('radio', { name: 'sehr wichtig: Kraft' })).toHaveAttribute('aria-checked', 'true');
	await expect(goal.getByRole('radio', { name: 'keine Angabe: Kraft' })).toHaveCount(0);
	await goal.getByRole('radio', { name: 'am wichtigsten: Gewicht' }).click();
	await expect(page.locator('#q-goal > summary')).toContainText('geändert');
	await expect(page.locator('#q-goal > summary')).toContainText('Gewicht · Kraft'); // gleich, nicht erst nach dem Speichern
	await saveBtn(page).click();
	await expect(page.locator('#q-goal > summary')).toContainText('Gewicht · Kraft');
	await expect(page.locator('#q-goal > summary')).not.toContainText('geändert');
	await expect.poll(() => coachPatches(db).at(-1)?.goals).toEqual([{ key: 'kraft', weight: 2 }, { key: 'gewicht', weight: 3 }]);
	// Abwählen entfernt das Ziel
	await kraft.click();
	await expect(kraft).toHaveAttribute('aria-pressed', 'false');
	await expect(goal.getByRole('radio', { name: /^Kraft:/ })).toHaveCount(0);
});

test('Plan-Link mit ungespeicherten Änderungen fragt „Erst speichern?“', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	const db = await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	await question(page, 'exp');
	await page.getByRole('radio', { name: 'Mehr als 2 Jahre' }).click();
	await page.locator('a.planlink').click();
	const ask = page.getByRole('dialog', { name: 'Erst speichern?' });
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'Speichern und weiter' }).click();
	await expect(page).toHaveURL(/\/(plan\/aktualisieren|willkommen\?neustart)/);
	await expect.poll(() => coachPatches(db).at(-1)?.experience).toBe('gt2y');
});

// ---------- Freunde F6: Einwilligung B (Konzept freunde.md 3.6) ----------

test('Widerruf B: Schalter unter Konto → Datenschutz setzt restrictions: [] (entschieden), löscht die Klärung; Rückgängig stellt her', async ({ page }) => {
	const p = presetRoutines();
	p.user.coach = { v: 1, experience: 'gt2y', restrictions: [SHOULDER], medical_clearance: 'ja' };
	p.consent = [A, B()];
	const db = await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/einstellungen/daten');
	const set = page.locator('[data-consent-settings]');
	const sw = set.getByRole('switch', { name: 'Gesundheitsangaben (Einwilligung)' });
	await expect(sw).toBeChecked();
	await sw.click();
	await expect.poll(() => db.consent.at(-1)).toMatchObject({ kind: 'b', given: false, source: 'settings' });
	await expect(sw).not.toBeChecked();
	await expect.poll(() => coachPatches(db).at(-1)).toEqual({ v: 1, experience: 'gt2y', restrictions: [] });
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.consent.at(-1)).toMatchObject({ kind: 'b', given: true });
	await expect.poll(() => coachPatches(db).at(-1)).toMatchObject({ restrictions: [SHOULDER], medical_clearance: 'ja' });
	await expect(sw).toBeChecked();

	// noch einmal widerrufen: im Trainingsprofil gesperrt mit Grund, die Vorschlagskarte kommt nicht zurück (entschieden)
	await sw.click();
	await expect.poll(() => db.consent.at(-1)).toMatchObject({ kind: 'b', given: false });
	await openProfile(page);
	await expect(page.locator('[data-b-locked="res"]')).toContainText('braucht die App deine Einwilligung zu Gesundheitsangaben');
	await expect(legacy(page)).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Einschränkung hinzufügen' })).toHaveCount(0);
	await expect(page.locator('#q-med > summary')).toContainText('Einwilligung fehlt');
});

test('Bestandskonto ohne Einwilligung B: Datenschutz nennt „wie bisher“ nur einmal (A27)', async ({ page }) => {
	const p = presetRoutines();
	p.consent = [A];
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/einstellungen/daten');
	const set = page.locator('[data-consent-settings]');
	await expect(set).toContainText('Noch nicht eingewilligt – deine Einschränkungen gelten wie bisher');
	await expect(set.getByText(/wie bisher/)).toHaveCount(1);
});

test('Strip vor Upload: veralteter Spiegel „B erteilt“, anderes Gerät hat widerrufen → Einschränkungen gehen nicht wieder hoch', async ({ page }) => {
	const p = presetRoutines();
	p.user.coach = { v: 1, restrictions: [SHOULDER], medical_clearance: 'nein' };
	p.consent = [A, B()];
	const db = await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	await expect(page.locator('.rest').filter({ hasText: 'Schulter' })).toBeVisible();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-consent')).b.given)).toBe(true);
	db.consent.push(B(false, '2026-12-05T10:00:00Z')); // Widerruf auf einem anderen Gerät
	await (await question(page, 'exp')).getByRole('radio', { name: /Mehr als 2 Jahre/ }).click();
	await saveBtn(page).click();
	await expect.poll(() => coachPatches(db).at(-1)?.experience).toBe('gt2y');
	expect(coachPatches(db).at(-1).restrictions).toEqual([]);
	expect(coachPatches(db).at(-1).medical_clearance).toBeUndefined();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-consent')).b.given)).toBe(false);
});

test('Bestandskonto mit „Nicht jetzt“ (kein B-Eintrag): Einschränkungen, Entscheidung und offener Vorschlag bleiben, nichts gesperrt', async ({ page }) => {
	const p = presetRoutines();
	p.user.coach = { v: 1, restrictions: [{ area: 'knie', side: '', kind: 'chronisch', avoid: ['impact'], ask: [] }], legacy_open: true };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await openProfile(page);
	await expect(page.locator('[data-b-locked]')).toHaveCount(0);
	await expect(legacy(page)).toBeVisible();
	await expect(page.locator('.rest').filter({ hasText: 'Knie' })).toBeVisible();
	await (await question(page, 'exp')).getByRole('radio', { name: /Mehr als 2 Jahre/ }).click();
	await saveBtn(page).click();
	await expect.poll(() => coachPatches(db).at(-1)?.experience).toBe('gt2y');
	expect(coachPatches(db).at(-1)).toMatchObject({ legacy_open: true, restrictions: [{ area: 'knie' }] });
	expect(db.consent).toEqual([]);
});
