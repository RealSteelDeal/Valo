<script>
	import { routineLabel } from '$lib/routineName.js';
	import { dayShort, AB_WEEKDAYS } from '$lib/schedule';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { usePlan } from './context.js';

	// Sheet „Wochenplan anpassen?“ nach dem Anlegen von zwei Routinen.
	const pl = usePlan();
	const { adoptAB, routineName } = pl;
	const abFor = $derived(pl.abFor);
	const wedCounts = $derived(pl.wedCounts);
	const abView = $derived(pl.abView);
	const abProposal = $derived(pl.abProposal);
	const abGoal = $derived(pl.abGoal);
</script>

<BottomSheet open={!!abFor} onclose={() => (pl.abFor = null)} title="Wochenplan anpassen?">
	{#if abView && abProposal}
		<div class="abwrap">
			<p class="mute abintro">Beide Routinen sind angelegt. Vorschlag für die Woche:</p>
			<ul class="abchanges">
				{#each abProposal.changes.filter((c) => AB_WEEKDAYS.includes(c.day)) as c (c.day)}
					<li>
						<b class="abday">{dayShort(c.day)}</b>
						<span class="abtx">
							<span class="abline"><span class="abold">{routineName(c.before)}</span><ArrowRight aria-hidden="true" /><span>{routineLabel(c.after.name)}</span></span>
							<small>{c.time} · zählt zum Soll</small>
						</span>
					</li>
				{/each}
			</ul>
			{#if abProposal.wednesday}
				<label class="abswitch">
					<span><b>Mittwoch: Ausdauer zählt zum Soll</b><small>Aus: Bonus-Tag, zählt nicht zum Soll</small></span>
					<input type="checkbox" role="switch" class="switch" bind:checked={() => wedCounts, (v) => (pl.wedCounts = v)} />
				</label>
			{/if}
			<p class="mute abnote">Andere Tage bleiben unverändert. Soll pro Woche danach: {abGoal.kraft}× Kraft · Ausdauer {abGoal.zone2}&nbsp;min.</p>
			<button class="primary big" onclick={adoptAB}>Wochenplan anpassen</button>
			<button class="abskip" onclick={() => (pl.abFor = null)}>Nicht jetzt</button>
		</div>
	{/if}
</BottomSheet>

<style>
	.abwrap { display: grid; gap: 12px; }
	.abintro, .abnote { margin: 0; font-size: var(--fs-md); line-height: 1.4; }
	.abchanges { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.abchanges li { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 12px; border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.abday { width: 28px; flex: none; font: 600 var(--fs-2xl) var(--font-display); color: var(--muted-foreground); }
	.abtx { display: grid; gap: 2px; min-width: 0; }
	.abline { display: flex; flex-wrap: wrap; align-items: center; column-gap: 6px; font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.abline :global(svg) { width: 16px; height: 16px; flex: none; color: var(--muted-foreground); }
	.abold { font-weight: 400; color: var(--muted-foreground); }
	.abtx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.abswitch { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.abswitch b { display: block; font-size: var(--fs-lg); }
	.abswitch small { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); line-height: 1.4; }
	.abwrap .primary { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.abskip { min-height: 52px; font-size: var(--fs-lg); }
</style>
