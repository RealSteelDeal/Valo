<script>
	import { whoNote } from '$lib/stats';
	import { weekRings, weekSentence } from '$lib/today';
	import WeekRings from '$lib/WeekRings.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import KpiRow from '$lib/KpiRow.svelte';
	import PauseBar from '$lib/PauseBar.svelte';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import { pauseDaysOf, pauseTitle } from '$lib/progressField';
	import { useHistory } from './context.js';

	// „Diese Woche“: Ringe, Satz, Kraft und Ausdauer gegen das Soll. In einer Pausenwoche ohne Soll: „Noch n Tage Pause“ mit Balken wie auf
	// Start; Kennzahlen nur, wenn trotzdem etwas gemacht wurde (keine Zahlen mit 0), Ringe nie (ohne Soll immer leer).
	const hs = useHistory();
	const now = $derived(hs.now);
	const whoOpen = $derived(hs.whoOpen);
	const weekKpis = $derived(hs.weekKpis);
	const pauseDays = $derived(hs.pauseWeek ? pauseDaysOf(hs.pauseSpan, hs.today) : null);
	const idle = $derived(!!pauseDays && !now.kraft && Math.round(now.zone2 || 0) === 0);
</script>

<section class="card now" data-week={now.key}>
	<div class="nhead">
		{#if pauseDays}<span class="pico" aria-hidden="true"><CirclePause /></span>{:else}<WeekRings rings={weekRings(now) || { kraft: 0, ausdauer: 0, met: false }} show={false} />{/if}
		<div class="ntext">
			<h2>Diese Woche <span class="sub">KW {now.week}</span></h2>
			<!-- L-T26: „Noch offen …“ steht schon in den Kacheln („von 2“, „von 76 min“) -->
			{#if pauseDays}<p class="sentence" data-testid="week-sentence">{pauseTitle(pauseDays)}</p>
			{:else if !weekSentence(now).startsWith('Noch offen')}<p class="sentence" data-testid="week-sentence">{weekSentence(now)}</p>{/if}
		</div>
	</div>
	{#if pauseDays?.total > 1}<div class="pwrap"><PauseBar span={hs.pauseSpan} days={pauseDays} /></div>{/if}
	{#if !idle}
	<KpiRow items={weekKpis} class="wkpis" />
	<!-- L-T26: WHO und Bonus als Info statt Satz unter den Kacheln -->
	<p class="wmore"><span>{now.soll ? `Warum ${now.soll}\u00a0min?` : 'Warum Ausdauer?'}</span><InfoButton small title={now.soll ? `${now.soll}\u00a0min` : 'Ausdauer'} controls="who-why" bind:open={() => whoOpen, (v) => (hs.whoOpen = v)} /></p>
	{#if whoOpen}<p class="tl-bubble whob" id="who-why"><b class="tl-bubble-title">{now.soll ? `Warum ${now.soll}\u00a0min?` : 'Warum Ausdauer?'}</b>{whoNote(now.soll)}</p>{/if}
	{/if}
</section>

<style>
	section { margin-top: var(--section-gap); }
	h2 .sub { font: 500 var(--fs-md) var(--font-sans); color: var(--muted-foreground); }
	/* Kopf der Woche (V17 b): Satz, Kennzahlenzeile, Zeile mit dem WHO-Richtwert */
	.sentence { margin: 6px 0 12px; font-size: var(--fs-xl); font-weight: 600; line-height: 1.35; color: var(--foreground); }
	.wmore { margin: 12px 0 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground);  display: flex; align-items: center; gap: 4px; }
	.whob { margin-top: 8px; }
	/* Woche: Ringe links neben Titel und Satz */
	.nhead { display: flex; align-items: center; gap: 12px; }
	.ntext { min-width: 0; }
	.nhead .sentence { margin: 4px 0 0; }
	.now :global(.wkpis) { margin-top: 12px; }
	.pico { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: var(--muted); color: var(--muted-foreground); }
	.pico :global(svg) { width: 26px; height: 26px; }
	.pwrap { margin-top: 14px; }
	.now h2 { font-size: var(--card-title-size); }
</style>
