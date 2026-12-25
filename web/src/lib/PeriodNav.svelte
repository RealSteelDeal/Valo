<script>
	// Zeitraum im Verlauf (Paket 3): Woche | Monat | Jahr, darunter Blättern. „Weiter“ ist gesperrt, wenn der nächste
	// Zeitraum in der Zukunft läge, „Zurück“ vor dem Zeitraum der ersten Einheit.
	import Segment from './Segment.svelte';
	import { PERIOD_OPTIONS, navLabel } from './period.js';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { range, onkind, onnav } = $props();
</script>

<div class="pnav" data-testid="period-nav" data-kind={range.kind} data-key={range.key}>
	<Segment options={PERIOD_OPTIONS} value={range.kind} label="Zeitraum" size="sm" onchange={(v) => onkind(v)} />
	<div class="prow">
		<button type="button" class="pbtn" aria-label={navLabel(range.kind, -1)} disabled={!range.prev} onclick={() => onnav(range.prev)}><ChevronLeft aria-hidden="true" /></button>
		<h2 class="ptitle" aria-live="polite" data-testid="period-title">{range.title}{#if range.sub}{' '}<span class="psub">{range.sub}</span>{/if}</h2>
		<button type="button" class="pbtn" aria-label={navLabel(range.kind, 1)} disabled={!range.next} onclick={() => onnav(range.next)}><ChevronRight aria-hidden="true" /></button>
	</div>
</div>

<style>
	.pnav { margin-top: var(--section-gap); }
	.prow { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 4px; }
	.ptitle { margin: 0; min-width: 0; text-align: center; font-size: var(--fs-xl); font-weight: 600; }
	.psub { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); white-space: nowrap; }
	.pbtn { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 999px; background: transparent; color: var(--foreground); }
	.pbtn:disabled { color: var(--muted-foreground); opacity: 0.4; }
	.pbtn :global(svg) { width: 22px; height: 22px; }
</style>
