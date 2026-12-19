<script>
	// Zahl mit −/+ und direkter Eingabe (Dezimalkomma), wie die Stepper der Einheit. Ohne Animation (häufig benutzt).
	// Der Wert bleibt ein Text („62,5“); onchange bekommt ihn nach jedem Schritt und nach der Eingabe.
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';

	let { value = $bindable(''), step = 1, min = 0, max = 999, label, name = label, decimal = true, onchange } = $props();

	const num = (v) => parseFloat(String(v).replace(',', '.'));
	const fmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
	function add(d) {
		const n = num(value);
		value = fmt(Math.min(max, Math.max(min, (Number.isFinite(n) ? n : min) + d)));
		onchange?.(value);
	}
</script>

<div class="nstep">
	<span class="lbl" aria-hidden="true">{label}</span>
	<div class="row">
		<button type="button" class="st" aria-label="{name} weniger" onclick={() => add(-step)}><Minus /></button>
		<input inputmode={decimal ? 'decimal' : 'numeric'} enterkeyhint="done" bind:value aria-label={name} onchange={() => onchange?.(value)} />
		<button type="button" class="st" aria-label="{name} mehr" onclick={() => add(step)}><Plus /></button>
	</div>
</div>

<style>
	.nstep { display: grid; gap: 4px; }
	.lbl { font-size: var(--fs-xs); color: var(--muted-foreground); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; }
	.row { display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; border: 1px solid var(--control-border); border-radius: var(--radius-control); overflow: hidden; background: var(--background); }
	.row input { border: 0; border-radius: 0; text-align: center; font: 700 var(--fs-3xl) var(--font-sans); font-variant-numeric: tabular-nums; padding: 0 2px; width: 100%; min-height: 48px; background: transparent; }
	.st { border: 0; border-radius: 0; min-height: 48px; padding: 0; background: var(--muted); }
	.st :global(svg) { width: 20px; height: 20px; }
	/* Im verbundenen Stepper würde Skalieren abgeschnitten: stattdessen tönen */
	.row .st:active { transform: none; background: color-mix(in oklch, var(--muted), var(--foreground) 12%); }
</style>
