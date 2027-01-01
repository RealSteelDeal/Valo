<script>
	import UnitField from '$lib/UnitField.svelte';
	import { radioGroup } from '$lib/radioGroup.js';
	import Disclosure from '$lib/Disclosure.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { unitLabel, MORE_UNITS, MORE_LABEL_MAX } from '$lib/bodyMore';
	import Chip from '$lib/Chip.svelte';
	import { useBody } from './context.js';

	// Sheet „Neuer Messwert“.
	const bd = useBody();
	const { pickUnit, rangeSummary, saveAdd } = bd;
	const add = $derived(bd.add);
	const av = $derived(bd.av);
	const ac = $derived(bd.ac);
	const addErr = $derived(bd.addErr);
	const rangeOpen = $derived(bd.rangeOpen);
</script>

<BottomSheet open={!!add} onclose={() => (bd.add = null)} title="Neuer Messwert">
	{#if av}
		<form class="addform" novalidate onsubmit={(e) => { e.preventDefault(); saveAdd(); }}>
			<label>Name <input bind:value={av.label} maxlength={MORE_LABEL_MAX} autocomplete="off" aria-invalid={!!addErr.label} />{#if addErr.label}<small class="perr" role="alert">{addErr.label}</small>{/if}</label>
			{#if ac.revive}
				<p class="mute small">„{ac.revive.label}“ ist ausgeblendet. „Wieder zeigen“ holt ihn mit seinen Werten zurück.</p>
			{:else}
				<div class="unitf">
					<span id="unit-l" class="ulabel">Einheit</span>
					<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="unit-l">
						{#each MORE_UNITS as u (u)}<Chip checked={av.unit === u} onclick={() => pickUnit(u)}>{unitLabel(u)}</Chip>{/each}
					</div>
				</div>
				<Disclosure summary={rangeSummary(av)} bind:open={() => rangeOpen, (v) => (bd.rangeOpen = v)} class="rangedc" style="--dc-size: var(--fs-md)">
					<!-- Gruppe heißt wie die Kurzfassung im Akkordeon; der Name steht dort schon sichtbar (keine Dublette) -->
					<div class="unitf" role="group" aria-label="Erlaubter Bereich">
						<div class="grid2">
							<label>Von <UnitField label="Von" unit={av.unit} bind:value={av.min} aria-invalid={!!addErr.min} />{#if addErr.min}<small class="perr" role="alert">{addErr.min}</small>{/if}</label>
							<label>Bis <UnitField label="Bis" unit={av.unit} bind:value={av.max} aria-invalid={!!addErr.max} />{#if addErr.max}<small class="perr" role="alert">{addErr.max}</small>{/if}</label>
						</div>
					</div>
				</Disclosure>
				<p class="mute small">Der Bereich schützt vor Tippfehlern. Eigene Messwerte zeigt die App nur an, sie rechnet nichts daraus.</p>
			{/if}
			<button class="primary wide">{ac.revive ? 'Wieder zeigen' : 'Hinzufügen'}</button>
		</form>
	{/if}
</BottomSheet>

<style>
	label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); min-width: 0; }
	label input { width: 100%; min-width: 0; font-weight: 600; color: var(--foreground); }
	.grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.small { font-size: var(--fs-sm); margin: 0; }
	button :global(svg) { width: 18px; height: 18px; }
	/* Felder einer Zeile fluchten (N12): Name, Eingabe und Fehlertext je eine Zeile des Rasters (subgrid). Ein
	   zweizeiliger Name schiebt beide Eingaben gleich, ein Fehlertext wächst nur nach unten. */
	.grid2 { align-items: start; }
	.addform { display: grid; gap: 14px; }
	.unitf { display: grid; gap: 6px; }
	.ulabel { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.chips { display: flex; flex-wrap: wrap; gap: 8px; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	/* Fehler sichtbar am Feld „Name“ (Zahlfelder: UnitField), nicht nur für Screenreader (wie RestrictionSheet, ItemSheet). */
	input[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
