<script>
	import { shortDay, weekdayDay } from './progressField.js';

	// Balken einer laufenden Pause (Start und Verlauf): je Tag ein Strich, ab 22 Tagen ein durchgehender Balken, darunter
	// Beginn und Ende als Text. span: aus `pauseRun`; days: aus `pauseDaysOf`.
	let { span, days } = $props();
</script>

{#if days.total > 1}<div>
	{#if days.total > 21}
		<span class="pbar-days solid" aria-hidden="true"><i style:width="{(days.done / days.total) * 100}%"></i></span>
	{:else}
		<span class="pbar-days" aria-hidden="true">{#each { length: days.total }, i (i)}<i data-day-state={i < days.done ? 'past' : i === days.done ? 'today' : 'left'}></i>{/each}</span>
	{/if}
	<p class="pends"><span>seit {shortDay(span.from)}</span>{' '}<span>bis {weekdayDay(span.to)}</span></p>
</div>{/if}

<style>
	.pbar-days { display: flex; gap: 4px; }
	.pbar-days i { flex: 1; height: 8px; border-radius: 4px; background: color-mix(in oklab, var(--foreground) 22%, transparent); }
	.pbar-days [data-day-state='past'], .pbar-days.solid i { background: var(--primary); }
	.pbar-days [data-day-state='today'] { background: var(--primary); box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--primary); }
	.pbar-days.solid { border-radius: 4px; background: color-mix(in oklab, var(--foreground) 22%, transparent); }
	.pbar-days.solid i { flex: none; min-width: 8px; }
	.pends { display: flex; justify-content: space-between; margin: 8px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
</style>
