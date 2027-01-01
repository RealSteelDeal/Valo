<script>
	// „Diese Woche“ im Tab Plan als Tagesliste (Lukas 20. 12. 2026, Skizze K3; vorher dieselbe runde Leiste wie auf
	// Start, dort war das Ziehen nicht zu erkennen): eine Zeile je Tag mit Datum wie im Kalender (heute gefüllt,
	// Feiertag mit Namen), der Termin als Karte mit Name, Uhrzeit, Dauer und Griff. Tippen öffnet das Tag-Sheet
	// (`onpick(i)`), Ziehen am Griff nach oben oder unten verschiebt den Termin nur diese Woche (`ondrop(von, nach)`,
	// erlaubte Tage aus `canDrop`, Griff nur am offenen Termin, den das Ziehen bewegt (`canGrip`), gleiche Regeln wie „Verschieben“ im Sheet). Der Griff zieht sofort (kein Halten),
	// die Seite scrollt am Rand mit. Name je Zeile aus `dayLabel` (beginnt mit dem sichtbaren „Mo 21“), Name der Liste
	// `WEEK_STRIP_LABEL`. `days` aus `weekDays`, `minutes(routine)` für „ca. 75 min“.
	import { reducedMotion } from '$lib/motion.js';
	import Dots from './Dots.svelte';
	import Check from '@lucide/svelte/icons/check';
	import { approxMin } from './format.js';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import { haptic } from './haptic.js';
	import { stripState, dayLabel, outsideText, WEEK_STRIP_LABEL } from './today.js';
	import { routineLabel } from './routineName.js';
	import { onDestroy } from 'svelte';

	let { days = [], onpick = undefined, canGrip = undefined, canDrag = undefined, canDrop = undefined, ondrop = undefined, minutes = null } = $props();

	const KIND = { kraft: 'Kraft', ausdauer: 'Ausdauer' };
	const nameOf = (d) => routineLabel(d.slot.routine?.name) || KIND[d.slot.kind];
	function metaOf(d, st) {
		const s = d.slot;
		const min = s.routine && minutes ? minutes(s.routine) : 0;
		const state = st.state === 'done' ? 'erledigt' : st.state === 'early' ? `schon am ${d.early} erledigt` : st.state === 'paused' ? 'pausiert' : '';
		return [s.entry.time, min ? `ca. ${approxMin(min)}\u00a0min` : '', s.bonus ? 'Bonus' : '', d.moved ? `verschoben von ${d.moved}` : s.entry.timeFrom ? `sonst ${s.entry.timeFrom}` : '', state].filter(Boolean).join(' · ');
	}
	const freeOf = (d, st) => (st.state === 'done' ? `${KIND[d.kind]} erledigt` : st.state === 'paused' ? 'pausiert' : 'frei');
	const extraOf = (d, st) => [st.also ? `${KIND[st.also]} erledigt` : '', outsideText(d.outside)].filter(Boolean).join(' · ');

	let list = $state();
	let drag = $state(null); // { from, to, dy }
	let press = null; // { id, y, sy, i }
	let lastY = 0;
	let raf = 0;
	let rest = 0;
	let swallow = false; // Klick nach dem Ziehen nicht als Tipp werten
	const indexAt = (y) => {
		const rows = [...list.children];
		const i = rows.findIndex((li) => y < li.getBoundingClientRect().bottom);
		return i < 0 ? rows.length - 1 : i;
	};
	function down(e, i) {
		if (!ondrop || !canDrag?.(i) || e.button > 0) return;
		press = { id: e.pointerId, y: e.clientY, sy: scrollY, i };
		try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* schon losgelassen */ }
	}
	function follow() {
		if (!drag || !press) return;
		// die Karte bleibt innerhalb der Liste
		const r = list.getBoundingClientRect();
		const y = Math.max(r.top, Math.min(r.bottom - 1, lastY));
		const dy = y + scrollY - (press.y + press.sy);
		const to = indexAt(y);
		if (to === drag.to && dy === drag.dy) return;
		if (to !== drag.to) haptic('light');
		// b12: hebt ab und neigt sich mit dem Zugtempo
		const lean = reducedMotion() ? 0 : Math.max(-7, Math.min(7, (drag.dy - dy) * 0.8));
		drag = { ...drag, dy, to, lean };
		clearTimeout(rest);
		rest = setTimeout(() => { if (drag) drag = { ...drag, lean: 0 }; }, 80);
	}
	function edge() {
		raf = 0;
		if (!drag) return;
		// Mitscrollen nur in Zugrichtung und nur, solange die Seite sich bewegt
		const down = lastY > press.y;
		const step = !down && lastY < 90 ? -10 : down && lastY > innerHeight - 130 ? 10 : 0;
		if (!step) return;
		const before = scrollY;
		scrollBy(0, step);
		if (scrollY === before) return;
		follow();
		raf = requestAnimationFrame(edge);
	}
	function move(e) {
		if (!press || e.pointerId !== press.id) return;
		e.preventDefault();
		lastY = e.clientY;
		if (!drag) {
			if (Math.abs(e.clientY - press.y) < 6) return;
			drag = { from: press.i, to: press.i, dy: 0, lean: 0 };
			haptic('light');
		}
		follow();
		if (!raf) raf = requestAnimationFrame(edge);
	}
	function up(e) {
		if (!press || e.pointerId !== press.id) return;
		const d = drag;
		cancel();
		if (!d) return;
		swallow = true;
		setTimeout(() => (swallow = false), 0);
		if (d.to !== d.from && canDrop?.(d.from, d.to)) ondrop(d.from, d.to);
	}
	function cancel() {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
		clearTimeout(rest);
		press = null;
		drag = null;
	}
	onDestroy(cancel);
	const pick = (i) => {
		if (swallow) return;
		onpick?.(i);
	};
	const dragOf = (i) => (!drag ? undefined : drag.from === i ? 'from' : drag.to === i ? (canDrop?.(drag.from, i) ? 'ok' : 'no') : canDrop?.(drag.from, i) ? 'can' : undefined);
</script>

<ol class="agenda" aria-label={WEEK_STRIP_LABEL} bind:this={list} data-dragging={drag ? '' : undefined}>
	{#each days as d, i (d.key)}
		{@const st = stripState(d)}
		{@const extra = extraOf(d, st)}
		<li class:today={d.today} data-day={d.key} data-kind={d.kind} data-planned={d.planned} data-state={st.state} data-tone={st.tone} data-before={d.before ? '' : undefined} data-paused={d.paused ? '' : undefined} data-holiday={d.holiday ? '' : undefined} data-drag={dragOf(i)}>
			<button type="button" class="drow dbtn" class:dayrow={!!d.slot} aria-haspopup="dialog" aria-label={dayLabel(d, i)} onclick={() => pick(i)}>
				<span class="dc"><span class="wd">{d.label}</span><span class="dn">{d.date}</span></span>
				<span class="bx">
					{#if d.holiday}<span class="hol">{d.holiday}</span>{/if}
					{#if d.slot}
						<span class="ev" style:translate={drag?.from === i ? `0 ${drag.dy}px` : null} style:--lean={drag?.from === i ? `${drag.lean}deg` : null}>
							<span class="ic">{#if st.state === 'done' || st.state === 'early'}<Check strokeWidth={3} />{:else if d.slot.kind === 'kraft'}<Dumbbell />{:else}<HeartPulse />{/if}</span>
							<span class="tx"><b>{nameOf(d)}</b><small class="dt"><Dots text={metaOf(d, st)} /></small></span>
							{#if ondrop && canGrip?.(i) && canDrag?.(i)}
								<!-- Griff: kein eigener Knopf (Tastatur und Screenreader verschieben im Tag-Sheet) -->
								<span class="grip" aria-hidden="true" data-grip onpointerdown={(e) => down(e, i)} onpointermove={move} onpointerup={up} onpointercancel={cancel} onlostpointercapture={cancel}><GripVertical /></span>
							{/if}
						</span>
					{:else}
						<span class="free">{#if st.state === 'done'}<Check strokeWidth={3} />{/if}{freeOf(d, st)}</span>
					{/if}
					{#if extra}<span class="extra">{extra}</span>{/if}
				</span>
			</button>
		</li>
	{/each}
</ol>

<style>
	.agenda { list-style: none; margin: 0; padding: 0; }
	.agenda li + li { border-top: 1px solid var(--border); }
	.drow { width: 100%; min-height: var(--row-min-sub); display: flex; align-items: center; gap: 12px; padding: 6px 4px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; -webkit-touch-callout: none; }
	/* Datum wie im Kalender: Wochentag klein, Tageszahl im Kreis (heute gefüllt, Feiertag in Rot) */
	.dc { flex: none; align-self: flex-start; padding-top: 2px; width: 40px; display: grid; justify-items: center; gap: 1px; font-size: var(--fs-xs); font-weight: 600; color: var(--muted-foreground); }
	.dn { width: var(--day-size); height: var(--day-size); display: grid; place-items: center; border-radius: 50%; font-size: var(--fs-xl); font-weight: 700; color: var(--foreground); font-variant-numeric: tabular-nums; }
	.today .wd { color: var(--foreground); font-weight: 800; }
	.today .dn { background: var(--primary); color: var(--primary-foreground); }
	[data-holiday]:not(.today) .dn { color: var(--destructive-ink); }
	.bx { flex: 1; min-width: 0; display: grid; gap: 4px; }
	.hol { font-size: var(--fs-sm); color: var(--destructive-ink); }
	.free { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.free :global(svg) { width: 14px; height: 14px; }
	.extra { font-size: var(--fs-xs); color: var(--muted-foreground); }
	/* Termin als Karte: geplant getönt mit Balken in der Farbe der Art, erledigt mit Haken, pausiert gestreift */
	.ev { position: relative; display: flex; align-items: center; gap: 10px; min-height: var(--control-h-lg); padding: 6px 0 6px 10px; border-radius: var(--radius-md); border-left: 4px solid var(--primary); background: var(--primary-soft); color: var(--primary-ink); }
	[data-tone='ausdauer'] .ev { border-left-color: var(--info); background: var(--info-soft); color: var(--info-ink); }
	[data-state='early'] .ev { background: transparent; box-shadow: inset 0 0 0 1px var(--control-border); }
	[data-state='paused'] .ev { border-left-color: var(--control-border); color: var(--muted-foreground); background: repeating-linear-gradient(135deg, var(--muted) 0 3px, transparent 3px 6px); }
	.ic { flex: none; display: grid; place-items: center; }
	.ic :global(svg) { width: 18px; height: 18px; }
	.tx { flex: 1; min-width: 0; display: grid; gap: 1px; }
	.tx b { font-size: var(--fs-base); color: var(--foreground); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.tx small { font-size: var(--fs-sm); color: inherit; font-variant-numeric: tabular-nums; }
	/* Griff: 44 px breit, nimmt den Finger sofort (kein Scrollen auf dem Griff) */
	.grip { flex: none; width: 44px; align-self: stretch; display: grid; place-items: center; color: var(--muted-foreground); touch-action: none; cursor: grab; user-select: none; }
	.grip :global(svg) { width: 20px; height: 20px; }
	[data-dragging] { cursor: grabbing; }
	[data-dragging] .grip { cursor: grabbing; }
	li[data-drag='from'] .ev { z-index: 2; box-shadow: 0 8px 20px var(--shadow-strong); transform: perspective(700px) translateZ(20px) rotateX(var(--lean, 0deg)); }
	li[data-drag='can'] .bx { outline: 1px solid var(--control-border); outline-offset: 2px; border-radius: var(--radius-md); }
	li[data-drag='ok'] { background: var(--primary-soft); }
	li[data-drag='ok'] .bx { outline: 2px solid var(--primary); outline-offset: 2px; border-radius: var(--radius-md); }
	li[data-drag='no'] .bx { outline: 2px solid var(--destructive); outline-offset: 2px; border-radius: var(--radius-md); }
	@media (prefers-reduced-motion: no-preference) { .ev { transition: transform 150ms var(--ease-out); } }
</style>
