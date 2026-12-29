<script>
	import { whoNote } from '$lib/stats';
	import { weekRings, weekSentence } from '$lib/today';
	import WeekRings from '$lib/WeekRings.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import KpiRow from '$lib/KpiRow.svelte';
	import { useHistory } from './context.js';

	// „Diese Woche“: Ringe, Satz, Kraft und Ausdauer gegen das Soll.
	const hs = useHistory();
	const now = $derived(hs.now);
	const whoOpen = $derived(hs.whoOpen);
	const weekKpis = $derived(hs.weekKpis);
</script>

<section class="card now" data-week={now.key}>
	<div class="nhead">
		<WeekRings rings={weekRings(now) || { kraft: 0, ausdauer: 0, met: false }} show={false} />
		<div class="ntext">
			<h2>Diese Woche <span class="sub">KW {now.week}</span></h2>
			<!-- L-T26: „Noch offen …“ steht schon in den Kacheln („von 2“, „von 76 min“) -->
			{#if !weekSentence(now).startsWith('Noch offen')}<p class="sentence" data-testid="week-sentence">{weekSentence(now)}</p>{/if}
		</div>
	</div>
	<KpiRow items={weekKpis} class="wkpis" />
	<!-- L-T26: WHO und Bonus als Info statt Satz unter den Kacheln -->
	<p class="wmore"><span>{now.soll ? `Warum ${now.soll}\u00a0min?` : 'Warum Ausdauer?'}</span><InfoButton small title={now.soll ? `${now.soll}\u00a0min` : 'Ausdauer'} controls="who-why" bind:open={() => whoOpen, (v) => (hs.whoOpen = v)} /></p>
	{#if whoOpen}<p class="tl-bubble whob" id="who-why"><b class="tl-bubble-title">{now.soll ? `Warum ${now.soll}\u00a0min?` : 'Warum Ausdauer?'}</b>{whoNote(now.soll)}</p>{/if}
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
	.now h2 { font-size: var(--card-title-size); }
</style>
