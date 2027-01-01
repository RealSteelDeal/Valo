// Bedienungsprüfung (docs/pruefkatalog.md, Abschnitt I), Bereich Einstellungen und Konto: Aufgaben Z1–Z9, A1–A2 und
// Ergänzungen aus dem Wege-Inventar mit Tippzählung, Bildschirmen/Sheets und Scrollen. Nur Prüfung, kein Teil von test:e2e.
// Start: npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-einstellungen-konto.spec.js --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetNewAccount, startRoutine } from '../helpers/mock-api.js';
import { settingRow } from '../helpers/settings.js';
import { POLICY_VERSION } from '../../src/lib/consent.js';

const OUT = 'build-stats/bedienung/einstellungen-konto';
test.describe.configure({ mode: 'parallel' });

// Weg: zählt Tipps (Feld antippen + Eingabe = 1), Bildschirme/Sheets, ob vor einem Tipp gescrollt werden musste.
class Weg {
	constructor(page, id, task) {
		Object.assign(this, { page, id, task, taps: 0, screens: [], scroll: [], notes: [], log: [] });
		this.dir = `${OUT}/${test.info().project.name}`;
		mkdirSync(this.dir, { recursive: true });
	}
	screen(name) { this.screens.push(name); this.log.push(`[Bildschirm] ${name}`); }
	note(t) { this.notes.push(t); this.log.push(`[Notiz] ${t}`); }
	async visible(loc) {
		return loc.evaluate((el) => {
			const r = el.getBoundingClientRect();
			const bar = document.querySelector('nav.tabbar');
			const br = bar?.getBoundingClientRect();
			const inBar = bar?.contains(el);
			const bottom = !inBar && br && getComputedStyle(bar).position === 'fixed' && br.width > innerWidth / 2 && br.top > innerHeight / 2 ? br.top : innerHeight;
			return r.top >= 0 && r.bottom <= bottom + 1;
		}).catch(() => null);
	}
	async box(loc) { return loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.top + scrollY), vy: Math.round(r.top) }; }).catch(() => null); }
	async tap(loc, label, opts = {}) {
		loc = loc.first();
		await loc.waitFor({ state: 'attached', timeout: opts.timeout ?? 8000 });
		const vis = await this.visible(loc);
		const b = await this.box(loc);
		if (vis === false) this.scroll.push(label);
		this.taps++;
		this.log.push(`Tipp ${this.taps}: ${label}${vis === false ? ' (erst scrollen)' : ''}${b ? ` [${b.w}×${b.h} @y${b.vy}]` : ''}`);
		await loc.scrollIntoViewIfNeeded().catch(() => {});
		if (opts.check) await loc.check({ force: true });
		else await loc.click({ timeout: 8000, ...(opts.click || {}) });
		await this.page.waitForTimeout(opts.wait ?? 350);
	}
	async fill(loc, value, label) {
		loc = loc.first();
		await loc.waitFor({ state: 'attached', timeout: 8000 });
		const vis = await this.visible(loc);
		const b = await this.box(loc);
		if (vis === false) this.scroll.push(label);
		this.taps++;
		this.log.push(`Tipp ${this.taps}: ${label} = „${value}“${vis === false ? ' (erst scrollen)' : ''}${b ? ` [${b.w}×${b.h} @y${b.vy}]` : ''}`);
		await loc.scrollIntoViewIfNeeded().catch(() => {});
		await loc.fill(value);
		await this.page.waitForTimeout(200);
	}
	async snap(name, { full = false } = {}) {
		const p = this.page;
		await p.waitForTimeout(400);
		const base = `${this.dir}/${this.id}-${name}`;
		await p.screenshot({ path: `${base}.png` }).catch(() => {});
		if (full) await p.screenshot({ path: `${base}--ganz.png`, fullPage: true }).catch(() => {});
		const text = await p.evaluate(() => document.body.innerText).catch(() => '');
		const aria = await p.evaluate(() => [...document.querySelectorAll('[aria-label]')].filter((e) => e.checkVisibility?.() !== false).map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n')).catch(() => '');
		writeFileSync(`${base}.txt`, `${p.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
		this.log.push(`[Bild] ${this.id}-${name}.png`);
	}
	save(status = 'ok') {
		const rec = { task: this.task, taps: this.taps, screens: this.screens, scroll: this.scroll, notes: this.notes, status, log: this.log };
		writeFileSync(`${this.dir}/weg-${this.id}.json`, JSON.stringify(rec, null, 1));
	}
}

async function run(page, id, task, fn) {
	const w = new Weg(page, id, task);
	try { await fn(w); w.save('ok'); } catch (e) { w.note(`Abbruch: ${String(e.message).split('\n')[0]}`); await w.snap('abbruch'); w.save('abbruch'); }
}

const toSettings = async (w) => {
	await w.tap(w.page.locator('nav.tabbar a[href="/einstellungen"]'), 'Tab „Einstellungen“');
	await w.page.locator('main a.tl-acc-link').first().waitFor();
	w.screen('Einstellungen');
};
// Seit 28. 12. 2026 öffnet eine Zeile der Liste eine eigene Seite; Akkordeons gibt es nur noch im Trainingsprofil (`q-…`)
const acc = (page, id) => page.locator(id.startsWith('q-') ? `details#${id}` : 'main');
const openAcc = async (w, id, name) => {
	const row = id.startsWith('q-') ? acc(w.page, id).locator(':scope > summary') : settingRow(w.page, id);
	await w.tap(row, `${id.startsWith('q-') ? 'Akkordeon' : 'Zeile'} „${name}“`);
};

test('Z1 Trainingsprofil ändern, Einschränkung hinzufügen', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), consent: [{ kind: 'a', given: true, text: 'a1', policy: POLICY_VERSION, source: 'onboarding', at: '2026-12-01T10:00:00Z' }, { kind: 'b', given: true, text: 'b1', policy: POLICY_VERSION, source: 'onboarding', at: '2026-12-01T10:00:00Z' }] } });
	await login(page);
	await run(page, 'Z1a', 'Trainingsprofil: Erfahrung ändern und speichern', async (w) => {
		await toSettings(w);
		await w.snap('01-einstellungen', { full: true });
		await w.tap(page.locator('a.tl-acc-link[href="/einstellungen/training"]'), 'Karte „Dein Training“');
		w.screen('Trainingsprofil');
		await w.snap('02-trainingsprofil', { full: true });
		await openAcc(w, 'q-exp', 'Erfahrung');
		await w.tap(page.locator('#q-exp [role=radio]').nth(1), 'Antwort Erfahrung (2. Karte)');
		await w.snap('03-erfahrung-geaendert');
		await w.tap(page.locator('.savebar button.primary'), '„Speichern“ (Leiste unten)');
		await w.snap('04-gespeichert');
	});
	await run(page, 'Z1b', 'Einschränkung hinzufügen (Schulter, Überkopf meiden)', async (w) => {
		await page.goto('/');
		await toSettings(w);
		await w.tap(page.locator('a.tl-acc-link[href="/einstellungen/training"]'), 'Karte „Dein Training“');
		w.screen('Trainingsprofil');
		await w.tap(page.getByRole('button', { name: 'Einschränkung hinzufügen' }), '„Einschränkung hinzufügen“');
		w.screen('Sheet „Einschränkung“');
		await w.snap('01-sheet-leer');
		await w.tap(page.getByRole('dialog').getByRole('radio').first(), 'Bereich (1. Chip)');
		await w.snap('02-sheet-bereich', { full: true });
		const meiden = page.getByRole('dialog').getByRole('radio', { name: /^Meiden:/ }).first();
		await w.tap(meiden, 'erste Belastung „Meiden“');
		await w.tap(page.getByRole('dialog').getByRole('button', { name: 'Übernehmen' }), '„Übernehmen“');
		await w.snap('03-gespeichert', { full: true });
	});
	await run(page, 'Z1c', 'Trainingsprofil: Zurück mit ungespeicherter Änderung', async (w) => {
		await page.goto('/einstellungen/training');
		w.screen('Trainingsprofil');
		await openAcc(w, 'q-day', 'Alltag');
		await w.tap(page.locator('#q-day [role=radio]').first(), 'Bewegung: erste Wahl');
		await w.tap(page.getByRole('link', { name: /Zurück/ }).or(page.getByRole('button', { name: /Zurück/ })), 'Zurück');
		await w.snap('01-zurueck-mit-aenderung');
		w.note(`URL nach Zurück: ${page.url()}`);
	});
});

test('Z2 Mitteilungen einrichten', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'Z2', 'Mitteilungen: Akkordeon, aktivieren, eine Art abschalten', async (w) => {
		await toSettings(w);
		await openAcc(w, 'mitteilungen', 'Mitteilungen');
		await w.snap('01-offen', { full: true });
		const btn = page.getByRole('button', { name: 'Mitteilungen einschalten' });
		if (await btn.count()) { await w.tap(btn, '„Mitteilungen einschalten“', { wait: 1200 }); await w.snap('02-nach-aktivieren'); }
		else w.note('Kein Knopf „Mitteilungen einschalten“ (Browser ohne Push bzw. „Erst installieren“).');
		const pre = acc(page, 'mitteilungen').locator('summary').filter({ hasText: 'Arten vorab wählen' });
		if (await pre.count()) await w.tap(pre, '„Arten vorab wählen“');
		const sw = acc(page, 'mitteilungen').getByRole('switch').or(acc(page, 'mitteilungen').locator('input[type=checkbox]')).nth(2);
		await w.tap(sw, 'Schalter „Ausgefallenes nachholen“', { wait: 1200 });
		await w.snap('03-art-geaendert', { full: true });
	});
});

test('Z3 Aussehen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'Z3', 'Theme „Puls“ und Dunkel wählen', async (w) => {
		await toSettings(w);
		await openAcc(w, 'darstellung', 'Darstellung');
		await w.snap('01-offen', { full: true });
		await w.tap(acc(page, 'darstellung').getByRole('radio', { name: /Puls/ }), 'Theme „Puls“');
		await w.tap(acc(page, 'darstellung').getByRole('radio', { name: 'Dunkel' }), 'Modus „Dunkel“');
		await w.snap('02-puls-dunkel', { full: true });
	});
});

test('Z4 Scheiben und Gewichtsschritte (M2)', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-14T07:30:00Z') });
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'Z4a', 'Scheiben einrichten – Einstieg über Einstellungen', async (w) => {
		await toSettings(w);
		await openAcc(w, 'scheiben', 'Scheiben und Gewichte');
		await w.snap('01-scheiben', { full: true });
	});
	await run(page, 'Z4b', 'Scheibenrechner und Gewichtsschritt in der Einheit (Langhantel bzw. Kurzhantel)', async (w) => {
		await page.goto('/');
		await startRoutine(page);
		w.taps++; w.log.push('Tipp 1: Einheit starten (Start)');
		await page.locator('main article.it').first().waitFor();
		w.screen('Einheit');
		// zur ersten Satz-Übung
		for (let i = 0; i < 8 && !(await page.locator('main article.it[data-type=sets]').count()); i++) {
			await w.tap(page.locator('.stepnav .nav.next:not(.endbtn)'), 'Weiter zum nächsten Schritt');
			const chk = page.locator('main article.it [aria-label^="Erledigt"][aria-pressed="false"]');
			if (await page.locator('main article.it[data-type=sets]').count()) break;
			if (await chk.count()) await chk.first().click().catch(() => {});
		}
		await w.snap('01-uebung', { full: true });
		const cards = page.locator('main article.it[data-type=sets]');
		const names = await cards.locator('h3').allInnerTexts();
		w.note(`Satz-Übungen im Schritt: ${names.join(' | ')}`);
		const kg = page.locator('input[aria-label^="Gewicht "]').first();
		if (await kg.count()) {
			const lab = await kg.getAttribute('aria-label');
			const around = await kg.evaluate((el) => el.closest('article')?.innerText.slice(0, 400));
			w.note(`Gewichtsfeld: aria-label „${lab}“, Karte: ${JSON.stringify(around)}`);
		}
		await w.tap(page.getByRole('button', { name: new RegExp(`^Mehr zu ${names[0]?.split('\n')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).or(page.locator('main article.it[data-type=sets] button.more')), `„⋯ Mehr zu ${names[0]}“`);
		w.screen('Sheet „Mehr zu …“');
		await w.snap('02-mehr-sheet');
		const sheetText = await page.getByRole('dialog').last().innerText().catch(() => '');
		w.note(`Mehr-Sheet: ${JSON.stringify(sheetText.slice(0, 300))}`);
		const plat = page.getByRole('dialog').last().getByRole('button', { name: /Scheiben|Gewichtsschritt/ });
		await w.tap(plat, '„Scheiben/Gewichtsschritt“ im Mehr-Sheet');
		w.screen('Sheet „Verlauf und Notiz“ (Abschnitt Scheiben)');
		await w.snap('03-verlauf-sheet', { full: true });
		const tgl = page.getByRole('dialog').last().getByRole('switch', { name: /Mit Scheiben beladen/ }).or(page.getByRole('dialog').last().getByLabel('Mit Scheiben beladen'));
		if (await tgl.count()) {
			await w.tap(tgl, 'Schalter „Mit Scheiben beladen“');
			await w.snap('04-scheiben-an', { full: true });
			const t = await page.getByRole('dialog').last().innerText();
			w.note(`Sheet nach „Mit Scheiben“: ${JSON.stringify(t.slice(t.indexOf('Scheibenrechner'), t.indexOf('Scheibenrechner') + 300))}`);
		} else w.note('Kein Schalter „Mit Scheiben beladen“ (Übung nicht Gewicht × Wdh.)');
		await page.keyboard.press('Escape');
		await page.waitForTimeout(400);
		// Scheibenrechner öffnen (Sheet): Bezug des Zielgewichts
		const calc = page.getByRole('button', { name: /Scheiben/ }).first();
		if (await calc.count()) {
			await w.tap(calc, 'Scheibenrechner-Knopf an der Übung');
			w.screen('Sheet „Scheiben – …“');
			await w.snap('05-scheibenrechner');
			w.note(`Scheibenrechner: ${JSON.stringify((await page.getByRole('dialog').last().innerText().catch(() => '')).slice(0, 300))}`);
			const link = page.getByRole('link', { name: 'Scheiben einstellen' });
			if (await link.count()) {
				await w.tap(link, 'Link „Scheiben einstellen“');
				w.screen('Einstellungen #scheiben');
				await w.snap('06-scheiben-einstellen', { full: true });
				w.note(`Nach Link: ${page.url()}; TabBar sichtbar: ${await page.locator('nav.tabbar').isVisible().catch(() => false)}`);
			}
		} else w.note('Kein Scheibenrechner-Knopf an der Übung gefunden.');
		// Andere Satz-Übungen: Gewichtsfelder mit Bezug?
		await page.goto('/einheit');
		await page.waitForTimeout(800);
		const labels = await page.locator('input[aria-label^="Gewicht "]').evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-label')} | placeholder=${e.placeholder} | nachbar=${(e.parentElement?.innerText || '').trim().slice(0, 40)}`));
		w.note(`Gewichtsfelder: ${JSON.stringify(labels)}`);
	});
});

test('Z5 Verschlüsselung einrichten', async ({ page }) => {
	const p = presetRoutines();
	const n = presetNewAccount();
	const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
	const templates = p.templates.map((t) => ({ ...t, user: VEC.uid }));
	await mockApi(page, { preset: { ...p, templates, consent: n.consent, user: { ...n.user, notify: p.user?.notify, id: VEC.uid, created: '2026-12-05 09:00:00.000Z' } } });
	await page.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8') }));
	await login(page);
	await run(page, 'Z5', 'Verschlüsselung einrichten bis eingeschaltet', async (w) => {
		await toSettings(w);
		await w.tap(page.locator('#verschluesselung'), 'Zeile „Verschlüsselung“');
		w.screen('Verschlüsselung');
		await w.snap('01-seite', { full: true });
		await w.tap(page.getByRole('button', { name: 'Verschlüsselung einrichten' }).or(page.getByRole('button', { name: 'Einrichten' })), '„Verschlüsselung einrichten“');
		await w.snap('02-schritt');
		const p1 = page.getByLabel('Passphrase', { exact: true });
		if (!(await p1.count())) await w.tap(page.locator('main button.primary'), 'Hauptaktion (nächster Schritt)');
		await w.snap('03-passphrase');
		await w.fill(page.getByLabel('Passphrase', { exact: true }), 'Blaue Scheibe am Abend 17', 'Passphrase');
		await w.fill(page.getByLabel('Passphrase wiederholen'), 'Blaue Scheibe am Abend 17', 'Passphrase wiederholen');
		await w.tap(page.getByRole('button', { name: 'Weiter' }), '„Weiter“', { wait: 2500 });
		await page.getByRole('heading', { name: 'Schreib diesen Code auf' }).waitFor({ timeout: 20000 });
		w.screen('Code aufschreiben');
		await w.snap('04-code', { full: true });
		const blocks = await page.locator('.codeblocks li span').allTextContents();
		const label = await page.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent();
		const k = Number(label.match(/Block (\d)/)[1]);
		await w.tap(page.getByLabel('Ich habe den Code sicher notiert'), 'Häkchen „Code notiert“', { check: true });
		await w.fill(page.getByLabel(/^Zur Kontrolle: Block \d abtippen/), blocks[k - 1], `Block ${k} abtippen`);
		await w.tap(page.getByRole('button', { name: 'Verschlüsselung einschalten' }), '„Verschlüsselung einschalten“', { wait: 3000 });
		await w.snap('05-fertig', { full: true });
	});
});

test('Z6 Export, Abmelden, Konto löschen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'Z6a', 'Daten exportieren (alles als Datei)', async (w) => {
		await toSettings(w);
		await openAcc(w, 'daten', 'Daten');
		await w.snap('01-daten', { full: true });
		const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
		const b = acc(page, 'daten').getByRole('button').first();
		w.note(`Erster Knopf in „Daten“: ${await b.innerText()}`);
		await w.tap(b, 'Export-Knopf', { wait: 1500 });
		const d = await dl;
		w.note(d ? `Download: ${d.suggestedFilename()}` : 'Kein Download ausgelöst (evtl. Zwischenschritt)');
		await w.snap('02-nach-export');
	});
	await run(page, 'Z6b', 'Abmelden', async (w) => {
		await page.goto('/');
		await toSettings(w);
		await w.tap(page.locator('.logout button'), '„Abmelden“', { wait: 1200 });
		await w.snap('01-nach-abmelden');
		if (await page.getByRole('dialog').count()) { w.screen('Sheet Abmelden'); w.note('Rückfrage beim Abmelden'); }
		w.note(`URL: ${page.url()}`);
	});
	await login(page);
	await run(page, 'Z6c', 'Konto löschen (bis zur Rückfrage)', async (w) => {
		await toSettings(w);
		await openAcc(w, 'konto-loeschen', 'Konto löschen');
		await w.tap(acc(page, 'konto-loeschen').getByRole('button', { name: 'Konto löschen' }), '„Konto löschen“');
		w.screen('Sheet Konto löschen');
		await w.snap('01-sheet', { full: true });
		w.note(`Sheet: ${JSON.stringify((await page.getByRole('dialog').last().innerText()).slice(0, 600))}`);
	});
});

test('Z7 Freunde einladen', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	db.about = { ...db.about, operator_ok: true };
	await login(page);
	await run(page, 'Z7', 'Freund einladen bis Code/Link teilen', async (w) => {
		await toSettings(w);
		await openAcc(w, 'freunde', 'Freunde');
		await page.waitForTimeout(800);
		await w.snap('01-freunde', { full: true });
		await w.tap(acc(page, 'freunde').getByRole('button', { name: 'Freund einladen' }), '„Freund einladen“', { wait: 1200 });
		w.screen('Sheet Code');
		await w.snap('02-code-sheet');
		w.note(`Sheet: ${JSON.stringify((await page.getByRole('dialog').last().innerText()).slice(0, 500))}`);
	});
});

test('Z8 Puls-Import (Kurzbefehl)', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'Z8', 'Import-Schlüssel erzeugen und Anleitung öffnen', async (w) => {
		await toSettings(w);
		await openAcc(w, 'puls', 'Puls & Verbindungen');
		await w.snap('01-puls', { full: true });
		await w.tap(page.getByRole('button', { name: 'Import-Schlüssel erzeugen' }), '„Import-Schlüssel erzeugen“', { wait: 1200 });
		await w.snap('02-schluessel', { full: true });
		await w.tap(page.locator('#health-puls summary').filter({ hasText: 'Kurzbefehl' }), '„So richtest du den Kurzbefehl ein“');
		await w.snap('03-anleitung', { full: true });
	});
});

test('Z9 Fehler oder Idee melden', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'Z9', 'Idee melden von den Einstellungen', async (w) => {
		await toSettings(w);
		const b = page.getByRole('button', { name: 'Fehler oder Idee melden' });
		const box = await w.box(b.first());
		w.note(`Melden-Knopf: ${JSON.stringify(box)}`);
		await w.tap(b, 'Sprechblase „Fehler oder Idee melden“ (oben rechts)');
		w.screen('Sheet Melden');
		await w.snap('01-sheet');
		await w.fill(page.getByRole('dialog').locator('textarea'), 'Gewicht je Seite wäre praktisch.', 'Text');
		await w.tap(page.getByRole('dialog').getByRole('button', { name: 'Senden' }), '„Senden“', { wait: 1200 });
		await w.snap('02-gesendet');
	});
});

test('Z10–Z12 Körperprofil, Passwort ändern, Gesundheitsangaben widerrufen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'Z10', 'Körperprofil: Größe ändern', async (w) => {
		await toSettings(w);
		await openAcc(w, 'koerperprofil', 'Körperprofil');
		await w.fill(acc(page, 'koerperprofil').getByLabel('Größe (cm)'), '181', 'Größe (cm)');
		await page.waitForTimeout(1200);
		await w.snap('01-gespeichert', { full: true });
	});
	await run(page, 'Z11', 'Passwort ändern', async (w) => {
		await page.goto('/');
		await toSettings(w);
		await openAcc(w, 'anmeldung', 'Anmeldung');
		await w.tap(page.getByRole('button', { name: 'Passwort ändern' }), '„Passwort ändern“');
		w.screen('Sheet Passwort');
		await w.snap('01-sheet');
		const inputs = page.getByRole('dialog').locator('input[type=password], input[type=text]');
		const n = await inputs.count();
		for (let i = 0; i < n; i++) await w.fill(inputs.nth(i), i === 0 ? 'x' : 'neues-passwort-1', `Passwortfeld ${i + 1}`);
		await w.tap(page.getByRole('dialog').locator('button.primary'), 'Hauptaktion im Sheet', { wait: 1500 });
		await w.snap('02-nach-speichern');
	});
	await run(page, 'Z12', 'Datenschutz: Einwilligungen ansehen/ändern', async (w) => {
		await page.goto('/');
		await toSettings(w);
		await openAcc(w, 'datenschutz', 'Datenschutz');
		await page.waitForTimeout(600);
		await w.snap('01-datenschutz', { full: true });
		w.note(`Akkordeon: ${JSON.stringify((await acc(page, 'datenschutz').innerText()).slice(0, 700))}`);
	});
});

test('A1 Registrieren mit Einladungscode, Onboarding bis Plan', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-14T07:30:00Z') });
	const inDays = (n) => new Date(Date.parse('2026-12-14T07:30:00Z') + n * 86400000).toISOString();
	const db = await mockApi(page, { preset: { regCodes: [{ code: '7KQ4M2XD', inviter: 'Lena', expires: inDays(10) }] } });
	db.about = { ...db.about, operator_ok: true };
	await run(page, 'A1a', 'Registrieren: Code abtippen über die Anmeldeseite', async (w) => {
		await page.goto('/');
		w.screen('Anmelden');
		await w.snap('01-login', { full: true });
		await w.tap(page.getByRole('link', { name: 'Mit Einladungscode registrieren' }), '„Mit Einladungscode registrieren“');
		w.screen('Registrieren: Code');
		await w.snap('02-code');
		await w.fill(page.getByLabel('Einladungscode'), '7kq4 m2xd', 'Einladungscode');
		await w.tap(page.getByRole('button', { name: 'Code prüfen' }), '„Code prüfen“', { wait: 900 });
		w.screen('Registrieren: Formular');
		await w.snap('03-formular', { full: true });
		await w.fill(page.getByLabel('E-Mail'), 'sam@example.at', 'E-Mail');
		await w.fill(page.locator('#rg-pw'), 'geheim-12345', 'Passwort');
		await w.tap(page.locator('label[data-consent=a]'), 'Häkchen Einwilligung A');
		await w.snap('04-formular-ausgefuellt');
		await w.tap(page.getByRole('button', { name: 'Konto anlegen' }), '„Konto anlegen“', { wait: 1500 });
		await page.waitForURL(/willkommen/, { timeout: 10000 });
		w.screen('Willkommen');
		await w.snap('05-willkommen', { full: true });
		// Onboarding mit den Vorgaben bis zum Plan (kürzester Weg: Hauptaktion, wo nötig Pflichtauswahl)
		const bar = page.locator('.ob-bar');
		for (let i = 0; i < 12; i++) {
			const step = await page.locator('main.ob').getAttribute('data-step');
			if (step === 'fertig') break;
			const prim = bar.locator('button.primary');
			const txt = (await prim.innerText().catch(() => '')).trim();
			w.screen(`Onboarding: ${step}`);
			await w.snap(`06-ob-${String(i).padStart(2, '0')}-${step}`, { full: true });
			if (step === 'gesundheit') {
				const nein = page.getByRole('radio', { name: 'Nein' });
				if (await nein.count()) await w.tap(nein, 'Ärztlich klären: „Nein“');
				const keine = page.getByRole('button', { name: 'Keine', exact: true });
				if (await keine.count()) await w.tap(keine, 'Einschränkungen „Keine“');
			}
			await w.tap(prim, `Hauptaktion „${txt}“ (${step})`, { wait: 1200 });
		}
		await w.snap('07-fertig', { full: true });
		w.note(`Ende: ${page.url()} · Schritt ${await page.locator('main.ob').getAttribute('data-step').catch(() => '-')}`);
	});
});

test('A1b Registrieren über Link mit Code', async ({ page }) => {
	const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();
	const db = await mockApi(page, { preset: { regCodes: [{ code: '7KQ4M2XD', inviter: 'Lena', expires: inDays(10) }, { code: 'ABCD2345', inviter: '', expires: inDays(-1) }] } });
	db.about = { ...db.about, operator_ok: true };
	await run(page, 'A1b', 'Registrieren über den Einladungslink, Fehler vor dem Ausfüllen', async (w) => {
		await page.goto('/registrieren#code=7kq4-m2xd');
		await page.locator('main.reg[data-step=form]').waitFor();
		w.screen('Registrieren: Formular (Code aus Link)');
		await w.snap('01-formular', { full: true });
		const btn = page.getByRole('button', { name: 'Konto anlegen' });
		w.note(`„Konto anlegen“ sichtbar ohne Scrollen: ${await w.visible(btn)} · gesperrt: ${await btn.isDisabled()}`);
		await w.tap(page.locator('label[data-consent=a]'), 'Häkchen Einwilligung A');
		await w.tap(btn, '„Konto anlegen“ (leer)');
		await w.snap('02-fehler', { full: true });
		await w.tap(page.getByRole('button', { name: 'Anderen Code eingeben' }), '„Anderen Code eingeben“');
		await w.fill(page.getByLabel('Einladungscode'), 'ABCD-2345', 'abgelaufener Code');
		await w.tap(page.getByRole('button', { name: 'Code prüfen' }), '„Code prüfen“', { wait: 900 });
		await w.snap('03-abgelaufen');
	});
});

test('A2 Anmelden, Fehler, Passwort vergessen', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), resetCodes: [{ code: '2345ABCD', expires: new Date(Date.now() + 1800000).toISOString() }] } });
	await run(page, 'A2a', 'Anmelden', async (w) => {
		await page.goto('/');
		w.screen('Anmelden');
		await w.snap('01-login', { full: true });
		await w.fill(page.locator('input[type=email]'), 'test@example.at', 'E-Mail');
		await w.fill(page.locator('input[type=password]'), 'x', 'Passwort');
		await w.tap(page.locator('button:text-is("Anmelden")'), '„Anmelden“', { wait: 2000 });
		w.screen('Start');
		await w.snap('02-start');
	});
	await page.evaluate(() => localStorage.clear());
	await run(page, 'A2b', 'Anmelden mit falschem Passwort', async (w) => {
		await page.goto('/');
		await w.fill(page.locator('input[type=email]'), 'test@example.at', 'E-Mail');
		await w.fill(page.locator('input[type=password]'), 'falsch', 'Passwort');
		await w.tap(page.locator('button:text-is("Anmelden")'), '„Anmelden“', { wait: 1500 });
		await w.snap('01-fehler', { full: true });
	});
	await run(page, 'A2c', 'Passwort vergessen bis „Passwort setzen“', async (w) => {
		await page.goto('/');
		await w.fill(page.locator('input[type=email]'), 'test@example.at', 'E-Mail');
		await w.tap(page.getByRole('button', { name: 'Passwort vergessen?' }), '„Passwort vergessen?“');
		w.screen('Sheet Passwort vergessen');
		await w.snap('01-sheet', { full: true });
		await w.tap(page.getByRole('button', { name: 'Code schicken' }), '„Code schicken“');
		const fs = page.getByRole('dialog', { name: 'Neues Passwort' });
		await w.fill(fs.getByLabel('Code'), '2345-MAPA', 'Code');
		await w.fill(fs.getByLabel('Neues Passwort'), 'neues-passwort-1', 'Neues Passwort');
		await w.tap(fs.getByRole('button', { name: 'Passwort setzen' }), '„Passwort setzen“', { wait: 2000 });
		await w.snap('02-danach');
		w.note(`URL: ${page.url()}`);
	});
});

test('A3 Einwilligung neue Fassung, Konto ohne A', async ({ browser }) => {
	const cases = [['A3a', 'Datenschutz geändert: neu zustimmen', { ...presetRoutines(), consent: [{ kind: 'a', given: true, text: 'a1', policy: 11, source: 'onboarding', at: '2026-12-01T10:00:00Z' }, { kind: 'b', given: true, text: 'b1', policy: 11, source: 'onboarding', at: '2026-12-01T10:00:00Z' }] }],
		['A3b', 'Konto ohne Einwilligung (Pflicht)', null]];
	for (const [id, task, preset] of cases) {
		const ctx = await browser.newContext({ ...test.info().project.use });
		const page = await ctx.newPage();
		const { presetDashboard } = await import('../helpers/mock-api.js');
		await mockApi(page, { preset: preset || presetDashboard() });
		await run(page, id, task, async (w) => {
			await page.goto('/');
			await w.fill(page.locator('input[type=email]'), 'test@example.at', 'E-Mail');
			await w.fill(page.locator('input[type=password]'), 'x', 'Passwort');
			await w.tap(page.locator('button:text-is("Anmelden")'), '„Anmelden“', { wait: 3000 });
			w.screen(`Einwilligung (${page.url().split('/').pop()})`);
			await w.snap('01-einwilligung', { full: true });
			const a = page.locator('label[data-consent=a]');
			if (await a.count()) await w.tap(a, 'Häkchen A');
			const prim = page.locator('.cs-bar button.primary');
			if (await prim.count()) await w.tap(prim, `Hauptaktion „${(await prim.innerText()).trim()}“`, { wait: 2000 });
			await w.snap('02-danach');
			w.note(`URL danach: ${page.url()}`);
		});
		await ctx.close();
	}
});

test('Einstellungen: erster Blick und Anker', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await run(page, 'X1', 'Einstellungen erster Blick, Anker #scheiben, #mitteilungen', async (w) => {
		await toSettings(w);
		await w.snap('01-erster-blick', { full: true });
		const rows = await page.locator('main a.tl-acc-link').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return `${e.innerText.replace(/\n/g, ' / ')} @${Math.round(r.top)} h${Math.round(r.height)}`; }));
		w.note(`Zeilen: ${JSON.stringify(rows)}`);
		w.note(`Viewport: ${JSON.stringify(page.viewportSize())}`);
		for (const a of ['scheiben', 'mitteilungen', 'erfolge']) {
			await page.goto(`/einstellungen#${a}`);
			await page.waitForTimeout(900);
			await w.snap(`02-anker-${a}`);
			w.note(`Anker #${a}: Seite=${new URL(page.url()).pathname}`);
		}
	});
});
