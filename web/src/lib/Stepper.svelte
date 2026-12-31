<script>
	// Zahl mit Knöpfen zum Verringern/Erhöhen und direkter Eingabe. Ohne Animation (häufig benutzt).
	// `steps` z. B. [1] (Plus/Minus) oder [5, 1] (−5 −1 [x] +1 +5). Der Wert bleibt ein Text wie im Formular.
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';

	let { value = $bindable(''), min = 0, max = 999, steps = [1], unit = '', label, invalid = false, describedby = undefined, onchange } = $props();

	import { stepValue, stepBase } from './stepperValue.js';

	const n = $derived(stepValue(value));
	const ok = $derived(Number.isFinite(n));
	const big = $derived([...steps].sort((a, b) => b - a));
	const small = $derived([...big].reverse());

	function add(d) {
		const base = ok ? stepBase(n, d) : min - d; // leeres Feld: beide Knöpfe beginnen beim kleinsten Wert
		value = String(Math.min(max, Math.max(min, base + d)));
		onchange?.(value);
	}
	const unitText = (d) => (unit === 'min' ? `${d} ${d === 1 ? 'Minute' : 'Minuten'}` : unit === 's' ? `${d} Sekunden` : String(d));
</script>

<div class="stepper" role="group" aria-label={label}>
	{#each big as d (d)}
		<button type="button" class="stp" aria-label="{steps.length === 1 ? '' : `−${d}: `}{label}: {unitText(d)} weniger" disabled={ok && n <= min} onclick={() => add(-d)}>
			{#if steps.length === 1}<Minus aria-hidden="true" />{:else}−{d}{/if}
		</button>
	{/each}
	<label class="val">
		<input inputmode="numeric" enterkeyhint="done" aria-label={label} aria-invalid={invalid} aria-describedby={invalid ? describedby : undefined} bind:value oninput={() => onchange?.(value)} />
		{#if unit}<span class="unit" aria-hidden="true">{unit}</span>{/if}
	</label>
	{#each small as d (d)}
		<button type="button" class="stp" aria-label="{steps.length === 1 ? '' : `+${d}: `}{label}: {unitText(d)} mehr" disabled={ok && n >= max} onclick={() => add(d)}>
			{#if steps.length === 1}<Plus aria-hidden="true" />{:else}+{d}{/if}
		</button>
	{/each}
</div>

<style>
	.stepper { display: flex; align-items: stretch; gap: 6px; }
	.stp { flex: none; min-width: 48px; height: 48px; padding: 0 6px; border-radius: var(--radius-control); background: var(--muted); border: 0; font-variant-numeric: tabular-nums; }
	.stp :global(svg) { width: 20px; height: 20px; }
	.val { flex: 1; min-width: 72px; position: relative; display: flex; }
	.val input { width: 100%; height: 48px; text-align: center; font: 600 var(--fs-2xl) var(--font-sans); font-variant-numeric: tabular-nums; padding: 0 28px 0 8px; }
	.val:not(:has(.unit)) input { padding: 0 8px; }
	.unit { position: absolute; right: 10px; top: 50%; translate: 0 -50%; font-size: var(--fs-md); color: var(--muted-foreground); pointer-events: none; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
