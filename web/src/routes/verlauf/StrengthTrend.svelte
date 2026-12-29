<script>
	import { setShort } from '$lib/strengthTrend.js';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { useHistory } from './context.js';

	// „Kraft · letzte 4 Wochen“ (L-V01).
	const hs = useHistory();
	const { openTrend } = hs;
	const trend = $derived(hs.trend);
</script>

{#if trend.rows.length}
	<!-- L-V01: Kraftverlauf der Hauptübungen; Tipp auf eine Zeile öffnet die Übung -->
	<section class="card strend" data-testid="strength-trend" data-damped={trend.damped || undefined}>
		<h2 class="sthead">Kraft ·{'\u00a0'}letzte 4{'\u00a0'}Wochen</h2>
		<p class="stline">{trend.headline}</p>
		<ul class="strows">
			{#each trend.rows as r (r.key)}
				<li><button type="button" class="strow" aria-label="{r.name}: {setShort(r.now, r.unit)}, vorher {setShort(r.then, r.unit)}" onclick={() => openTrend(r.key)}>
					<span class="stname">{r.name}</span>
					<span class="stval">{setShort(r.now, r.unit)}{#if !trend.damped && r.dir > 0}{' '}<span class="up" aria-hidden="true">↑</span>{/if}</span>
					<ChevronRight class="schev" aria-hidden="true" />
				</button></li>
			{/each}
		</ul>
		<button type="button" class="tl-textbtn stall" onclick={() => openTrend('')}>Alle Übungen ansehen</button>
	</section>
{/if}

<style>
	section { margin-top: var(--section-gap); }
	/* L-V01: Kraft · letzte 4 Wochen */
	.sthead { margin: 0; font-size: var(--fs-md); font-weight: 600; color: var(--muted-foreground); }
	.stline { margin: 4px 0 8px; font-size: var(--fs-xl); font-weight: 600; color: var(--foreground); }
	.strows { list-style: none; margin: 0 calc(-1 * var(--card-pad)); padding: 0; }
	.strow { display: flex; width: 100%; align-items: center; gap: 8px; min-height: 44px; padding: 6px var(--card-pad); border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--foreground); font: inherit; text-align: left; }
	.strow:focus-visible { outline-offset: -3px; }
	.stname { flex: 1; min-width: 0; font-size: var(--fs-base); }
	.stval { font-size: var(--fs-base); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.stval .up { color: var(--record-ink); }
	.strow :global(.schev) { flex: none; width: 18px; height: 18px; color: var(--info-ink); }
	.stall { margin-top: 4px; }
</style>
