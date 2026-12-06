<script>
	import Check from '@lucide/svelte/icons/check';
	import { glowOnce } from './motion.js';

	// Chip (Konzept 11.3): `pressed` = Filter/Mehrfach (aria-pressed, Mehrfach mit Häkchen über `check`),
	// `checked` = Radio-Chip in einer radiogroup (role=radio). Gewählt = getönt mit 2 px Rand (Verschlanken N7),
	// Mehrfach-Chips zusätzlich mit Häkchen; Radio- und Filter-Chips markiert der Rand (schmale Raster, z. B. Scheiben).
	// D13 b: Ein Radio-Chip (Einzelwahl), der gerade gewählt wird, leuchtet einmal in --primary (650 ms); nicht bei
	// Filter- und Mehrfach-Chips, nicht in der Einheit (`glow={false}`, z. B. Gewichtsschritt).
	let { pressed = undefined, checked = undefined, check = false, disabled = false, label = undefined, glow = true, class: cls = '', onclick = undefined, children, ...rest } = $props();
	const on = $derived(checked ?? pressed ?? false);
	function click(e) {
		const was = on;
		onclick?.(e);
		if (glow && checked !== undefined && !was) glowOnce(e.currentTarget, { ms: 650 });
	}
</script>

<button
	type="button" class="tl-chip {cls}" {disabled} onclick={click} aria-label={label}
	role={checked !== undefined ? 'radio' : undefined}
	aria-checked={checked !== undefined ? checked : undefined}
	aria-pressed={checked === undefined && pressed !== undefined ? pressed : undefined}
	{...rest}
>{#if check && on}<Check aria-hidden="true" />{/if}{@render children?.()}</button>
