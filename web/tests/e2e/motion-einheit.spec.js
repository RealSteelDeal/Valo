import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, endTraining, presetRoutines, presetSessions, doneLine, showTab } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';

// Bewegung, Schnitt M2 (docs/konzepte/animationen.md 14.5 „Nach E8“): Einheit und Abschluss. Je Variante der Auslöser,
// „Bewegung reduzieren“, der Schalter „Erfolge zeigen“ bzw. Meiden und höchstens ein Leuchten zur Zeit.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', colorScheme: 'light' });

const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const kraft3 = () => presetRoutines({ phase: 'b' }); // 3 Sätze je Übung
const withHistory = (sets) => ({ ...kraft3(), ...presetSessions([{ started: daysAgo(3), sets }]) });
// Heute ist Trainingstag: die Heute-Karte mit „Starten“ (D1 c)
const today = () => {
	const p = kraft3();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	return p;
};

// Haptik, Web Animations (Ziel-Klasse, Dauer, Eigenschaften) und jedes neue Leuchten (tl-glow) mitschreiben. `overlap`
// zählt Augenblicke mit mehr als einem leuchtenden Element (Regel: höchstens eines je Bildschirm und Moment).
function recorders() {
	window.__haptics = [];
	window.__tlHaptic = (k) => window.__haptics.push(k);
	window.__anims = [];
	const animate = Element.prototype.animate;
	Element.prototype.animate = function (frames, opts) {
		const a = animate.call(this, frames, opts);
		const t = a.effect?.getTiming?.() || {};
		window.__anims.push({
			target: this.getAttribute?.('class') || this.tagName,
			ms: t.duration, delay: t.delay, fill: t.fill,
			props: [...new Set((a.effect?.getKeyframes?.() || []).flatMap((k) => Object.keys(k).filter((x) => !['offset', 'easing', 'composite', 'computedOffset'].includes(x))))].sort()
		});
		// B1 c: Fläche des Satzknopfs, während die Füllung startet (data-fx gesetzt)
		if (this.classList?.contains('tl-fill')) window.__fillBg = getComputedStyle(this.closest('.set')).backgroundColor;
		return a;
	};
	window.__glows = [];
	window.__overlap = 0;
	const what = (el) => (el.matches('.prog .seg') ? 'seg' : el.matches('.set') ? 'set' : el.matches('.dial') ? 'dial' : el.matches('.rest') ? 'rest' : el.matches('.recwrap, .reclist li') ? 'recs' : el.matches('button') ? el.textContent.trim() : el.className);
	const lit = new WeakSet(); // classList.remove/add erzeugen je einen Eintrag: je Leuchten nur einmal zählen
	new MutationObserver((list) => {
		for (const m of list) {
			const el = m.target;
			if (!el.classList?.contains('tl-glow')) { lit.delete(el); continue; }
			if (lit.has(el)) continue;
			lit.add(el);
			window.__glows.push({ what: what(el), tone: [...el.classList].find((c) => c.startsWith('tl-glow--'))?.slice(9) || '', ms: el.style.getPropertyValue('--glow-ms') });
		}
		const on = document.querySelectorAll('.tl-glow');
		if (on.length > 1) window.__overlap++;
	}).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
}
const get = (page, key) => page.evaluate((k) => window[k], key);
// Berechnete Hintergrundfarbe eines Tokens (zum Vergleich mit getComputedStyle)
const tokenBg = (page, token) => page.evaluate((t) => {
	const p = document.createElement('i');
	document.body.append(p);
	p.style.backgroundColor = `var(${t})`;
	const c = getComputedStyle(p).backgroundColor;
	p.remove();
	return c;
}, token);
const reset = (page) => page.evaluate(() => { window.__anims = []; window.__glows = []; });
const animsOn = async (page, cls) => (await get(page, '__anims')).filter((a) => String(a.target).split(' ').includes(cls));

async function open(page, preset, prep) {
	await page.addInitScript(recorders);
	const db = await mockApi(page, { preset });
	prep?.(db);
	await login(page);
	return db;
}
async function startAt(page, step = 'Beinpresse') {
	await startRoutine(page);
	await goToStep(page, step);
}
async function fill(page, name, kg, reps = 12) {
	await page.fill(`[aria-label^="Gewicht ${name}"]:not(button)`, String(kg));
	await page.fill(`[aria-label^="Wiederholungen ${name}"]:not(button)`, String(reps));
}

test.describe('normal', () => {
	test('B1 c und B2 d: Satz füllt sich vom Tipp-Punkt, Bestwert mit Pokal, Funken und Gold-Leuchten, Hinweis in Gold, Haptik einmal', async ({ page }) => {
		await open(page, withHistory([{ key: 'bp', kg: 60, reps: 12 }]));
		await startAt(page);
		const bp = item(page, 'Beinpresse');
		await fill(page, 'Beinpresse', '62,5');
		await reset(page);
		await bp.locator('.set[data-set$=":0"]').click({ position: { x: 12, y: 12 } });
		const toast = page.locator('.toast');
		await expect(toast).toContainText(/Bestwert.*62,5\skg\s×\s12|62,5\skg\s×\s12.*Bestwert/);
		await expect(toast).toHaveClass(/record/);
		await expect(toast.locator('.trophy')).toBeVisible();
		await expect(toast.getByRole('button', { name: 'Rückgängig' })).toBeVisible(); // Rückgängig bleibt
		await expect.poll(() => animsOn(page, 'tl-fill')).toEqual([expect.objectContaining({ ms: 300, props: ['transform'] })]);
		// Sichtbar: bis die Füllung fertig ist, bleibt die Fläche ungetönt (--card), die Tönung kommt über den Kreis
		const [card, soft] = [await tokenBg(page, '--card'), await tokenBg(page, '--primary-soft')];
		expect(card).not.toBe(soft);
		expect(await get(page, '__fillBg')).toBe(card);
		await expect.poll(() => bp.locator('[aria-label^="Satz 1"]').evaluate((el) => [el.dataset.fx ?? null, getComputedStyle(el).backgroundColor])).toEqual([null, soft]);
		// Funken statt Glanz (Lukas 18. 12. 2026): 14 Funken je 620 ms, nur transform/opacity
		await expect.poll(async () => (await animsOn(page, 'tl-spark')).map((a) => a.ms)).toEqual(Array(14).fill(620));
		expect((await animsOn(page, 'tl-spark')).every((a) => a.fill === 'backwards' && a.props.join() === 'opacity,transform')).toBe(true);
		await expect.poll(() => get(page, '__glows')).toContainEqual({ what: 'set', tone: 'record', ms: '700ms' });
		expect(await get(page, '__haptics')).toEqual(['success']);
		expect(await toast.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual(
			await page.evaluate(() => {
				const p = document.createElement('i');
				document.body.append(p);
				p.style.backgroundColor = 'var(--record)';
				p.style.color = 'var(--on-record)';
				const r = [getComputedStyle(p).backgroundColor, getComputedStyle(p).color];
				p.remove();
				return r;
			})
		);

		// Satz 2 ohne Bestwert: Füllkreis und Häkchen, das sich zeichnet; neutraler Hinweis, kein Gold
		await reset(page);
		await bp.locator('.set[data-set$=":1"]').click();
		await expect(toast).toContainText(/Beinpresse: Satz 2( von \d| ·)/);
		await expect(toast).not.toHaveClass(/record/);
		await expect.poll(async () => (await animsOn(page, 'tl-fill')).length).toBe(1);
		await expect.poll(async () => (await get(page, '__anims')).some((a) => a.props.includes('strokeDashoffset') && a.fill === 'backwards' && a.ms === 250)).toBe(true);
		expect((await get(page, '__glows')).filter((g) => g.tone === 'record')).toEqual([]);
		expect((await get(page, '__haptics')).at(-1)).toBe('light');
		expect(await get(page, '__overlap')).toBe(0);
	});

	test('B2 d: schließt der Bestwert-Satz den Schritt ab, leuchtet nur der Satz, das Segment wechselt nur die Farbe, Haptik einmal', async ({ page }) => {
		await open(page, withHistory([{ key: 'bp', kg: 60, reps: 12 }]));
		await startAt(page);
		const bp = item(page, 'Beinpresse');
		const lz = item(page, 'Latzug');
		await fill(page, 'Beinpresse', 60);
		await fill(page, 'Latzug', 40);
		for (const k of [1, 2]) {
			await bp.locator(`.set[data-set$=":${k - 1}"]`).click();
			await lz.locator(`.set[data-set$=":${k - 1}"]`).click();
		}
		await lz.locator('.set[data-set$=":2"]').click();
		await fill(page, 'Beinpresse', '62,5');
		await reset(page);
		const before = (await get(page, '__haptics')).length;
		await bp.locator('.set[data-set$=":2"]').click();
		await expect(page.locator('.rest.show .rdone')).toHaveText(doneLine('kraft', 'Beinpresse + Latzug'));
		await expect.poll(() => get(page, '__glows')).toContainEqual(expect.objectContaining({ what: 'set', tone: 'record' }));
		await page.waitForTimeout(1200); // ein Segment-Moment wäre jetzt vorbei
		expect((await get(page, '__glows')).map((g) => g.what)).toEqual(['set']);
		expect((await get(page, '__haptics')).slice(before)).toEqual(['success']);
		expect(await get(page, '__overlap')).toBe(0);
	});

	test('D5 c und E1 b: Haken zeichnet sich; fertiger Bereich: Funken am Haken statt Segment-Leuchten (Lukas 18. 12. 2026)', async ({ page }) => {
		await open(page, kraft3());
		await startRoutine(page);
		await goToStep(page, 'Schulter-Vorbereitung');
		const boxes = page.locator('.it .chk');
		await reset(page);
		await boxes.nth(0).click();
		await expect.poll(async () => (await get(page, '__anims')).some((a) => a.props.includes('strokeDashoffset') && a.fill === 'backwards')).toBe(true);
		for (let k = 1; k < 3; k++) await boxes.nth(k).click();
		await expect.poll(async () => (await animsOn(page, 'tl-spark')).length).toBe(14);
		await expect(page.locator('.rest.show .rdone')).toHaveText(doneLine('prep', 'Schulter-Vorbereitung'));
		await expect(page.locator('.rest.show .rdone')).toHaveAttribute('data-praise', '');
		expect(await get(page, '__glows')).toEqual([]);
		expect(await get(page, '__overlap')).toBe(0);
		// Füllstand über scaleX statt Breite (nur transform)
		await expect.poll(() => page.locator('.prog .seg.full i').first().evaluate((el) => getComputedStyle(el).transform)).toBe('matrix(1, 0, 0, 1, 0, 0)');
	});

	test('Timer-Ende: Funken aus dem Ring (statt D12 b); schließt er den Schritt ab, kein zweiter Moment am Segment', async ({ page }) => {
		await page.clock.install();
		await open(page, kraft3());
		await startRoutine(page);
		// an einem Trainingstag laut Wochenplan leuchtet auf Start „Starten“ (D16 a), das gehört nicht zur Einheit
		await reset(page);
		await page.getByRole('button', { name: 'Start', exact: true }).click();
		await page.clock.fastForward('09:58');
		await page.clock.runFor(3000);
		await expect(page.locator('.rest.show .rdone')).toHaveText(doneLine('warm', 'Aufwärmen'));
		await expect.poll(async () => (await animsOn(page, 'tl-spark')).length).toBe(14);
		await page.clock.runFor(2000);
		expect(await get(page, '__glows')).toEqual([]);
		expect((await animsOn(page, 'tl-spark')).length).toBe(14);
	});

	test('läuft der Timer auf einem anderen Schritt ab, springen die Funken am Segment statt am Ring', async ({ page }) => {
		await page.clock.install();
		await open(page, kraft3());
		await startRoutine(page);
		await page.getByRole('button', { name: 'Start', exact: true }).click();
		await page.getByRole('button', { name: 'Nächster Schritt' }).click();
		await expect(page.locator('.timer .dial')).toHaveCount(0);
		await reset(page);
		await page.clock.fastForward('09:58');
		await page.clock.runFor(3000);
		await expect.poll(async () => (await animsOn(page, 'tl-spark')).length).toBe(14);
		expect(await get(page, '__overlap')).toBe(0);
	});

	test('B3 d: Pausenbalken linear über scaleX; kurz vor dem Ende auf --primary mit Leuchten, „Gleich: …“ bleibt', async ({ page }) => {
		await page.clock.install();
		await open(page, kraft3());
		await startAt(page);
		await fill(page, 'Beinpresse', 60);
		await fill(page, 'Latzug', 40);
		await showTab(page, 'Beinpresse');
		await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
		await showTab(page, 'Latzug');
		await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
		const rest = page.locator('.rest.show');
		await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse · Satz 2');
		const bar = await rest.locator('.rb span').evaluate((el) => el.getAnimations().filter((a) => !(a instanceof CSSTransition)).map((a) => ({ easing: a.effect.getTiming().easing, frames: a.effect.getKeyframes().map((k) => k.transform) })));
		expect(bar).toHaveLength(1);
		expect(bar[0].easing).toBe('linear');
		expect(bar[0].frames.at(-1)).toBe('scaleX(0)');
		await reset(page);
		for (let i = 0; i < 800 && !(await page.locator('.rest.ending').count()); i++) await page.clock.runFor(250);
		await expect(rest).toHaveClass(/ending/);
		await expect(rest.locator('.rnext')).toHaveText('Gleich: Beinpresse · Satz 2'); // eine Zeile im Lauf und im Vorlauf (Prüfung 18. 12. 2026, E14)
		expect(await get(page, '__glows')).toEqual([{ what: 'rest', tone: 'primary', ms: '600ms' }]);
		const [bg, primary] = await rest.evaluate((el) => {
			const p = document.createElement('i');
			document.body.append(p);
			p.style.backgroundColor = 'var(--primary)';
			const r = [getComputedStyle(el).backgroundColor, getComputedStyle(p).backgroundColor];
			p.remove();
			return r;
		});
		expect(bg).toBe(primary);
	});

	test('C1 c und Vorher/Nachher: Zeilen versetzt, Kreis und Häkchen, Zahlen zählen; Bestwert „vorher (Datum) → heute“, danach Gold', async ({ page }) => {
		await open(page, withHistory([{ key: 'bp', kg: 60, reps: 12 }]));
		await startAt(page);
		await fill(page, 'Beinpresse', '62,5');
		await showTab(page, 'Beinpresse');
		await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
		await endTraining(page);
		await reset(page);
		await page.getByRole('button', { name: 'Einheit speichern' }).click();
		await page.locator('main.done h1').waitFor();
		await expect(page.locator('.tiles .sr-only').first()).toBeAttached(); // zählt gerade: Endwert für Screenreader
		await expect(page.locator('.tiles .sr-only')).toHaveCount(0); // danach nur noch der Endwert
		await expect(page.locator('.tiles b').first()).toHaveText(/^(<\s*1|\d+)\s*min$/);
		const list = await get(page, '__anims');
		const rows = list.filter((a) => a.ms === 250 && a.fill === 'backwards' && a.props.join() === 'opacity,transform');
		expect(rows.length).toBeGreaterThan(4);
		expect(rows.slice(0, 4).map((a) => a.delay)).toEqual([0, 50, 100, 150]);
		expect(rows.some((a) => /\b(go|card)\b/.test(String(a.target)))).toBe(false); // Karten und „Fertig“ stehen still
		expect(list.filter((a) => String(a.target).includes('check') && a.ms === 300)).toEqual([expect.objectContaining({ props: ['transform'] })]);
		expect(list.some((a) => a.target === 'path' && a.props.includes('strokeDashoffset'))).toBe(true);
		await expect(page.locator('.reclist li span')).toHaveText(/^62,5 kg × 12 – vorher 60 kg \(\d{1,2}\.\d{1,2}\.(?:\d{4})?\)$/);
		await expect.poll(() => get(page, '__glows')).toContainEqual(expect.objectContaining({ what: 'recs', tone: 'record' }));
		expect(await get(page, '__overlap')).toBe(0);
	});

	test('D1 c: Welle vom Tipp-Punkt und Leuchten auf „Starten“ und „Einheit speichern“', async ({ page }) => {
		await open(page, today());
		await page.waitForLoadState('networkidle');
		// Trainingstag-Moment der Startseite (D3 b) abwarten: „Starten“ atmet zweimal (1,1 s und 2,1 s, je 900 ms); einmal
		// auf kein Leuchten zu prüfen traf unter Last (WebKit in der CI) die Lücke zwischen beiden. Erst das erste Atmen,
		// dann 1,2 s ohne Leuchten (länger als die Lücke)
		await expect.poll(async () => (await get(page, '__glows')).some((g) => g.what === 'Starten'), { timeout: 10000 }).toBe(true);
		await page.evaluate(() => new Promise((done) => {
			let t;
			const check = () => { clearTimeout(t); if (!document.querySelector('.tl-glow')) t = setTimeout(done, 1200); };
			new MutationObserver(check).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
			check();
		}));
		await reset(page);
		await page.getByRole('button', { name: 'Starten: Ganzkörper · Kraft', exact: true }).click();
		await page.getByRole('button', { name: 'Beenden', exact: true }).waitFor();
		expect((await animsOn(page, 'tl-wave')).map((a) => [a.ms, a.props.join()])).toEqual([[550, 'opacity,transform']]);
		expect(await get(page, '__glows')).toContainEqual(expect.objectContaining({ what: 'Starten', tone: 'primary', ms: '550ms' }));
		await endTraining(page);
		await reset(page);
		await page.getByRole('button', { name: 'Einheit speichern' }).click();
		await page.locator('main.done h1').waitFor();
		expect((await animsOn(page, 'tl-wave')).map((a) => a.ms)).toEqual([550]);
	});

	test('D6 c: in der Segment-Steuerung gleitet die gewählte Fläche 320 ms, der Wert gilt sofort', async ({ page }) => {
		await open(page, kraft3());
		await page.goto('/koerper/aktivitaet?neu');
		const seg = page.getByRole('radiogroup', { name: /Anstrengung/ });
		await expect(seg.getByRole('radio', { name: /^mittel/ })).toHaveAttribute('aria-checked', 'true');
		await reset(page);
		await seg.getByRole('radio', { name: /^leicht/ }).click();
		await expect(seg.getByRole('radio', { name: /^leicht/ })).toHaveAttribute('aria-checked', 'true');
		expect((await animsOn(page, 'tl-seg-glide')).map((a) => a.ms)).toEqual([320]);
		await expect(seg.locator('.tl-seg-glide')).toHaveCount(0); // danach weg, das Feld trägt seine Tönung selbst
		await expect(seg.locator('[data-glide]')).toHaveCount(0);
	});

	test('D2 b: „… hinzufügen“ leuchtet einmal beim Wechsel gesperrt → bereit, nicht beim Öffnen und nicht bei weiterer Auswahl', async ({ page }) => {
		await open(page, kraft3());
		await page.goto('/plan/routine?id=own_gk');
		await page.getByRole('article', { name: 'Block Kraft', exact: true }).getByRole('button', { name: 'Übungen hinzufügen' }).click();
		const picker = page.getByRole('dialog', { name: 'Übungen hinzufügen', exact: true });
		await expect(picker.getByRole('button', { name: 'Übungen auswählen' })).toBeDisabled();
		await reset(page);
		await picker.getByLabel('Übung suchen').fill('Rud');
		await picker.getByRole('button', { name: /^Rudermaschine mit Brustpolster/ }).click();
		await expect.poll(() => get(page, '__glows')).toEqual([{ what: '1 Übung hinzufügen', tone: 'primary', ms: '700ms' }]);
		await picker.getByLabel('Übung suchen').fill('Bein');
		await picker.getByRole('button', { name: /^Beinbeuger/ }).first().click();
		await expect(picker.getByRole('button', { name: '2 Übungen hinzufügen' })).toBeVisible();
		await page.waitForTimeout(300);
		expect((await get(page, '__glows')).length).toBe(1);
	});
});

test.describe('Schalter und Sicherheit', () => {
	test('„Erfolge zeigen“ aus: Bestwert bleibt als Text und Pokal, ohne Gold, Glanz und Feier-Haptik; Abschluss ohne Kreis und Zählen', async ({ page }) => {
		await open(page, withHistory([{ key: 'bp', kg: 60, reps: 12 }]), (db) => (db.user.progress = { v: 1, pauses: [], celebrated: {}, show: false }));
		await startAt(page);
		const bp = item(page, 'Beinpresse');
		await fill(page, 'Beinpresse', '62,5');
		await reset(page);
		await bp.locator('.set[data-set$=":0"]').click();
		await expect(page.locator('.toast')).toContainText(/Bestwert.*62,5\skg\s×\s12|62,5\skg\s×\s12.*Bestwert/);
		await expect(page.locator('.toast')).not.toHaveClass(/record/);
		await expect(bp.getByRole('button', { name: 'Satz 1, neuer Bestwert' })).toBeVisible();
		await page.waitForTimeout(900);
		expect(await animsOn(page, 'tl-sheen')).toEqual([]);
		expect((await get(page, '__glows')).filter((g) => g.tone === 'record')).toEqual([]);
		expect(await get(page, '__haptics')).toEqual(['light']);
		expect((await animsOn(page, 'tl-fill')).length).toBe(1); // Rückmeldung „erfasst“ bleibt

		await endTraining(page);
		await reset(page);
		await page.getByRole('button', { name: 'Einheit speichern' }).click();
		await page.locator('main.done h1').waitFor();
		await page.waitForTimeout(400);
		await expect(page.locator('.tiles .sr-only')).toHaveCount(0);
		const list = await get(page, '__anims');
		expect(list.filter((a) => String(a.target).includes('check') && a.ms === 300)).toEqual([]); // kein Kreis 0,9 → 1
		expect(list.filter((a) => a.ms === 250 && a.fill === 'backwards').length).toBeGreaterThan(4); // nur versetztes Erscheinen
	});

	test('Meiden (J3, Prinzip 3): Bestwert an einer gemiedenen Übung ohne Gold, Glanz und Feier-Haptik', async ({ page }) => {
		await open(page, withHistory([{ key: 'lz', kg: 40, reps: 12 }]), (db) => {
			db.user.coach = { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['overhead'], ask: [], note: '' }] };
		});
		await startAt(page);
		const lz = item(page, 'Latzug');
		await fill(page, 'Latzug', '42,5');
		await reset(page);
		await lz.locator('.set[data-set$=":0"]').click();
		await expect(page.locator('.toast')).toContainText(/Bestwert.*42,5\skg\s×\s12|42,5\skg\s×\s12.*Bestwert/);
		await expect(page.locator('.toast')).not.toHaveClass(/record/);
		await showTab(page, 'Latzug');
		await expect(lz.getByRole('button', { name: 'Satz 1, neuer Bestwert' })).toBeVisible();
		await page.waitForTimeout(900);
		expect(await animsOn(page, 'tl-sheen')).toEqual([]);
		expect((await get(page, '__glows')).filter((g) => g.tone === 'record')).toEqual([]);
		expect(await get(page, '__haptics')).toEqual(['light']);
	});
});

test.describe('reduziert', () => {
	test.use({ reducedMotion: 'reduce' });

	test('Einheit: Endzustand sofort – kein Füllkreis, kein Zeichnen, kein Glanz; Bestwert nur kurzer Schein; Balken ohne Bewegung', async ({ page }) => {
		await open(page, withHistory([{ key: 'bp', kg: 60, reps: 12 }]));
		await startAt(page);
		const bp = item(page, 'Beinpresse');
		await fill(page, 'Beinpresse', '62,5');
		await reset(page);
		await bp.locator('.set[data-set$=":0"]').click();
		await expect(page.locator('.toast')).toHaveClass(/record/); // Gold-Hinweis ist Zustand, keine Bewegung
		await expect.poll(() => get(page, '__glows')).toEqual([{ what: 'set', tone: 'record', ms: '400ms' }]);
		await showTab(page, 'Latzug');
		await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
		await expect(page.locator('.rest.show')).toBeVisible();
		expect(await page.locator('.rest .rb span').evaluate((el) => [el.getAnimations().length, el.style.transform.startsWith('scaleX(')])).toEqual([0, true]);
		await goToStep(page, 'Schulter-Vorbereitung');
		for (let k = 0; k < 3; k++) await page.locator('.it .chk').nth(k).click();
		await page.waitForTimeout(600);
		expect((await get(page, '__glows')).filter((g) => g.what === 'seg')).toEqual([]);
		// Nur Deckkraft ist erlaubt (reduziert = keine Bewegung): Der Hinweis läuft nach 5 s mit out:fade aus, in WebKit dauert der Ablauf länger als das.
		expect((await get(page, '__anims')).filter((a) => a.props.some((p) => p !== 'opacity'))).toEqual([]);
	});

	test('Abschluss und Starten: keine Bewegung, „Starten“ nur kurzer Schein', async ({ page }) => {
		await open(page, today());
		await reset(page);
		await page.waitForLoadState('networkidle');
		await expect(page.locator('.tl-glow')).toHaveCount(0); // Trainingstag-Moment der Startseite (D3 b) ist vorbei
		await page.getByRole('button', { name: 'Starten: Ganzkörper · Kraft', exact: true }).click();
		await page.getByRole('button', { name: 'Beenden', exact: true }).waitFor();
		expect(await get(page, '__glows')).toContainEqual(expect.objectContaining({ what: 'Starten', ms: '400ms' }));
		await endTraining(page);
		await reset(page);
		await page.getByRole('button', { name: 'Einheit speichern' }).click();
		await page.locator('main.done h1').waitFor();
		await page.waitForTimeout(400);
		await expect(page.locator('.tiles .sr-only')).toHaveCount(0);
		expect((await get(page, '__anims')).filter((a) => a.target !== 'toast' && !String(a.target).includes('toast'))).toEqual([]);
	});
});
