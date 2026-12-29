import { test, expect } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, openBudget, presetRoutines, cardMenu, showTab, skipBlock, blockSkippable, setShoulder, shoulderSlider, openSummaryMore } from '../helpers/mock-api.js';
import { routineFingerprint } from '../../src/lib/plantrace.js';

const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });

test('Einheit erfassen, neu laden, speichern und hochladen', async ({ page }) => {
	const db = await mockApi(page);
	// ohne Plan-Eintrag heute: die gespeicherte Einheit steht unter „Zuletzt“; an einem Trainingstag stünde sie nur auf der
	// Karte „Erledigt“ (keine Dublette, Korrektur B6) – so hängt der Test nicht am Wochentag
	db.user.notify = { plan: [] };
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await login(page);

	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	await expect(page.getByRole('heading', { level: 2, name: 'Aufwärmen' })).toBeVisible();

	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '35');
	await page.fill('[aria-label="Wiederholungen Latzug, enger neutraler Griff"]', '13');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await expect(page.locator('.rest.show')).toBeVisible(); // Supersatz-Pause
	await page.locator('.rest').getByRole('button', { name: 'Weiter' }).click();
	await goToStep(page, 'Schulter-Vorbereitung');
	await item(page, 'Kabel-Außenrotation').getByRole('button', { name: /^Erledigt/ }).click();

	await page.reload();
	await expect(page.getByRole('heading', { level: 2, name: 'Schulter-Vorbereitung' })).toBeVisible(); // Schritt bleibt
	await goToStep(page, 'Beinpresse');
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('60');
	await expect(item(page, 'Latzug').locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'true');

	await endTraining(page);
	await page.locator('.fin summary', { hasText: 'Notiz' }).click();
	await page.getByLabel('Notiz zur Einheit').fill('Test-Notiz');
	// Schulterwert: Skala in der Beschriftung, Info-Knopf mit Blase unter der Zeile (Verschlanken N10)
	// L-E16: Knopfraster 0–10 als Radiogruppe statt Regler, leer bis zum ersten Tipp
	// Regler statt Raster (19. 12. 2026): leer bis zur Wahl
	const shoulder = shoulderSlider(page);
	await expect(shoulder).toHaveAttribute('aria-valuetext', 'Noch nicht angegeben');
	await expect(page.locator('.shoulder')).toContainText('Noch offen. Zum Angeben antippen oder schieben.');
	await expect(page.getByText('0 keine Beschwerden')).toHaveCount(0);
	const info = page.locator('.shoulder').getByRole('button', { name: 'Warum: Schulter' });
	await expect(info).toHaveAttribute('aria-expanded', 'false');
	await expect(page.locator('.shoulder')).not.toContainText('Keine Diagnose.');
	await info.click();
	await expect(info).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('.shoulder .tl-bubble')).toContainText('Keine Diagnose.');
	await page.keyboard.press('Escape'); // schließt die Blase, Fokus zurück auf den Knopf
	await expect(page.locator('.shoulder .tl-bubble')).toHaveCount(0);
	await expect(info).toBeFocused();
	await setShoulder(page, 3);
	await expect(page.locator('.shoulder').getByRole('button', { name: 'Wert entfernen' })).toBeVisible();
	await expect(shoulder).toHaveAttribute('aria-valuetext', 'Schulter 3');
	await saveSession(page);
	await expect(page).toHaveURL(/\/$/);
	await expect.poll(() => db.set_logs.length).toBe(2);

	const s = db.sessions[0];
	expect(s).toMatchObject({ kind: 'kraft', phase: '', title: 'Ganzkörper · Kraft', volume_kg: 60 * 15 + 35 * 13, shoulder: 3, note: 'Test-Notiz', user: 'u1' });
	expect(s.prep_done).toEqual(['ar']);
	expect(db.set_logs.map((x) => [x.set_no, x.kg, x.reps])).toEqual([[1, 60, 15], [1, 35, 13]]);
	await expect(page.locator('.recent li')).toHaveCount(1);
	await expect(page.locator('.recent li')).toContainText('Schulter 3'); // Liste unverändert
	expect(errors).toEqual([]);
});

test('Offline gespeichert, später automatisch hochgeladen', async ({ page, context }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline });
	await login(page);
	await startRoutine(page, 'Ausdauer'); // Mittwoch
	// Erst offline, wenn die Einheit geladen ist; sonst lädt ihr Seiten-Chunk nicht mehr (Fehler 500, flackerte).
	await page.getByRole('button', { name: 'Beenden', exact: true }).waitFor();
	offline = true;
	await context.setOffline(true);
	await endTraining(page);
	await saveSession(page);
	await expect(page.getByText('1 Einheit wartet aufs Hochladen')).toBeVisible();
	expect(db.sessions.length).toBe(0);

	offline = false;
	await context.setOffline(false);
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect(page.getByText('wartet aufs Hochladen')).toHaveCount(0);
	expect(db.sessions[0].kind).toBe('ausdauer');
});

test('Vorwerte der letzten Einheit werden angezeigt und vorbelegt', async ({ page }) => {
	const db = await mockApi(page);
	// Neueste zuerst, wie die API mit sort=-created liefert (Mock dreht die Liste um).
	for (const [set_no, reps] of [[1, 15], [2, 14]]) {
		db.set_logs.push({ id: `old${set_no}`, session: 's_alt', set_no, kg: 62.5, reps, expand: { exercise: { key: 'bp' }, session: { id: 's_alt' } } });
	}
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await expect(item(page, 'Beinpresse').locator('.last')).toHaveText('Letztes Mal Satz 1: 62,5 kg × 15');
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('62,5');
});

test('Nach dem Speichern: Zusammenfassung mit Bestwerten, Startseite mit Wochenübersicht', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '62.5');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	// Vorgeschichte im Cache der Auswertung: Beinpresse 60 kg × 15
	const bp = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-catalog')).exercises.find((e) => e.key === 'bp').id);
	await page.evaluate((id) => localStorage.setItem('tl-stats', JSON.stringify({ at: 'x', user: 'u1', sessions: [{ id: 's0', kind: 'kraft', started: '2026-01-05 16:00:00.000Z', duration_min: 60, shoulder: 0 }], sets: [{ session: 's0', exercise: id, set_no: 1, kg: 60, reps: 15 }], cardio: [] })), bp);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('main.done h1')).toBeVisible();
	const recs = page.locator('.recs-acc'); // „Ein Blick“: Akkordeon, bei einem Bestwert offen
	await expect(recs).toHaveAttribute('open', '');
	await expect(recs).toContainText('Neuer Bestwert');
	await expect(recs).toContainText('Beinpresse');
	// Vorher/Nachher mit Datum des bisherigen Bestwerts (Erfolge D2, Animationen M2)
	await expect(recs.locator('li span')).toHaveText(/^62,5\u00a0kg\u00a0×\u00a015 – vorher 60\u00a0kg \(5\.1\.(?:2026)?\)$/);
	await expect.poll(() => db.sessions.length).toBe(1);
	await openSummaryMore(page);
	await expect(page.getByText('Hochgeladen', { exact: true })).toBeVisible();
	await page.getByRole('link', { name: 'Fertig' }).click();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
	await expect(page.getByTestId('week-line')).toContainText('Kraft 1/2');
	await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
});

test('Spur: vom Zeitbudget weggelassene Blöcke stehen getrennt von eigenem Weglassen, „Doch machen“ nimmt sie heraus', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBudget(page, 'Ausdauer');
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await sheet.getByRole('radio', { name: 'Eigene' }).click();
	await sheet.getByRole('textbox', { name: 'Eigene Zeit in Minuten' }).fill('15');
	await expect(sheet.getByRole('status')).toContainText('Weggelassen: Aufwärmen (weglassbar)');
	await sheet.getByRole('button', { name: /starten · ca\. 15\smin$/ }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).plan.budget.skip)).toEqual(['warm', 'prep']);

	// Aufwärmen doch machen; die Vorbereitung bleibt durch das Budget weggelassen, der Nutzer tippt nie „Weglassen“
	await goToStep(page, 'Aufwärmen');
	await page.getByRole('button', { name: 'Doch machen' }).click();
	expect(await blockSkippable(page)).toBe(true);

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	const t = db.sessions[0].plan_trace;
	expect(t).toEqual({ v: 1, rv: expect.stringMatching(/^f1:[0-9a-f]{16}$/), budget: { minutes: 15, from: expect.any(Number), to: expect.any(Number), skip: ['prep'] } });
	expect(t).not.toHaveProperty('skip');
});

test('Abweichungen vom Plan landen im selben Create: Routinenstand, Zeitbudget, Weglassen, Tausch', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	const gk = p.templates.find((t) => t.id === 'own_gk');
	gk.blocks = gk.blocks.map((b) => (b.id === 'prep' ? { ...b, optional: true } : b));
	const bpItem = gk.blocks.flatMap((b) => b.items).find((it) => it.exercise === 'bp').id;
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: new Date().getDay(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: /^Kürzer:/ }).click();
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	// 60 min reichen ohne die Vorbereitung wegzulassen (realistische Schätzung ca. 75 min)
	await sheet.getByRole('radio', { name: '60 min' }).click();
	await sheet.getByRole('button', { name: /^Gekürzt starten · ca\. \d+\smin$/ }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	// rv = inhaltlicher Stand der Routine (Blöcke vor dem Kürzen), nicht templates.updated
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).plan.rv)).toBe(routineFingerprint(gk));

	await goToStep(page, 'Schulter-Vorbereitung');
	await skipBlock(page);
	await expect(page.getByText('Heute weggelassen.')).toBeVisible();
	await goToStep(page, 'Beinpresse');
	await cardMenu(page, 'Beinpresse', 'Alternative für Beinpresse');
	await page.getByRole('dialog', { name: 'Statt Beinpresse' }).locator('button.pick', { hasText: 'Goblet-Squat' }).click();
	await expect(item(page, 'Goblet-Squat').locator('.swapped')).toHaveText(/statt Beinpresse/);

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	const t = db.sessions[0].plan_trace;
	// das Budget ließ hier keinen Block weg: budget.skip leer, die Vorbereitung ist eigenes Weglassen
	expect(t).toEqual({ v: 1, rv: routineFingerprint(gk), budget: { minutes: 60, from: 75, to: expect.any(Number), skip: [] }, skip: ['prep'], swaps: [{ item: bpItem, from: 'bp', to: 'gs' }] });
	expect(t.budget.to).toBeLessThanOrEqual(60);
	expect(db.sessions[0].template).toBe('own_gk');
});

// SYNC-06 (Lukas 24. 12. 2026): Ist der Speicher des Geräts voll, sagt die Einheit es, statt still nichts zu sichern.
test('Voller Speicher in der Einheit: Hinweis im Hinweis-Platz, die Einheit läuft weiter', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.evaluate(() => {
		const real = Storage.prototype.setItem;
		Storage.prototype.setItem = function (k, v) {
			if (k === 'tl-live') throw new DOMException('voll', 'QuotaExceededError');
			return real.call(this, k, v);
		};
	});
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await expect(page.getByText('Speicher auf dem Gerät voll – deine Eingaben bleiben nur, solange die App offen ist.')).toBeVisible();
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await expect(item(page, 'Beinpresse').locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'true');
});

// Test-Lücken EINHEIT-15: Handy gesperrt während der Pause, dieselbe Einheit in zwei Tabs
test('Pause läuft im Hintergrund weiter: danach stimmt die Restzeit bzw. steht „Los: …“', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '35');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	const rest = page.locator('.rest.show');
	const left = async () => { const [m, s] = (await rest.locator('.num').innerText()).match(/(\d+):(\d+)/).slice(1).map(Number); return m * 60 + s; };
	await expect(rest).toHaveAttribute('data-mode', 'run');
	const before = await left();
	expect(before).toBeGreaterThan(40);
	// fastForward: Timer feuern höchstens einmal, wie bei einer Seite, die im Hintergrund angehalten war
	await page.clock.fastForward(20000);
	await page.clock.runFor(1000);
	await expect.poll(left).toBeLessThanOrEqual(before - 20);
	expect(await left()).toBeGreaterThanOrEqual(before - 24);
	await page.clock.fastForward(before * 1000);
	await page.clock.runFor(1000);
	await expect(rest).toHaveAttribute('data-mode', 'over');
	await expect(rest.locator('.rlos')).toContainText('Los: ');
});

test('Dieselbe Einheit in zwei Tabs gespeichert: am Server steht sie einmal', async ({ page, context }) => {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	const second = await context.newPage();
	await mockApi(second, { db });
	await second.goto('/einheit');
	await expect(second.locator('.stepnav')).toBeVisible();
	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	await endTraining(second);
	await second.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(second.locator('main.done h1')).toBeVisible(); // auch der zweite Tab kommt an, statt zu hängen
	await expect.poll(() => second.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox') || '[]').length)).toBe(0);
	expect(db.sessions.length).toBe(1);
	expect(db.set_logs.length).toBe(1);
});

test('Beschädigter Verlauf im Speicher: Einheit speichert mit einfacher Zusammenfassung, genau einmal (EINHEIT-02)', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	await page.evaluate((user) => localStorage.setItem('tl-stats', JSON.stringify({ user, at: new Date().toISOString(), sessions: [null], sets: [null], cardio: [], activities: [] })), db.user.id);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('main.done h1')).toBeVisible();
	// einfache Zusammenfassung: ohne die Teile, die den Verlauf brauchen (Gegenprobe, dass das Rechnen wirklich scheiterte)
	expect(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('tl-last-summary') || 'null'); return s && 'voice' in s; })).toBe(false);
	await expect(page.getByText(/Nicht gespeichert/)).toHaveCount(0);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(await page.evaluate(() => localStorage.getItem('tl-live'))).toBeNull();
});
