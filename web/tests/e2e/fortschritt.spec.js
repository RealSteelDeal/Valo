import { test, expect } from '@playwright/test';
import { mockApi, login, goToStep, presetRoutines, startRoutine, endTraining, doneLine, showTab, skipBlock, blockSkippable } from '../helpers/mock-api.js';

// Fortschritt in der Einheit, Übergangs-Pausen („Pause · gleich: …“) und Pausen in der Übersicht.
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const kraft3 = () => presetRoutines({ phase: 'b' }); // 3 Sätze je Übung: 21 Arbeitssätze

async function logSets(page, name, n, from = 1) {
	await page.fill(`[aria-label^="Gewicht ${name}"]:not(button)`, '20');
	await page.fill(`[aria-label^="Wiederholungen ${name}"]:not(button)`, '12');
	for (let k = from; k < from + n; k++) await item(page, name).locator(`.set[data-set$=":${k - 1}"]`).click();
}

// „Ohne Timer erledigt“ steht seit der ruhigen Einheit (18. 12. 2026) im Menü ⋯ des Ausdauer-Teils
async function timerDone(page) {
	await page.locator('section.step .thead').getByRole('button', { name: /^Mehr zu / }).click();
	await page.getByRole('dialog').getByRole('button', { name: /^Ohne Timer erledigt/ }).click();
}

test('Fortschritt: Kopfzeile x/y Sätze, Segmente, Übergang nach der Checkliste mit „Geschafft“ und „Gleich“, Weiter springt', async ({ page }) => {
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	const bar = page.getByRole('progressbar', { name: 'Fortschritt der Einheit' });
	await expect(page.getByRole('progressbar', { name: 'Fortschritt der Einheit' })).toHaveAttribute('aria-valuetext', /, 0\/21 Sätze,/);
	await expect(bar).toHaveAttribute('aria-valuenow', '0');
	await expect(bar.locator('.seg')).toHaveCount(7);

	await goToStep(page, 'Schulter-Vorbereitung');
	const boxes = page.locator('.it .chk');
	for (let k = 0; k < 3; k++) await boxes.nth(k).click();
	const rest = page.locator('.rest.show');
	await expect(rest).toBeVisible();
	await expect(rest.locator('.rdone')).toHaveText(doneLine('prep', 'Schulter-Vorbereitung'));
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse + Latzug');
	await expect(rest.locator('.num')).toHaveText(/Pause 1:(30|29|28)/); // Blockwechsel 90 s (G)
	await expect(bar.locator('.seg.full')).toHaveCount(1);
	expect(Number(await bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

	// Hauptaktion des Moments in der Schreibweise der Hauptaktion (Studio: versal; Korrektur B2, B22)
	await expect(rest.getByRole('button', { name: 'Weiter zu Beinpresse + Latzug' })).toHaveCSS('text-transform', 'uppercase');
	await rest.getByRole('button', { name: 'Weiter zu Beinpresse + Latzug' }).click();
	await expect(page.locator('.rest.show')).toHaveCount(0);
	await expect(page.getByRole('heading', { level: 3, name: /Beinpresse/ }).first()).toBeVisible();
});

test('Satzpause zeigt den nächsten Satz, letzter Satz startet den Übergang zum nächsten offenen Schritt; „Danach“ nennt die Pause', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Hyperextension');
	// schmale Zeile „Danach …“ (ruhige Einheit 18. 12. 2026): Pause und Dauer stehen in der Übersicht
	await expect(page.locator('.then .tp')).toHaveCount(0);
	await expect(page.locator('.then small')).toHaveText('Danach');
	const box = await page.locator('.then').boundingBox();
	expect(box.height).toBeGreaterThanOrEqual(44);
	await logSets(page, 'Hyperextension', 1);
	const rest = page.locator('.rest.show');
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Hyperextension · Satz 2');
	await expect(rest.locator('.rdone')).toHaveCount(0);
	await showTab(page, 'Hyperextension');
	await item(page, 'Hyperextension').locator('.set[data-set$=":1"]').click();
	await showTab(page, 'Hyperextension');
	await item(page, 'Hyperextension').locator('.set[data-set$=":2"]').click();
	await expect(rest.locator('.rdone')).toHaveText(doneLine('kraft', 'Hyperextension'));
	await expect(rest.locator('.rnext')).toHaveText(/^Gleich: /);
	await expect(page.getByRole('progressbar', { name: 'Fortschritt der Einheit' })).toHaveAttribute('aria-valuetext', /, 3\/21 Sätze,/);
	const next = (await rest.locator('.rnext b').textContent()).trim();
	await rest.getByRole('button', { name: `Weiter zu ${next}` }).click();
	await expect(page.getByRole('heading', { level: 2, name: new RegExp(next) }).first()).toBeVisible();
});

test('Satzpause einer Einzelübung nennt dieselbe Übung mit dem nächsten Satz (Korrektur A16)', async ({ page }) => {
	const p = kraft3();
	const tpl = p.templates.find((t) => t.id === 'own_gk');
	for (const b of tpl.blocks) if (b.type === 'sets') b.items = b.items.map((x) => ({ ...x, group: '', rest: x.rest || 60 }));
	await mockApi(page, { preset: p });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await logSets(page, 'Beinpresse', 1);
	const rest = page.locator('.rest.show');
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse · Satz 2');
	// Skizze komplett-07: der nächste Satz steht schon auf der Karte, im Panel nur die Zeit (Zeile nur für Screenreader)
	await expect(rest.locator('.rnext')).toHaveClass(/sr-only/);
});

test('Übersicht: Stand je Schritt rechts, weggelassen, keine Pausenzeilen', async ({ page }) => {
	const p = kraft3();
	const gk = p.templates.find((t) => t.id === 'own_gk');
	gk.blocks = gk.blocks.map((b) => (b.id === 'warm' ? { ...b, optional: true } : b));
	await mockApi(page, { preset: p });
	await login(page);
	await startRoutine(page);
	await skipBlock(page);
	await goToStep(page, 'Beinpresse');
	await logSets(page, 'Beinpresse', 1);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	await expect(ov.locator('.ovrow').first().locator('.ovst')).toHaveText('weggelassen');
	// Skizze komplett-10 (Lukas 18. 12. 2026): keine Pausen-/Wechselzeilen und Anteilsbalken, der Stand steht rechts
	await expect(ov.locator('.ovpause, .ovbar')).toHaveCount(0);
	await expect(ov.locator('.ovrow', { hasText: 'Beinpresse + Latzug' }).locator('.ovst')).toHaveText(/^1 von \d+$/);
	await expect(ov.locator('.ovrow .ovst', { hasText: 'offen' }).first()).toBeVisible();
});

test('Reduzierte Bewegung: kein Aufleuchten des Segments, Fortschritt trotzdem sichtbar', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Schulter-Vorbereitung');
	const boxes = page.locator('.it .chk');
	for (let k = 0; k < 3; k++) await boxes.nth(k).click();
	// D5 c (Animationen M2) reduziert: Endzustand, das Segment wechselt nur die Farbe, kein Leuchten, keine Bewegung
	await expect(page.locator('.prog .seg.full')).toHaveCount(1);
	await page.waitForTimeout(500); // ein Moment käme spätestens jetzt
	await expect(page.locator('.prog .seg.tl-glow')).toHaveCount(0);
	expect(await page.evaluate(() => document.querySelectorAll('.prog .seg i').length)).toBeGreaterThan(0);
	expect(await page.locator('.prog').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
});

test('Routineneditor und Startseite: realistische Schätzung je Block und gesamt (inkl. Pausen und Wechsel)', async ({ page }) => {
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await page.goto('/plan'); // Start zeigt die Routine nur am Trainingstag; die Routinenliste immer
	await expect(page.getByText('ca. 75 min').first()).toBeVisible();
	await page.goto('/plan/routine?id=own_gk');
	await expect(page.getByText('Kraft · ca. 75 min · 21 Sätze')).toBeVisible();
	// Je Block inkl. Wechsel zum nächsten in 5-Minuten-Schritten (Lukas 20. 12. 2026), zusammen genau die Kopfzeile;
	// Aufwärmen bekommt beim Runden 10 min = reine Dauer (ohne „inkl. Wechsel“), Zone 2 am Ende = reine Dauer
	await expect(page.locator('.bsum')).toHaveText(['10 min', 'ca. 5 min', 'ca. 40 min', '20 min']);
	const sum = (await page.locator('.bsum').allTextContents()).reduce((a, x) => a + Number(/(\d+)\s+min/.exec(x)[1]), 0);
	expect(sum).toBe(75);
});

test('Timer läuft mit der Uhr ab: Übergang „Geschafft“/„Gleich“; „Erledigt“ am abgelaufenen Timer startet die Pause nicht neu', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('09:58');
	await page.clock.runFor(3000);
	const rest = page.locator('.rest.show');
	await expect(rest.locator('.rdone')).toHaveText(doneLine('warm', 'Aufwärmen'));
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Schulter-Vorbereitung');
	await expect(page.locator('.then')).toHaveCount(0); // keine Dublette zum Panel, solange der Übergang läuft
	await expect(page.locator('.stepnav .primary')).toHaveCount(0); // nur „Weiter“ im Panel ist Hauptaktion
	await page.clock.runFor(10000);
	await expect(rest.locator('.num')).toHaveText(/Pause 1:(1\d|2[0-1])/);
	await timerDone(page);
	await expect(rest.locator('.num')).toHaveText(/Pause 1:(1\d|2[0-1])/);
});

test('Timer läuft über die Sollzeit weiter (Überzeit), der Abschluss fragt „15 statt 10 min?“ und speichert die Wahl', async ({ page }) => {
	await page.clock.install();
	const db = await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('09:58');
	await page.clock.runFor(3000);
	await expect(page.locator('.rest.show .rdone')).toHaveText(doneLine('warm', 'Aufwärmen'));
	// Sollzeit erreicht: Der Timer zählt weiter, die Sollzeit bleibt „von 10 min“
	await expect(page.getByRole('timer')).toHaveText(/^\+0:0\d Überzeit$/);
	await expect(page.getByRole('timer')).toHaveAttribute('aria-label', /^\+0:0\d Überzeit$/);
	await expect(page.locator('.donec')).toHaveText('Geschafft'); // Lukas 18. 12. 2026: bei allen Timern
	await expect(page.locator('button.go')).toHaveText(/Pause/);
	// Seit 19. 12. 2026 keine Box „Zeit um“ mehr (Ring „Geschafft“, Panel „Gleich: …“); Hinweis ohne Strich (L-E31)
	await expect(page.locator('.timeup')).toHaveCount(0);
	await expect(page.locator('.overnote')).toHaveCSS('text-decoration-line', 'none');
	await page.clock.fastForward('05:00');
	await page.clock.runFor(1000);
	await expect(page.getByRole('timer')).toHaveText(/^\+5:0\d Überzeit$/);
	// nach 1 min Überzeit: „Noch etwas dranhängen?“ statt des Hinweises
	await expect(page.locator('[data-ask]')).toContainText('Noch etwas dranhängen?');
	await expect(page.locator('.overnote')).toHaveCount(0);
	await page.locator('button.go').click();
	await expect(page.locator('.overnote')).toHaveText('15 statt 10 min – im Abschluss kannst du das bestätigen.');
	// „Weiter“ zählt in der Überzeit weiter, statt die Dauer zu verdoppeln
	await page.locator('button.go').click();
	await page.clock.fastForward('01:00');
	await page.clock.runFor(1000);
	await expect(page.getByRole('timer')).toHaveText(/^\+6:0\d Überzeit$/);
	await page.locator('button.go').click();

	await endTraining(page);
	const q = page.locator('[data-overq]');
	await expect(q).toBeVisible(); // Rückfrage steht offen da
	await expect(page.locator('.finacc')).toContainText('16 statt 10 min?');
	const measured = q.getByRole('radio', { name: /16\smin \(gemessen\)/ });
	const planned = q.getByRole('radio', { name: /10\smin \(geplant\)/ });
	await expect(measured).toHaveAttribute('aria-checked', 'false');
	await planned.click();
	await expect(planned).toHaveAttribute('aria-checked', 'true');
	await expect(page.locator('.finacc')).not.toContainText('16 statt 10 min?');
	await measured.click();
	await expect(measured).toHaveAttribute('aria-checked', 'true');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect.poll(() => db.cardio_logs.length).toBe(1);
	expect(db.cardio_logs[0].minutes).toBe(16);
});

test('Überzeit läuft beim Schrittwechsel weiter (Lukas 19. 12. 2026); ohne Antwort im Abschluss zählt die gemessene Zeit', async ({ page }) => {
	await page.clock.install();
	const db = await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('13:00');
	await page.clock.runFor(1000);
	await expect(page.getByRole('timer')).toHaveText(/^\+3:0\d Überzeit$/);
	await goToStep(page, 'Schulter-Vorbereitung');
	await page.clock.runFor(1000);
	await page.clock.fastForward('20:00');
	await page.clock.runFor(1000);
	await goToStep(page, 'Aufwärmen');
	await expect(page.getByRole('timer')).toHaveText(/^\+23:0\d Überzeit$/);
	await expect(page.locator('button.go')).toHaveText(/Pause/);
	await endTraining(page);
	await expect(page.locator('.finacc')).toContainText('33 statt 10 min?');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect.poll(() => db.cardio_logs.length).toBe(1);
	expect(db.cardio_logs[0].minutes).toBe(33);
});

test('Timer am Höchstwert 180 min abgelaufen: „Verlängern“ gesperrt mit Hinweis statt stummem Knopf', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await page.getByRole('button', { name: /^Anpassen – Dauer .*, 10\smin$/ }).click();
	const more = page.getByRole('button', { name: /5 Minuten länger$/ });
	for (let i = 0; i < 34; i++) await more.click();
	await expect(page.locator('.dur .dv')).toHaveText('180 min');
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('03:00:00');
	await page.clock.runFor(3000);
	await expect(page.locator('.donec')).toHaveText('Geschafft');
	const go = page.locator('button.go');
	await expect(go).toBeDisabled();
	await expect(page.locator('.maxline')).toHaveText('Höchstens 180 min je Teil – die Zeit ist um.');
	await expect(go).toHaveAttribute('aria-describedby', /^max-/);
});

test('Abgehakter Timer läuft nicht weiter: sein Ende ersetzt später keine Satzpause', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('09:30');
	await timerDone(page); // 30 s vor dem Ende
	await expect(page.locator('.rest.show .rdone')).toHaveText(doneLine('warm', 'Aufwärmen'));
	// während der Pause nur der Pfeil, der Name bleibt (UX-Prüfung E17)
	await expect(page.locator('.stepnav .next')).toHaveAttribute('aria-label', /^Weiter:/);
	await goToStep(page, 'Beinpresse');
	await logSets(page, 'Beinpresse', 1);
	await logSets(page, 'Latzug', 1);
	const rest = page.locator('.rest.show');
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse · Satz 2');
	await page.clock.runFor(35000); // das ursprüngliche Ende des Aufwärm-Timers ist vorbei
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse · Satz 2');
	await expect(rest.locator('.rdone')).toHaveCount(0);
});

test('Haken an einem erledigten Schritt weg und wieder dran: die laufende Satzpause bleibt', async ({ page }) => {
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Schulter-Vorbereitung');
	const boxes = page.locator('.it .chk');
	for (let k = 0; k < 3; k++) await boxes.nth(k).click();
	await expect(page.locator('.rest.show .rdone')).toHaveText(doneLine('prep', 'Schulter-Vorbereitung'));
	await expect(page.locator('.stepnav .next')).not.toHaveClass(/primary/); // während des Übergangs genau eine Hauptaktion
	await goToStep(page, 'Beinpresse');
	await logSets(page, 'Beinpresse', 1);
	await expect(page.locator('.rest.show')).toHaveCount(0); // der angekündigte Schritt läuft: Übergangspause vorbei, die Partnerübung ist frei
	await logSets(page, 'Latzug', 1);
	const rest = page.locator('.rest.show');
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse · Satz 2');
	await goToStep(page, 'Schulter-Vorbereitung');
	await boxes.nth(1).click();
	await boxes.nth(1).click();
	await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse · Satz 2');
	await expect(rest.locator('.rdone')).toHaveCount(0);
});

test('Weggelassener Schritt: „Danach“ und Übersicht nennen den nächsten nicht weggelassenen, je Schritt ein Listeneintrag', async ({ page }) => {
	const p = kraft3();
	const gk = p.templates.find((t) => t.id === 'own_gk');
	gk.blocks = gk.blocks.map((b) => (b.id === 'prep' ? { ...b, optional: true } : b));
	await mockApi(page, { preset: p });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Schulter-Vorbereitung');
	await skipBlock(page);
	await goToStep(page, 'Aufwärmen');
	await expect(page.locator('.then b')).toHaveText('Beinpresse + Latzug');
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	await expect(ov.locator('.ovlist > li')).toHaveCount(7);
	await expect(ov.locator('.ovlist > li').nth(1).locator('.ovst')).toHaveText('weggelassen');
});

test('Rückgängig-Hinweis verdeckt in der Übersicht nicht „Training beenden“', async ({ page }) => {
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await logSets(page, 'Beinpresse', 1);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	const end = ov.getByRole('button', { name: 'Einheit beenden' });
	const toast = page.locator('[data-undo-toast]');
	await expect(toast).toBeVisible();
	await page.waitForTimeout(600); // Sheet ist eingeblendet
	const [a, b] = [await toast.boundingBox(), await end.boundingBox()];
	expect(a.y + a.height).toBeLessThanOrEqual(b.y);
});

test('Weglassen nur, solange im Block kein Arbeitssatz erfasst ist (A20)', async ({ page }) => {
	const p = kraft3();
	const gk = p.templates.find((t) => t.id === 'own_gk');
	gk.blocks = gk.blocks.map((b) => (b.id === 'kraft' ? { ...b, optional: true } : b));
	await mockApi(page, { preset: p });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	expect(await blockSkippable(page)).toBe(true);
	await logSets(page, 'Beinpresse', 1);
	await expect(page.getByRole('progressbar', { name: 'Fortschritt der Einheit' })).toHaveAttribute('aria-valuetext', /, 1\/21 Sätze,/);
	// Rückgängig: wieder weglassbar (erst rückgängig, das Menü dauert länger als der Hinweis steht)
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	expect(await blockSkippable(page)).toBe(true);
	await logSets(page, 'Beinpresse', 1);
	expect(await blockSkippable(page)).toBe(false);
});

test('„Danach“-Karte springt beim Antippen zum nächsten Schritt', async ({ page }) => {
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await expect(page.locator('.nav.ov')).toHaveAttribute('aria-label', /^1\//);
	await page.locator('.then').click();
	await expect(page.locator('.nav.ov')).toHaveAttribute('aria-label', /^2\//);
});

test('Knopf unten rechts: Weiter (offen) → Vorschau (mit Zeile zurück) → Weiter; Timer Fortsetzen; Countdown-Stufen (Grün in der letzten Minute), Puls je Sekunde in den letzten 10 s', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	const next = page.locator('.stepnav .next');
	await expect(next).toHaveAttribute('data-mode', 'skip');
	// nur das Symbol ›, die Funktion steht im Namen (ruhige Einheit 18. 12. 2026)
	await expect(next).toHaveAttribute('aria-label', /^Weiter: nächster Schritt$/);
	await expect(next).not.toHaveClass(/primary/);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await expect(next).toHaveAttribute('aria-label', /^Vorschau:/);
	await page.locator('button.go').click(); // Pause
	await expect(page.locator('button.go')).toHaveText('Fortsetzen');
	await page.locator('button.go').click();
	await next.click();
	const back = page.locator('.backto');
	await expect(back).toContainText('Läuft: Aufwärmen');
	await back.click();
	await expect(page.locator('.nav.ov')).toHaveAttribute('aria-label', /^1\//);
	await expect(back).toHaveCount(0);
	await page.clock.fastForward('07:10');
	await page.clock.runFor(1000);
	await expect(page.locator('.timer .dial')).toHaveAttribute('data-stage', '2'); // 10-min-Timer: Gelb ab noch 3 min
	await page.clock.fastForward('02:20');
	await page.clock.runFor(1000);
	await expect(page.locator('.timer .dial')).toHaveAttribute('data-stage', '3');
	const [m, sec] = (await page.locator('.tm').textContent()).split(':').map(Number);
	await page.clock.fastForward((m * 60 + sec - 6) * 1000); // gut 5 s vor dem Ende
	await page.clock.runFor(1500);
	expect(await page.locator('.timer .dial').evaluate((d) => d.getAnimations().length)).toBeGreaterThan(0);
	await page.clock.runFor(8000);
	await expect(next).toHaveAttribute('aria-label', /^Weiter:/);
	await expect(next).toHaveAttribute('data-mode', 'next');
});

test('Countdown mit „Bewegung reduzieren“: Stufen ohne Puls', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.clock.install();
	await mockApi(page, { preset: kraft3() });
	await login(page);
	await startRoutine(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('09:56');
	await page.clock.runFor(1000);
	await expect(page.locator('.timer .dial')).toHaveAttribute('data-stage', '3');
	expect(await page.locator('.timer .dial').evaluate((d) => d.getAnimations().length)).toBe(0);
});
