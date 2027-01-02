// Onboarding (Einfach E7, Konzept docs/konzepte/einfach-onboarding.md 4.3–4.6): neues Konto → /willkommen, freiwillige
// Fragen, Planvorschlag mit „Plan übernehmen“ (5 s Rückgängig), Standardplan nur als ausdrückliche Wahl, „Später“ legt
// nichts an, Karte „Plan einrichten“ auf Start und /plan, Neustart mit Verzweigung zu „Plan aktualisieren“.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, loginOnly, presetNewAccount, presetRoutines, presetDashboard, presetAskPrivacy, startRoutine, endTraining } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, locale: 'de-AT' });

const h1 = (page, name) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
const bar = (page) => page.locator('.ob-bar');
const next = (page, name = 'Weiter') => bar(page).getByRole('button', { name, exact: true }).click();
// Neues Konto (Freunde F-E4): Angaben zu Körper und Gesundheit bleiben bis zum Einrichten der Verschlüsselung nur auf dem
// Gerät (`tl-<feld>`); am Server landet nie Klartext (Mock-Hook wie backend/vault).
const local = (page, field) => page.evaluate((k) => JSON.parse(localStorage.getItem(`tl-${k}`) || 'null')?.value, field);
const localCoach = async (page) => (await local(page, 'coach')) || {};
const SECRET = ['coach', 'profile', 'body_log', 'body_more', 'ex_notes', 'tips'];
const plainIn = (patch) => SECRET.filter((f) => patch[f] != null && patch[f] !== '' && !(typeof patch[f] === 'object' && !Object.keys(patch[f]).length));

async function start(page, preset = presetNewAccount()) {
	const db = await mockApi(page, { preset });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/willkommen$/);
	await h1(page, 'Willkommen');
	return db;
}

test('Ganzer Ablauf online: Zustimmung, Über dich, Training, Ziele, Gesundheit, Vorschlag übernehmen, Rückgängig', async ({ page }) => {
	const db = await start(page);
	expect(db.templates.filter((t) => t.user)).toEqual([]); // nichts still angelegt
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'first');
	await next(page, 'Los geht’s');

	// Einwilligung A aus der Registrierung (F8; seit F6 Vorgabe des Mocks): „Deine Daten“ entfällt
	await h1(page, 'Über dich');
	await expect(page.locator('.ob-count')).toHaveText('Etappe 1 von 4');
	await expect(page.getByRole('progressbar', { name: 'Fortschritt' })).toHaveAttribute('aria-valuetext', 'Etappe 1 von 4: Über dich');
	// Fehler erst nach dem Versuch
	await page.getByLabel('Geburtsjahr').fill('18');
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
	await next(page);
	await expect(page.getByLabel('Geburtsjahr')).toHaveAttribute('aria-invalid', 'true');
	// Korrektur B13: bleibender Fehlerrahmen 2 px --destructive wie überall (nicht nur der Fokusring)
	const frame = await page.getByLabel('Geburtsjahr').evaluate((el) => {
		const i = document.createElement('i'); i.style.cssText = 'display:none;color:var(--destructive)'; document.body.append(i);
		const want = getComputedStyle(i).color; i.remove();
		const cs = getComputedStyle(el);
		return { color: cs.borderTopColor, width: cs.borderTopWidth, want };
	});
	expect(frame).toEqual({ color: frame.want, width: '2px', want: frame.want });
	await page.getByLabel('Geburtsjahr').fill('1985');
	await page.getByRole('radio', { name: 'Mann' }).click();
	await page.getByLabel('Gewicht').fill('84');
	await page.getByLabel('Größe').fill('180');
	await next(page);

	await h1(page, 'Erfahrung und Zeit');
	await page.getByRole('radio', { name: /Weniger als 6 Monate/ }).click();
	await next(page);

	await h1(page, 'Deine Ziele');
	await page.getByRole('button', { name: 'Gesundheit' }).click();
	await next(page);

	await h1(page, 'Gesundheitsangaben');
	await next(page, 'Einwilligen');
	await expect.poll(() => db.consent.map((c) => `${c.kind}:${c.source}`)).toEqual(['a:register', 'b:onboarding']);

	await h1(page, 'Gesundheit');
	await page.getByRole('radio', { name: 'Nein' }).click();
	await page.getByRole('button', { name: 'Keine', exact: true }).click();
	await next(page);

	await h1(page, 'Dein Plan');
	const preview = page.locator('[data-plan-preview]');
	await expect(preview.locator('[data-head]')).toContainText('2× Kraft');
	await expect(preview.locator('[data-week-preview] li[data-day]')).toHaveCount(4); // 2× Kraft, 2× Ausdauer
	await expect(preview.locator('[data-week-preview] li', { hasText: 'Ruhetag' })).toHaveCount(1); // eine Zeile (B14)
	await expect(preview.locator('[data-week-preview] .restline [aria-hidden="true"]')).toHaveText('Ruhetage: Di · Do · So');
	// genau eine Hauptaktion, fest unten und ganz sichtbar
	await expect(page.locator('main button.primary, .ob-bar button.primary')).toHaveCount(1);
	await expect(bar(page).getByRole('button', { name: 'Plan übernehmen' })).toBeInViewport({ ratio: 1 });
	await next(page, 'Plan übernehmen');

	await h1(page, 'Dein Plan steht');
	await expect(page.locator('[data-week-done] li[data-day]')).toHaveCount(4);
	await expect(page.locator('[data-week-done] li', { hasText: 'Ruhetag' })).toHaveCount(1); // eine Zeile (B14)
	await expect(page.locator('[data-week-done] .restline [aria-hidden="true"]')).toHaveText('Ruhetage: Di · Do · So');
	const own = db.templates.filter((t) => t.user === 'u1' && !t.archived);
	expect(own.length).toBeGreaterThanOrEqual(3);
	expect(own.every((t) => t.format === 2)).toBe(true);
	const ids = own.map((t) => t.id);
	expect(db.user.notify.plan.every((e) => ids.includes(e.routine))).toBe(true);
	// Antworten: Profil, Körperdaten von heute, Trainingsprofil mit plan_applied (auf dem Gerät), Stand „done“
	expect(await local(page, 'profile')).toMatchObject({ birth_year: 1985, sex: 'm', weight_kg: 84, height_cm: 180 });
	expect((await local(page, 'body_log')).at(-1)).toMatchObject({ kg: 84 });
	const coachNow = await localCoach(page);
	expect(coachNow).toMatchObject({ experience: 'lt6m', medical_clearance: 'nein', restrictions: [] });
	expect(coachNow.goals).toEqual([{ key: 'gesundheit', weight: 2 }]);
	expect(coachNow.plan_applied).toMatch(/^\d{4}-\d\d-\d\d$/);
	expect(coachNow.days?.kraft).toBeUndefined(); // nur angezeigte Vorgabe, nicht gespeichert
	expect(db.patches.flatMap(plainIn)).toEqual([]);
	expect(db.user.onboarding).toMatchObject({ v: 1, state: 'done' });

	// Rückgängig: Routinen archiviert, Plan und plan_applied zurück, wieder beim Vorschlag
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await h1(page, 'Dein Plan');
	await expect.poll(() => db.templates.filter((t) => t.user === 'u1' && !t.archived).length).toBe(0);
	await expect.poll(async () => (await localCoach(page)).plan_applied).toBeUndefined();
	await expect.poll(() => db.user.onboarding.state).toBe('started'); // geht nach dem Rückgängig erst hoch
	// ohne Plan-Spalte „Aktuell“ voller Nullen (kein eigener Plan)
	await page.locator('[data-plan-preview]').getByText('Sätze je Muskelgruppe').click();
	await expect(page.locator('[data-plan-preview]').getByText('Aktuell', { exact: true })).toHaveCount(0);
	// ohne eigenen Plan und ohne Hinweis kein „Plan-Check: 0 Hinweise“ (Korrektur B2, B43)
	await expect(page.locator('[data-plan-preview]').getByText(/Plan-Check: 0 Hinweise/)).toHaveCount(0);

	// danach der Standardplan: das Soll folgt den Standardroutinen, nicht dem verworfenen Vorschlag
	await bar(page).getByRole('button', { name: 'Lieber den Standardplan' }).click();
	await h1(page, 'Dein Plan steht');
	await expect.poll(() => db.user.goal_log?.at(-1)).toMatchObject({ kraft: 2, zone2: 80 }); // Ausdauer inkl. Aufwärmen: 2 × (30 + 10)
	const std = db.templates.filter((t) => t.user === 'u1' && !t.archived).map((t) => t.id);
	expect(db.user.notify.plan.map((e) => e.routine).every((id) => std.includes(id))).toBe(true);
});

test('Ohne Gesundheitsangaben (B): „Gesundheit“ entfällt, im Trainingsprofil gesperrt mit Grund; „Einwilligen“ gibt sie frei', async ({ page }) => {
	const db = await start(page);
	await next(page, 'Los geht’s');
	await h1(page, 'Über dich');
	await bar(page).getByRole('button', { name: 'Ohne Angaben weiter' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await next(page);
	await h1(page, 'Deine Ziele');
	await next(page);
	await h1(page, 'Gesundheitsangaben');
	await expect(page.getByText(/Widerrufen kannst du jederzeit in den Einstellungen unter „Daten und Datenschutz“/)).toBeVisible();
	await bar(page).getByRole('button', { name: 'Ohne Gesundheitsangaben weiter' }).click();
	await h1(page, 'Dein Plan');
	expect(db.consent.map((c) => c.kind)).toEqual(['a']);
	expect((await localCoach(page)).restrictions).toBeUndefined();
	expect((await localCoach(page)).medical_clearance).toBeFalsy();

	// Trainingsprofil: Karte und „Gesundheit“ gesperrt mit Grund, ohne Knopf zum Hinzufügen
	await page.getByRole('button', { name: 'Später einrichten', exact: true }).click();
	await page.goto('/einstellungen/training');
	const res = page.locator('[data-b-locked="res"]');
	await expect(res).toContainText('braucht die App deine Einwilligung zu Gesundheitsangaben');
	await expect(page.getByRole('button', { name: 'Einschränkung hinzufügen' })).toHaveCount(0);
	// Grund nur in der Markierung, der Teaser wiederholt ihn nicht (Review F6)
	await expect(page.locator('#q-med > summary')).toContainText('Gesperrt');
	await expect(page.locator('#q-med > summary')).toContainText('Einwilligung fehlt');
	await expect(page.locator('#q-med > summary')).not.toContainText('ohne Einwilligung');
	await res.getByRole('button', { name: 'Einwilligen' }).click();
	await expect.poll(() => db.consent.map((c) => `${c.kind}:${c.given}:${c.source}`)).toEqual(['a:true:register', 'b:true:settings']);
	await expect(page.getByRole('button', { name: 'Einschränkung hinzufügen' })).toBeVisible();
	await expect(res).toHaveCount(0);
});

test('Konto ohne Einwilligung A (im Dashboard angelegt, u3): Pflichtbildschirm vor dem Onboarding, Outbox wartet bis zur Zustimmung', async ({ page }) => {
	const db = await mockApi(page, { preset: presetDashboard() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung\?ziel=/);
	await h1(page, 'Deine Daten');
	await expect(page.locator('main.cs')).toHaveAttribute('data-consent-mode', 'required');
	await expect(page.getByText('Ohne deine Einwilligung speichert die App nichts am Server.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Nicht jetzt' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible();
	// Wartendes auf dem Gerät (z. B. eine nachgetragene Einheit): bleibt, der Server bekommt nichts
	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{
		client_id: 'p1', tplKey: 'gk', doneSets: 0, doneCardio: 0, sessionId: null,
		session: { kind: 'kraft', started: new Date(Date.now() - 2 * 3600e3).toISOString(), duration_min: 60, phase: '', shoulder: 0, rpe: 0, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 12 }],
		cardio: []
	}])));
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await page.goto('/verlauf?tab=einheiten');
	await expect(page).toHaveURL(/\/einwilligung\?ziel=%2Fverlauf%3Ftab%3Deinheiten/); // jede Seite führt zurück
	await page.waitForTimeout(500);
	expect(db.sessions).toEqual([]);
	expect(db.consentBlocks || 0).toBe(0); // der Client hat gar nicht erst gesendet
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox')).length)).toBe(1);
	// Abmelden fragt nach; der Hinweis verspricht kein Hochladen ohne Einwilligung (Review F6)
	await page.getByRole('button', { name: 'Abmelden' }).click();
	const ask = page.getByRole('dialog', { name: 'Trotzdem abmelden?' });
	await expect(ask).toContainText('eine gespeicherte Einheit');
	await expect(ask).toContainText('erst einwilligen, dann lädt sie es von selbst hoch');
	await expect(ask).not.toContainText('sobald Netz da ist');
	await ask.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(ask).toBeHidden();
	// Zustimmen: A mit Serverzeit, danach lädt die Outbox hoch und es geht zum Ziel
	await page.locator('.cs-bar').getByRole('button', { name: 'Einwilligen' }).click();
	await expect.poll(() => db.consent.map((c) => `${c.kind}:${c.given}:${c.source}`)).toEqual(['a:true:onboarding']);
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten$/);
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox')).length)).toBe(0);
	// Onboarding danach ohne „Deine Daten“
	await page.goto('/willkommen');
	await h1(page, 'Willkommen');
	await next(page, 'Los geht’s');
	await h1(page, 'Über dich');
});

test('Konto ohne A: ohne Netz erst gesperrt im Onboarding (Pflicht, kein „ohne Angaben weiter“), mit Netz Zustimmung', async ({ page, context }) => {
	const db = await mockApi(page, { preset: presetDashboard() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	await context.setOffline(true);
	await expect(page.locator('.cs-bar').getByRole('button', { name: 'Einwilligen' })).toBeDisabled();
	await expect(page.locator('.cs-bar')).toContainText('Einwilligen geht nur mit Netz.');
	await context.setOffline(false);
	await page.locator('.cs-bar').getByRole('button', { name: 'Einwilligen' }).click();
	await expect.poll(() => db.consent.length).toBe(1);
	await expect(page).not.toHaveURL(/\/einwilligung/);
});

test('„Was fällt dir schwer?“ zeigt die BMI-Automatik mit „Nicht nötig“ statt als eigene Wahl', async ({ page }) => {
	await start(page);
	await next(page, 'Los geht’s');
	await h1(page, 'Über dich');
	await page.getByLabel('Gewicht').fill('112');
	await page.getByLabel('Größe').fill('178');
	await next(page);
	await h1(page, 'Erfahrung und Zeit');
	await next(page);
	await h1(page, 'Deine Ziele');
	await page.getByText('Was fällt dir schwer?').click();
	const auto = page.locator('[data-ease-auto]');
	await expect(auto).toContainText('Am Boden und Stoßbelastung: automatisch an (BMI ≥ 30)');
	await auto.getByRole('button', { name: 'Nicht nötig' }).click();
	await expect(auto).toHaveCount(0);
	await expect.poll(async () => (await localCoach(page)).prefs).toMatchObject({ floor: false, impact: false });
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(auto).toBeVisible();
});

test('Standardplan nur als Wahl: legt Kraft und Ausdauer an, Rückgängig archiviert; „Lieber den Standardplan“ am Vorschlag', async ({ page }) => {
	const db = await start(page);
	await page.getByRole('button', { name: 'Ohne Fragen: Standardplan nehmen' }).click();
	await h1(page, 'Dein Plan steht');
	await expect(page.getByText(/^Standardplan angelegt: 2× Kraft pro Woche, dazu 1× Ausdauer als Bonus\./)).toBeVisible();
	await expect.poll(() => db.templates.filter((t) => t.user === 'u1').map((t) => t.name)).toEqual(['Ganzkörper · Kraft', 'Ausdauer']);
	await expect.poll(() => db.user.onboarding.state).toBe('standard');
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await h1(page, 'Willkommen');
	await expect.poll(() => db.templates.filter((t) => t.user === 'u1' && !t.archived).length).toBe(0);
	// Auf dem Vorschlag als Rahmenknopf daneben
	await next(page, 'Los geht’s');
	for (let i = 0; i < 3; i++) await bar(page).getByRole('button', { name: 'Ohne Angaben weiter' }).click();
	await bar(page).getByRole('button', { name: 'Ohne Gesundheitsangaben weiter' }).click();
	await h1(page, 'Dein Plan');
	await expect(bar(page).getByRole('button', { name: 'Lieber den Standardplan' })).toBeVisible();
});

test('Rückgängig des Standardplans ohne Verbindung zum Konto: nichts archiviert, der Plan zeigt nie ins Leere (A32)', async ({ page }) => {
	const db = await start(page);
	await page.getByRole('button', { name: 'Ohne Fragen: Standardplan nehmen' }).click();
	await h1(page, 'Dein Plan steht');
	await expect.poll(() => db.templates.filter((t) => t.user === 'u1' && !t.archived).length).toBe(2);
	await page.route('**/api/collections/users/records/**', (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 503, json: { message: 'Wartung' } }) : r.fallback()));
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('Nicht zurückgenommen: Server gerade nicht erreichbar');
	expect(db.templates.filter((t) => t.user === 'u1' && !t.archived).length).toBe(2);
	const ids = db.templates.filter((t) => t.user === 'u1').map((t) => t.id);
	expect(db.user.notify.plan.filter((e) => e.routine).every((e) => ids.includes(e.routine))).toBe(true);
});

test('„Später“: nichts angelegt, Karte „Plan einrichten“ auf Start und /plan, führt zum gemerkten Schritt; Neuladen setzt fort', async ({ page }) => {
	const db = await start(page);
	await next(page, 'Los geht’s');
	await bar(page).getByRole('button', { name: 'Ohne Angaben weiter' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await page.reload();
	await h1(page, 'Erfahrung und Zeit'); // Neuladen: derselbe Schritt
	await page.getByRole('button', { name: 'Später einrichten', exact: true }).click();
	await expect(page).toHaveURL(/\/$/);
	expect(db.templates.filter((t) => t.user)).toEqual([]);
	expect(db.user.onboarding).toMatchObject({ state: 'later', step: 'training' });
	// der nie gewählte Standard-Wochenplan ist leer: keine geplanten Tage, kein Soll, keine Erinnerungen
	await expect.poll(() => db.user.notify?.plan).toEqual([]);
	const card = page.locator('[data-setup]');
	await expect(card).toBeVisible();
	await expect(page.locator('section.heute')).toHaveCount(0);
	await expect(page.locator('.days li[data-planned="kraft"], .days li[data-planned="ausdauer"]')).toHaveCount(0);
	// Korrektur A8: ohne goal_log kein Phantom-Soll („Kraft 0/2 · Zone 2 0/56 min“) für ein neues Konto
	await expect(page.locator('.days li')).toHaveCount(7);
	await expect(page.getByTestId('week-line').filter({ hasText: '/' })).toHaveCount(0);
	await expect(page.getByText(/56\smin/)).toHaveCount(0);
	// die globalen Standardvorlagen bleiben startbar (über den Tab „Plan“, Refresh 7. 12.)
	await expect(page.getByTestId('other-routine')).toContainText('Einheit starten');
	await card.getByRole('link', { name: 'Plan einrichten' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await page.goto('/');
	await card.getByRole('button', { name: /ausblenden/ }).click();
	await expect(card).toHaveCount(0);
	await expect.poll(() => db.user.onboarding?.hide).toBe(true);
	await page.goto('/plan');
	await expect(page.locator('[data-setup]')).toBeVisible();
	await expect(page.getByText('Ohne Trainingstag gibt es keine Erinnerungen und kein Soll.')).toBeVisible();
	// ein Einstieg statt zwei, kein Plan-Check zu einem nie gewählten Plan
	await expect(page.locator('a.suggest')).toHaveCount(0);
	await expect(page.getByRole('heading', { name: /Plan-Check/ })).toHaveCount(0);
	// Standardplan danach: die leere Woche bekommt Mo/Mi/Fr
	await page.locator('[data-setup]').click();
	await h1(page, 'Erfahrung und Zeit');
	await next(page);
	await next(page);
	await h1(page, 'Gesundheitsangaben'); // nach dem Neuladen ist die Antwort zu A wieder offen
	await bar(page).getByRole('button', { name: 'Ohne Gesundheitsangaben weiter' }).click();
	await h1(page, 'Dein Plan');
	await bar(page).getByRole('button', { name: 'Lieber den Standardplan' }).click();
	await h1(page, 'Dein Plan steht');
	await expect.poll(() => db.user.notify.plan.map((e) => e.day)).toEqual([1, 3, 5]);
	await expect(page.locator('[data-week-done] li:not(.rest)')).toHaveCount(3);
});

test('Offline: Fragen gehen, Anlegen nicht – Hinweis an der Hauptaktion', async ({ page, context }) => {
	const db = await start(page);
	await next(page, 'Los geht’s');
	await context.setOffline(true);
	await bar(page).getByRole('button', { name: 'Ohne Angaben weiter' }).click();
	await page.getByRole('radio', { name: /Mehr als 2 Jahre/ }).click();
	await next(page);
	await next(page);
	await h1(page, 'Gesundheitsangaben');
	await expect(bar(page).getByRole('button', { name: 'Einwilligen' })).toBeDisabled();
	await expect(bar(page)).toContainText('Die Gesundheitsfragen kannst du später im Trainingsprofil beantworten.');
	await bar(page).getByRole('button', { name: 'Ohne Gesundheitsangaben weiter' }).click();
	await h1(page, 'Dein Plan');
	await expect(bar(page)).toContainText('Anlegen geht nur mit Netz.');
	await next(page, 'Plan übernehmen');
	await expect(bar(page).getByRole('alert')).toContainText('Anlegen geht nur mit Netz.');
	expect(db.templates.filter((t) => t.user)).toEqual([]);
	await context.setOffline(false);
	// offline gespeichert; neues Konto: bis zum Einrichten der Verschlüsselung nur auf dem Gerät (F-E4)
	await expect.poll(async () => (await localCoach(page)).experience).toBe('gt2y');
	expect(db.patches.flatMap(plainIn)).toEqual([]);
});

test('„Rahmen ändern“ schreibt sofort ins Trainingsprofil, der Vorschlag rechnet neu', async ({ page }) => {
	await start(page);
	await next(page, 'Los geht’s');
	await bar(page).getByRole('button', { name: 'Ohne Angaben weiter' }).click();
	// Vorgabe der Minuten = Rahmen des Vorschlags (dieselbe Rechnung), ohne sie zu speichern
	const minutes = await page.getByRole('radiogroup', { name: 'Minuten je Kraft-Einheit' }).getByRole('radio', { checked: true }).textContent();
	await next(page);
	await next(page);
	await bar(page).getByRole('button', { name: 'Ohne Gesundheitsangaben weiter' }).click();
	await h1(page, 'Dein Plan');
	await page.getByText('Tage und Minuten ändern').click();
	await expect(page.getByRole('radiogroup', { name: 'Minuten je Kraft-Einheit' }).getByRole('radio', { checked: true })).toHaveText(minutes.trim());
	await expect(page.locator('[data-head]')).toContainText(`ca. ${minutes.trim()} min`);
	expect((await localCoach(page)).minutes).toBeUndefined();
	await page.getByRole('group', { name: 'Kraft: Tage pro Woche', exact: true }).getByRole('button', { name: /mehr$/ }).click();
	await expect(page.locator('[data-head]')).toContainText('3× Kraft');
	await expect.poll(async () => (await localCoach(page)).days?.kraft).toBe(3);
});

test('Bestandskonto: nie automatisch ins Onboarding', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('[data-setup]')).toHaveCount(0);
});

test('Bestandskonto noch nie gefragt: „Deine Daten“ einmal, freiwillig, ohne Sperre; „Nicht jetzt“ merkt es am Konto', async ({ page }) => {
	const db = await mockApi(page, { preset: presetAskPrivacy() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung\?ziel=%2F$/);
	await h1(page, 'Deine Daten');
	await expect(page.locator('main.cs')).toHaveAttribute('data-consent-mode', 'offer');
	// zweiter Kernpunkt: Bestandskonto ohne Verschlüsselung liest „unverschlüsselt“ statt eines Versprechens
	await expect(page.getByText(/derzeit unverschlüsselt am Server/)).toBeVisible();
	const bar = page.locator('.cs-bar');
	await expect(bar.getByRole('button', { name: 'Einwilligen' })).toBeDisabled();
	// ohne Sperre: Hochladen und Schreiben gehen weiter (alte App des Betreibers, D10)
	await bar.getByRole('button', { name: 'Nicht jetzt' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect.poll(() => db.user.onboarding?.privacy).toBe(24); // aktuelle Fassung (seit 1. 1. 2027: Ø Puls aus Health, Kalender beim Planen)
	expect(db.consent).toEqual([]);
	await page.reload();
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.waitForTimeout(400);
	await expect(page).toHaveURL(/\/$/); // einmal
	// aus den Einstellungen jederzeit: A und B freiwillig, beide mit Häkchen
	await page.goto('/einstellungen/daten');
	const set = page.locator('[data-consent-settings]');
	await expect(set.locator('[data-consent-a="none"]')).toBeVisible();
	await set.getByRole('link', { name: 'Einwilligen' }).click();
	await expect(page).toHaveURL(/\/einwilligung\?erneut/);
	await page.locator('label[data-consent="a"]').click();
	await page.locator('label[data-consent="b"]').click();
	await bar.getByRole('button', { name: 'Einwilligen' }).click();
	await expect.poll(() => db.consent.map((c) => `${c.kind}:${c.given}:${c.source}`)).toEqual(['a:true:onboarding', 'b:true:onboarding']);
	await expect(page).toHaveURL(/\/$/);
});

test('Neue Fassung der Datenschutzerklärung: Liste der Änderungen, Häkchen A, erteilte B als Stand, einmal je Fassung', async ({ page }) => {
	const db = await mockApi(page, { preset: presetAskPrivacy({ consent: [
		{ kind: 'a', given: true, text: 'a1', policy: 3, source: 'onboarding', at: '2026-12-05T09:00:00Z' },
		{ kind: 'b', given: true, text: 'b1', policy: 3, source: 'onboarding', at: '2026-12-05T09:00:00Z' }
	] }) });
	// Start blitzt nach dem Anmelden nicht auf (Review F6): weder Tab-Leiste noch Wochenkalender vor /einwilligung
	await page.addInitScript(() => {
		window.__startSeen = false;
		new MutationObserver(() => {
			if (location.pathname === '/' && document.querySelector('nav.tabbar, [data-testid="week-line"], .week')) window.__startSeen = true;
		}).observe(document, { childList: true, subtree: true });
	});
	// Anmeldung und Layout fragen den Stand beide ab. Kommt die Antwort an das Layout, während /einwilligung noch lädt, darf sie
	// die erste Navigation nicht abbrechen, sonst blitzt Start auf (2. 1. 2027).
	const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
	let first = true;
	await page.route('**/api/account/consent', async (r) => { if (first) { first = false; await wait(200); } await r.fallback(); });
	await page.route(/\/_app\/immutable\/nodes\//, async (r) => { await wait(500); await r.fallback(); });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	await h1(page, 'Datenschutz geändert');
	expect(await page.evaluate(() => window.__startSeen)).toBe(false);
	await page.locator('summary', { hasText: /ältere Fassungen/ }).click();
	await expect(page.getByText('Fassung 4', { exact: true })).toBeVisible();
	await expect(page.getByText('Fassung 5', { exact: true })).toBeVisible();
	await expect(page.getByText('Fassung 6', { exact: true })).toBeVisible();
	await expect(page.getByText('Fassung 7', { exact: true })).toBeVisible();
	await expect(page.getByText('Fassung 8', { exact: true })).toBeVisible();
	await expect(page.getByText(/Serie pausieren/)).toBeVisible();
	await expect(page.getByText('Fassung 3', { exact: true })).toHaveCount(0);
	// B schon erteilt: Stand statt leerem Häkchen (Review F6)
	await expect(page.locator('label[data-consent="b"]')).toHaveCount(0);
	// L-Z07: Stand als Schalter auf derselben Seite statt Link in die Einstellungen (keine Sackgasse)
	await expect(page.locator('[data-consent="b"]')).toContainText('Eingewilligt am 5.12.2026 – bleibt bestehen.');
	await expect(page.locator('[data-consent="b"]').getByRole('switch', { name: /^Gesundheitsangaben/ }).or(page.locator('[data-consent="b"] input[type=checkbox]'))).toBeChecked();
	await expect(page.getByText('Später änderst du das in den Einstellungen unter „Daten und Datenschutz“.')).toBeVisible();
	// Korrektur B2, B45: ein Häkchen, Grund ohne „erste Einwilligung“, Häkchen im ersten Blick über der Leiste (390 × 844)
	await page.setViewportSize({ width: 390, height: 844 });
	await page.evaluate(() => window.scrollTo(0, 0));
	await expect(page.locator('.cs-bar')).toContainText('Erst das Häkchen setzen oder „Nicht jetzt“.');
	const boxA = await page.locator('label[data-consent="a"] input').boundingBox();
	const barTop = (await page.locator('.cs-bar').boundingBox()).y;
	expect(boxA.y + boxA.height).toBeLessThanOrEqual(barTop);
	await page.locator('label[data-consent="a"]').click();
	await page.locator('.cs-bar').getByRole('button', { name: 'Einwilligen' }).click();
	await expect.poll(() => db.consent.slice(2).map((c) => `${c.kind}:${c.policy}:${c.source}`)).toEqual(['a:24:policy']);
	await expect(page).toHaveURL(/\/$/);
});

test('Neustart: mit Kraft-Routine zu „Plan aktualisieren“, „Ganz neuen Plan vorschlagen“ ab „Training“; ohne Routine aus dem Trainingsprofil', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/willkommen?neustart');
	await expect(page).toHaveURL(/\/plan\/aktualisieren$/);
	await page.goto('/plan');
	await page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' }).click();
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
	// Profil leer: erst „Über dich“ (G), dann „Training“
	await h1(page, 'Über dich');
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'restart');
	await bar(page).getByRole('button', { name: 'Ohne Angaben weiter' }).click();
	await h1(page, 'Erfahrung und Zeit');
	await expect(page.getByRole('button', { name: 'Los geht’s' })).toHaveCount(0);
	// alter Einstieg leitet weiter
	await page.goto('/plan?vorschlagen');
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
});

test('Neustart eines Bestandskontos mit widerrufener Einwilligung B: kein Schritt „Gesundheit“, Einschränkungen bleiben leer (Review F6)', async ({ page }) => {
	const p = presetRoutines();
	p.user.coach = { v: 1, restrictions: [] };
	p.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 80 };
	p.consent = [
		{ kind: 'a', given: true, text: 'a2', policy: 24, source: 'settings', at: '2026-12-05T09:00:00Z' },
		{ kind: 'b', given: false, text: 'b1', policy: 24, source: 'settings', at: '2026-12-05T09:01:00Z' }
	];
	const db = await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('link', { name: 'Ganz neuen Plan vorschlagen' }).click();
	await expect(page).toHaveURL(/\/willkommen\?neustart=neu$/);
	await h1(page, 'Erfahrung und Zeit');
	await expect(page.locator('main.ob')).toHaveAttribute('data-step', 'training');
	await next(page, 'Ohne Angaben weiter');
	await h1(page, 'Deine Ziele');
	await next(page, 'Ohne Angaben weiter');
	// direkt „Dein Plan“: weder „Gesundheit“ noch eine neue Frage nach B
	await h1(page, 'Dein Plan');
	await expect(page.getByRole('heading', { level: 1, name: /^Gesundheit/ })).toHaveCount(0);
	expect(db.consent.map((c) => `${c.kind}:${c.given}`)).toEqual(['a:true', 'b:false']);
	expect(db.patches.filter((x) => x.coach?.restrictions?.length)).toEqual([]);
});

test('Neustart ohne eigene Routine aus dem Trainingsprofil: Plan neu vorschlagen → „Training“', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ onboarding: { state: 'later', hide: true } }) });
	await login(page);
	await page.goto('/einstellungen/training');
	await page.getByRole('link', { name: /Plan neu vorschlagen/ }).click();
	await expect(page).toHaveURL(/\/willkommen\?neustart$/);
	await expect(page.locator('main.ob')).toHaveAttribute('data-onboarding', 'restart');
});

test.describe('Mitteilungen nach der ersten Einheit', () => {
	// Browser ohne iOS: Web Push möglich ('ok'); mit iPhone-Kennung käme der Installationshinweis
	test.use({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });

	test('Karte einmal, Link als Textknopf mit 44 px, „Nicht jetzt“ schließt; danach wieder ohne Karte', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
		const db = await mockApi(page, { preset: presetNewAccount({ standard: true }) });
		await login(page);
		await startRoutine(page);
		await endTraining(page);
		await page.getByRole('button', { name: 'Speichern', exact: true }).click();
		await expect(page.locator('main.done h1')).toBeVisible();
		const offer = page.locator('section.offer[data-offer="ok"]');
		await expect(offer).toBeVisible();
		await expect.poll(() => db.user.onboarding?.offer).toBe('shown');
		const link = offer.getByRole('link', { name: 'Wochenplan ansehen' });
		const later = offer.getByRole('button', { name: 'Nicht jetzt' });
		for (const width of [390, 360]) {
			await page.setViewportSize({ width, height: 844 });
			for (const el of [link, later, offer.getByRole('button', { name: 'Einschalten' })]) expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(44);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
		}
		// Farbe aus dem Token wie die übrigen Textknöpfe, nicht Browser-Blau
		const color = (l) => l.evaluate((el) => getComputedStyle(el).color);
		expect(await color(link)).toBe(await color(later));
		await later.click();
		await expect(offer).toHaveCount(0);
		await expect.poll(() => db.user.onboarding?.offer).toBe('closed');

		// zweite Einheit: keine Karte mehr
		await page.getByRole('link', { name: 'Fertig' }).click();
		await expect(page).toHaveURL(/\/$/);
		await startRoutine(page);
		await endTraining(page);
		await page.getByRole('button', { name: 'Speichern', exact: true }).click();
		await expect(page.locator('main.done h1')).toBeVisible();
		await expect(page.locator('section.offer')).toHaveCount(0);
	});
});
