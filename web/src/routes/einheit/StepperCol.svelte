<script>
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';

	// Regler −, Feld, + mit Beschriftung darunter: an der Übungskarte (`field`: 56 px hoch, Zahl groß) und im Sheet
	// „Satz ändern“ (48 px). Weitere Attribute (aria-label, inputmode, onchange …) gehen an das Feld.
	// Eine Beschriftung mit `capId` beschreibt das Feld (aria-describedby), ohne ist sie nur sichtbar.
	let { value = $bindable(), minus, plus, onstep, cap, capId = undefined, field = false, ...rest } = $props();
</script>

<div class="col">
	<div class="row">
		<button class="st" aria-label={minus} onclick={() => onstep(-1)}><Minus /></button>
		{#if field}<label class="fld"><input bind:value {...rest} /></label>{:else}<input bind:value {...rest} />{/if}
		<button class="st" aria-label={plus} onclick={() => onstep(1)}><Plus /></button>
	</div>
	<p class="cap" id={capId} aria-hidden={capId ? undefined : 'true'}>{cap}</p>
</div>

<style>
	.row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; border: 1px solid var(--control-border); border-radius: var(--radius-control); overflow: hidden; background: var(--background); }
	.row input { border: 0; border-radius: 0; text-align: center; font: 700 var(--fs-3xl) var(--font-sans); padding: 0 2px; width: 100%; min-height: 48px; background: transparent; }
	.st { border: 0; border-radius: 0; min-height: 48px; padding: 0; font-size: 24px; background: var(--muted); }
	/* Regler der Übungskarte 56 px hoch, −/+ je 44 px breit (V15 b), Beschriftung darunter; das Satz-Sheet behält 48 px */
	:global(.it) .st, :global(.it) .fld { min-height: 0; height: 56px; }
	/* Einheit unter der Zahl statt daneben: bei 360 px blieben neben „kg“ sonst nur gut 30 px für „62,5“ (G) */
	.fld { position: relative; display: block; min-width: 0; cursor: text; }
	.fld input { height: 100%; min-height: 0; padding: 0 2px; font-size: clamp(20px, 6.4vw, 26px); font-weight: 700; }
	/* Im verbundenen Stepper würde Skalieren abgeschnitten: stattdessen tönen */
	.row .st:active { transform: none; background: color-mix(in oklch, var(--muted), var(--foreground) 12%); }
	/* Regler nebeneinander, Beschriftung darunter (ruhige Karte) */
	.col { display: grid; gap: 4px; min-width: 0; }
	.cap { margin: 0; text-align: center; font-size: var(--fs-md); color: var(--muted-foreground); line-height: 1.25; }
	.st :global(svg) { width: 20px; height: 20px; }
</style>
