<script>
	// Umsortieren nur am Griff. Ziehen: ab 6 px Weg folgt die Zeile dem Finger 1:1 (transform direkt,
	// kein $state je Bewegung), die anderen weichen aus, am Rand scrollt die Seite mit, über die Enden
	// hinaus Gummiband. Beim Loslassen gleitet die Zeile in 150 ms an ihren Platz, erst dann ändert sich
	// die Reihenfolge (onmove). Tastatur: Leertaste nimmt auf/legt ab, Pfeile verschieben, Escape bricht ab.
	// Der Griff ist ein Knopf, den die Zeile über `grip` bekommt: {#if grip}<button {...grip}>{/if}.
	// sorting = false (Verschlanken N22): kein Griff, `grip` ist null – Sortieren ist ein Modus, den die Seite einschaltet.
	import { tick, onDestroy, untrack } from 'svelte';
	import { targetIndex, shiftOf, autoScroll, keyTarget } from './reorder.js';
	import { rubber, reducedMotion } from './gesture.js';
	import { haptic } from './haptic.js';

	let { items = [], key = (x) => x.id, label = (x) => String(x), onmove, row, class: cls = '', insetTop = 0, insetBottom = 0, sorting = true } = $props();

	let ul = $state(null);
	let kbd = $state(null); // { from, index } während der Tastaturbedienung
	let said = $state('');
	let drag = null; // Zeiger-Zustand, absichtlich nicht reaktiv
	let settling = null; // Zeile gleitet an ihren Platz: bis dahin kein neuer Griff, sonst rechnete er mit alten Plätzen
	let moving = false; // Tastatur verschiebt gerade: der Griff verliert kurz den Fokus

	const lis = () => (ul ? [...ul.querySelectorAll(':scope > li')] : []);
	const docRect = (el) => {
		const r = el.getBoundingClientRect();
		return { top: r.top + scrollY, height: r.height };
	};
	const position = (i) => `Position ${i + 1} von ${items.length}`;

	function down(e, i) {
		if (drag || settling || kbd || e.button > 0 || !e.isPrimary || items.length < 2) return;
		const el = e.currentTarget;
		drag = { i, el, pointer: e.pointerId, y0: e.clientY, y: e.clientY, s0: scrollY, started: false, to: i, raf: 0 };
		try { el.setPointerCapture(e.pointerId); } catch { /* nicht unterstützt */ }
		el.addEventListener('pointermove', move);
		el.addEventListener('pointerup', up);
		el.addEventListener('pointercancel', cancel);
		el.addEventListener('lostpointercapture', cancel);
	}

	function begin() {
		const nodes = lis();
		const rects = nodes.map(docRect);
		const { i } = drag;
		const r = rects[i];
		const gap = i < rects.length - 1 ? rects[i + 1].top - (r.top + r.height) : i > 0 ? r.top - (rects[i - 1].top + rects[i - 1].height) : 0;
		Object.assign(drag, { started: true, nodes, rects, size: r.height + gap, min: rects[0].top - r.top, max: rects.at(-1).top + rects.at(-1).height - (r.top + r.height), still: reducedMotion() });
		const li = nodes[i];
		li.style.transition = 'none';
		li.style.zIndex = '5';
		if (!drag.still) li.classList.add('lifted');
		for (const [j, n] of nodes.entries()) if (j !== i) n.style.transition = drag.still ? 'none' : 'transform 200ms var(--ease-out)';
		ul.dataset.dragging = '';
		haptic('light');
		drag.raf = requestAnimationFrame(loop);
	}

	function update() {
		const { i, nodes, rects, size, min, max } = drag;
		let dy = drag.y - drag.y0 + (scrollY - drag.s0);
		if (dy < min) dy = min + rubber(dy - min);
		if (dy > max) dy = max + rubber(dy - max);
		// Vorderkante in Zugrichtung statt Mitte: auch ein hoher Block kommt an einem kurzen vorbei
		const to = targetIndex(rects[i].top + dy + (dy < 0 ? 0 : rects[i].height), rects, i);
		drag.dy = dy;
		place();
		if (to !== drag.to) {
			drag.to = to;
			for (const [j, n] of nodes.entries()) if (j !== i) n.style.transform = `translateY(${shiftOf(j, i, to, size)}px)`;
		}
	}

	// b12 (28. 12. 2026): Die gezogene Zeile hebt ab und neigt sich mit dem Zugtempo; steht der Finger, liegt sie wieder gerade.
	const LIFT = 'perspective(700px) translateZ(20px)';
	function place() {
		const { i, nodes, dy = 0, lean = 0, still } = drag;
		nodes[i].style.transform = `translateY(${dy}px)${still ? '' : ` ${LIFT} rotateX(${lean.toFixed(2)}deg)`}`;
	}
	function lean() {
		if (drag.still) return;
		const v = (drag.dy ?? 0) - (drag.last ?? 0);
		drag.last = drag.dy ?? 0;
		const to = Math.max(-7, Math.min(7, -v * 0.8));
		const next = (drag.lean ?? 0) + (to - (drag.lean ?? 0)) * 0.2;
		if (Math.abs(next - (drag.lean ?? 0)) < 0.02) return;
		drag.lean = next;
		place();
	}

	function loop() {
		if (!drag?.started) return;
		const v = autoScroll(drag.y, insetTop, innerHeight - insetBottom);
		if (v) {
			scrollBy(0, v);
			update();
		}
		lean();
		drag.raf = requestAnimationFrame(loop);
	}

	function move(e) {
		if (!drag || e.pointerId !== drag.pointer) return;
		drag.y = e.clientY;
		if (!drag.started) {
			if (Math.abs(drag.y - drag.y0) < 6) return;
			begin();
		}
		e.preventDefault();
		update();
	}

	function release() {
		const d = drag;
		drag = null;
		cancelAnimationFrame(d.raf);
		d.el.removeEventListener('pointermove', move);
		d.el.removeEventListener('pointerup', up);
		d.el.removeEventListener('pointercancel', cancel);
		d.el.removeEventListener('lostpointercapture', cancel);
		return d;
	}

	function reset(nodes) {
		for (const n of nodes) {
			n.style.transition = 'none';
			n.style.transform = '';
			n.style.zIndex = '';
			n.classList.remove('lifted');
		}
		if (ul) delete ul.dataset.dragging;
		requestAnimationFrame(() => nodes.forEach((n) => (n.style.transition = '')));
	}

	function up(e) {
		if (!drag || e.pointerId !== drag.pointer) return;
		const d = release();
		if (!d.started) return;
		const { i, to, nodes, rects, still } = d;
		const end = to > i ? rects[to].top + rects[to].height - (rects[i].top + rects[i].height) : rects[to].top - rects[i].top;
		haptic('light');
		const finish = async () => {
			settling = null;
			if (to !== i) onmove?.(i, to);
			await tick();
			reset(nodes);
		};
		if (still) return finish();
		nodes[i].style.transition = 'transform 180ms var(--ease-out)';
		nodes[i].style.transform = `translateY(${end}px) perspective(700px) translateZ(0px) rotateX(0deg)`;
		settling = setTimeout(finish, 180);
	}

	// Liste ändert sich während des Zugs (Zeile entfernt, neuer Stand) oder verschwindet: loslassen, nichts verschieben
	// (SEITEN-11): Plätze und Zeilen stimmen nicht mehr.
	function abort() {
		if (settling) { clearTimeout(settling); settling = null; reset(lis()); }
		if (!drag) return;
		const d = release();
		if (d.started) reset(d.nodes);
	}
	const count = $derived(items.length);
	$effect(() => { if (count >= 0) untrack(abort); });
	onDestroy(abort);

	function cancel(e) {
		if (!drag || (e.pointerId != null && e.pointerId !== drag.pointer)) return;
		const d = release();
		if (d.started) reset(d.nodes);
	}

	async function moveTo(from, to) {
		moving = true;
		onmove?.(from, to);
		await tick();
		lis()[to]?.querySelector('[data-grip]')?.focus();
		moving = false;
	}

	function keydown(e, i) {
		const it = items[i];
		if (e.key === ' ' || e.key === 'Enter') {
			e.preventDefault();
			if (kbd) {
				said = `${label(it)} abgelegt, ${position(i)}.`;
				kbd = null;
			} else {
				kbd = { from: i, index: i };
				said = `${label(it)} aufgenommen, ${position(i)}. Pfeiltasten verschieben, Leertaste legt ab, Escape bricht ab.`;
			}
			return;
		}
		if (!kbd) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			const { from, index } = kbd;
			kbd = null;
			if (index !== from) moveTo(index, from);
			said = `Verschieben abgebrochen, ${label(it)} wieder auf ${position(from)}.`;
			return;
		}
		const t = keyTarget(i, e.key, items.length);
		if (t === i && !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
		e.preventDefault();
		if (t === i) return;
		kbd = { ...kbd, index: t };
		said = `${label(it)}, ${position(t)}.`;
		moveTo(i, t);
	}

	const grip = (item, i) => ({
		'data-grip': '',
		type: 'button',
		class: 'grip',
		'aria-label': `${label(item)} verschieben`,
		'aria-pressed': kbd?.index === i,
		'aria-roledescription': 'Ziehgriff',
		onpointerdown: (e) => down(e, i),
		onkeydown: (e) => keydown(e, i),
		onblur: () => {
			if (!moving && kbd?.index === i) kbd = null;
		},
		oncontextmenu: (e) => e.preventDefault()
	});
</script>

<ul class="sortlist {cls}" bind:this={ul} data-sorting={sorting || undefined}>
	{#each items as item, i (key(item))}
		<li class:grabbed={kbd?.index === i}>{@render row(item, i, sorting ? grip(item, i) : null)}</li>
	{/each}
</ul>
<p class="sr-live" aria-live="assertive">{said}</p>

<style>
	.sortlist { list-style: none; margin: 0; padding: 0; display: grid; }
	.sortlist > li { position: relative; will-change: auto; }
	.sortlist > :global(li.lifted) { box-shadow: 0 10px 28px var(--shadow-strong); border-radius: var(--card-radius); background: var(--card); }
	.sortlist > li.grabbed { outline: 2px dashed var(--ring); outline-offset: -2px; border-radius: var(--radius-control); }
	.sortlist :global(.grip) {
		flex: none; width: 44px; height: 44px; min-height: 44px; padding: 0; border: 0; border-radius: var(--radius-control);
		background: transparent; color: var(--muted-foreground); touch-action: none; cursor: grab;
	}
	.sortlist :global(.grip[aria-pressed='true']) { background: var(--muted); color: var(--foreground); }
	.sortlist :global(.grip svg) { width: 20px; height: 20px; }
	.sortlist :global(.grip:active) { transform: none; }
	.sr-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; margin: 0; }
</style>
