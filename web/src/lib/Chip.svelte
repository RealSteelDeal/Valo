<script>
	import Check from '@lucide/svelte/icons/check';

	// Chip (Konzept 11.3): `pressed` = Filter/Mehrfach (aria-pressed, Mehrfach mit Häkchen über `check`),
	// `checked` = Radio-Chip in einer radiogroup (role=radio). Gewählt = getönt mit 2 px Rand (Verschlanken N7),
	// Mehrfach-Chips zusätzlich mit Häkchen; Radio- und Filter-Chips markiert der Rand (schmale Raster, z. B. Scheiben).
	let { pressed = undefined, checked = undefined, check = false, disabled = false, label = undefined, class: cls = '', onclick = undefined, children, ...rest } = $props();
	const on = $derived(checked ?? pressed ?? false);
</script>

<button
	type="button" class="tl-chip {cls}" {disabled} {onclick} aria-label={label}
	role={checked !== undefined ? 'radio' : undefined}
	aria-checked={checked !== undefined ? checked : undefined}
	aria-pressed={checked === undefined && pressed !== undefined ? pressed : undefined}
	{...rest}
>{#if check && on}<Check aria-hidden="true" />{/if}{@render children?.()}</button>
