import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, presetNewAccount, startEditing } from '../helpers/mock-api.js';
import { addDays, dateIn } from '../helpers/clock.js';

// Einheit nachtragen (/einheiten/bearbeiten?neu): gleiches Formular wie beim Bearbeiten, gespeichert über die Outbox.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const KRAFT = ['bp', 'lz', 'br', 'ru', 'bi', 'tr', 'hy'];
// Eine frühere Einheit mit allen Übungen des Krafttags: Vorwerte („Letztes Mal“) fürs Vorbelegen.
const earlier = (started) => presetSessions([{ started, sets: KRAFT.flatMap((key) => [{ key, kg: 20, reps: 12 }, { key, kg: 20, reps: 12 }]) }]);

async function openBackfill(page) {
	await page.goto('/verlauf?tab=einheiten');
	await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
	await expect(page.getByRole('heading', { name: 'Einheit nachtragen' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
}

test('Offline nachtragen: Routine, gestern 17:00, vorbelegt, über die Outbox hochgeladen und in der Woche gezählt', async ({ page, context }) => {
	await page.clock.setFixedTime(new Date('2026-12-02T11:00:00Z')); // Mittwoch 12:00, gestern liegt in dieser Woche
	let offline = false;
	const db = await mockApi(page, { offline: () => offline, preset: { ...presetRoutines(), ...earlier('2026-11-24T16:00:00.000Z') } });
	await login(page);
	await expect(page.getByTestId('week-line')).toContainText('Kraft 0/2');
	await openBackfill(page);
	await expect(page.getByLabel('Routine')).toHaveValue('own_mi'); // Wochenplan: heute Mittwoch · Ausdauer
	await expect(page.getByText('Art: Ausdauer')).toBeVisible();

	offline = true;
	await context.setOffline(true);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Krafttag' });
	await expect(page.getByText('Art: Kraft')).toBeVisible();
	await page.getByLabel('Datum und Startzeit').fill('2026-12-01T17:00');
	await page.getByLabel('Dauer (Minuten)').fill('60');
	await page.getByRole('button', { name: 'Weiter' }).click();

	// „Ändern“ im Untertitel (Einfach 3.3); Name „Routine ändern“ enthält den sichtbaren Text (WCAG 2.5.3)
	await expect(page.locator('.routinesub')).toHaveText('Ganzkörper · Krafttag · Ändern');
	await expect(page.getByRole('button', { name: 'Ändern: Routine' })).toHaveText('Ändern');
	await expect(page.getByLabel('Datum und Startzeit')).toHaveValue('2026-12-01T17:00');
	// Kurzzeilen: vorbelegte Übungen zugeklappt mit ihren Werten
	const toggles = page.locator('section.ex .extoggle');
	await expect(toggles).toHaveCount(7);
	await expect(toggles.first()).toHaveAttribute('aria-expanded', 'false');
	await expect(toggles.first()).toHaveText(/^Beinpresse\s*2 × 20 kg × 12\s*$/);
	await expect(page.getByRole('button', { name: /^Satz \d .*: Art und Reserve$/ })).toHaveCount(0);
	await toggles.first().click();
	await expect(toggles.first()).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByRole('button', { name: /^Satz \d Beinpresse: Art und Reserve$/ })).toHaveCount(2);
	await expect(page.getByLabel('Gewicht Beinpresse Satz 2')).toHaveValue('20');
	await expect(page.getByRole('radiogroup', { name: 'Art Eintrag 2' }).getByRole('radio', { name: 'Ausdauer' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByLabel('Minuten Eintrag 2')).toHaveValue('28');
	await expect(page.getByRole('button', { name: 'Einheit löschen' })).toHaveCount(0);

	await page.getByLabel('Gewicht Beinpresse Satz 1').fill('62,5');
	await page.locator('.shoulder').getByRole('radio', { name: '2', exact: true }).click();
	await page.getByRole('radio', { name: /^6 – / }).click();
	await page.getByRole('button', { name: 'Einheit speichern' }).click();

	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&nachgetragen/);
	await expect(page.getByRole('tabpanel', { name: 'Einheiten' }).getByRole('status')).toHaveText('Einheit nachgetragen.');
	await expect(page.locator('.list').getByText('noch nicht hochgeladen')).toBeVisible();
	await expect(page.locator('.list')).toContainText('Ganzkörper · Krafttag');
	expect(db.sessions).toHaveLength(1); // nur die frühere Einheit
	const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0]);
	expect(entry.session).toMatchObject({ title: 'Ganzkörper · Krafttag', kind: 'kraft', started: '2026-12-01T16:00:00.000Z', duration_min: 60, shoulder: 2, rpe: 6, sets_planned: 14 });
	// Vorwerte: neuer als die frühere Einheit, also übernommen
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-last')).bp[0].kg)).toBe(62.5);

	offline = false;
	await context.setOffline(false);
	// Upload auf dieser Seite abwarten: ein Neuladen mitten in einem Satz-Upload legt den Satz sonst doppelt an
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox') || '[]').length)).toBe(0);
	await page.goto('/');
	await expect.poll(() => db.sessions.length).toBe(2);
	const s = db.sessions.find((x) => x.client_id === entry.client_id);
	expect(s.started).toBe('2026-12-01T16:00:00.000Z');
	expect(s.template).toBe('own_gk');
	await expect.poll(() => db.set_logs.filter((x) => x.session === s.id).length).toBe(14);
	await expect(page.getByTestId('week-line')).toContainText('Kraft 1/2');
	await expect(page.getByRole('listitem', { name: 'Di 1.: Kraft erledigt' })).toBeVisible();
	// B15: Bearbeiten zeigt das Gewicht mit Komma wie die übrigen Eingaben
	await page.goto(`/einheiten/bearbeiten?id=${s.id}`);
	await startEditing(page);
	await expect(page.getByLabel('Gewicht Beinpresse Satz 1')).toHaveValue('62,5');
	await expect(page.getByLabel('Gewicht Beinpresse Satz 2')).toHaveValue('20');
});

test('Doppeltipp auf „Einheit speichern“ legt die Einheit nur einmal an', async ({ page, context }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline, preset: { ...presetRoutines(), ...earlier(new Date(Date.now() - 7 * 86400000).toISOString()) } });
	await login(page);
	await openBackfill(page);
	offline = true;
	await context.setOffline(true);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Krafttag' });
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('section.ex .extoggle')).toHaveCount(7);
	// zweiter Tipp, bevor die Navigation die Seite ersetzt (auf einem langsamen iPhone reicht ein Doppeltipp)
	await page.evaluate(() => {
		const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Einheit speichern');
		b.click();
		b.click();
	});
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&nachgetragen/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox')).length)).toBe(1);
	offline = false;
	await context.setOffline(false);
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox') || '[]').length)).toBe(0);
	expect(db.sessions).toHaveLength(2); // die frühere und die nachgetragene
});

test('Ohne Routine: Ausdauer mit einem Cardio-Eintrag, Titel leer', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
	await page.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Ausdauer' }).click();
	await page.getByLabel('Dauer (Minuten)').fill('30');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('.routinesub')).toHaveText('Ausdauer · Ändern');
	await expect(page.locator('section.ex .extoggle')).toHaveCount(0);
	await expect(page.getByText('Kein Ausdauer-Eintrag.')).toBeVisible();
	// Leerwerte als Satz bzw. Handlung statt „–“ (Korrektur B2, B27)
	await expect(page.getByText('Keine Übung erfasst.')).toBeVisible();
	await expect(page.locator('.field .rv')).toContainText('1 = sehr, sehr leicht · 10 = maximal');
	await expect(page.locator('.field .rv')).not.toContainText('–');
	await page.getByRole('button', { name: 'Ausdauer-Eintrag' }).click();
	await expect(page.getByLabel('Aktivität Eintrag 1').locator('option').first()).toHaveText('Gerät wählen');
	await expect(page.getByLabel('Aktivität Eintrag 1').locator('option', { hasText: /^–$/ })).toHaveCount(0);
	await page.getByRole('radio', { name: /^6 – / }).click();
	await expect(page.getByRole('radio', { name: /^6 – / }).locator('.rck')).toHaveCount(1);
	await page.getByLabel('Minuten Eintrag 1').fill('30');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await expect(page).toHaveURL(/nachgetragen/);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ kind: 'ausdauer', title: '', template: '', sets_planned: 0, duration_min: 30 });
	expect(db.sessions[0]).not.toHaveProperty('plan_trace'); // nachgetragen: Abweichungen vom Plan unbekannt
	await expect.poll(() => db.cardio_logs.length).toBe(1);
	expect(db.cardio_logs[0]).toMatchObject({ phase: 'ausdauer', role: 'main', minutes: 30 });
	await expect(page.locator('.list')).toContainText('Ausdauer');
});

test('Neues Konto ohne Vorwerte: leere Satzfelder erst nach dem Speicherversuch bzw. nach Verlassen rot', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Krafttag' });
	await page.getByRole('button', { name: 'Weiter' }).click();
	// ohne Vorwert ist jede Übung offen (Einfach 3.3)
	await expect(page.locator('section.ex .extoggle[aria-expanded="true"]')).toHaveCount(7);
	const kg = page.getByLabel('Gewicht Beinpresse Satz 1');
	await expect(kg).toHaveValue('');
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0); // vorher 28 rote Felder (7 Übungen × 2 Sätze × 2)
	await expect(page.getByRole('alert')).toHaveCount(0);
	// Datum und Dauer weiter sofort
	const dur = page.getByLabel('Dauer (Minuten)');
	const was = await dur.inputValue();
	await dur.fill('0');
	await expect(dur).toHaveAttribute('aria-invalid', 'true');
	await dur.fill(was);
	await expect(dur).toHaveAttribute('aria-invalid', 'false');
	// Verlassen eines Feldes markiert nur dieses
	await kg.focus();
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').focus();
	await expect(kg).toHaveAttribute('aria-invalid', 'true');
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(1);
	// Speicherversuch markiert alle und zeigt das erste markierte Feld (vorher ist nichts rot), nichts landet in der Outbox
	await page.evaluate(() => scrollTo(0, 0));
	await expect(kg).not.toBeInViewport();
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await expect(page.getByRole('alert').filter({ hasText: 'Bitte prüfen' })).toHaveText(/^Bitte prüfen: .+ Satz \d.*\.$/); // nennt die Stellen (V16)
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(28);
	await expect(kg).toBeInViewport();
	expect(await page.evaluate(() => localStorage.getItem('tl-outbox'))).toBeNull();
});

test('Zukunft: Start morgen wird markiert, nichts gespeichert; „Ändern“ (Routine) fragt nur bei Änderungen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Datum und Startzeit').fill(`${addDays(dateIn(), 1)}T10:00`);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByText('Liegt in der Zukunft.')).toBeVisible();
	await expect(page.getByLabel('Datum und Startzeit')).toHaveAttribute('aria-invalid', 'true');
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('tl-outbox'))).toBeNull();

	// Ohne Routine, leer: weiter, unverändert zurück ohne Nachfrage, geändert mit Nachfrage
	await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
	await page.getByLabel('Datum und Startzeit').fill('2026-01-05T10:00');
	await page.getByRole('button', { name: 'Weiter' }).click();
	const ask = page.getByRole('dialog', { name: 'Eingaben verwerfen?' });
	await page.getByRole('button', { name: 'Ändern: Routine' }).click();
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	await expect(ask).toHaveCount(0);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.getByLabel('Notiz').fill('Laufen draußen');
	await page.getByRole('button', { name: 'Ändern: Routine' }).click();
	await ask.getByRole('button', { name: 'Abbrechen' }).click(); // Rückfrage als Sheet (R7)
	await expect(ask).toHaveCount(0);
	await expect(page.getByLabel('Notiz')).toHaveValue('Laufen draußen');
});

test('„Nicht gemacht“ je Übung und letzte Satzzeile: mit 5 s Rückgängig; Fehler öffnet zugeklappte Übungen; Volumen am Ende', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), ...earlier(new Date(Date.now() - 7 * 86400000).toISOString()) } });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Krafttag' });
	await page.getByRole('button', { name: 'Weiter' }).click();
	const toggles = page.locator('section.ex .extoggle');
	await expect(toggles).toHaveCount(7);
	// Volumen als Kontrollzeile am Ende der Sätze (7 Übungen × 2 × 20 kg × 12)
	await expect(page.locator('p.vol')).toHaveText(/^Volumen: 3.360 kg$/);

	const bp = page.locator('section.ex', { has: page.locator('.extoggle', { hasText: 'Beinpresse' }) });
	await bp.getByRole('button', { name: 'Nicht gemacht' }).click();
	await expect(toggles).toHaveCount(6);
	await expect(page.locator('.toast')).toContainText('Beinpresse: nicht gemacht');
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(toggles).toHaveCount(7);
	await expect(toggles.first()).toContainText('Beinpresse');

	// letzte Satzzeile löschen: die Übung verschwindet nicht still
	const lz = page.locator('section.ex', { has: page.locator('.extoggle', { hasText: 'Latzug' }) });
	await lz.locator('.extoggle').click();
	await lz.getByRole('button', { name: /^Satz 2 Latzug.* löschen$/ }).click();
	await lz.getByRole('button', { name: /^Satz 1 Latzug.* löschen$/ }).click();
	await expect(toggles).toHaveCount(6);
	await expect(page.locator('.toast')).toContainText(/Latzug.* entfernt/);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(toggles).toHaveCount(7);

	// „Übung hinzufügen“: ohne Werte gleich offen; zugeklappt „Noch keine Werte“ statt „0 s“ (Review E9)
	await page.getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = page.getByRole('dialog', { name: 'Übungen hinzufügen' });
	await picker.getByRole('searchbox').fill('Unterarmstütz');
	await picker.locator('button.pick', { hasText: 'Unterarmstütz' }).first().click();
	await picker.getByRole('button', { name: '1 Übung hinzufügen' }).click();
	await expect(toggles).toHaveCount(8);
	const plk = page.locator('section.ex', { has: page.locator('.extoggle', { hasText: 'Unterarmstütz' }) });
	await expect(plk.locator('.extoggle')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByLabel(/^Sekunden Unterarmstütz.* Satz 1$/)).toBeVisible();
	await plk.locator('.extoggle').click();
	await expect(plk.locator('.exline')).toHaveText('Noch keine Werte');
	await plk.getByRole('button', { name: 'Nicht gemacht' }).click();
	await expect(toggles).toHaveCount(7);

	// Fehler in einer zugeklappten Übung: der Speicherversuch klappt sie auf
	const ru = page.locator('section.ex', { has: page.locator('.extoggle', { hasText: 'Rudern' }) });
	await ru.locator('.extoggle').click();
	const ruReps = page.getByLabel(/^Wiederholungen Rudern.* Satz 1$/);
	await ruReps.fill('');
	await ru.locator('.extoggle').click();
	await expect(ru.locator('.extoggle')).toHaveAttribute('aria-expanded', 'false');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await expect(page.getByRole('alert').filter({ hasText: 'Bitte prüfen' })).toHaveText(/^Bitte prüfen: Rudern.* Satz 1\.$/);
	await expect(ru.locator('.extoggle')).toHaveAttribute('aria-expanded', 'true');
	await expect(ruReps).toHaveAttribute('aria-invalid', 'true');
	expect(await page.evaluate(() => localStorage.getItem('tl-outbox'))).toBeNull();

	// Rückgängig gehört zum Formular: nach „Ändern“ (andere Routine) holt es keine Übung der alten Routine zurück
	await bp.getByRole('button', { name: 'Nicht gemacht' }).click();
	await expect(page.locator('.toast')).toContainText('Beinpresse: nicht gemacht');
	await page.getByRole('button', { name: 'Ändern: Routine' }).click();
	await page.getByRole('dialog', { name: 'Eingaben verwerfen?' }).getByRole('button', { name: 'Verwerfen' }).click();
	await expect(page.locator('.toast')).toHaveCount(0);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Krafttag' });
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(toggles).toHaveCount(7);
});

test('Ausdauer: „Intensität und Puls“ zugeklappt, offen mit Wert; ohne Körperprofil graue Zeile statt Link aus dem Formular', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBackfill(page);
	await expect(page.locator('a.tl-choice', { hasText: 'Sonstige Aktivität' })).toBeVisible();
	await page.getByLabel('Routine').selectOption({ label: 'Mittwoch · Ausdauer' });
	await page.getByRole('button', { name: 'Weiter' }).click();
	const det = page.locator('.cardio details.cdet').first();
	await expect(det).not.toHaveAttribute('open', '');
	await det.locator('summary').click();
	await page.getByLabel('Ø Puls Eintrag 1').fill('120');
	await expect(page.getByText('Eintragen kannst du das im Körperprofil in den Einstellungen.')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Körperprofil ausfüllen' })).toHaveCount(0);
});

async function fakeHealth(page) {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async () => {};
		localStorage.setItem('tl-health', 'true');
		// über Seitenwechsel hinweg zählen
		const list = () => JSON.parse(sessionStorage.getItem('workouts') || '[]');
		window.__tlHealth = {
			isAvailable: async () => ({ available: true }),
			requestAuthorization: async () => ({ ok: true, canWrite: true }),
			saveWorkout: async (p) => { sessionStorage.setItem('workouts', JSON.stringify([...list(), p])); return { saved: true }; },
			latestWeight: async () => null
		};
	});
}

test('Apple Health: Häkchen an trägt genau einmal ein, aus gar nicht', async ({ page }) => {
	await fakeHealth(page);
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	for (const on of [true, false]) {
		await openBackfill(page);
		await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
		// Art ausdrücklich: die Vorgabe folgt dem Wochenplan von heute (mittwochs Ausdauer)
		await page.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Kraft' }).click();
		await page.getByRole('button', { name: 'Weiter' }).click();
		const box = page.getByRole('switch', { name: /In Apple Health eintragen/ });
		await expect(box).toBeChecked(); // Vorgabe an, wenn verbunden
		if (!on) await box.uncheck();
		await page.getByRole('button', { name: 'Einheit speichern' }).click();
		await expect(page).toHaveURL(/nachgetragen/);
		await page.waitForTimeout(300); // Health schreibt im Hintergrund
	}
	const workouts = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('workouts') || '[]'));
	await expect.poll(async () => (await workouts()).length).toBe(1);
	const [w] = await workouts();
	expect(w.kind).toBe('ausdauer'); // „Kraft“ ohne Arbeitssatz zählt nicht als Kraft (Entscheidung 14. 12. 2026)
	expect(w.end - w.start).toBe(60 * 60000);
	await page.waitForTimeout(300);
	expect(await workouts()).toHaveLength(1);
});

test('Browser ohne Health: kein Häkchen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBackfill(page);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('button', { name: 'Einheit speichern' })).toBeVisible();
	await expect(page.getByText('In Apple Health eintragen')).toHaveCount(0);
});

test('iPhone-App: nach dem Nachtragen für heute entfällt die heutige Erinnerung', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-11-30T11:00:00Z')); // Montag 12:00, Krafttag um 16:00 geplant
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async () => {};
		localStorage.setItem('tl-local-notify', 'true');
		const pending = new Map();
		window.__tlPending = pending;
		window.__tlLocalNotify = {
			requestPermissions: async () => ({ display: 'granted' }),
			checkPermissions: async () => ({ display: 'granted' }),
			schedule: async ({ notifications }) => { for (const n of notifications) pending.set(n.id, n); },
			cancel: async ({ notifications }) => { for (const n of notifications) pending.delete(n.id); },
			getPending: async () => ({ notifications: [...pending.keys()].map((id) => ({ id })) }),
			addListener: async () => ({ remove() {} })
		};
	});
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	const refs = () => page.evaluate(() => [...window.__tlPending.values()].map((n) => n.extra.ref));
	await openBackfill(page); // App-Start plant die Erinnerungen
	await expect.poll(async () => (await refs()).some((r) => r.startsWith('reminder|2026-11-30|'))).toBe(true);
	await expect(page.getByLabel('Routine')).toHaveValue('own_gk');
	await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
	await page.getByLabel('Datum und Startzeit').fill('2026-11-30T08:00');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await expect(page).toHaveURL(/nachgetragen/);
	await expect.poll(async () => (await refs()).some((r) => r.startsWith('reminder|2026-11-30|'))).toBe(false);
	expect((await refs()).some((r) => r.startsWith('reminder|2026-12-02|'))).toBe(true); // andere Tage bleiben
});
