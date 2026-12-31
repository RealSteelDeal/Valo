// Paket C1 „Einheit-Ablauf“ (16. 12. 2026): Übung hinzufügen und nach Satz 1 tauschen (L-E09), im Wechsel (L-E13),
// heute weglassen und aus Routinen entfernen (L-E11), „Heute ohne Studio“ (L-E39), Übersicht mit Kürzung (L-E32).
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, presetRoutines, startRoutine, openBudget, endTraining, saveSession, cardMenu, showTab, moreAction } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const card = (page, name) => page.locator('article.it').filter({ has: page.locator('h3', { hasText: name }) });
const live = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tl-live') || 'null'));

async function start(page, step = 'Hyperextension') {
	const db = await mockApi(page, { preset: presetRoutines({ phase: 'b' }) });
	await login(page);
	await startRoutine(page);
	await goToStep(page, step);
	return db;
}

test('L-E09/L-E13: Übung hinzufügen am Ende des Blocks, dann mit der vorigen im Wechsel; Rückgängig nimmt sie heraus', async ({ page }) => {
	await start(page);
	await page.getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = page.getByRole('dialog', { name: 'Übung hinzufügen' });
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Beinbeuger');
	await picker.locator('button.pick', { hasText: 'Beinbeuger-Maschine' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('hinzugefügt');
	await expect(card(page, 'Beinbeuger-Maschine')).toBeVisible();
	const s = await live(page);
	const [id, e] = Object.entries(s.added)[0];
	expect(e.key).toBe('bbm');
	expect(e.sets).toBe(3);

	// die neue Übung ist der aktuelle Schritt; im Wechsel: Hyperextension und die neue Übung bilden heute einen Supersatz
	await expect(page.locator('section.step h2')).toHaveText('Beinbeuger-Maschine');
	await goToStep(page, 'Hyperextension');
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: /Mit nächster Übung im Wechsel/ }).click();
	// Supersatz als Reiter (ruhige Einheit 18. 12. 2026)
	await expect(page.locator('section.step .grptabs button')).toHaveCount(2);
	expect((await live(page)).pairs).toMatchObject({ 'kraft-hy-6': id });
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: 'Wechsel aufheben' }).click();
	await expect(page.locator('section.step .grptabs')).toHaveCount(0);
});

test('L-E09: Tausch nach Satz 1 – „Rest mit …?“, erfasster Satz bleibt, die neue Übung bekommt die offenen Sätze', async ({ page }) => {
	await start(page);
	const hy = card(page, 'Hyperextension');
	await page.fill('[aria-label="Gewicht Hyperextension"]', '10').catch(() => {});
	await hy.locator('.set').first().click();
	await cardMenu(page, 'Hyperextension', 'Alternative für Hyperextension');
	const picker = page.getByRole('dialog').filter({ has: page.locator('[data-swap-suggest]') });
	await picker.locator('[data-swap-suggest] button.pick').first().click();
	const ask = page.getByRole('dialog', { name: 'Rest tauschen?' });
	await expect(ask).toContainText('Der bisherige Satz bleibt');
	await ask.getByRole('button', { name: 'Rest tauschen' }).click();
	const s = await live(page);
	const split = Object.values(s.added)[0];
	expect(split).toMatchObject({ from: 'kraft-hy-6', keep: 1, sets: 2 });
	await showTab(page, 'Hyperextension');
	await expect(hy.locator('.set[data-set]')).toHaveCount(1);
});

test('L-E11: Vorbereitung heute weglassen warnt sichtbar, „Doch machen“ nimmt es zurück; Entfernen aus Routinen nur mit Netz', async ({ page, context }) => {
	await start(page, 'Vorbereitung');
	const first = page.locator('section.step article.it').first();
	const name = (await first.locator('h3').innerText()).trim();
	await first.getByRole('button', { name: `${name}: Mehr` }).click();
	await page.getByRole('button', { name: 'Heute weglassen' }).click();
	await expect(page.getByRole('dialog')).toContainText('Vorbereitung');
	await page.getByRole('button', { name: /heute weglassen$/ }).click();
	await expect(first).toHaveClass(/dropped/);
	await expect(first).toContainText('Heute weggelassen.');
	await expect(page.locator('section.step .prepwarn').first()).toBeVisible();
	await first.getByRole('button', { name: `Doch machen: ${name}` }).click();
	await expect(first).not.toHaveClass(/dropped/);

	await goToStep(page, 'Hyperextension');
	await context.setOffline(true);
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: 'Nicht mehr in meinen Routinen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Nicht mehr in meinen Routinen' });
	await expect(sheet).toContainText('Steht in: ');
	await expect(sheet).toContainText('Routinen ändern geht nur mit Netz.');
	await expect(sheet.getByRole('button', { name: 'Aus der Routine entfernen' })).toBeDisabled();
	await context.setOffline(false);
	await expect(sheet.getByRole('button', { name: 'Aus der Routine entfernen' })).toBeEnabled();
});

test('Prüfung 18. 12. 2026 (C1): im weglassbaren Block bietet das Menü einer Übung beides – „Heute weglassen“ und „<Block> heute weglassen“', async ({ page }) => {
	const preset = presetRoutines({ phase: 'b' });
	const gk = preset.templates.find((t) => t.id === 'own_gk');
	gk.blocks = gk.blocks.map((b) => (b.id === 'prep' ? { ...b, optional: true } : b));
	await mockApi(page, { preset });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Vorbereitung');
	const first = page.locator('section.step article.it').first();
	const name = (await first.locator('h3').innerText()).trim();
	const openMenu = async () => {
		await first.getByRole('button', { name: `${name}: Mehr` }).click();
		return page.getByRole('dialog').last();
	};
	let menu = await openMenu();
	await expect(menu.getByRole('button', { name: 'Heute weglassen', exact: true })).toBeVisible();
	await expect(menu.getByRole('button', { name: /Vorbereitung heute weglassen$/ })).toBeVisible();
	// ganzer Block: weggelassen mit Warnung (ein Text für Übung, Menü und Block, C7) und „Doch machen“
	await menu.getByRole('button', { name: /Vorbereitung heute weglassen$/ }).click();
	await expect(page.locator('section.step .skip.on')).toContainText('Heute weggelassen.');
	await expect(page.locator('section.step .prepwarn')).toContainText('fällt heute weg');
	await page.locator('section.step .skip.on').getByRole('button', { name: 'Doch machen' }).click();
	await expect(first).toBeVisible();
	// nur die Übung: Rückfrage mit derselben Warnung, die übrigen Übungen bleiben
	menu = await openMenu();
	await menu.getByRole('button', { name: 'Heute weglassen', exact: true }).click();
	// Prüfung 23. 12. 2026 (E-009): nur eine Übung, also nicht „Vorbereitung fällt heute weg“
	await expect(page.getByRole('dialog').last().locator('.prepwarn')).toContainText(/gehört zu „.*Vorbereitung“\. Wenn es zeitlich geht, lieber kurz machen\./);
	await expect(page.getByRole('dialog').last().locator('.prepwarn')).not.toContainText('fällt heute weg');
	await page.getByRole('dialog').last().getByRole('button', { name: /heute weglassen$/ }).click();
	await expect(first).toHaveClass(/dropped/);
	await expect(page.locator('section.step article.it').nth(1)).not.toHaveClass(/dropped/);
});

test('L-E39: „Heute ohne Studio“ im Tauschen zeigt nur Übungen für daheim und gilt für die Einheit', async ({ page }) => {
	await start(page, 'Beinpresse');
	await cardMenu(page, 'Latzug', /Alternative für Latzug/);
	const sw = page.getByRole('switch', { name: /Heute ohne Studio/ });
	await expect(sw).not.toBeChecked();
	await sw.check();
	await expect(page.getByText('Nur Übungen mit Geräten für daheim')).toBeVisible();
	expect((await live(page)).home).toBe(true);
	const names = await page.locator('[data-swap-suggest] button.pick').allInnerTexts();
	for (const n of names) expect(n).not.toMatch(/Kabel|Maschine/);
});

test('L-E32: Übersicht zeigt zuerst die Schritte, die Kürzung zugeklappt darunter', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBudget(page, 'Ausdauer');
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await sheet.getByRole('radio', { name: 'Eigene' }).click();
	await sheet.getByRole('textbox', { name: 'Eigene Zeit in Minuten' }).fill('15');
	await sheet.getByRole('button', { name: /starten · ca\. 15\smin$/ }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	const list = ov.locator('.ovlist');
	const cut = ov.locator('details.budget');
	await expect(cut).toBeVisible();
	await expect(cut).not.toHaveAttribute('open', '');
	await expect(cut.locator('summary')).toContainText(/\d+ Übung(en)? gekürzt/);
	// Schritte vor der Kürzung
	const [a, b] = await Promise.all([list.boundingBox(), cut.boundingBox()]);
	expect(a.y).toBeLessThan(b.y);
});

async function addAndRest(page) {
	await page.getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = page.getByRole('dialog', { name: 'Übung hinzufügen' });
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Beinbeuger');
	await picker.locator('button.pick', { hasText: 'Beinbeuger-Maschine' }).click();
	await page.fill('input[aria-label="Gewicht Beinbeuger-Maschine, sitzend"]', '30');
	await showTab(page, 'Beinbeuger-Maschine');
	await card(page, 'Beinbeuger-Maschine').locator('.set').first().click();
	await page.getByRole('button', { name: '+15 s: Pause länger' }).click();
}

test('L-E12: „Heute anders“ im Abschluss, Vorschau mit Markierung, In die Routine übernehmen; ohne Netz gesperrt', async ({ page, context }) => {
	const db = await start(page);
	await addAndRest(page);
	await endTraining(page);
	// offen als Karte, nicht im Akkordeon (Lukas 20. 12. 2026, Skizze A)
	const line = page.getByTestId('heute-anders');
	await expect(line).toBeVisible();
	await expect(page.locator('.fin details.notepart [data-testid="heute-anders"]')).toHaveCount(0);
	await expect(line.locator('li')).toHaveText(['Beinbeuger-Maschine dazu', 'Pause 1:45 statt 1:30']);
	await expect(line).toContainText('Nur heute so? Dann reicht Speichern.');
	await context.setOffline(true);
	await expect(line.getByRole('button', { name: 'In die Routine übernehmen' })).toBeDisabled();
	await expect(line).toContainText('Routinen ändern geht nur mit Netz. Später geht es im Verlauf: Einheit öffnen, dann „In die Routine übernehmen“.');
	await context.setOffline(false);
	await line.getByRole('button', { name: 'In die Routine übernehmen' }).click();
	const sheet = page.getByRole('dialog', { name: 'In die Routine übernehmen' });
	await expect(sheet.locator('[data-changed]')).toHaveCount(1);
	await expect(sheet.locator('[data-changed]')).toContainText('Pause 1:45 statt 1:30');
	await sheet.getByRole('button', { name: 'In die Routine übernehmen' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('übernommen');
	const kraft = db.templates.find((t) => t.name === 'Ganzkörper · Kraft').blocks.find((b) => b.id === 'kraft').items;
	expect(kraft.at(-1).exercise).toBe('bbm');
	expect(String(kraft.at(-1).rest)).toBe('105');
	// danach ist nichts mehr offen
	await expect(line).toHaveCount(0);
});

test('L-E12: Leseansicht im Verlauf – „Anders als die Routine“ und „Als neue Routine speichern“ mit Namen „(Kopie)“', async ({ page }) => {
	const db = await start(page);
	await addAndRest(page);
	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0].plan_trace.add).toHaveLength(1);
	await page.goto(`/einheiten/bearbeiten?id=${db.sessions[0].id}`);
	const line = page.getByTestId('anders-als-routine');
	// seit 20. 12. 2026 dieselbe Karte wie im Abschluss: Titel und je Änderung eine Zeile
	await expect(line).toContainText('Anders als die Routine');
	await expect(line.locator('li')).toHaveText(['Beinbeuger-Maschine dazu', 'Pause 1:45 statt 1:30']);
	await line.getByRole('button', { name: 'Als neue Routine speichern' }).click();
	const sheet = page.getByRole('dialog', { name: 'Als neue Routine speichern' });
	await expect(sheet.getByRole('textbox', { name: 'Name' })).toHaveValue('Ganzkörper · Kraft (Kopie)');
	const n = db.templates.length;
	await sheet.getByRole('button', { name: 'Als neue Routine speichern' }).click();
	await expect.poll(() => db.templates.length).toBe(n + 1);
	const copy = db.templates.at(-1);
	expect(copy.name).toBe('Ganzkörper · Kraft (Kopie)');
	expect(copy.blocks.find((b) => b.id === 'kraft' || b.type === 'sets').items.some((x) => x.exercise === 'bbm')).toBe(true);
});

test('L-E25: Drop-Satz klappt im selben Sheet auf, Gewicht vorbelegt, „Drop-Satz erfassen“', async ({ page }) => {
	await start(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await showTab(page, 'Beinpresse');
	await card(page, 'Beinpresse').locator('.set').first().click();
	await moreAction(page, 'Beinpresse', 'Aufwärm-/Drop-Satz zu Beinpresse');
	const sheet = page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' });
	await sheet.getByRole('button', { name: /^Drop-Satz/ }).click();
	const drop = page.getByRole('dialog', { name: 'Drop-Satz nach Satz 1' });
	await expect(drop.getByRole('textbox', { name: /Gewicht Drop-Satz/ }).or(drop.locator('input[aria-label^="Gewicht Drop-Satz"]')).first()).not.toHaveValue('60');
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await drop.getByRole('button', { name: 'Drop-Satz erfassen' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('Drop-Satz erfasst');
	const s = await live(page);
	expect(s.sets['kraft-bp-0'][0].drops).toHaveLength(1);
});

// Gegenprüfung 19. 12. 2026: Eingaben im Drop-Satz gehen nicht still verloren – das × fragt nach
test('Drop-Satz mit geänderter Wdh: × fragt „Änderungen verwerfen?“, „Weiter bearbeiten“ behält die Eingabe', async ({ page }) => {
	await start(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await showTab(page, 'Beinpresse');
	await card(page, 'Beinpresse').locator('.set').first().click();
	await moreAction(page, 'Beinpresse', 'Aufwärm-/Drop-Satz zu Beinpresse');
	await page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' }).getByRole('button', { name: /^Drop-Satz/ }).click();
	const drop = page.getByRole('dialog', { name: 'Drop-Satz nach Satz 1' });
	const reps = drop.locator('input[aria-label^="Wiederholungen Drop-Satz"]');
	await reps.fill('7');
	await drop.getByRole('button', { name: 'Schließen' }).click();
	const ask = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await expect(reps).toHaveValue('7');
	await drop.getByRole('button', { name: 'Schließen' }).click();
	await page.getByRole('dialog', { name: 'Änderungen verwerfen?' }).getByRole('button', { name: 'Änderungen verwerfen' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('L-E20: „Rest auf anderem Gerät“ schließt den gelaufenen Teil ab, der neue bekommt die Restzeit; nie gelaufene Teile verschwinden still', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await startRoutine(page, 'Ausdauer');
	await goToStep(page, 'Ausdauer');
	// ruhige Einheit (18. 12. 2026): „Rest auf anderem Gerät“ bzw. „Weiteres Gerät“ im Menü ⋯ des Ausdauer-Teils
	const menu = async () => { await page.locator('section.step .thead').getByRole('button', { name: /^Mehr zu / }).click(); return page.getByRole('dialog'); };
	await expect((await menu()).getByRole('button', { name: 'Rest auf anderem Gerät' })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.getByRole('button', { name: 'Start' }).click();
	await page.clock.runFor(10 * 60 * 1000);
	await (await menu()).getByRole('button', { name: 'Rest auf anderem Gerät' }).click();
	await expect(page.locator('section.step h2')).toHaveText('Ausdauer · 2');
	await expect(page.locator('.switchline')).toHaveText(/für die restlichen \d+ min$/);
	const s = await live(page);
	const [id] = Object.keys(s.switched);
	expect(s.dur[s.switched[id]]).toBeGreaterThanOrEqual(600);
	expect(s.dur[s.switched[id]]).toBeLessThan(660);
	expect(s.checks[s.switched[id]]).toBe(true);
	// der neue Teil läuft nie: beim Beenden fällt er still weg
	await endTraining(page);
	await expect(page.locator('details.part', { hasText: 'Ausdauer · 2' })).toHaveCount(0);
	expect((await live(page)).extra || []).toEqual([]);
});

test('L-S05: Leiste „Einheit läuft“ auf anderen Tabs, Pause und „Pause vorbei · seit“ (M-02), ein Tipp zurück; nicht auf Start', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	await page.clock.install();
	await start(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await page.fill('[aria-label="Gewicht Latzug, enger neutraler Griff"]', '40');
	await showTab(page, 'Beinpresse');
	await card(page, 'Beinpresse').locator('.set').first().click();
	await showTab(page, 'Latzug');
	await card(page, 'Latzug').locator('.set').first().click();
	await page.goto('/verlauf');
	const bar = page.getByTestId('live-bar');
	await expect(bar).toContainText('Einheit läuft · Ganzkörper');
	await expect(bar).toHaveAttribute('data-mode', 'rest');
	await expect(bar).toContainText(/Pause \d+:\d\d/);
	expect((await bar.boundingBox()).height).toBeGreaterThanOrEqual(48);
	const tabs = await page.locator('nav.tabbar').boundingBox();
	const b = await bar.boundingBox();
	expect(b.y + b.height).toBeLessThanOrEqual(tabs.y);
	await page.clock.runFor(200000);
	await expect(bar).toHaveAttribute('data-mode', 'over');
	await expect(bar).toContainText(/Pause vorbei/);
	await expect(bar).toContainText(/seit \d+:\d\d/);
	await bar.click();
	await expect(page).toHaveURL(/\/einheit$/);
	// Start: die Karte „Einheit fortsetzen“ führt zurück, keine Leiste (keine Dublette)
	await page.goto('/');
	await expect(page.getByRole('link', { name: /Einheit fortsetzen/ })).toBeVisible();
	await expect(page.getByTestId('live-bar')).toHaveCount(0);
});

test('L-S20/M-07: laufende Einheit und wartende Einheit – Start höchstens zwei Leisten, „Hochladen“ statt Kopfzeile', async ({ page, context }) => {
	await start(page, 'Beinpresse');
	// Start und Verlauf einmal mit Netz im selben Dokument laden (ohne Netz fehlte sonst der Code der Seiten)
	await page.goto('/');
	for (const tab of ['/einstellungen', '/koerper', '/verlauf']) {
		await page.locator(`nav.tabbar a[href="${tab}"]`).click();
		await expect(page).toHaveURL(new RegExp(`${tab}$`));
	}
	await context.setOffline(true);
	await page.evaluate(() => {
		const started = new Date(Date.now() - 86400000).toISOString();
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1-wait', tplId: 'own_gk', tplKey: 'gk.u.u1',
			session: { kind: 'kraft', phase: '', title: 'Ganzkörper · Kraft', started, ended: started, duration_min: 40, volume_kg: 0, shoulder: 0, note: '', prep_done: [], sets_planned: 14 },
			sets: [{ key: 'bp', set_no: 1, kg: 40, reps: 12 }], cardio: [], sessionId: null, doneSets: 0, doneCardio: 0, error: '' }]));
	});
	await page.locator('nav.tabbar a[href="/"]').click();
	const up = page.getByTestId('upload-bar');
	await expect(up).toContainText('1 Einheit wartet aufs Hochladen');
	await expect(up).toContainText('Lädt mit Netz von selbst.');
	await expect(page.locator('.sync.wait')).toHaveCount(0);
	await expect(page.locator('.tl-bars > .tl-banner')).toHaveCount(2);
	await expect(page.getByTestId('live-bar')).toHaveCount(0);
	// andere Tabs: Hochladen, Einheit läuft, Kein Netz (von oben nach unten)
	await page.locator('nav.tabbar a[href="/verlauf"]').click();
	await expect.poll(() => page.locator('.tl-bars > .tl-banner').evaluateAll((l) => l.map((x) => x.dataset.testid))).toEqual(['upload-bar', 'live-bar', 'offline-bar']);
	// E6 (Landkarte 20. 12. 2026): am Seitenende liegt kein Inhalt unter dem Stapel, die Seite hat Platz für ihn
	for (const tab of ['/einstellungen', '/koerper']) {
		await page.locator(`nav.tabbar a[href="${tab}"]`).click();
		await expect(page.locator('.tl-bars > .tl-banner')).toHaveCount(3);
		await expect.poll(() => page.evaluate(() => {
			scrollTo(0, document.documentElement.scrollHeight);
			const top = document.querySelector('.tl-bars').getBoundingClientRect().top;
			const els = [...document.querySelectorAll('main *')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && getComputedStyle(e).position !== 'fixed');
			return Math.max(...els.map((e) => e.getBoundingClientRect().bottom)) - top;
		}), tab).toBeLessThanOrEqual(0);
	}
});

test('Übung hinzufügen (Variante B, 18. 12. 2026): gestrichelte Fläche ohne Füllung auf jedem Kraft-Schritt, auch in der Übersicht', async ({ page }) => {
	await start(page, 'Beinpresse');
	const add = page.locator('section.step').getByRole('button', { name: 'Übung hinzufügen' });
	await expect(add).toBeVisible();
	await expect(add).toHaveCSS('border-top-style', 'dashed');
	await expect(add).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	const w = await add.evaluate((el) => el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width);
	expect(w).toBeGreaterThan(0.85);
	await page.getByRole('button', { name: /Übersicht/ }).click();
	const ov = page.getByRole('dialog').getByRole('button', { name: 'Übung hinzufügen' });
	await expect(ov).toHaveCSS('border-top-style', 'dashed');
});
