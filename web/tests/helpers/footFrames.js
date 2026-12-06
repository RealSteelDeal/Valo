// Fuß eines Warum-Sheets beim Ausblenden beobachten (E6-Review: Aktionen gehören zum gehaltenen Inhalt).
/**
 * Beschriftungen im Fuß des Warum-Sheets je Frame, vom ersten Frame vor dem Schließen, bis der Dialog weg ist
 * (höchstens `ms`): Das Sheet blendet 500 ms aus, der Fuß darf dabei nicht wechseln oder verschwinden. Ablauf:
 * `const frames = await footFrames(…)` (die Aufzeichnung läuft, der erste Frame mit offenem Sheet ist erfasst), dann
 * schließen, dann `await frames()`. Ohne diesen Handschlag überholte auf einer langsamen Maschine der Tastendruck den
 * ersten Frame, und die Liste blieb leer.
 */
export async function footFrames(page, title, ms = 5000) {
	await page.evaluate(([t, ms]) => new Promise((ready) => {
		const rec = (window.__footFrames = { out: [], done: false });
		const t0 = performance.now();
		const tick = () => {
			const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => x.textContent.includes(t));
			if (d) rec.out.push([...d.querySelectorAll('.acts button')].map((b) => b.textContent.trim()).join(' | '));
			if (d && performance.now() - t0 < ms) requestAnimationFrame(tick);
			else rec.done = true;
			ready(); // nach dem ersten Frame (mit Sheet; ohne Sheet ist die Aufzeichnung schon zu Ende und leer)
		};
		requestAnimationFrame(tick);
	}), [title, ms]);
	return async () => {
		await page.waitForFunction(() => window.__footFrames.done, null, { timeout: ms + 2000 });
		return page.evaluate(() => window.__footFrames.out);
	};
}
