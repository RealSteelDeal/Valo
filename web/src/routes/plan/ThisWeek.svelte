<script>
	import { failedText } from '$lib/safeSend';
	import { whoNote, weekStart } from '$lib/stats';
	import WeekPlan from '$lib/WeekPlan.svelte';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import InfoButton from '$lib/InfoButton.svelte';
	import { pausedDays, pauseNow, breakGoal } from '$lib/progressField';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import { live } from '$lib/live.svelte.js';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import { usePlan } from './context.js';

	// „Diese Woche“: Wochenplan, Soll, Pause und der Weg zur nächsten Woche.
	const pl = usePlan();
	const { nextHref, savePlanAsync, showNext, shownMin, startRoutine, toast } = pl;
	const notify = $derived(pl.notify);
	const progV = $derived(pl.progV);
	// läuft oder ist geplant: dann öffnet der Knopf die bestehende Pause (S-012)
	const hasPause = $derived.by(() => { const p = pauseNow(progV, new Date()); return !!(p.current || p.next); });
	const list = $derived(pl.list);
	const plan = $derived(pl.plan);
	const goal = $derived(pl.goal);
	// Pause in dieser Woche: die Zeile nennt das Soll, das diese Woche gilt, wie Start und Verlauf (S-004)
	const weekGoal = $derived(breakGoal(goal, progV)(weekStart(new Date())));
	const eased = $derived(!!(goal.kraft || goal.zone2) && (weekGoal.kraft !== goal.kraft || weekGoal.zone2 !== goal.zone2));
	const sinceText = $derived(pl.sinceText);
	const planChanged = $derived(pl.planChanged);
	const weekEntries = $derived(pl.weekEntries);
	const weekActivities = $derived(pl.weekActivities);
	const accountSince = $derived(pl.accountSince);
	const whoOpen = $derived(pl.whoOpen);
</script>

<section aria-labelledby="week-h">
	<SectionTitle icon={CalendarDays} title="Diese Woche" id="week-h" />
	<WeekPlan {plan} {list} paused={pausedDays(progV)} entries={weekEntries} activities={weekActivities} since={accountSince} running={!!live.s} reminder={notify.reminder} onsave={savePlanAsync} onfail={(e) => toast.show(failedText('Wochenplan nicht gespeichert', e))} onstart={(r) => startRoutine(r)} minutes={shownMin} />
	<p class="goalnote">
		{#if !list.length}
			{#if !pl.noCatalog}<span class="sr-only">Soll wird geladen …</span>{/if}
		{:else if eased && !weekGoal.kraft && !weekGoal.zone2}
			Diese Woche ist pausiert, ohne Soll.
		{:else if eased}
			Soll diese Woche: {[weekGoal.kraft ? `${weekGoal.kraft}× Kraft` : '', weekGoal.zone2 ? `Ausdauer ${weekGoal.zone2}\u00a0min` : ''].filter(Boolean).join(' · ')} (mit Pause)
		{:else if goal.kraft || goal.zone2}
			<!-- WHO-Satz als Blase hinter „i“ (L-S01/Ebene 1 (4)): die Zeile nennt nur das Soll -->
			<span class="goalrow">Soll: {goal.kraft}× Kraft · Ausdauer {goal.zone2}&nbsp;min{#if planChanged}. {sinceText}{/if}<InfoButton small title="{goal.zone2}&nbsp;min Ausdauer" controls="who-bubble" bind:open={() => whoOpen, (v) => (pl.whoOpen = v)} /></span>
			{#if whoOpen}<span class="tl-bubble" id="who-bubble"><b class="tl-bubble-title">Warum {goal.zone2}&nbsp;min Ausdauer?</b>{whoNote(goal.zone2)}</span>{/if}
		{:else}
			<!-- „Noch kein Trainingstag“ steht schon in der Karte; hier nur die Folge (keine Dublette, Ebene 1 (8)) -->
			Ohne Trainingstag gibt es keine Erinnerungen und kein Soll.
		{/if}
	</p>
	<!-- Urlaub oder krank (L-S07): nur hier, nicht im Tag-Sheet -->
	<button type="button" class="tl-textbtn pausebtn" onclick={() => (pl.pauseOpen = true)}><CalendarOff aria-hidden="true" />{hasPause ? 'Pause ändern' : 'Pause einlegen'}</button>
	{#if !showNext && plan.length}<a class="tl-textbtn pausebtn" href={nextHref} data-plan-next><CalendarCheck aria-hidden="true" />Nächste Woche planen</a>{/if}
</section>

<style>
	section { margin-top: var(--section-gap); }
	.goalnote { margin: 8px 2px 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.pausebtn { gap: 6px; margin-top: 4px; }
	.pausebtn :global(svg) { width: 18px; height: 18px; }
	.goalrow { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 0 4px; }
</style>
