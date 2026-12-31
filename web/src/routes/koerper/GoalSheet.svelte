<script>
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { useBody } from './context.js';

	// Sheet „Größe und Ziel“.
	const bd = useBody();
	const { removeGoal, saveGoal } = bd;
	const prof = $derived(bd.prof);
	const goalEdit = $derived(bd.goalEdit);
	const gv = $derived(bd.gv);
	const goalErr = $derived(bd.goalErr);
</script>

<BottomSheet open={!!goalEdit} onclose={() => (bd.goalEdit = null)} title="Größe und Ziel">
	{#if gv}
		<form class="grid2" onsubmit={(e) => { e.preventDefault(); saveGoal(); }}>
			<label>Größe (cm) <input inputmode="numeric" bind:value={gv.height_cm} aria-invalid={!!goalErr.height_cm} aria-describedby={goalErr.height_cm ? 'goal-h' : undefined} placeholder="z.&nbsp;B. 175" /><small class="ghint">Für BMI und Taille/Größe</small>{#if goalErr.height_cm}<small class="perr" id="goal-h">{goalErr.height_cm}</small>{/if}</label>
			<label>Zielgewicht (kg) <input inputmode="decimal" bind:value={gv.goal_kg} aria-invalid={!!goalErr.goal_kg} aria-describedby={goalErr.goal_kg ? 'goal-kg' : undefined} placeholder="optional" />{#if goalErr.goal_kg}<small class="perr" id="goal-kg">{goalErr.goal_kg}</small>{/if}</label>
			<button class="primary wide" disabled={!!(goalErr.height_cm || goalErr.goal_kg)}>Speichern</button>
		</form>
		{#if prof.goal_kg != null && prof.goal_kg !== ''}<button type="button" class="tl-textbtn goalrm" onclick={removeGoal}>Ziel entfernen</button>{/if}
	{/if}
</BottomSheet>

<style>
	.goalrm { color: var(--destructive-ink, var(--destructive)); min-height: 44px; }
	label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); min-width: 0; }
	label input { width: 100%; min-width: 0; font-weight: 600; color: var(--foreground); }
	.grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.grid2 .wide { grid-column: 1 / -1; }
	.ghint { font-size: var(--fs-xs); }
	button :global(svg) { width: 18px; height: 18px; }
	/* Felder einer Zeile fluchten (N12): Name, Eingabe und Fehlertext je eine Zeile des Rasters (subgrid). Ein
	   zweizeiliger Name schiebt beide Eingaben gleich, ein Fehlertext wächst nur nach unten. */
	.grid2 { align-items: start; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	/* Fehler sichtbar am Feld, nicht nur für Screenreader (wie RestrictionSheet, ItemSheet). */
	input[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
