<script>
	import Dots from '$lib/Dots.svelte';
	import { setShort } from '$lib/strengthTrend.js';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { useHistory } from './context.js';

	// „Kraft · von Anfang bis heute“.
	const hs = useHistory();
	const { openTrend } = hs;
	const journey = $derived(hs.journey);
	const journeySince = $derived(hs.journeySince);
	const journeyTrainer = $derived(hs.journeyTrainer);
</script>

{#if journey.rows.length}
	<!-- Der lange Bogen (Lukas 23. 12. 2026): erster Arbeitssatz gegen den besten der letzten 4 Wochen; Tipp öffnet die Übung -->
	<section class="card strend" data-testid="strength-journey" data-damped={journey.damped || undefined}>
		<h2 class="sthead">Kraft · von Anfang bis heute <span class="sub">seit {journeySince}</span></h2>
		<ul class="strows jrows">
			{#each journey.rows as r (r.key)}
				<li><button type="button" class="strow" aria-label="{r.name}: am Anfang {setShort(r.first, r.unit)}, jetzt {setShort(r.now, r.unit)}{!journey.damped && r.gain ? `, ${r.gain}` : ''}" onclick={() => openTrend(r.key)}>
					<span class="jbody">
						<span class="stname">{r.name}</span>
						<Dots class="jsub" parts={[`Am Anfang ${setShort(r.first, r.unit)}`, `jetzt ${setShort(r.now, r.unit)}`]} />
					</span>
					{#if !journey.damped && r.gain}<span class="stval up">{r.gain}</span>{/if}
					<ChevronRight class="schev" aria-hidden="true" />
				</button></li>
			{/each}
		</ul>
		{#if journeyTrainer}<p class="jline" data-testid="journey-line">{journeyTrainer}</p>{/if}
	</section>
{/if}

<style>
	section { margin-top: var(--section-gap); }
	h2 .sub { font: 500 var(--fs-md) var(--font-sans); color: var(--muted-foreground); }
	/* L-V01: Kraft · letzte 4 Wochen */
	.sthead { margin: 0; font-size: var(--fs-md); font-weight: 600; color: var(--muted-foreground); }
	.strows { list-style: none; margin: 0 calc(-1 * var(--card-pad)); padding: 0; }
	.strow { display: flex; width: 100%; align-items: center; gap: 8px; min-height: 44px; padding: 6px var(--card-pad); border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--foreground); font: inherit; text-align: left; }
	.strow:focus-visible { outline-offset: -3px; }
	.stname { flex: 1; min-width: 0; font-size: var(--fs-base); }
	.stval { font-size: var(--fs-base); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.strow :global(.schev) { flex: none; width: 18px; height: 18px; color: var(--info-ink); }
	/* Kraft · von Anfang bis heute: zweizeilige Zeilen, Zuwachs rechts */
	.sthead .sub { font-weight: 400; white-space: nowrap; text-transform: none; }
	.jrows { margin-top: 8px; }
	.jbody { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.jbody :global(.jsub) { font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); }
	.stval.up { color: var(--record-ink); }
	.jline { margin: 10px 0 0; font-size: var(--fs-base); line-height: 1.4; color: var(--foreground); }
</style>
