import { test, expect } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, openBudget, presetRoutines, presetSessions, cardMenu, plusMenu, plusOffers, showTab, platesText, openPlates } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

// Paket „Im Studio“: Ton, Rückstufung, Bestwert live, RIR, Aufwärm- und Drop-Sätze, Scheiben, Zeitbudget.
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const kraft3 = () => presetRoutines({ phase: 'b' }); // 3 Sätze je Übung, Zone 2 20 min

// Test-Hooks für Ton und Haptik vor dem Laden der Seite (überstehen auch ein Neuladen).
async function hooks(page) {
	await page.addInitScript(() => {
		window.__sounds = [];
		window.__tlSound = (k) => window.__sounds.push(k);
		window.__haptics = [];
		window.__tlHaptic = (k) => window.__haptics.push(k);
	});
}
const sounds = (page) => page.evaluate(() => window.__sounds);
const haptics = (page) => page.evaluate(() => window.__haptics);

async function startAt(page, step = 'Beinpresse', routine) {
	await startRoutine(page, routine);
	await goToStep(page, step);
}

test('Ton bei Pausenende auch auf einem anderen Tab, einmal und nicht noch einmal in der Einheit', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-14T17:00:00Z') });
	await hooks(page);
	await mockApi(page);
	await login(page);
	await startAt(page);
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await expect(page.locator('.rest.show')).toBeVisible();
	const left = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).rest.until - Date.now());
	await page.goto('/plan');
	await expect(page.locator('nav.tabbar')).toBeVisible();
	expect(await sounds(page)).toEqual([]);
	await page.clock.runFor(left + 1500);
	await expect.poll(() => sounds(page)).toEqual(['end']);
	await page.clock.runFor(5000);
	expect(await sounds(page)).toEqual(['end']);
	await page.goto('/einheit');
	await expect(page.locator('.rest.show')).toHaveAttribute('data-mode', 'over');
	expect(await sounds(page)).toEqual([]); // neu geladene Seite: kein zweiter Ton
});

test('Ton bei Pausenende, zusammen mit der Haptik', async ({ page }) => {
	await hooks(page);
	await mockApi(page);
	await login(page);
	await startAt(page);
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click(); // Ende des Supersatzes: Pause
	await expect(page.locator('.rest.show')).toBeVisible();
	for (let i = 0; i < 5; i++) await page.getByRole('button', { name: '−15 s: Pause kürzer' }).click();
	// M-02 (B1): das Ende bleibt als „Los: …“ stehen, bis zur nächsten Handlung
	await expect(page.locator('.rest.show')).toHaveAttribute('data-mode', 'over');
	expect(await sounds(page)).toEqual(['end']); // Pause unter 10 s: keine Vorwarnung
	expect(await haptics(page)).toContain('success');
});

test('Vorwarnung 3 s vorher nur mit Schalter, Ton aus = still', async ({ page }) => {
	await hooks(page);
	await mockApi(page);
	await login(page);
	await startAt(page);
	const restIn = (ms) => page.evaluate((ms) => {
		const s = JSON.parse(localStorage.getItem('tl-live'));
		s.rest = { until: Date.now() + ms, total: 60 };
		localStorage.setItem('tl-live', JSON.stringify(s));
	}, ms);

	await page.evaluate(() => localStorage.setItem('tl-sound-warn', 'true'));
	await restIn(3600);
	await page.reload();
	await expect.poll(() => sounds(page), { timeout: 8000 }).toEqual(['warn', 'end']);

	await page.evaluate(() => localStorage.setItem('tl-sound-warn', 'false'));
	await restIn(3600);
	await page.reload();
	await expect.poll(() => sounds(page), { timeout: 8000 }).toEqual(['end']);

	await page.evaluate(() => localStorage.setItem('tl-sound', 'false'));
	await restIn(3000);
	await page.reload();
	await expect(page.locator('.rest.show')).toBeVisible();
	await expect(page.locator('.rest.show')).toHaveAttribute('data-mode', 'over', { timeout: 8000 });
	await page.waitForTimeout(600);
	expect(await sounds(page)).toEqual([]);
	expect(await haptics(page)).toContain('success');
});

test('Kein nachträglicher Ton: Pause und Timer, die während Sperre oder vor dem Neuladen abliefen, enden still', async ({ page }) => {
	await hooks(page);
	await mockApi(page);
	await login(page);
	await startAt(page);
	const warm = await page.evaluate(() => {
		const s = JSON.parse(localStorage.getItem('tl-live'));
		const now = Date.now();
		const id = s.plan.blocks.find((b) => b.type === 'cardio').items[0].id;
		s.rest = { until: now - 240000, total: 90 }; // Pause vor 4 min zu Ende, die Mitteilung kam schon
		s.timers = { ...s.timers, [id]: { left: 600, since: now - 900000 } }; // Timer vor 5 min abgelaufen
		localStorage.setItem('tl-live', JSON.stringify(s));
		return id;
	});
	await page.reload();
	const live = () => page.evaluate((id) => { const s = JSON.parse(localStorage.getItem('tl-live')); return { rang: !!s.rest?.rang, running: !!s.timers[id].since, over: !!s.timers[id].over }; }, warm);
	// M-02 (B1): die abgelaufene Pause bleibt als „vorbei“ stehen, aber still; der Timer zählt still in der Überzeit
	// weiter, auch wenn sein Schritt nicht angezeigt wird (Lukas 19. 12. 2026)
	await expect.poll(live).toEqual({ rang: true, running: true, over: true });
	await page.waitForTimeout(1200);
	expect(await sounds(page)).toEqual([]);
	expect(await haptics(page)).not.toContain('success');
});

test('Rückstufung: zweimal in Folge meist unter der Untergrenze → leichter; Übernehmen setzt kg und Wdh', async ({ page }) => {
	const sets = (reps) => reps.map((r) => ({ key: 'bp', kg: 60, reps: r }));
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(7), sets: sets([9, 10]) }, { started: daysAgo(3), sets: sets([9, 10]) }]) });
	await login(page);
	await startAt(page);
	const bp = item(page, 'Beinpresse');
	await expect(bp.locator('.prog-hint')).toContainText('Leichter: 57,5 kg');
	// Begründung in der Blase am Info-Knopf (N18), nicht als eigene Zeile
	await expect(bp.locator('.prog-hint')).not.toContainText('Zweimal in Folge');
	await bp.getByRole('button', { name: /^Leichter: 57,5\skg: Warum/ }).click();
	await expect(bp.locator('.prog-hint .tl-bubble')).toHaveText('Zweimal in Folge meist unter 12 Wdh');
	await expect(bp.locator('.ph-row > svg').first()).toBeVisible(); // Icon statt Text-Glyphe
	await expect(bp.locator('.ph-row')).not.toContainText('↓');
	await bp.getByRole('button', { name: 'Übernehmen: Rückstufung für Beinpresse, 57,5 kg' }).click();
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('57,5');
	await expect(page.locator('[aria-label="Wiederholungen Beinpresse"]')).toHaveValue('12');
	await expect(bp.locator('.prog-hint')).toContainText('übernommen');
});

test('Gegenprobe: alle Sätze oben → Steigerung, keine Rückstufung', async ({ page }) => {
	const sets = (reps) => reps.map((r) => ({ key: 'bp', kg: 60, reps: r }));
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(7), sets: sets([9, 10]) }, { started: daysAgo(3), sets: sets([16, 16]) }]) });
	await login(page);
	await startAt(page);
	const hint = item(page, 'Beinpresse').locator('.prog-hint');
	await expect(hint).toContainText('Steigern auf 62,5 kg');
	await expect(hint).not.toContainText('Leichter');
});

test('Bestwert live: Hinweis und Pokal nur beim Übertreffen, Markierung wandert und folgt Rückgängig', async ({ page }) => {
	await hooks(page);
	await mockApi(page, { preset: { ...kraft3(), ...presetSessions([{ started: daysAgo(3), sets: [{ key: 'bp', kg: 60, reps: 12 }] }]) } });
	await login(page);
	await startAt(page);
	const bp = item(page, 'Beinpresse');
	const toast = page.locator('.toast');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '62,5');
	await page.fill('[aria-label="Wiederholungen Beinpresse"]', '12');

	await bp.locator('.set[data-set$=":0"]').click();
	await expect(toast).toContainText(/Bestwert.*62,5\skg\s×\s12|62,5\skg\s×\s12.*Bestwert/);
	await expect(bp.getByRole('button', { name: 'Satz 1, neuer Bestwert' })).toBeVisible();
	expect(await haptics(page)).toEqual(['success']);

	await bp.locator('.set[data-set$=":1"]').click();
	await expect(toast).toContainText(/Beinpresse: Satz 2( von \d| ·)/);
	await expect(bp.getByRole('button', { name: 'Satz 1, neuer Bestwert' })).toBeVisible();
	expect((await haptics(page)).at(-1)).toBe('light');

	await page.fill('[aria-label="Wiederholungen Beinpresse"]', '13');
	await bp.locator('.set[data-set$=":2"]').click();
	await expect(toast).toContainText(/Bestwert.*62,5\skg\s×\s13|62,5\skg\s×\s13.*Bestwert/);
	await expect(bp.getByRole('button', { name: 'Satz 3, neuer Bestwert' })).toBeVisible();
	await expect(bp.getByRole('button', { name: /^Satz 1: / })).toBeVisible();

	await toast.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(bp.getByRole('button', { name: 'Satz 1, neuer Bestwert' })).toBeVisible();
	await expect(bp.locator('.set.best')).toHaveCount(1);

	// Übung ohne Verlauf: erster Satz ist kein Bestwert-Hinweis
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '40');
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await expect(toast).toContainText(/Satz 1( von \d| ·)/);
	await expect(item(page, 'Latzug').locator('.set.best')).toHaveCount(0);
});

test('RIR je Satz: Auswahl nach dem Erfassen, Versagen, gespeichert als rpe/failure', async ({ page }) => {
	const db = await mockApi(page, { preset: kraft3() });
	await login(page);
	await startAt(page);
	const bp = item(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');

	await bp.locator('.set[data-set$=":0"]').click();
	const rir = bp.locator('.rir');
	await expect(rir).toContainText('Satz 1: Wie viele hättest du noch geschafft?');
	// Alltagswort statt Abkürzung; der Fachbegriff steht nur in der Erklärung (Ebene 2, Blase am Info-Knopf) mit Quelle
	await rir.getByRole('button', { name: 'Was heißt das?' }).click();
	await expect(rir).toContainText('Wie viele saubere Wiederholungen noch gegangen wären.');
	await expect(rir.getByRole('link', { name: /Helms 2016/ })).toBeVisible();
	await rir.getByRole('radio', { name: '2 in Reserve' }).click();
	await expect(rir).toHaveCount(0);
	// Kachel zeigt nur Werte (ruhige Einheit 18. 12. 2026), die Reserve steht im Namen
	await expect(bp.locator('.set[data-set$=":0"]')).toHaveAttribute('aria-label', /2 in Reserve/);
	await expect(bp.locator('.set[data-set$=":0"]')).not.toHaveAttribute('aria-label', /RIR/);

	await bp.locator('.set[data-set$=":1"]').click(); // Zeile ignorieren
	await expect(rir).toContainText('Satz 2: Wie viele hättest du noch geschafft?');
	await bp.locator('.set[data-set$=":2"]').click();
	await expect(rir).toContainText('Satz 3: Wie viele hättest du noch geschafft?');
	await expect(bp.getByRole('radiogroup', { name: 'Wiederholungen in Reserve, Satz 3 Beinpresse' })).toBeVisible();
	await rir.getByRole('button', { name: 'Versagen' }).click();
	await expect(rir).toHaveCount(0);
	await expect(bp.locator('.set[data-set$=":2"]')).toHaveAttribute('aria-label', /Versagen/);

	// Ändern im Satz-Sheet: RIR 1 an Satz 2
	await bp.locator('.set[data-set$=":1"]').click();
	const ed = page.getByRole('dialog', { name: 'Satz 2 ändern' });
	await ed.getByRole('radio', { name: '1 in Reserve' }).click();
	await ed.getByRole('button', { name: 'Speichern' }).click();
	await expect(bp.locator('.set[data-set$=":1"]')).toHaveAttribute('aria-label', /1 in Reserve/);

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.set_logs.length).toBe(3);
	expect(db.set_logs.map((x) => x.rpe)).toEqual([8, 9, 10]);
	expect(db.set_logs.map((x) => x.failure)).toEqual([false, false, true]);
	expect(db.set_logs.map((x) => x.type)).toEqual(['', '', '']);
});

test('Aufwärm- und Drop-Sätze: Vorschlag, ohne Pause, Reihenfolge und Zählung beim Speichern', async ({ page }) => {
	const db = await mockApi(page, { preset: kraft3() });
	await login(page);
	await startAt(page);
	const bp = item(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '15');
	expect(await plusOffers(page, 'Beinpresse')).toEqual({ warm: false, drop: false }); // unter 20 kg kein Vorschlag
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await plusMenu(page, 'Beinpresse', 'Aufwärmsätze');
	const warm = bp.locator('.warm');
	await expect(warm.locator('button.wset').nth(0)).toContainText('Aufw. 1');
	await expect(warm.locator('button.wset').nth(0)).toContainText('30 kg × 10');
	await expect(warm.locator('button.wset').nth(1)).toContainText('45 kg × 5');
	expect((await plusOffers(page, 'Beinpresse')).warm).toBe(false);
	await warm.locator('button.wset').nth(0).click();
	await expect(page.locator('.toast')).toContainText('Aufwärmsatz erfasst');
	await warm.locator('button.wset').nth(1).click();
	await expect(warm.locator('button.wset[aria-pressed="true"]')).toHaveCount(2);
	await expect(page.locator('.rest.show')).toHaveCount(0);
	await expect(bp.locator('.rir')).toHaveCount(0);

	for (const n of [1, 2, 3]) await bp.locator(`.set[data-set$=":${n - 1}"]`).click();
	await plusMenu(page, 'Beinpresse', 'Drop-Satz');
	const drop = page.getByRole('dialog', { name: 'Drop-Satz nach Satz 3' });
	await expect(drop.getByRole('textbox', { name: 'Gewicht Drop-Satz' })).toHaveValue('47,5');
	await expect(drop.getByRole('textbox', { name: 'Wiederholungen Drop-Satz' })).toHaveValue('15');
	await drop.getByRole('button', { name: 'Erfassen' }).click();
	await expect(page.locator('.toast')).toContainText('Drop-Satz erfasst');
	await expect(bp.locator('.set[data-set$=":2"]')).toContainText('+ Drop 47,5 × 15');
	await expect(page.locator('.rest.show')).toHaveCount(0);

	await endTraining(page);
	await expect(page.locator('.fin .kpis')).toContainText('3/21 Sätze');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('.tiles')).toContainText('3/21');
	await page.getByRole('link', { name: 'Fertig' }).click();
	await expect.poll(() => db.set_logs.length).toBe(6);
	const bpId = db.set_logs[0].exercise;
	const bpLogs = db.set_logs.filter((x) => x.exercise === bpId);
	expect(bpLogs.map((x) => x.set_no)).toEqual([1, 2, 3, 4, 5, 6]);
	expect(bpLogs.map((x) => x.type)).toEqual(['warmup', 'warmup', '', '', '', 'drop']);
	expect(bpLogs.map((x) => x.kg)).toEqual([30, 45, 60, 60, 60, 47.5]);
	expect(db.sessions[0]).toMatchObject({ sets_planned: 21, volume_kg: Math.round(3 * 60 * 15 + 47.5 * 15) });

	// Nächste Einheit: Vorbelegung vom letzten Arbeitssatz, nicht vom Drop
	await startAt(page);
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('60');
	await expect(item(page, 'Beinpresse').locator('.last')).toHaveText('Letztes Mal Satz 1: 60 kg × 15'); // nur der passende Satz (Skizze 18. 12. 2026)
});

test('Tauschen nach dem Aufwärmen: Aufwärmsätze bleiben bei der Übung, an der sie gemacht wurden', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startAt(page);
	const bp = item(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await plusMenu(page, 'Beinpresse', 'Aufwärmsätze');
	await bp.locator('.warm button.wset').nth(0).click(); // Aufw. 1 erfasst, dann ist das Gerät besetzt

	const swapTo = async (from, name) => {
		await cardMenu(page, from, new RegExp(`Alternative für ${from}`));
		// Titel nennt die Übung aus dem Plan („Statt Beinpresse“, auch bei schon getauschter Übung)
		const sheet = page.getByRole('dialog', { name: /^Statt / });
		if (name.startsWith('Zurück')) await sheet.getByRole('button', { name: new RegExp(name) }).click();
		else {
			await sheet.getByRole('button', { name: 'Andere Übung suchen' }).click();
			await sheet.locator('button.pick', { hasText: name }).first().click();
		}
		await expect(sheet).toHaveCount(0);
		await page.waitForFunction(() => !document.body.style.overflow);
	};
	await swapTo('Beinpresse', 'Unterarmstütz');
	const plk = item(page, 'Unterarmstütz');
	await expect(plk.locator('.swapped')).toHaveText(/statt Beinpresse/);
	await expect(plk.locator('.warm')).toHaveCount(0); // Zeit-Übung: keine Aufwärmsätze der Beinpresse
	expect(await plusOffers(page, 'Unterarmstütz')).toEqual({ warm: false, drop: false });

	await swapTo('Unterarmstütz', 'Zurück zu Beinpresse');
	await expect(bp.locator('.warm button.wset')).toHaveCount(2);
	await expect(bp.locator('.warm button.wset[aria-pressed="true"]')).toHaveCount(1);

	await swapTo('Beinpresse', 'Beinstrecker');
	const bs = item(page, 'Beinstrecker');
	await expect(bs.locator('.warm')).toHaveCount(0);
	await page.fill('[aria-label="Gewicht Beinstrecker an der Maschine"]', '30');
	await bs.locator('.set[data-set$=":0"]').click();

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.set_logs.length).toBe(2);
	const exId = (key) => loadSeed().exercises.find((e) => e.key === key).id;
	expect(db.set_logs.find((x) => x.type === 'warmup')).toMatchObject({ exercise: exId('bp'), set_no: 1, kg: 30, reps: 10 });
	expect(db.set_logs.find((x) => x.type === '')).toMatchObject({ exercise: exId('bst'), set_no: 1, kg: 30 });
});

test('Kein Aufwärm-Vorschlag bei Gegengewicht, Eigengewicht und Zeit', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startAt(page);
	await cardMenu(page, 'Latzug', /Alternative für Latzug/);
	await page.getByRole('dialog', { name: 'Statt Latzug' }).locator('button.pick', { hasText: 'Unterstützte Klimmzüge' }).click();
	const kz = item(page, 'Unterstützte Klimmzüge');
	await page.fill('[aria-label="Gewicht Unterstützte Klimmzüge, neutraler Griff"]', '40');
	expect(await plusOffers(page, 'Unterstützte Klimmzüge')).toEqual({ warm: false, drop: false });
	await kz.locator('.set[data-set$=":0"]').click();
	await page.locator('.rir:visible').getByRole('radio', { name: '2 in Reserve' }).click(); // im Supersatz nach Satz 2: Frage im Pausen-Panel
	expect(await plusOffers(page, 'Unterstützte Klimmzüge')).toEqual({ warm: false, drop: true }); // Drop geht auch mit Gegengewicht

	for (const [from, to] of [['Hyperextension', 'Liegestütz erhöht'], ['Bizeps', 'Unterarmstütz']]) {
		await goToStep(page, from);
		await cardMenu(page, from, new RegExp(`Alternative für ${from}`));
		await page.getByRole('dialog', { name: /^Statt / }).getByRole('button', { name: 'Andere Übung suchen' }).click();
		await page.getByRole('dialog', { name: `Statt ${from}` }).getByRole('searchbox').fill(to); // Titel bleibt in der Suche
		await page.locator('button.pick', { hasText: to }).first().click();
		const card = item(page, to);
		await expect(card).toBeVisible();
		expect(await plusOffers(page, to)).toEqual({ warm: false, drop: false });
		await card.locator('.set[data-set$=":0"]').click();
		expect(await plusOffers(page, to)).toEqual({ warm: false, drop: false });
	}
});

test('Scheibenrechner: je Übung einrichten (am Konto, offline nachgereicht), Karte zeigt die Scheiben, Sheet übernimmt', async ({ page, context }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline });
	await login(page);
	await startAt(page);
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	expect(await platesText(page, 'Beinpresse')).toBe(''); // nicht eingerichtet: keine Zeile „Scheiben“

	// L-Z01 (B4): Sheet „Gewicht: <Übung>“ aus dem ⋯-Menü
	await cardMenu(page, 'Beinpresse', 'Scheiben und Gewicht');
	const gear = page.getByRole('dialog', { name: 'Gewicht: Beinpresse' });
	await gear.getByRole('radio', { name: 'Scheiben' }).click();
	await expect.poll(() => db.patches.some((p) => p.plates?.ex?.bp)).toBe(true);
	await gear.getByRole('textbox', { name: 'Leergewicht Beinpresse' }).fill('0');
	await gear.getByRole('textbox', { name: 'Leergewicht Beinpresse' }).press('Enter');
	await expect.poll(() => db.user.plates?.ex?.bp?.base).toBe(0);
	await gear.getByRole('button', { name: 'Schließen' }).click();

	expect(await platesText(page, 'Beinpresse')).toBe('je Seite 25 + 5');
	await openPlates(page, 'Beinpresse');
	const sheet = page.getByRole('dialog', { name: 'Scheiben – Beinpresse' });
	await expect(sheet).toContainText('Je Seite: 25 + 5');
	await sheet.getByRole('textbox', { name: 'Zielgewicht' }).fill('63');
	await expect(sheet).toContainText('63 kg geht mit deinen Scheiben nicht genau.');
	await sheet.getByRole('button', { name: /65\skg übernehmen/ }).waitFor();
	await sheet.getByRole('button', { name: /62,5\skg übernehmen/ }).click();
	await expect(page.locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('62,5');
	expect(await platesText(page, 'Beinpresse')).toBe('je Seite 25 + 5 + 1,25');

	// Offline eingerichtet → online nachgereicht
	offline = true;
	await context.setOffline(true);
	await cardMenu(page, 'Latzug', 'Scheiben und Gewicht');
	await page.getByRole('dialog', { name: /^Gewicht: Latzug/ }).getByRole('radio', { name: 'Scheiben' }).click();
	await page.getByRole('dialog', { name: /^Gewicht: Latzug/ }).getByRole('button', { name: 'Schließen' }).click();
	expect(await platesText(page, 'Latzug')).not.toBe('');
	expect(db.user.plates.ex.lz).toBeUndefined();
	offline = false;
	await context.setOffline(false);
	await expect.poll(() => db.user.plates?.ex?.lz).toEqual({ base: 20, sides: 2 });
	expect(db.user.plates.ex.bp).toEqual({ base: 0, sides: 2 });
});

test('Kürzer: Krafttag auf 60 min (realistisch geschätzt 75): Vorschau = Start, gekürzter Plan, sets_planned gekürzt', async ({ page }) => {
	const p = kraft3();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: new Date().getDay(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	const db = await mockApi(page, { preset: p });
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: /^Kürzer:/ }).click();
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await expect(sheet).toContainText('Ganzkörper · Kraft – geplant ca. 75 min');
	await expect(sheet.getByRole('radio', { name: '60 min' })).toHaveAttribute('aria-checked', 'true');
	const preview = sheet.getByRole('status');
	await expect(preview).toContainText('Kürzer: Aufwärmen 10 → 5 min');
	await expect(preview).toContainText('Weniger Sätze: Hyperextension 3 → 2');
	await expect(preview).toContainText('Gekürzt ca. 60 min · Pausen bleiben gleich · Soll bleibt');
	await sheet.getByRole('button', { name: 'Gekürzt starten · ca. 60 min' }).click();

	await expect(page).toHaveURL(/\/einheit$/);
	await expect(page.locator('.timer .tot')).toHaveText('von 5 min');
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await expect(page.getByRole('dialog', { name: 'Übersicht' }).locator('details.budget')).toContainText('auf ca. 60 min, geplant ca. 75 min'); // L-E32: zugeklappt unter den Schritten
	await page.getByRole('dialog', { name: 'Übersicht' }).getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await goToStep(page, 'Hyperextension');
	await expect(item(page, 'Hyperextension').locator('.plan')).toContainText('Satz 1 von 2 · 12 Wiederholungen');
	await endTraining(page);
	await expect(page.locator('.fin')).toContainText('Gekürzt auf ca. 60 min');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('main.done h1')).toBeVisible();
	await expect(page.locator('main.done')).toContainText('Gekürzt auf ca. 60 min (geplant ca. 75 min)');
	await page.getByRole('link', { name: 'Fertig' }).click();
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0].sets_planned).toBe(14);
});

test('Kürzer: Ausdauertag auf 15 min: Vorbereitung fällt mit Warnung weg, in der Einheit „Doch machen“', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBudget(page, 'Ausdauer');
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await sheet.getByRole('radio', { name: 'Eigene' }).click();
	await sheet.getByRole('textbox', { name: 'Eigene Zeit in Minuten' }).fill('15');
	const preview = sheet.getByRole('status');
	await expect(preview).toContainText('Weggelassen: Aufwärmen (weglassbar)');
	await expect(preview.locator('.tl-msg--warning')).toContainText('Schulter-Vorbereitung fällt weg – nur, weil es sonst nicht reicht.'); // Warnbox (Konzept 11.4), nicht in der Fehlerfarbe
	await expect(preview.locator('li', { hasText: 'Schulter-Vorbereitung' })).toHaveCount(0);
	await sheet.getByRole('button', { name: /starten · ca\. 15\smin$/ }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await goToStep(page, 'Schulter-Vorbereitung');
	await expect(page.getByText('Heute weggelassen.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Doch machen' })).toBeVisible();
});

test('Kürzer: Routine ohne Kürzbares: zeigt die Minimaldauer statt „Passt“ und startet ungekürzt', async ({ page }) => {
	const p = presetRoutines();
	// Ausdauertag mit Aufwärmen 5 min (+ 90 s Wechsel) (schon an der Untergrenze) und 40 min Cardio ohne Zone 2: nichts lässt sich kürzen
	const mi = p.templates.find((t) => t.id === 'own_mi');
	mi.blocks = mi.blocks.filter((b) => b.id !== 'prep').map((b) => b.id === 'warm'
		? { ...b, optional: false, minutes: 5, items: [{ ...b.items[0], seconds: 300 }] }
		: { ...b, minutes: 40, cardio: { ...b.cardio, zone2: false }, items: [{ ...b.items[0], seconds: 2400 }] });
	await mockApi(page, { preset: p });
	await login(page);
	await openBudget(page, 'Ausdauer');
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await expect(sheet).toContainText('geplant ca. 45 min');
	await sheet.getByRole('radio', { name: '30 min' }).click();
	const preview = sheet.getByRole('status');
	await expect(preview).toHaveText('Kürzer als ca. 45 min geht es mit dieser Routine nicht.');
	await expect(sheet.getByRole('button', { name: 'Starten', exact: true })).toHaveCount(0);
	await sheet.getByRole('radio', { name: '60 min' }).click();
	await expect(preview).toHaveText('Passt ohne Kürzen (ca. 45 min).');
	await expect(sheet.getByRole('button', { name: 'Starten', exact: true })).toBeVisible();
	await sheet.getByRole('radio', { name: '30 min' }).click();
	await sheet.getByRole('button', { name: 'Mit ca. 45 min starten' }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).plan.budget)).toBeFalsy();
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await expect(page.getByRole('dialog', { name: 'Übersicht' })).not.toContainText('Gekürzt');
});

test('Übungsverlauf zeigt Reserve, Versagen, Drops und Aufwärmsätze; Zusammenfassung ohne Budget ohne Hinweis', async ({ page }) => {
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(2), sets: [
		{ key: 'bp', kg: 30, reps: 10, type: 'warmup' },
		{ key: 'bp', kg: 60, reps: 14, rpe: 8 },
		{ key: 'bp', kg: 60, reps: 12, failure: true, rpe: 10 },
		{ key: 'bp', kg: 45, reps: 8, type: 'drop' }
	] }]) });
	await login(page);
	await startAt(page);
	await cardMenu(page, 'Beinpresse', 'Verlauf und Notiz');
	const hist = page.getByRole('dialog', { name: 'Beinpresse' });
	await expect(hist.locator('.hist li').first()).toContainText('60 kg × 14 (2 in Reserve) · 60 kg × 12 (Versagen) · + Drop 45 × 8 · 1 Aufwärmsatz');
	await hist.getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('main.done h1')).toBeVisible();
	await expect(page.locator('main.done')).not.toContainText('Gekürzt');
});

// ---------- Steigerung prozentual (ACSM 2009: +2–10 %, erst ab einer Wdh über der oberen Grenze) ----------

test('Steigerung in Prozent: 60 × 16 → 62,5 kg (+4 %)', async ({ page }) => {
	const bp = (reps) => reps.map((r) => ({ key: 'bp', kg: 60, reps: r }));
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(3), sets: bp([16, 16]) }]) });
	await login(page);
	await startAt(page);
	const hint = item(page, 'Beinpresse').locator('.prog-hint');
	await expect(hint).toContainText('Steigern auf 62,5 kg');
	await hint.getByRole('button', { name: /^Steigern auf .*: Warum/ }).click();
	await expect(hint.locator('.tl-bubble')).toHaveText('Letztes Mal alle Sätze mit mindestens 16 Wdh · +4 % (Empfehlung 2–10 %)');
});

test('Gegenprobe: alle Sätze an der oberen Grenze (15) → noch kein Steigerungshinweis', async ({ page }) => {
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(3), sets: [15, 15].map((r) => ({ key: 'bp', kg: 60, reps: r })) }]) });
	await login(page);
	await startAt(page);
	await expect(item(page, 'Beinpresse').locator('[aria-label="Gewicht Beinpresse"]')).toHaveValue('60');
	await expect(item(page, 'Beinpresse').locator('.prog-hint')).toHaveCount(0);
});

test('Kleinster Gewichtsschritt: am Kabel erst Wdh, mit 1,25 kg Schritt dann 16,25 kg; am Konto gespeichert', async ({ page }) => {
	const db = await mockApi(page, { preset: presetSessions([{ started: daysAgo(3), sets: [16, 16, 16].map((r) => ({ key: 'bi', kg: 15, reps: r })) }]) });
	await login(page);
	await startAt(page, 'Bizeps-Curls am Kabel');
	const bi = item(page, 'Bizeps-Curls am Kabel');
	const hint = bi.locator('.prog-hint');
	await expect(hint).toContainText('Erst mehr Wdh: Ziel 17');
	await hint.getByRole('button', { name: /^Erst mehr Wdh.*: Warum/ }).click();
	await expect(hint.locator('.tl-bubble')).toHaveText('Der kleinste Schritt (2,5 kg) wäre +17 % – erst Wdh steigern');

	// L-Z01 (B4): Sheet „Gewicht: <Übung>“ aus dem ⋯-Menü
	await cardMenu(page, 'Bizeps-Curls am Kabel', 'Scheiben und Gewicht');
	const hist = page.getByRole('dialog', { name: 'Gewicht: Bizeps-Curls am Kabel' });
	const chips = hist.getByRole('radiogroup', { name: 'Kleinster Gewichtsschritt' });
	await expect(chips.getByRole('radio', { name: '2,5 kg (Standard)' })).toHaveAttribute('aria-checked', 'true');
	await expect(hist).toContainText('Steckgewicht oder Hantelsprung am Gerät.');
	await chips.getByRole('radio', { name: '1,25 kg' }).click();
	await expect(chips.getByRole('radio', { name: '1,25 kg' })).toHaveAttribute('aria-checked', 'true');
	await expect.poll(() => db.patches.some((p) => p.load_steps?.bi === 1.25)).toBe(true);
	await hist.getByRole('button', { name: 'Schließen' }).click();

	await expect(hint).toContainText('Steigern auf 16,25 kg');
	// der Tipp auf das Kartenmenü hat die Blase geschlossen (L-T00); neu geöffnet folgt sie dem neuen Schritt
	await hint.getByRole('button', { name: /^Steigern auf .*: Warum/ }).click();
	await expect(hint.locator('.tl-bubble')).toContainText('+8 %');
	// kg-Stepper im selben Raster
	await page.fill('[aria-label="Gewicht Bizeps-Curls am Kabel"]', '15');
	await bi.getByRole('button', { name: 'Gewicht Bizeps-Curls am Kabel mehr' }).click();
	await expect(page.locator('[aria-label="Gewicht Bizeps-Curls am Kabel"]')).toHaveValue('16,25');

	// Mit Scheiben: Text statt Auswahl
	await cardMenu(page, 'Bizeps-Curls am Kabel', 'Scheiben und Gewicht');
	await hist.getByRole('radio', { name: 'Scheiben' }).click();
	await expect(hist.locator('[data-gear-step]')).toContainText('Kleinster Schritt: 2,5');
	await expect(hist.getByRole('radiogroup', { name: 'Kleinster Gewichtsschritt' })).toHaveCount(0);
});

test('Drop-Satz im kleinsten Gewichtsschritt der Übung: eigener Schritt 7 kg → 49 kg wird 42, Stepper springt um 7', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startAt(page, 'Bizeps-Curls am Kabel');
	const bi = item(page, 'Bizeps-Curls am Kabel');
	await cardMenu(page, 'Bizeps-Curls am Kabel', 'Scheiben und Gewicht');
	const hist = page.getByRole('dialog', { name: 'Gewicht: Bizeps-Curls am Kabel' });
	await hist.getByRole('radiogroup', { name: 'Kleinster Gewichtsschritt' }).getByRole('radio', { name: '7 kg' }).click();
	await expect.poll(() => db.patches.some((p) => p.load_steps?.bi === 7)).toBe(true);
	await hist.getByRole('button', { name: 'Schließen' }).click();

	await page.fill('[aria-label="Gewicht Bizeps-Curls am Kabel"]', '49');
	await bi.locator('.set[data-set$=":0"]').click();
	await plusMenu(page, 'Bizeps-Curls am Kabel', 'Drop-Satz');
	const drop = page.getByRole('dialog', { name: 'Drop-Satz nach Satz 1' });
	const kg = drop.getByRole('textbox', { name: 'Gewicht Drop-Satz' });
	await expect(kg).toHaveValue('42'); // bisher fest auf 2,5 kg gerundet: 40, am Stapel nicht einstellbar
	await drop.getByRole('button', { name: 'Gewicht Drop-Satz weniger' }).click();
	await expect(kg).toHaveValue('35');
	await drop.getByRole('button', { name: 'Gewicht Drop-Satz mehr' }).click();
	await drop.getByRole('button', { name: 'Gewicht Drop-Satz mehr' }).click();
	await expect(kg).toHaveValue('49');
	await drop.getByRole('button', { name: 'Gewicht Drop-Satz weniger' }).click();
	await drop.getByRole('button', { name: 'Erfassen' }).click();
	await expect(bi.locator('.set[data-set$=":0"]')).toContainText('+ Drop 42 × ');
});

// Steigerungs-/Rückstufungshinweis: Raster wie im Musterbuch, der Titel liegt bei 390 und 360 px auf einer Zeile, „Übernehmen“ ≥ 44 px.
async function expectHintsOnOneLine(page, checks) {
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		for (const [step, name, title] of checks) {
			await goToStep(page, step);
			await showTab(page, name);
			const hint = item(page, name).locator('.prog-hint');
			await expect(hint.locator('.ph-title')).toHaveText(title);
			const lines = await hint.locator('.ph-title').evaluate((el) => {
				const r = document.createRange();
				r.selectNodeContents(el);
				return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
			});
			expect(lines, `${title} bei ${width} px`).toBe(1);
			if ((await hint.locator('.ph-row').getAttribute('aria-expanded')) !== 'true') await hint.locator('.ph-row').click(); // Übernehmen hinter dem Tipp auf die Zeile (Skizze 18. 12. 2026)
			const btn = await hint.getByRole('button', { name: /^Übernehmen: / }).boundingBox();
			expect(btn.height, `Übernehmen bei ${width} px`).toBeGreaterThanOrEqual(44);
			expect(await hint.locator('.ph-val').evaluate((el) => el.getClientRects().length)).toBe(1);
		}
	}
}

test('Hinweistitel ohne Umbruch: Steigern, Erst mehr Wdh, Mehr Wdh, Leichter, Länger halten bei 390 und 360 px', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	const sets = (key, kg, reps, more = {}) => reps.map((r) => ({ key, kg, reps: r, ...more }));
	await mockApi(page, { preset: presetSessions([
		{ started: daysAgo(7), sets: sets('ru', 50, [9, 10]) },
		{ started: daysAgo(3), sets: [...sets('bp', 60, [16, 16]), ...sets('lz', 0, [16, 16]), ...sets('ru', 50, [9, 10]), ...sets('bi', 15, [16, 16, 16]), ...sets('plk', 0, [0, 0], { seconds: 90 })] }
	]) });
	await login(page);
	await startAt(page, 'Hyperextension');
	await cardMenu(page, 'Hyperextension', /Alternative für Hyperextension/);
	await page.getByRole('dialog', { name: 'Statt Hyperextension' }).getByRole('button', { name: 'Andere Übung suchen' }).click();
	await page.getByRole('dialog', { name: 'Statt Hyperextension' }).getByRole('searchbox').fill('Unterarmstütz');
	await page.locator('button.pick', { hasText: 'Unterarmstütz' }).first().click();
	await expectHintsOnOneLine(page, [
		['Beinpresse', 'Beinpresse', 'Steigern auf 62,5 kg'],
		['Beinpresse', 'Latzug', 'Mehr Wdh: Ziel 17'],
		['Brustpresse', 'Rudern am Kabel', 'Leichter: 47,5 kg'],
		['Bizeps', 'Bizeps-Curls am Kabel', 'Erst mehr Wdh: Ziel 17'],
		['Unterarmstütz', 'Unterarmstütz', 'Länger halten: 95 s']
	]);
});

for (const [label, history, title] of [
	['Weniger Gegengewicht', [[3, [16, 16]]], 'Weniger Gegengewicht: 27,5 kg'],
	['Mehr Gegengewicht', [[7, [9, 10]], [3, [9, 10]]], 'Mehr Gegengewicht: 32,5 kg']
]) {
	test(`Hinweistitel ohne Umbruch: ${label} bei 390 und 360 px`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
		await mockApi(page, { preset: presetSessions(history.map(([d, reps]) => ({ started: daysAgo(d), sets: reps.map((r) => ({ key: 'kz', kg: 30, reps: r })) }))) });
		await login(page);
		await startAt(page);
		await cardMenu(page, 'Latzug', /Alternative für Latzug/);
		await page.getByRole('dialog', { name: 'Statt Latzug' }).locator('button.pick', { hasText: 'Unterstützte Klimmzüge' }).click();
		await expectHintsOnOneLine(page, [['Beinpresse', 'Unterstützte Klimmzüge', title]]);
	});
}

test('Ansage am Pausenende (W1): nur mit Schalter, sagt die nächste Übung an', async ({ page }) => {
	await hooks(page);
	await page.addInitScript(() => {
		window.__said = [];
		window.__tlSpeech = (t) => window.__said.push(t);
	});
	await mockApi(page);
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-speech', 'true'));
	await startAt(page);
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click(); // Ende des Supersatzes: Pause
	await expect(page.locator('.rest.show')).toBeVisible();
	for (let i = 0; i < 5; i++) await page.getByRole('button', { name: '−15 s: Pause kürzer' }).click();
	await expect(page.locator('.rest.show')).toHaveAttribute('data-mode', 'over'); // M-02 (B1)
	await expect.poll(() => page.evaluate(() => window.__said)).toEqual([expect.stringMatching(/^Weiter (mit .+\.|geht’s\.)$/)]);
});
