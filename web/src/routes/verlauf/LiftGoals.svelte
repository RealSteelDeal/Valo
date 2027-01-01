<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import GoalBar from '$lib/GoalBar.svelte';
	import { rowText, goalText } from '$lib/liftGoal.js';
	import { shortDay } from '$lib/summary.js';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { useHistory } from './context.js';

	// „Deine Ziele“ (Kraftziel je Übung, Lukas 1. 1. 2027): nur mit gesetztem Ziel; Tipp öffnet die Bestwerte der Übung.
	const LIMIT = 4; // (G) wie die Karten „Kraft“
	const hs = useHistory();
	const { openTrend } = hs;
	const rows = $derived(hs.goalList);
	const text = (r) => (r.doneAt ? `${goalText(r.goal, r.tracking)} geschafft am ${shortDay(r.doneAt.toISOString())}` : rowText(r));
</script>

{#snippet list(items)}
	<ul class="gorows">
		{#each items as r (r.key)}
			<li><button type="button" class="gorow" onclick={() => openTrend(r.key, 'bestwerte')}>
				<span class="gobody">
					<span class="goname">{r.name}</span>{' '}
					<span class="goval">{text(r)}</span>
					<GoalBar pct={r.pct} gold={!!r.doneAt && hs.goalIsGold(r.key)} />
				</span>
				<ChevronRight class="schev" aria-hidden="true" />
			</button></li>
		{/each}
	</ul>
{/snippet}

{#if rows.length}
	<section class="card" data-testid="lift-goals">
		<h2 class="gohead">Deine Ziele</h2>
		{@render list(rows.slice(0, LIMIT))}
		{#if rows.length > LIMIT}<Disclosure summary="Alle Ziele ({rows.length - LIMIT} weitere)">{@render list(rows.slice(LIMIT))}</Disclosure>{/if}
	</section>
{/if}

<style>
	section { margin-top: var(--section-gap); }
	.gohead { margin: 0; font-size: var(--fs-md); font-weight: 600; color: var(--muted-foreground); }
	.gorows { list-style: none; margin: 8px calc(-1 * var(--card-pad)) 0; padding: 0; }
	.gorow { display: flex; width: 100%; align-items: center; gap: 8px; min-height: 44px; padding: 10px var(--card-pad); border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--foreground); font: inherit; text-align: left; }
	.gorow:focus-visible { outline-offset: -3px; }
	.gobody { flex: 1; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
	.goname { font-size: var(--fs-base); }
	.goval { font-size: var(--fs-sm); color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.gorow :global(.schev) { flex: none; width: 18px; height: 18px; color: var(--info-ink); }
</style>
