import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, startRoutine, goToStep, pickerFilter, cardMenu } from '../helpers/mock-api.js';
import { openPlanPreview } from '../helpers/onboarding.js';

// Katalog 3: Gerätefilter im Picker, Ausrüstung im Trainingsprofil, Planvorschlag zuhause.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const coachPatches = (db) => db.patches.filter((p) => 'coach' in p).map((p) => p.coach);

// Seit E2 (Verschlanken N15) ist jede Frage ein Akkordeon: hier „Geräte“ aufklappen
async function openProfile(page) {
	await page.goto('/einstellungen/training');
	await expect(page.getByRole('heading', { name: 'Trainingsprofil', level: 1 })).toBeVisible();
	await page.locator('#q-eq > summary').click();
	await expect(page.locator('#q-eq')).toHaveAttribute('open', '');
}

async function openPicker(page) {
	await page.getByRole('button', { name: /^Einzelne Übungen ausschließen/ }).click();
	const picker = page.getByRole('dialog', { name: 'Übungen ausschließen' });
	await expect(picker).toBeVisible();
	return picker;
}

test('Trainingsprofil: Zuhause → „Was hast du zuhause?“ → Kurzhanteln → Speichern schreibt coach.gear', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	await expect(page.getByText('Was hast du zuhause?')).toHaveCount(0);
	await page.getByRole('radio', { name: 'Zuhause' }).click();
	const gear = page.getByRole('group', { name: 'Was hast du zuhause?' });
	await expect(gear).toBeVisible();
	await expect(gear.getByRole('button', { name: 'Kabelzug' })).toHaveCount(0);
	await expect(page.getByText('Boden, Wand, Stuhl und Treppe zählen immer.', { exact: false })).toBeVisible();
	await gear.getByRole('button', { name: 'Kurzhanteln' }).click();
	await expect(gear.getByRole('button', { name: 'Kurzhanteln' })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: /^(Speichern|\d+ Antwort(en)? speichern)$/ }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.gear).toEqual(['kurzhantel']);
	expect(coachPatches(db).at(-1).equipment).toBe('zuhause');
	await expect(page.locator('#q-eq > summary')).toContainText('Zuhause · 1 Gerät');

	// Kleines Studio: alles vorausgewählt, abwählen
	await page.getByRole('radio', { name: 'Kleines Studio' }).click();
	const there = page.getByRole('group', { name: 'Was gibt es dort?' });
	await expect(there.getByRole('button', { name: 'Kurzhanteln' })).toHaveAttribute('aria-pressed', 'true');
	await expect(there.getByRole('button', { name: 'Kabelzug' })).toBeVisible();
});

test('Geräte je Modus getrennt: Kleines Studio → Zuhause speichert kein Kabel und keine Maschine; zurück bleibt die Studio-Auswahl', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	await page.getByRole('radio', { name: 'Kleines Studio' }).click();
	const there = page.getByRole('group', { name: 'Was gibt es dort?' });
	await expect(there.getByRole('button')).toHaveCount(12);
	for (const b of await there.getByRole('button').all()) await expect(b).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByText('Der Planvorschlag nimmt nur Übungen mit diesen Geräten.')).toBeVisible();
	await there.getByRole('button', { name: 'Maschinen' }).click();
	await expect(there.getByRole('button', { name: 'Maschinen' })).toHaveAttribute('aria-pressed', 'false');

	await page.getByRole('radio', { name: 'Zuhause' }).click();
	const home = page.getByRole('group', { name: 'Was hast du zuhause?' });
	for (const b of await home.getByRole('button').all()) await expect(b).toHaveAttribute('aria-pressed', 'false');
	await home.getByRole('button', { name: 'Kurzhanteln' }).click();
	await home.getByRole('button', { name: 'Widerstandsband' }).click();
	await page.getByRole('button', { name: /^(Speichern|\d+ Antwort(en)? speichern)$/ }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.gear).toEqual(['kurzhantel', 'band']);
	expect(coachPatches(db).at(-1).equipment).toBe('zuhause');

	// Zurück ins kleine Studio: dessen Auswahl (ohne Maschinen) kommt wieder
	await page.getByRole('radio', { name: 'Kleines Studio' }).click();
	await expect(there.getByRole('button', { name: 'Maschinen' })).toHaveAttribute('aria-pressed', 'false');
	await expect(there.getByRole('button', { name: 'Kabelzug' })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: /^(Speichern|\d+ Antwort(en)? speichern)$/ }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.equipment).toBe('studio_klein');
	expect(coachPatches(db).at(-1).gear).toHaveLength(11);
	expect(coachPatches(db).at(-1).gear).not.toContain('maschine');
});

test('Kleines Studio ohne Antwort: alle Chips gewählt, der erste Tipp wählt genau ein Gerät ab', async ({ page }) => {
	const db = await mockApi(page);
	db.user.coach = { v: 1, equipment: 'studio_klein', days: { kraft: 2 } };
	await login(page);
	await openProfile(page);
	const there = page.getByRole('group', { name: 'Was gibt es dort?' });
	for (const b of await there.getByRole('button').all()) await expect(b).toHaveAttribute('aria-pressed', 'true');
	await there.getByRole('button', { name: 'Maschinen' }).click();
	await expect(there.getByRole('button', { name: 'Maschinen' })).toHaveAttribute('aria-pressed', 'false');
	await expect(there.getByRole('button', { name: 'Kurzhanteln' })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: /^(Speichern|\d+ Antwort(en)? speichern)$/ }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.gear?.length).toBe(11);
	expect(coachPatches(db).at(-1).gear).not.toContain('maschine');
});

test('Picker im Trainingsprofil folgt dem Formular: Zuhause mit Kurzhanteln, noch nicht gespeichert', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openProfile(page);
	await page.getByRole('radio', { name: 'Zuhause' }).click();
	await page.getByRole('group', { name: 'Was hast du zuhause?' }).getByRole('button', { name: 'Kurzhanteln' }).click();
	const picker = await openPicker(page);
	await pickerFilter(picker, 'Gerät', 'Meine Geräte');
	await expect(picker.getByRole('button', { name: /^Hammer-Curls/ })).toBeVisible();
	await expect(picker.getByRole('button', { name: /^Beinpresse/ })).toHaveCount(0);
});

test('Einheit: Zone 2 draußen zeigt die Aktivität statt der Studiogeräte, Draußen zuerst in der Auswahl', async ({ page }) => {
	const preset = presetRoutines();
	const gk = preset.templates.find((t) => t.id === 'own_gk');
	const z2 = gk.blocks.find((b) => b.id === 'cardio');
	Object.assign(z2, { name: 'Zone 2 · draußen', hint: 'Zügig gehen, bergauf gehen oder locker laufen – Sprechen geht noch.' });
	z2.cardio = { role: 'main', zone2: true, activity: 'gehen', watts: 0, speed_kmh: 0, incline_pct: 0 };
	await mockApi(page, { preset });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Zone 2 · draußen');
	const step = page.locator('section.step');
	await expect(step.getByRole('heading', { level: 3 })).toHaveText('Gehen (draußen)');
	await expect(step.getByText('Laufband mit Steigung', { exact: false })).toHaveCount(0);
	await expect(step.getByRole('button', { name: /^Anleitung:/ })).toHaveCount(0);
	// Gerät aus der Vorgabe gesetzt: „Aktivität ändern“ im Kopf der Karte statt der Auswahl (E8, 18. 12. 2026); der Name steht im
	// Kartentitel und nicht ein zweites Mal in der Zeile (Review E8, keine Dublette)
	await expect(step.locator('.devchange')).toHaveText('Aktivität ändern');
	await step.getByRole('button', { name: /^(Aktivität ändern|Ändern): Aktivität .*, Gehen \(draußen\)$/ }).click();
	await expect(step.getByRole('radiogroup', { name: /^Aktivität/ }).getByRole('radio').first()).toHaveText('Gehen (draußen)');
	await step.getByRole('radio', { name: 'Laufen (draußen)' }).click();
	await expect(step.getByRole('heading', { level: 3 })).toHaveText('Laufen (draußen)');
});

test('Tauschen zuhause mit wenigen Geräten (V19 b): Vorschläge nur ohne Gerät, Gerätefilter erst nach „Andere Übung suchen“, ohne Vorschlag gleich die Suche', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	db.user.coach = { v: 1, equipment: 'zuhause', gear: [] };
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await cardMenu(page, 'Beinpresse', 'Alternative für Beinpresse');
	const sug = page.getByRole('dialog', { name: 'Statt Beinpresse' });
	const rows = sug.getByRole('list', { name: 'Vorschläge' }).locator('li.prow');
	await expect(rows).toHaveCount(3);
	for (const meta of await rows.locator('.pick small:not(.flag):not(.lastline)').allInnerTexts()) expect(meta).toContain('ohne Gerät');
	await expect(sug.getByRole('button', { name: /Filter ändern$/ })).toHaveCount(0);
	await sug.getByRole('button', { name: 'Andere Übung suchen' }).click();
	const picker = page.getByRole('dialog', { name: 'Statt Beinpresse' });
	await expect(picker.getByRole('searchbox')).toBeVisible();
	await picker.getByRole('button', { name: /Filter ändern$/ }).click();
	await expect(picker.getByRole('radiogroup', { name: 'Gerät' }).getByRole('radio', { name: 'Meine Geräte' })).toBeVisible();
	await picker.getByRole('button', { name: 'Zurück', exact: true }).click();
	// In der Suche bleiben Übungen mit Gerät wählbar (Beinstrecker ist eine Alternative der Beinpresse)
	await expect(picker.locator('section.psec').first()).toContainText('Beinstrecker an der Maschine');
	await page.keyboard.press('Escape');
	await expect(picker).toHaveCount(0);

	// Latzug: zuhause ohne Band und Stange kein gleichwertiger Ersatz → gleich die Suche, keine leere Vorschlagsliste
	await goToStep(page, 'Latzug');
	await cardMenu(page, 'Latzug', 'Alternative für Latzug');
	const lz = page.getByRole('dialog', { name: 'Statt Latzug' }); // Titel wie mit Vorschlägen
	await expect(lz.getByRole('searchbox')).toBeVisible();
	await expect(lz.locator('[data-swap-suggest]')).toHaveCount(0);
	await expect(lz.getByRole('button', { name: 'Zurück zu den Vorschlägen' })).toHaveCount(0);
	// ein Satz, warum keine Vorschläge kommen
	await expect(lz.locator('[data-swap-none]')).toHaveText('Kein gleichwertiger Ersatz passend zu deinem Plan und deinen Geräten – such dir eine Übung aus.');
});

test('Picker: Filter „Gerät“ – Ohne Gerät, Langhantel & SZ, Meine Geräte; Zeile mit Bild und Gerät', async ({ page }) => {
	const db = await mockApi(page);
	db.user.coach = { v: 1, equipment: 'zuhause', gear: ['kurzhantel'] };
	await login(page);
	await openProfile(page);
	const picker = await openPicker(page);
	await picker.getByRole('button', { name: /Filter ändern$/ }).click();
	await expect(picker.getByRole('radiogroup', { name: 'Gerät' }).getByRole('radio')).toHaveText(['Alle', 'Meine Geräte', 'Ohne Gerät', 'Kurzhantel', 'Kettlebell', 'Band', 'Klimmzugstange', 'Langhantel & SZ', 'Kabelzug', 'Maschine']);
	await picker.getByRole('button', { name: 'Zurück', exact: true }).click();
	const names = picker.locator('.pick b');
	await expect(picker.locator('.pick .tl-thumb').first()).toBeVisible();

	await pickerFilter(picker, 'Gerät', 'Ohne Gerät');
	await expect(picker.getByRole('button', { name: 'Kraft · Ohne Gerät: Filter ändern', exact: true })).toBeVisible(); // Zustand am Knopf
	await expect(picker.getByRole('button', { name: /^Liegestütz\b/ }).first()).toBeVisible();
	await expect(picker.getByRole('button', { name: /^Beinpresse/ })).toHaveCount(0);
	for (const meta of await picker.locator('.pick small:not(.flag):not(.lastline)').allInnerTexts()) expect(meta).toContain('ohne Gerät');

	await pickerFilter(picker, 'Gerät', 'Langhantel & SZ');
	await expect(names).toHaveCount(17);
	await expect(picker.getByRole('button', { name: /^Bankdrücken \(Langhantel\)/ }).locator('small').first()).toHaveText('Langhantel');

	await pickerFilter(picker, 'Gerät', 'Meine Geräte');
	await expect(picker.getByRole('button', { name: /^Hammer-Curls/ })).toBeVisible();
	await expect(picker.getByRole('button', { name: /^Bankdrücken \(Kurzhantel\)/ })).toHaveCount(0);
	// „Alle“ zeigt wieder alles
	await pickerFilter(picker, 'Gerät', 'Alle');
	await expect(picker.getByRole('button', { name: /^Beinpresse/ })).toBeVisible();
});

test('Picker im Studio ohne „Meine Geräte“; Bestandskonto: Meiden bei Bankdrücken (Langhantel) und Pike Push-up', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openProfile(page);
	const picker = await openPicker(page);
	await picker.getByRole('button', { name: /Filter ändern$/ }).click();
	await expect(picker.getByRole('radiogroup', { name: 'Gerät' }).getByRole('radio', { name: 'Meine Geräte' })).toHaveCount(0);
	await picker.getByRole('button', { name: 'Zurück', exact: true }).click();
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Bankdrücken (Langhantel)');
	await expect(picker.getByRole('button', { name: /^Bankdrücken \(Langhantel\)/ })).toContainText('Meiden (Schulter)');
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Pike');
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).toContainText('Meiden (Schulter)');
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).toContainText('ohne Gerät'); // Erfassung steht seit 18. 12. 2026 in der Anleitung
});

test('Picker, neues Konto ohne Einschränkung: keine Markierung an Pike Push-up', async ({ page }) => {
	const db = await mockApi(page);
	db.user.created = '2026-12-10 09:00:00.000Z';
	db.user.onboarding = { ...db.user.onboarding, state: 'later' }; // sonst führt Start gleich zu /willkommen
	db.consent.push({ kind: 'a', given: true, text: 'a2', policy: 24, source: 'register', at: '2026-12-10T09:00:00Z' }); // seit F6 Pflicht
	await login(page);
	await openProfile(page);
	const picker = await openPicker(page);
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Pike');
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).toBeVisible();
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).not.toContainText('Meiden');
});

test('Plan vorschlagen zuhause ohne Gerät: keine Maschinen und Kabel, Ausdauer draußen, Hinweis zur Ausrüstung', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	p.user.coach = { v: 1, equipment: 'zuhause', days: { kraft: 2, ausdauer: 0 }, minutes: 45, restrictions: [], prefs: { split: 'ganzkoerper', supersets: true, likes: [], dislikes: [] } };
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/plan');
	const s = await openPlanPreview(page);
	await expect(s).toContainText('Ausdauer · draußen');
	await expect(s).toContainText('Kniebeuge');
	await expect(s.locator('.pp-warn')).toContainText('Keine Übung für Ziehen senkrecht mit deinen Geräten – möglich mit Widerstandsband oder Klimmzugstange, z.\u00a0B. Latzug (Band) oder Negative Klimmzüge');
	for (const name of ['Beinpresse', 'Latzug, enger neutraler Griff', 'Rudern am Kabel, neutral', 'Brustpresse']) await expect(s.locator('.pp-itx', { hasText: new RegExp(`^${name} ·`) })).toHaveCount(0);
});

// Korrektur B8: Der Katalog unter /plan/uebungen zeigt dieselbe Meta-Zeile (mit Gerät) und dieselbe Markierung wie der
// Picker – Meiden nie verstecken (Bestandskonto mit der bisherigen Schulterregel).
test('/plan/uebungen: Meiden-Markierung und Gerät wie im Picker (Bestandskonto)', async ({ page }) => {
	// Eigene Übung mit gemiedener Belastung (aus dem Namen abgeleitet): auch unter „Eigene Übungen“ markiert
	await mockApi(page, { preset: { exercises: [{ id: 'ex_dips', key: 'xdips001.u.u1', name: 'Dips am Barren', kind: 'kraft', user: 'u1', muscles: ['trizeps'], tracking: 'weight_reps', archived: false, hint: '', help: {} }] } });
	await login(page);
	await openProfile(page);
	const picker = await openPicker(page);
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Bankdrücken (Kurzhantel)');
	const pick = picker.getByRole('button', { name: /^Bankdrücken \(Kurzhantel\)/ });
	await expect(pick).toContainText('Meiden (Schulter)');
	const meta = (await pick.locator('small').first().textContent()).trim();
	await page.keyboard.press('Escape');
	await page.goto('/plan/uebungen');
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Bankdrücken (Kurzhantel)');
	const row = page.getByRole('button', { name: /^Bankdrücken \(Kurzhantel\): Anleitung/ });
	await expect(row).toContainText('Meiden (Schulter)');
	await expect(row).toHaveAccessibleName('Bankdrücken (Kurzhantel): Anleitung – Meiden (Schulter)');
	// Katalog-Zeile (18. 12. 2026): nur das Gerät, Bild statt Muskel- und Erfassungstext
	await expect(row.locator('small').first()).toHaveText('Kurzhantel');
	expect(meta).toContain('Kurzhantel');
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill(''); // die Suche filtert seit 18. 12. 2026 auch die eigenen Übungen
	const own = page.locator('.orow', { hasText: 'Dips am Barren' });
	await expect(own.locator('small.flag')).toHaveText('Meiden (Schulter)');
	await expect(own.locator('small.flag.avoid svg')).toBeVisible();
});

test('Picker ohne Art (Lieblingsübungen): Knopf heißt „Filter“, ohne Tönung; nach Zurücksetzen wieder so; 0 Treffer', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen/training');
	await page.locator('#q-pref > summary').click();
	await page.getByRole('button', { name: /^Lieblingsübungen/ }).click();
	const picker = page.getByRole('dialog', { name: 'Lieblingsübungen' });
	const fbtn = picker.getByRole('button', { name: 'Filter: Filter ändern', exact: true });
	await expect(fbtn).toBeVisible();
	await expect(fbtn).not.toHaveClass(/\bon\b/);
	await pickerFilter(picker, 'Art', 'Dehnen');
	await expect(picker.getByRole('button', { name: 'Dehnen: Filter ändern', exact: true })).toHaveClass(/\bon\b/);
	await picker.getByRole('button', { name: 'Dehnen: Filter ändern' }).click();
	await expect(picker.getByRole('button', { name: 'Zurück', exact: true })).toBeFocused();
	await picker.getByRole('button', { name: 'Filter zurücksetzen' }).click();
	await picker.getByRole('button', { name: /Übungen zeigen$/ }).click();
	await expect(fbtn).toBeVisible();
	await expect(fbtn).toBeFocused();
	// Dehnen + Langhantel ergibt nichts: die Hauptaktion sagt es
	await fbtn.click();
	await picker.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Dehnen', exact: true }).click();
	await picker.getByRole('radiogroup', { name: 'Gerät' }).getByRole('radio', { name: 'Langhantel & SZ', exact: true }).click();
	await expect(picker.getByRole('button', { name: 'Keine Übung – zurück zur Liste' })).toBeVisible();
	// Zurück im Kopf führt zur Liste; eine gewählte Zeile ist getönt wie N7 (--primary-soft, 2 px --primary), nicht gedämpft
	await picker.getByRole('button', { name: 'Zurück', exact: true }).click();
	await picker.getByRole('button', { name: 'Filter zurücksetzen' }).click();
	const pick = picker.locator('.pick').first();
	await pick.click();
	await expect(pick).toHaveClass(/\bsel\b/);
	const tint = await pick.evaluate((el) => {
		const probe = document.createElement('i');
		probe.style.color = 'var(--primary-soft)';
		el.append(probe);
		const soft = getComputedStyle(probe).color;
		probe.remove();
		const cs = getComputedStyle(el);
		return { bg: cs.backgroundColor === soft, ring: cs.boxShadow.includes('inset') };
	});
	expect(tint).toEqual({ bg: true, ring: true });
});
