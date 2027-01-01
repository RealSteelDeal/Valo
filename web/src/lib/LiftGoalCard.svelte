<!--
	Ziel-Karte oben im Reiter „Bestwerte“ der Übungsseite (Kraftziel, Lukas 1. 1. 2027, Wahl 2 A): Stand, was noch fehlt,
	Balken vom ersten Stand zum Ziel. Ohne Ziel ein Satz und „Ziel setzen“ (nicht bei Übungen unter „Meiden“); geschafft in
	Gold, außer gedämpft (`goalGold`). onedit(): Formular öffnen.
-->
<script>
	import GoalBar from './GoalBar.svelte';
	import Target from '@lucide/svelte/icons/target';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { trackingOf } from './exercises.js';
	import { avoidedKeys } from './achieve.js';
	import { progress } from './progressField.js';
	import { shortDay } from './summary.js';
	import { OLD_KG, bestSetOf, goalFits, goalGold, goalSince, goalState, goalText, goalValue, leftText } from './liftGoal.js';

	let { ex, entries = [], goal = null, onedit } = $props();

	const tracking = $derived(trackingOf(ex));
	const set = $derived(goalFits(goal, tracking) ? goal : null);
	const since = $derived(goalSince(entries, ex));
	const st = $derived(set ? goalState(set, entries, ex.key, tracking, { since }) : null);
	const gold = $derived(!!st?.doneAt && goalGold(entries, [ex], progress.get())(ex.key));
	const avoided = $derived(avoidedKeys([ex.key], [ex]).size > 0);
	// Schwerer gehoben, aber mit weniger Wdh als im Ziel: sonst wirkt der Stand falsch
	const heavier = $derived.by(() => {
		if (!st || st.doneAt || (tracking !== 'weight_reps' && tracking !== 'assisted')) return null;
		const top = bestSetOf(entries, ex.key, tracking, { since });
		return top && (st.best == null || (tracking === 'assisted' ? top.kg < st.best : top.kg > st.best)) ? top : null;
	});
</script>

{#if st}
	<section class="lgoal" class:gold data-testid="lift-goal" data-done={st.doneAt ? '' : undefined} aria-labelledby="lgoal-title">
		<div class="lghead">
			<h3 id="lgoal-title">{#if st.doneAt}<Trophy aria-hidden="true" />{:else}<Target aria-hidden="true" />{/if}Ziel {goalText(set, tracking)}</h3>
			{#if !st.doneAt}<button type="button" class="tl-textbtn" data-goal-edit aria-label="Ändern: Ziel" onclick={onedit}>Ändern</button>{/if}
		</div>
		{#if st.doneAt}
			<p class="lgnow"><b>Geschafft am {shortDay(st.doneAt.toISOString())}</b></p>
			<GoalBar pct={1} {gold} />
			<button type="button" class="secondary" data-goal-edit onclick={onedit}>Neues Ziel setzen</button>
		{:else}
			{#if st.best == null}
				<p class="lgnote">Noch kein Arbeitssatz, der dafür zählt.</p>
			{:else}
				<p class="lgnow"><b>{goalValue(st.best, tracking)}</b>{' '}<span>{leftText(st, tracking)}</span></p>
			{/if}
			<GoalBar pct={st.pct} />
			{#if st.first != null}<p class="lgends"><span>Start {goalValue(st.first, tracking)}</span><span>{goalValue(st.target, tracking)}</span></p>{/if}
			{#if heavier}<p class="lgnote">{goalText(heavier, tracking)} zählt noch nicht, das Ziel braucht {set.reps}&nbsp;Wdh.</p>{/if}
		{/if}
		{#if since}<p class="lgnote">{OLD_KG}</p>{/if}
	</section>
{:else if !avoided}
	<section class="lgoal" data-testid="lift-goal" aria-labelledby="lgoal-title">
		<h3 id="lgoal-title"><Target aria-hidden="true" />Dein Ziel</h3>
		<p class="lgnote">Nimm dir {tracking === 'time' ? 'eine Zeit' : tracking === 'bodyweight' ? 'eine Anzahl Wiederholungen' : tracking === 'assisted' ? 'weniger Gegengewicht' : 'ein Gewicht'} vor und sieh, wie nah du dran bist.</p>
		<button type="button" class="secondary" data-goal-edit onclick={onedit}>Ziel setzen</button>
	</section>
{/if}

<style>
	.lgoal { display: grid; gap: 10px; margin-bottom: 16px; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--radius-control); }
	.lgoal.gold { background: var(--record-soft); border-color: var(--record); }
	.lghead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.lghead .tl-textbtn { flex: none; margin: -8px 0; }
	h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: var(--fs-lg); }
	h3 :global(svg) { width: 20px; height: 20px; flex: none; color: var(--primary-ink); }
	.gold h3 :global(svg) { color: var(--record-ink); }
	.lgnow { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.lgnow b { font: 700 var(--fs-3xl)/1.2 var(--font-heading); font-variant-numeric: tabular-nums; color: var(--foreground); }
	.lgends { display: flex; justify-content: space-between; gap: 8px; margin: -4px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.lgnote { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
</style>
