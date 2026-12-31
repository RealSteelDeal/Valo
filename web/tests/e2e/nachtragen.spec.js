import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, presetNewAccount, startEditing, setEffort, setShoulder } from '../helpers/mock-api.js';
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

test('Offline nachtragen: Tag-Chips, Routine, gestern 17:00, „Wie geplant“, leere Übungen weggelassen, über die Outbox hochgeladen und in der Woche gezählt', async ({ page, context }) => {
	await page.clock.setFixedTime(new Date('2026-12-02T11:00:00Z')); // Mittwoch 12:00, gestern liegt in dieser Woche
	let offline = false;
	const db = await mockApi(page, { offline: () => offline, preset: { ...presetRoutines(), ...earlier('2026-11-24T16:00:00.000Z') } });
	await login(page);
	await expect(page.getByTestId('week-line')).toContainText('Kraft 0/2');
	await openBackfill(page);
	// L-V07: Tag als Chips; „Heute“ wählt die Routine des Tages (Wochenplan: Ausdauer)
	const days = page.getByRole('radiogroup', { name: 'Tag' });
	await expect(days.getByRole('radio', { name: 'Gestern' })).toBeVisible();
	await days.getByRole('radio', { name: 'Heute' }).click();
	await expect(days.getByRole('radio', { name: 'Heute' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByLabel('Routine')).toHaveValue('own_mi');
	await expect(page.getByText('Art: Ausdauer')).toBeVisible();

	offline = true;
	await context.setOffline(true);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await expect(page.getByText('Art: Kraft')).toBeVisible();
	await page.getByLabel('Datum und Startzeit').fill('2026-12-01T17:00');
	await page.getByLabel('Dauer (min)').fill('60');
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();

	// „Ändern“ im Untertitel (Einfach 3.3); Name „Routine ändern“ enthält den sichtbaren Text (WCAG 2.5.3)
	await expect(page.locator('.routinesub')).toHaveText('Ganzkörper · Kraft · Ändern');
	await expect(page.getByRole('button', { name: 'Ändern: Routine' })).toHaveText('Ändern');
	await expect(page.getByLabel('Datum und Startzeit')).toHaveValue('2026-12-01T17:00');
	// L-V06: keine grauen Vorwerte – Sätze leer, darüber „geplant …“, „Wie geplant“ füllt die Werte vom letzten Mal
	const toggles = page.locator('section.ex .extoggle');
	await expect(toggles).toHaveCount(7);
	// seit 31. 12. 2026 zugeklappt, die Vorgabe steht in der Kurzzeile
	await expect(page.locator('section.ex .extoggle[aria-expanded="true"]')).toHaveCount(0);
	await expect(toggles.first()).toContainText('geplant: 2 Sätze · 20 kg × 12');
	await toggles.first().click();
	await expect(page.getByLabel('Gewicht Beinpresse Satz 2')).toHaveValue('');
	await expect(page.locator('section.ex').first().locator('.planned')).toContainText('geplant: 2 Sätze · 20 kg × 12');
	await page.getByRole('button', { name: 'Wie geplant: Beinpresse' }).click();
	await expect(page.getByLabel('Gewicht Beinpresse Satz 2')).toHaveValue('20');
	await expect(page.getByRole('button', { name: /^Satz \d( · [^:]+)?: Art und Reserve ändern, Beinpresse$/ })).toHaveCount(2);
	await expect(page.getByRole('radiogroup', { name: 'Art Ausdauer-Teil 2' }).getByRole('radio', { name: 'Ausdauer' })).toHaveAttribute('aria-checked', 'true');
	// L-V08: Minuten nur als Platzhalter
	await expect(page.getByLabel('Minuten Ausdauer-Teil 2')).toHaveValue('');
	// Prüfung 23. 12. 2026 (V-003): nur die Zahl im Platzhalter (bei 360 px stand „geplant 2“), das Wort in der Zeile darüber
	await expect(page.getByLabel('Minuten Ausdauer-Teil 2')).toHaveAttribute('placeholder', '30');
	await expect(page.locator('[data-edit="cardio:1"] .from')).toContainText('geplant 30 min');
	await page.getByLabel('Minuten Ausdauer-Teil 2').fill('28');
	// leere Übungen werden angekündigt und weggelassen (G20 A)
	await expect(page.locator('[data-dropped]')).toContainText('7 Einträge ohne Werte fallen weg');
	await expect(toggles.nth(1)).toContainText('geplant: 2 Sätze');
	await page.evaluate(() => scrollTo(0, 0));
	await page.getByRole('button', { name: 'Ansehen' }).click();
	await expect(toggles.nth(1)).toBeInViewport();
	await expect(page.getByRole('button', { name: 'Einheit löschen' })).toHaveCount(0);

	await page.getByLabel('Gewicht Beinpresse Satz 1').fill('62,5');
	await setShoulder(page, 2);
	await setEffort(page, 6);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();

	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&nachgetragen/);
	await expect(page.getByRole('tabpanel', { name: 'Einheiten' }).getByRole('status')).toHaveText('Einheit nachgetragen.'); // ohne Netz: Liste
	await expect(page.locator('.list').getByText('noch nicht hochgeladen')).toBeVisible();
	await expect(page.locator('.list').first()).toContainText('Ganzkörper · Kraft');
	expect(db.sessions).toHaveLength(1); // nur die frühere Einheit
	const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0]);
	expect(entry.session).toMatchObject({ title: 'Ganzkörper · Kraft', kind: 'kraft', started: '2026-12-01T16:00:00.000Z', duration_min: 60, shoulder: 2, rpe: 6, sets_planned: 14 });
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
	await expect.poll(() => db.set_logs.filter((x) => x.session === s.id).length).toBe(2); // nur Beinpresse, leere weggelassen
	await expect(page.getByTestId('week-line')).toContainText('Kraft 1/2');
	await expect(page.getByRole('button', { name: /^Di 1 – Dienstag: Kraft erledigt/ })).toBeVisible();
	// B15: Bearbeiten zeigt das Gewicht mit Komma wie die übrigen Eingaben
	await page.goto(`/einheiten/bearbeiten?id=${s.id}`);
	await startEditing(page);
	// seit L-E24 als Satz-Kachel wie in der Einheit
	await expect(page.getByRole('button', { name: /^Satz 1 · 62,5\s*kg\b.*: ändern, Beinpresse$/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Satz 2 · 20\s*kg\b.*: ändern, Beinpresse$/ })).toBeVisible();
});

test('Doppeltipp auf „Speichern“ legt die Einheit nur einmal an', async ({ page, context }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline, preset: { ...presetRoutines(), ...earlier(new Date(Date.now() - 7 * 86400000).toISOString()) } });
	await login(page);
	await openBackfill(page);
	offline = true;
	await context.setOffline(true);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	await expect(page.locator('section.ex .extoggle')).toHaveCount(7);
	// zweiter Tipp, bevor die Navigation die Seite ersetzt (auf einem langsamen iPhone reicht ein Doppeltipp)
	await page.evaluate(() => {
		const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Speichern');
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
	await page.getByLabel('Dauer (min)').fill('30');
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	await expect(page.locator('.routinesub')).toHaveText('Ausdauer · Ändern');
	await expect(page.locator('section.ex .extoggle')).toHaveCount(0);
	await expect(page.getByText('Kein Ausdauer-Teil.')).toBeVisible();
	// Leerwerte als Satz bzw. Handlung statt „–“ (Korrektur B2, B27)
	await expect(page.getByText('Keine Übung erfasst.')).toBeVisible();
	await expect(page.locator('.effort .ef-note')).toHaveText('Noch offen. Zum Angeben antippen oder schieben.');
	await expect(page.locator('.effort')).not.toContainText('–');
	await page.getByRole('button', { name: 'Ausdauer-Teil' }).click();
	await expect(page.getByLabel('Aktivität Ausdauer-Teil 1').locator('option').first()).toHaveText('Gerät wählen');
	await expect(page.getByLabel('Aktivität Ausdauer-Teil 1').locator('option', { hasText: /^–$/ })).toHaveCount(0);
	await setEffort(page, 6);
	await expect(page.locator('.effort .ef-val')).toHaveText('6schwer bis sehr schwer');
	await page.getByLabel('Minuten Ausdauer-Teil 1').fill('30');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	// L-V03: schon am Server → Leseansicht der neuen Einheit
	await expect(page.getByTestId('session-view')).toBeVisible();
	await expect(page.getByText('Einheit nachgetragen.')).toBeVisible();
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ kind: 'ausdauer', title: '', template: '', sets_planned: 0, duration_min: 30 });
	expect(db.sessions[0]).not.toHaveProperty('plan_trace'); // nachgetragen: Abweichungen vom Plan unbekannt
	await expect.poll(() => db.cardio_logs.length).toBe(1);
	expect(db.cardio_logs[0]).toMatchObject({ phase: 'ausdauer', role: 'main', minutes: 30 });
});

test('Neues Konto ohne Vorwerte: leere Satzfelder erst nach dem Speicherversuch bzw. nach Verlassen rot', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	// ohne Vorwert: zugeklappt wie alle (31. 12. 2026), „Alle wie geplant“ hätte nichts zu füllen
	await expect(page.locator('section.ex .extoggle[aria-expanded="true"]')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Alle wie geplant' })).toHaveCount(0);
	await page.locator('section.ex .extoggle').first().click();
	const kg = page.getByLabel('Gewicht Beinpresse Satz 1');
	await expect(kg).toHaveValue('');
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0); // vorher 28 rote Felder (7 Übungen × 2 Sätze × 2)
	await expect(page.getByRole('alert')).toHaveCount(0);
	// Datum und Dauer weiter sofort
	const dur = page.getByLabel('Dauer (min)');
	const was = await dur.inputValue();
	await dur.fill('0');
	await expect(dur).toHaveAttribute('aria-invalid', 'true');
	await dur.fill(was);
	await expect(dur).toHaveAttribute('aria-invalid', 'false');
	// Leere Übungen werden weggelassen, nicht rot (L-V06); eine angefangene wird geprüft, Verlassen markiert nur das Feld
	await kg.focus();
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').focus();
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
	await kg.fill('40');
	const reps = page.getByLabel('Wiederholungen Beinpresse Satz 1');
	await reps.focus();
	await kg.focus();
	await expect(reps).toHaveAttribute('aria-invalid', 'true');
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(1);
	// Speicherversuch (G08 C): „Bitte 2 Sätze prüfen“, Sprung zum ersten Fehler, nichts landet in der Outbox
	await page.evaluate(() => scrollTo(0, 0));
	await expect(reps).not.toBeInViewport();
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('.savebar .msg')).toHaveText('Bitte 2 Sätze prüfen.');
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(3);
	await expect(reps).toBeInViewport();
	expect(await page.evaluate(() => localStorage.getItem('tl-outbox'))).toBeNull();
});

test('Zukunft: Start morgen wird markiert, nichts gespeichert; „Ändern“ (Routine) fragt nur bei Änderungen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Datum und Startzeit').fill(`${addDays(dateIn(), 1)}T10:00`);
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	await expect(page.getByText('Liegt in der Zukunft.')).toBeVisible();
	await expect(page.getByLabel('Datum und Startzeit')).toHaveAttribute('aria-invalid', 'true');
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('tl-outbox'))).toBeNull();

	// Ohne Routine, leer: weiter, unverändert zurück ohne Nachfrage, geändert mit Nachfrage
	await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
	await page.getByLabel('Datum und Startzeit').fill('2026-01-05T10:00');
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	const ask = page.getByRole('dialog', { name: 'Eingaben verwerfen?' });
	await page.getByRole('button', { name: 'Ändern: Routine' }).click();
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	await expect(ask).toHaveCount(0);
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	await page.getByLabel('Notiz').fill('Laufen draußen');
	await page.getByRole('button', { name: 'Ändern: Routine' }).click();
	await ask.getByRole('button', { name: 'Weiter bearbeiten' }).click(); // Rückfrage als Sheet (R7)
	await expect(ask).toHaveCount(0);
	await expect(page.getByLabel('Notiz')).toHaveValue('Laufen draußen');
});

test('„Nicht gemacht“ je Übung und letzte Satzzeile: mit 5 s Rückgängig; Fehler öffnet zugeklappte Übungen; Volumen am Ende', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), ...earlier(new Date(Date.now() - 7 * 86400000).toISOString()) } });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	const toggles = page.locator('section.ex .extoggle');
	await expect(toggles).toHaveCount(7);
	// ohne Werte kein Volumen; „Wie geplant“ füllt eine Übung (2 × 20 kg × 12)
	await expect(page.locator('p.vol')).toHaveCount(0);

	const bp = page.locator('section.ex', { has: page.locator('.extoggle', { hasText: 'Beinpresse' }) });
	// Bild am Namen öffnet die Übungsseite, das Formular bleibt (Lukas 29. 12. 2026, Bedienfragen 5 A)
	await bp.getByRole('button', { name: /^Anleitung: Beinpresse/ }).click();
	const guide = page.getByRole('dialog', { name: /Beinpresse/ });
	await expect(guide).toBeVisible();
	await guide.getByRole('button', { name: 'Schließen' }).click();
	await expect(guide).toHaveCount(0);
	await expect(toggles).toHaveCount(7);
	await bp.locator('.extoggle').click();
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
	await expect(plk.locator('.exline')).toHaveText(/Noch keine Werte|geplant/);
	await expect(plk.getByRole('button', { name: 'Nicht gemacht' })).toHaveCount(0); // steht neben „+ Satz“, also erst aufgeklappt
	await plk.locator('.extoggle').click();
	await plk.getByRole('button', { name: 'Nicht gemacht' }).click();
	await expect(toggles).toHaveCount(7);

	// Fehler in einer zugeklappten Übung: der Speicherversuch klappt sie auf
	const ru = page.locator('section.ex', { has: page.locator('.extoggle', { hasText: 'Rudern' }) });
	await ru.locator('.extoggle').click();
	await ru.getByRole('button', { name: /^Wie geplant: Rudern/ }).click();
	await expect(page.locator('p.vol')).toHaveText(/^Volumen: 480\skg$/);
	const ruReps = page.getByLabel(/^Wiederholungen Rudern.* Satz 1$/);
	await ruReps.fill('');
	await ru.locator('.extoggle').click();
	await expect(ru.locator('.extoggle')).toHaveAttribute('aria-expanded', 'false');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('.savebar .msg')).toHaveText('Bitte 1 Satz prüfen.');
	await expect(ru.locator('.extoggle')).toHaveAttribute('aria-expanded', 'true');
	await expect(ruReps).toHaveAttribute('aria-invalid', 'true');
	expect(await page.evaluate(() => localStorage.getItem('tl-outbox'))).toBeNull();

	// Rückgängig gehört zum Formular: nach „Ändern“ (andere Routine) holt es keine Übung der alten Routine zurück
	await bp.getByRole('button', { name: 'Nicht gemacht' }).click();
	await expect(page.locator('.toast')).toContainText('Beinpresse: nicht gemacht');
	await page.getByRole('button', { name: 'Ändern: Routine' }).click();
	await page.getByRole('dialog', { name: 'Eingaben verwerfen?' }).getByRole('button', { name: 'Verwerfen' }).click();
	await expect(page.locator('.toast')).toHaveCount(0);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	await expect(toggles).toHaveCount(7);
});

test('Ausdauer: Ø Puls in der Hauptzeile, „Gerätewerte“ zugeklappt; ohne Körperprofil nennt es die fehlenden Angaben, „Ergänzen“ fragt erst', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBackfill(page);
	await expect(page.locator('a.tl-choice', { hasText: 'Sonstige Aktivität' })).toBeVisible();
	await page.getByLabel('Routine').selectOption({ label: 'Ausdauer' });
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	// L-E03/L-V14: Puls steht ohne Aufklappen in der Zeile, der Rest heißt „Gerätewerte“ (erst mit gewähltem Gerät)
	await page.getByLabel('Ø Puls Ausdauer-Teil 1').fill('120');
	await expect(page.locator('.cardio details.cdet')).toHaveCount(0);
	await page.getByLabel('Aktivität Ausdauer-Teil 1').selectOption({ label: 'Rad' });
	const det = page.locator('.cardio details.cdet').first();
	await expect(det).not.toHaveAttribute('open', '');
	await expect(det.locator('summary')).toHaveText('Gerätewerte');
	// L-V11: nennt, was fehlt; „Ergänzen“ mit Eingaben fragt „Erst speichern?“
	await expect(page.getByText('Für kcal fehlen Geschlecht, Geburtsjahr und Gewicht.')).toBeVisible();
	await page.getByRole('button', { name: 'Ergänzen' }).click();
	const ask = page.getByRole('dialog', { name: 'Erst speichern?' });
	await expect(ask.getByRole('button', { name: 'Speichern und weiter' })).toBeVisible();
	await ask.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page).toHaveURL(/neu/);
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
		await page.getByRole('button', { name: 'Weiter', exact: true }).click();
		const box = page.getByRole('switch', { name: /In Apple Health eintragen/ });
		await expect(box).toBeChecked(); // Vorgabe an, wenn verbunden
		if (!on) await box.uncheck();
		await page.getByRole('button', { name: 'Speichern', exact: true }).click();
		await expect(page).toHaveURL(/nachgetragen|bearbeiten\?id=/);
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
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Speichern', exact: true })).toBeVisible();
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
	await page.getByRole('radiogroup', { name: 'Tag' }).getByRole('radio', { name: 'Heute' }).click();
	await expect(page.getByLabel('Routine')).toHaveValue('own_gk');
	await page.getByLabel('Datum und Startzeit').fill('2026-11-30T08:00');
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	// Termin-Modell (B2, L-S02): nur eine zählende Kraft-Einheit (mit Arbeitssatz) erledigt den Kraft-Termin des Tages
	await page.locator('section.ex .extoggle').first().click();
	await page.getByLabel('Gewicht Beinpresse Satz 1').fill('60');
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('12');
	await page.getByLabel('Gewicht Beinpresse Satz 2').fill('60');
	await page.getByLabel('Wiederholungen Beinpresse Satz 2').fill('12');
	await setShoulder(page, 2);
	await setEffort(page, 6);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page).toHaveURL(/nachgetragen|bearbeiten\?id=/);
	await expect.poll(async () => (await refs()).some((r) => r.startsWith('reminder|2026-11-30|'))).toBe(false);
	expect((await refs()).some((r) => r.startsWith('reminder|2026-12-02|'))).toBe(true); // andere Tage bleiben
});

test('„Alle wie geplant“ füllt nur leere Übungen und Minuten, Rückgängig nimmt genau das zurück', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), ...earlier(new Date(Date.now() - 7 * 86400000).toISOString()) } });
	await login(page);
	await openBackfill(page);
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	const line = page.locator('section.ex .exline');
	const min = page.getByLabel('Minuten Ausdauer-Teil 2');
	await page.locator('section.ex .extoggle').first().click();
	await page.getByLabel('Gewicht Beinpresse Satz 1').fill('55');
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('9');
	await page.locator('section.ex .extoggle').first().click();
	await expect(line.first()).toContainText('55 kg × 9');
	const before = await line.allTextContents();
	await page.getByRole('button', { name: 'Alle wie geplant' }).click();
	await expect(min).toHaveValue('30');
	await expect(line.first()).toContainText('55 kg × 9');
	await expect(line.nth(1)).toHaveText(/^2 × /);
	await expect(page.getByRole('button', { name: 'Alle wie geplant' })).toHaveCount(0);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(min).toHaveValue('');
	expect(await line.allTextContents()).toEqual(before);
});
