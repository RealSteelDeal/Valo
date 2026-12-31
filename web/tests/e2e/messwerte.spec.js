import { test, expect, devices } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { mockApi, login } from '../helpers/mock-api.js';

// Eigene Messwerte (Paket 4, P4-3, Konzept docs/konzepte/koerper-p4.md 3.2): anlegen, eintragen, ausblenden,
// Verlauf, Einträge, CSV, offline, Tag löschen und Konto mit Verschlüsselung.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
const daysAgo = (n) => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const WADE = { key: 'uwade01', label: 'Wade', unit: 'cm', min: 20, max: 60 };
const STD = new Set(['date', 'kg', 'fat', 'waist', 'chest', 'arm', 'hip', 'thigh']);
// Kein PATCH von body_log trägt einen Schlüssel, den ältere Clients nicht kennen.
const bodyLogClean = (db) => db.patches.filter((p) => p.body_log).every((p) => p.body_log.every((e) => Object.keys(e).every((k) => STD.has(k))));

async function openKoerper(page) {
	await page.getByRole('link', { name: 'Körper', exact: true }).click();
	await page.getByText('Körperfett, Umfänge und mehr').click();
}

/** „Einträge“ ist seit E3 ein Akkordeon (V14 a): aufklappen, falls noch zu. */
async function openEntries(page) {
	const d = page.locator('#eintraege');
	if (!(await d.evaluate((e) => e.open))) await d.locator('summary').click();
}

test('anlegen mit Fehler erst nach dem Versuch, eintragen, Feldfehler, Einträge, Verlauf und CSV', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 80 };
	db.user.body_log = [{ date: daysAgo(3), kg: 80 }];
	await login(page);
	await openKoerper(page);

	await page.getByRole('button', { name: 'Messwert hinzufügen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Neuer Messwert' });
	await expect(sheet.getByRole('alert')).toHaveCount(0);
	await expect(sheet.getByRole('radio', { name: 'cm' })).toHaveAttribute('aria-checked', 'true');
	await sheet.getByRole('button', { name: 'Hinzufügen' }).click();
	await expect(sheet.getByText('Bitte einen Namen eingeben.')).toBeVisible();
	// L-V16: Bereich nach der Einheit vorbelegt, zugeklappt mit Kurzfassung; die Gruppe heißt wie die Kurzfassung „Erlaubter Bereich“
	await expect(sheet.getByText('Erlaubter Bereich: 10–200 cm')).toBeVisible();
	await expect(sheet.getByLabel('Von (cm)')).toBeHidden();
	await sheet.getByLabel('Name').fill('taille');
	await expect(sheet.getByText('„taille“ gibt es schon.')).toBeVisible();
	await sheet.getByLabel('Name').fill('Wade');
	await sheet.getByText('Erlaubter Bereich: 10–200 cm').click();
	await expect(sheet.getByRole('group', { name: 'Erlaubter Bereich' })).toBeVisible();
	await expect(sheet.getByLabel('Von (cm)')).toHaveValue('10');
	await sheet.getByLabel('Von (cm)').fill('60');
	await sheet.getByLabel('Bis (cm)').fill('20');
	await expect(sheet.getByText('Muss größer sein als „Von“.')).toBeVisible();
	await sheet.getByLabel('Von (cm)').fill('20');
	await sheet.getByLabel('Bis (cm)').fill('60');
	await sheet.getByRole('button', { name: 'Hinzufügen' }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByText('Messwert „Wade“ hinzugefügt.')).toBeVisible();
	await expect.poll(() => db.user.body_more?.defs?.map((d) => [d.label, d.unit, d.min, d.max])).toEqual([['Wade', 'cm', 20, 60]]);
	const key = db.user.body_more.defs[0].key;
	expect(key).toMatch(/^u[a-z0-9]{6}$/);

	// Eintragen: Feldfehler am eigenen Feld, dann gespeichert in body_more, nicht in body_log
	const wade = page.getByRole('textbox', { name: 'Wade (cm)' });
	await expect(page.locator('.fld', { has: wade }).getByText('Eigener')).toBeVisible();
	await wade.fill('90');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect(page.locator('.fld', { has: wade }).getByRole('alert')).toHaveText('Wade 20–60 cm');
	await expect(wade).toHaveAttribute('aria-invalid', 'true');
	await expect(wade).toHaveCSS('border-top-width', '2px');
	await wade.fill('38,5');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect.poll(() => db.user.body_more.log).toEqual([{ date: today(), v: { [key]: 38.5 } }]);
	expect(db.user.body_log).toEqual([{ date: daysAgo(3), kg: 80 }]);
	await openEntries(page);
	await expect(page.locator('.list').getByText('Wade 38,5 cm')).toBeVisible();

	// zweiter Wert über das Bearbeiten-Sheet eines älteren Tags
	await page.getByRole('button', { name: /: Eintrag bearbeiten$/ }).last().click();
	const edit = page.getByRole('dialog');
	// Feldfehler im Sheet am Feld
	await edit.getByLabel('Wade (cm)').fill('999');
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(edit.locator('.fld', { has: page.getByRole('textbox', { name: 'Wade (cm)' }) }).getByRole('alert')).toHaveText('Wade 20–60 cm');
	await expect(edit.getByLabel('Wade (cm)')).toHaveAttribute('aria-invalid', 'true');
	await edit.getByLabel('Wade (cm)').fill('37');
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.user.body_more.log.map((e) => [e.date, e.v[key]])).toEqual([[daysAgo(3), 37], [today(), 38.5]]);
	expect(db.user.body_log).toEqual([{ date: daysAgo(3), kg: 80 }]);
	expect(bodyLogClean(db)).toBe(true);

	// Verlauf: eigene Messwerte als Chips hinter den Standardwerten (genau einer gewählt)
	const chips = page.getByRole('radiogroup', { name: 'Wert' });
	await expect(chips.getByRole('radio')).toHaveText(['Gewicht', 'Wade']);
	await chips.getByRole('radio', { name: 'Wade' }).click();
	await expect(chips.getByRole('radio', { checked: true })).toHaveText('Wade');
	await expect(page.getByRole('img', { name: /^Wade im Verlauf/ })).toBeVisible();

	// CSV: eigene Spalte am Ende
	// Körper-CSV seit E2 unter Einstellungen, „Daten und Datenschutz“; auf Körper ein Textlink dorthin
	await page.getByRole('link', { name: 'CSV-Export in den Einstellungen' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/daten#export$/);
	const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Körperdaten als CSV' }).click()]);
	const csv = (await readFile(await dl.path(), 'utf8')).replace(/^﻿/, '').split('\r\n');
	expect(csv[0]).toBe('Datum;Gewicht (kg);Körperfett (%);Taille (cm);Brust (cm);Oberarm (cm);Hüfte (cm);Oberschenkel (cm);Wade (cm)');
	expect(csv).toContain(`${daysAgo(3)};80;;;;;;;37`);
	expect(csv).toContain(`${today()};;;;;;;;38,5`);
});

test('ausblenden mit Rückgängig, Werte bleiben, Standardwert ausblenden und wieder zeigen, Gewicht nie; 360 px', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 80 };
	db.user.body_log = [{ date: daysAgo(2), kg: 80, waist: 90 }];
	db.user.body_more = { v: 1, defs: [WADE], hide: [], log: [{ date: daysAgo(2), v: { uwade01: 38 } }] };
	await page.setViewportSize({ width: 360, height: 780 });
	await login(page);
	await openKoerper(page);
	await expect(page.getByRole('button', { name: 'Gewicht ausblenden' })).toHaveCount(0);
	// Ausblenden erst im Modus „Felder anpassen“ (V35)
	await expect(page.getByRole('button', { name: 'Wade ausblenden' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Felder anpassen' }).click();
	await expect(page.getByRole('button', { name: 'Gewicht ausblenden' })).toHaveCount(0);

	await page.getByRole('button', { name: 'Wade ausblenden' }).click();
	await expect(page.getByRole('textbox', { name: 'Wade (cm)' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.getByRole('textbox', { name: 'Wade (cm)' })).toBeVisible();
	await page.getByRole('button', { name: 'Wade ausblenden' }).click();
	await expect.poll(() => db.user.body_more.defs[0].off).toBe(true);
	expect(db.user.body_more.log).toEqual([{ date: daysAgo(2), v: { uwade01: 38 } }]);
	// Werte bleiben in Einträgen und Verlauf
	await openEntries(page);
	await expect(page.locator('.list').getByText('Wade 38 cm')).toBeVisible();
	await expect(page.getByRole('radiogroup', { name: 'Wert' }).getByRole('radio', { name: 'Wade' })).toHaveCount(1);

	// Standardwert: Taille ausblenden und wieder zeigen
	await page.getByRole('button', { name: 'Taille ausblenden' }).click();
	await expect(page.getByRole('textbox', { name: 'Taille (cm)' })).toHaveCount(0);
	await expect.poll(() => db.user.body_more.hide).toEqual(['waist']);
	await page.getByText('Ausgeblendete Messwerte (2)').click();
	await page.getByRole('button', { name: 'Wieder zeigen: Taille' }).click();
	await expect(page.getByRole('textbox', { name: 'Taille (cm)' })).toBeVisible();
	await expect.poll(() => db.user.body_more.hide).toEqual([]);

	// gleicher Name im Sheet holt den ausgeblendeten mit seinen Werten zurück
	await page.getByRole('button', { name: 'Messwert hinzufügen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Neuer Messwert' });
	await sheet.getByLabel('Name').fill('wade');
	await expect(sheet.getByText('„Wade“ ist ausgeblendet.')).toBeVisible();
	// Beim Ausblenden bleibt der Inhalt stehen (springt nicht auf „Hinzufügen“ mit Einheiten und Bereich)
	const frames = page.evaluate(() => new Promise((done) => {
		const out = [];
		const t0 = performance.now();
		const tick = () => {
			const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => x.textContent.includes('Neuer Messwert'));
			if (d) out.push(`${d.querySelector('button.primary')?.textContent.trim()} | ${d.querySelector('[role="radiogroup"]') ? 'Einheit' : '-'}`);
			if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
			else done(out);
		};
		requestAnimationFrame(tick);
	}));
	await sheet.getByRole('button', { name: 'Wieder zeigen' }).click();
	expect(new Set(await frames)).toEqual(new Set(['Wieder zeigen | -']));
	await expect(sheet).toBeHidden();
	await expect(page.getByRole('textbox', { name: 'Wade (cm)' })).toBeVisible();
	await expect.poll(() => 'off' in db.user.body_more.defs[0]).toBe(false);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Bearbeiten-Sheet: Eingaben einer Zeile bündig, auch wenn ein langer Name umbricht; 360 px', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 80 };
	db.user.body_log = [{ date: daysAgo(1), kg: 80 }];
	// Standardwerte sind 7 (ungerade): die beiden eigenen stehen daher nicht nebeneinander; „Gewicht“ + „Körperfett“ schon
	const LONG = { key: 'uhand01', label: 'Handgelenk links gemessen', unit: 'cm', min: 10, max: 30 };
	db.user.body_more = { v: 1, defs: [LONG, { ...WADE, key: 'uschl01', label: 'Schlaf', unit: '' }], hide: [], log: [{ date: daysAgo(1), v: { uhand01: 17 } }] };
	await page.setViewportSize({ width: 360, height: 780 });
	await login(page);
	await page.getByRole('link', { name: 'Körper', exact: true }).click();
	await openEntries(page);
	await page.getByRole('button', { name: /: Eintrag bearbeiten$/ }).first().click();
	const edit = page.getByRole('dialog');
	// beide in einem Zug messen: das Sheet gleitet beim Öffnen noch herein
	const names = ['Oberschenkel (cm)', 'Handgelenk links gemessen (cm)'];
	const [a, b] = await page.evaluate((ns) => ns.map((n) => {
		const label = [...document.querySelectorAll('[role="dialog"] label')].find((l) => l.textContent.trim() === n);
		const r = document.getElementById(label.htmlFor).getBoundingClientRect();
		return { y: r.y, height: r.height };
	}), names);
	// Oberschenkel (links) und Handgelenk (rechts, zwei Zeilen Beschriftung) teilen sich eine Zeile
	const lines = await edit.getByText('Handgelenk links gemessen (cm)').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || '16')));
	expect(lines).toBeGreaterThan(1);
	expect(Math.abs(a.y - b.y)).toBeLessThan(1);
	expect(Math.abs(a.height - b.height)).toBeLessThan(1);
});

test('gesperrtes Gerät: Hinweis statt Formular; mit Körperdaten auf dem Gerät kein Ausblenden, eingetippte Werte bleiben', async ({ page }) => {
	const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
	const db = await mockApi(page);
	Object.assign(db.user, { id: VEC.uid, e2e_on: true, crypt: VEC.crypt });
	await login(page);
	await page.getByRole('link', { name: 'Körper', exact: true }).click();
	// Seit F-E4: ohne lokalen Stand ist auch body_log gesperrt – Hinweis mit „Entsperren“ statt eines leeren Formulars (7.8)
	const locked = page.locator('.tl-locked');
	await expect(locked).toContainText('verschlüsselt und auf diesem Gerät noch gesperrt');
	await expect(locked.getByRole('link', { name: 'Entsperren' })).toHaveAttribute('href', '/einstellungen/sicherheit');
	await expect(page.getByLabel('Gewicht in kg')).toHaveCount(0);
	// Körperdaten schon auf dem Gerät (Klartext-Cache, 7.9), eigene Messwerte noch nicht: Formular, aber ohne Ausblenden
	await page.evaluate(() => localStorage.setItem('tl-body_log', JSON.stringify({ value: [], dirty: false })));
	await page.reload();
	await openKoerper(page);
	await expect(page.locator('.tl-locked')).toHaveCount(0);
	await expect(page.getByText('Eigene Messwerte sind verschlüsselt – erst auf diesem Gerät entsperren. Bis dahin lässt sich auch nichts ausblenden.')).toBeVisible();
	await page.getByRole('textbox', { name: 'Taille (cm)' }).fill('89');
	await expect(page.getByRole('button', { name: /ausblenden$/ })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Messwert hinzufügen' })).toHaveCount(0);
	await expect(page.getByRole('textbox', { name: 'Taille (cm)' })).toHaveValue('89');
});

test('offline eintragen und nachreichen; Tag löschen leert body_log und body_more', async ({ page }) => {
	let off = false;
	const db = await mockApi(page, { offline: () => off });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 80 };
	db.user.body_log = [{ date: daysAgo(5), kg: 81 }];
	db.user.body_more = { v: 1, defs: [WADE], hide: [], log: [] };
	await login(page);
	await openKoerper(page);

	off = true;
	await page.getByLabel('Gewicht in kg').fill('80');
	await page.getByRole('textbox', { name: 'Wade (cm)' }).fill('38');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect(page.getByText('Auf dem Gerät gespeichert – wird hochgeladen, sobald Netz da ist.')).toBeVisible();
	await openEntries(page);
	await expect(page.locator('.list').getByText('80 kg · Wade 38 cm')).toBeVisible();
	expect(db.user.body_more.log).toEqual([]);

	off = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect.poll(() => db.user.body_more.log).toEqual([{ date: today(), v: { uwade01: 38 } }]);
	await expect.poll(() => db.user.body_log).toEqual([{ date: daysAgo(5), kg: 81 }, { date: today(), kg: 80 }]);
	expect(bodyLogClean(db)).toBe(true);

	// Pflicht (koerper-p4.md 7.1): ein gelöschter Tag ist in beiden Feldern weg
	await page.getByRole('button', { name: /: Eintrag bearbeiten$/ }).first().click();
	const edit = page.getByRole('dialog');
	await edit.getByRole('button', { name: 'Eintrag löschen' }).click();
	await edit.getByRole('button', { name: 'Eintrag löschen' }).click();
	await expect.poll(() => db.user.body_log).toEqual([{ date: daysAgo(5), kg: 81 }]);
	await expect.poll(() => db.user.body_more.log).toEqual([]);
	await expect(page.locator('.list').getByText('Wade')).toHaveCount(0);
	// „Rückgängig“ bringt auch den eigenen Messwert zurück
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.body_more.log).toEqual([{ date: today(), v: { uwade01: 38 } }]);
	await expect.poll(() => db.user.body_log.length).toBe(2);
});

test('Konto mit Verschlüsselung: eigene Messwerte gehen nur als enc_body_more hinaus', async ({ page }) => {
	const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
	const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
	const db = await mockApi(page);
	Object.assign(db.user, { id: VEC.uid, e2e_on: true, crypt: VEC.crypt });
	await page.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await login(page);
	// Schlüssel liegt auf dem Gerät (nach „Entsperren“, F-E4): nicht extrahierbar in IndexedDB tl-vault
	await page.evaluate(async ({ uid, kid, dek }) => {
		const v = await import('/__vault/vault.js');
		const key = await v.importDek(new Uint8Array(dek.match(/../g).map((x) => parseInt(x, 16))));
		await v.keyStore().put(uid, { kid, key });
	}, { uid: VEC.uid, kid: VEC.kid, dek: VEC.hex.dek });
	await page.goto('/koerper');
	await page.getByText('Körperfett, Umfänge und mehr').click();
	await page.getByRole('button', { name: 'Messwert hinzufügen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Neuer Messwert' });
	await sheet.getByLabel('Name').fill('Wade');
	await sheet.getByText(/^Erlaubter Bereich/).click();
	await sheet.getByLabel('Von (cm)').fill('20');
	await sheet.getByLabel('Bis (cm)').fill('60');
	await sheet.getByRole('button', { name: 'Hinzufügen' }).click();
	await page.getByRole('textbox', { name: 'Wade (cm)' }).fill('38');
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	await expect.poll(() => db.patches.filter((p) => 'enc_body_more' in p).length).toBeGreaterThan(0);
	await openEntries(page);
	await expect(page.locator('.list').getByText('Wade 38 cm')).toBeVisible();
	// Gegenprobe: entschlüsselt steht der Messwert drin (Anlegen und Eintragen können zwei Uploads sein: auf den Wert warten)
	const decrypt = (blob) => page.evaluate(async ({ uid, kid, dek, blob }) => {
		const v = await import('/__vault/vault.js');
		const key = await v.importDek(new Uint8Array(dek.match(/../g).map((x) => parseInt(x, 16))));
		return v.decryptField(key, kid, uid, 'body_more', blob);
	}, { uid: VEC.uid, kid: VEC.kid, dek: VEC.hex.dek, blob });
	await expect.poll(async () => (await decrypt(db.user.enc_body_more)).log.length).toBe(1);
	expect(db.patches.some((p) => 'body_more' in p)).toBe(false);
	const blob = db.user.enc_body_more;
	expect(blob).toMatchObject({ v: 1, kid: VEC.kid });
	expect(JSON.stringify(db.patches)).not.toContain('Wade');
	const plain = await decrypt(blob);
	expect(plain.defs.map((d) => d.label)).toEqual(['Wade']);
	expect(plain.log.at(-1).v).toEqual({ [plain.defs[0].key]: 38 });
});
