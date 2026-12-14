// Gegenprüfung Bedienung (14. 12. 2026): ganze Studiotage mit Tippzählung, iPhone 12 und iPad (hoch/quer).
// Nur Inventar, kein Test im engeren Sinn. Start:
// npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-gegen-studio.spec.js --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetSessions } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/gegen-studio';
mkdirSync(OUT, { recursive: true });

const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const _IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

// Routine „Brust & Rücken“: Aufwärmen 8 min, 6 Übungen à 3 Sätze (Langhantel- und Kurzhantel-Bankdrücken), Ausdauer 20 min.
const KRAFT = [
	['lh_bank', 3, '8–10', 120], ['kh_schraeg', 3, '10–12', 90], ['lz', 3, '10–12', 90],
	['kh_rudern_sb', 3, '10–12', 90], ['bi', 3, '12', 60], ['tr', 3, '12', 60]
];
function routineBT(base) {
	return {
		...base, id: 'own_bt', key: 'bt.x', name: 'Brust & Rücken', kind: 'kraft', sort: 3,
		blocks: [
			{ id: 'warm', name: 'Aufwärmen', hint: '', optional: false, type: 'cardio', minutes: 8, cardio: { role: 'warm', zone2: false, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 }, items: [{ id: 'warm-0', exercise: 'warm', seconds: 480 }] },
			{ id: 'kraft', name: 'Kraft', hint: '', optional: false, type: 'sets', minutes: 40, items: KRAFT.map(([k, sets, reps, rest], i) => ({ id: `kraft-${k}-${i}`, exercise: k, sets, reps, rest })) },
			{ id: 'cardio', name: 'Ausdauer', hint: '', optional: false, type: 'cardio', minutes: 20, cardio: { role: 'main', zone2: true, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 }, items: [{ id: 'cardio-0', exercise: 'z2', seconds: 1200 }] }
		]
	};
}
function routineAus(base) {
	return {
		...base, id: 'own_aus', key: 'aus.x', name: 'Ausdauer lang', kind: 'ausdauer', sort: 4,
		blocks: [
			{ id: 'cardio', name: 'Ausdauer', hint: '', optional: false, type: 'cardio', minutes: 40, cardio: { role: 'main', zone2: true, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 }, items: [{ id: 'cardio-0', exercise: 'z2', seconds: 2400 }] }
		]
	};
}
const PLAN = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_bt', optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_aus', optional: false },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_bt', optional: false }
];
const HSETS = (kg) => [
	...[0, 1, 2].map(() => ({ key: 'lh_bank', kg, reps: 9 })), ...[0, 1, 2].map(() => ({ key: 'kh_schraeg', kg: 16, reps: 11 })),
	...[0, 1, 2].map(() => ({ key: 'lz', kg: 45, reps: 11 })), ...[0, 1, 2].map(() => ({ key: 'kh_rudern_sb', kg: 18, reps: 11 })),
	...[0, 1, 2].map(() => ({ key: 'bi', kg: 25, reps: 12 })), ...[0, 1, 2].map(() => ({ key: 'tr', kg: 25, reps: 12 }))
];
function stock() {
	const p = presetRoutines();
	const base = p.templates[0];
	p.templates = [...p.templates, routineBT(base), routineAus(base)];
	p.user.notify = { ...p.user.notify, plan: PLAN };
	const hist = [
		{ started: '2026-12-07T15:00:00Z', kind: 'kraft', template: 'own_bt', title: 'Brust & Rücken', duration_min: 70, shoulder: 1, rpe: 7, sets: HSETS(60), cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }, { phase: 'ausdauer', role: 'main', device: 'laufband', minutes: 20 }] },
		{ started: '2026-12-11T15:00:00Z', kind: 'kraft', template: 'own_bt', title: 'Brust & Rücken', duration_min: 70, shoulder: 1, rpe: 7, sets: HSETS(60), cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }, { phase: 'ausdauer', role: 'main', device: 'laufband', minutes: 20 }] }
	];
	return { ...p, ...presetSessions(hist) };
}

// ---------- Tippzähler und Protokoll ----------
function journal(name) {
	const proj = test.info().project.name;
	const dir = `${OUT}/${proj}`;
	mkdirSync(dir, { recursive: true });
	const file = `${dir}/${name}.log`;
	writeFileSync(file, '');
	const j = { taps: 0, step: '', stepTaps: 0, rows: [], dir, file, n: 0 };
	j.begin = (label) => { j.end(); j.step = label; j.stepTaps = 0; };
	j.end = () => { if (j.step) { j.rows.push([j.step, j.stepTaps]); appendFileSync(file, `STEP\t${j.step}\t${j.stepTaps}\n`); } j.step = ''; };
	j.note = (t) => appendFileSync(file, `NOTE\t${t}\n`);
	j.count = (k = 1, what = '') => { j.taps += k; j.stepTaps += k; if (what) appendFileSync(file, `  tap\t${what}\n`); };
	j.tap = async (loc, what) => { await loc.click({ timeout: 8000 }); j.count(1, what); await loc.page().waitForTimeout(250); };
	j.fill = async (loc, v, what) => { await loc.fill(v, { timeout: 8000 }); await loc.dispatchEvent('change'); j.count(1, `${what}=${v}`); };
	j.snap = async (page, label) => {
		j.n++;
		const n = String(j.n).padStart(2, '0');
		await page.waitForTimeout(350);
		await page.screenshot({ path: `${dir}/${name}-${n}-${label}.png` });
		const text = await page.evaluate(() => document.body.innerText).catch(() => '');
		writeFileSync(`${dir}/${name}-${n}-${label}.txt`, `${page.url()}\n\n${text}\n`);
	};
	j.done = () => { j.end(); appendFileSync(file, `SUM\t${j.taps}\n`); writeFileSync(`${dir}/${name}.json`, JSON.stringify({ taps: j.taps, rows: j.rows }, null, 1)); };
	return j;
}

const restShown = (page) => page.locator('.rest.show').count();

/** Kraft-Schritte durchgehen: je offenem Satz 1 Tipp, nach jedem Satz Reserve 1 Tipp (optional, gezählt), Pause per Uhr. */
async function doKraftStep(page, j, { rir = true, waitRest = true, changeKgFirst = null } = {}) {
	const cards = page.locator('main section.step article.it[data-type=sets]');
	const n = await cards.count();
	for (let k = 0; k < n; k++) {
		const card = cards.nth(k);
		const name = (await card.locator('h3').first().innerText()).trim();
		if (changeKgFirst && name.includes(changeKgFirst.match)) {
			const plus = page.getByRole('button', { name: `Gewicht ${name} mehr` }).first();
			for (let i = 0; i < changeKgFirst.plus; i++) await j.tap(plus, `+ Gewicht ${name}`);
			await j.snap(page, `kg-geaendert-${changeKgFirst.match}`);
		}
		const sets = card.locator('.set');
		const total = await sets.count();
		for (let i = 0; i < total; i++) {
			const btn = card.locator(`.set[data-set$=":${i}"]`);
			if ((await btn.getAttribute('aria-pressed')) === 'true') continue;
			// Pause läuft noch: erst abwarten (Uhr vorspulen), wie im Studio
			if (await restShown(page)) {
				const left = await page.evaluate(() => {
					const t = document.querySelector('.rest .num')?.textContent || '';
					const m = t.match(/(\d+):(\d+)/);
					return m ? +m[1] * 60 + +m[2] : 0;
				});
				if (waitRest) await page.clock.fastForward((left + 1) * 1000); else await j.tap(page.locator('.rest .skip'), 'Pause Weiter');
				await page.waitForTimeout(700);
			}
			await j.tap(btn, `Satz ${i + 1} ${name}`);
			if (rir) {
				const r = card.getByRole('radio', { name: '2 in Reserve' }).first();
				if (await r.count() && await r.isVisible()) await j.tap(r, 'Reserve 2');
			}
		}
	}
}

async function _nextStep(page, _j) {
	const next = page.locator('.stepnav .nav.next:not(.endbtn)');
	if (!(await next.count())) return false;
	if (await restShown(page)) {
		// Pause zwischen Übungen: abwarten
		const left = await page.evaluate(() => { const m = (document.querySelector('.rest .num')?.textContent || '').match(/(\d+):(\d+)/); return m ? +m[1] * 60 + +m[2] : 0; });
		await page.clock.fastForward((left + 1) * 1000);
		await page.waitForTimeout(700);
	}
	// Übergang kann schon automatisch weitergeschaltet haben
	return next;
}

async function stepTitle(page) { return (await page.locator('#step-title').innerText().catch(() => '')).trim(); }



test('Tag A: normaler Krafttag mit Aufwärmen und Ausdauer', async ({ page }) => {
	test.setTimeout(300_000);
	await page.clock.install({ time: new Date('2026-12-14T15:00:00Z') });
	const db = await mockApi(page, { preset: stock() });
	db.hapt = [];
	await page.addInitScript(() => { globalThis.__tlHaptic = (k) => { (globalThis.__hapt ||= []).push([Date.now(), k]); }; });
	await login(page);
	const j = journal('a');
	await j.snap(page, 'start');

	j.begin('Einheit starten');
	await j.tap(page.getByRole('button', { name: 'Starten: Brust & Rücken', exact: true }), 'Starten');
	await page.waitForURL(/einheit/);
	await j.snap(page, 'einheit-start');

	j.begin('Aufwärmen: Gerät wählen, Timer starten');
	const choose = page.getByRole('button', { name: /^Gerät wählen: / }).first();
	if (await choose.count()) await j.tap(choose, 'Gerät wählen');
	await j.tap(page.getByRole('radio', { name: 'Crosstrainer' }).first(), 'Crosstrainer');
	await j.snap(page, 'aufwaermen-geraet');
	await j.tap(page.locator('.timer .go').first(), 'Start');
	await page.clock.fastForward('07:45');
	await page.waitForTimeout(600);
	await j.snap(page, 'aufwaermen-15s-vor-ende');
	await page.clock.fastForward('00:10');
	await page.waitForTimeout(600);
	await j.snap(page, 'aufwaermen-5s-vor-ende');
	await page.clock.fastForward('00:06');
	await page.waitForTimeout(400);
	await j.snap(page, 'aufwaermen-ende');
	await page.clock.fastForward('00:30');
	await page.waitForTimeout(500);
	await j.snap(page, 'aufwaermen-30s-danach');
	j.note(`nach Aufwärm-Ende Titel: ${await stepTitle(page)}`);

	j.begin('Aufwärmen: Gerätewerte eintragen');
	const numFields = page.locator('section.step .nums input');
	const nf = await numFields.count();
	j.note(`Gerätewerte-Felder am Timer: ${nf}; Labels: ${await page.locator('section.step .nums label').allInnerTexts()}`);
	for (let i = 0; i < nf; i++) await j.fill(numFields.nth(i), '8', 'Gerätewert');
	const pulsField = page.locator('section.step').getByLabel(/Puls/);
	j.note(`Puls-Feld am Aufwärm-Timer: ${await pulsField.count()}`);
	await j.snap(page, 'aufwaermen-werte');

	j.begin('Aufwärmen abhaken / weiter');
	if (/aufwärmen/i.test(await stepTitle(page))) {
		const box = page.locator('.timer .box').first();
		if ((await box.getAttribute('aria-pressed')) !== 'true') await j.tap(box, 'Erledigt');
		await page.waitForTimeout(800);
		if (/aufwärmen/i.test(await stepTitle(page))) await j.tap(page.locator('.stepnav .nav.next'), 'Weiter');
	}
	await page.waitForTimeout(600);
	await j.snap(page, 'kraft-1');

	// Kraft: 6 Übungen
	for (let s = 0; s < 8; s++) {
		const t = await stepTitle(page);
		if (!t || /ausdauer/i.test(t)) break;
		j.begin(`Kraft: ${t}`);
		await j.snap(page, `kraft-${s + 1}-vorher`);
		if (s === 0) {
			// Pausenende aus dem Augenwinkel: Satz 1, dann Bilder 20 s, 1 s vor Ende, 0,3 s nach Ende, 30 s danach
			const name = (await page.locator('section.step article.it h3').first().innerText()).trim();
			await j.tap(page.getByRole('button', { name: `Gewicht ${name} mehr` }).first(), '+ Gewicht');
			await j.snap(page, 'lh-gewicht-plus');
			await j.tap(page.locator('section.step .set[data-set$=":0"]').first(), 'Satz 1');
			await j.snap(page, 'lh-satz1-pause-start');
			await page.clock.fastForward('01:40');
			await j.snap(page, 'pause-20s-vor-ende');
			await page.clock.fastForward('00:18');
			await page.waitForTimeout(100);
			await page.screenshot({ path: `${j.dir}/a-pause-1s-vor-ende.png` });
			await page.clock.fastForward(1600);
			await page.waitForTimeout(100);
			await page.screenshot({ path: `${j.dir}/a-pause-0s.png` });
			await page.clock.fastForward('00:01');
			await j.snap(page, 'pause-gerade-vorbei');
			await page.clock.fastForward('00:30');
			await j.snap(page, 'pause-30s-vorbei');
		}
		await doKraftStep(page, j, { changeKgFirst: null });
		await j.snap(page, `kraft-${s + 1}-nach-saetzen`);
		if (s === 0) {
			// Pause zum ersten Satz ansehen: Bild 20 s, 2 s, 0 s vor Ende, 30 s danach
		}
		const before = t;
		await page.waitForTimeout(500);
		if (await restShown(page)) {
			const left = await page.evaluate(() => { const m = (document.querySelector('.rest .num')?.textContent || '').match(/(\d+):(\d+)/); return m ? +m[1] * 60 + +m[2] : 0; });
			await page.clock.fastForward((left + 1) * 1000);
			await page.waitForTimeout(900);
		}
		if (s === 1) await j.snap(page, 'nach-uebung-pause-vorbei');
		if ((await stepTitle(page)) === before) {
			const nx = page.locator('.stepnav .nav.next:not(.endbtn)');
			if (await nx.count()) await j.tap(nx, 'Weiter (Schritt)');
			else break;
		}
		await page.waitForTimeout(500);
	}

	j.begin('Ausdauer: Gerät, Start');
	await j.snap(page, 'ausdauer-vorher');
	const choose2 = page.getByRole('button', { name: /^Gerät wählen: / }).first();
	if (await choose2.count()) await j.tap(choose2, 'Gerät wählen');
	const lb = page.getByRole('radio', { name: 'Laufband' }).first();
	if (await lb.count() && (await lb.getAttribute('aria-checked')) !== 'true') await j.tap(lb, 'Laufband');
	await j.tap(page.locator('.timer .go').first(), 'Start');
	await page.clock.fastForward('19:50');
	await page.waitForTimeout(500);
	await j.snap(page, 'ausdauer-10s-vor-ende');
	await page.clock.fastForward('00:11');
	await page.waitForTimeout(400);
	await j.snap(page, 'ausdauer-ende');
	await page.clock.fastForward('02:00');
	await page.waitForTimeout(400);
	await j.snap(page, 'ausdauer-2min-ueberzeit');
	j.begin('Ausdauer: Werte eintragen');
	const nums2 = page.locator('section.step .nums input');
	const n2 = await nums2.count();
	j.note(`Gerätewerte-Felder Ausdauer: ${n2}; ${await page.locator('section.step .nums label').allInnerTexts()}`);
	for (let i = 0; i < n2; i++) await j.fill(nums2.nth(i), '6', 'Gerätewert');

	j.begin('Beenden: Leiste');
	const end = page.locator('.stepnav .endbtn');
	if (await end.count()) await j.tap(end, 'Beenden');
	else { await j.tap(page.getByRole('button', { name: /Steuerung öffnen/ }), 'Uhr'); await j.tap(page.getByRole('dialog', { name: 'Einheit' }).getByRole('button', { name: 'Einheit beenden' }), 'Einheit beenden'); }
	await j.snap(page, 'beenden-frage');
	const ja = page.getByRole('dialog').getByRole('button', { name: /Ja, beenden/ });
	if (await ja.count()) await j.tap(ja, 'Ja, beenden');
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	await j.snap(page, 'abschluss');

	j.begin('Abschluss: Anstrengung, Schulter');
	await j.tap(page.getByRole('radio', { name: /^7 – / }), 'Anstrengung 7');
	const sh = page.locator('.fin-sh input[type=range]');
	const bb = await sh.boundingBox();
	await page.mouse.click(bb.x + bb.width * 0.1, bb.y + bb.height / 2); j.count(1, 'Schulter-Regler ~1');
	j.note(`Schulter-Regler: Breite ${Math.round(bb.width)} px, Höhe ${Math.round(bb.height)} px, je Stufe ${Math.round(bb.width / 10)} px, Wert nach Tipp bei 10 %: ${await page.locator('.fin-sh .sv').innerText()}`);
	j.begin('Abschluss: Puls je Cardio-Teil (M1)');
	const parts = page.locator('.fin details.part');
	const np = await parts.count();
	for (let i = 0; i < np; i++) {
		const d = parts.nth(i);
		if (!(await d.evaluate((x) => x.open))) await j.tap(d.locator('summary'), 'Teil aufklappen');
		await j.fill(d.getByLabel(/^Ø Puls/), i ? '132' : '118', 'Ø Puls');
	}
	await j.snap(page, 'abschluss-puls');
	j.begin('Speichern');
	await j.tap(page.getByRole('button', { name: 'Einheit speichern' }), 'Speichern');
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.waitForTimeout(2500);
	await j.snap(page, 'gespeichert');
	await j.tap(page.getByRole('link', { name: 'Fertig' }), 'Fertig');
	await j.snap(page, 'start-danach');
	j.note(`Haptik: ${JSON.stringify(await page.evaluate(() => globalThis.__hapt || []))}`);
	j.note(`sets am Server: ${db.set_logs.length}, cardio: ${JSON.stringify(db.cardio_logs.map((c) => [c.role, c.device, c.minutes, c.avg_hr]))}`);
	j.note(`session: ${JSON.stringify(db.sessions.at(-1))}`);
	j.done();
});

const setsIn = (db) => Object.values(db.live?.state?.sets || {}).reduce((a, l) => a + l.length, 0);
async function hide(page, on) {
	await page.evaluate((h) => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
		document.dispatchEvent(new Event('visibilitychange'));
		if (!h) dispatchEvent(new Event('focus'));
	}, on);
}

test('Tag B: Unterbrechungen, Funkloch, zweites Gerät', async ({ browser, page }) => {
	test.setTimeout(300_000);
	const net = { off: false };
	await page.clock.install({ time: new Date('2026-12-14T15:00:00Z') });
	const db = await mockApi(page, { preset: stock(), offline: () => net.off });
	await login(page);
	const j = journal('b');
	j.begin('Start bis Bankdrücken (Aufwärmen übersprungen)');
	await j.tap(page.getByRole('button', { name: 'Starten: Brust & Rücken', exact: true }), 'Starten');
	await page.waitForURL(/einheit/);
	await j.tap(page.locator('.stepnav .nav.next'), 'Überspringen');
	await page.waitForTimeout(500);
	await j.snap(page, 'bankdruecken');

	j.begin('Gewicht tippen, dann Sperre/Neuladen ohne Verlassen des Felds');
	const name = (await page.locator('section.step article.it h3').first().innerText()).trim();
	const kg = page.getByLabel(`Gewicht ${name}`, { exact: true });
	await kg.click(); await kg.fill('62,5'); j.count(1, 'Gewicht 62,5 getippt (ohne Blur)');
	await page.waitForTimeout(300);
	await page.reload();
	await page.locator('section.step').waitFor();
	await page.waitForTimeout(600);
	j.note(`nach Neuladen: Schritt „${await stepTitle(page)}“, Gewichtsfeld = „${await page.getByLabel(`Gewicht ${name}`, { exact: true }).inputValue().catch(() => '–')}“`);
	await j.snap(page, 'nach-neuladen-ohne-blur');

	j.begin('Gewicht erneut, Satz 1');
	const kg2 = page.getByLabel(`Gewicht ${name}`, { exact: true });
	await kg2.click(); await kg2.fill('62,5'); await kg2.blur(); j.count(1, 'Gewicht 62,5');
	await j.tap(page.locator('section.step .set[data-set$=":0"]').first(), 'Satz 1');
	await j.snap(page, 'satz1-pause');

	j.begin('App-Wechsel 3 min (JS ausgesetzt wie iOS), zurück');
	await hide(page, true);
	const tNow = await page.evaluate(() => Date.now());
	await page.clock.pauseAt(new Date(tNow + 1000));
	await page.clock.setSystemTime(new Date(tNow + 181_000));
	await hide(page, false);
	await page.clock.resume();
	await page.waitForTimeout(1200);
	await j.snap(page, 'zurueck-nach-3min');
	j.note(`Mitteilungen geplant (Push): ${JSON.stringify((db.push || []).slice(-3))}`);

	j.begin('Neuladen mitten in der Pause');
	await j.tap(page.locator('section.step .set[data-set$=":1"]').first(), 'Satz 2');
	await page.clock.fastForward('00:30');
	await page.reload();
	await page.locator('section.step').waitFor();
	await page.waitForTimeout(800);
	j.note(`nach Neuladen in der Pause: Pause sichtbar=${await restShown(page)}, Text=${await page.locator('.rest .num').innerText().catch(() => '')}`);
	await j.snap(page, 'neuladen-in-pause');

	j.begin('Funkloch: Satz 3 und nächste Übung ohne Netz');
	net.off = true;
	await page.context().setOffline(true);
	await page.waitForTimeout(500);
	if (await restShown(page)) await j.tap(page.locator('.rest .skip'), 'Pause Weiter');
	await j.tap(page.locator('section.step .set[data-set$=":2"]').first(), 'Satz 3');
	await page.waitForTimeout(400);
	await j.snap(page, 'offline-satz3');
	if (await restShown(page)) await j.tap(page.locator('.rest .skip'), 'Pause Weiter (zur nächsten Übung)');
	await page.waitForTimeout(500);
	const t2 = await stepTitle(page);
	if (/BANKDR.*LANGHANTEL/i.test(t2)) await j.tap(page.locator('.stepnav .nav.next'), 'Weiter');
	await j.tap(page.locator('section.step .set[data-set$=":0"]').first(), 'KH Satz 1');
	await j.snap(page, 'offline-kh-satz1');
	const offlineSets = setsIn(db);

	j.begin('Wechsel aufs iPad (iPhone noch ohne Netz)');
	const ctx = await browser.newContext({ userAgent: IPAD, viewport: { width: 810, height: 1080 }, timezoneId: 'Europe/Vienna', locale: 'de-AT', serviceWorkers: 'block' });
	const pad = await ctx.newPage();
	await pad.clock.install({ time: new Date(await page.evaluate(() => Date.now())) });
	await mockApi(pad, { db });
	await loginOnly(pad);
	await pad.waitForTimeout(1500);
	await pad.screenshot({ path: `${j.dir}/b-ipad-start.png` });
	writeFileSync(`${j.dir}/b-ipad-start.txt`, await pad.evaluate(() => document.body.innerText));
	const cont = pad.getByRole('button', { name: 'Einheit fortsetzen' }).or(pad.getByRole('link', { name: 'Einheit fortsetzen' })).first();
	const hasCont = await cont.count();
	j.note(`iPad: Server kennt ${offlineSets} Sätze (iPhone ohne Netz hat 4); „Einheit fortsetzen“ am iPad: ${hasCont}`);
	if (hasCont) {
		await cont.click(); j.count(1, 'iPad Einheit fortsetzen');
		await pad.waitForURL(/einheit/);
		await pad.waitForTimeout(800);
		await pad.screenshot({ path: `${j.dir}/b-ipad-einheit.png` });
		writeFileSync(`${j.dir}/b-ipad-einheit.txt`, await pad.evaluate(() => document.body.innerText));
		j.note(`iPad landet auf Schritt „${(await pad.locator('#step-title').innerText().catch(() => '')).trim()}“`);
	}

	j.begin('iPhone wieder online');
	net.off = false;
	await page.context().setOffline(false);
	await page.waitForTimeout(2500);
	await j.snap(page, 'iphone-wieder-online');
	j.note(`Server nach Online: ${setsIn(db)} Sätze`);
	if (hasCont) {
		await pad.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
		await pad.waitForTimeout(1500);
		await pad.screenshot({ path: `${j.dir}/b-ipad-nach-sync.png` });
		writeFileSync(`${j.dir}/b-ipad-nach-sync.txt`, await pad.evaluate(() => document.body.innerText));
		// am iPad weiter: KH Satz 2
		const s2 = pad.locator('section.step .set[data-set$=":1"]').first();
		if (await s2.count()) { await s2.click(); j.count(1, 'iPad KH Satz 2'); }
		await pad.waitForTimeout(600);
		await pad.screenshot({ path: `${j.dir}/b-ipad-satz2.png` });
		j.note(`iPad nach Satz 2: Pause sichtbar=${await pad.locator('.rest.show').count()}; Server ${setsIn(db)} Sätze`);
		// iPhone holt
		await hide(page, true); await hide(page, false);
		await page.waitForTimeout(1500);
		await j.snap(page, 'iphone-nach-ipad-satz');
		j.note(`iPhone nach iPad-Satz: Pause sichtbar=${await restShown(page)}`);
	}

	j.begin('Am iPhone beenden und speichern ohne Netz');
	net.off = true;
	await page.context().setOffline(true);
	await j.tap(page.getByRole('button', { name: /Steuerung öffnen/ }), 'Uhr');
	await j.snap(page, 'steuerung');
	await j.tap(page.getByRole('dialog', { name: 'Einheit' }).getByRole('button', { name: 'Einheit beenden' }), 'Einheit beenden');
	await j.snap(page, 'beenden-frage');
	await j.tap(page.getByRole('dialog', { name: 'Einheit beenden?' }).getByRole('button', { name: 'Ja, beenden' }), 'Ja, beenden');
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	await j.tap(page.getByRole('button', { name: 'Einheit speichern' }), 'Speichern');
	await page.waitForTimeout(2500);
	await j.snap(page, 'gespeichert-offline');
	const fertig = page.getByRole('link', { name: 'Fertig' });
	if (await fertig.count()) await j.tap(fertig, 'Fertig');
	await page.waitForTimeout(800);
	await j.snap(page, 'start-offline');
	if (hasCont) {
		await pad.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
		await pad.waitForTimeout(1500);
		await pad.screenshot({ path: `${j.dir}/b-ipad-nach-iphone-ende-offline.png` });
		writeFileSync(`${j.dir}/b-ipad-nach-iphone-ende-offline.txt`, await pad.evaluate(() => document.body.innerText));
	}
	j.begin('wieder Netz');
	net.off = false;
	await page.context().setOffline(false);
	await page.waitForTimeout(3000);
	await j.snap(page, 'start-online');
	j.note(`Server: sessions ${db.sessions.length}, set_logs ${db.set_logs.length}`);
	if (hasCont) {
		await pad.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
		await pad.waitForTimeout(1500);
		await pad.screenshot({ path: `${j.dir}/b-ipad-ende.png` });
		writeFileSync(`${j.dir}/b-ipad-ende.txt`, await pad.evaluate(() => document.body.innerText));
	}
	j.done();
	await ctx.close();
});

test('Tag C: reiner Ausdauertag mit zwei Geräten', async ({ page }) => {
	test.setTimeout(300_000);
	await page.clock.install({ time: new Date('2026-12-16T07:00:00Z') });
	const db = await mockApi(page, { preset: stock() });
	await login(page);
	const j = journal('c');
	await j.snap(page, 'start');
	j.begin('Starten');
	const st = page.getByRole('button', { name: 'Starten: Ausdauer lang', exact: true });
	await j.tap(st, 'Starten');
	await page.waitForURL(/einheit/);
	await j.snap(page, 'einheit');
	j.begin('Gerät 1: Laufband, Start');
	const choose = page.getByRole('button', { name: /^Gerät wählen: / }).first();
	if (await choose.count()) await j.tap(choose, 'Gerät wählen');
	await j.tap(page.getByRole('radio', { name: 'Laufband gehen' }).first(), 'Laufband gehen');
	await j.tap(page.locator('section.step .timer .go').first(), 'Start');
	await page.clock.fastForward('20:00');
	await j.snap(page, 'geraet1-20min');
	j.begin('Gerät 1: Pause, Werte');
	await j.tap(page.locator('section.step .timer .go').first(), 'Pause');
	await j.snap(page, 'geraet1-pausiert');
	const nums = page.locator('section.step article.it').first().locator('.nums input');
	j.note(`Felder Gerät 1 nach Pause: ${await page.locator('section.step article.it').first().locator('.nums label').allInnerTexts()}`);
	const n1 = await nums.count();
	for (let i = 0; i < n1; i++) await j.fill(nums.nth(i), '5', 'Wert');
	j.begin('Gerät 2 anlegen: Weiteres Gerät');
	const add = page.getByRole('button', { name: 'Weiteres Gerät' }).first();
	j.note(`„Weiteres Gerät“ sichtbar: ${await add.count()}`);
	if (await add.count()) await j.tap(add, 'Weiteres Gerät');
	await page.waitForTimeout(600);
	await j.snap(page, 'weiteres-geraet');
	j.note(`Schritt jetzt: ${await stepTitle(page)}; Karten: ${await page.locator('section.step article.it').count()}`);
	j.begin('Gerät 2: Rad, Start');
	const arts = page.locator('section.step article.it');
	const last = arts.last();
	const ch2 = last.getByRole('button', { name: /^Gerät wählen/ });
	if (await ch2.count()) await j.tap(ch2, 'Gerät wählen');
	const rad = last.getByRole('radio', { name: 'Rad' });
	if (await rad.count()) await j.tap(rad, 'Rad');
	await j.snap(page, 'geraet2-gewaehlt');
	const go2 = last.locator('.timer .go');
	if (await go2.count()) await j.tap(go2, 'Start');
	else { j.note('kein Start-Knopf auf der Karte von Gerät 2 – anderer Schritt?'); }
	await page.clock.fastForward('20:00');
	await j.snap(page, 'geraet2-20min');
	j.begin('Beenden');
	const end = page.locator('.stepnav .endbtn');
	if (await end.count()) await j.tap(end, 'Beenden'); else { await j.tap(page.getByRole('button', { name: /Steuerung öffnen/ }), 'Uhr'); await j.tap(page.getByRole('dialog', { name: 'Einheit' }).getByRole('button', { name: 'Einheit beenden' }), 'Einheit beenden'); }
	const ja = page.getByRole('dialog').getByRole('button', { name: /Ja, beenden/ });
	if (await ja.count()) await j.tap(ja, 'Ja, beenden');
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	await j.snap(page, 'abschluss');
	j.begin('Abschluss: Anstrengung, Puls je Gerät');
	await j.tap(page.getByRole('radio', { name: /^5 – / }), 'Anstrengung 5');
	const parts = page.locator('.fin details.part');
	for (let i = 0; i < await parts.count(); i++) {
		const d = parts.nth(i);
		if (!(await d.evaluate((x) => x.open))) await j.tap(d.locator('summary'), 'Teil aufklappen');
		await j.fill(d.getByLabel(/^Ø Puls/), String(125 + i * 5), 'Ø Puls');
	}
	await j.snap(page, 'abschluss-puls');
	await j.tap(page.getByRole('button', { name: 'Einheit speichern' }), 'Speichern');
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.waitForTimeout(2500);
	await j.snap(page, 'gespeichert');
	j.note(`cardio am Server: ${JSON.stringify(db.cardio_logs.slice(-3).map((c) => [c.role, c.device, c.minutes, c.avg_hr, c.speed_kmh, c.watts]))}`);
	j.done();
});

test('Tag D: Abend – Gewicht, Woche, Einheit korrigieren', async ({ page }) => {
	test.setTimeout(300_000);
	await page.clock.install({ time: new Date('2026-12-14T19:30:00Z') });
	const p = stock();
	const extra = presetSessions([{ started: '2026-12-14T15:00:00Z', kind: 'kraft', template: 'own_bt', title: 'Brust & Rücken', duration_min: 62, shoulder: 1, rpe: 7, sets: HSETS(62.5), cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }, { phase: 'ausdauer', role: 'main', device: 'laufband_gehen', minutes: 20 }] }]);
	extra.sessions[0].id = 'today'; extra.set_logs.forEach((x) => { x.session = 'today'; x.id = `t_${x.id}`; x.expand.session.id = 'today'; }); extra.cardio_logs.forEach((x) => { x.session = 'today'; x.id = `t_${x.id}`; });
	p.sessions.push(...extra.sessions); p.set_logs.push(...extra.set_logs); p.cardio_logs.push(...extra.cardio_logs);
	const db = await mockApi(page, { preset: p });
	await login(page);
	const j = journal('d');
	await j.snap(page, 'start-abend');
	j.begin('Gewicht eintragen (Start, Schnellzugriff)');
	const w = page.getByLabel(/^Gewicht/).first();
	j.note(`Gewichtsfeld auf Start: ${await w.count()}`);
	if (await w.count()) { await j.fill(w, '91,4', 'Gewicht'); await j.tap(page.getByRole('button', { name: /^Eintragen/ }).first(), 'Eintragen'); }
	await j.snap(page, 'gewicht-eingetragen');
	j.begin('Woche ansehen (Verlauf)');
	await j.tap(page.locator('nav a[href="/verlauf"]').first(), 'Tab Verlauf');
	await page.waitForTimeout(800);
	await j.snap(page, 'verlauf');
	j.begin('Falsch erfasste Einheit korrigieren: Satz 2 Bankdrücken 62,5 → 60 kg');
	const tabE = page.getByRole('radio', { name: /Einheiten/ }).or(page.getByRole('tab', { name: /Einheiten/ })).or(page.getByRole('link', { name: /Einheiten/ })).first();
	j.note(`Einstieg „Einheiten“ im Verlauf: ${await tabE.count()}`);
	if (await tabE.count()) await j.tap(tabE, 'Einheiten');
	else await page.goto('/verlauf?tab=einheiten');
	await page.waitForTimeout(600);
	await j.snap(page, 'einheiten');
	await j.tap(page.locator('.list a').first(), 'Einheit öffnen');
	await page.waitForTimeout(800);
	await j.snap(page, 'einheit-lesen');
	await j.tap(page.getByRole('button', { name: 'Bearbeiten', exact: true }), 'Bearbeiten');
	await page.waitForTimeout(800);
	await j.snap(page, 'bearbeiten');
	const f = page.getByLabel(/Gewicht Bankdrücken \(Langhantel\) Satz 2/).first();
	j.note(`Feld „Gewicht … Satz 2“: ${await f.count()}`);
	if (await f.count()) {
		await f.scrollIntoViewIfNeeded();
		await j.snap(page, 'bearbeiten-feld');
		await j.fill(f, '60', 'Gewicht Satz 2');
	}
	const save = page.getByRole('button', { name: /speichern/i }).first();
	await j.tap(save, 'Speichern');
	await page.waitForTimeout(1200);
	await j.snap(page, 'nach-korrektur');
	j.note(`Satz 2 LH am Server: ${JSON.stringify(db.set_logs.filter((x) => x.session === 'today' && x.set_no === 2).map((x) => x.kg))}`);
	j.done();
});

test('Sonden: Fehltipp, Satz korrigieren, Scheibenrechner, Bezug Hantelgewicht', async ({ page }) => {
	test.setTimeout(200_000);
	await page.clock.install({ time: new Date('2026-12-14T15:00:00Z') });
	await mockApi(page, { preset: stock() });
	await login(page);
	const j = journal('s');
	await page.getByRole('button', { name: 'Starten: Brust & Rücken', exact: true }).click();
	await page.waitForURL(/einheit/);
	await page.locator('.stepnav .nav.next').click();
	await page.waitForTimeout(500);
	const card = page.locator('section.step article.it').first();
	const name = (await card.locator('h3').innerText()).trim();
	j.begin('Fehltipp: Satz 3 statt Satz 1');
	await j.tap(card.locator('.set[data-set$=":2"]'), 'Satz 3 (Fehltipp)');
	j.note(`erfasste Sätze nach einem Tipp auf Satz 3: ${await card.locator('.set[aria-pressed=true]').count()}`);
	await j.snap(page, 'fehltipp-satz3');
	const undo = page.getByRole('button', { name: 'Rückgängig' });
	if (await undo.count()) await j.tap(undo, 'Rückgängig');
	j.note(`nach Rückgängig: ${await card.locator('.set[aria-pressed=true]').count()} Sätze`);
	await page.clock.fastForward(5000);
	j.begin('Satz 1 richtig, dann Gewicht von Satz 1 nachträglich korrigieren (in der Einheit)');
	await j.tap(card.locator('.set[data-set$=":0"]'), 'Satz 1');
	await page.clock.fastForward(6000);
	await j.tap(card.locator('.set[data-set$=":0"]'), 'Satz 1 antippen (Bearbeiten)');
	await j.snap(page, 'satz-bearbeiten-sheet');
	const dlg = page.getByRole('dialog').last();
	j.note(`Sheet: ${(await dlg.innerText()).replace(/\n+/g, ' | ').slice(0, 400)}`);
	const minus = dlg.getByRole('button', { name: 'Gewicht weniger' });
	if (await minus.count()) await j.tap(minus, 'Gewicht −');
	const save = dlg.getByRole('button', { name: /speichern|Übernehmen|Fertig/i }).first();
	if (await save.count()) await j.tap(save, (await save.innerText()).trim());
	await j.snap(page, 'satz-korrigiert');
	j.begin('Scheibenrechner finden (Langhantel, nicht eingerichtet)');
	await j.tap(page.getByRole('button', { name: `Mehr zu ${name}` }).first(), 'Mehr ⋯');
	await j.snap(page, 'mehr-menue');
	j.note(`Mehr-Menü: ${(await page.getByRole('dialog').last().innerText()).replace(/\n+/g, ' | ')}`);
	const pl = page.getByRole('dialog').last().getByRole('button', { name: /Scheiben/ });
	if (await pl.count()) {
		await j.tap(pl, 'Scheibenrechner');
		await page.waitForTimeout(600);
		await j.snap(page, 'scheiben');
		j.note(`Scheiben-Sheet: ${(await page.getByRole('dialog').last().innerText()).replace(/\n+/g, ' | ').slice(0, 600)}`);
	}
	await page.keyboard.press('Escape');
	await page.waitForTimeout(500);
	j.begin('Kurzhantel-Übung: Bezug sichtbar?');
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow', { hasText: 'Schrägbank' }).first().click();
	await page.waitForTimeout(700);
	await j.snap(page, 'kh-vorher');
	const kh = page.locator('section.step article.it').first();
	await kh.locator('.set[data-set$=":0"]').click();
	await page.waitForTimeout(400);
	await j.snap(page, 'kh-nach-satz1');
	j.note(`KH-Karte nach Satz 1: ${(await kh.innerText()).replace(/\n+/g, ' | ')}`);
	j.done();
});
