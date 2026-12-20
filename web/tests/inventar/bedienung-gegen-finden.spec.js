// Gegenprüfung Bedienung „Finden, gleiche Bedienung, Komplexität“ (Prüfkatalog I5, I6, A6; 14. 12. 2026).
// Kein Test im engeren Sinn: misst Bildschirme (Zählung), spielt Suchwege mit Tippzählung durch und prüft, ob gleiche
// Aufgaben gleich bedient werden. Ausgabe build-stats/bedienung/gegen-finden/<projekt>/ (Bilder, JSON).
// Start: npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-gegen-finden.spec.js --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions, startRoutine, goToStep, endTraining } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/gegen-finden';
test.use({ actionTimeout: 8000, navigationTimeout: 20000 });
const dir = () => { const d = `${OUT}/${test.info().project.name}`; mkdirSync(d, { recursive: true }); return d; };
const save = (name, data) => writeFileSync(`${dir()}/${name}.json`, JSON.stringify(data, null, 1));
async function shot(page, name, full = false) {
	await page.waitForTimeout(350);
	await page.screenshot({ path: `${dir()}/${name}.png`, fullPage: full }).catch(() => {});
}

const PLAN = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }
];
const at = (iso, sets) => ({ started: iso, kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 55, shoulder: 1, rpe: 7, sets, cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }] });
const SETS = (kg) => [{ key: 'bp', kg, reps: 12 }, { key: 'bp', kg, reps: 11 }, { key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 30, reps: 12 }];
function stock() {
	const p = presetRoutines();
	p.user.notify = { ...p.user.notify, plan: PLAN };
	const hist = [at('2026-11-23T15:00:00Z', SETS(55)), at('2026-11-27T15:00:00Z', SETS(57.5)), at('2026-11-30T15:00:00Z', SETS(57.5)),
		{ started: '2026-12-02T07:00:00Z', kind: 'ausdauer', title: 'Mittwoch · Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 35 }] },
		at('2026-12-04T15:00:00Z', SETS(60)), at('2026-12-07T15:00:00Z', SETS(60)), at('2026-12-11T15:00:00Z', SETS(60))];
	return { ...p, ...presetSessions(hist), body_log: [{ id: 'b1', user: 'u1', date: '2026-12-10', kg: 92.4 }, { id: 'b2', user: 'u1', date: '2026-12-12', kg: 92.1 }] };
}

// Zählung eines Bildschirms: alles Sichtbare in main bzw. im offenen Sheet, „erster Blick“ = über TabBar/Leiste
function count(page, scope = 'main') {
	return page.evaluate((scope) => {
		const root = scope === 'sheet' ? [...document.querySelectorAll('[role=dialog]')].at(-1) : document.querySelector('main') || document.body;
		if (!root) return null;
		const bars = [...document.querySelectorAll('nav.tabbar, .stepnav, .savebar, .ob-bar, .tl-savebar, .bar-bottom')].map((e) => e.getBoundingClientRect().top).filter((t) => t > 0);
		const limit = Math.min(innerHeight, ...bars);
		const shut = (el) => { let d = el.closest('details'); while (d) { if (!d.open && el.closest('summary')?.parentElement !== d) return true; d = d.parentElement?.closest('details'); } return false; };
		const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0' && !el.closest('[inert]') && !shut(el); };
		const first = (el) => { const r = el.getBoundingClientRect(); return r.top < limit && r.bottom > 0; };
		const q = (sel) => [...root.querySelectorAll(sel)].filter(vis);
		const both = (sel) => { const all = q(sel); return [all.length, all.filter(first).length]; };
		const txt = (sel) => q(sel).map((e) => (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60));
		return {
			url: location.pathname + location.search + location.hash,
			scrollScreens: Math.round((document.documentElement.scrollHeight / innerHeight) * 10) / 10,
			akkordeons: both('details'),
			akkordeonsOffen: q('details[open]').length,
			schalter: both('input[role=switch]'),
			knoepfe: both('button'),
			links: both('a[href]'),
			eingaben: both('input:not([type=checkbox]):not([type=radio]), select, textarea'),
			auswahlgruppen: both('[role=radiogroup], [role=tablist]'),
			infoKnoepfe: both('.tl-info'),
			hinweise: both('.tl-msg, .tipcard, .tl-bubble, .mute, small'),
			tipps: both('.tipcard, .tipline'),
			karten: both('.card, [data-slot=card]'),
			textKnoepfe: both('.tl-textbtn'),
			menues: txt('button[aria-label^="Mehr zu"], button[aria-label*="Optionen"], button[aria-label="Mehr zur Routine"]'),
			sheetOeffner: both('[aria-haspopup=dialog]'),
			primaer: txt('button.primary, a.primary, a.btn.primary').concat(txt('[data-slot=button].primary')).filter((v, i, a) => a.indexOf(v) === i),
			fragen: both('fieldset, [role=radiogroup] legend, .q, .question')
		};
	}, scope);
}

async function setup(page, iso = '2026-12-14T15:00:00Z') {
	await page.clock.install({ time: new Date(iso) });
	const db = await mockApi(page, { preset: stock() });
	await login(page);
	return db;
}

// Alle Akkordeons der Seite aufklappen, Text sammeln (Suche nach einer Funktion „irgendwo auf der Seite“)
async function openAll(page) {
	for (let r = 0; r < 3; r++) await page.evaluate(() => document.querySelectorAll('main details:not([open])').forEach((d) => (d.open = true)));
	await page.waitForTimeout(200);
	return page.evaluate(() => document.querySelector('main').innerText);
}
const visibleText = (page) => page.evaluate(() => (document.querySelector('main') || document.body).innerText);

test('K Komplexität je Bildschirm', async ({ page }) => {
	test.setTimeout(240_000);
	await setup(page);
	const res = {};
	const screens = [
		['start', '/'], ['plan', '/plan'], ['verlauf-ueberblick', '/verlauf'], ['verlauf-uebungen', '/verlauf?tab=uebung'],
		['verlauf-ausdauer', '/verlauf?tab=ausdauer'], ['verlauf-schulter', '/verlauf?tab=schulter'], ['verlauf-einheiten', '/verlauf?tab=einheiten'],
		['koerper', '/koerper'], ['koerper-aktivitaet-neu', '/koerper/aktivitaet?neu'], ['koerper-fotos', '/koerper/fotos'],
		['einstellungen', '/einstellungen'], ['einstellungen-training', '/einstellungen/training'], ['einstellungen-sicherheit', '/einstellungen/sicherheit'],
		['plan-routine', '/plan/routine?id=own_gk'], ['plan-uebungen', '/plan/uebungen'], ['plan-aktualisieren', '/plan/aktualisieren'],
		['einheit-nachtragen', '/einheiten/bearbeiten?neu'], ['einheit-ansehen', '/einheiten/bearbeiten?id=ps6'], ['ueber', '/ueber']
	];
	for (const [name, path] of screens) {
		await page.goto(path);
		await page.waitForTimeout(900);
		res[name] = await count(page);
		await shot(page, `k-${name}`);
		if (name === 'einstellungen' || name === 'einstellungen-training' || name === 'verlauf-ueberblick' || name === 'koerper') {
			await openAll(page);
			res[`${name}-alles-offen`] = await count(page);
			await shot(page, `k-${name}-alles-offen`, true);
		}
	}
	await page.goto('/');
	await startRoutine(page);
	await page.getByRole('button', { name: /Steuerung öffnen/ }).waitFor();
	res['einheit-schritt1'] = await count(page);
	await shot(page, 'k-einheit-schritt1');
	await goToStep(page, 'Beinpresse');
	res['einheit-kraft'] = await count(page);
	await shot(page, 'k-einheit-kraft');
	await page.getByRole('button', { name: 'Mehr zu Beinpresse' }).first().click();
	await page.getByRole('dialog').waitFor();
	res['einheit-menue-uebung'] = await count(page, 'sheet');
	await shot(page, 'k-einheit-menue-uebung');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	res['einheit-steuerung'] = await count(page, 'sheet');
	await shot(page, 'k-einheit-steuerung');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await endTraining(page);
	res['einheit-abschluss'] = await count(page);
	await shot(page, 'k-einheit-abschluss');
	save('komplexitaet', res);
});

// Ein Suchweg: Aufgabe, wo man zuerst sucht (erwartet), gefundene Stelle, Tipps und Fehlabzweige
test('F Finden: Suchwege mit Tippzählung', async ({ page }) => {
	test.setTimeout(280_000);
	await setup(page);
	const out = [];
	const rec = (o) => out.push(o);

	// S2 andere Routine starten: Start → „Andere Routine starten“ springt in den Tab Plan
	await page.goto('/');
	await page.waitForTimeout(600);
	const other = page.getByTestId('other-routine');
	const otherVisibleFirst = await other.isVisible() && (await other.boundingBox()).y < page.viewportSize().height - 80;
	await other.click();
	await page.waitForTimeout(800);
	const rBox = await page.locator('#routinen').boundingBox().catch(() => null);
	const activeTab = await page.locator('nav.tabbar [aria-current=page]').innerText().catch(() => '');
	await shot(page, 'f-s2-nach-andere-routine');
	rec({ id: 'S2', task: 'Andere Routine starten', url: page.url(), routinenImBlick: !!rBox && rBox.y < page.viewportSize().height && rBox.y >= 0, zeileImErstenBlickStart: otherVisibleFirst, aktiverTab: activeTab.trim(), taps: 2 });

	// E10/E19: in der Einheit. Wo ist „Verwerfen“, „Übung hinzufügen“, „Beenden“?
	await page.goto('/');
	await startRoutine(page);
	await page.getByRole('button', { name: /Steuerung öffnen/ }).waitFor();
	const e1 = await visibleText(page);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = await page.getByRole('dialog', { name: 'Übersicht' }).innerText();
	await shot(page, 'f-e-uebersicht');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await goToStep(page, 'Beinpresse');
	const e2 = await visibleText(page);
	await page.getByRole('button', { name: 'Mehr zu Beinpresse' }).first().click();
	const more = await page.getByRole('dialog').innerText();
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	const ctl = await page.getByRole('dialog').innerText();
	await shot(page, 'f-e19-steuerung');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	const all = [e1, ov, e2, more, ctl].join('\n');
	rec({ id: 'E19', task: 'Einheit verwerfen', inEinheitSichtbar: /verwerfen/i.test(e1 + e2), inUebersicht: /verwerfen/i.test(ov), inMenueUebung: /verwerfen/i.test(more), inSteuerung: /verwerfen/i.test(ctl), weg: 'Uhr/„⋯“ oben rechts → Einheit verwerfen → Ja, verwerfen', taps: 3 });
	rec({ id: 'E10', task: 'Übung hinzufügen (Einheit)', irgendwo: /Übung hinzufügen|Übungen hinzufügen/.test(all), inMenueUebung: more.replace(/\s+/g, ' ').slice(0, 200) });
	rec({ id: 'E18', task: 'Einheit beenden', inUebersicht: /Einheit beenden/.test(ov), inSteuerung: /Einheit beenden/.test(ctl), stepnavBeenden: await page.locator('.stepnav .endbtn').count() });
	// Swap nach erstem Satz noch möglich?
	const swapBefore = await page.getByRole('button', { name: 'Alternative für Beinpresse' }).count();
	await page.locator('section.step .it', { hasText: 'Beinpresse' }).locator('.set.next').first().click();
	await page.waitForTimeout(500);
	const swapAfter = await page.getByRole('button', { name: 'Alternative für Beinpresse' }).count();
	await page.locator('.rest').getByRole('button', { name: /^Weiter/ }).first().click().catch(() => {});
	await page.waitForTimeout(300);
	await page.getByRole('button', { name: 'Mehr zu Beinpresse' }).first().click();
	const moreAfter = await page.getByRole('dialog').innerText();
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	rec({ id: 'E10b', task: 'Übung tauschen nach 1. Satz', tauschKnopfVorher: swapBefore, tauschKnopfNachher: swapAfter, tauschImMenue: /tausch|Alternative/i.test(moreAfter) });
	// Satz löschen in der Einheit: Satz antippen → Sheet
	await page.locator('section.step .it', { hasText: 'Beinpresse' }).locator('.set[aria-pressed=true]').first().click();
	const edit = await page.getByRole('dialog').innerText().catch(() => '');
	await shot(page, 'f-e8-satz-aendern');
	await page.getByRole('dialog').getByRole('button', { name: 'Satz löschen' }).click().catch(() => {});
	await page.waitForTimeout(400);
	const toastLive = await page.locator('[data-undo-toast]').innerText().catch(() => '');
	rec({ id: 'E8', task: 'Satz löschen (Einheit)', sheet: edit.replace(/\s+/g, ' ').slice(0, 160), rueckfrage: false, rueckgaengig: /Rückgängig/.test(toastLive), taps: 2 });
	// M1 Puls am Cardio-Teil: Feld „Puls“ auf der Timer-Karte?
	await goToStep(page, 'Aufwärmen').catch(() => {});
	const warm = await visibleText(page);
	const hrFields = await page.locator('main section.step input[aria-label*="Puls"]').count();
	await shot(page, 'f-m1-cardio-karte');
	rec({ id: 'M1', task: 'Puls je Cardio-Teil', pulsFeldAmTeil: hrFields, text: warm.replace(/\s+/g, ' ').slice(0, 220) });
	await endTraining(page);
	const fin = await page.locator('main').innerText();
	rec({ id: 'M1b', task: 'Puls im Abschluss', pulsSichtbarOhneAufklappen: /Ø Puls/.test(fin), akkordeons: await page.locator('main details').count() });
	await page.getByRole('button', { name: 'Zurück zur Einheit' }).click().catch(() => {});
	await page.waitForTimeout(300);
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit verwerfen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Ja, verwerfen' }).click();
	await page.waitForURL(/\/$/).catch(() => {});

	// Z4 Gewichtsschritt und Scheiben: in den Einstellungen?
	await page.goto('/einstellungen');
	await page.waitForTimeout(800);
	const setFirst = await visibleText(page);
	const setAll = await openAll(page);
	rec({ id: 'Z4', task: 'Scheiben und Gewichtsschritte', scheibenSichtbarZugeklappt: /Scheibe/.test(setFirst), scheibenOffen: /Verfügbare Scheiben/.test(setAll), gewichtsschrittInEinstellungen: /Gewichtsschritt/.test(setAll), akkordeonTitelMitScheiben: 'Im Studio' });
	rec({ id: 'Z8', task: 'Puls-Import (Kurzbefehl)', zugeklappt: /Kurzbefehl|Puls-Import/.test(setFirst), offen: /Kurzbefehl|Puls-Import|importier/i.test(setAll) });
	rec({ id: 'Z6', task: 'Abmelden / Export / Konto löschen', abmeldenZugeklappt: /Abmelden/.test(setFirst), exportZugeklappt: /CSV|Export|Datei/.test(setFirst), loeschenZugeklappt: /Konto löschen/.test(setFirst) });
	rec({ id: 'Z2', task: 'Mitteilungen einrichten', zugeklappt: /Mitteilungen/.test(setFirst) });
	rec({ id: 'Z1', task: 'Einschränkung hinzufügen', zugeklappt: /Einschränkung/.test(setFirst), trainingsprofilLink: /Trainingsprofil|Dein Training/.test(setFirst) });
	await shot(page, 'f-einstellungen-alles-offen', true);

	// V8 CSV aus dem Verlauf: Link landet auf /einstellungen#daten – ist das Akkordeon offen und im Blick?
	await page.goto('/verlauf?tab=einheiten');
	await page.waitForTimeout(800);
	await page.goto('/verlauf');
	await page.waitForTimeout(800);
	const csv = page.getByRole('link', { name: 'CSV-Export in den Einstellungen' });
	const csvVisible = await csv.count() ? (await csv.boundingBox())?.y : null;
	if (await csv.count()) await csv.click();
	await page.waitForTimeout(900);
	const daten = page.locator('details#daten');
	const datenOpen = await daten.evaluate((d) => d.open).catch(() => null);
	const datenY = (await daten.boundingBox().catch(() => null))?.y;
	await shot(page, 'f-v8-nach-csv-link');
	rec({ id: 'V8', task: 'CSV-Export', linkY: csvVisible, viewport: page.viewportSize().height, url: page.url(), datenOffen: datenOpen, datenY, taps: 3 });

	// K3 sonstige Aktivität: Verlauf „Nachtragen“ bietet sie an?
	await page.goto('/verlauf');
	await page.waitForTimeout(600);
	await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
	await page.waitForTimeout(700);
	const nach = await visibleText(page);
	rec({ id: 'K3', task: 'Sonstige Aktivität eintragen', ueberVerlaufNachtragen: /Sonstige Aktivität/.test(nach), aufStart: 'Schnellzugriff wählbar', aufKoerper: 'Knopf „Aktivität eintragen“' });

	// K2 Zielgewicht: Körper erster Blick
	await page.goto('/koerper');
	await page.waitForTimeout(800);
	const k = await visibleText(page);
	const zielBox = await page.getByText('Ziel festlegen').first().boundingBox().catch(() => null);
	await shot(page, 'f-k2-koerper');
	rec({ id: 'K2', task: 'Zielgewicht setzen', zielFestlegenY: zielBox?.y ?? null, viewport: page.viewportSize().height, alsKnopf: await page.getByRole('button', { name: /Ziel festlegen/ }).count(), text: /Ziel/.test(k) });
	// K1 korrigieren: Einträge-Akkordeon
	rec({ id: 'K1', task: 'Gewicht eines früheren Tags korrigieren', eintraegeZugeklappt: await page.locator('details#eintraege').evaluate((d) => !d.open).catch(() => null) });

	// P1 Wochenplan: Tag antippen → „Ändern“ → Sheet
	await page.goto('/plan');
	await page.waitForTimeout(700);
	await page.locator('[data-week] li[data-day] .dbtn').nth(2).click();
	await page.waitForTimeout(200);
	const detail = await page.locator('[data-detail]').innerText().catch(() => '');
	await page.locator('[data-detail] button').click();
	await page.waitForTimeout(500);
	const daySheet = await page.getByRole('dialog').innerText().catch(() => '');
	await shot(page, 'f-p1-tag-sheet');
	await page.keyboard.press('Escape');
	rec({ id: 'P1', task: 'Ruhetag zum Trainingstag machen', detailzeile: detail.replace(/\s+/g, ' '), sheet: daySheet.replace(/\s+/g, ' ').slice(0, 220), speichern: 'sofort je Antippen, Rückgängig im Hinweis', taps: 3 });

	// S3 Woche umplanen: nur am Dienstag nach verpasstem Montag sichtbar
	save('finden', out);
});

test('M Muster: gleiche Aufgabe, gleiche Bedienung?', async ({ page }) => {
	test.setTimeout(240_000);
	await setup(page);
	const out = [];
	// Routine löschen: Plan „⋯“ (steht im Wochenplan) gegenüber Editor „⋯“
	await page.goto('/plan');
	await page.waitForTimeout(700);
	await page.getByRole('button', { name: 'Mehr zu Ganzkörper · Krafttag', exact: true }).click();
	const planMenu = await page.getByRole('dialog').innerText();
	await shot(page, 'm-plan-menue');
	await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
	await page.waitForTimeout(300);
	const planAsk = await page.getByRole('dialog').innerText();
	await shot(page, 'm-plan-loeschen-frage');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	out.push({ id: 'del-routine-plan', menue: planMenu.replace(/\s+/g, ' '), rueckfrage: /löschen\?/.test(planAsk), text: planAsk.replace(/\s+/g, ' ').slice(0, 200) });
	await page.goto('/plan/routine?id=own_gk');
	await page.waitForTimeout(800);
	await page.getByRole('button', { name: 'Mehr zur Routine' }).click();
	const edMenu = await page.getByRole('dialog').innerText();
	await shot(page, 'm-editor-menue');
	await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
	await page.waitForTimeout(900);
	const after = page.url();
	const toast = await page.locator('[data-undo-toast]').innerText().catch(() => '');
	await shot(page, 'm-editor-nach-loeschen');
	out.push({ id: 'del-routine-editor', menue: edMenu.replace(/\s+/g, ' '), urlDanach: after, rueckfrage: false, hinweis: toast });
	await page.locator('[data-undo-toast] button').click().catch(() => {});
	await page.waitForTimeout(600);

	// Einheit ansehen → Bearbeiten: Satz löschen (×) sofort?
	await page.goto('/einheiten/bearbeiten?id=ps6');
	await page.waitForTimeout(900);
	await shot(page, 'm-einheit-ansicht', true);
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await page.waitForTimeout(500);
	await page.locator('details').first().evaluate(() => {}).catch(() => {});
	const ext = page.locator('button.extoggle').first();
	if (await ext.count()) await ext.click();
	await page.waitForTimeout(300);
	const before = await page.locator('button.rm[aria-label*="löschen"]').count();
	await page.locator('button.rm[aria-label*="löschen"]').first().click().catch(() => {});
	await page.waitForTimeout(400);
	const afterRm = await page.locator('button.rm[aria-label*="löschen"]').count();
	const dlg = await page.getByRole('dialog').count();
	const t2 = await page.locator('[data-undo-toast]').innerText().catch(() => '');
	await shot(page, 'm-bearbeiten-satz-weg', true);
	out.push({ id: 'del-set-bearbeiten', vorher: before, nachher: afterRm, rueckfrage: dlg > 0, rueckgaengig: /Rückgängig/.test(t2), stepper: await page.locator('main .st, main .stp').count(), steuerungInEinheitStepper: 'ja (−/+ je Feld)' });

	// Körper: Eintrag löschen über Einträge-Akkordeon
	await page.goto('/koerper');
	await page.waitForTimeout(800);
	await page.locator('details#eintraege summary').click().catch(() => {});
	await page.waitForTimeout(300);
	await page.locator('details#eintraege li button').first().click().catch(() => {});
	await page.waitForTimeout(400);
	const ks = await page.getByRole('dialog').innerText().catch(() => '');
	await shot(page, 'm-koerper-eintrag');
	out.push({ id: 'edit-body-entry', sheet: ks.replace(/\s+/g, ' ').slice(0, 200) });
	await page.keyboard.press('Escape');

	// Speichern-Muster: Körperprofil (sofort) gegenüber Größe/Ziel-Sheet (Knopf) – gleiche Felder Größe/Gewicht
	await page.goto('/einstellungen#koerperprofil');
	await page.waitForTimeout(900);
	const prof = await page.locator('details#koerperprofil').innerText().catch(() => '');
	await shot(page, 'm-koerperprofil');
	out.push({ id: 'save-profile', felder: /Größe/.test(prof) && /Gewicht/.test(prof), speichernKnopf: await page.locator('details#koerperprofil button.primary').count() });
	save('muster', out);
});
