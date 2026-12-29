<script>
	import BottomSheet from '$lib/BottomSheet.svelte';
	import SheetAsk from '$lib/SheetAsk.svelte';
	import { MEASURES } from '$lib/body';
	import { fieldLabel } from '$lib/bodyMore';
	import Trash from '@lucide/svelte/icons/trash';
	import { useBody } from './context.js';

	// Sheet: Eintrag eines Tages bearbeiten oder löschen.
	const bd = useBody();
	const { fmtDay, removeEdit, saveEdit, shortDay } = bd;
	const moreLocked = $derived(bd.moreLocked);
	const edit = $derived(bd.edit);
	const ev = $derived(bd.ev);
</script>

<BottomSheet open={!!edit} onclose={() => (bd.edit = null)} close={!edit?.confirm} title={!ev ? '' : ev.confirm ? `Eintrag vom ${shortDay(ev.date)} löschen?` : fmtDay(ev.date, { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })}>
	{#if ev}
		{#if ev.confirm}
			{#if moreLocked}<p class="mute small">Eigene Messwerte dieses Tags bleiben, bis das Gerät entsperrt ist.</p>{/if}
			<SheetAsk text="Die Werte dieses Tages werden gelöscht. Das lässt sich nicht rückgängig machen." label="Eintrag löschen" onconfirm={removeEdit} oncancel={() => (edit.confirm = false)} />
		{:else}
			<form class="grid2" onsubmit={(e) => { e.preventDefault(); saveEdit(); }}>
				{#each [...MEASURES, ...ev.own] as x (x.key)}
					{@const bad = ev.err?.key === x.key}
					<div class="fld">
						<label for="e-{x.key}" class="elabel">{fieldLabel(x)}</label>
						<input id="e-{x.key}" inputmode="decimal" bind:value={ev.values[x.key]} placeholder="–" aria-invalid={bad || undefined} aria-describedby={bad ? 'eerr' : undefined} />
						{#if bad}<small id="eerr" class="perr" role="alert">{ev.err.text}</small>{/if}
					</div>
				{/each}
				<button class="primary wide">Speichern</button>
			</form>
			<p class="mute small">Ein leeres Feld entfernt diesen Wert.</p>
			<button class="delday danger-out" onclick={removeEdit}><Trash aria-hidden="true" />Eintrag löschen</button>
		{/if}
	{/if}
</BottomSheet>

<style>
	label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); min-width: 0; }
	.grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.grid2 .wide { grid-column: 1 / -1; }
	.small { font-size: var(--fs-sm); margin: 0; }
	button :global(svg) { width: 18px; height: 18px; }
	.fld { display: grid; gap: 4px; min-width: 0; align-content: end; }
	/* Felder einer Zeile fluchten (N12): Name, Eingabe und Fehlertext je eine Zeile des Rasters (subgrid). Ein
	   zweizeiliger Name schiebt beide Eingaben gleich, ein Fehlertext wächst nur nach unten. */
	.grid2 { align-items: start; }
	.grid2 > .fld { grid-row: span 3; grid-template-rows: subgrid; row-gap: 0; }
	.grid2 > .fld > :first-child { align-self: end; margin-bottom: 4px; }
	.grid2 > .fld > .perr { margin-top: 4px; }
	.fld input { width: 100%; min-width: 0; font-weight: 600; color: var(--foreground); }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	/* Fehler sichtbar am Feld, nicht nur für Screenreader (wie RestrictionSheet, ItemSheet). */
	input[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	/* Bearbeiten-Sheet wie das Formular: Eingaben einer Zeile unten bündig, auch wenn ein langer Name umbricht. */
	.elabel { font-size: var(--fs-sm); color: var(--muted-foreground); overflow-wrap: break-word; }
	/* Gefahr außerhalb der Rückfrage als Rahmen in --destructive-ink, Icon mit Abstand zum Text (Korrektur B10) */
	.delday { gap: 6px; }
	.delday :global(svg) { width: 18px; height: 18px; flex: none; }
</style>
