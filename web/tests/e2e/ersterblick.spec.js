import { test, expect, devices } from '@playwright/test';
import { mockApi, login, loginOnly, presetRoutines, presetSessions, presetNewAccount, startRoutine, goToStep, startEditing, doneLine, showTab } from '../helpers/mock-api.js';
import { firstView } from '../helpers/firstview.js';
import { openSetting } from '../helpers/settings.js';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';
import { weekdayIn } from '../helpers/clock.js';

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
		started: daysAgo(2 + i * 3), title: 'Ganzkörper · Kraft', shoulder: 2, rpe: 7, sets_planned: 14,
		sets: [{ key: 'bp', kg: 60, reps: 12, rpe: 8 }, { key: 'lz', kg: 40, reps: 12 }],
		cardio: [{ role: 'main', phase: 'ausdauer', device: 'rad', minutes: 20 }]
	})))
});
// „neu“: neues Konto nach dem Onboarding mit Standardplan (E7; ohne Wahl führt die Startseite nach /willkommen)
const STATES = { neu: () => presetNewAccount({ standard: true }), aktiv: active };

// exact: genau eine Primäraktion, ganz sichtbar (exactFor: nur in diesem Zustand); none/noneFor: ohne Handlungsbedarf
// keine. Start seit Verschlanken S2 (N6) mit höchstens einer: „Eintragen“ ist Nebenaktion, an einem Trainingstag ist
// „Starten“ die eine (eigener Test unten). Seit E3 neu: Einheiten und Auswertung leer mit genau einer Aktion (Einfach
// 3.3/3.5), mit Daten ohne; Körper mit heutigem Eintrag ohne (V14 a, eigener Test unten).
const PAGES = [
	{ url: '/', ready: 'Diese Woche' },
	// L-V24: leer nur Outline „Einheit starten“ (im Verlauf ist sonst nichts zu tun, Regel 1 „höchstens eine“)
	{ url: '/verlauf?tab=einheiten', none: true },
	{ url: '/koerper', exact: true },
	// L-V24/L-V27: Leerzustand mit Outline-Knopf „Einheit starten“ statt Primär – im Verlauf ist sonst nichts zu tun
	{ url: '/verlauf', none: true },
	// E2 (Verschlanken N14/N15): ohne Handlungsbedarf keine gefüllte Fläche; das Trainingsprofil erst mit einer Änderung
	{ url: '/einstellungen', none: true, ready: 'Dein Training' },
	{ url: '/einstellungen/training', none: true, ready: 'Einschränkungen' },
	// Intervall-Timer (1. 1. 2027): genau „Starten“
	{ url: '/intervall', exact: true },
	// Fortschrittsfotos (P4-6): bis P4-7 nur Bestandskonten ohne Verschlüsselung; leer genau „Erstes Foto“. Bereit erst mit
	// dem Serverstand (R7: Leerzustand mit Titel), sonst träfe „Fotos“ Seitentitel und Leerzustand zugleich je nach Zeitpunkt
	{ url: '/koerper/fotos', exact: true, only: 'aktiv', ready: 'Noch keine Fotos' },
	// E9 (Verschlanken V18 b): /plan ohne gefüllte Fläche – „Neue Routine“ und „+ Tag“ sind Nebenaktionen
	{ url: '/plan', none: true, ready: 'Diese Woche' },
	// R7: Fehlerseite (404) mit genau einer Hauptaktion „Zur Startseite“
	{ url: '/gibt-es-nicht', ready: 'Seite nicht gefunden', exact: true, name: 'Fehlerseite 404' },
	{ url: '/einheiten/bearbeiten?neu', ready: 'Was hast du gemacht?', exact: true, name: 'Nachtragen Schritt 1' },
	{ url: '/einheiten/bearbeiten?neu', ready: 'Was hast du gemacht?', exact: true, name: 'Nachtragen Schritt 2', next: true }
];

const settle = (page) => page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 350)))); // Sheets/Übergänge

function checkView(v, p) {
	const where = p.name || p.url;
	expect(v.cards.length, `${where}: Karten im ersten Bildschirm ${v.cards.join(' | ')}`).toBeLessThanOrEqual(3);
	expect(v.errors, `${where}: Fehlerfarbe vor einer Eingabe`).toEqual([]);
	expect(v.primaries.length, `${where}: Primäraktionen ${JSON.stringify(v.primaries)}`).toBeLessThanOrEqual(1);
	if (p.none) expect(v.primaries, `${where}: ohne Handlungsbedarf keine Hauptaktion`).toEqual([]);
	// Korrektur B2: Hauptaktion außerhalb der Einheit 48 px (N1/N6), auch wo kein Knopf eine eigene Höhe setzt
	for (const a of v.primaries) expect(a.height, `${where}: ${a.text} mindestens 48 px hoch`).toBeGreaterThanOrEqual(48);
	if (p.exact) {
		const main = [...v.primaries, ...v.locked];
		expect(main, where).toHaveLength(1);
		const [a] = main;
		expect(a.top, `${where}: ${a.text} oben`).toBeGreaterThanOrEqual(0);
		expect(a.bottom, `${where}: ${a.text} über TabBar/Rand (${v.fold})`).toBeLessThanOrEqual(v.fold);
	}
}

for (const [state, preset] of Object.entries(STATES)) {
	test(`Erster Blick (${state}): Hauptseiten und Nachtragen`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
		await mockApi(page, { preset: preset() });
		await login(page);
		for (const p of PAGES) {
			if (p.only && p.only !== state) continue;
			await page.goto(p.url);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			if (p.ready) await expect(page.getByRole('heading', { name: p.ready }).first()).toBeVisible();
			if (p.next) {
				// Krafttag mit 7 Übungen: im neuen Konto ohne Vorwerte 28 leere kg-/Wdh-Felder
				await page.getByLabel('Routine').selectOption({ label: 'Ganzkörper · Kraft' });
				await page.getByRole('button', { name: 'Weiter' }).click();
				await expect(page.getByRole('heading', { name: 'Einheit nachtragen' })).toBeVisible();
				await expect(page.locator('section.ex .extoggle')).toHaveCount(7); // Kurzzeilen (E9)
			}
			await settle(page);
			checkView(await firstView(page), { ...p, exact: p.exact || p.exactFor === state, none: p.none || p.noneFor === state });
		}
	});
}

// V14 a (N17): Ist heute eingetragen, steht statt des Formulars eine Zeile – nichts zu tun, keine Hauptaktion.
test('Erster Blick (aktiv): Körper mit heutigem Eintrag – Zeile „Heute … · Ändern · + Tag“, keine Hauptaktion', async ({ page }) => {
	const p = active();
	p.user.body_log = [{ date: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' }), kg: 78.4 }];
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/koerper');
	await expect(page.locator('.todayrow')).toContainText('Heute 78,4 kg');
	await settle(page);
	checkView(await firstView(page), { name: 'Körper eingetragen', none: true });
	await page.getByRole('button', { name: 'Ändern: heutiger Eintrag' }).click();
	await expect(page.getByLabel('Gewicht in kg')).toBeFocused();
	await settle(page);
	checkView(await firstView(page), { name: 'Körper Ändern', exact: true });
});

test('Erster Blick (aktiv): Einheit bearbeiten – eine Hauptaktion, keine Fehlerfarbe', async ({ page }) => {
	await mockApi(page, { preset: active() });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	await expect(page.getByRole('heading', { name: 'Einheit bearbeiten' })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Satz 1 · 60\s*kg × \d+( · [^:]+)?: ändern, Beinpresse$/ })).toBeVisible();
	await settle(page);
	// ohne Änderung ist „Keine Änderungen“ gesperrt und neutral; mit Änderung genau eine Hauptaktion in der Leiste
	checkView(await firstView(page), { name: 'Bearbeiten' });
	await page.getByLabel('Notiz').fill('geändert');
	await settle(page);
	checkView(await firstView(page), { name: 'Bearbeiten geändert', exact: true });
});

test('Erster Blick (aktiv): Trainingsprofil – erst eine Änderung bringt genau eine Hauptaktion, fest unten', async ({ page }) => {
	await mockApi(page, { preset: active() });
	await login(page);
	await page.goto('/einstellungen/training');
	await expect(page.getByRole('heading', { name: 'Einschränkungen' })).toBeVisible();
	await settle(page);
	checkView(await firstView(page), { name: 'Trainingsprofil', none: true });
	await page.locator('#q-exp > summary').click();
	await page.getByRole('radio', { name: 'Mehr als 2 Jahre' }).click();
	await settle(page);
	checkView(await firstView(page), { name: 'Trainingsprofil geändert', exact: true });
});

test('Erster Blick (aktiv): Seiten der Einstellungen ohne Hauptaktion, Gefahr nur in der Schriftfarbe; Sheets mit genau einer', async ({ page }) => {
	await mockApi(page, { preset: active() });
	await login(page);
	for (const path of SETTINGS_PAGES) {
		await page.goto(path);
		await expect(page.locator('main h1')).toBeVisible();
		await settle(page);
		checkView(await firstView(page), { name: path, none: true });
	}
	// Gefahr außerhalb der Rückfrage ohne Fläche, nur in der Schriftfarbe (N6)
	await openSetting(page, 'konto-loeschen');
	await expect(page.getByRole('button', { name: 'Konto löschen' })).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

	// Passwort ändern: genau eine Hauptaktion, ganz sichtbar, keine Fehlerfarbe vor dem Versuch
	await page.locator('main').getByRole('button', { name: 'Passwort ändern' }).click();
	const pw = page.getByRole('dialog', { name: 'Passwort ändern' });
	await expect(pw).toBeVisible();
	await settle(page);
	let v = await firstView(page);
	expect(v.errors).toEqual([]);
	expect(v.primaries.map((x) => x.text)).toEqual(['Passwort ändern']);
	await expect(pw.getByRole('button', { name: 'Passwort ändern' })).toBeInViewport({ ratio: 1 });
	await page.keyboard.press('Escape');
	await expect(pw).toBeHidden();

	// Konto löschen: erst keine gefüllte Aktion, in der Rückfrage nur „Endgültig löschen“ gefüllt (Gefahr), keine Hauptaktion
	await page.locator('main').getByRole('button', { name: 'Konto löschen' }).click();
	const ask = page.getByRole('dialog', { name: 'Konto löschen?' });
	await expect(ask.locator('ul.lines')).toBeVisible();
	await settle(page);
	v = await firstView(page);
	expect(v.errors).toEqual([]);
	expect(v.primaries).toEqual([]);
	await ask.getByRole('button', { name: 'Weiter' }).click();
	const confirm = page.getByRole('dialog', { name: 'Wirklich löschen?' });
	await expect(confirm).toBeVisible();
	await settle(page);
	v = await firstView(page);
	expect(v.errors).toEqual([]);
	expect(v.primaries).toEqual([]);
	await expect(confirm.getByRole('button', { name: 'Endgültig löschen' })).toBeInViewport({ ratio: 1 });
});

test('Erster Blick (neu): Einheit, erster Schritt – eine Hauptaktion, Zähler nur in der Übersicht, kein doppelter Titel', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await startRoutine(page);
	await expect(page.getByRole('heading', { level: 2, name: 'Aufwärmen' })).toBeVisible();
	await settle(page);
	checkView(await firstView(page), { name: 'Einheit Schritt 1', exact: true });
	// Dubletten (Konzept 3.2): kein „Schritt 1/7“ im Kopf, Bereichsname nicht noch einmal über dem gleichen Titel,
	// der fast gleiche Übungshinweis nicht unter dem Blockhinweis
	await expect(page.locator('header.bar')).not.toContainText(/Schritt \d/);
	await expect(page.getByRole('button', { name: /^1\/\d+ Übersicht: Schritt 1 von \d+$/ })).toBeVisible();
	await expect(page.locator('.crumb')).toHaveText(/^\s*10\smin\s*$/);
	// Blockhinweis nur hinter dem i (ruhige Einheit 18. 12. 2026)
	await expect(page.locator('.bhint')).toHaveCount(0);
	await page.getByRole('button', { name: 'Hinweis: Aufwärmen' }).click();
	await expect(page.locator('.bhbub')).toHaveText('Puls langsam hochfahren, locker bleiben.');
	await expect(page.locator('.step .hint')).toHaveCount(0);
});

// Verschlanken S2 (V4 b, N6/N7): am Trainingstag genau eine Hauptaktion „Starten“ (gefüllt, versal, ganz sichtbar),
// „Eintragen“ und „Kürzer“ als Rahmen in Satzschrift, der erledigte Tag getönt statt gefüllt.
for (const width of [390, 360]) {
	test(`Erster Blick (Trainingstag, ${width} px): Start mit genau einer Hauptaktion, Gewählt getönt`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		const p = active();
		p.user.notify = { ...(p.user.notify || {}), plan: [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
		// Termin-Modell (L-S02): eine Einheit früher in dieser Woche zöge den heutigen Termin vor (dann kein STARTEN);
		// deshalb nur Einheiten aus den Vorwochen (älter als 8 Tage: unabhängig von der Zeitzone des Testrechners)
		p.sessions = p.sessions.filter((x) => new Date(x.started) < Date.now() - 8 * 86400e3);
		await mockApi(page, { preset: p });
		await login(page);
		await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
		const start = page.getByRole('button', { name: 'Starten: Ganzkörper · Kraft' });
		await expect(start).toBeVisible();
		await settle(page);
		const v = await firstView(page);
		checkView(v, { name: `Start Trainingstag ${width}`, exact: true });
		expect(v.primaries[0].text).toBe('Starten: Ganzkörper · Kraft');
		const look = (l) => l.evaluate((el) => { const c = getComputedStyle(el); return { tt: c.textTransform, h: el.getBoundingClientRect().height, bg: c.backgroundColor }; });
		expect((await look(start)).tt).toBe('uppercase');
		for (const l of [page.getByRole('button', { name: 'Eintragen' }), page.locator('.today-card').getByRole('button', { name: /^Kürzer:/ })]) {
			const x = await look(l);
			expect(x.tt).toBe('none');
			expect(x.h).toBeGreaterThanOrEqual(44);
		}
		// erledigter Tag (gestern bzw. Vorwoche) getönt: Fläche nicht --primary
		const done = page.locator(".days li:is([data-kind='kraft'], [data-kind='ausdauer']) .dm").first();
		if (await done.count()) {
			const [bg, primary] = await done.evaluate((el) => {
				const probe = document.createElement('i'); probe.style.cssText = 'display:none;background:var(--primary)'; el.append(probe);
				const out = [getComputedStyle(el).backgroundColor, getComputedStyle(probe).backgroundColor]; probe.remove(); return out;
			});
			expect(bg).not.toBe(primary);
		}
	});
}

// Verschlanken S2, Prüfung: Ein erledigter Tag, der auch geplant war, hat einen durchgezogenen Rand; gestrichelt
// bleibt nur der noch offene geplante Tag. Feste Uhr (Mittwoch), damit in der Woche sicher ein erledigter Tag liegt.
test('Wochenkalender: erledigter geplanter Tag durchgezogen und getönt, offener geplanter gestrichelt', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-02T11:00:00Z')); // Mittwoch 12:00 in Wien
	const p = { ...presetRoutines(), ...presetSessions([{ started: '2026-11-30T15:00:00Z', title: 'Ganzkörper · Kraft', sets_planned: 14, sets: [{ key: 'bp', kg: 60, reps: 12 }] }]) };
	p.user.notify = { ...(p.user.notify || {}), plan: [1, 5].map((day) => ({ day, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false })) };
	await mockApi(page, { preset: p });
	await login(page);
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	const style = (l) => l.evaluate((el) => {
		const probe = document.createElement('i'); probe.style.cssText = 'display:none;background:var(--primary)'; el.append(probe);
		const c = getComputedStyle(el); const out = { border: c.borderTopStyle, bg: c.backgroundColor, primary: getComputedStyle(probe).backgroundColor };
		probe.remove(); return out;
	});
	const done = page.locator(".days li[data-kind='kraft'][data-planned='kraft'] .dm");
	await expect(done).toHaveCount(1);
	const d = await style(done);
	expect(d.border).toBe('solid');
	expect(d.bg).not.toBe(d.primary);
	const open = page.locator(".days li:not([data-kind='kraft']):not([data-kind='ausdauer'])[data-planned='kraft']:not(.today) .dm");
	await expect(open).toHaveCount(1);
	expect((await style(open)).border).toBe('dashed');
});

// Onboarding (E7, Konzept 4.3): je Bildschirm genau eine Hauptaktion, fest unten und ganz sichtbar, keine Fehlerfarbe vor
// dem Versuch, höchstens 3 Karten; „Training“ (Bildschirm 4) ganz ohne Scrollen über der Leiste.
test('Erster Blick (neu): Onboarding je Bildschirm', async ({ page }) => {
	// Ohne A (im Dashboard angelegt, F6): erst der Pflichtbildschirm „Deine Daten“ (/einwilligung), dann das Onboarding
	await mockApi(page, { preset: presetNewAccount({ consent: false }) });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	const steps = [
		['Deine Daten', 'Einwilligen'], ['Willkommen', 'Los geht’s'], ['Über dich', 'Weiter'], ['Erfahrung und Zeit', 'Weiter'],
		['Deine Ziele', 'Weiter'], ['Gesundheitsangaben', 'Einwilligen'], ['Gesundheit', 'Weiter'], ['Dein Plan', null]
	];
	for (const [title, go] of steps) {
		await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
		await settle(page);
		const v = await firstView(page);
		checkView(v, { name: `Onboarding ${title}`, exact: true });
		if (title === 'Erfahrung und Zeit') {
			const barTop = await page.locator('.ob-bar').evaluate((el) => el.getBoundingClientRect().top);
			const last = await page.locator('.ob-body > :last-child').evaluate((el) => el.getBoundingClientRect().bottom);
			expect(last, 'Training ohne Scrollen').toBeLessThanOrEqual(barTop);
		}
		if (go) await page.locator('.ob-bar, .cs-bar').getByRole('button', { name: go, exact: true }).click();
	}
	await expect(page.locator('[data-plan-preview]')).toBeVisible();
});

test('Erster Blick (neu, „Später“): Start mit Karte „Plan einrichten“ als einziger Hauptaktion', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ onboarding: { state: 'later', step: 'training' } }) });
	await login(page);
	await expect(page.locator('[data-setup]')).toBeVisible();
	await settle(page);
	const v = await firstView(page);
	checkView(v, { name: 'Start mit „Plan einrichten“', exact: true });
	expect(v.primaries[0].text).toBe('Plan einrichten');
});

// Korrektur B1: In der Einheit je Moment genau eine gefüllte Hauptaktion – offener Timer „Start“, Übergangs-Pause
// „Weiter“ im Panel, erledigter Timer „Weiter“ unten, letzter Schritt mit und ohne Satzpause, Übergang bei 360 px.
test('Erster Blick: Einheit – je Moment genau eine gefüllte Hauptaktion (B1)', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: presetRoutines({ phase: 'b' }) });
	await login(page);
	await startRoutine(page);
	const one = async (name, text) => {
		await settle(page);
		const v = await firstView(page);
		expect(v.primaries.map((x) => x.text), name).toHaveLength(1);
		if (text) expect(v.primaries[0].text, name).toMatch(text);
	};
	await one('Timer-Schritt offen', /^Start$/i);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await one('Timer läuft', /^Pause$/i);
	await page.clock.fastForward('09:58');
	await page.clock.runFor(3000);
	await expect(page.locator('.rest.show .rdone')).toHaveText(doneLine('warm', 'Aufwärmen'));
	await one('Übergangs-Pause nach dem Timer', /^Weiter zu /);
	// „Weiter“ im Panel so hoch wie ±15 s daneben (≥ 48 px), nicht durch den Rand des Block-„.skip“ gestaucht
	const hgt = async (name) => (await page.locator('.rest.show').getByRole('button', { name }).boundingBox()).height;
	expect(await hgt(/^Weiter zu /)).toBe(await hgt('−15 s: Pause kürzer'));
	expect(await hgt(/^Weiter zu /)).toBeGreaterThanOrEqual(48);
	await page.setViewportSize({ width: 360, height: 640 });
	await one('Übergangs-Pause bei 360', /^Weiter zu /);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.locator('.rest.show').getByRole('button', { name: /^Weiter zu / }).click();
	await expect(page.locator('.rest.show')).toHaveCount(0);
	await page.getByRole('button', { name: 'Vorheriger Schritt' }).click();
	const over = await page.getByRole('timer').textContent();
	expect(over).toMatch(/^\+0:\d\d Überzeit$/); // Überzeit läuft über den Schrittwechsel weiter (Lukas 19. 12. 2026)
	await page.clock.runFor(3000);
	await expect(page.getByRole('timer')).not.toHaveText(over);
	await page.locator('button.go').click(); // Pause hält die Überzeit an
	await one('Timer erledigt, über „Zurück“ erneut geöffnet', /nächster Schritt$/);
	await goToStep(page, 'Ausdauer');
	await one('Letzter Schritt (Zone 2) ohne Pause', /^Start$/i);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label^="Gewicht Beinpresse"]:not(button)', '20');
	await page.fill('[aria-label^="Wiederholungen Beinpresse"]:not(button)', '12');
	await showTab(page, 'Beinpresse');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('.set[data-set$=":0"]').click();
	// Supersatz: die Pause folgt nach der zweiten Übung der Runde
	await page.fill('[aria-label^="Gewicht Latzug"]:not(button)', '30');
	await page.fill('[aria-label^="Wiederholungen Latzug"]:not(button)', '12');
	await showTab(page, 'Latzug');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Latzug' }) }).locator('.set[data-set$=":0"]').click();
	await expect(page.locator('.rest.show')).toBeVisible();
	await goToStep(page, 'Ausdauer');
	await expect(page.locator('.rest.show')).toBeVisible();
	await one('Letzter Schritt (Zone 2) mit Satzpause', /^Weiter/);
});
