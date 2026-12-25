<!--
	Vorschläge von „Plan aktualisieren“ als Liste (eine Zeile je Änderung): Häkchen, Icon + Wort, Vorher → Nachher,
	ein Satz Begründung mit Daten, Info-Knopf am Titel (WhySheet, N10; dort im Fuß „Nicht jetzt“ / „Nicht mehr vorschlagen“, damit die Zeile kurz
	bleibt) und bei Bedarf „Im Editor öffnen“. Hinweise ohne Änderung haben kein Häkchen. Höchstens `limit` Zeilen auf
	den ersten Blick, Sicherheit zuerst und nie unter „Weitere Vorschläge“.
	Farbe nie allein: Icons neutral, nur „Meiden“ (S1) in --destructive wie im Plan-Check. Wird später im Onboarding
	wiederverwendet (Konzept 5.3): außerhalb einer Routinenkarte `names` ({ routineId: name }) übergeben, dann trägt der
	Titel den Routinennamen. `first` = Signal, das nach der Sicherheit vorn steht und sichtbar bleibt (Einstieg über einen Tipp).
-->
<script>
	import Disclosure from './Disclosure.svelte';
	import InfoButton from './InfoButton.svelte';
	import { splitRows, isChecked, selectable, opOf, goalLine, rowTitle, VISIBLE_ROWS } from './planupdateView.js';
	import Square from '@lucide/svelte/icons/square';
	import SquareCheck from '@lucide/svelte/icons/square-check';
	import Plus from '@lucide/svelte/icons/plus';
	import Minus from '@lucide/svelte/icons/minus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Info from '@lucide/svelte/icons/info';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';

	let { rows = [], picks = {}, limit = VISIBLE_ROWS, onpick, onwhy, editorHref = null, names = {}, first = '' } = $props();
	const parts = $derived(splitRows(rows, limit, first));
	const ICONS = { add: Plus, remove: Minus, change: Pencil, hint: Info };
</script>

{#snippet line(row)}
	{@const op = opOf(row)}
	{@const Icon = row.signal === 'S1' ? ShieldExclamationPoint : ICONS[op]}
	{@const on = isChecked(row, picks)}
	{@const goal = goalLine(row)}
	{@const title = rowTitle(row, names)}
	<li class="cl-row" data-key={row.key} data-signal={row.signal}>
		{#if selectable(row)}
			<button type="button" class="cl-box" role="checkbox" aria-checked={on} aria-label="Übernehmen: {title}" onclick={() => onpick?.(row, !on)}>
				{#if on}<SquareCheck aria-hidden="true" />{:else}<Square aria-hidden="true" />{/if}
			</button>
		{:else}
			<span class="cl-box cl-nobox" aria-hidden="true"></span>
		{/if}
		<div class="cl-body">
			<span class="cl-op" class:avoid={row.signal === 'S1'}><Icon aria-hidden="true" />{row.label}</span>
			<div class="cl-titlerow">
				<b class="cl-title">{title}</b>
				<InfoButton label="Warum: {title}" onclick={() => onwhy?.(row)} />
			</div>
			<p class="cl-reason">{row.reason}</p>
			{#if goal}<p class="cl-goal">{goal}</p>{/if}
			{#if row.picker && editorHref}
				<div class="cl-acts"><a class="cl-link" href={editorHref(row)}>Routine bearbeiten</a></div>
			{/if}
		</div>
	</li>
{/snippet}

<ul class="cl">
	{#each parts.shown as row (row.key)}{@render line(row)}{/each}
</ul>
{#if parts.more.length}
	<Disclosure class="cl-more" summary="Weitere Vorschläge ({parts.more.length})">
		<ul class="cl">
			{#each parts.more as row (row.key)}{@render line(row)}{/each}
		</ul>
	</Disclosure>
{/if}

<style>
	.cl { list-style: none; margin: 0; padding: 0; display: grid; }
	.cl-row { display: grid; grid-template-columns: 44px minmax(0, 1fr); column-gap: 6px; align-items: start; padding: 8px 0; border-top: 1px solid var(--border); }
	.cl-row:first-child { border-top: 0; }
	.cl-box { width: 44px; height: 44px; padding: 0; margin-left: -10px; border: 0; background: transparent; color: var(--primary-ink); display: grid; place-items: center; }
	.cl-box :global(svg) { width: 24px; height: 24px; }
	.cl-box[aria-checked='false'] { color: var(--control-border); }
	.cl-nobox { display: block; }
	.cl-body { display: grid; gap: 2px; min-width: 0; padding-top: 2px; }
	.cl-op { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-sm); font-weight: 600; color: var(--info-ink); }
	.cl-op :global(svg) { width: 16px; height: 16px; flex: none; }
	.cl-op.avoid :global(svg) { color: var(--destructive-ink); }
	.cl-titlerow { display: flex; align-items: flex-start; gap: 8px; }
	.cl-titlerow > :global(.tl-info) { margin-top: -10px; margin-bottom: -10px; }
	.cl-title { flex: 1; min-width: 0; font-size: var(--fs-lg); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
	.cl-reason, .cl-goal { margin: 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); overflow-wrap: anywhere; }
	.cl-goal { color: var(--foreground); }
	.cl-acts { display: flex; flex-wrap: wrap; column-gap: 4px; margin-left: -8px; }
	.cl-link { display: inline-flex; align-items: center; min-height: 44px; padding: 0 8px; border: 0; background: transparent; color: var(--info-ink); font-size: var(--fs-md); font-weight: 500; text-decoration: none; }
	:global(.cl-more) { margin-top: 4px; border-top: 1px solid var(--border); }
</style>
