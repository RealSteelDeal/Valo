// Landkarte der App, Bereich „einheit“ (19. 12. 2026): /einheit in allen Schritten mit allen Sheets, Rückfragen, Menüs und Zuständen.
// Nur Bilder, keine Prüfungen der App (die stehen in tests/e2e). Lauf: npx playwright test -c playwright.atlas.config.js tests/atlas/einheit.spec.js
import { test, expect } from '@playwright/test';
import { mockApi, login, loginOnly, startRoutine, openBudget, goToStep, showTab, openMore, chooseAct, endTraining, presetRoutines, presetSessions, cardMenu, openPart, openNoteMore } from '../helpers/mock-api.js';
import { shot } from './shot.js';

test.use({ actionTimeout: 10_000 });
test.describe.configure({ timeout: 180_000 });

const B = 'einheit';
const PAGE = 'src/routes/einheit/+page.svelte';
const MONDAY = '2026-12-14T16:55:00+01:00';
const ROUTINE = 'Ganzkörper · Kraft';
const item = (page, name) => page.locator('section.step .it').filter({ has: page.locator('h3, h2', { hasText: name }) }).first();
const snap = (page, ti, id, titel, art, quelle, ausloeser, full = false) => shot(page, ti, { bereich: B, id, titel, art, route: '/einheit', quelle, ausloeser, full });
const dialog = (page, name) => page.getByRole('dialog', { name, exact: true });
const closeSheet = async (page) => {
	await page.keyboard.press('Escape');
	await page.waitForFunction(() => !document.querySelector('[data-slot="sheet-content"]'));
	await page.waitForFunction(() => !document.body.style.overflow);
};

async function begin(page, { preset, time = MONDAY, offline } = {}) {
	await page.clock.install({ time: new Date(time) });
	const db = await mockApi(page, { ...(preset ? { preset } : {}), ...(offline ? { offline } : {}) });
	await login(page);
	return db;
}
async function startKraft(page, opts) {
	const db = await begin(page, opts);
	await startRoutine(page);
	await page.locator('section.step').waitFor();
	return db;
}
/** Satz `i` der Übung erfassen (Gewicht vorher eintragen). */
async function logSet(page, name, kg, i = 0) {
	await showTab(page, name);
	if (kg != null) await page.locator(`input[aria-label^="Gewicht ${name}"]`).first().fill(String(kg));
	await item(page, name).locator(`.set[data-set$=":${i}"]`).click();
}
/** Verlauf für „Letztes Mal“, Steigerung und Bestwerte. */
function withHistory() {
	const p = presetRoutines();
	const sets = (key, kg, reps) => [0, 1, 2].map(() => ({ key, kg, reps, rpe: 8 }));
	return {
		...p,
		...presetSessions([
			{ started: '2026-12-07 16:00:00.000Z', kind: 'kraft', title: ROUTINE, template: 'own_gk', sets: [...sets('bp', 60, 15), ...sets('lz', 40, 12)] },
			{ started: '2026-12-10 16:00:00.000Z', kind: 'kraft', title: ROUTINE, template: 'own_gk', sets: [...sets('bp', 62.5, 15), ...sets('lz', 42.5, 12)] }
		])
	};
}

// ── Start und Zeitbudget ──────────────────────────────────────────────────────────────────────────────────────
test('Zeitbudget: „Wie viel Zeit hast du?“ und gekürzte Einheit', async ({ page }, ti) => {
	await begin(page);
	await openBudget(page, ROUTINE);
	const sheet = dialog(page, 'Wie viel Zeit hast du?');
	await sheet.waitFor();
	await snap(page, ti, 'zeitbudget', 'Wie viel Zeit hast du?', 'Sheet', 'src/lib/BudgetSheet.svelte', 'Plan › ⋯ (Mehr zu Routine) › Kürzer');
	await sheet.getByRole('radio', { name: '30 min' }).click();
	await snap(page, ti, 'zeitbudget-30-min', 'Wie viel Zeit hast du? – 30 min mit Vorschau', 'Zustand', 'src/lib/BudgetSheet.svelte', 'Plan › ⋯ › Kürzer › 30 min');
	await sheet.getByRole('radio', { name: 'Eigene' }).click();
	await snap(page, ti, 'zeitbudget-eigene', 'Wie viel Zeit hast du? – Eigene Zeit', 'Zustand', 'src/lib/BudgetSheet.svelte', 'Plan › ⋯ › Kürzer › Eigene');
	await sheet.getByRole('radio', { name: '30 min' }).click();
	await sheet.locator('button.go').click();
	await page.locator('section.step').waitFor();
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = dialog(page, 'Übersicht');
	await ov.waitFor();
	await ov.locator('details summary').first().click();
	await snap(page, ti, 'uebersicht-gekuerzt', 'Übersicht mit „Gekürzt“ aufgeklappt', 'Akkordeon', 'src/routes/einheit/OverviewSheet.svelte', 'Kürzer › Gekürzt starten › Liste (Übersicht) › Gekürzt');
});

// ── Aufwärmen: Ausdauer-Timer ─────────────────────────────────────────────────────────────────────────────────
test('Aufwärmen: Gerät wählen, Timer, Anpassen, Überzeit, Menü ⋯', async ({ page }, ti) => {
	await startKraft(page);
	await snap(page, ti, 'aufwaermen-geraet-waehlen', 'Aufwärmen – Welches Gerät?', 'Seite', PAGE, 'Start › Starten', false);
	await snap(page, ti, 'aufwaermen-geraet-waehlen-ganz', 'Aufwärmen – Welches Gerät? (ganze Seite)', 'Seite', PAGE, 'Start › Starten', true);
	await chooseAct(page, 'Aufwärmen', /^Rad/);
	await snap(page, ti, 'aufwaermen-bereit', 'Aufwärmen – Rad, Timer bereit', 'Zustand', PAGE, 'Start › Starten › Rad', true);
	await page.getByRole('button', { name: /^Anpassen – Dauer/ }).first().click();
	await snap(page, ti, 'timer-anpassen', 'Timer – Dauer anpassen', 'Zustand', PAGE, 'Aufwärmen › Ring (Anpassen)');
	await page.getByRole('button', { name: /^Anpassen – Dauer/ }).first().click();
	await page.getByRole('button', { name: 'Gerät ändern: Aktivität Aufwärmen, Rad' }).click().catch(() => {});
	await snap(page, ti, 'aufwaermen-geraet-aendern', 'Aufwärmen – Gerät ändern (Kacheln offen)', 'Zustand', PAGE, 'Aufwärmen › Gerät ändern');
	await page.locator('section.step .thead .more').click();
	await page.getByRole('dialog').last().waitFor();
	await snap(page, ti, 'menue-ausdauer-teil', 'Menü ⋯ eines Ausdauer-Teils', 'Menü', 'src/routes/einheit/MoreSheet.svelte', 'Aufwärmen › ⋯');
	await closeSheet(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.runFor(65_000);
	await snap(page, ti, 'timer-laeuft', 'Aufwärmen – Timer läuft', 'Zustand', PAGE, 'Aufwärmen › Start');
	await page.getByRole('button', { name: /: nächster Schritt$/ }).click();
	await page.locator('section.step .backto').waitFor();
	await snap(page, ti, 'laeuft-zurueck', 'Zeile „Läuft: Aufwärmen · … – zurück“ im nächsten Schritt', 'Hinweis', PAGE, 'Aufwärmen läuft › ›');
	await page.locator('section.step .backto').click();
	await page.waitForTimeout(300);
	await page.clock.fastForward('08:50');
	await page.clock.runFor(2000);
	await snap(page, ti, 'timer-letzte-sekunden', 'Aufwärmen – Countdown in Stufen', 'Zustand', PAGE, 'Aufwärmen › Start › letzte Minute');
	await page.clock.fastForward('00:10');
	await page.clock.runFor(3000);
	await snap(page, ti, 'timer-geschafft-uebergang', 'Timer „Geschafft“ mit Überzeit und Übergangs-Pause', 'Zustand', 'src/routes/einheit/+page.svelte', 'Aufwärmen › Start › Sollzeit um');
	await page.clock.fastForward('01:10');
	await page.clock.runFor(2000);
	await snap(page, ti, 'timer-noch-etwas-dranhaengen', 'Überzeit – Noch etwas dranhängen?', 'Hinweis', PAGE, 'Aufwärmen › Start › 1 min Überzeit', true);
});

test('Ausdauer-Teil: Gerätewerte, Ziel heute, Menü ⋯ mit Weiteres Gerät', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await goToStep(page, 'Ausdauer');
	await snap(page, ti, 'ausdauer-geraet-waehlen', 'Ausdauer – Welches Gerät?', 'Seite', PAGE, 'Liste (Übersicht) › Ausdauer', true);
	await chooseAct(page, 'Ausdauer', 'Laufband gehen');
	await snap(page, ti, 'ausdauer-laufband', 'Ausdauer – Laufband mit Gerätewerten und Ø Puls', 'Seite', PAGE, 'Ausdauer › Laufband', true);
	await page.locator('section.step .thead .more').click();
	await page.getByRole('dialog').last().waitFor();
	await snap(page, ti, 'menue-ausdauer-hauptteil', 'Menü ⋯ Ausdauer (Weiteres Gerät, Ohne Timer erledigt)', 'Menü', 'src/routes/einheit/MoreSheet.svelte', 'Ausdauer › ⋯');
	await page.getByRole('dialog').last().getByRole('button', { name: /^Ohne Timer erledigt/ }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await snap(page, ti, 'ausdauer-ohne-timer-erledigt', 'Ausdauer – Ohne Timer erledigt', 'Zustand', PAGE, 'Ausdauer › ⋯ › Ohne Timer erledigt');
});

// ── Schulter-Vorbereitung (Dehn-Block mit Haken) ──────────────────────────────────────────────────────────────
test('Schulter-Vorbereitung: Haken, Hinweis, Menüs, Warnung beim Weglassen', async ({ page }, ti) => {
	await startKraft(page);
	await goToStep(page, 'Schulter-Vorbereitung');
	await snap(page, ti, 'vorbereitung', 'Schulter-Vorbereitung – Checkliste', 'Seite', PAGE, 'Liste (Übersicht) › Schulter-Vorbereitung', true);
	const info = page.locator('section.step .bhinfo').first();
	if (await info.count()) {
		await info.click();
		await snap(page, ti, 'vorbereitung-hinweis', 'Hinweis des Blocks (Info-Blase)', 'Popup', PAGE, 'Schulter-Vorbereitung › i');
		await info.click();
	}
	const chk = page.locator('section.step button.chk').first();
	await chk.click();
	await snap(page, ti, 'vorbereitung-haken', 'Schulter-Vorbereitung – erster Haken gesetzt', 'Zustand', PAGE, 'Schulter-Vorbereitung › Haken');
	const itemMore = page.locator('section.step').getByRole('button', { name: /: Mehr$/ }).last();
	await itemMore.click();
	const m = page.getByRole('dialog').last();
	await m.waitFor();
	await snap(page, ti, 'menue-dehnung', 'Menü ⋯ einer Übung der Vorbereitung', 'Menü', 'src/routes/einheit/MoreSheet.svelte', 'Schulter-Vorbereitung › Zeile › Mehr');
	await m.getByRole('button', { name: 'Heute weglassen' }).click();
	await snap(page, ti, 'vorbereitung-weglassen-warnung', 'Warnung beim Weglassen der Schulter-Vorbereitung', 'Rückfrage', 'src/routes/einheit/MoreSheet.svelte', 'Schulter-Vorbereitung › Mehr › Heute weglassen');
	await m.getByRole('button', { name: / heute weglassen$/ }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await snap(page, ti, 'vorbereitung-uebung-weggelassen', 'Übung der Vorbereitung weggelassen (Doch machen)', 'Zustand', PAGE, 'Mehr › Heute weglassen › … heute weglassen', true);
});

// ── Dehnen (Block `stretch` mit Halte-Timer) ─────────────────────────────────────────────────────────────────
// Die Vorlagen haben keinen Dehn-Block; Items mit `hold` wie in tests/e2e/dehnen.spec.js
function withStretch() {
	const preset = presetRoutines();
	preset.templates.find((t) => t.id === 'own_gk').blocks.push({ id: 'dehn', type: 'stretch', name: 'Dehnen', optional: true, items: [
		{ id: 'dehn-hb-0', exercise: 'dh_hb', sets: 1, hold: 30, side: true },
		{ id: 'dehn-bb-1', exercise: 'dh_bb', sets: 1, hold: 30, side: false }
	] });
	return preset;
}

test('Dehnen: Halte-Timer bereit und laufend', async ({ page }, ti) => {
	await startKraft(page, { preset: withStretch() });
	await goToStep(page, 'Dehnen');
	const ring = page.locator('section.step .hold button.ring').first();
	await ring.waitFor();
	await snap(page, ti, 'dehnen-halten-bereit', 'Dehnen – Halte-Timer „30 s“ je Seite', 'Seite', 'src/lib/HoldTimer.svelte', 'Liste (Übersicht) › Dehnen');
	await ring.click();
	await page.locator('section.step .hold button.ring.running').waitFor();
	await page.clock.runFor(16000);
	await snap(page, ti, 'dehnen-halten', 'Dehnen – Halte-Timer läuft (Seite 1)', 'Zustand', 'src/lib/HoldTimer.svelte', 'Dehnen › 30 s: Seite 1 halten starten');
});

test('Ausdauer-Einheit: Menü ⋯ des Blocks, Block weggelassen', async ({ page }, ti) => {
	await begin(page);
	await startRoutine(page, 'Ausdauer');
	await page.locator('section.step').waitFor();
	await goToStep(page, 'Schulter-Vorbereitung');
	await page.locator('section.step .thead .more').click();
	await page.getByRole('dialog').last().waitFor();
	await snap(page, ti, 'menue-block', 'Menü ⋯ des Blocks (… heute weglassen)', 'Menü', PAGE, 'Ausdauer › Schulter-Vorbereitung › ⋯');
	await page.getByRole('dialog').last().getByRole('button', { name: /( heute weglassen|^Rest weglassen)$/ }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await snap(page, ti, 'block-weggelassen', 'Block heute weggelassen (Doch machen)', 'Zustand', PAGE, 'Schulter-Vorbereitung › ⋯ › heute weglassen', true);
	await page.locator('section.step .chk').first().click().catch(() => {});
	await goToStep(page, 'Ausdauer');
	await snap(page, ti, 'ausdauer-einheit-hauptteil', 'Ausdauer-Einheit – Hauptteil 45 min', 'Seite', PAGE, 'Ausdauer › Liste › Ausdauer', true);
	await chooseAct(page, 'Ausdauer', 'Crosstrainer');
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('22:29');
	await page.clock.runFor(2000);
	await page.locator('.cdhint').waitFor().catch(() => {});
	await snap(page, ti, 'ausdauer-hinweis-halbzeit', 'Ausdauer-Timer – Hinweis zur Halbzeit (½)', 'Hinweis', PAGE, 'Ausdauer › Start › Hälfte der Zeit');
});

test('Meiden und Klären: Markierung an der Planzeile und am Reiter, Blase', async ({ page }, ti) => {
	const preset = presetRoutines();
	preset.user.coach = { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['overhead'], ask: ['pull'] }] };
	await startKraft(page, { preset });
	await goToStep(page, 'Beinpresse');
	await snap(page, ti, 'meiden-reiter', 'Supersatz mit Markierung am Reiter (Meiden)', 'Zustand', PAGE, 'Trainingsprofil mit Einschränkung › Beinpresse + Latzug');
	await showTab(page, 'Latzug');
	const flag = page.locator('section.step button.exflag').first();
	if (await flag.count()) {
		await flag.click();
		await snap(page, ti, 'meiden-blase', 'Meiden bzw. mit Behandlungsteam klären – Blase mit „Alternative wählen“', 'Popup', PAGE, 'Latzug › Schild an der Planzeile');
	}
	for (const name of ['Brustpresse', 'Bizeps-Curls']) {
		await goToStep(page, name);
		const f = page.locator('section.step button.exflag').first();
		if (await f.count()) {
			await f.click();
			await snap(page, ti, `klaeren-blase-${name === 'Brustpresse' ? 'brust' : 'bizeps'}`, `Markierung an ${name} mit Blase`, 'Popup', PAGE, `${name} › Schild an der Planzeile`);
			break;
		}
	}
});

// ── Kraft: Satzkacheln, Reserve-Frage, Pause ──────────────────────────────────────────────────────────────────
test('Kraft: Karte, Satz erfassen, Reserve-Frage, Rückgängig, Pause in allen Stufen', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await goToStep(page, 'Beinpresse');
	await snap(page, ti, 'kraft-supersatz', 'Kraftübung im Supersatz (Reiter A/B) mit Satzkacheln', 'Seite', PAGE, 'Liste (Übersicht) › Beinpresse + Latzug');
	await snap(page, ti, 'kraft-supersatz-ganz', 'Kraftübung im Supersatz (ganze Seite)', 'Seite', PAGE, 'Liste (Übersicht) › Beinpresse + Latzug', true);
	const step = page.locator('section.step .hl').first();
	if (await step.count()) {
		const btn = step.locator('button').first();
		if (await btn.count()) {
			await btn.click();
			await page.waitForTimeout(300);
			await snap(page, ti, 'kraft-hinweiszeile', 'Hinweiszeile angetippt (Steigern bzw. Letztes Mal)', 'Popup', PAGE, 'Beinpresse › Hinweiszeile');
			await closeSheet(page).catch(() => {});
		}
	}
	await logSet(page, 'Beinpresse', 65);
	await snap(page, ti, 'kraft-reserve-frage', 'Reserve-Frage nach dem Satz und Rückgängig-Hinweis', 'Zustand', PAGE, 'Beinpresse › Satzkachel antippen');
	await item(page, 'Beinpresse').getByRole('radio', { name: '2 in Reserve' }).click().catch(() => {});
	await showTab(page, 'Latzug');
	await snap(page, ti, 'kraft-reiter-b', 'Supersatz – Reiter B (Latzug)', 'Zustand', PAGE, 'Beinpresse › Reiter B');
	await logSet(page, 'Latzug', 45);
	await page.locator('.rest.show').waitFor();
	await snap(page, ti, 'pause-mit-reserve-frage', 'Pause-Panel mit Reserve-Frage', 'Zustand', PAGE, 'Latzug › Satz erfassen (Ende des Supersatzes)');
	await page.locator('.rest.show').getByRole('radio', { name: '2 in Reserve' }).click().catch(() => {});
	await snap(page, ti, 'pause-laeuft', 'Pause-Panel läuft', 'Zustand', PAGE, 'Supersatz › Satz erfassen');
	const left = await page.locator('.rest.show').getAttribute('data-mode');
	await page.clock.runFor(1000);
	// bis in die letzten 10 s
	for (let k = 0; k < 40 && (await page.locator('.rest.show').getAttribute('data-mode')) === (left || 'run'); k++) await page.clock.runFor(5000);
	await snap(page, ti, 'pause-vorlauf', 'Pause – letzte 10 s', 'Zustand', PAGE, 'Pause › letzte 10 s');
	await page.clock.runFor(12_000);
	await snap(page, ti, 'pause-ende-signal', 'Pause vorbei – Ende-Signal „Los: …“', 'Zustand', PAGE, 'Pause › abgelaufen');
	await page.locator('.rest.show').getByRole('button', { name: /^\+15 s/ }).click().catch(() => {});
	await logSet(page, 'Beinpresse', 65, 1);
	await snap(page, ti, 'kraft-zweiter-satz', 'Zweiter Satz erfasst (Rahmen am nächsten Satz)', 'Zustand', PAGE, 'Beinpresse › Satz 2');
});

test('Satz ändern, Fehltipp auf späteren Satz, Satz ohne Gewicht, auffälliger Satz', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await goToStep(page, 'Beinpresse');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":1"]').click();
	await page.getByRole('dialog').last().waitFor();
	await snap(page, ti, 'saetze-erfassen-rueckfrage', 'Sätze 1 bis 2 erfassen? (Fehltipp)', 'Rückfrage', PAGE, 'Beinpresse › Satz 2 antippen, bevor Satz 1 steht');
	await closeSheet(page);
	await page.locator('input[aria-label^="Gewicht Beinpresse"]').first().fill('');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await page.waitForTimeout(400);
	await snap(page, ti, 'satz-ohne-gewicht', 'Hinweis „Satz 1 ohne Gewicht erfasst“ mit Ändern', 'Hinweis', 'src/lib/UndoToast.svelte', 'Beinpresse › Satz 1 ohne Gewicht');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	const ed = page.getByRole('dialog').last();
	await ed.waitFor();
	await snap(page, ti, 'satz-aendern', 'Satz 1 ändern', 'Sheet', PAGE, 'Beinpresse › erfassten Satz antippen', true);
	await ed.getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await logSet(page, 'Beinpresse', 600, 1);
	await page.waitForTimeout(300);
	await item(page, 'Beinpresse').locator('.set[data-set$=":1"]').click();
	await page.getByRole('dialog').last().waitFor();
	await snap(page, ti, 'satz-auffaellig', 'Satz ändern mit Frage zum auffälligen Satz (Stimmt)', 'Rückfrage', PAGE, 'Beinpresse › auffälliger Satz › antippen');
});

// ── Menü ⋯ einer Übung und seine Sheets ──────────────────────────────────────────────────────────────────────
test('Menü ⋯ Übung: Anleitung mit Reitern, Verlauf und Notiz, Gewicht, Scheiben', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await goToStep(page, 'Beinpresse');
	await page.locator('input[aria-label^="Gewicht Beinpresse"]').first().fill('60');
	await openMore(page, 'Beinpresse');
	await snap(page, ti, 'menue-uebung', 'Menü ⋯ einer Übung', 'Menü', 'src/routes/einheit/MoreSheet.svelte', 'Beinpresse › ⋯');
	await closeSheet(page);
	await cardMenu(page, 'Beinpresse', 'Anleitung: Beinpresse');
	const ex = page.getByRole('dialog').last();
	await ex.waitFor();
	await page.waitForTimeout(500);
	await snap(page, ti, 'anleitung', 'Anleitung – Reiter Anleitung', 'Sheet', 'src/lib/ExerciseSheet.svelte', 'Beinpresse › ⋯ › Anleitung');
	for (const [tab, id] of [['Verlauf', 'anleitung-verlauf'], ['Bestwerte', 'anleitung-bestwerte']]) {
		const r = ex.getByRole('tab', { name: tab }).or(ex.getByRole('radio', { name: tab })).or(ex.getByRole('button', { name: tab, exact: true })).first();
		if (await r.count()) {
			await r.click();
			await page.waitForTimeout(300);
			await snap(page, ti, id, `Anleitung – Reiter ${tab}`, 'Sheet', 'src/lib/ExerciseSheet.svelte', `Beinpresse › ⋯ › Anleitung › ${tab}`);
		}
	}
	await closeSheet(page);
	await cardMenu(page, 'Beinpresse', 'Verlauf und Notiz zu Beinpresse');
	await page.getByRole('dialog').last().waitFor();
	await page.waitForTimeout(300);
	await snap(page, ti, 'verlauf-und-notiz', 'Verlauf und Notiz (Übungsseite am Reiter Verlauf)', 'Sheet', 'src/lib/ExerciseSheet.svelte', 'Beinpresse › ⋯ › Verlauf und Notiz');
	await closeSheet(page);
	await cardMenu(page, 'Beinpresse', 'Scheiben und Gewicht');
	const gear = dialog(page, 'Gewicht: Beinpresse');
	await gear.waitFor();
	await snap(page, ti, 'gewicht-sheet', 'Gewicht: Beinpresse (Kleinster Gewichtsschritt)', 'Sheet', 'src/lib/GearSheet.svelte', 'Beinpresse › ⋯ › Scheiben und Gewicht');
	await gear.getByRole('radio', { name: 'Scheiben' }).click();
	await gear.getByRole('textbox', { name: 'Leergewicht Beinpresse' }).fill('0');
	await gear.getByRole('textbox', { name: 'Leergewicht Beinpresse' }).press('Enter');
	await snap(page, ti, 'gewicht-sheet-scheiben', 'Gewicht: Beinpresse – Scheiben', 'Sheet', 'src/lib/GearSheet.svelte', 'Beinpresse › ⋯ › Scheiben und Gewicht › Scheiben');
	await gear.getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	const m = await openMore(page, 'Beinpresse');
	await snap(page, ti, 'menue-uebung-scheiben', 'Menü ⋯ mit Zeile „Scheiben“', 'Menü', 'src/routes/einheit/MoreSheet.svelte', 'Beinpresse › ⋯ (Scheiben eingerichtet)');
	await m.getByRole('button', { name: /^Scheiben: / }).click();
	const pl = dialog(page, 'Scheiben – Beinpresse');
	await pl.waitFor();
	await snap(page, ti, 'scheibenrechner', 'Scheiben – Beinpresse', 'Sheet', 'src/lib/PlateSheet.svelte', 'Beinpresse › ⋯ › Scheiben');
	await pl.getByRole('textbox', { name: 'Zielgewicht' }).fill('63');
	await snap(page, ti, 'scheibenrechner-ungenau', 'Scheiben – Ziel geht nicht genau', 'Zustand', 'src/lib/PlateSheet.svelte', 'Scheiben › Zielgewicht 63');
});

test('Menü ⋯ Übung: Aufwärm-/Drop-Satz, Aufwärmsätze, Drop-Satz', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await goToStep(page, 'Beinpresse');
	await page.locator('input[aria-label^="Gewicht Beinpresse"]').first().fill('60');
	const m = await openMore(page, 'Beinpresse');
	await m.getByRole('button', { name: 'Aufwärm-/Drop-Satz zu Beinpresse' }).click();
	const plus = dialog(page, 'Aufwärm- oder Drop-Satz');
	await plus.waitFor();
	await snap(page, ti, 'aufwaerm-oder-drop', 'Aufwärm- oder Drop-Satz', 'Sheet', 'src/routes/einheit/PlusSheet.svelte', 'Beinpresse › ⋯ › Aufwärm-/Drop-Satz');
	const warm = plus.getByRole('button', { name: /^Aufwärmsätze/ });
	if (await warm.isEnabled()) {
		await warm.click();
		await page.waitForFunction(() => !document.body.style.overflow);
		await snap(page, ti, 'aufwaermsaetze', 'Aufwärmsätze auf der Karte', 'Zustand', 'src/lib/WarmupRow.svelte', 'Aufwärm-/Drop-Satz › Aufwärmsätze', true);
		const w1 = page.locator('button.wset').first();
		await w1.click();
		await expect(w1).toHaveAttribute('aria-pressed', 'true');
		await w1.click();
		await expect(page.getByRole('dialog', { name: /^Aufwärmsatz 1 ändern/ })).toBeVisible();
		await snap(page, ti, 'aufwaermsatz-aendern', 'Aufwärmsatz 1 ändern', 'Sheet', PAGE, 'Aufwärmsatz erfassen › erfassten Aufwärmsatz antippen');
		await closeSheet(page);
	} else await closeSheet(page);
	await logSet(page, 'Beinpresse', 60);
	const m2 = await openMore(page, 'Beinpresse');
	await m2.getByRole('button', { name: 'Aufwärm-/Drop-Satz zu Beinpresse' }).click();
	const plus2 = page.getByRole('dialog').last();
	await plus2.waitFor();
	await snap(page, ti, 'aufwaerm-oder-drop-nach-satz', 'Aufwärm- oder Drop-Satz nach dem ersten Satz', 'Sheet', 'src/routes/einheit/PlusSheet.svelte', 'Satz 1 erfasst › ⋯ › Aufwärm-/Drop-Satz');
	const drop = plus2.getByRole('button', { name: /^Drop-Satz/ });
	if ((await drop.count()) && (await drop.isEnabled())) {
		await drop.click();
		await page.waitForTimeout(400);
		await snap(page, ti, 'drop-satz', 'Drop-Satz nach Satz 1', 'Sheet', 'src/routes/einheit/PlusSheet.svelte', 'Aufwärm-/Drop-Satz › Drop-Satz');
		const save = page.getByRole('dialog').last().getByRole('button', { name: /speichern|Drop-Satz erfassen|Erfassen/i }).first();
		if (await save.count()) {
			await save.click();
			await page.waitForFunction(() => !document.body.style.overflow);
			await snap(page, ti, 'drop-satz-erfasst', 'Drop-Satz an der Satzkachel', 'Zustand', PAGE, 'Drop-Satz › speichern');
			await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
			await page.getByRole('dialog').last().waitFor();
			await snap(page, ti, 'satz-aendern-mit-drop', 'Satz 1 ändern mit Drop-Sätzen', 'Sheet', PAGE, 'Satz mit Drop › antippen', true);
			const ch = page.getByRole('dialog').last().getByRole('button', { name: 'Ändern: Drop 1' });
			if (await ch.count()) {
				await ch.click();
				await page.waitForTimeout(400);
				await snap(page, ti, 'drop-aendern', 'Drop-Satz ändern', 'Sheet', 'src/lib/DropSheet.svelte', 'Satz ändern › Drop 1 › Ändern');
			}
		}
	}
});

test('Übung tauschen, Rest tauschen, heute weglassen, nicht mehr in meinen Routinen', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await goToStep(page, 'Hyperextension');
	await snap(page, ti, 'kraft-einzeln', 'Einzelne Kraftübung (Hyperextension)', 'Seite', PAGE, 'Liste (Übersicht) › Hyperextension', true);
	const m = await openMore(page, 'Hyperextension');
	await snap(page, ti, 'menue-uebung-einzeln', 'Menü ⋯ einer Einzelübung', 'Menü', 'src/routes/einheit/MoreSheet.svelte', 'Hyperextension › ⋯');
	await m.getByRole('button', { name: /^Übung tauschen/ }).click();
	const pick = page.getByRole('dialog').last();
	await pick.waitFor();
	await page.waitForTimeout(400);
	await snap(page, ti, 'uebung-tauschen', 'Statt Hyperextension (Tausch mit Vorschlägen)', 'Sheet', 'src/lib/ExercisePicker.svelte', 'Hyperextension › ⋯ › Übung tauschen');
	await closeSheet(page);
	await logSet(page, 'Hyperextension', 10);
	const m2 = await openMore(page, 'Hyperextension');
	await m2.getByRole('button', { name: /^Übung tauschen/ }).click();
	const pick2 = page.getByRole('dialog').last();
	await pick2.waitFor();
	await page.waitForTimeout(300);
	const first = pick2.locator('ul button, li button').first();
	if (await first.count()) {
		await first.click();
		const ask = page.getByRole('dialog', { name: 'Rest tauschen?' });
		if (await ask.count().then((n) => n > 0) || (await ask.waitFor({ timeout: 3000 }).then(() => true).catch(() => false))) {
			await snap(page, ti, 'rest-mit', 'Rest tauschen? (Tausch nach dem ersten Satz)', 'Rückfrage', PAGE, 'Satz erfasst › ⋯ › Übung tauschen › Vorschlag');
			await ask.getByRole('button', { name: 'Rest tauschen' }).click();
			await page.waitForFunction(() => !document.body.style.overflow);
			await snap(page, ti, 'uebung-getauscht', 'Getauschte Übung', 'Zustand', PAGE, 'Rest tauschen? › Rest tauschen', true);
		} else await closeSheet(page).catch(() => {});
	}
	await goToStep(page, 'Brustpresse');
	const m3 = await openMore(page, 'Brustpresse');
	await m3.getByRole('button', { name: 'Heute weglassen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await snap(page, ti, 'uebung-weggelassen', 'Übung heute weggelassen (Doch machen)', 'Zustand', PAGE, 'Brustpresse › ⋯ › Heute weglassen');
	const m4 = await openMore(page, 'Rudern');
	const rm = m4.getByRole('button', { name: 'Nicht mehr in meinen Routinen' });
	if (await rm.count()) {
		await rm.click();
		await page.getByRole('dialog').last().waitFor();
		await page.waitForTimeout(300);
		await snap(page, ti, 'nicht-mehr-in-routinen', 'Nicht mehr in meinen Routinen', 'Sheet', 'src/routes/einheit/RemoveSheet.svelte', 'Rudern › ⋯ › Nicht mehr in meinen Routinen');
	}
});

test('Hinweis nach 2× gleichem Tausch an der Übung', async ({ page }, ti) => {
	const p = presetRoutines();
	const trace = { v: 1, swaps: [{ item: 'kraft-hy-6', from: 'hy', to: 'eg_superman' }] };
	await startKraft(page, { preset: { ...p, ...presetSessions([
		{ started: '2026-12-07 16:00:00.000Z', kind: 'kraft', title: ROUTINE, template: 'own_gk', plan_trace: trace, sets: [{ key: 'eg_superman', reps: 12 }] },
		{ started: '2026-12-10 16:00:00.000Z', kind: 'kraft', title: ROUTINE, template: 'own_gk', plan_trace: trace, sets: [{ key: 'eg_superman', reps: 12 }] }
	]) } });
	await goToStep(page, 'Hyperextension');
	await page.locator('[data-swaphint]').waitFor({ timeout: 5000 });
	await snap(page, ti, 'tausch-hinweis', 'Hinweis „Die letzten 2 Male: … statt …“ mit Heute tauschen und Immer tauschen', 'Zustand', PAGE, 'Zweimal gleich getauscht › Übung', true);
});

test('Übung hinzufügen, Übersicht, Heute anders mit In die Routine übernehmen', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = dialog(page, 'Übersicht');
	await ov.waitFor();
	await snap(page, ti, 'uebersicht', 'Übersicht', 'Sheet', 'src/routes/einheit/OverviewSheet.svelte', 'Liste (Übersicht)');
	await ov.getByRole('button', { name: /Übung hinzufügen/ }).click();
	const pick = dialog(page, 'Übung hinzufügen');
	await pick.waitFor();
	await page.waitForTimeout(400);
	await snap(page, ti, 'uebung-hinzufuegen', 'Übung hinzufügen', 'Sheet', 'src/lib/ExercisePicker.svelte', 'Übersicht › Übung hinzufügen');
	const filter = pick.getByRole('button', { name: /Filter ändern$/ });
	if (await filter.count()) {
		await filter.click();
		await page.waitForTimeout(300);
		await snap(page, ti, 'uebung-hinzufuegen-filter', 'Übung hinzufügen – Filter', 'Zustand', 'src/lib/ExercisePicker.svelte', 'Übung hinzufügen › Filter');
		await pick.getByRole('button', { name: /Übungen? zeigen$/ }).click();
	}
	await pick.getByLabel('Übung suchen').fill('Kniebeuge');
	await page.waitForTimeout(300);
	await snap(page, ti, 'uebung-hinzufuegen-suche', 'Übung hinzufügen – Suche', 'Zustand', 'src/lib/ExercisePicker.svelte', 'Übung hinzufügen › Suche');
	await pick.locator('ul button').first().click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await page.waitForTimeout(300);
	await snap(page, ti, 'uebung-hinzugefuegt', 'Hinzugefügte Übung als neuer Schritt', 'Zustand', PAGE, 'Übung hinzufügen › Übung');
	await goToStep(page, 'Ausdauer');
	await page.getByRole('button', { name: 'Übersicht: letzter Schritt, Einheit beenden' }).click();
	await dialog(page, 'Übersicht').waitFor();
	await snap(page, ti, 'uebersicht-letzter-schritt', 'Übersicht am letzten Schritt mit „Einheit beenden“', 'Sheet', 'src/routes/einheit/OverviewSheet.svelte', 'Ausdauer › ›');
	await closeSheet(page);
	await goToStep(page, 'Beinpresse');
	await logSet(page, 'Beinpresse', 60);
	await endTraining(page);
	await page.locator('[data-testid="heute-anders"]').scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(300);
	await snap(page, ti, 'abschluss-heute-anders', 'Abschluss mit Karte „Heute anders“', 'Zustand', PAGE, 'Übung hinzufügen › Einheit beenden', true);
	const take = page.getByRole('button', { name: 'In die Routine übernehmen' });
	{
		await take.click();
		await page.getByRole('dialog').last().waitFor();
		await page.waitForTimeout(300);
		await snap(page, ti, 'in-die-routine-uebernehmen', 'In die Routine übernehmen', 'Sheet', 'src/lib/RoutineTakeSheet.svelte', 'Abschluss › In die Routine übernehmen');
	}
});

// ── Sheet hinter ✕, Abschluss, Zusammenfassung ────────────────────────────────────────────────────────────────
test('✕: Verwerfen (leer), Beenden, Verwerfen, Zeit pausiert', async ({ page }, ti) => {
	await startKraft(page);
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
	await dialog(page, 'Einheit verwerfen?').waitFor();
	await snap(page, ti, 'verwerfen-leer', 'Einheit verwerfen? (noch kein Satz)', 'Rückfrage', 'src/routes/einheit/ControlSheet.svelte', '✕ (Beenden) ohne Satz');
	await closeSheet(page);
	await goToStep(page, 'Beinpresse');
	await logSet(page, 'Beinpresse', 60);
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
	const end = dialog(page, 'Einheit beenden?');
	await end.waitFor();
	await snap(page, ti, 'einheit-beenden', 'Einheit beenden? (Zum Start, Einheit läuft weiter / Verwerfen)', 'Rückfrage', 'src/routes/einheit/ControlSheet.svelte', '✕ (Beenden)');
	await end.getByRole('button', { name: 'Einheit verwerfen' }).click();
	await dialog(page, 'Einheit verwerfen?').waitFor();
	await snap(page, ti, 'einheit-verwerfen', 'Einheit verwerfen?', 'Rückfrage', 'src/routes/einheit/ControlSheet.svelte', '✕ › Einheit verwerfen');
	await closeSheet(page);
	await page.locator('header.bar button.clock').click();
	await snap(page, ti, 'zeit-pausiert', 'Zeit pausiert (Uhr im Kopf)', 'Zustand', PAGE, 'Kopf › Zeit antippen');
});

test('Vergessene Einheit: „Einheit von … noch offen“ und Ende im Abschluss', async ({ page }, ti) => {
	await startKraft(page);
	await goToStep(page, 'Beinpresse');
	await logSet(page, 'Beinpresse', 60);
	await page.goto('/');
	await page.clock.fastForward('05:00:00');
	await page.goto('/einheit');
	const f = page.getByRole('dialog', { name: /^Einheit von .* noch offen$/ });
	if (await f.waitFor({ timeout: 5000 }).then(() => true).catch(() => false)) {
		await snap(page, ti, 'vergessene-einheit', 'Einheit von … noch offen', 'Rückfrage', 'src/routes/einheit/ControlSheet.svelte', 'Einheit über 3 h ohne Eingabe › /einheit');
		await f.getByRole('button', { name: 'Einheit beenden' }).click();
		await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
		await snap(page, ti, 'abschluss-vergessen', 'Abschluss mit „Ende HH:MM · Ändern“', 'Zustand', PAGE, 'Einheit von … noch offen › Einheit beenden', true);
	}
});

test('Abschluss, Akkordeons, Steuerung nach dem Ende, Zusammenfassung', async ({ page }, ti) => {
	const db = await startKraft(page, { preset: withHistory() });
	await chooseAct(page, 'Aufwärmen', /^Rad/);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('12:00');
	await page.clock.runFor(2000);
	await goToStep(page, 'Beinpresse');
	await logSet(page, 'Beinpresse', 70);
	await page.locator('.rest.show').waitFor().catch(() => {});
	await logSet(page, 'Latzug', 45);
	await endTraining(page);
	await page.waitForTimeout(400);
	await snap(page, ti, 'abschluss', 'Einheit abschließen', 'Seite', PAGE, '✕ › Einheit beenden');
	await snap(page, ti, 'abschluss-ganz', 'Einheit abschließen (ganze Seite)', 'Seite', PAGE, '✕ › Einheit beenden', true);
	const sh = page.locator('.fin').getByRole('button', { name: /^Warum: Schulter/ }).first();
	if (await sh.count()) {
		await sh.click();
		await page.waitForTimeout(400);
		await snap(page, ti, 'abschluss-warum-schulter', 'Warum: Schulter', 'Popup', 'src/lib/ShoulderField.svelte', 'Abschluss › i an Schulter');
		await closeSheet(page).catch(() => page.keyboard.press('Escape'));
	}
	await openPart(page, 'Rad').catch(() => {});
	await page.waitForTimeout(300);
	await snap(page, ti, 'abschluss-ausdauer-teil', 'Abschluss – Ausdauer-Teil aufgeklappt (Überzeit-Rückfrage, Ø Puls)', 'Akkordeon', PAGE, 'Abschluss › Rad', true);
	const note = page.locator('.fin details.notepart summary');
	if (await note.count()) {
		await note.click();
		await page.waitForTimeout(300);
		await snap(page, ti, 'abschluss-notiz', 'Abschluss – Notiz aufgeklappt', 'Akkordeon', PAGE, 'Abschluss › Notiz', true);
	}
	await page.locator('header.bar button.clock').click();
	await dialog(page, 'Einheit beendet').waitFor();
	await snap(page, ti, 'steuerung-nach-ende', 'Einheit (Steuerung nach dem Ende: Zurück, Zum Start, Abschluss wartet)', 'Sheet', 'src/routes/einheit/ControlSheet.svelte', 'Abschluss › Uhr');
	await closeSheet(page);
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.locator('main.done h1').waitFor();
	await page.waitForTimeout(1500);
	await snap(page, ti, 'zusammenfassung', 'Zusammenfassung nach dem Speichern', 'Seite', 'src/lib/SessionSummary.svelte', 'Abschluss › Einheit speichern');
	await snap(page, ti, 'zusammenfassung-ganz', 'Zusammenfassung (ganze Seite)', 'Seite', 'src/lib/SessionSummary.svelte', 'Abschluss › Einheit speichern', true);
	expect(db.sessions.length).toBeGreaterThan(0);
});

// ── Freie Einheit ohne Routine ────────────────────────────────────────────────────────────────────────────────
test('Freie Einheit: leer, Übungen hinzufügen, Als Routine speichern', async ({ page }, ti) => {
	const db = await begin(page);
	db.user.notify = { plan: [] };
	await page.goto('/?starten');
	const s = dialog(page, 'Einheit starten');
	await s.waitFor();
	await s.getByTestId('start-free').click();
	await page.getByTestId('free-empty').waitFor();
	await snap(page, ti, 'freie-einheit-leer', 'Freie Einheit – Was machst du zuerst?', 'Zustand', PAGE, 'Start › Andere Routine starten › Ohne Routine starten');
	await page.getByTestId('free-empty').getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = dialog(page, 'Übungen hinzufügen');
	await picker.waitFor();
	await page.waitForTimeout(400);
	await snap(page, ti, 'freie-einheit-uebungen-hinzufuegen', 'Übungen hinzufügen (Mehrfachauswahl)', 'Sheet', 'src/lib/ExercisePicker.svelte', 'Freie Einheit › Übung hinzufügen');
	await picker.getByLabel('Übung suchen').fill('Beinpresse');
	await picker.getByRole('button', { name: /^Beinpresse/ }).first().click();
	await picker.getByLabel('Übung suchen').fill('Latzug');
	await picker.getByRole('button', { name: /^Latzug/ }).first().click();
	await snap(page, ti, 'freie-einheit-auswahl', 'Übungen hinzufügen – 2 gewählt', 'Zustand', 'src/lib/ExercisePicker.svelte', 'Übungen hinzufügen › zwei Übungen');
	await picker.getByRole('button', { name: /Übungen? hinzufügen$/ }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await snap(page, ti, 'freie-einheit-uebung', 'Freie Einheit mit Übung und „Übung/Ausdauer hinzufügen“', 'Seite', PAGE, 'Übungen hinzufügen › 2 Übungen hinzufügen', true);
	await page.locator('input[aria-label^="Gewicht Beinpresse"]').first().fill('50');
	await page.locator('section.step .it', { hasText: 'Beinpresse' }).locator('.set.next').first().click();
	await endTraining(page);
	await openNoteMore(page);
	await page.waitForTimeout(300);
	await snap(page, ti, 'freie-einheit-abschluss', 'Abschluss mit „Notiz und mehr“ offen (Als Routine speichern)', 'Zustand', PAGE, 'Freie Einheit › Einheit beenden › Notiz und mehr', true);
	await page.getByRole('button', { name: 'Als Routine speichern' }).click();
	await page.getByRole('dialog').last().waitFor();
	await page.waitForTimeout(300);
	await snap(page, ti, 'als-routine-speichern', 'Als Routine speichern', 'Sheet', 'src/lib/FreeRoutineSheet.svelte', 'Abschluss › Als Routine speichern');
});

// ── Kein Netz ─────────────────────────────────────────────────────────────────────────────────────────────────
test('Kein Netz: Pille mit Blase, Abschluss und Zusammenfassung mit wartendem Hochladen', async ({ page, context }, ti) => {
	const net = { off: false };
	await startKraft(page, { offline: () => net.off });
	await goToStep(page, 'Beinpresse');
	net.off = true;
	await context.setOffline(true);
	await logSet(page, 'Beinpresse', 60);
	await page.locator('header.bar .netoff').click();
	await snap(page, ti, 'kein-netz', 'Kein Netz – Pille mit Blase', 'Popup', PAGE, 'Kopf › Kein Netz');
	await page.locator('header.bar .netoff').click();
	await endTraining(page);
	await snap(page, ti, 'abschluss-kein-netz', 'Abschluss ohne Netz', 'Zustand', PAGE, 'Kein Netz › Einheit beenden', true);
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.locator('main.done h1').waitFor();
	await page.waitForTimeout(1500);
	await snap(page, ti, 'zusammenfassung-hochladen-wartet', 'Zusammenfassung – Hochladen wartet', 'Zustand', 'src/lib/SessionSummary.svelte', 'Kein Netz › Einheit speichern', true);
});

// ── Einheit auf anderem Gerät (LiveSyncSheet) ─────────────────────────────────────────────────────────────────
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
async function device(browser, ti, db, ua, flag = null) {
	const ctx = await browser.newContext({ ...ti.project.use, userAgent: ua, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: ti.project.use.colorScheme, serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173', timezoneId: 'Europe/Vienna', locale: 'de-AT' });
	const page = await ctx.newPage();
	await mockApi(page, { db, ...(flag ? { offline: () => flag.off } : {}) });
	return { ctx, page };
}
const setsIn = (db) => Object.values(db.live?.state?.sets || {}).reduce((a, l) => a + l.length, 0);
const wake = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('Anderes Gerät: Einheit schon gespeichert', async ({ browser }, ti) => {
	const ipad = await device(browser, ti, null, IPAD);
	const db = await mockApi(ipad.page);
	db.user.notify = { plan: [] };
	await login(ipad.page);
	await startRoutine(ipad.page);
	await goToStep(ipad.page, 'Beinpresse');
	await logSet(ipad.page, 'Beinpresse', 60);
	await expect.poll(() => setsIn(db)).toBe(1);
	const iphone = await device(browser, ti, db, IPHONE);
	await loginOnly(iphone.page);
	await iphone.page.getByRole('button', { name: 'Einheit fortsetzen' }).or(iphone.page.getByRole('link', { name: 'Einheit fortsetzen' })).first().click();
	await iphone.page.locator('section.step').waitFor();
	await endTraining(iphone.page);
	await iphone.page.getByRole('button', { name: 'Einheit speichern' }).click();
	await iphone.page.locator('main.done h1').waitFor();
	await expect.poll(() => db.live.state === null).toBe(true);
	await wake(ipad.page);
	const gone = ipad.page.getByRole('dialog', { name: 'Einheit schon gespeichert' });
	await gone.waitFor();
	await snap(ipad.page, ti, 'anderes-geraet-gespeichert', 'Einheit schon gespeichert (anderes Gerät)', 'Rückfrage', 'src/lib/LiveSyncSheet.svelte', 'Einheit auf anderem Gerät gespeichert › zurück in die App');
	await ipad.ctx.close();
	await iphone.ctx.close();
});

test('Anderes Gerät: Auf zwei Geräten geändert', async ({ browser }, ti) => {
	const net = { off: false };
	const ipad = await device(browser, ti, null, IPAD);
	const db = await mockApi(ipad.page, { offline: () => net.off });
	db.user.notify = { plan: [] };
	await login(ipad.page);
	await startRoutine(ipad.page);
	await goToStep(ipad.page, 'Beinpresse');
	await logSet(ipad.page, 'Beinpresse', 60);
	await expect.poll(() => setsIn(db)).toBe(1);
	const iphone = await device(browser, ti, db, IPHONE, net);
	await loginOnly(iphone.page);
	await iphone.page.getByText('Einheit fortsetzen').first().click();
	await goToStep(iphone.page, 'Beinpresse');
	net.off = true;
	await ipad.ctx.setOffline(true);
	await iphone.ctx.setOffline(true);
	await logSet(ipad.page, 'Beinpresse', 60, 1);
	await logSet(iphone.page, 'Beinpresse', 70, 1);
	net.off = false;
	await ipad.ctx.setOffline(false);
	await expect.poll(() => setsIn(db)).toBe(2);
	await iphone.ctx.setOffline(false);
	const sheet = iphone.page.getByRole('dialog', { name: 'Auf zwei Geräten geändert' });
	await sheet.waitFor();
	await snap(iphone.page, ti, 'anderes-geraet-zwei-staende', 'Auf zwei Geräten geändert', 'Rückfrage', 'src/lib/LiveSyncSheet.svelte', 'beide Geräte ohne Netz an derselben Übung › wieder Netz');
	await ipad.ctx.close();
	await iphone.ctx.close();
});

test('Anderes Gerät: Zwei Einheiten laufen', async ({ browser }, ti) => {
	const net = { off: false };
	const iphone = await device(browser, ti, null, IPHONE);
	const db = await mockApi(iphone.page, { offline: () => net.off });
	db.user.notify = { plan: [] };
	await login(iphone.page);
	await iphone.page.locator('nav a[href="/plan"]').first().click();
	await iphone.page.locator('#routinen').waitFor();
	net.off = true;
	await startRoutine(iphone.page);
	await iphone.page.locator('section.step').waitFor();
	const ipad = await device(browser, ti, db, IPAD);
	await login(ipad.page);
	await startRoutine(ipad.page);
	await expect.poll(() => db.live?.state?.sid || '').not.toBe('');
	net.off = false;
	await iphone.page.evaluate(() => window.dispatchEvent(new Event('online')));
	await wake(iphone.page);
	const sheet = iphone.page.getByRole('dialog', { name: 'Zwei Einheiten laufen' });
	await sheet.waitFor();
	await snap(iphone.page, ti, 'anderes-geraet-zwei-einheiten', 'Zwei Einheiten laufen', 'Rückfrage', 'src/lib/LiveSyncSheet.svelte', 'auf zwei Geräten je eine Einheit gestartet › wieder Netz');
	await ipad.ctx.close();
	await iphone.ctx.close();
});

// ── Gegenprüfung 19. 12. 2026: Blasen, WhySheets, Akkordeons und Hinweise, die der erste Lauf nicht hatte ─────────
/** Hält die Uhr an, damit ein Hinweis mit Frist (UndoToast) im Bild bleibt; danach `page.clock.resume()`. */
async function hold(page) {
	const t = await page.evaluate(() => Date.now());
	await page.clock.pauseAt(t + 500);
}
const S2 = (page, ti, id, titel, art, route, quelle, ausloeser, full = false) => shot(page, ti, { bereich: B, id, titel, art, route, quelle, ausloeser, full });

test('Gegenprüfung: Hinweis-Blasen am Schritt, Reserve „Was heißt das?“, Gerät „Wozu?“, „Einrichtung entfernt“', async ({ page }, ti) => {
	await startKraft(page, { preset: withHistory() });
	await goToStep(page, 'Ausdauer');
	const ab = page.locator('section.step .bhinfo').first();
	if (await ab.count()) {
		await ab.click();
		await page.locator('section.step .bhbub').waitFor();
		await snap(page, ti, 'ausdauer-hinweis-blase', 'Hinweis-Blase am Ausdauer-Schritt', 'Popup', PAGE, 'Ausdauer › Info (Hinweis)');
		await ab.click();
	}
	await goToStep(page, 'Beinpresse');
	const kb = page.locator('section.step .bhinfo').first();
	if (await kb.count()) {
		await kb.click();
		await page.locator('section.step .bhbub').waitFor();
		await snap(page, ti, 'kraft-hinweis-blase', 'Hinweis-Blase am Kraft-Schritt', 'Popup', PAGE, 'Beinpresse + Latzug › Info (Hinweis)');
		await kb.click();
	}
	await logSet(page, 'Beinpresse', 65);
	await item(page, 'Beinpresse').getByRole('button', { name: 'Was heißt das?' }).click();
	await page.locator('section.step .rir .tl-bubble').waitFor();
	await snap(page, ti, 'reserve-blase', 'Reserve: „Was heißt das?“ (Blase an der Reserve-Frage)', 'Popup', 'src/lib/RirPicker.svelte', 'Beinpresse › Satz erfassen › Was heißt das?');
	await item(page, 'Beinpresse').getByRole('button', { name: 'Was heißt das?' }).click();
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	const ed = page.getByRole('dialog').last();
	await ed.waitFor();
	await ed.locator('summary', { hasText: 'Was heißt das?' }).click();
	await page.waitForTimeout(300);
	await snap(page, ti, 'reserve-akkordeon', 'Reserve: „Was heißt das?“ (Akkordeon in Satz ändern)', 'Akkordeon', 'src/lib/RirPicker.svelte', 'Beinpresse › erfassten Satz antippen › Was heißt das?', true);
	await ed.getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await cardMenu(page, 'Beinpresse', 'Scheiben und Gewicht');
	const gear = dialog(page, 'Gewicht: Beinpresse');
	await gear.waitFor();
	await gear.getByRole('button', { name: 'Info: Wozu?' }).click();
	await gear.locator('#gear-why').waitFor();
	await snap(page, ti, 'gewicht-wozu', 'Gerät einrichten: „Wozu?“', 'Popup', 'src/lib/GearSheet.svelte', 'Beinpresse › ⋯ › Scheiben und Gewicht › Info');
	await gear.getByRole('button', { name: 'Info: Wozu?' }).click();
	const chips = gear.locator('.stepchips [role=radio]');
	for (let i = (await chips.count()) - 1; i >= 0 && !(await gear.getByRole('button', { name: 'Einrichtung entfernen' }).count()); i--) await chips.nth(i).click();
	await gear.getByRole('button', { name: 'Einrichtung entfernen' }).click();
	await hold(page);
	await page.locator('[data-undo-toast]').waitFor();
	await snap(page, ti, 'gewicht-einrichtung-entfernt', 'Hinweis „Einrichtung entfernt“ mit Rückgängig', 'Hinweis', 'src/lib/GearSheet.svelte', 'Gewicht › Einrichtung entfernen');
	await page.clock.resume();
});

test('Gegenprüfung: Tipp-Zeile und ihr WhySheet', async ({ page }, ti) => {
	const p = presetRoutines();
	const ago = (d) => new Date(new Date(MONDAY).getTime() - d * 86400000 - 3600000).toISOString();
	const three = (key, kg) => [0, 1, 2].map(() => ({ key, kg, reps: 12 }));
	await begin(page, { preset: { ...p, ...presetSessions([29, 22, 15, 8, 1].map((d) => ({ started: ago(d), title: ROUTINE, template: 'own_gk', sets: [...three('bp', 100), ...three('lz', 50)] }))) } });
	await startRoutine(page);
	await page.locator('section.step').waitFor();
	await goToStep(page, 'Beinpresse');
	const line = page.locator('section.step .tipline').first();
	await line.waitFor({ timeout: 8000 });
	await snap(page, ti, 'tipp-zeile', 'Tipp-Zeile an der Übung (Seit 4 Einheiten gleich)', 'Zustand', 'src/lib/TipLine.svelte', 'Beinpresse mit gleichen Werten seit 4 Einheiten');
	await line.getByRole('button', { name: /^Warum: / }).click();
	await page.getByRole('dialog').last().waitFor();
	await snap(page, ti, 'tipp-zeile-warum', 'WhySheet der Tipp-Zeile (Verstanden, Nicht mehr zeigen)', 'Sheet', 'src/lib/TipLine.svelte', 'Tipp-Zeile › Warum');
});

test('Gegenprüfung: Anleitung mit Volumen-Info, Tabelle, Bestwerte-Hilfe, alle Gewichte, Bildnachweis', async ({ page }, ti) => {
	const p = presetRoutines();
	const ago = (d) => new Date(new Date(MONDAY).getTime() - d * 86400000).toISOString().replace('T', ' ');
	const sessions = [2, 5, 9, 12, 16, 19].map((d, i) => ({ started: ago(d), kind: 'kraft', title: 'Arme', sets: [{ key: 'kc', kg: 4 + i * 2, reps: 12 }, { key: 'kc', kg: 5 + i * 2, reps: 10 }] }));
	await begin(page, { preset: { ...p, ...presetSessions(sessions) } });
	await page.goto('/plan/uebungen');
	await page.getByRole('searchbox', { name: 'Übung suchen' }).fill('Kurzhantel-Curls');
	await page.getByRole('button', { name: /^Kurzhantel-Curls.*: Anleitung/ }).first().click();
	const sh = page.getByRole('dialog').last();
	await expect(sh.getByRole('tab').first()).toBeVisible();
	await page.waitForTimeout(500);
	const cred = sh.locator('summary', { hasText: 'Bildnachweis' }).first();
	await cred.scrollIntoViewIfNeeded();
	await cred.click();
	await page.waitForTimeout(300);
	await S2(page, ti, 'anleitung-bildnachweis', 'Anleitung: „Bildnachweis“ aufgeklappt', 'Akkordeon', '/plan/uebungen', 'src/lib/ExerciseMedia.svelte', 'Anleitung › unter dem Bild › Bildnachweis');
	await sh.getByRole('tab', { name: 'Verlauf' }).click();
	await page.waitForTimeout(400);
	const vol = sh.getByRole('radio', { name: /Volumen/ }).first();
	if (await vol.count()) await vol.click();
	await sh.getByRole('button', { name: 'Info: So wird das Volumen gerechnet' }).click();
	await sh.locator('#vol-help').waitFor();
	await S2(page, ti, 'anleitung-volumen-info', 'Volumen: „So wird das Volumen gerechnet“', 'Popup', '/plan/uebungen', 'src/lib/ExerciseTrend.svelte', 'Anleitung › Verlauf › Volumen › Info');
	await sh.getByRole('button', { name: 'Info: So wird das Volumen gerechnet' }).click();
	const tab = sh.locator('summary', { hasText: 'Werte als Tabelle' }).first();
	await tab.scrollIntoViewIfNeeded();
	await tab.click();
	await page.waitForTimeout(300);
	await S2(page, ti, 'anleitung-werte-tabelle', 'Anleitung › Verlauf: „Werte als Tabelle“', 'Akkordeon', '/plan/uebungen', 'src/lib/ExerciseTrend.svelte', 'Anleitung › Verlauf › Werte als Tabelle');
	await sh.getByRole('tab', { name: 'Bestwerte' }).click();
	await page.waitForTimeout(400);
	const rh = sh.getByRole('button', { name: 'Info: So liest du die Tabelle' });
	await rh.scrollIntoViewIfNeeded();
	await rh.click();
	await sh.locator('#rep-help').waitFor();
	await S2(page, ti, 'bestwerte-tabelle-hilfe', 'Bestwerte: „So liest du die Tabelle“', 'Popup', '/plan/uebungen', 'src/lib/ExerciseRecords.svelte', 'Anleitung › Bestwerte › Info');
	await rh.click();
	const all = sh.locator('summary', { hasText: /^Alle Gewichte/ }).first();
	await all.scrollIntoViewIfNeeded();
	await all.click();
	await page.waitForTimeout(300);
	await S2(page, ti, 'bestwerte-alle-gewichte', 'Bestwerte: „Alle Gewichte (n weitere)“', 'Akkordeon', '/plan/uebungen', 'src/lib/ExerciseRecords.svelte', 'Anleitung › Bestwerte › Alle Gewichte');
});

test('Gegenprüfung: Zusammenfassung „Warum: Meilensteine“', async ({ page }, ti) => {
	const at = (d) => new Date(new Date(MONDAY).getTime() - (63 - d) * 86400000).toISOString().slice(0, 10) + ' 15:00:00.000Z';
	const db = await begin(page, { preset: presetSessions(Array.from({ length: 9 }, (_, i) => ({ started: at(i), title: 'Kraft' }))) });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	await page.goto('/');
	await startRoutine(page);
	await endTraining(page);
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.locator('main.done h1').waitFor();
	const feier = page.getByTestId('milestone-feier');
	await feier.waitFor({ timeout: 10000 });
	await page.waitForTimeout(1200);
	await feier.getByRole('button', { name: 'Warum: Meilensteine' }).click();
	await page.locator('#feier-why').waitFor();
	await snap(page, ti, 'zusammenfassung-warum-meilensteine', 'Zusammenfassung: „Warum: Meilensteine“', 'Popup', 'src/lib/SessionSummary.svelte', 'Zusammenfassung › Info am Meilenstein');
});

test('Ausdauer: Weiteres Gerät und Höchstens 180 min', async ({ page }, ti) => {
	await startKraft(page);
	await goToStep(page, 'Ausdauer');
	await chooseAct(page, 'Ausdauer', 'Laufband gehen');
	await page.locator('section.step .thead .more').click();
	await page.getByRole('dialog').last().getByRole('button', { name: 'Weiteres Gerät' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await page.waitForTimeout(300);
	await snap(page, ti, 'ausdauer-weiteres-geraet', 'Ausdauer – Weiteres Gerät (zweiter Teil, Gerät wählen)', 'Zustand', PAGE, 'Ausdauer › ⋯ › Weiteres Gerät', true);
	await goToStep(page, 'Aufwärmen');
	await chooseAct(page, 'Aufwärmen', /^Rad/);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.runFor(2000);
	await page.clock.fastForward('03:00:30');
	await page.clock.runFor(2000);
	await snap(page, ti, 'timer-hoechstens-180', 'Hinweis „Höchstens 180 min je Teil – die Zeit ist um.“', 'Hinweis', PAGE, 'Aufwärmen › Timer bis 180 min', true);
});

// ── Offene Zeilen der Landkarte (19. 12. 2026) ─────────────────────────────────────────────────────────────────
const at = (days) => new Date(new Date(MONDAY).getTime() - days * 86400000).toISOString().replace('T', ' ');
const bpHistory = (reps) => ({ ...presetRoutines(), ...presetSessions([
	{ started: at(7), kind: 'kraft', title: ROUTINE, template: 'own_gk', sets: reps[0].map((r) => ({ key: 'bp', kg: 60, reps: r })) },
	{ started: at(3), kind: 'kraft', title: ROUTINE, template: 'own_gk', sets: reps[1].map((r) => ({ key: 'bp', kg: 60, reps: r })) }
]) });

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
test.describe('Android (Web Push direkt möglich)', () => {
	test.use({ userAgent: ANDROID });
	test('Hinweis „Pausenende auch bei gesperrtem Handy melden?“', async ({ page }, ti) => {
		// Web Push als vorhanden und noch nicht gefragt melden (die Landkarte sperrt den Service Worker; Chromium headless
		// meldet die Mitteilungs-Erlaubnis als verweigert)
		await page.addInitScript(() => {
			if (!('PushManager' in window)) window.PushManager = function PushManager() {};
			if (typeof Notification !== 'undefined') Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' });
		});
		await startKraft(page);
		// seit der Prüfung 23. 12. 2026 (E-008) als Zeile im ersten Pausen-Panel, nicht mehr als Hinweis beim Öffnen
		await goToStep(page, 'Hyperextension');
		await logSet(page, 'Hyperextension', 10);
		await expect(page.locator('.rest .rpush')).toBeVisible();
		await snap(page, ti, 'pausenende-mitteilung-angebot', 'Hinweis „Pausenende auch bei gesperrtem Handy melden?“ (Einschalten)', 'Hinweis', 'src/routes/einheit/+page.svelte:335', 'erste Pause einer Einheit, einmal je Gerät (Web Push möglich, z. B. Android)');
	});
});

test('Hinweiszeile „Steigern auf …“', async ({ page }, ti) => {
	await startKraft(page, { preset: bpHistory([[9, 10], [16, 16]]) });
	await goToStep(page, 'Beinpresse');
	const hint = item(page, 'Beinpresse').locator('.prog-hint');
	await expect(hint).toContainText('Steigern auf 62,5');
	await hint.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await snap(page, ti, 'kraft-steigern', 'Hinweiszeile „Steigern auf … ›“', 'Zustand', 'src/routes/einheit/+page.svelte:2554', 'Kraftübung, alle Sätze zuletzt oben');
});

test('Hinweiszeile Rückstufung „Leichter: …“ mit Blase', async ({ page }, ti) => {
	await startKraft(page, { preset: bpHistory([[9, 10], [9, 10]]) });
	await goToStep(page, 'Beinpresse');
	const bp = item(page, 'Beinpresse');
	await expect(bp.locator('.prog-hint')).toContainText('Leichter');
	await bp.getByRole('button', { name: /^Leichter: .*: Warum/ }).click();
	await bp.locator('.prog-hint .tl-bubble').waitFor();
	await bp.locator('.prog-hint').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await snap(page, ti, 'kraft-leichter', 'Hinweiszeile Rückstufung „Leichter: …“ mit Begründung', 'Zustand', 'src/routes/einheit/+page.svelte:2554', 'Kraftübung, zweimal in Folge unter der Untergrenze › Warum');
});

test('Menü ⋯: Mit nächster Übung im Wechsel, Hinweis-Blase am Kraft-Schritt, Wechsel aufheben', async ({ page }, ti) => {
	await startKraft(page, { preset: presetRoutines({ phase: 'b' }) });
	await goToStep(page, 'Hyperextension');
	await page.getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = dialog(page, 'Übung hinzufügen');
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Beinbeuger');
	await picker.locator('button.pick', { hasText: 'Beinbeuger-Maschine' }).click();
	await expect(page.locator('section.step h2')).toHaveText('Beinbeuger-Maschine');
	await goToStep(page, 'Hyperextension');
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: /Mit nächster Übung im Wechsel/ }).waitFor();
	await snap(page, ti, 'menue-im-wechsel', 'Menü ⋯ mit „Mit nächster Übung im Wechsel“', 'Menü', 'src/routes/einheit/MoreSheet.svelte:80', 'Einzelübung mit folgender Einzelübung › ⋯');
	await page.getByRole('button', { name: /Mit nächster Übung im Wechsel/ }).click();
	await expect(page.locator('section.step .grptabs button')).toHaveCount(2);
	await page.waitForFunction(() => !document.body.style.overflow);
	await snap(page, ti, 'kraft-im-wechsel', 'Zwei Übungen im Wechsel (heute als Supersatz)', 'Zustand', PAGE, '⋯ › Mit nächster Übung im Wechsel');
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: 'Wechsel aufheben' }).waitFor();
	await snap(page, ti, 'menue-wechsel-aufheben', 'Menü ⋯ mit „Wechsel aufheben“', 'Menü', 'src/routes/einheit/MoreSheet.svelte:78', 'Übungen im Wechsel › ⋯');
	await page.getByRole('button', { name: 'Wechsel aufheben' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	// Seit der ruhigen Einheit steht der Blockhinweis im ⋯; als Zeile mit ⓘ am Kraft-Schritt nur, wenn die gezeigte Übung weggelassen ist
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: 'Heute weglassen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	await goToStep(page, 'Hyperextension'); // „Heute weglassen“ springt zur nächsten Übung
	const info = page.locator('section.step .bhinfo');
	await info.click();
	await page.locator('section.step .bhbub').waitFor();
	await snap(page, ti, 'kraft-hinweis-blase', 'Hinweis-Blase am Kraft-Schritt (Übung heute weggelassen)', 'Popup', 'src/routes/einheit/+page.svelte:2379', 'Kraft-Schritt › Heute weglassen › ⓘ');
});

test('Übergangs-Pause „Geschafft: … / Gleich: …“, Panel „Geschafft“, Speichern scheitert', async ({ page }, ti) => {
	const db = await begin(page);
	db.user.notify = { plan: [] };
	await page.goto('/?starten');
	const s = dialog(page, 'Einheit starten');
	await s.waitFor();
	await s.getByTestId('start-free').click();
	await page.getByTestId('free-empty').getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = dialog(page, 'Übungen hinzufügen');
	await picker.waitFor();
	for (const name of ['Beinpresse', 'Latzug']) {
		await picker.getByLabel('Übung suchen').fill(name);
		await picker.getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
	}
	await picker.getByRole('button', { name: /Übungen? hinzufügen$/ }).click();
	await page.waitForFunction(() => !document.body.style.overflow);
	/** Alle Sätze der aktuellen Übung erfassen. */
	const allSets = async (name, kg) => {
		const w = page.locator(`input[aria-label^="Gewicht ${name}"]`);
		if (await w.count()) await w.first().fill(String(kg));
		const it = page.locator('section.step .it', { hasText: name });
		for (let k = 0; k < 8 && (await it.locator('.set.next').count()); k++) {
			await it.locator('.set.next').first().click();
			await page.clock.runFor(500);
		}
	};
	await allSets('Beinpresse', 50);
	const rest = page.locator('.rest.show');
	await expect(rest.locator('.rdone')).toContainText('Geschafft');
	await snap(page, ti, 'pause-uebergang', 'Übergangs-Pause „Geschafft: … / Gleich: …“', 'Zustand', 'src/routes/einheit/+page.svelte:2866', 'letzter Satz einer Übung › Pause');
	await rest.getByRole('button', { name: /nächster Schritt|^Zu |^Weiter/ }).first().click().catch(() => {});
	if ((await page.locator('section.step h2').textContent()) !== 'Latzug') await goToStep(page, 'Latzug');
	await allSets('Latzug', 40);
	await page.clock.fastForward('05:00');
	await page.clock.runFor(1000);
	await expect(page.locator('.rest.show')).toHaveAttribute('data-mode', 'done');
	await snap(page, ti, 'panel-geschafft', 'Panel „Geschafft“ mit „Einheit beenden“ (alles erledigt)', 'Zustand', 'src/routes/einheit/+page.svelte:2852', 'letzter Schritt erledigt, Pause vorbei');
	await page.locator('.rest.show').getByRole('button', { name: 'Einheit beenden' }).click();
	await page.locator('.finbar').waitFor();
	// Speicher voll: das Ablegen in der Warteschlange scheitert
	await page.evaluate(() => {
		const orig = Storage.prototype.setItem;
		Storage.prototype.setItem = function (k, v) {
			if (k === 'tl-outbox') throw new DOMException('Speicher voll', 'QuotaExceededError');
			return orig.call(this, k, v);
		};
	});
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.locator('.saveerr').waitFor();
	await snap(page, ti, 'speichern-voll', 'Speichern scheitert (voller Speicher)', 'Hinweis', 'src/routes/einheit/+page.svelte:2833', 'Einheit speichern bei vollem Speicher');
});

// ── Pulsgurt (iPhone-App): Stub des nativen Moduls wie tests/e2e/hr.spec.js ────────────────────────────────────
// Gekoppelter Gurt in `tl-hr-device`, sendet alle 0,5 s „120“; die Einheit zeigt die Pille im Kopf, ein Tipp öffnet das Sheet.
async function fakeBelt(page) {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async () => {};
		localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10 ABCD1234' }));
		const listeners = { hr: [], status: [] };
		let startT = null;
		let iv = null;
		let cur = 'disconnected';
		const gen = () => {
			const t = [], bpm = [];
			for (let x = startT; startT && x <= Date.now(); x += 1000) { t.push(x); bpm.push(120); }
			return { t, bpm };
		};
		const emit = (st) => {
			cur = st;
			listeners.status.forEach((f) => f({ state: st, name: 'Polar H10' }));
			if (st === 'connected' && !iv) iv = setInterval(() => listeners.hr.forEach((f) => f({ bpm: 120, t: Date.now() })), 500);
			if (st !== 'connected') { clearInterval(iv); iv = null; }
		};
		window.__tlSystem = { openSettings: async () => {} };
		window.__tlHeartRate = {
			scan: async () => ({ devices: [{ id: 'H10-1', name: 'Polar H10 ABCD1234' }] }),
			connect: async () => emit('connected'),
			disconnect: async () => { clearInterval(iv); iv = null; },
			addListener: async (ev, f) => { listeners[ev].push(f); return { remove: () => { listeners[ev] = listeners[ev].filter((x) => x !== f); } }; },
			startRecording: async ({ resume }) => { if (!(resume && startT)) startT = Date.now(); },
			getSamples: async () => gen(),
			stopRecording: async () => { const r = gen(); startT = null; return r; },
			status: async () => ({ state: cur, recording: !!startT, count: 0 })
		};
	});
}

test('Pulsgurt: Puls vom Gurt im Kopf und Sheet „Pulsgurt“', async ({ page }, ti) => {
	await fakeBelt(page);
	await page.clock.install({ time: new Date(MONDAY) });
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 90 }; // Zone für die Farbe der Pille
	await login(page);
	await startRoutine(page);
	await page.locator('section.step').waitFor();
	const pill = page.locator('.bar .hrv');
	await expect(pill).toHaveText('120');
	await snap(page, ti, 'puls-vom-gurt', 'Puls vom Gurt (Pille im Kopf)', 'Hinweis', 'src/routes/einheit/+page.svelte:2318', 'iPhone-App mit gekoppeltem Pulsgurt › Einheit starten');
	await pill.click();
	const sheet = dialog(page, 'Pulsgurt');
	await expect(sheet).toContainText('Polar H10 ABCD1234');
	await snap(page, ti, 'sheet-pulsgurt', 'Pulsgurt (Status, Puls und Zone)', 'Sheet', 'src/lib/BeltStatus.svelte (einheit:3037)', 'Einheit mit Pulsgurt › Puls-Pille im Kopf');
});
