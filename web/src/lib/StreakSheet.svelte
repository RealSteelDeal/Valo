<script>
	// „Serie pausieren“ (Erfolge EF-1, Konzept docs/konzepte/erfolge.md): Band der letzten 8 Wochen und Stand der Pause.
	// Seit der Wochenplanung neu (20. 12. 2026) gibt es eine Pause an einem Ort: „Pause einlegen“ öffnet dasselbe Sheet
	// wie im Plan (`PauseSheet`, zwei Vorschläge und eigener Zeitraum); die Seite schließt dieses Sheet vorher (keine
	// gestapelten Sheets). Den freiwilligen Grund (seit 22. 12. 2026, verschlüsselt) wählt nur das `PauseSheet`.
	import BottomSheet from './BottomSheet.svelte';
	import Check from '@lucide/svelte/icons/check';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import { pauseNow, pauseRun, streakWeeks, weekdayDay } from './progressField.js';

	/** weeks: aus `weekSummary`; paused: (w) => bool; streak: Serie mit Pausen; onpause(): Pause-Sheet öffnen. */
	let { open = false, prog, weeks = [], paused, streak = 0, now = new Date(), onpause, onclose } = $props();

	const pz = $derived(pauseNow(prog, now));
	const band = $derived(streakWeeks(weeks, paused, 8));
	const counts = $derived({
		met: band.filter((b) => b.state === 'met').length,
		paused: band.filter((b) => b.state === 'paused').length
	});
	const bandLabel = $derived(`Letzte ${band.length} Wochen: ${counts.met} mit Kraft-Soll geschafft${counts.paused ? `, ${counts.paused} pausiert` : ''}`);
	const STATE_TEXT = { met: 'geschafft', paused: 'pausiert', open: 'läuft', rest: '' };
	const wochen = (n) => `${n} ${n === 1 ? 'Woche' : 'Wochen'}`;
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

	{#if pz.current}
		<p class="lead" data-testid="pause-status"><CirclePause aria-hidden="true" /><span>Pausiert bis {weekdayDay(pauseRun(prog, now).to)}</span></p>
	{:else if pz.next}
		<p class="lead" data-testid="pause-status"><CirclePause aria-hidden="true" /><span>Pause ab {weekdayDay(pz.next.from)}</span></p>
	{/if}
	<p class="text">Deine Serie{streak ? ` von ${wochen(streak)}` : ''} bleibt, solange die Pause läuft. Pausierte Termine zählen nicht zum Soll; eine ganz pausierte Woche zählt nicht mit.</p>
	<button type="button" class="primary go" onclick={() => onpause?.()} data-testid="streak-pause">{pz.current || pz.next ? 'Pause ändern' : 'Pause einlegen'}</button>
	<!-- Ausgang nur das × im Kopf (Muster M-05) -->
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
</style>
