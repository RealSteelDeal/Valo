import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, presetNewAccount, startRoutine } from '../helpers/mock-api.js';
import { firstView } from '../helpers/firstview.js';

// Leitlinie „Einfach: drei Ebenen“, Ebene 1 (CLAUDE.md): Was am iPhone 12 (390 × 844) ohne Scrollen über der TabBar
// steht – je Hauptseite in den Zuständen „neu“ (Konto ab Stichtag, ohne Daten) und „aktiv“ (Bestandskonto mit Einheiten).
// Geprüft: höchstens eine Primäraktion (wo die Seite schon umgebaut ist: genau eine, ganz über TabBar bzw. Safe Area),
// höchstens 3 Karten im ersten Bildschirm, keine Fehlerfarbe vor einer Eingabe. Die Seiten, deren Hauptaktion erst ein
// späterer Schnitt ordnet, stehen mit diesem Schnitt in PAGES (Konzept einfach-onboarding.md, Abschnitt 5).
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const daysAgo = (n) => new Date(Date.now() - n * 86400e3).toISOString();
const active = () => ({
	...presetRoutines(),
	...presetSessions(Array.from({ length: 11 }, (_, i) => ({
		started: daysAgo(2 + i * 3), title: 'Ganzkörper · Krafttag', shoulder: 2, rpe: 7, sets_planned: 14,
		sets: [{ key: 'bp', kg: 60, reps: 12, rpe: 8 }, { key: 'lz', kg: 40, reps: 12 }],
		cardio: [{ role: 'main', phase: 'ausdauer', device: 'rad', minutes: 20 }]
	})))
});
const STATES = { neu: presetNewAccount, aktiv: active };

// exact: genau eine Primäraktion, ganz sichtbar. later: Schnitt, der die Hauptaktion der Seite erst ordnet (bis dahin
// gilt dort nur „höchstens eine“ bzw. auf der Startseite gar keine Zählung: heute „Eintragen“ und „Starten“, E3).
const PAGES = [
	{ url: '/', ready: 'Diese Woche', later: 'E3', many: true },
	{ url: '/einheiten', later: 'E3' },
	{ url: '/koerper', exact: true },
	{ url: '/auswertung', later: 'E3' },
	{ url: '/einstellungen', later: 'E2' },
	// Fortschrittsfotos (P4-6): bis P4-7 nur Bestandskonten ohne Verschlüsselung; leer genau „Erstes Foto“
	{ url: '/koerper/fotos', exact: true, only: 'aktiv', ready: 'Fotos' },
	{ url: '/einheiten/bearbeiten?neu', ready: 'Was hast du gemacht?', exact: true, name: 'Nachtragen Schritt 1' },
	{ url: '/einheiten/bearbeiten?neu', ready: 'Was hast du gemacht?', exact: true, name: 'Nachtragen Schritt 2', next: true }
];

const settle = (page) => page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 350)))); // Sheets/Übergänge

function checkView(v, p) {
	const where = p.name || p.url;
	expect(v.cards.length, `${where}: Karten im ersten Bildschirm ${v.cards.join(' | ')}`).toBeLessThanOrEqual(3);
	expect(v.errors, `${where}: Fehlerfarbe vor einer Eingabe`).toEqual([]);
	if (!p.many) expect(v.primaries.length, `${where}: Primäraktionen ${JSON.stringify(v.primaries)}`).toBeLessThanOrEqual(1);
	if (p.exact) {
		expect(v.primaries, where).toHaveLength(1);
		const [a] = v.primaries;
		expect(a.top, `${where}: ${a.text} oben`).toBeGreaterThanOrEqual(0);
		expect(a.bottom, `${where}: ${a.text} über TabBar/Rand (${v.fold})`).toBeLessThanOrEqual(v.fold);
	}
}

for (const [state, preset] of Object.entries(STATES)) {
	test(`Erster Blick (${state}): Hauptseiten und Nachtragen`, async ({ page }) => {
		await mockApi(page, { preset: preset() });
		await login(page);
		for (const p of PAGES) {
			if (p.only && p.only !== state) continue;
			await page.goto(p.url);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			if (p.ready) await expect(page.getByRole('heading', { name: p.ready })).toBeVisible();
			if (p.next) {
				// Krafttag mit 7 Übungen: im neuen Konto ohne Vorwerte 28 leere kg-/Wdh-Felder
				await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Krafttag' });
				await page.getByRole('button', { name: 'Weiter' }).click();
				await expect(page.getByRole('heading', { name: 'Einheit nachtragen' })).toBeVisible();
				await expect(page.locator('section.ex h3')).toHaveCount(7);
			}
			await settle(page);
			checkView(await firstView(page), p);
		}
	});
}

test('Erster Blick (aktiv): Einheit bearbeiten – eine Hauptaktion, keine Fehlerfarbe', async ({ page }) => {
	await mockApi(page, { preset: active() });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await expect(page.getByRole('heading', { name: 'Einheit bearbeiten' })).toBeVisible();
	await expect(page.getByLabel('Gewicht Beinpresse Satz 1')).toHaveValue('60');
	await settle(page);
	// ohne Änderung ist „Keine Änderungen“ gesperrt und neutral; mit Änderung genau eine Hauptaktion in der Leiste
	checkView(await firstView(page), { name: 'Bearbeiten' });
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('13');
	await settle(page);
	checkView(await firstView(page), { name: 'Bearbeiten geändert', exact: true });
});

test('Erster Blick (neu): Einheit, erster Schritt – eine Hauptaktion, Zähler nur in der Übersicht, kein doppelter Titel', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount() });
	await login(page);
	await startRoutine(page);
	await expect(page.getByRole('heading', { level: 2, name: 'Aufwärmen' })).toBeVisible();
	await settle(page);
	checkView(await firstView(page), { name: 'Einheit Schritt 1', exact: true });
	// Dubletten (Konzept 3.2): kein „Schritt 1/7“ im Kopf, Bereichsname nicht noch einmal über dem gleichen Titel,
	// der fast gleiche Übungshinweis nicht unter dem Blockhinweis
	await expect(page.locator('header.bar')).not.toContainText(/Schritt \d/);
	await expect(page.getByRole('button', { name: /^Übersicht, Schritt 1 von \d+$/ })).toContainText(/^1\/\d+Übersicht$/);
	await expect(page.locator('.crumb')).toHaveText(/^\s*10 min$/);
	await expect(page.locator('.bhint')).toHaveText('Puls langsam hochfahren, locker bleiben.');
	await expect(page.locator('.step .hint')).toHaveCount(0);
});
