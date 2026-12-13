<script>
	import { radioGroup } from './radioGroup.js';
	// „Serie pausieren“ (Erfolge EF-1, Konzept docs/konzepte/erfolge.md, Regeln auswertung-p3.md 3.5, alle (G)):
	// Pause ab Montag dieser Woche über 1–4 Wochen, laufende verlängern bis insgesamt 4, beenden zum Sonntag dieser
	// Woche, neue Pause frühestens eine volle Woche nach der letzten. Kein Grund-Feld (ein Grund wie „Krank“ wäre ein
	// Gesundheitsdatum). Speichern übernimmt die Seite (sofort, 5 s Rückgängig); das Sheet zeigt nur die Wahl.
	import BottomSheet from './BottomSheet.svelte';
	import Chip from './Chip.svelte';
	import Check from '@lucide/svelte/icons/check';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import { pauseState, streakWeeks, weekdayDay } from './progressField.js';

	/** weeks: aus `weekSummary`; paused: (w) => bool; streak: Serie mit Pausen; onpause(n) | onextend(n) | onend(). */
	let { open = false, prog, weeks = [], paused, streak = 0, now = new Date(), onpause, onextend, onend, onclose } = $props();

	const st = $derived(pauseState(prog, now));
	const band = $derived(streakWeeks(weeks, paused, 8));
	const counts = $derived({
		met: band.filter((b) => b.state === 'met').length,
		paused: band.filter((b) => b.state === 'paused').length
	});
	const bandLabel = $derived(`Letzte ${band.length} Wochen: ${counts.met} mit Kraft-Soll geschafft${counts.paused ? `, ${counts.paused} pausiert` : ''}`);
	const STATE_TEXT = { met: 'geschafft', paused: 'pausiert', open: 'läuft', rest: '' };
	const wochen = (n) => `${n} ${n === 1 ? 'Woche' : 'Wochen'}`;

	let pick = $state(1);
	// Vorgabe je Öffnen: 1 Woche bzw. beim Verlängern die nächste Stufe
	$effect.pre(() => {
		if (!open) return;
		pick = st.mode === 'paused' ? st.extend[0]?.weeks ?? 0 : 1;
	});
	const hasMain = $derived(st.mode === 'free' || (st.mode === 'paused' && st.extend.length > 0));
	const choice = $derived(st.mode === 'free' ? st.options.find((o) => o.weeks === pick) : st.mode === 'paused' ? st.extend.find((o) => o.weeks === pick) : null);
</script>

<BottomSheet {open} {onclose} title="Serie pausieren" class="streaksheet">
	<div class="band" role="img" aria-label={bandLabel} data-testid="streak-band">
		{#each band as b (b.key)}
			<span class="wk" data-state={b.state} title="KW {b.week}{STATE_TEXT[b.state] ? ` · ${STATE_TEXT[b.state]}` : ''}">
				<span class="bar">{#if b.state === 'met'}<Check aria-hidden="true" />{:else if b.state === 'paused'}<CirclePause aria-hidden="true" />{/if}</span>
				<span class="kw">{b.week}</span>
			</span>
		{/each}
	</div>

	{#if st.mode === 'paused'}
		<p class="lead" data-testid="pause-status"><CirclePause aria-hidden="true" /><span>Pausiert bis {weekdayDay(st.current.to)}</span></p>
		<p class="text">Deine Serie{streak ? ` von ${wochen(streak)}` : ''} bleibt stehen, solange die Pause läuft. Schaffst du dein Soll trotzdem, zählt die Woche mit.</p>
		{#if st.extend.length}
			<p class="label" id="streak-extend">Insgesamt pausieren</p>
			<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="streak-extend">
				{#each st.extend as o (o.weeks)}
					<Chip checked={pick === o.weeks} onclick={() => (pick = o.weeks)}>{wochen(o.weeks)}</Chip>
				{/each}
			</div>
			{#if choice}<button type="button" class="primary go" onclick={() => onextend?.(choice.weeks)}>Verlängern bis {weekdayDay(choice.to)}</button>{/if}
		{:else}
			<p class="text mute">Länger als {wochen(st.weeks)} am Stück geht nicht.</p>
		{/if}
		{#if st.canEnd}
			<button type="button" class="secondary" onclick={() => onend?.()}>Pause beenden</button>
			<p class="hint">Die laufende Woche bleibt pausiert.</p>
		{/if}
	{:else if st.mode === 'wait'}
		<!-- kein Datum am Satzende: es endet selbst mit Punkt („So., 29.11.“) -->
		<p class="text" data-testid="pause-wait">Eine neue Pause geht ab {weekdayDay(st.next)} wieder, eine Woche nach dem Ende der letzten ({weekdayDay(st.last.to)}).</p>
	{:else}
		<p class="text">Deine Serie{streak ? ` von ${wochen(streak)}` : ''} bleibt stehen, solange die Pause läuft. Schaffst du dein Soll trotzdem, zählt die Woche mit.</p>
		<p class="label" id="streak-dur">Dauer ab dieser Woche</p>
		<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="streak-dur">
			{#each st.options as o (o.weeks)}
				<Chip checked={pick === o.weeks} onclick={() => (pick = o.weeks)}>{wochen(o.weeks)}</Chip>
			{/each}
		</div>
		{#if choice}<button type="button" class="primary go" onclick={() => onpause?.(choice.weeks)}>Pausieren bis {weekdayDay(choice.to)}</button>{/if}
	{/if}
	<!-- ohne Hauptaktion ist „Schließen“ ein Rahmenknopf, neben einer Hauptaktion ein Textknopf (N6) -->
	<button type="button" class="close" class:secondary={!hasMain} class:tl-textbtn={hasMain} onclick={() => onclose?.()}>{hasMain ? 'Abbrechen' : 'Schließen'}</button>
</BottomSheet>

<style>
	p { margin: 0; }
	.band { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; }
	.wk { display: grid; gap: 4px; justify-items: center; }
	.bar {
		width: 100%; height: 28px; display: grid; place-items: center; border-radius: var(--radius-control);
		background: var(--muted); border: 1px solid var(--border); color: var(--muted-foreground);
	}
	.bar :global(svg) { width: 16px; height: 16px; }
	.wk[data-state='met'] .bar { background: var(--record-soft); border-color: var(--record); color: var(--record-ink); }
	.wk[data-state='paused'] .bar { background: var(--card); border: 1px dashed var(--control-border); color: var(--foreground); }
	.wk[data-state='open'] .bar { background: var(--card); border: 1px dashed var(--control-border); }
	.kw { font-size: var(--fs-xs); line-height: 1; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.lead { display: flex; align-items: center; gap: 8px; font-weight: 600; color: var(--foreground); }
	.lead :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.text { font-size: var(--fs-base); line-height: 1.45; color: var(--foreground); }
	.text.mute { color: var(--muted-foreground); }
	.label { font-size: var(--fs-sm); font-weight: 600; color: var(--muted-foreground); }
	.hint { font-size: var(--fs-sm); color: var(--muted-foreground); margin-top: -4px; }
	.chips { display: grid; grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); gap: 6px; }
	.chips :global(.tl-chip) { padding: 0 4px; white-space: nowrap; }
	.close.tl-textbtn { justify-self: center; }
</style>
