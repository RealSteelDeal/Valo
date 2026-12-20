// Titel der Einheit (Lukas 18. 12. 2026): Name in Zeile 1 ohne Umbruch, Zusatz in Klammern kleiner darunter.

const PREP = /\s(am|an|auf|im|in|mit|ohne|unter|über|vom|zum|zur)\s/;
const TRAIL = /\s(rückwärts|vorwärts|einarmig|einbeinig|sitzend|stehend|liegend|hängend|vorgebeugt|Maschine)(?=$|,|\s\()/;

/**
 * Name und Ergänzung (Lukas 18. 12. 2026): Zeile 1 endet vor der ersten Klammer, dem ersten Komma, einer Präposition („am“,
 * „im“, „mit“ …) oder einem nachgestellten Zusatz („sitzend“, „einarmig“ …); der Rest steht kleiner darunter.
 * „Bankdrücken (Langhantel)“ → Bankdrücken / (Langhantel), „Brustpresse am Kabelturm, stehend“ → Brustpresse / am
 * Kabelturm, stehend, „Schulterdrücken sitzend (Kurzhantel)“ → Schulterdrücken / sitzend (Kurzhantel).
 */
export function splitTitle(name = '') {
	const t = String(name).trim();
	const cuts = [t.search(/\s*\([^()]+\)\s*$/), t.indexOf(', '), PREP.exec(t)?.index ?? -1, TRAIL.exec(t)?.index ?? -1].filter((i) => i > 0);
	if (!cuts.length) return { main: t, sub: '', sep: '' };
	const i = Math.min(...cuts);
	const sep = /^[,\s]+/.exec(t.slice(i))?.[0] || '';
	return { main: t.slice(0, i), sub: t.slice(i + sep.length), sep };
}

/**
 * Svelte-Action: verkleinert die Schrift einer Zeile in 1-px-Schritten bis `min`, bis sie ohne Umbruch passt; passt sie
 * auch dann nicht, darf sie umbrechen (Klasse `wrap`). Rechnet neu bei Breitenänderung und nach dem Laden der Schrift.
 */
export function fitLine(node, opts = {}) {
	let min = opts.min ?? 18;
	const fit = () => {
		node.style.fontSize = '';
		node.classList.remove('wrap');
		let size = parseFloat(getComputedStyle(node).fontSize) || 0;
		while (node.scrollWidth > node.clientWidth + 1 && size > min) {
			size -= 1;
			node.style.fontSize = `${size}px`;
		}
		if (node.scrollWidth > node.clientWidth + 1) node.classList.add('wrap');
	};
	// Nur auf Breitenänderungen reagieren und erst im nächsten Frame anpassen: die neue Schriftgröße ändert die Höhe des
	// beobachteten Elements, synchron gerechnet meldet WebKit sonst „ResizeObserver loop completed …“
	let width = -1;
	let frame = 0;
	const onResize = (entries) => {
		const w = Math.round(entries[0]?.contentRect.width ?? 0);
		if (w === width) return;
		width = w;
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(fit);
	};
	const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
	ro?.observe(node.parentElement || node);
	fit();
	document.fonts?.ready?.then(fit);
	return {
		// Svelte ruft update, bevor der neue Text im DOM steht (Tausch, Schrittwechsel): erst im nächsten Frame messen
		update(next = {}) { min = next.min ?? 18; cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); },
		destroy() { ro?.disconnect(); cancelAnimationFrame(frame); }
	};
}
