<script>
	// Ringe der Karte „Diese Woche“ (Start, Variante C): außen Kraft in --primary, innen Ausdauer in --info; die Mitte
	// (Flamme und Serie) nur mit `show` – seit 18. 12. 2026 nutzt keine Stelle sie, die Serie steht als Zeile daneben.
	// Zeichnen sich einmal beim Öffnen über stroke-dashoffset (900 ms, innen 150 ms später); reduziert
	// stehen sie sofort. Rein darstellend (aria-hidden): Werte und Satz stehen als Text daneben.
	import { onMount } from 'svelte';
	import Flame from '@lucide/svelte/icons/flame';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import { play, reducedMotion, EASE_OUT } from '$lib/motion';

	// `size` und `draw = false` für die kleinen Ringe im Serienpfad des Verlaufs; `gold` = Woche geschafft (Bögen in --record)
	let { rings, streak = 0, paused = false, show = true, size = 52, draw = true, gold = false } = $props();
	let outer = $state();
	let inner = $state();

	onMount(() => {
		if (!draw || reducedMotion()) return;
		for (const [el, to, delay] of [[outer, 1 - rings.kraft, 0], [inner, 1 - rings.ausdauer, 150]]) {
			if (el && to < 1) play(el, [{ strokeDashoffset: 1 }, { strokeDashoffset: to }], { duration: 900, delay, easing: EASE_OUT, fill: 'backwards' });
		}
	});
</script>

<span class="wring" class:gold aria-hidden="true" style:width="{size}px" style:height="{size}px">
	<svg viewBox="0 0 56 56" width={size} height={size}>
		<circle class="rglow" cx="28" cy="28" r="26" />
		<circle class="trk k" cx="28" cy="28" r="24" />
		<circle bind:this={outer} class="arc k" class:zero={!rings.kraft} cx="28" cy="28" r="24" pathLength="1" style:stroke-dashoffset={1 - rings.kraft} />
		<circle class="trk a" cx="28" cy="28" r="17" />
		<circle bind:this={inner} class="arc a" class:zero={!rings.ausdauer} cx="28" cy="28" r="17" pathLength="1" style:stroke-dashoffset={1 - rings.ausdauer} />
	</svg>
	{#if show && (streak || paused)}
		<span class="streak rcenter" class:gold={rings.met} class:paused>
			<span class="rflame">{#if paused}<CirclePause />{:else}<Flame />{/if}</span>
			<span class="rcount">{streak || ''}</span><span class="sr-only">{' '}{streak === 1 ? 'Woche' : 'Wochen'}</span>
		</span>
	{/if}
</span>

<style>
	.wring { position: relative; flex: none; width: 52px; height: 52px; }
	svg { position: absolute; inset: 0; overflow: visible; }
	circle { fill: none; stroke-width: 5; }
	.trk.k { stroke: var(--primary-soft); }
	.trk.a { stroke: var(--info-soft); }
	.arc { stroke-dasharray: 1; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 28px 28px; }
	/* bei 0 kein Punkt durch das runde Linienende */
	.arc.zero { visibility: hidden; }
	.arc.k { stroke: var(--primary); }
	.arc.a { stroke: var(--info); }
	.gold .arc { stroke: var(--record); }
	.gold .trk { stroke: var(--record-soft); }
	/* Gold-Schein nur beim Moment „Wochenziel“ (Deckkraft über playWeek), sonst unsichtbar */
	.rglow { stroke: var(--record); stroke-width: 6; opacity: 0; }
	.rcenter { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; color: var(--record-ink); line-height: 1; }
	.rcenter.paused { color: var(--muted-foreground); }
	.rflame { display: inline-grid; place-items: center; border-radius: 50%; }
	.rflame :global(svg) { width: 13px; height: 13px; }
	.rcount { font-family: var(--num-font); font-weight: 800; font-size: var(--fs-xs); min-height: 10px; color: var(--foreground); }
	.rcenter.gold .rcount { color: var(--record-ink); }
</style>
