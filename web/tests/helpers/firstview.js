// Messung „Erster Blick“ (Leitlinie Einfach, Ebene 1): was am iPhone 12 ohne Scrollen über der TabBar steht.
// Primäraktion = sichtbarer Knopf oder Link mit der Füllfarbe --primary (gemessen statt markiert, damit kein
// Primärknopf ohne Markierung durchrutscht; im Pausen-Panel, einer Umkehrfläche, ist es --rest-accent, Korrektur B4); ausgewählte Optionen (aria-pressed/-checked/-selected) zählen nicht.

/** Stand des ersten Bildschirms: Primäraktionen (ganze Seite), Falz, Karten im ersten Bildschirm, Fehlermarkierungen. */
export const firstView = (page) => page.evaluate(() => {
	// Rollenfarbe im Kontext des Elements: Die Hervorhebungskarte (hell) ist eine Umkehrfläche mit eigenem --primary.
	const roleColor = (el, role) => {
		const probe = document.createElement('i');
		probe.style.cssText = `display:none;background:var(${role})`;
		el.parentElement.append(probe);
		const c = getComputedStyle(probe).backgroundColor;
		probe.remove();
		return c;
	};
	const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert], [aria-hidden="true"]');
	const tab = document.querySelector('nav.tabbar');
	const fold = tab && shown(tab) ? tab.getBoundingClientRect().top : innerHeight;
	const chosen = '[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"]';
	const box = (el) => { const r = el.getBoundingClientRect(); return { text: (el.getAttribute('aria-label') || el.textContent).trim().replace(/\s+/g, ' '), top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height * 10) / 10, disabled: !!el.disabled }; };
	// gesperrte Hauptaktion: seit 31. 12. 2026 in jedem Theme grau statt blass gefüllt (S-047), deshalb eigens gezählt
	const locked = [...document.querySelectorAll('button.primary:disabled')].filter(shown).map(box);
	const primaries = [...document.querySelectorAll('button, a, [role="button"]')]
		.filter((el) => shown(el) && !el.matches(chosen) && [roleColor(el, '--primary'), roleColor(el, '--rest-accent')].includes(getComputedStyle(el).backgroundColor))
		.map(box);
	const ROW = ':has(> .exhead > .extoggle[aria-expanded="false"])';
	const cards = [...document.querySelectorAll('.card, [data-slot="card"]')]
		.filter((el) => shown(el) && !el.parentElement.closest('.card, [data-slot="card"]'))
		.filter((el) => { const r = el.getBoundingClientRect(); return r.top < fold && r.bottom > 0; })
		// Zugeklappte Übungen beim Nachtragen (31. 12. 2026) sind Zeilen einer Liste und zählen zusammen als eine Karte
		.filter((el, i, all) => !el.matches(ROW) || all.findIndex((x) => x.matches(ROW)) === i)
		.map((el) => (el.querySelector('h2, h3, .tl-card-title')?.textContent || el.className).trim().slice(0, 40));
	const errors = [...document.querySelectorAll('[aria-invalid="true"], .err, [role="alert"], input, select, textarea')]
		.filter((el) => shown(el) && (el.matches('[aria-invalid="true"], .err, [role="alert"]') || getComputedStyle(el).borderTopColor === roleColor(el, '--destructive')))
		.map((el) => el.getAttribute('aria-label') || el.textContent.trim().slice(0, 40) || el.tagName);
	return { fold: Math.round(fold), primaries, locked, cards, errors };
});
