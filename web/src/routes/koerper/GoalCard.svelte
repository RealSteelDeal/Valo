<script>
	import OkText from '$lib/OkText.svelte';
	import Dots from '$lib/Dots.svelte';
	import Target from '@lucide/svelte/icons/target';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { useBody } from './context.js';

	// Ziel-Karte (L-V09): Ziel mit „Ändern“, Ring zum nächsten Zwischenziel, geschaffte Zwischenziele.
	const bd = useBody();
	const { fmt, openGoal } = bd;
	const pv = $derived(bd.pv);
	const logLocked = $derived(bd.logLocked);
	const mileMsg = $derived(bd.mileMsg);
	const goal = $derived(bd.goal);
	const ring = $derived(bd.ring);
	const ringEl = $derived(bd.ringEl);
	const msgEl = $derived(bd.msgEl);
	const goalLine = $derived(bd.goalLine);
</script>

{#if goalLine && !logLocked}
	<!-- L-V09: eine Ziel-Karte statt Banner, Ring-Karte und Ziel-Kachel -->
	<section class="card goalcard" data-testid="goal-card" aria-labelledby="goal-title" bind:this={() => ringEl, (v) => (bd.ringEl = v)}>
		{#if mileMsg}<p class="milemsg" role="status" bind:this={() => msgEl, (v) => (bd.msgEl = v)}><OkText text={mileMsg} ok /></p>{/if}
		<div class="ghead">
			<h2 class="gtitle" id="goal-title"><Target aria-hidden="true" />Ziel {fmt(pv.goal_kg)}&nbsp;kg</h2>
			<button type="button" class="tl-textbtn gedit" onclick={openGoal} aria-label="Ändern: Größe und Ziel"><Pencil aria-hidden="true" />Ändern</button>
		</div>
		<div class="mrtop" data-testid={ring && !goal?.reached ? 'mile-ring' : undefined}>
			{#if ring && !goal?.reached}
				<svg class="mr" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
					<circle class="mrtrk" cx="28" cy="28" r="23" />
					<circle class="mrarc" class:zero={!ring.frac} cx="28" cy="28" r="23" pathLength="1" style:stroke-dashoffset={1 - ring.frac} />
				</svg>
			{/if}
			<span class="mrtx">
				{#if goalLine.eyebrow}<span class="tl-eyebrow">{goalLine.eyebrow}</span>{/if}
				{#if goalLine.value}<b class="mrval" class:ok={goalLine.ok}>{goalLine.value}</b>{/if}
				{#if goalLine.sub.length}<Dots class="mrsub" parts={goalLine.sub} />{/if}
			</span>
		</div>
		{#if ring?.done.length}
			<p class="mrdone"><span>Geschafft:</span>{#each ring.done as kg (kg)}<span class="mrchip">{fmt(kg)}&nbsp;kg</span>{/each}</p>
		{/if}
	</section>
{/if}

<style>
	section { margin-top: var(--section-gap); }
	/* Zwischenziel-Ring: Bogen in --primary auf --primary-soft, dazu Wert und Prognose */
	.goalcard { margin-top: 12px; display: grid; gap: 10px; }
	.goalcard .milemsg { margin: 0; }
	.ghead { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; margin: -6px 0; }
	.gtitle { display: flex; align-items: center; gap: 8px; margin: 0; font: 700 var(--fs-xl)/1.2 var(--font-heading); color: var(--foreground); }
	.gtitle :global(svg) { width: 20px; height: 20px; color: var(--primary-ink); }
	.gedit { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; }
	.mrval.ok { color: var(--success-ink); }
	.mrtop { display: flex; align-items: center; gap: 14px; }
	.mr { flex: none; overflow: visible; }
	.mr circle { fill: none; stroke-width: 6; }
	.mrtrk { stroke: var(--primary-soft); }
	.mrarc { stroke: var(--primary); stroke-dasharray: 1; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 28px 28px; }
	.mrarc.zero { visibility: hidden; }
	.mrtx { display: grid; gap: 2px; min-width: 0; }
	.mrval { font: var(--num-weight) var(--num-md) / 1.1 var(--num-font); color: var(--foreground); }
	.mrtx :global(.mrsub) { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.mrdone { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.mrchip { padding: 2px 8px; border-radius: var(--chip-radius); background: var(--success-soft); color: var(--success-ink); font-weight: 600; font-variant-numeric: tabular-nums; }
	button :global(svg) { width: 18px; height: 18px; }
	.milemsg { margin: 14px 0 0; font-weight: 600; }
</style>
