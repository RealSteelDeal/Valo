// Fuß eines Warum-Sheets beim Ausblenden beobachten (E6-Review: Aktionen gehören zum gehaltenen Inhalt).
/**
 * Beschriftungen im Fuß des Warum-Sheets je Frame über `ms` (vor dem Schließen starten): das Sheet blendet 500 ms
 * aus, der Fuß darf dabei nicht wechseln oder verschwinden. Frames ohne Sheet fehlen. Ein Klick braucht in Playwright
 * länger als ein Tastendruck, daher reicht das Fenster über das Ende der Ausblendung hinaus.
 */
export function footFrames(page, title, ms = 1500) {
	return page.evaluate(([t, ms]) => new Promise((done) => {
		const out = [];
		const t0 = performance.now();
		const tick = () => {
			const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => x.textContent.includes(t));
			if (d) out.push([...d.querySelectorAll('.acts button')].map((b) => b.textContent.trim()).join(' | '));
			if (performance.now() - t0 < ms) requestAnimationFrame(tick);
			else done(out);
		};
		requestAnimationFrame(tick);
	}), [title, ms]);
}
