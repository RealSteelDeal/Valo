import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Aktivitäten außerhalb des Studios (Paket 4, P4-1): erfassen online und offline über die eigene Warteschlange,
// ohne Dublette nach abgerissenem Upload, bearbeiten, löschen mit Rückfrage, Liste in /einheiten, Abzweig im Nachtragen.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const NOW = new Date('2026-12-02T11:00:00Z'); // Mittwoch 12:00 in Wien
const PROFILE = { sex: 'm', birth_year: 1986, weight_kg: 80 };
const types = (page) => page.getByRole('radiogroup', { name: 'Art' });
const actSection = (page) => page.locator('section[aria-labelledby="act-title"]');

async function setup(page, { offline = () => false, preset = {}, profile = PROFILE } = {}) {
	await page.clock.setFixedTime(NOW);
	const db = await mockApi(page, { offline, preset: { ...presetRoutines(), ...preset } });
	db.user.profile = profile;
	await login(page);
	return db;
}

test('Online eintragen: Art, Dauer, Strecke, WHO-Zeile und kcal-Bereich, Fehler erst nach dem Versuch', async ({ page }) => {
	const db = await setup(page);
	await page.goto('/koerper');
	await expect(actSection(page)).toContainText('Bewegung außerhalb des Studios');
	await page.getByTestId('body-actions').getByRole('link', { name: 'Aktivität eintragen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität eintragen' })).toBeVisible();
	await expect(page.getByLabel('Datum und Startzeit')).toHaveValue('2026-12-02T11:30');
	await expect(page.getByLabel('Dauer (min)')).toHaveValue('30');
	await expect(types(page).getByRole('radio', { checked: true })).toHaveCount(0);
	await expect(page.locator('.err')).toHaveCount(0);

	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Bitte eine Art wählen.')).toBeVisible();
	await expect(page.locator('.savebar .msg')).toHaveText('Bitte prüfen: Art.'); // nennt das Feld (V16)
	expect(db.activities).toHaveLength(0);

	await types(page).getByRole('radio', { name: 'Radfahren' }).click();
	await expect(page.getByText('Bitte eine Art wählen.')).toBeHidden();
	await expect(page.locator('.savebar .msg')).toHaveCount(0); // behoben: keine Fehlerfarbe mehr in der Leiste
	await page.getByLabel('Dauer (min)').fill('45');
	await expect(page.getByLabel('Datum und Startzeit')).toHaveValue('2026-12-02T11:15'); // Start folgt der Dauer
	await page.getByLabel('Strecke (km)').fill('14,5');
	await expect(page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio', { name: 'mittel' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByText('Zählt zur Ausdauer.')).toBeVisible();
	// Info-Knopf erklärt die Regel als Blase
	await page.getByRole('button', { name: 'Warum: Ausdauer' }).click();
	await expect(page.locator('#who-why')).toHaveText('Zählt zur Ausdauer ab mittlerer Anstrengung (WHO); „Sonstiges“ ab „mittel“; „anstrengend“ zählt doppelt.');
	await page.getByRole('button', { name: 'Warum: Ausdauer' }).click();
	await expect(page.getByText('Die Auswertung rechnet Aktivitäten erst mit einem späteren Update mit.')).toHaveCount(0); // P4-2 rechnet sie mit
	await expect(page.locator('.kcal')).toContainText(/ca\.\s\d+–\u2060?\d+\skcal/);
	// „Gehen leicht“ liegt unter 3 MET und zählt nicht
	await types(page).getByRole('radio', { name: 'Gehen' }).click();
	await page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio', { name: 'leicht' }).click();
	await expect(page.getByText('Zählt nicht zur Ausdauer: erst ab mittlerer Anstrengung.')).toBeVisible();
	await expect(page.locator('.notyet')).toHaveCount(0);
	// „Sonstiges“ ohne kcal
	await types(page).getByRole('radio', { name: 'Sonstiges' }).click();
	await expect(page.getByText('Für „Sonstiges“ rechnet die App keine kcal.')).toBeVisible();
	await types(page).getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio', { name: 'mittel' }).click();
	await page.getByLabel('Notiz').fill('Donauradweg');

	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/koerper$/);
	await expect(page.getByText(/^Aktivität gespeichert(\.|, \d+\sMinuten zählen zum Soll\.)$/)).toBeVisible();
	await expect(actSection(page).locator('.arow')).toHaveCount(1);
	await expect(actSection(page).locator('.arow')).toContainText('Radfahren');
	await expect(actSection(page).locator('.arow')).toContainText('45 min · mittel · 14,5 km');
	await expect(actSection(page).locator('.arow')).not.toContainText('noch nicht hochgeladen');
	expect(db.activities).toHaveLength(1);
	const a = db.activities[0];
	expect(a).toMatchObject({ user: 'u1', type: 'rad', intensity: 'mittel', duration_min: 45, km: 14.5, note: 'Donauradweg', started: '2026-12-02T10:15:00.000Z' });
	expect(a.client_id).toMatch(/^\d{14}-[0-9a-z]+$/);
});

test('Offline eintragen: wartet, „noch nicht hochgeladen“, ändern, mit Netz hochgeladen', async ({ page, context }) => {
	let offline = false;
	const db = await setup(page, { offline: () => offline });
	await page.goto('/koerper');
	await expect(actSection(page)).toBeVisible();
	await page.getByTestId('body-actions').getByRole('link', { name: 'Aktivität eintragen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität eintragen' })).toBeVisible();
	offline = true;
	await context.setOffline(true);
	await types(page).getByRole('radio', { name: 'Wandern' }).click();
	await page.getByLabel('Datum und Startzeit').fill('2026-12-02T08:00'); // von Hand: folgt der Dauer nicht mehr
	await page.getByLabel('Dauer (min)').fill('120');
	await expect(page.getByLabel('Datum und Startzeit')).toHaveValue('2026-12-02T08:00');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Aktivität gespeichert – wird später hochgeladen.')).toBeVisible();
	const row = actSection(page).locator('.arow');
	await expect(row).toHaveCount(1);
	await expect(row).toContainText('noch nicht hochgeladen');

	// Wartende Aktivität ändern (bleibt in der Warteschlange)
	await row.click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität bearbeiten' })).toBeVisible();
	await expect(page.locator('.sub')).toHaveText('noch nicht hochgeladen');
	await page.getByLabel('Dauer (min)').fill('150');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(row).toContainText('150 min');
	expect(db.activities).toHaveLength(0);

	offline = false;
	await context.setOffline(false);
	await expect(row).not.toContainText('noch nicht hochgeladen');
	expect(db.activities).toHaveLength(1);
	expect(db.activities[0]).toMatchObject({ type: 'wandern', duration_min: 150, intensity: 'mittel', km: 0 });
	expect(await page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBe('[]');
});

test('Abgerissener Upload: am Server angelegt, Antwort fehlt – beim nächsten Versuch keine Dublette', async ({ page }) => {
	const db = await setup(page);
	let cut = true;
	await page.route(/\/collections\/activities\/records$/, async (route) => {
		if (route.request().method() !== 'POST' || !cut) return route.fallback();
		cut = false;
		const body = JSON.parse(route.request().postData());
		db.activities.push({ ...body, id: 'act_cut' });
		return route.abort('connectionreset');
	});
	await page.goto('/koerper/aktivitaet?neu');
	await types(page).getByRole('radio', { name: 'Schwimmen' }).click();
	await page.getByLabel('Strecke (km)').fill('1,2');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Aktivität gespeichert – wird später hochgeladen.')).toBeVisible();
	expect(db.activities).toHaveLength(1);

	await page.reload(); // Start der App lädt die Warteschlange wieder hoch
	await expect(actSection(page).locator('.arow')).toHaveCount(1);
	await expect(actSection(page).locator('.arow')).not.toContainText('noch nicht hochgeladen');
	await expect.poll(() => page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBe('[]');
	expect(db.activities).toHaveLength(1);
	expect(db.activities[0].id).toBe('act_cut');
});

test('Liste in /einheiten, bearbeiten, Verlassen fragt nach, löschen mit Rückfrage', async ({ page }) => {
	const db = await setup(page, { preset: { activities: [{ id: 'act1', user: 'u1', client_id: 'c1', started: '2026-12-01T16:00:00.000Z', duration_min: 60, type: 'wandern', intensity: 'mittel', km: 8, note: '' }] } });
	await page.goto('/verlauf?tab=einheiten');
	const row = page.locator('.arow', { hasText: 'Wandern' });
	await expect(row).toContainText('Di., 1.12. · 17:00');
	await expect(row).toContainText('60 min · mittel · 8 km');
	await expect(row).toContainText('sonstige');
	await row.click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität bearbeiten' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeDisabled();
	await page.getByLabel('Dauer (min)').fill('90');

	// Zurück mit Änderungen fragt nach (ConfirmSheet, R7); „Weiter bearbeiten“ bleibt auf der Seite
	await page.getByRole('link', { name: 'Zurück' }).click();
	const ask = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await expect(ask.getByRole('button', { name: 'Weiter bearbeiten' })).toBeFocused();
	await ask.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await expect(ask).toHaveCount(0);
	await expect(page).toHaveURL(/\/koerper\/aktivitaet/);
	await expect(page.getByLabel('Dauer (min)')).toHaveValue('90');

	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&aktivitaet=gespeichert(&min=\d+)?$/);
	await expect(page.getByText(/^Aktivität gespeichert(\.|, \d+\sMinuten zählen zum Soll\.)$/)).toBeVisible();
	expect(db.activities[0].duration_min).toBe(90);

	await page.locator('.arow', { hasText: 'Wandern' }).click();
	await page.getByRole('button', { name: 'Aktivität löschen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Aktivität löschen?' });
	await expect(sheet).toBeVisible();
	await sheet.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(sheet).toBeHidden();
	expect(db.activities).toHaveLength(1);
	await page.getByRole('button', { name: 'Aktivität löschen' }).click();
	await page.getByRole('dialog', { name: 'Aktivität löschen?' }).getByRole('button', { name: 'Aktivität löschen' }).click();
	// L-W05: sofort aus der Liste, am Server erst nach 5 s; „Rückgängig“ holt sie zurück
	await expect(page.getByText('Aktivität gelöscht.')).toBeVisible();
	await expect(page.locator('.arow')).toHaveCount(0);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('.arow', { hasText: 'Wandern' })).toHaveCount(1);
	await page.waitForTimeout(5500);
	expect(db.activities).toHaveLength(1);
	await page.locator('.arow', { hasText: 'Wandern' }).click();
	await page.getByRole('button', { name: 'Aktivität löschen' }).click();
	await page.getByRole('dialog', { name: 'Aktivität löschen?' }).getByRole('button', { name: 'Aktivität löschen' }).click();
	await expect(page.locator('.arow')).toHaveCount(0);
	// Frist läuft nach Uhrzeit (Date.now()); die Uhr steht in diesem Test fest, also vorstellen
	await page.clock.setFixedTime(new Date(new Date(NOW).getTime() + 6000));
	await expect.poll(() => db.activities.length, { timeout: 10000 }).toBe(0);
});

test('Nachtragen: Abzweig „Sonstige Aktivität“ führt ins Formular und zurück zur Liste', async ({ page }) => {
	await setup(page);
	await page.goto('/verlauf?tab=einheiten');
	await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	await page.getByRole('link', { name: /Sonstige Aktivität/ }).click();
	await expect(page).toHaveURL(/\/koerper\/aktivitaet\?neu&von=einheiten$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität eintragen' })).toBeVisible();
	await types(page).getByRole('radio', { name: 'Laufen' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&aktivitaet=gespeichert(&min=\d+)?$/);
	await expect(page.locator('.arow', { hasText: 'Laufen' })).toBeVisible();
});

// Bedienelemente unter 44 px (sichtbar) im Formular
const smallIn = (page, sel) => page.evaluate((sel) =>
	[...document.querySelectorAll(sel)]
		.filter((el) => el.offsetParent)
		.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim(), w: r.width, h: r.height }; })
		.filter((r) => r.w < 44 || r.h < 44), sel);

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Formular bei ${width} px (${scheme}): Touch-Ziele ≥ 44 px, Eingaben 16 px, kein Überlauf, keine TabBar`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width, height: 844 });
			await setup(page);
			await page.goto('/koerper/aktivitaet?neu');
			await types(page).getByRole('radio', { name: 'Schwimmen' }).click();
			await expect(page.locator('html')).toHaveAttribute('data-mode', scheme);
			expect(await smallIn(page, 'main button, main input, main textarea, main [role=radio], main summary')).toEqual([]);
			const fonts = await page.locator('main input, main textarea').evaluateAll((els) => els.map((e) => getComputedStyle(e).fontSize));
			for (const f of fonts) expect(f).toBe('16px');
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			const names = await types(page).getByRole('radio').evaluateAll((els) => els.map((b) => ({ t: b.textContent.trim(), over: b.scrollWidth > b.clientWidth })));
			for (const n of names) expect(n.over, n.t).toBe(false);
			// Anstrengung: jedes Wort mit mindestens 4 px Abstand zum Rand seines Felds (gewählt mit Rahmen)
			await page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio', { name: 'anstrengend' }).click();
			const gaps = await page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio').evaluateAll((els) => els.map((b) => {
				const range = document.createRange();
				range.selectNodeContents(b);
				const t = range.getBoundingClientRect();
				const r = b.getBoundingClientRect();
				return { t: b.textContent.trim(), left: t.left - r.left, right: r.right - t.right };
			}));
			for (const g of gaps) expect(Math.min(g.left, g.right), g.t).toBeGreaterThanOrEqual(4);
			await expect(page.locator('nav.tabbar')).toHaveCount(0);
			// Genau eine Hauptaktion, ganz sichtbar
			const save = page.getByRole('button', { name: 'Speichern' });
			await expect(save).toBeInViewport({ ratio: 1 });
		});
	}
}

test('Körper-Tab: Abschnitt „Aktivitäten“ bei 360 px ohne Überlauf, Liste und Link zu /einheiten', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await setup(page, { preset: { activities: [1, 2, 3, 4].map((i) => ({ id: `a${i}`, user: 'u1', client_id: `c${i}`, started: `2026-11-2${i}T08:00:00.000Z`, duration_min: 30 + i, type: 'schwimmen', intensity: 'anstrengend', km: 1.5, note: '' })) } });
	await page.goto('/koerper');
	await expect(actSection(page).locator('.arow')).toHaveCount(3);
	await expect(actSection(page).locator('.arow').first()).toContainText('34 min');
	await expect(actSection(page).getByRole('link', { name: 'Alle im Verlauf' })).toHaveAttribute('href', '/verlauf?tab=einheiten');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Gescheiterter Upload ohne „online“-Ereignis: Öffnen von Start bzw. Körper lädt hoch, Meldung in /einheiten neutral', async ({ page }) => {
	const db = await setup(page);
	let block = true;
	await page.route(/\/collections\/activities\/records$/, (route) => (block && route.request().method() === 'POST' ? route.abort('internetdisconnected') : route.fallback()));
	await page.goto('/koerper/aktivitaet?neu&von=einheiten');
	await types(page).getByRole('radio', { name: 'Laufen' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&aktivitaet=wartet$/);
	const notice = page.locator('.tl-msg', { hasText: 'Aktivität gespeichert – wird später hochgeladen.' });
	await expect(notice).toHaveClass(/tl-msg--status/); // kein Erfolgshaken für etwas, das noch wartet
	await expect(notice).not.toHaveClass(/tl-msg--ok/);
	const row = page.locator('.arow', { hasText: 'Laufen' });
	await expect(row).toContainText('noch nicht hochgeladen');
	await expect(row.locator('svg[data-icon="laufen"]')).toHaveCount(1); // eigene Läuferfigur, nicht das Icon des Tabs „Körper“
	expect(db.activities).toHaveLength(0);

	block = false; // Netz wieder da, aber navigator.onLine war nie false
	await page.locator('nav.tabbar').getByRole('link', { name: 'Start' }).click();
	await expect.poll(() => db.activities.length).toBe(1);
	await expect.poll(() => page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBe('[]');

	block = true;
	await page.goto('/koerper/aktivitaet?neu&von=einheiten');
	await types(page).getByRole('radio', { name: 'Schwimmen' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&aktivitaet=wartet$/);
	block = false;
	await page.locator('nav.tabbar').getByRole('link', { name: 'Körper' }).click();
	await expect(actSection(page).locator('.arow', { hasText: 'Schwimmen' })).not.toContainText('noch nicht hochgeladen');
	expect(db.activities).toHaveLength(2);
});

test('Vom Server abgewiesen: Formular bleibt mit Fehler, Liste zeigt „Nicht hochgeladen – bitte prüfen“', async ({ page }) => {
	const db = await setup(page);
	let reject = true;
	await page.route(/\/collections\/activities\/records$/, (route) => (reject && route.request().method() === 'POST'
		? route.fulfill({ status: 400, json: { message: 'Failed to create record.', data: { note: { code: 'validation_length_out_of_range', message: 'Too long.' } } } })
		: route.fallback()));
	await page.goto('/koerper/aktivitaet?neu');
	await types(page).getByRole('radio', { name: 'Wandern' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.locator('.tl-msg--error')).toContainText('Der Server hat diese Aktivität nicht angenommen.');
	// Prüfung 23. 12. 2026 (V-001): ein Text statt drei, und „erneut hochladen“ geht ohne Änderung
	await expect(page.locator('.tl-msg--error')).toHaveText('Der Server hat diese Aktivität nicht angenommen. Angaben prüfen und erneut hochladen, oder die Aktivität löschen.');
	await expect(page.locator('.savebar .msg')).toHaveCount(0);
	await expect(page.getByText('noch nicht hochgeladen')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Erneut hochladen' })).toBeEnabled();
	await expect(page).toHaveURL(/\?pending=/);
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität bearbeiten' })).toBeVisible();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-activity-outbox')).length)).toBe(1); // kein zweiter Eintrag

	await page.getByRole('link', { name: 'Zurück' }).click();
	const row = actSection(page).locator('.arow', { hasText: 'Wandern' });
	await expect(row.locator('.rejected')).toHaveText('Nicht hochgeladen – bitte prüfen');
	await expect(row).not.toContainText('noch nicht hochgeladen');

	// Ändern und neu speichern: angenommen
	reject = false;
	await row.click();
	await expect(page.locator('.tl-msg--error')).toBeVisible();
	await page.getByLabel('Dauer (min)').fill('20');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText(/^Aktivität gespeichert(\.|, \d+\sMinuten zählen zum Soll\.)$/)).toBeVisible();
	expect(db.activities).toHaveLength(1);
	expect(db.activities[0].duration_min).toBe(20);
});

test('Ohne Körperprofil: Link „Körperprofil ergänzen“ im Akzent der App, 44 px hoch; Codes aufsteigend', async ({ page }) => {
	await setup(page, { profile: {} });
	await page.goto('/koerper/aktivitaet?neu');
	await types(page).getByRole('radio', { name: 'Gehen' }).click();
	const link = page.getByRole('link', { name: 'Körperprofil ergänzen' });
	await expect(link).toBeVisible();
	const { color, ink, h } = await link.evaluate((a) => {
		const probe = document.createElement('span');
		probe.style.color = 'var(--primary-ink)';
		a.parentElement.append(probe);
		const ink = getComputedStyle(probe).color;
		probe.remove();
		return { color: getComputedStyle(a).color, ink, h: a.getBoundingClientRect().height };
	});
	expect(color).toBe(ink);
	expect(h).toBeGreaterThanOrEqual(44);
	await types(page).getByRole('radio', { name: 'Schwimmen' }).click();
	await page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio', { name: 'anstrengend' }).click();
	await page.getByText('Wie wird gerechnet?').click();
	await expect(page.locator('.method')).toContainText('Codes 18230 und 18290');
});

// P4-2: Aktivitäten in Startseite, Auswertung und CSV. Mo 30. 11. Radfahren mittel 45 min (zählt), Di 1. 12. Gehen
// leicht 30 min (zählt nicht zur WHO), beide mit Notiz, die nie geladen wird.
const ACTS = [
	{ id: 'act1', user: 'u1', client_id: '20261130061500-a1', started: '2026-11-30 06:15:00.000Z', duration_min: 45, type: 'rad', intensity: 'mittel', km: 14.5, note: 'Notiz-Probe' },
	{ id: 'act2', user: 'u1', client_id: '20261201170000-a2', started: '2026-12-01 17:00:00.000Z', duration_min: 30, type: 'gehen', intensity: 'leicht', km: 0, note: 'Notiz-Probe' }
];

test('Startseite: Art-Punkt am Tag, Ausdauer zählt Aktivitäten, ein geplanter Tag bleibt offen', async ({ page }) => {
	const db = await setup(page, { preset: { activities: structuredClone(ACTS) } });
	const days = page.locator('ol.days li');
	await expect(days.nth(0).locator('.dbtn')).toHaveAttribute('aria-label', /^Mo 30[ ,].*1 sonstige Aktivität$/);
	await expect(days.nth(0).locator('.tl-art-dot')).toBeVisible();
	await expect(days.nth(0)).toHaveAttribute('data-kind', ''); // geplanter Krafttag gilt nicht als erledigt
	await expect(days.nth(0).locator('.dl')).toHaveText('Mo 30');
	await expect(days.nth(0).locator('.dm')).toHaveText('');
	await expect(days.nth(1).locator('.tl-art-dot')).toBeVisible(); // auch nicht zählende Aktivität: Punkt
	await expect(days.nth(2).locator('.tl-art-dot')).toHaveCount(0);
	// Satzzeile statt Kacheln (V12 b): zählende Aktivitäten stecken in der Ausdauer (Radfahren mittel 45 min; Gehen leicht nicht)
	const wline = page.getByTestId('week-line');
	await expect(wline).toContainText('Ausdauer 45/');
	await expect(wline).not.toContainText('weitere');
	expect(db.activityReads.every((f) => f && !f.split(',').includes('note'))).toBe(true);
	// Neue Aktivität offline: zählt sofort mit
	await page.locator('nav.tabbar').getByRole('link', { name: 'Körper' }).click();
	await page.getByTestId('body-actions').getByRole('link', { name: 'Aktivität eintragen' }).click();
	await types(page).getByRole('radio', { name: 'Laufen' }).click();
	await page.context().setOffline(true);
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/koerper/);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Start' }).click();
	await expect(wline).toContainText('Ausdauer 75/'); // Laufen mittel 30 min zählt
	await expect(days.nth(2).locator('.dbtn')).toHaveAttribute('aria-label', /1 sonstige Aktivität/);
	await page.context().setOffline(false);
});

test('Auswertung: Unterzeile, Tooltip „davon sonstige Aktivitäten“, Tabelle, CSV mit Aktivitäten ohne Notiz', async ({ page }) => {
	const db = await setup(page, { preset: { activities: structuredClone(ACTS) } });
	await page.setViewportSize({ width: 360, height: 800 }); // schmalstes Layout: Tooltip und Zählzeile ohne Umbruch im Wert
	await page.goto('/verlauf');
	// Satz → Kennzahlenzeile (Kraft, Ausdauer); zählende Aktivitäten stecken in der Ausdauer
	const kpi = (t) => page.locator('.now .tl-kpi-item').filter({ has: page.locator('.tl-kpi-label', { hasText: t }) });
	await expect(page.locator('.now .tl-kpi-item')).toHaveCount(2);
	await expect(kpi('Ausdauer').locator('.tl-kpi-value')).toHaveText('45\u00a0min');
	// die Minuten stehen seit 31. 12. 2026 hinter dem Info-Knopf
	await expect(kpi('Ausdauer').locator('.tl-kpi-sub').last()).toContainText('mit Aktivitäten');
	await page.getByRole('button', { name: 'Warum: mit Aktivitäten' }).click();
	const why = page.getByRole('dialog', { name: 'Ausdauer der Woche' });
	await expect(why).toContainText('Davon 45\u00a0min sonstige Aktivitäten.');
	await why.getByRole('button', { name: 'Schließen' }).click();
	await expect(why).toHaveCount(0);
	await expect(kpi('Kraft').locator('.tl-kpi-value')).toHaveText('0');
	await expect(kpi('Kraft').locator('.tl-kpi-sub')).toHaveText(/^von \d/);
	// Werte auf einer Linie (subgrid, N13); Zellen gleich hoch
	const tops = await page.locator('.now .tl-kpi-value').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
	expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
	const cellHs = await page.locator('.now .tl-kpi-cell').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
	expect(Math.max(...cellHs) - Math.min(...cellHs)).toBeLessThan(1);
	await expect(page.locator('.now')).not.toContainText('Weitere Einheiten');
	await expect(page.locator('.now')).not.toContainText('Weiteres Cardio');
	await expect(page.getByText('Noch keine Einheit')).toHaveCount(0); // Aktivitäten reichen für die Woche
	await page.locator('#wochen > summary').click(); // Wochen im Detail liegen im Akkordeon
	const row = page.locator('table.weeks tbody tr').first();
	await expect(row.locator('td').nth(0)).toHaveText('49');
	await expect(row.locator('td').nth(2)).toHaveText(/^45(\/\d+)?davon 45 sonstige$/);
	await expect(page.locator('table.weeks tbody tr')).toHaveCount(1); // ab der Woche der ersten Aktivität
	await page.locator('#ausdauer > summary').click(); // „Ausdauer pro Woche“ liegt seit dem Verlauf-Umbau im Akkordeon
	const svg = page.getByRole('img', { name: /Ausdauer-Minuten/ });
	await svg.scrollIntoViewIfNeeded();
	const box = await svg.boundingBox();
	await page.touchscreen.tap(box.x + box.width - 16, box.y + box.height / 2);
	await expect(page.locator('.tip')).toContainText(/Ausdauer: 45( von \d+)?\smin/);
	await expect(page.locator('.tip')).toContainText('davon sonstige Aktivitäten: 45 min');
	// Jede Zeile des Tooltips einzeilig (Wert nicht allein in der nächsten Zeile), Tooltip ganz in der Diagrammfläche
	for (const h of await page.locator('.tip > *').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeLessThan(24);
	const tip = await page.locator('.tip').boundingBox();
	const chart = await page.locator('.tip').locator('xpath=..').boundingBox();
	expect(tip.x).toBeGreaterThanOrEqual(chart.x - 0.5);
	expect(tip.x + tip.width).toBeLessThanOrEqual(chart.x + chart.width + 0.5);
	expect(db.activityReads.every((f) => f && !f.split(',').includes('note'))).toBe(true);

	// Export seit E2 unter Einstellungen → „Daten“
	await page.getByRole('link', { name: 'CSV-Export in den Einstellungen' }).click();
	const exp = page.locator('[data-csv-export]');
	await expect(exp).toContainText('0 Einheiten · 2 sonstige Aktivitäten · 2 Zeilen');
	await expect(exp).toContainText('sonstiger Aktivität');
	// Zahl und Wort bleiben zusammen (geschützte Leerzeichen), auch bei 360 px
	const counts = await exp.locator('.counts').first().textContent();
	for (const t of ['0\u00a0Einheiten', '2\u00a0sonstige\u00a0Aktivitäten', '2\u00a0Zeilen']) expect(counts).toContain(t);
	const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Einheiten als CSV' }).click()]);
	const { readFileSync } = await import('node:fs');
	const csv = readFileSync(await download.path(), 'utf8');
	const lines = csv.trim().split(/\r?\n/);
	expect(lines[0].endsWith(';Strecke km;Intensität;Stufe;U/min;Schritte/min;Schritte;Bezug;kcal;Höhenmeter;Stockwerke')).toBe(true);
	expect(lines[1]).toContain(';Sonstige Aktivität;Radfahren;');
	expect(lines[1].endsWith(';14,5;mittel;;;;;;;;')).toBe(true);
	expect(lines[2]).toContain(';Sonstige Aktivität;Gehen;');
	expect(csv).not.toContain('Notiz-Probe');
});

test('Schnellzugriff auf Start: „Aktivität eintragen“ führt zurück zu Start, Hinweis nennt die Minuten bzw. das Warten', async ({ page }) => {
	const db = await setup(page);
	await page.evaluate(() => localStorage.setItem('tl-quick', JSON.stringify({ v: 1, items: ['kg', 'activity'] })));
	await page.goto('/');
	const row = page.getByTestId('quick-activity');
	await expect(row).toHaveAttribute('href', '/koerper/aktivitaet?neu&von=start');
	await row.click();
	await types(page).getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/$/); // Parameter sind wieder weg
	await expect(page.getByText(/^Aktivität gespeichert, 30\sMinuten zählen zum Soll\.$/)).toBeVisible();
	expect(db.activities).toHaveLength(1);
	// ohne Netz: gespeichert, wartet aufs Hochladen
	await page.getByTestId('quick-activity').click();
	await types(page).getByRole('radio', { name: 'Gehen' }).click();
	await page.context().setOffline(true);
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByText('Aktivität gespeichert, wird hochgeladen, sobald Netz da ist.')).toBeVisible();
	await page.context().setOffline(false);
});
