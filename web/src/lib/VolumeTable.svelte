<!--
	Sätze je Muskelgruppe als Tabelle: je Gruppe eine Zeile, deren Knopf die Muskelzeilen aufklappt.
	rows aus volumeRows (volume.js); cols: welche Werte der Zeile als Spalten erscheinen; labels: Spaltenköpfe.
	Kein <table>, aber Tabellen-Semantik über ARIA (role=table/row/rowheader/cell, Landkarte 19. 12. 2026): der Knopf
	steht in der Kopfzelle der Zeile, seine Tippfläche deckt per ::after die ganze Zeile ab (eine Zeile bleibt tippbar).
-->
<script>
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { fmtSets } from './volume.js';

	let { rows = [], cols = ['ist', 'avg'], labels = {} } = $props();
	// Aufgeklappte Gruppen als Objekt (ein Set in $state wäre nicht reaktiv)
	let open = $state({});
	const val = (v) => (v == null ? '–' : fmtSets(v));
	const toggle = (key) => (open[key] = !open[key]);
</script>

<div class="vt" style:--vt-n={cols.length} role="table" aria-label="Sätze je Muskelgruppe">
	<div class="vt-line vt-head" role="row">
		<span role="columnheader">{labels.name || 'Muskelgruppe'}</span>
		{#each cols as c (c)}<span class="vt-num" role="columnheader">{labels[c] || ''}</span>{/each}
	</div>
	{#each rows as r (r.key)}
		{#if r.muscles.length}
			<div class="vt-line vt-grp vt-tap" class:on={!!open[r.key]} role="row">
				<span class="vt-name" role="rowheader"><button type="button" class="vt-btn" aria-expanded={!!open[r.key]} onclick={() => toggle(r.key)}><ChevronDown class="vt-chev" aria-hidden="true" />{r.label}</button></span>
				{#each cols as c (c)}<span class="vt-num" role="cell">{val(r[c])}</span>{/each}
			</div>
		{:else}
			<div class="vt-line vt-grp vt-flat" role="row">
				<span class="vt-name" role="rowheader">{r.label}</span>
				{#each cols as c (c)}<span class="vt-num" role="cell">{val(r[c])}</span>{/each}
			</div>
		{/if}
		{#if open[r.key]}
			{#each r.muscles as m (m.key)}
				<div class="vt-line vt-sub" role="row">
					<span class="vt-name" role="rowheader">{m.label}</span>
					{#each cols as c (c)}<span class="vt-num" role="cell">{val(m[c])}</span>{/each}
				</div>
			{/each}
		{/if}
	{/each}
</div>

<style>
	.vt { display: grid; font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	.vt-line {
		display: grid;
		grid-template-columns: minmax(0, 1fr) repeat(var(--vt-n), 64px);
		align-items: center;
		column-gap: 0;
		border-bottom: 1px solid var(--border);
		text-align: left;
	}
	.vt-head { font-size: var(--fs-sm); font-weight: 600; color: var(--muted-foreground); padding: 6px 0; }
	.vt-grp { min-height: 44px; font: 500 var(--fs-md) var(--font-sans); color: var(--foreground); }
	/* Knopf in der Kopfzelle; ::after legt seine Tippfläche über die ganze Zeile */
	.vt-tap { position: relative; }
	.vt-btn {
		display: flex; align-items: center; gap: 4px; width: 100%; min-height: 44px; min-width: 0; padding: 0; margin: 0;
		border: 0; border-radius: 0; background: transparent; font: inherit; color: inherit; text-align: left; justify-content: flex-start;
	}
	.vt-btn::after { content: ''; position: absolute; inset: 0; }
	.vt-btn:active { transform: none; }
	.vt-tap:has(.vt-btn:active) { background: var(--muted); }
	.vt-name { display: flex; align-items: center; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
	.vt-num { text-align: right; padding-right: 6px; }
	.vt-sub { font-size: var(--fs-sm); color: var(--muted-foreground); min-height: 36px; }
	.vt-sub .vt-name { padding-left: 24px; }
	.vt-flat .vt-name { padding-left: 24px; }
	.vt :global(.vt-chev) { width: 20px; height: 20px; flex: none; color: var(--info-ink); transition: transform 200ms var(--ease-out); }
	.vt-btn[aria-expanded='true'] :global(.vt-chev) { transform: rotate(180deg); }
	@media (prefers-reduced-motion: reduce) {
		.vt :global(.vt-chev) { transition: none; }
	}
</style>
