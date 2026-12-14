<!--
	Sätze je Muskelgruppe als Tabelle: je Gruppe eine Zeile (Knopf), die die Muskelzeilen aufklappt.
	rows aus volumeRows (volume.js); cols: welche Werte der Zeile als Spalten erscheinen; labels: Spaltenköpfe.
	Kein <table>: Eine ganze Zeile muss tippbar sein, und Tabellen-Knöpfe decken nur eine Zelle ab.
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

<div class="vt" style:--vt-n={cols.length}>
	<div class="vt-line vt-head">
		<span>{labels.name || 'Gruppe'}</span>
		{#each cols as c (c)}<span class="vt-num">{labels[c] || ''}</span>{/each}
	</div>
	{#each rows as r (r.key)}
		{#if r.muscles.length}
			<button type="button" class="vt-line vt-grp" aria-expanded={!!open[r.key]} onclick={() => toggle(r.key)}>
				<span class="vt-name"><ChevronDown class="vt-chev" aria-hidden="true" />{r.label}</span>
				{#each cols as c (c)}<span class="vt-num">{val(r[c])}</span>{/each}
			</button>
		{:else}
			<div class="vt-line vt-grp vt-flat">
				<span class="vt-name">{r.label}</span>
				{#each cols as c (c)}<span class="vt-num">{val(r[c])}</span>{/each}
			</div>
		{/if}
		{#if open[r.key]}
			{#each r.muscles as m (m.key)}
				<div class="vt-line vt-sub">
					<span class="vt-name">{m.label}</span>
					{#each cols as c (c)}<span class="vt-num">{val(m[c])}</span>{/each}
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
		border-bottom: 1px solid var(--line);
		text-align: left;
	}
	.vt-head { font-size: var(--fs-sm); font-weight: 600; color: var(--mute); padding: 6px 0; }
	.vt-grp {
		width: 100%;
		min-height: 44px;
		padding: 0;
		border: 0;
		border-bottom: 1px solid var(--line);
		border-radius: 0;
		background: transparent;
		font: 500 var(--fs-md) var(--font-sans);
		color: var(--ink);
		justify-content: stretch;
	}
	.vt-flat { min-height: 44px; }
	button.vt-grp:active { transform: none; background: var(--soft); }
	.vt-name { display: flex; align-items: center; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
	.vt-num { text-align: right; padding-right: 6px; }
	.vt-sub { font-size: var(--fs-sm); color: var(--mute); min-height: 36px; }
	.vt-sub .vt-name { padding-left: 24px; }
	.vt-flat .vt-name { padding-left: 24px; }
	.vt :global(.vt-chev) { width: 20px; height: 20px; flex: none; color: var(--info-ink); transition: transform 200ms var(--ease-out); }
	.vt-grp[aria-expanded='true'] :global(.vt-chev) { transform: rotate(180deg); }
	@media (prefers-reduced-motion: reduce) {
		.vt :global(.vt-chev) { transition: none; }
	}
</style>
