<script>
	// Einstellungszeile (Konzept 11.5): Titel + Hilfe links, Schalter rechts; die ganze Zeile ist das Label.
	let { title, help = undefined, checked = $bindable(false), disabled = false, label = undefined, class: cls = '', onchange = undefined, children = undefined, ...rest } = $props();
</script>

<label class="tl-setting {cls}">
	<span class="tl-setting-body">
		<b>{title}</b>
		{#if help}<small>{help}</small>{/if}
		{@render children?.()}
	</span>
	<input type="checkbox" role="switch" class="switch" bind:checked {disabled} aria-label={label} {onchange} {...rest} />
</label>
