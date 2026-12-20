// Landkarte der App, Bereich „Verlauf und Körper“: Verlauf mit allen Segmenten und Sheets, Weiterleitungen,
// Einheit ansehen/bearbeiten/nachtragen, Körper, Sonstige Aktivität, Fortschrittsfotos. Mock-API wie tests/e2e.
// Lauf: npx playwright test -c playwright.atlas.config.js tests/atlas/verlauf-koerper.spec.js
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { shot as baseShot, still } from './shot.js';
import { loadSeed } from '../helpers/seed.js';
import { vaultPreset, vaultLogin, unlock, LEGACY_AT } from './states.js';

const BEREICH = 'verlauf-koerper';
const NOW = new Date('2026-12-17T17:00:00Z'); // Donnerstag 18:00 Wien; „Dein Jahr“ ab 15. 12.
const TODAY = '2026-12-17';
const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const PROFILE = { sex: 'm', birth_year: 1985, weight_kg: 84.2, height_cm: 182, goal_kg: 78 };
const WADE = { key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 };

test.describe.configure({ timeout: 120_000 });

const shot = (page, ti, o) => baseShot(page, ti, { bereich: BEREICH, ...o });
const ymdAdd = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dialog = (page, name) => page.getByRole('dialog', { name });

/** Zwei Krafteinheiten je Woche (Mo, Fr) seit Juli mit Sätzen, Ausdauer, Schulter und Anstrengung; diese Woche zügig. */
function history() {
	const list = [];
	let i = 0;
	for (let mon = '2026-07-06'; mon <= '2026-12-14'; mon = ymdAdd(mon, 7)) {
		for (const d of [mon, ymdAdd(mon, 4)]) {
			if (d > TODAY) continue;
			const last = d === '2026-12-14';
			const kg = 60 + Math.floor(i / 2) * 2.5;
			list.push({
				started: `${d} 16:00:00.000Z`, title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min: 55 + (i % 3) * 5,
				shoulder: [1, 2, 1, 3, 2, 0][i % 6], rpe: 6 + (i % 3), note: last ? 'Beinpresse lief gut, Schulter ruhig.' : '',
				plan_trace: last ? { v: 1, add: [{ id: 'add1', key: 'bbm', block: 'kraft', sets: 3, reps: '10-12', rest: 90 }] } : null,
				sets: [
					{ key: 'bp', kg, reps: 10, rpe: 2 }, { key: 'bp', kg, reps: 9, rpe: 1 },
					{ key: 'lz', kg: 40 + Math.floor(i / 3) * 2.5, reps: 12 }, { key: 'lz', kg: 40 + Math.floor(i / 3) * 2.5, reps: 11 },
					{ key: 'br', kg: 30 + Math.floor(i / 4) * 2.5, reps: 10 }
				],
				cardio: last
					? [{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 8, watts: 80 }, { phase: 'ausdauer', role: 'main', device: 'laufband_laufen', minutes: 20, speed_kmh: 10, incline_pct: 1 }]
					: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 25 + (i % 4) * 5, watts: 110 + i, level: 8 }]
			});
			i++;
		}
	}
	list.push({ started: '2026-12-09 07:00:00.000Z', title: 'Mittwoch · Ausdauer', template: 'own_mi', kind: 'ausdauer', duration_min: 45, shoulder: 1, rpe: 5, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 40, level: 9, spm: 140 }] });
	list.sort((a, b) => a.started.localeCompare(b.started));
	return presetSessions(list);
}

const ACTS = [
	{ id: 'act1', user: 'u1', client_id: 'c1', started: '2026-12-16T15:00:00.000Z', duration_min: 45, type: 'rad', intensity: 'anstrengend', km: 18, note: '' },
	{ id: 'act2', user: 'u1', client_id: 'c2', started: '2026-12-06T09:00:00.000Z', duration_min: 90, type: 'wandern', intensity: 'mittel', km: 8, note: 'Runde am See' }
];

function bodyLog({ today = true } = {}) {
	const out = [];
	for (let n = 60; n >= (today ? 0 : 1); n -= 1) {
		if (n % 2 && n > 10) continue;
		out.push({ date: ymdAdd(TODAY, -n), kg: Math.round((86.6 - 0.04 * (60 - n)) * 10) / 10, ...(n % 14 === 0 ? { waist: 96 - (60 - n) / 20, fat: 22 } : {}) });
	}
	return out;
}

async function setup(page, { preset = {}, user = {}, offline, time = NOW } = {}) {
	await page.clock.setFixedTime(time);
	const db = await mockApi(page, { preset: { ...presetRoutines(), ...preset }, ...(offline ? { offline } : {}) });
	Object.assign(db.user, user);
	await login(page);
	return db;
}
const full = () => ({ ...history(), activities: ACTS });
const withBody = { profile: PROFILE, body_log: bodyLog(), body_more: { v: 1, defs: [WADE], hide: [], log: [{ date: TODAY, v: { uwade01: 38 } }], goal: { kg: 78, start: 88.6, from: ymdAdd(TODAY, -60), seen: [] } } };

async function gotoVerlauf(page, q = '') {
	await page.goto(`/verlauf${q}`);
	await page.locator('main').waitFor();
}
async function openAcc(page, id) {
	const s = page.locator(`#${id} > summary`);
	await s.scrollIntoViewIfNeeded();
	await s.click();
	await still(page);
	await page.locator(`#${id}`).scrollIntoViewIfNeeded();
}

// ---------------- Verlauf ----------------

test('Verlauf Überblick: erster Blick, ganze Seite, Info-Blase, zügig-Sheet', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE } });
	await gotoVerlauf(page);
	await page.locator('section.now').waitFor();
	await shot(page, ti, { id: 'verlauf-ueberblick', titel: 'Verlauf · Überblick', art: 'Seite', route: '/verlauf', quelle: 'src/routes/verlauf/+page.svelte', ausloeser: 'Tab „Verlauf“' });
	await shot(page, ti, { id: 'verlauf-ueberblick-ganz', titel: 'Verlauf · Überblick (ganze Seite)', art: 'Seite', route: '/verlauf', quelle: 'src/routes/verlauf/+page.svelte', ausloeser: 'Tab „Verlauf“', full: true });
	const who = page.locator('p.wmore').getByRole('button');
	await who.scrollIntoViewIfNeeded();
	await who.click();
	await shot(page, ti, { id: 'verlauf-who-blase', titel: 'Info-Blase „Warum 150 min?“', art: 'Popup', route: '/verlauf', quelle: 'src/routes/verlauf/+page.svelte:570', ausloeser: 'Verlauf › Diese Woche › „Warum … min?“ ⓘ' });
	await who.click();
	const brisk = page.getByRole('button', { name: 'Warum: zügig doppelt' });
	await brisk.scrollIntoViewIfNeeded();
	await brisk.click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await shot(page, ti, { id: 'verlauf-zuegig-sheet', titel: 'Zügig zählt doppelt', art: 'Sheet', route: '/verlauf', quelle: 'src/lib/WhySheet.svelte (verlauf/+page.svelte:882)', ausloeser: 'Verlauf › Ausdauer-Kennzahl › „Warum: zügig doppelt“' });
});

test('Verlauf: Serie-Sheet, Meilensteine, Monatsaufgabe, Dein Jahr', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page);
	await page.getByTestId('streak-row').click();
	await expect(dialog(page, 'Serie pausieren')).toBeVisible();
	await shot(page, ti, { id: 'verlauf-serie-sheet', titel: 'Serie pausieren', art: 'Sheet', route: '/verlauf', quelle: 'src/lib/StreakSheet.svelte', ausloeser: 'Verlauf › Serie · n Wochen in Folge' });
	await page.keyboard.press('Escape');
	await expect(dialog(page, 'Serie pausieren')).toBeHidden();

	const miles = page.getByTestId('miles-row');
	await miles.scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'verlauf-erfolge-karte', titel: 'Karte Meilensteine, Monatsaufgabe, Dein Jahr', art: 'Zustand', route: '/verlauf', quelle: 'src/routes/verlauf/+page.svelte:600', ausloeser: 'Verlauf › nach unten scrollen' });
	await miles.click();
	await expect(dialog(page, 'Meilensteine')).toBeVisible();
	await shot(page, ti, { id: 'verlauf-meilensteine-sheet', titel: 'Meilensteine', art: 'Sheet', route: '/verlauf', quelle: 'src/lib/MilestoneSheet.svelte', ausloeser: 'Verlauf › Meilensteine · n von 25' });
	await page.keyboard.press('Escape');
	await expect(dialog(page, 'Meilensteine')).toBeHidden();

	const year = page.getByTestId('year-row');
	await year.scrollIntoViewIfNeeded();
	await year.click();
	await expect(dialog(page, 'Dein Jahr 2026')).toBeVisible();
	await page.waitForTimeout(1200);
	await shot(page, ti, { id: 'verlauf-jahr-sheet', titel: 'Dein Jahr 2026', art: 'Sheet', route: '/verlauf', quelle: 'src/lib/YearSheet.svelte', ausloeser: 'Verlauf › Dein Jahr 2026 ist da' });
	await page.keyboard.press('Escape');
	await expect(dialog(page, 'Dein Jahr 2026')).toBeHidden();

	const month = page.getByTestId('month-row');
	await month.scrollIntoViewIfNeeded();
	await month.click();
	const ms = page.getByRole('dialog', { name: /^Monatsaufgabe/ });
	await expect(ms).toBeVisible();
	await shot(page, ti, { id: 'verlauf-monat-sheet', titel: 'Monatsaufgabe wählen', art: 'Sheet', route: '/verlauf', quelle: 'src/lib/MonthSheet.svelte', ausloeser: 'Verlauf › Monatsaufgabe wählen' });
	await ms.locator('[data-task]').first().click();
	await ms.getByRole('button', { name: 'Übernehmen' }).click();
	await expect(page.locator('[data-undo-toast]')).toBeVisible();
	await shot(page, ti, { id: 'verlauf-monat-rueckgaengig', titel: 'Monatsaufgabe gewählt mit Rückgängig', art: 'Hinweis', route: '/verlauf', quelle: 'src/lib/UndoToast.svelte (verlauf/+page.svelte:887)', ausloeser: 'Monatsaufgabe › Aufgabe › Übernehmen' });
});

test('Verlauf: Deine Zahlen und Akkordeons aufgeklappt', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE } });
	await gotoVerlauf(page);
	const card = page.getByTestId('month-stats');
	await card.scrollIntoViewIfNeeded();
	await card.getByText('Mehr Zahlen').click();
	await still(page);
	await card.scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'verlauf-deine-zahlen', titel: 'Deine Zahlen · Mehr Zahlen offen', art: 'Akkordeon', route: '/verlauf#deine-zahlen', quelle: 'src/lib/MonthStatsCard.svelte', ausloeser: 'Verlauf › Deine Zahlen › Mehr Zahlen' });
	for (const [id, titel, line] of [['ausdauer', 'Ausdauer je Woche', 652], ['saetze', 'Sätze je Muskelgruppe', 656], ['trainingslast', 'Trainingslast', 672], ['kcal', 'Aktive kcal', 692], ['wochen', 'Wochen im Detail', 706]]) {
		await openAcc(page, id);
		const info = page.locator(`#${id} details.info > summary`);
		if (await info.count()) { await info.first().click(); await still(page); }
		await page.locator(`#${id}`).scrollIntoViewIfNeeded();
		await shot(page, ti, { id: `verlauf-acc-${id}`, titel: `${titel} (aufgeklappt${(await info.count()) ? ', mit Erklärung' : ''})`, art: 'Akkordeon', route: `/verlauf#${id}`, quelle: `src/routes/verlauf/+page.svelte:${line}`, ausloeser: `Verlauf › ${titel}` });
		await page.locator(`#${id} > summary`).click();
	}
});

test('Verlauf: Übungen, Übungsseite (Verlauf, Bestwerte)', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page, '?tab=uebung');
	await expect(page.getByText('Beinpresse').first()).toBeVisible();
	await shot(page, ti, { id: 'verlauf-uebungen', titel: 'Verlauf · Übungen', art: 'Seite', route: '/verlauf?tab=uebung', quelle: 'src/routes/verlauf/+page.svelte:736', ausloeser: 'Verlauf › Übungen' });
	await page.getByText('Beinpresse').first().click();
	const sh = page.getByRole('dialog').first();
	await expect(sh).toBeVisible();
	await page.waitForTimeout(400);
	await shot(page, ti, { id: 'verlauf-uebung-sheet-verlauf', titel: 'Übungsseite · Reiter Verlauf', art: 'Sheet', route: '/verlauf?tab=uebung&u=bp', quelle: 'src/lib/ExerciseSheet.svelte', ausloeser: 'Verlauf › Übungen › Beinpresse' });
	await sh.getByRole('tab', { name: 'Bestwerte' }).click();
	await shot(page, ti, { id: 'verlauf-uebung-sheet-bestwerte', titel: 'Übungsseite · Reiter Bestwerte', art: 'Sheet', route: '/verlauf?tab=uebung&u=bp', quelle: 'src/lib/ExerciseSheet.svelte', ausloeser: 'Verlauf › Übungen › Beinpresse › Bestwerte' });
});

test('Verlauf: Ausdauer mit Gerät, Bestwerte-Hilfe und Tabelle', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page, '?tab=ausdauer');
	await page.locator('main').getByRole('tabpanel').waitFor();
	await page.waitForTimeout(500);
	await shot(page, ti, { id: 'verlauf-ausdauer', titel: 'Verlauf · Ausdauer', art: 'Seite', route: '/verlauf?tab=ausdauer', quelle: 'src/routes/verlauf/+page.svelte:743', ausloeser: 'Verlauf › Ausdauer' });
	await shot(page, ti, { id: 'verlauf-ausdauer-ganz', titel: 'Verlauf · Ausdauer (ganze Seite)', art: 'Seite', route: '/verlauf?tab=ausdauer', quelle: 'src/routes/verlauf/+page.svelte:743', ausloeser: 'Verlauf › Ausdauer', full: true });
	const help = page.getByRole('button', { name: 'Wie zählen Bestwerte?' });
	if (await help.count()) {
		await help.scrollIntoViewIfNeeded();
		await help.click();
		await shot(page, ti, { id: 'verlauf-ausdauer-bestwerte-blase', titel: 'Info „Wie zählen Bestwerte?“', art: 'Popup', route: '/verlauf?tab=ausdauer', quelle: 'src/routes/verlauf/+page.svelte:810', ausloeser: 'Verlauf › Ausdauer › Bestwerte ⓘ' });
	}
	const table = page.locator('main details', { hasText: 'Werte als Tabelle' }).locator('summary');
	if (await table.count()) {
		await table.first().scrollIntoViewIfNeeded();
		await table.first().click();
		await still(page);
		await table.first().scrollIntoViewIfNeeded();
		await shot(page, ti, { id: 'verlauf-ausdauer-tabelle', titel: 'Ausdauer · Werte als Tabelle', art: 'Akkordeon', route: '/verlauf?tab=ausdauer', quelle: 'src/routes/verlauf/+page.svelte:825', ausloeser: 'Verlauf › Ausdauer › Werte als Tabelle' });
	}
	const dev = page.locator('main select').first();
	if (await dev.count()) {
		await dev.scrollIntoViewIfNeeded();
		await shot(page, ti, { id: 'verlauf-ausdauer-geraet', titel: 'Ausdauer · Gerät wählen (Auswahlfeld)', art: 'Menü', route: '/verlauf?tab=ausdauer', quelle: 'src/routes/verlauf/+page.svelte:745', ausloeser: 'Verlauf › Ausdauer › Gerät' });
	}
});

test('Verlauf: Schulter mit Tabelle', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page, '?tab=schulter');
	await page.waitForTimeout(500);
	await shot(page, ti, { id: 'verlauf-schulter', titel: 'Verlauf · Schulter', art: 'Seite', route: '/verlauf?tab=schulter', quelle: 'src/routes/verlauf/+page.svelte:843', ausloeser: 'Verlauf › Schulter' });
	const table = page.locator('main details', { hasText: 'Werte als Tabelle' }).locator('summary');
	await table.first().scrollIntoViewIfNeeded();
	await table.first().click();
	await still(page);
	await shot(page, ti, { id: 'verlauf-schulter-tabelle', titel: 'Schulter · Werte als Tabelle', art: 'Akkordeon', route: '/verlauf?tab=schulter', quelle: 'src/routes/verlauf/+page.svelte:860', ausloeser: 'Verlauf › Schulter › Werte als Tabelle' });
});

test('Verlauf: Einheiten-Liste mit Aktivitäten, Weiterleitungen', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page, '?tab=einheiten');
	await expect(page.getByRole('heading', { name: 'Dezember 2026' })).toBeVisible();
	await shot(page, ti, { id: 'verlauf-einheiten', titel: 'Verlauf · Einheiten', art: 'Seite', route: '/verlauf?tab=einheiten', quelle: 'src/lib/SessionList.svelte', ausloeser: 'Verlauf › Einheiten' });
	const fbtn = page.locator('button.fbtn');
	if (await fbtn.count()) {
		await fbtn.click();
		await expect(dialog(page, 'Routine wählen')).toBeVisible();
		await shot(page, ti, { id: 'verlauf-einheiten-filter', titel: 'Routine wählen (Filter)', art: 'Sheet', route: '/verlauf?tab=einheiten', quelle: 'src/lib/SessionList.svelte:291', ausloeser: 'Verlauf › Einheiten › Alle Routinen' });
		await page.keyboard.press('Escape');
		await expect(dialog(page, 'Routine wählen')).toBeHidden();
	}
	await page.getByRole('radiogroup', { name: 'Ansicht' }).getByRole('radio', { name: 'Kalender' }).click();
	await page.waitForTimeout(400);
	await shot(page, ti, { id: 'verlauf-einheiten-kalender', titel: 'Verlauf · Einheiten als Kalender', art: 'Zustand', route: '/verlauf?tab=einheiten', quelle: 'src/lib/SessionList.svelte:252', ausloeser: 'Verlauf › Einheiten › Kalender' });
	await page.getByRole('radiogroup', { name: 'Ansicht' }).getByRole('radio', { name: 'Liste' }).click();
	await page.goto('/auswertung');
	await expect(page).toHaveURL(/\/verlauf/);
	await page.locator('section.now').waitFor();
	await shot(page, ti, { id: 'weiterleitung-auswertung', titel: '/auswertung leitet zum Verlauf', art: 'Zustand', route: '/auswertung', quelle: 'src/routes/auswertung/+page.svelte', ausloeser: 'alter Link /auswertung (Wochenrückblick)' });
	await page.goto('/einheiten?geloescht');
	await expect(page).toHaveURL(/tab=einheiten/);
	await expect(page.getByRole('heading', { name: 'Dezember 2026' })).toBeVisible();
	await shot(page, ti, { id: 'weiterleitung-einheiten-geloescht', titel: '/einheiten?geloescht leitet zu Verlauf · Einheiten (mit Hinweis)', art: 'Hinweis', route: '/einheiten', quelle: 'src/routes/einheiten/+page.svelte', ausloeser: 'Einheit löschen › Weiterleitung' });
});

test('Verlauf leer: alle Segmente ohne Einheit', async ({ page }, ti) => {
	await page.clock.setFixedTime(NOW);
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await gotoVerlauf(page);
	await expect(page.locator('[data-empty]').first()).toBeVisible();
	await page.waitForTimeout(500);
	await shot(page, ti, { id: 'verlauf-leer', titel: 'Verlauf leer (Foto, „Einheit starten“)', art: 'Zustand', route: '/verlauf', quelle: 'src/routes/verlauf/+page.svelte:517 (StartEmpty)', ausloeser: 'neues Konto › Tab „Verlauf“' });
	for (const [tab, titel, line] of [['uebung', 'Übungen', 735], ['ausdauer', 'Ausdauer', 839], ['schulter', 'Schulter', 873], ['einheiten', 'Einheiten', 'SessionList']]) {
		await page.getByRole('tab', { name: titel }).click();
		await page.waitForTimeout(300);
		await shot(page, ti, { id: `verlauf-leer-${tab}`, titel: `Verlauf · ${titel} leer`, art: 'Zustand', route: `/verlauf?tab=${tab}`, quelle: typeof line === 'number' ? `src/routes/verlauf/+page.svelte:${line}` : 'src/lib/SessionList.svelte', ausloeser: `Verlauf › ${titel} (ohne Einheit)` });
	}
});

test('Verlauf ohne Netz', async ({ page }, ti) => {
	let off = false;
	await setup(page, { preset: full(), offline: () => off });
	await page.locator('nav a[href="/verlauf"]').first().hover();
	off = true;
	await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); dispatchEvent(new Event('offline')); });
	await page.locator('nav a[href="/verlauf"]').first().click();
	await page.waitForTimeout(800);
	await shot(page, ti, { id: 'verlauf-offline', titel: 'Verlauf ohne Netz', art: 'Zustand', route: '/verlauf', quelle: 'src/routes/verlauf/+page.svelte', ausloeser: 'Kein Netz › Tab „Verlauf“' });
	await page.getByRole('tab', { name: 'Einheiten' }).click();
	await page.waitForTimeout(500);
	await shot(page, ti, { id: 'verlauf-einheiten-offline', titel: 'Verlauf · Einheiten ohne Netz', art: 'Zustand', route: '/verlauf?tab=einheiten', quelle: 'src/lib/SessionList.svelte', ausloeser: 'Kein Netz › Verlauf › Einheiten' });
});

// ---------------- Einheit ansehen / bearbeiten / nachtragen ----------------

test('Einheit: Leseansicht, Schulter-Blase, In die Routine übernehmen', async ({ page }, ti) => {
	const db = await setup(page, { preset: full() });
	const id = db.sessions.at(-1).id;
	await gotoVerlauf(page, '?tab=einheiten');
	await page.goto(`/einheiten/bearbeiten?id=${id}`);
	await expect(page.getByTestId('session-view')).toBeVisible();
	await shot(page, ti, { id: 'einheit-ansicht', titel: 'Einheit (Leseansicht)', art: 'Seite', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:885', ausloeser: 'Verlauf › Einheiten › Einheit' });
	await shot(page, ti, { id: 'einheit-ansicht-ganz', titel: 'Einheit (Leseansicht, ganze Seite)', art: 'Seite', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:885', ausloeser: 'Verlauf › Einheiten › Einheit', full: true });
	await page.locator('.rvshoulder').getByRole('button').click();
	await shot(page, ti, { id: 'einheit-schulter-blase', titel: 'Info-Blase Schulter', art: 'Popup', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:892', ausloeser: 'Einheit › Schulter ⓘ' });
	await page.locator('.rvshoulder').getByRole('button').click();
	const take = page.getByTestId('anders-als-routine');
	await take.getByRole('button', { name: 'In die Routine übernehmen' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await shot(page, ti, { id: 'einheit-routine-uebernehmen', titel: 'In „…“ übernehmen', art: 'Sheet', route: '/einheiten/bearbeiten?id=…', quelle: 'src/lib/RoutineTakeSheet.svelte', ausloeser: 'Einheit › Anders als die Routine › In die Routine übernehmen' });
	await page.keyboard.press('Escape');
	await take.getByRole('button', { name: 'Als neue Routine speichern' }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await shot(page, ti, { id: 'einheit-routine-kopie', titel: 'Als neue Routine speichern', art: 'Sheet', route: '/einheiten/bearbeiten?id=…', quelle: 'src/lib/RoutineTakeSheet.svelte', ausloeser: 'Einheit › Anders als die Routine › Als neue Routine speichern' });
});

test('Einheit bearbeiten: Formular, Satz ändern, Tauschen, Übung hinzufügen, Gerätewerte, Teilen, Rückfragen', async ({ page }, ti) => {
	await page.addInitScript(() => { navigator.canShare = (d) => !!d?.files?.length; navigator.share = async () => {}; });
	const db = await setup(page, { preset: full(), user: { profile: PROFILE } });
	const id = db.sessions.at(-1).id;
	await gotoVerlauf(page, '?tab=einheiten');
	await page.goto(`/einheiten/bearbeiten?id=${id}`);
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await page.getByRole('heading', { level: 1, name: 'Einheit bearbeiten' }).waitFor();
	await shot(page, ti, { id: 'einheit-bearbeiten', titel: 'Einheit bearbeiten', art: 'Seite', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:942', ausloeser: 'Einheit › Bearbeiten' });
	await shot(page, ti, { id: 'einheit-bearbeiten-ganz', titel: 'Einheit bearbeiten (ganze Seite)', art: 'Seite', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:942', ausloeser: 'Einheit › Bearbeiten', full: true });

	await page.locator('section.card.ex[data-ex="bp"] .tile').first().click();
	await expect(page.getByRole('dialog', { name: /ändern$/ })).toBeVisible();
	await shot(page, ti, { id: 'einheit-satz-aendern', titel: 'Satz 1 ändern', art: 'Sheet', route: '/einheiten/bearbeiten?id=…', quelle: 'src/lib/SetDetailSheet.svelte', ausloeser: 'Einheit bearbeiten › Satzkachel' });
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	await page.getByRole('button', { name: /^Tauschen: Beinpresse/ }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'einheit-tauschen', titel: 'Übung tauschen (Picker)', art: 'Sheet', route: '/einheiten/bearbeiten?id=…', quelle: 'src/lib/ExercisePicker.svelte (bearbeiten:1199)', ausloeser: 'Einheit bearbeiten › Tauschen' });
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	const add = page.getByRole('button', { name: 'Übung hinzufügen' });
	await add.scrollIntoViewIfNeeded();
	await add.click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'einheit-uebung-hinzufuegen', titel: 'Übung hinzufügen (Picker)', art: 'Sheet', route: '/einheiten/bearbeiten?id=…', quelle: 'src/lib/ExercisePicker.svelte (bearbeiten:1186)', ausloeser: 'Einheit bearbeiten › Übung hinzufügen' });
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	const gw = page.locator('details.cdet > summary').last();
	await gw.scrollIntoViewIfNeeded();
	if (!(await page.locator('details.cdet').last().evaluate((d) => d.open))) await gw.click();
	await still(page);
	await page.locator('details.cdet').last().scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'einheit-geraetewerte', titel: 'Ausdauer-Teil mit Gerätewerten (offen)', art: 'Akkordeon', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1072', ausloeser: 'Einheit bearbeiten › Ausdauer › Gerätewerte' });
	const cardioSel = page.locator('section.card select').first();
	if (await cardioSel.count()) {
		await cardioSel.scrollIntoViewIfNeeded();
		await shot(page, ti, { id: 'einheit-geraet-auswahl', titel: 'Gerät als Auswahlfeld (natives Select)', art: 'Menü', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1058', ausloeser: 'Einheit bearbeiten › Ausdauer › Gerät' });
	}

	const ecalc = page.locator('details.ecalc > summary');
	if (await ecalc.count()) {
		await ecalc.scrollIntoViewIfNeeded();
		await ecalc.click();
		await still(page);
		await shot(page, ti, { id: 'einheit-energie-rechnung', titel: 'Energie · Wie wird gerechnet?', art: 'Akkordeon', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1132', ausloeser: 'Einheit bearbeiten › Energie › Wie wird gerechnet?' });
	}

	await page.getByRole('button', { name: 'Als Bild teilen' }).first().click();
	await expect(dialog(page, 'Teilen')).toBeVisible();
	await page.waitForTimeout(800);
	await shot(page, ti, { id: 'einheit-teilen', titel: 'Teilen', art: 'Sheet', route: '/einheiten/bearbeiten?id=…', quelle: 'src/lib/ShareSheet.svelte', ausloeser: 'Einheit bearbeiten › Als Bild teilen' });
	await page.keyboard.press('Escape');
	await expect(dialog(page, 'Teilen')).toBeHidden();

	await page.getByRole('button', { name: 'Einheit löschen' }).click();
	await expect(dialog(page, 'Einheit löschen?')).toBeVisible();
	await shot(page, ti, { id: 'einheit-loeschen-rueckfrage', titel: 'Einheit löschen?', art: 'Rückfrage', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1220', ausloeser: 'Einheit bearbeiten › Einheit löschen' });
	await dialog(page, 'Einheit löschen?').getByRole('button', { name: 'Abbrechen' }).click();
	await expect(dialog(page, 'Einheit löschen?')).toBeHidden();

	await page.getByLabel('Dauer (Minuten)').fill('70');
	await page.getByLabel('Dauer (Minuten)').scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'einheit-bearbeiten-geaendert', titel: 'Einheit bearbeiten mit Änderung (Teilen gesperrt)', art: 'Zustand', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1151', ausloeser: 'Einheit bearbeiten › Wert ändern' });
	await page.locator('.editbtns').getByRole('button', { name: 'Abbrechen' }).click();
	await expect(dialog(page, 'Änderungen verwerfen?')).toBeVisible();
	await shot(page, ti, { id: 'einheit-aenderungen-verwerfen', titel: 'Änderungen verwerfen?', art: 'Rückfrage', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1179', ausloeser: 'Einheit bearbeiten › Abbrechen (mit Änderung)' });
	await dialog(page, 'Änderungen verwerfen?').locator('[data-cancel]').click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await page.locator('header a').first().click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await shot(page, ti, { id: 'einheit-verlassen-rueckfrage', titel: 'Verlassen mit Änderungen (Rückfrage)', art: 'Rückfrage', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1178', ausloeser: 'Einheit bearbeiten › zurück (mit Änderung)' });
});

test('Einheit: Puls aus Apple Health und „Puls entfernen?“', async ({ page }, ti) => {
	const db = await setup(page, { preset: full() });
	Object.assign(db.sessions.at(-1), { hr_avg: 128, hr_max: 161, hr_source: 'health', hr_meta: { source: 'Apple Watch', samples: 900 } });
	const id = db.sessions.at(-1).id;
	await gotoVerlauf(page, '?tab=einheiten');
	await page.goto(`/einheiten/bearbeiten?id=${id}`);
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	const btn = page.getByRole('button', { name: 'Puls entfernen' });
	await expect(btn).toBeVisible({ timeout: 5000 });
	await btn.scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'einheit-puls', titel: 'Puls aus Apple Health', art: 'Zustand', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1089', ausloeser: 'Einheit mit importiertem Puls › Bearbeiten' });
	await btn.click();
	await expect(dialog(page, 'Puls entfernen?')).toBeVisible();
	await shot(page, ti, { id: 'einheit-puls-entfernen', titel: 'Puls entfernen?', art: 'Rückfrage', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1216', ausloeser: 'Einheit bearbeiten › Puls entfernen' });
});

test('Einheit: Erst speichern? (Profil ergänzen) und Entwurf gefunden', async ({ page }, ti) => {
	const db = await setup(page, { preset: full() });
	const id = db.sessions.at(-1).id;
	await gotoVerlauf(page, '?tab=einheiten');
	await page.goto(`/einheiten/bearbeiten?id=${id}`);
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await page.getByLabel('Dauer (Minuten)').fill('70');
	const prof = page.getByRole('button', { name: 'Ergänzen' });
	await prof.scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'einheit-energie-ohne-profil', titel: 'Energie ohne Körperprofil („Ergänzen“)', art: 'Zustand', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1118', ausloeser: 'Einheit bearbeiten › Energie (ohne Profil)' });
	await prof.click();
	await expect(dialog(page, 'Erst speichern?')).toBeVisible();
	await shot(page, ti, { id: 'einheit-erst-speichern', titel: 'Erst speichern?', art: 'Rückfrage', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1180', ausloeser: 'Einheit bearbeiten (mit Änderung) › Energie › Ergänzen' });
	await dialog(page, 'Erst speichern?').locator('[data-cancel]').click();
	await page.waitForTimeout(2000);
	await page.reload();
	await expect(page.locator('[data-draft]')).toBeVisible();
	await shot(page, ti, { id: 'einheit-entwurf', titel: 'Entwurf gefunden (Weiter bearbeiten / Änderungen verwerfen)', art: 'Hinweis', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:828', ausloeser: 'Einheit bearbeiten › Änderung › Seite neu laden' });
});

test('Einheit: Ladefehler (gelöscht)', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await page.goto('/einheiten/bearbeiten?id=gibtsnicht');
	await expect(page.locator('.errbox')).toBeVisible();
	await shot(page, ti, { id: 'einheit-ladefehler', titel: 'Einheit nicht gefunden (gelöscht)', art: 'Zustand', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:837', ausloeser: 'alter Link auf gelöschte Einheit' });
});

test('Nachtragen: Schritt 1, Fehler, Schritt 2, Nicht gemacht, Routine ändern', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page, '?tab=einheiten');
	await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	await shot(page, ti, { id: 'nachtragen-schritt-1', titel: 'Einheit nachtragen · Was hast du gemacht?', art: 'Seite', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:842', ausloeser: 'Verlauf › Nachtragen' });
	await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
	await shot(page, ti, { id: 'nachtragen-ohne-routine', titel: 'Nachtragen · Ohne Routine (Art wählen)', art: 'Zustand', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:858', ausloeser: 'Nachtragen › Routine: Ohne Routine' });
	await page.getByLabel('Dauer (Minuten)').fill('');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await shot(page, ti, { id: 'nachtragen-fehler', titel: 'Nachtragen · Feldfehler nach „Weiter“', art: 'Zustand', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:872', ausloeser: 'Nachtragen › Dauer leer › Weiter' });
	await page.getByRole('radiogroup', { name: 'Tag' }).getByRole('radio', { name: 'Gestern' }).click();
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByLabel('Dauer (Minuten)').fill('60');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('.routinesub')).toBeVisible();
	await shot(page, ti, { id: 'nachtragen-schritt-2', titel: 'Einheit nachtragen · Sätze', art: 'Seite', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:942', ausloeser: 'Nachtragen › Weiter' });
	await shot(page, ti, { id: 'nachtragen-schritt-2-ganz', titel: 'Einheit nachtragen · Sätze (ganze Seite)', art: 'Seite', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:942', ausloeser: 'Nachtragen › Weiter', full: true });
	const first = page.locator('section.ex').first();
	await first.locator('input').first().fill('70');
	await page.locator('section.ex').nth(1).getByRole('button', { name: 'Nicht gemacht' }).click();
	await expect(page.locator('[data-undo-toast]')).toBeVisible();
	await shot(page, ti, { id: 'nachtragen-nicht-gemacht', titel: 'Übung nicht gemacht mit Rückgängig', art: 'Hinweis', route: '/einheiten/bearbeiten?neu', quelle: 'src/lib/UndoToast.svelte (bearbeiten:1183)', ausloeser: 'Nachtragen › Nicht gemacht' });
	await page.getByRole('button', { name: 'Ändern: Routine' }).click();
	await expect(dialog(page, 'Eingaben verwerfen?')).toBeVisible();
	await shot(page, ti, { id: 'nachtragen-routine-aendern', titel: 'Eingaben verwerfen? (andere Routine)', art: 'Rückfrage', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1181', ausloeser: 'Nachtragen › Ändern: Routine (mit Eingaben)' });
});

// ---------------- Körper ----------------

test('Körper: erster Blick ohne heutigen Eintrag, Messwerte-Formular, Felder anpassen, Neuer Messwert, Feldfehler', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE, body_log: bodyLog({ today: false }), body_more: { v: 1, defs: [WADE], hide: ['fat'], log: [], goal: { kg: 78, start: 86.6, from: ymdAdd(TODAY, -60), seen: [84, 82] } } } });
	await page.locator('nav a[href="/koerper"]').first().click();
	await page.getByLabel('Gewicht in kg').waitFor();
	await shot(page, ti, { id: 'koerper', titel: 'Körper (ohne heutigen Eintrag)', art: 'Seite', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte', ausloeser: 'Tab „Körper“' });
	await shot(page, ti, { id: 'koerper-ganz', titel: 'Körper (ganze Seite)', art: 'Seite', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte', ausloeser: 'Tab „Körper“', full: true });
	await page.getByRole('button', { name: /Körperfett, Umfänge und mehr|Umfänge und mehr/ }).click();
	await still(page);
	await shot(page, ti, { id: 'koerper-weitere-felder', titel: 'Messwerte · weitere Felder offen', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:640', ausloeser: 'Körper › Körperfett, Umfänge und mehr' });
	const waist = page.getByRole('button', { name: 'So misst du die Taille' });
	if (await waist.count()) {
		await waist.click();
		await shot(page, ti, { id: 'koerper-taille-blase', titel: 'Info-Blase „So misst du die Taille“', art: 'Popup', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:672', ausloeser: 'Körper › Taille ⓘ' });
		await waist.click();
	}
	const adapt = page.getByRole('button', { name: 'Felder anpassen' });
	if (await adapt.count()) {
		await adapt.click();
		await shot(page, ti, { id: 'koerper-felder-anpassen', titel: 'Messwerte · Felder anpassen', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte', ausloeser: 'Körper › Felder anpassen' });
		const hid = page.locator('details.hiddenm > summary');
		if (await hid.count()) {
			await hid.click();
			await still(page);
			await page.locator('details.hiddenm').scrollIntoViewIfNeeded();
			await shot(page, ti, { id: 'koerper-ausgeblendete', titel: 'Ausgeblendete Messwerte (aufgeklappt)', art: 'Akkordeon', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:692', ausloeser: 'Körper › Felder anpassen › Ausgeblendete Messwerte' });
		}
		const madd = page.getByRole('button', { name: 'Messwert hinzufügen' });
		await madd.scrollIntoViewIfNeeded();
		await madd.click();
		await expect(dialog(page, 'Neuer Messwert')).toBeVisible();
		await shot(page, ti, { id: 'koerper-neuer-messwert', titel: 'Neuer Messwert', art: 'Sheet', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:983', ausloeser: 'Körper › Messwert hinzufügen' });
		await page.keyboard.press('Escape');
		await expect(dialog(page, 'Neuer Messwert')).toBeHidden();
		await page.getByRole('button', { name: 'Fertig' }).first().click();
	}
	await page.getByLabel('Gewicht in kg').fill('8');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await page.getByLabel('Gewicht in kg').scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'koerper-feldfehler', titel: 'Messwerte · Feldfehler nach „Eintragen“', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:650', ausloeser: 'Körper › ungültiges Gewicht › Eintragen' });
});

test('Körper mit heutigem Eintrag: Ziel-Karte, Akkordeons, Sheets', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: withBody });
	await page.locator('nav a[href="/koerper"]').first().click();
	await page.locator('.todayrow').waitFor();
	await page.waitForTimeout(1500);
	await shot(page, ti, { id: 'koerper-heute-eingetragen', titel: 'Körper (heute eingetragen, Ziel-Karte, Zwischenziel erreicht)', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:720', ausloeser: 'Tab „Körper“ nach dem Eintrag' });
	await shot(page, ti, { id: 'koerper-heute-ganz', titel: 'Körper (heute eingetragen, ganze Seite)', art: 'Seite', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte', ausloeser: 'Tab „Körper“', full: true });

	await page.getByRole('button', { name: 'Ändern: Größe und Ziel' }).click();
	await expect(dialog(page, 'Größe und Ziel')).toBeVisible();
	await shot(page, ti, { id: 'koerper-groesse-ziel', titel: 'Größe und Ziel', art: 'Sheet', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:1014', ausloeser: 'Körper › Ziel-Karte › Ändern' });
	await page.keyboard.press('Escape');
	await expect(dialog(page, 'Größe und Ziel')).toBeHidden();

	await page.getByRole('button', { name: 'Ändern: heutiger Eintrag' }).click();
	await still(page);
	await shot(page, ti, { id: 'koerper-heute-aendern', titel: 'Heutigen Eintrag ändern (Formular)', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte', ausloeser: 'Körper › Heute … › Ändern' });
	await page.getByRole('button', { name: 'Abbrechen' }).first().click();

	for (const [id, titel, line] of [['weitere-werte', 'Weitere Werte', 755], ['zwischenziele', 'Zwischenziele', 826], ['eintraege', 'Einträge', 863], ['energie', 'Energie und Eiweiß', 909]]) {
		if (!(await page.locator(`#${id}`).count())) continue;
		await openAcc(page, id);
		await shot(page, ti, { id: `koerper-acc-${id}`, titel: `${titel} (aufgeklappt)`, art: 'Akkordeon', route: `/koerper#${id}`, quelle: `src/routes/koerper/+page.svelte:${line}`, ausloeser: `Körper › ${titel}` });
		if (id === 'weitere-werte') {
			const bmi = page.getByRole('button', { name: 'Warum: BMI' });
			await bmi.click();
			await shot(page, ti, { id: 'koerper-bmi-blase', titel: 'Info-Blase BMI', art: 'Popup', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:759', ausloeser: 'Körper › Weitere Werte › BMI ⓘ' });
			await bmi.click();
		}
		if (id === 'zwischenziele') {
			const more = page.locator('#zwischenziele details > summary');
			if (await more.count()) {
				await more.first().click();
				await still(page);
				await shot(page, ti, { id: 'koerper-weitere-zwischenziele', titel: 'Weitere Zwischenziele (aufgeklappt)', art: 'Akkordeon', route: '/koerper#zwischenziele', quelle: 'src/routes/koerper/+page.svelte:838', ausloeser: 'Körper › Zwischenziele › Weitere Zwischenziele' });
			}
		}
		if (id === 'eintraege') {
			await page.locator('#eintraege .list button, #eintraege .list li').first().click();
			const ed = page.getByRole('dialog');
			await expect(ed).toBeVisible();
			await shot(page, ti, { id: 'koerper-eintrag-bearbeiten', titel: 'Eintrag bearbeiten (Tag)', art: 'Sheet', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:956', ausloeser: 'Körper › Einträge › Eintrag' });
			await ed.getByRole('button', { name: 'Eintrag löschen' }).click();
			await shot(page, ti, { id: 'koerper-eintrag-loeschen', titel: 'Wirklich löschen? (im Sheet)', art: 'Rückfrage', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:971', ausloeser: 'Körper › Einträge › Eintrag › Eintrag löschen' });
			await page.keyboard.press('Escape');
			await expect(page.getByRole('dialog')).toBeHidden();
		}
	}
	const range = page.getByRole('radiogroup', { name: 'Zeitraum' });
	if (await range.count()) {
		await range.scrollIntoViewIfNeeded();
		await range.getByRole('radio').first().click();
		await shot(page, ti, { id: 'koerper-entwicklung', titel: 'Entwicklung mit Zeitraum und Wert-Auswahl', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:801', ausloeser: 'Körper › Entwicklung' });
	}
	const act = page.getByRole('button', { name: 'Sonstige Aktivitäten' });
	if (await act.count()) {
		await act.scrollIntoViewIfNeeded();
		await act.click();
		await shot(page, ti, { id: 'koerper-aktivitaeten-blase', titel: 'Info-Blase Sonstige Aktivitäten', art: 'Popup', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:882', ausloeser: 'Körper › Sonstige Aktivitäten ⓘ' });
		await act.click();
	}
	const how = page.locator('main > details.info > summary, details.info > summary', { hasText: 'Wie wird gerechnet?' }).last();
	await how.scrollIntoViewIfNeeded();
	await how.click();
	await still(page);
	await how.scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'koerper-wie-gerechnet', titel: 'Körper · Wie wird gerechnet?', art: 'Akkordeon', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:937', ausloeser: 'Körper › Wie wird gerechnet?' });
});

test('Körper leer (ohne Einträge und Ziel)', async ({ page }, ti) => {
	await setup(page, {});
	await page.locator('nav a[href="/koerper"]').first().click();
	await page.getByLabel('Gewicht in kg').waitFor();
	await shot(page, ti, { id: 'koerper-leer', titel: 'Körper leer', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte', ausloeser: 'neues Konto › Tab „Körper“', full: true });
	const goal = page.locator('.tl-kpi-cell', { hasText: 'Ziel festlegen' });
	if (await goal.count()) {
		await goal.click();
		await expect(dialog(page, 'Größe und Ziel')).toBeVisible();
		await shot(page, ti, { id: 'koerper-ziel-festlegen', titel: 'Größe und Ziel (leer)', art: 'Sheet', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:1014', ausloeser: 'Körper › Ziel festlegen' });
	}
});

test('Körper gesperrt und Verlauf „Aktive kcal“ gesperrt', async ({ page }, ti) => {
	const blob = (f) => VEC.fields.find((x) => x.field === f).blob;
	const p = presetRoutines();
	await setup(page, { preset: { ...full(), templates: p.templates.map((t) => ({ ...t, user: VEC.uid })) }, user: { id: VEC.uid, e2e_on: true, crypt: VEC.crypt, enc_profile: blob('profile'), enc_body_log: blob('body_log') } });
	await page.goto('/koerper');
	const locked = page.locator('.tl-locked');
	await expect(locked.first()).toBeVisible();
	await shot(page, ti, { id: 'koerper-gesperrt', titel: 'Körper gesperrt (verschlüsselt, Entsperren)', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:628 (LockedNote)', ausloeser: 'verschlüsseltes Konto auf neuem Gerät › Körper' });
	await page.goto('/verlauf');
	await page.locator('#kcal > summary').scrollIntoViewIfNeeded();
	await openAcc(page, 'kcal');
	await shot(page, ti, { id: 'verlauf-kcal-gesperrt', titel: 'Aktive kcal · auf diesem Gerät gesperrt', art: 'Zustand', route: '/verlauf#kcal', quelle: 'src/routes/verlauf/+page.svelte:697', ausloeser: 'verschlüsseltes Konto › Verlauf › Aktive kcal' });
});

// ---------------- Sonstige Aktivität ----------------

test('Aktivität eintragen: leer, Fehler, ausgefüllt, WHO-Blase, Rechnung, Verwerfen', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE } });
	await page.goto('/koerper');
	await page.getByTestId('body-actions').getByRole('link', { name: 'Aktivität eintragen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität eintragen' })).toBeVisible();
	await shot(page, ti, { id: 'aktivitaet-neu', titel: 'Aktivität eintragen', art: 'Seite', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte', ausloeser: 'Körper › Aktivität eintragen' });
	await page.getByLabel('Dauer (Minuten)').fill('');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await shot(page, ti, { id: 'aktivitaet-fehler', titel: 'Aktivität · Fehler nach „Speichern“', art: 'Zustand', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte', ausloeser: 'Aktivität eintragen › Dauer leer › Speichern' });
	await page.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByLabel('Dauer (Minuten)').fill('45');
	await page.getByLabel(/Strecke/).fill('22');
	const intens = page.locator('.aint [role=radio]').last();
	await intens.click();
	await still(page);
	await shot(page, ti, { id: 'aktivitaet-ausgefuellt', titel: 'Aktivität ausgefüllt (anstrengend, zählt doppelt)', art: 'Zustand', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:249', ausloeser: 'Aktivität eintragen › Art, Strecke, Anstrengung' });
	await shot(page, ti, { id: 'aktivitaet-ausgefuellt-ganz', titel: 'Aktivität ausgefüllt (ganze Seite)', art: 'Seite', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte', ausloeser: 'Aktivität eintragen', full: true });
	const who = page.getByRole('button', { name: 'Warum: Ausdauer' });
	if (await who.count()) {
		await who.scrollIntoViewIfNeeded();
		await who.click();
		await shot(page, ti, { id: 'aktivitaet-who-blase', titel: 'Info-Blase „Warum: Ausdauer“', art: 'Popup', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:255', ausloeser: 'Aktivität › WHO-Zeile ⓘ' });
		await who.click();
	}
	const how = page.locator('details.info > summary', { hasText: 'Wie wird gerechnet?' });
	await how.scrollIntoViewIfNeeded();
	await how.click();
	await still(page);
	await how.scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'aktivitaet-wie-gerechnet', titel: 'Aktivität · Wie wird gerechnet?', art: 'Akkordeon', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:274', ausloeser: 'Aktivität › Wie wird gerechnet?' });
	await page.locator('header a').first().click();
	await expect(dialog(page, 'Eingaben verwerfen?')).toBeVisible();
	await shot(page, ti, { id: 'aktivitaet-verwerfen', titel: 'Eingaben verwerfen?', art: 'Rückfrage', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:296', ausloeser: 'Aktivität eintragen › Zurück (mit Eingaben)' });
});

test('Aktivität bearbeiten, löschen, Ladefehler', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE } });
	await gotoVerlauf(page, '?tab=einheiten');
	await page.goto('/koerper/aktivitaet?id=act2');
	await expect(page.getByRole('button', { name: 'Speichern' }).or(page.getByRole('button', { name: /Aktivität löschen/ })).first()).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'aktivitaet-bearbeiten', titel: 'Aktivität bearbeiten', art: 'Seite', route: '/koerper/aktivitaet?id=…', quelle: 'src/routes/koerper/aktivitaet/+page.svelte', ausloeser: 'Verlauf › Einheiten › Aktivität' });
	const del = page.getByRole('button', { name: /löschen/i }).first();
	await del.scrollIntoViewIfNeeded();
	await del.click();
	await expect(dialog(page, 'Aktivität löschen?')).toBeVisible();
	await shot(page, ti, { id: 'aktivitaet-loeschen', titel: 'Aktivität löschen?', art: 'Rückfrage', route: '/koerper/aktivitaet?id=…', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:295', ausloeser: 'Aktivität bearbeiten › Löschen' });
	await page.goto('/koerper/aktivitaet?id=gibtsnicht');
	await expect(page.locator('.loaderr')).toBeVisible();
	await shot(page, ti, { id: 'aktivitaet-ladefehler', titel: 'Aktivität nicht gefunden', art: 'Zustand', route: '/koerper/aktivitaet?id=…', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:204', ausloeser: 'alter Link auf gelöschte Aktivität' });
});

// ---------------- Fortschrittsfotos ----------------

const canvasJpeg = (page, w, h, hue) => page.evaluate(async ([w, h, hue]) => {
	const c = new OffscreenCanvas(w, h);
	const x = c.getContext('2d');
	const g = x.createLinearGradient(0, 0, w, h);
	g.addColorStop(0, `hsl(${hue} 40% 75%)`);
	g.addColorStop(1, `hsl(${hue} 30% 25%)`);
	x.fillStyle = g;
	x.fillRect(0, 0, w, h);
	const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 })).arrayBuffer());
	let s = '';
	for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
	return btoa(s);
}, [w, h, hue]).then((b) => Buffer.from(b, 'base64'));

async function presetPhotos(page, db, list, extra = {}) {
	for (const [i, p] of list.entries()) {
		const bytes = await canvasJpeg(page, 360, 480, 200 + i * 25);
		const id = `photo${String(i + 1).padStart(10, '0')}`;
		const rec = { id, collectionId: 'pbc_body_photos', collectionName: 'body_photos', user: db.user.id, client_id: `c${i}`, pose: 'vorne', width: 1200, height: 1600, file: `foto_${id}.jpg`, thumb: `vorschau_${id}.jpg`, enc: null, created: `${p.date} 10:00:00.000Z`, ...extra, ...p };
		db.photos.push(rec);
		db.photoFiles[rec.file] = bytes;
		db.photoFiles[rec.thumb] = bytes;
	}
}

test('Fotos leer und Foto speichern', async ({ page }, ti) => {
	await setup(page, {});
	await page.goto('/koerper/fotos');
	await expect(page.getByRole('button', { name: 'Foto hinzufügen' }).first()).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'fotos-leer', titel: 'Fotos leer', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:553', ausloeser: 'Körper › Fortschrittsfotos (noch keine)' });
	const how = page.locator('details.info > summary');
	await how.click();
	await still(page);
	await shot(page, ti, { id: 'fotos-wie-gespeichert', titel: 'Wie werden Fotos gespeichert?', art: 'Akkordeon', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:650', ausloeser: 'Fotos › Wie werden Fotos gespeichert?' });
	const buffer = await canvasJpeg(page, 900, 1200, 210);
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: 'Foto hinzufügen' }).first().click();
	await (await chooser).setFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer });
	await expect(dialog(page, 'Foto speichern')).toBeVisible();
	await page.waitForTimeout(600);
	await shot(page, ti, { id: 'fotos-speichern-sheet', titel: 'Foto speichern', art: 'Sheet', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:657', ausloeser: 'Fotos › Foto hinzufügen › Bild wählen' });
});

test('Fotos: Raster, Detail, Ändern, Löschen, Rückgängig, Vergleich', async ({ page }, ti) => {
	const db = await setup(page, {});
	await presetPhotos(page, db, [{ date: '2026-09-01' }, { date: '2026-10-01' }, { date: '2026-11-01' }, { date: '2026-12-01' }, { date: '2026-11-15', pose: 'seite' }]);
	await page.goto('/koerper');
	await page.getByTestId('photos-link').scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'koerper-fotos-zeile', titel: 'Körper · Zeile Fortschrittsfotos', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:899', ausloeser: 'Körper › nach unten scrollen' });
	await page.getByTestId('photos-link').click();
	const tiles = page.locator('ul.grid:not(.pickgrid) .tile:not(.add)');
	await expect(tiles).toHaveCount(4);
	await expect(tiles.first().locator('img')).toBeVisible();
	await page.waitForTimeout(400);
	await shot(page, ti, { id: 'fotos-raster', titel: 'Fotos · Raster (Vorne)', art: 'Seite', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte', ausloeser: 'Körper › Fortschrittsfotos' });
	await tiles.first().click();
	const det = dialog(page, 'Foto');
	await expect(det).toBeVisible();
	await page.waitForTimeout(600);
	await shot(page, ti, { id: 'fotos-detail', titel: 'Foto (Detail)', art: 'Sheet', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:682', ausloeser: 'Fotos › Kachel' });
	await det.getByRole('button', { name: 'Ändern' }).click();
	await expect(dialog(page, 'Datum und Ansicht')).toBeVisible();
	await shot(page, ti, { id: 'fotos-aendern', titel: 'Datum und Ansicht', art: 'Sheet', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:695', ausloeser: 'Fotos › Kachel › Ändern' });
	await dialog(page, 'Datum und Ansicht').getByRole('button', { name: 'Zurück', exact: true }).click();
	await dialog(page, 'Foto').getByRole('button', { name: 'Löschen' }).click();
	await expect(dialog(page, 'Foto löschen?')).toBeVisible();
	await shot(page, ti, { id: 'fotos-loeschen', titel: 'Foto löschen?', art: 'Rückfrage', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:705', ausloeser: 'Fotos › Kachel › Löschen' });
	await dialog(page, 'Foto löschen?').getByRole('button', { name: 'Foto löschen' }).click();
	await expect(page.locator('[data-undo-toast]')).toBeVisible();
	await shot(page, ti, { id: 'fotos-geloescht-rueckgaengig', titel: 'Foto gelöscht mit Rückgängig', art: 'Hinweis', route: '/koerper/fotos', quelle: 'src/lib/UndoToast.svelte (fotos:655)', ausloeser: 'Foto löschen › Foto löschen' });
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await page.getByRole('radiogroup', { name: 'Darstellung' }).getByRole('radio', { name: 'Vergleich' }).click();
	await page.waitForTimeout(800);
	await shot(page, ti, { id: 'fotos-vergleich', titel: 'Fotos · Vergleich', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:581', ausloeser: 'Fotos › Vergleich' });
	await shot(page, ti, { id: 'fotos-vergleich-ganz', titel: 'Fotos · Vergleich (ganze Seite, Alle Fotos sichern)', art: 'Seite', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte', ausloeser: 'Fotos › Vergleich', full: true });
	await page.getByRole('radiogroup', { name: 'Ansicht' }).getByRole('radio', { name: 'Seite' }).click();
	await page.waitForTimeout(400);
	await shot(page, ti, { id: 'fotos-vergleich-ein-foto', titel: 'Vergleich mit nur einem Foto (Ansicht Seite)', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:586', ausloeser: 'Fotos › Vergleich › Seite' });
});

test('Fotos gesperrt (verschlüsselt, Gerät ohne Schlüssel)', async ({ page }, ti) => {
	const p = presetRoutines();
	const db = await setup(page, { preset: { templates: p.templates.map((t) => ({ ...t, user: VEC.uid })) }, user: { id: VEC.uid, e2e_on: true, crypt: VEC.crypt } });
	await presetPhotos(page, db, [{ date: '2026-11-01' }, { date: '2026-12-01' }], { enc: { v: 1, kid: VEC.crypt.kid, wk: 'AAAA' } });
	await page.goto('/koerper/fotos');
	await page.waitForTimeout(1200);
	await shot(page, ti, { id: 'fotos-gesperrt', titel: 'Fotos gesperrt (Schloss, Entsperren)', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:537', ausloeser: 'verschlüsseltes Konto auf neuem Gerät › Fotos' });
});

// ---------------- Gegenprüfung 19. 12. 2026 und weitere Zustände ----------------
// Die Uhr steht (setFixedTime): Hinweise mit Frist (UndoToast) bleiben stehen, bis die nächste Handlung sie ablöst.
const toastShot = async (page, ti, o) => {
	await page.locator('[data-undo-toast]').waitFor();
	await shot(page, ti, o);
};

test('Gegenprüfung: Verlauf – Trainingslast, Soll, Monatsaufgabe, Meilensteine, Ziel/geschätzt', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE } });
	await gotoVerlauf(page);
	for (const [acc, sum, id, titel, line] of [['trainingslast', 'Was ist Trainingslast?', 'verlauf-trainingslast-erklaerung', 'Verlauf: „Was ist Trainingslast?“', 686], ['wochen', 'Wie wird das Soll berechnet?', 'verlauf-soll-erklaerung', 'Verlauf: „Wie wird das Soll berechnet?“', 722]]) {
		await openAcc(page, acc);
		const s = page.locator(`#${acc} details.info > summary`, { hasText: sum }).first();
		await s.scrollIntoViewIfNeeded();
		await s.click();
		await still(page);
		await s.evaluate((e) => e.parentElement.scrollIntoView({ block: 'center' }));
		await shot(page, ti, { id, titel, art: 'Akkordeon', route: `/verlauf#${acc}`, quelle: `src/routes/verlauf/+page.svelte:${line}`, ausloeser: `Verlauf › ${sum}` });
		await page.locator(`#${acc} > summary`).click();
	}
	const month = page.getByTestId('month-row');
	await month.scrollIntoViewIfNeeded();
	await month.click();
	const ms = page.getByRole('dialog', { name: /^Monatsaufgabe/ });
	await expect(ms).toBeVisible();
	await ms.getByRole('button', { name: 'Info: Woher kommen die Zahlen?' }).click();
	await ms.locator('#month-why').waitFor();
	await shot(page, ti, { id: 'verlauf-monat-woher', titel: 'Monatsaufgabe: „Woher kommen die Zahlen?“', art: 'Popup', route: '/verlauf', quelle: 'src/lib/MonthSheet.svelte', ausloeser: 'Verlauf › Monatsaufgabe › Info' });
	await ms.getByRole('button', { name: 'Info: Woher kommen die Zahlen?' }).click();
	await page.keyboard.press('Escape');
	await expect(ms).toBeHidden();
	const miles = page.getByTestId('miles-row');
	await miles.scrollIntoViewIfNeeded();
	await miles.click();
	const md = dialog(page, 'Meilensteine');
	await expect(md).toBeVisible();
	await md.getByRole('button', { name: 'Warum: Meilensteine' }).click();
	await md.locator('.tl-bubble').waitFor();
	await shot(page, ti, { id: 'verlauf-meilensteine-warum', titel: 'Meilensteine: „Warum: Meilensteine“', art: 'Popup', route: '/verlauf', quelle: 'src/lib/MilestoneSheet.svelte', ausloeser: 'Verlauf › Meilensteine › Info' });
	await page.keyboard.press('Escape');
	await gotoVerlauf(page, '?tab=ausdauer');
	const jb = page.getByTestId('cardio-journey').getByRole('button', { name: /^Warum: / }).first();
	if (await jb.count()) {
		await jb.scrollIntoViewIfNeeded();
		await jb.click();
		await page.locator('.jb').first().waitFor();
		await page.locator('.jb').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
		await shot(page, ti, { id: 'verlauf-ausdauer-ziel-warum', titel: 'Info „Warum: … Ziel/geschätzt“ (Von Anfang bis heute)', art: 'Popup', route: '/verlauf?tab=ausdauer', quelle: 'src/routes/verlauf/+page.svelte:762', ausloeser: 'Verlauf › Ausdauer › Von Anfang bis heute › ⓘ' });
	}
});

test('Verlauf: Aktive kcal ohne Körperprofil', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page);
	await openAcc(page, 'kcal');
	await shot(page, ti, { id: 'verlauf-kcal-ohne-profil', titel: 'Aktive kcal ohne Körperprofil („Profil ausfüllen“)', art: 'Zustand', route: '/verlauf#kcal', quelle: 'src/routes/verlauf/+page.svelte:692', ausloeser: 'Verlauf › Aktive kcal (ohne Profil)' });
});

test('Gegenprüfung: Einheit bearbeiten – Teilen-Info, Getauscht, Ausdauer-Teil gelöscht, gespeichert, verworfen', async ({ page }, ti) => {
	await page.addInitScript(() => { navigator.canShare = (d) => !!d?.files?.length; navigator.share = async () => {}; });
	const db = await setup(page, { preset: full(), user: { profile: PROFILE } });
	const id = db.sessions.at(-1).id;
	const R = '/einheiten/bearbeiten?id=…';
	const Q = 'src/routes/einheiten/bearbeiten/+page.svelte';
	await gotoVerlauf(page, '?tab=einheiten');
	await page.goto(`/einheiten/bearbeiten?id=${id}`);
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await page.getByRole('heading', { level: 1, name: 'Einheit bearbeiten' }).waitFor();
	await page.getByRole('button', { name: 'Als Bild teilen' }).first().click();
	const sh = dialog(page, 'Teilen');
	await expect(sh).toBeVisible();
	await page.waitForTimeout(600);
	await sh.getByRole('button', { name: 'Info: Wo entsteht das Bild?' }).click();
	await sh.locator('#share-where').waitFor();
	await sh.locator('#share-where').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { id: 'einheit-teilen-wo', titel: 'Teilen: „Wo entsteht das Bild?“', art: 'Popup', route: R, quelle: 'src/lib/ShareSheet.svelte', ausloeser: 'Einheit › Als Bild teilen › Info' });
	await sh.getByRole('button', { name: 'Info: Wo entsteht das Bild?' }).click();
	await page.keyboard.press('Escape');
	await expect(sh).toBeHidden();
	await page.getByRole('button', { name: /^Tauschen: Latzug/ }).click();
	const picker = page.getByRole('dialog').last();
	await picker.getByRole('searchbox').fill('Bankdrücken');
	await picker.getByRole('button', { name: /^Bankdrücken \(Langhantel\)/ }).first().click();
	await toastShot(page, ti, { id: 'einheit-getauscht', titel: 'Bearbeiten: „Getauscht: …“ mit Rückgängig', art: 'Hinweis', route: R, quelle: `${Q}:271`, ausloeser: 'Einheit bearbeiten › Tauschen › Übung' });
	const rm = page.getByRole('button', { name: /^Ausdauer-Eintrag \d+ löschen$/ }).last();
	await rm.scrollIntoViewIfNeeded();
	await rm.click();
	await toastShot(page, ti, { id: 'einheit-ausdauer-geloescht', titel: 'Bearbeiten: „Ausdauer-Teil gelöscht“ mit Rückgängig', art: 'Hinweis', route: R, quelle: `${Q}:514`, ausloeser: 'Einheit bearbeiten › Ausdauer-Eintrag löschen' });
	await page.getByRole('button', { name: /^Speichern|Änderungen speichern/ }).first().click();
	await page.getByText('Änderungen gespeichert.').waitFor();
	await shot(page, ti, { id: 'einheit-gespeichert', titel: 'Hinweis „Änderungen gespeichert.“', art: 'Hinweis', route: R, quelle: `${Q}:651`, ausloeser: 'Einheit bearbeiten › Speichern' });
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await page.getByLabel('Dauer (Minuten)').fill('71');
	await page.waitForTimeout(1500);
	await page.reload();
	await page.locator('[data-draft]').waitFor();
	await page.locator('[data-draft]').getByRole('button', { name: 'Änderungen verwerfen' }).click();
	await toastShot(page, ti, { id: 'einheit-aenderungen-verworfen', titel: 'Bearbeiten: „Änderungen verworfen.“ mit Rückgängig', art: 'Hinweis', route: R, quelle: `${Q}:188`, ausloeser: 'Entwurf gefunden › Änderungen verwerfen' });
});

test('Gegenprüfung: Nachtragen – „wie geplant“ und „Einheit nachgetragen.“', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	const R = '/einheiten/bearbeiten?neu';
	const Q = 'src/routes/einheiten/bearbeiten/+page.svelte';
	await gotoVerlauf(page, '?tab=einheiten');
	await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
	await page.getByRole('radiogroup', { name: 'Tag' }).getByRole('radio', { name: 'Gestern' }).click();
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByLabel('Dauer (Minuten)').fill('60');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('.routinesub')).toBeVisible();
	const wp = page.getByRole('button', { name: /^Wie geplant: / }).first();
	await wp.scrollIntoViewIfNeeded();
	await wp.click();
	await toastShot(page, ti, { id: 'nachtragen-wie-geplant', titel: 'Bearbeiten: „… wie geplant“ mit Rückgängig', art: 'Hinweis', route: R, quelle: `${Q}:492`, ausloeser: 'Nachtragen › Wie geplant' });
	await page.getByRole('button', { name: /speichern$/i }).last().click();
	await page.getByText('Einheit nachgetragen.').waitFor();
	await shot(page, ti, { id: 'nachtragen-gespeichert', titel: 'Hinweis „Einheit nachgetragen.“', art: 'Hinweis', route: '/einheiten/bearbeiten?id=…', quelle: `${Q}:591`, ausloeser: 'Nachtragen › Speichern' });
});

test('Gegenprüfung: Körper – Warum Taille/Größe, Ziel entfernt', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: withBody });
	await page.locator('nav a[href="/koerper"]').first().click();
	await page.locator('.todayrow').waitFor();
	await openAcc(page, 'weitere-werte');
	const wh = page.getByRole('button', { name: 'Warum: Taille/Größe' });
	if (await wh.count()) {
		await wh.click();
		await page.locator('#xi-whtr').waitFor();
		await page.locator('#xi-whtr').evaluate((e) => e.scrollIntoView({ block: 'center' }));
		await shot(page, ti, { id: 'koerper-taille-groesse-warum', titel: 'Körper: „Warum: Taille/Größe“', art: 'Popup', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:769', ausloeser: 'Körper › Weitere Werte › Taille/Größe ⓘ' });
		await wh.click();
	}
	await page.goto('/koerper');
	await page.getByRole('button', { name: 'Ändern: Größe und Ziel' }).click();
	const gz = dialog(page, 'Größe und Ziel');
	await expect(gz).toBeVisible();
	await gz.getByRole('button', { name: 'Ziel entfernen' }).click();
	await expect(gz).toBeHidden();
	await toastShot(page, ti, { id: 'koerper-ziel-entfernt', titel: 'Hinweis „Ziel entfernt.“ mit Rückgängig', art: 'Hinweis', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:517', ausloeser: 'Größe und Ziel › Ziel entfernen' });
});

test('Gegenprüfung: Körper – Bereichswahl, Feldfehler, ausgeblendet', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE, body_log: bodyLog({ today: false }), body_more: { v: 1, defs: [WADE], hide: [], log: [], goal: { kg: 78, start: 86.6, from: ymdAdd(TODAY, -60), seen: [84, 82] } } } });
	await page.locator('nav a[href="/koerper"]').first().click();
	await page.getByLabel('Gewicht in kg').waitFor();
	await page.getByRole('button', { name: /Körperfett, Umfänge und mehr|Umfänge und mehr/ }).click();
	await still(page);
	const adapt = page.getByRole('button', { name: 'Felder anpassen' });
	await adapt.scrollIntoViewIfNeeded();
	await adapt.click();
	const madd = page.getByRole('button', { name: 'Messwert hinzufügen' });
	await madd.scrollIntoViewIfNeeded();
	await madd.click();
	const nm = dialog(page, 'Neuer Messwert');
	await expect(nm).toBeVisible();
	await nm.locator('details.rangedc > summary').click();
	await still(page);
	await shot(page, ti, { id: 'koerper-messwert-bereich', titel: 'Neuer Messwert: „Erlaubter Bereich“ aufgeklappt', art: 'Akkordeon', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:996', ausloeser: 'Körper › Messwert hinzufügen › Bereich' });
	await nm.getByRole('button', { name: 'Hinzufügen' }).click();
	await still(page);
	await shot(page, ti, { id: 'koerper-messwert-fehler', titel: 'Neuer Messwert mit Feldfehlern', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:983', ausloeser: 'Neuer Messwert › Hinzufügen (leer)' });
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'Weiter bearbeiten' }).waitFor({ timeout: 1500 }).then(() => page.getByRole('button', { name: 'Änderungen verwerfen', exact: true }).click()).catch(() => {});
	await expect(nm).toBeHidden();
	const hide = page.getByRole('button', { name: /ausblenden$/i }).first();
	await hide.scrollIntoViewIfNeeded();
	await hide.click();
	await toastShot(page, ti, { id: 'koerper-feld-ausgeblendet', titel: 'Hinweis „… ausgeblendet“ mit Rückgängig', art: 'Hinweis', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:413', ausloeser: 'Körper › Felder anpassen › ausblenden' });
});

test('Aktivität: kcal ohne Profil und „Aktivität gespeichert“ auf Körper', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await page.goto('/koerper');
	await page.getByTestId('body-actions').getByRole('link', { name: 'Aktivität eintragen' }).click();
	await page.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByLabel('Dauer (Minuten)').fill('45');
	const k = page.locator('.kcal').first();
	await k.scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'aktivitaet-kcal-ohne-profil', titel: 'Aktivität: kcal-Zeile ohne Körperprofil („Körperprofil ausfüllen“)', art: 'Zustand', route: '/koerper/aktivitaet?neu', quelle: 'src/routes/koerper/aktivitaet/+page.svelte', ausloeser: 'Aktivität ohne Körperprofil' });
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/koerper$/);
	await page.getByText(/^Aktivität gespeichert/).first().waitFor();
	await page.getByText(/^Aktivität gespeichert/).first().scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'koerper-aktivitaet-gespeichert', titel: 'Hinweis „Aktivität gespeichert, n Minuten zählen zum Soll.“', art: 'Hinweis', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:622', ausloeser: 'Aktivität speichern (von Körper)' });
});

// ---------------- Offene Zeilen der Landkarte (19. 12. 2026) ----------------

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;

test('Verlauf: Alte Einträge prüfen (Gewichtsbezug)', async ({ page }, ti) => {
	const gk = seed.templates.find((t) => t.key === 'gk');
	await setup(page, { preset: {
		sessions: [
			{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-12-14T16:00:00.000Z', duration_min: 60, volume_kg: 0, shoulder: 1, client_id: 'c1' },
			{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-12-11T16:00:00.000Z', duration_min: 60, volume_kg: 0, shoulder: 1, client_id: 'c2' }
		],
		set_logs: [
			{ id: 'l1', session: 's1', exercise: exId('kh_bank'), set_no: 1, kg: 32, reps: 10 },
			{ id: 'l2', session: 's1', exercise: exId('kh_bank'), set_no: 2, kg: 32, reps: 9 },
			{ id: 'l3', session: 's2', exercise: exId('kh_bank'), set_no: 1, kg: 16, reps: 10 }
		],
		cardio_logs: []
	} });
	await gotoVerlauf(page, '?tab=uebung&u=kh_bank');
	await page.getByRole('button', { name: 'Alte Einträge prüfen' }).click();
	const sheet = dialog(page, 'Alte Einträge prüfen');
	await expect(sheet.locator('li')).toHaveCount(2);
	await shot(page, ti, { id: 'verlauf-alte-eintraege', titel: 'Alte Einträge prüfen', art: 'Sheet', route: '/verlauf?tab=uebung&u=kh_bank', quelle: 'src/lib/LoadRefReview.svelte (verlauf/+page.svelte:889)', ausloeser: 'Verlauf › Übungen › Übung › Alte Einträge prüfen' });
});

test('Verlauf: Info „Warum: … Ziel/geschätzt“ und Tipp-Karte ⓘ / ⋯', async ({ page }, ti) => {
	await setup(page, { preset: full(), user: { profile: PROFILE } });
	await gotoVerlauf(page, '?tab=ausdauer&g=rad');
	const jb = page.getByTestId('cardio-journey').getByRole('button', { name: /^Warum: / }).first();
	await jb.scrollIntoViewIfNeeded();
	await jb.click();
	await page.locator('.jb').first().waitFor();
	await page.locator('.jb').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { id: 'verlauf-ausdauer-ziel-warum-rad', titel: 'Info „Warum: … Ziel/geschätzt“ (Von Anfang bis heute, Rad)', art: 'Popup', route: '/verlauf?tab=ausdauer&g=rad', quelle: 'src/routes/verlauf/+page.svelte:762', ausloeser: 'Verlauf › Ausdauer › Von Anfang bis heute › ⓘ' });

	await gotoVerlauf(page);
	const tip = page.locator('main article.tipcard').first();
	await tip.scrollIntoViewIfNeeded();
	await tip.getByRole('button', { name: /^Warum: / }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await shot(page, ti, { id: 'verlauf-tipp-warum', titel: 'Tipp-Karte: Warum (ⓘ)', art: 'Sheet', route: '/verlauf', quelle: 'src/lib/TipCard.svelte (verlauf/+page.svelte:648)', ausloeser: 'Verlauf › Tipp › ⓘ' });
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	await tip.getByRole('button', { name: 'Weitere Optionen zum Tipp' }).click();
	await expect(dialog(page, 'Optionen zum Tipp')).toBeVisible();
	await shot(page, ti, { id: 'verlauf-tipp-optionen', titel: 'Tipp-Karte: Optionen (⋯)', art: 'Menü', route: '/verlauf', quelle: 'src/lib/TipCard.svelte (verlauf/+page.svelte:648)', ausloeser: 'Verlauf › Tipp › ⋯' });
});

test('Verlauf: Hinweise „Einheit nachgetragen.“ und „Aktivität gespeichert“ in der Einheiten-Liste', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await gotoVerlauf(page, '?tab=einheiten&nachgetragen');
	await page.locator('.notice').first().waitFor();
	await shot(page, ti, { id: 'verlauf-hinweis-nachgetragen', titel: 'Hinweis „Einheit nachgetragen.“ (ebenso „Änderungen gespeichert.“)', art: 'Hinweis', route: '/verlauf?tab=einheiten&nachgetragen', quelle: 'src/lib/SessionList.svelte:242', ausloeser: 'Nachtragen › Speichern (von Verlauf)' });
	await gotoVerlauf(page, '?tab=einheiten&aktivitaet=gespeichert&min=45&doppelt');
	await page.locator('.notice').first().waitFor();
	await shot(page, ti, { id: 'verlauf-hinweis-aktivitaet', titel: 'Hinweis „Aktivität gespeichert“ mit Minuten fürs Soll', art: 'Hinweis', route: '/verlauf?tab=einheiten&aktivitaet=gespeichert', quelle: 'src/lib/SessionList.svelte:242', ausloeser: 'Aktivität speichern (von Verlauf)' });
});

test('Einheit: noch nicht hochgeladen (?pending=), Leseansicht ohne Netz, Puls vom Gurt', async ({ page, context }, ti) => {
	let off = false;
	const db = await setup(page, { preset: full(), offline: () => off });
	const last = db.sessions.at(-1);
	Object.assign(last, { hr_avg: 142, hr_max: 171, hr_source: 'gurt', hr_series: { step: 5, bpm: Array.from({ length: 600 }, (_, i) => 120 + Math.round(20 * Math.sin(i / 40))) } });
	await page.goto(`/einheiten/bearbeiten?id=${last.id}`);
	await expect(page.getByTestId('session-view')).toBeVisible();
	const hr = page.locator('.hrinfo');
	await expect(hr).toContainText('Vom Pulsgurt aufgezeichnet');
	await hr.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { id: 'einheit-puls-gurt', titel: 'Puls „Vom Pulsgurt aufgezeichnet“', art: 'Zustand', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1097', ausloeser: 'Einheit mit Gurt-Puls' });

	await page.getByRole('link', { name: 'Verlauf: zurück' }).click();
	await page.waitForTimeout(500);
	off = true;
	await context.setOffline(true);
	await page.locator('nav').getByRole('link', { name: 'Start' }).click();
	await page.locator('nav').getByRole('link', { name: 'Verlauf' }).click();
	await page.getByRole('tab', { name: 'Einheiten' }).click();
	await page.locator(`a[href*="id=${last.id}"]`).click();
	await expect(page.getByText('Bearbeiten geht nur mit Netz.')).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'einheit-ohne-netz', titel: 'Einheit ohne Netz („Bearbeiten geht nur mit Netz“)', art: 'Zustand', route: '/einheiten/bearbeiten?id=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1161', ausloeser: 'Kein Netz › Verlauf › Einheit' });

	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{
		client_id: 'p1', tplKey: 'gk', doneSets: 0, doneCardio: 0, sessionId: null,
		session: { kind: 'kraft', started: '2026-12-17T15:00:00.000Z', duration_min: 62, phase: '', shoulder: 1, rpe: 7, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 95, reps: 10 }, { key: 'bp', set_no: 2, kg: 95, reps: 9 }, { key: 'lz', set_no: 3, kg: 52.5, reps: 12 }],
		cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20, watts: 130 }]
	}])));
	await context.setOffline(false); // Seite laden; die API bleibt aus (off), die Outbox lädt nicht hoch
	await page.goto('/einheiten/bearbeiten?pending=p1');
	await expect(page.getByText('noch nicht hochgeladen').first()).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'einheit-noch-nicht-hochgeladen', titel: 'Einheit „noch nicht hochgeladen“ (?pending=)', art: 'Zustand', route: '/einheiten/bearbeiten?pending=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:824', ausloeser: 'Einheit ohne Netz gespeichert › Verlauf › Einheit' });
});

test('Nachtragen: „Einträge ohne Werte … Ansehen“', async ({ page }, ti) => {
	await setup(page, { preset: full() });
	await page.goto('/einheiten/bearbeiten?neu&von=verlauf');
	await page.getByRole('radiogroup', { name: 'Tag' }).getByRole('radio', { name: 'Gestern' }).click();
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByLabel('Dauer (Minuten)').fill('60');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.locator('section.ex').first().locator('input').first().fill('70');
	const drop = page.locator('[data-dropped]');
	await drop.scrollIntoViewIfNeeded();
	await drop.getByRole('button', { name: 'Ansehen' }).click();
	await page.waitForTimeout(600);
	await shot(page, ti, { id: 'nachtragen-weggelassen-ansehen', titel: '„n Einträge ohne Werte werden weggelassen · Ansehen“ angetippt', art: 'Zustand', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1165', ausloeser: 'Nachtragen › Ansehen' });
});

test('Körper: Ziel erreicht und „Auf dem Gerät gespeichert – wird übertragen“', async ({ page }, ti) => {
	let off = false;
	const log = [];
	for (let n = 40; n >= 2; n -= 2) log.push({ date: ymdAdd(TODAY, -n), kg: Math.round((80.8 - 0.08 * (40 - n)) * 10) / 10 });
	await setup(page, { preset: full(), user: { profile: PROFILE, body_log: log, body_more: { v: 1, defs: [WADE], hide: [], log: [], goal: { kg: 78, start: 80.8, from: ymdAdd(TODAY, -40), seen: [] } } }, offline: () => off });
	await page.goto('/koerper');
	const card = page.getByTestId('goal-card');
	await card.waitFor();
	await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await page.waitForTimeout(1500);
	await shot(page, ti, { id: 'koerper-ziel-erreicht', titel: 'Ziel erreicht', art: 'Zustand', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:720', ausloeser: 'Körper (letzter Eintrag am Ziel)' });

	await page.evaluate(() => window.scrollTo(0, 0));
	off = true;
	await page.getByLabel('Gewicht in kg').fill('77.6');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect(page.getByText('Auf dem Gerät gespeichert – wird übertragen, sobald Netz da ist.')).toBeVisible();
	await page.getByText('Auf dem Gerät gespeichert').scrollIntoViewIfNeeded();
	await shot(page, ti, { id: 'koerper-offline-gespeichert', titel: 'Hinweis „Auf dem Gerät gespeichert – wird übertragen …“', art: 'Hinweis', route: '/koerper', quelle: 'src/routes/koerper/+page.svelte:361', ausloeser: 'Kein Netz › Eintragen' });
});

test('Aktivität: wartend (?pending=) und vom Server abgewiesen', async ({ page }, ti) => {
	let off = false;
	await setup(page, { preset: full(), offline: () => off });
	off = true;
	await page.goto('/koerper/aktivitaet?neu&von=einheiten');
	await page.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Schwimmen' }).click();
	await page.getByLabel('Dauer (Minuten)').fill('40');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/aktivitaet=wartet/);
	await page.locator('.notice').first().waitFor();
	await shot(page, ti, { id: 'verlauf-hinweis-aktivitaet-wartet', titel: 'Hinweis „Aktivität gespeichert – wird später hochgeladen.“', art: 'Hinweis', route: '/verlauf?tab=einheiten&aktivitaet=wartet', quelle: 'src/lib/SessionList.svelte:242', ausloeser: 'Kein Netz › Aktivität speichern (von Verlauf)' });
	await page.locator('a[href*="/koerper/aktivitaet?pending="]').first().click();
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'aktivitaet-wartet', titel: 'Aktivität „noch nicht hochgeladen“ (?pending=)', art: 'Zustand', route: '/koerper/aktivitaet?pending=…', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:202', ausloeser: 'Kein Netz › Aktivität › Liste › Aktivität' });

	off = false;
	await page.route(/\/collections\/activities\/records$/, (route) => (route.request().method() === 'POST'
		? route.fulfill({ status: 400, json: { message: 'Failed to create record.', data: { note: { code: 'validation_length_out_of_range', message: 'Too long.' } } } })
		: route.fallback()));
	await page.goto('/koerper/aktivitaet?neu');
	await page.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Wandern' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.locator('.tl-msg--error')).toContainText('Der Server hat diese Aktivität nicht angenommen.');
	await page.evaluate(() => window.scrollTo(0, 0));
	await shot(page, ti, { id: 'aktivitaet-abgewiesen', titel: 'Aktivität vom Server abgewiesen', art: 'Zustand', route: '/koerper/aktivitaet?pending=…', quelle: 'src/routes/koerper/aktivitaet/+page.svelte:209', ausloeser: 'Aktivität speichern › Server weist ab' });
});

test('Fotos: wartend und vom Server abgewiesen', async ({ page, context }, ti) => {
	let off = false;
	await setup(page, { offline: () => off });
	await page.goto('/koerper/fotos');
	await expect(page.getByRole('button', { name: 'Foto hinzufügen' }).first()).toBeVisible();
	off = true;
	await context.setOffline(true);
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: 'Foto hinzufügen' }).first().click();
	await (await chooser).setFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: await canvasJpeg(page, 900, 1200, 210) });
	await dialog(page, 'Foto speichern').getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Das Foto wartet auf diesem Gerät')).toBeVisible();
	await page.waitForTimeout(400);
	await shot(page, ti, { id: 'fotos-wartet', titel: 'Wartendes Foto („wartet“)', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte', ausloeser: 'Kein Netz › Foto speichern' });

	await context.setOffline(false);
	off = false;
	await page.route(/\/api\/collections\/body_photos\/records(\?|$)/, (route) => (route.request().method() !== 'POST'
		? route.fallback()
		: route.fulfill({ status: 400, json: { status: 400, message: 'Failed to create record.', data: { user: { code: 'photo_limit', message: 'Ungültig' } } } })));
	await page.reload();
	const tiles = page.locator('ul.grid:not(.pickgrid) .tile:not(.add)');
	await expect(tiles.first()).toContainText('nicht hochgeladen');
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'fotos-nicht-hochgeladen', titel: 'Foto „nicht hochgeladen“ (Server weist ab)', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte', ausloeser: 'Foto speichern › Server weist ab' });
	await tiles.first().click();
	await expect(dialog(page, 'Foto').getByRole('button', { name: 'Erneut hochladen' })).toBeVisible();
	await page.waitForTimeout(500);
	await shot(page, ti, { id: 'fotos-abgewiesen-detail', titel: 'Detail eines abgewiesenen Fotos („Erneut hochladen“)', art: 'Sheet', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:714', ausloeser: 'abgewiesenes Foto › Kachel' });
});

async function addVaultPhoto(page) {
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: /Erstes Foto|Foto hinzufügen/ }).first().click();
	await (await chooser).setFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: await canvasJpeg(page, 600, 800, 230) });
	await dialog(page, 'Foto speichern').getByRole('button', { name: 'Speichern' }).click();
}

test('Fotos: neues Konto ohne Verschlüsselung („Später“)', async ({ page }, ti) => {
	await page.clock.setFixedTime(NOW);
	await vaultLogin(page, vaultPreset());
	await page.goto('/koerper/fotos');
	await page.getByTestId('photos-vault').waitFor();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'fotos-neues-konto', titel: 'Neues Konto ohne Verschlüsselung (Link „Verschlüsselung einrichten“)', art: 'Hinweis', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:537', ausloeser: 'neues Konto › Fotos' });
	await addVaultPhoto(page);
	await expect(page.getByText('Foto auf diesem Gerät gespeichert.')).toBeVisible();
	await shot(page, ti, { id: 'fotos-neues-konto-gespeichert', titel: 'Neues Konto: „Foto auf diesem Gerät gespeichert.“', art: 'Hinweis', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:537', ausloeser: 'neues Konto › Fotos › Foto speichern' });
});

test('Fotos: „werden verschlüsselt“ und „Nicht mehr lesbar“', async ({ page }, ti) => {
	await page.clock.setFixedTime(NOW);
	const db = await vaultLogin(page, vaultPreset({ created: LEGACY_AT }));
	await presetPhotos(page, db, [{ date: '2026-10-01' }, { date: '2026-11-01', pose: 'seite' }]);
	await page.goto('/koerper/fotos');
	await page.locator('ul.grid .tile:not(.add)').first().waitFor();
	Object.assign(db.user, { e2e_on: true, crypt: VEC.crypt });
	db.slowFiles = 6000;
	await unlock(page);
	await page.reload();
	await page.getByTestId('photos-converting').waitFor();
	await shot(page, ti, { id: 'fotos-werden-verschluesselt', titel: '„Fotos werden verschlüsselt …“', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:546', ausloeser: 'Verschlüsselung eingeschaltet › Fotos' });
	await expect(page.getByTestId('photos-converting')).toHaveCount(0, { timeout: 60_000 });
	db.slowFiles = 0;

	Object.assign(db.user, { crypt: { ...VEC.crypt, kid: 'ffffffffffffffff' } });
	await page.reload();
	const dead = page.locator('ul.grid:not(.pickgrid) .tile:not(.add)').first();
	await expect(dead.getByText('Nicht mehr lesbar')).toBeVisible();
	await page.waitForTimeout(300);
	await shot(page, ti, { id: 'fotos-nicht-mehr-lesbar', titel: 'Kachel „Nicht mehr lesbar“', art: 'Zustand', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:91', ausloeser: 'nach Zurücksetzen der Verschlüsselung › Fotos' });
	await dead.click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await shot(page, ti, { id: 'fotos-nicht-mehr-lesbar-detail', titel: '„Nicht mehr lesbar“: Detail nur mit Löschen', art: 'Sheet', route: '/koerper/fotos', quelle: 'src/routes/koerper/fotos/+page.svelte:91', ausloeser: 'Fotos › Kachel „Nicht mehr lesbar“' });
});

// ---------------- Apple Health und Teilen (Stubs wie tests/e2e) ----------------

test('Einheit bearbeiten: „Puls aus Apple Health holen“ (Web-App mit Puls-Import-Schlüssel)', async ({ page }, ti) => {
	// Web-App mit eingerichtetem Schlüssel für den Kurzbefehl (tests/e2e/hrimport.spec.js)
	await page.addInitScript(() => localStorage.setItem('tl-hr-key', JSON.stringify({ exists: true, created: '2026-12-01 10:00:00.000Z', last_used: '' })));
	const db = await setup(page, { preset: full() });
	db.hrKey = { created: '2026-12-01 10:00:00.000Z', last_used: '' };
	const id = db.sessions.at(-1).id;
	await gotoVerlauf(page, '?tab=einheiten');
	await page.goto(`/einheiten/bearbeiten?id=${id}`);
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	const link = page.getByRole('link', { name: 'Puls aus Apple Health holen' });
	await expect(link).toBeVisible({ timeout: 5000 });
	await link.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { id: 'einheit-puls-health-holen', titel: 'Puls aus Apple Health holen (Kurzbefehl)', art: 'Zustand', route: '/einheiten/bearbeiten?id=…', quelle: 'src/lib/HealthHrButton.svelte (bearbeiten:1101)', ausloeser: 'Web-App mit Puls-Import-Schlüssel › Einheit ohne Puls › Bearbeiten' });
});

test('Nachtragen: „In Apple Health eintragen“ (iPhone-App mit Health)', async ({ page }, ti) => {
	// iPhone-App mit verbundenem Apple Health (tests/e2e/nachtragen.spec.js)
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async () => {};
		localStorage.setItem('tl-health', 'true');
		window.__tlHealth = {
			isAvailable: async () => ({ available: true }),
			requestAuthorization: async () => ({ ok: true, canWrite: true }),
			saveWorkout: async () => ({ saved: true }),
			latestWeight: async () => null
		};
	});
	await setup(page, { preset: full() });
	await gotoVerlauf(page, '?tab=einheiten');
	await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	await page.getByRole('radiogroup', { name: 'Tag' }).getByRole('radio', { name: 'Gestern' }).click();
	await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
	await page.getByLabel('Dauer (Minuten)').fill('60');
	await page.getByRole('button', { name: 'Weiter' }).click();
	const sw = page.getByRole('switch', { name: /In Apple Health eintragen/ });
	await expect(sw).toBeChecked();
	await page.locator('section.healthrow').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { id: 'nachtragen-in-health-eintragen', titel: 'Nachtragen · In Apple Health eintragen', art: 'Zustand', route: '/einheiten/bearbeiten?neu', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte:1144', ausloeser: 'iPhone-App mit Apple Health verbunden › Nachtragen › Weiter' });
});

test('Fotos: Alle Fotos sichern – Fehler, Bereit, Teil 2 von 2, gesichert', async ({ page }, ti) => {
	// Teilen mit Dateien wie tests/e2e/share.spec.js (das Teilen-Blatt des Systems kommt nicht ins Bild)
	await page.addInitScript(() => {
		navigator.canShare = (d) => !!d?.files?.length;
		navigator.share = async () => {};
	});
	const db = await setup(page, {});
	const dates = ['2026-06-01', '2026-06-15', '2026-07-01', '2026-07-15', '2026-08-01', '2026-08-15', '2026-09-01', '2026-09-15', '2026-10-01', '2026-10-15', '2026-11-01', '2026-12-01'];
	await presetPhotos(page, db, dates.map((date) => ({ date })));
	await page.goto('/koerper/fotos');
	const tiles = page.locator('ul.grid:not(.pickgrid) .tile:not(.add)');
	await expect(tiles.first().locator('img')).toBeVisible();
	const backup = page.locator('section.backup');
	const Q = 'src/routes/koerper/fotos/+page.svelte';
	// große Dateien vorübergehend nicht abrufbar: „Erneut versuchen“
	const broken = (route) => route.fulfill({ status: 503, json: { message: 'Wartung' } });
	await page.route(/\/api\/files\/[^/]+\/[^/]+\/foto_/, broken);
	await page.getByRole('button', { name: 'Alle Fotos sichern' }).click();
	await expect(backup.getByRole('button', { name: 'Erneut versuchen' })).toBeVisible();
	await backup.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { id: 'fotos-sichern-fehler', titel: 'Alle Fotos sichern · Laden gescheitert (Erneut versuchen)', art: 'Zustand', route: '/koerper/fotos', quelle: `${Q}:646`, ausloeser: 'Fotos › Alle Fotos sichern, Fotos nicht abrufbar' });
	await page.unroute(/\/api\/files\/[^/]+\/[^/]+\/foto_/, broken);
	await backup.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(backup.getByRole('button', { name: 'Fotos 1–10 sichern' })).toBeVisible();
	await expect(backup).toContainText('Teil 1 von 2');
	await backup.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { id: 'fotos-sichern-bereit', titel: 'Alle Fotos sichern · Bereit – antippen (Teil 1 von 2)', art: 'Zustand', route: '/koerper/fotos', quelle: `${Q}:642`, ausloeser: 'Fotos › Alle Fotos sichern (mehr als 10 Fotos)' });
	await backup.getByRole('button', { name: 'Fotos 1–10 sichern' }).click();
	await expect(backup.getByRole('button', { name: 'Fotos 11–12 sichern' })).toBeVisible();
	await expect(backup).toContainText('Teil 2 von 2');
	await shot(page, ti, { id: 'fotos-sichern-teil-2', titel: 'Alle Fotos sichern · Teil 2 von 2', art: 'Zustand', route: '/koerper/fotos', quelle: `${Q}:642`, ausloeser: 'Alle Fotos sichern › Fotos 1–10 sichern' });
	await backup.getByRole('button', { name: 'Fotos 11–12 sichern' }).click();
	await expect(backup.locator('.ok[role=status]')).toBeVisible();
	await shot(page, ti, { id: 'fotos-sichern-fertig', titel: 'Alle Fotos sichern · gesichert', art: 'Zustand', route: '/koerper/fotos', quelle: `${Q}:636`, ausloeser: 'Alle Fotos sichern › letzte Gruppe sichern' });
});
