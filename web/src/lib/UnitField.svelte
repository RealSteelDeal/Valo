<script>
	// Zahlfeld mit Einheit im Feld (1. 1. 2027, K-016): überall gleich statt „Größe (cm)“ hier und „cm“ im Feld dort.
	// Der Name fürs Vorlesen beginnt mit der sichtbaren Beschriftung und nennt die Einheit: „Größe (cm)“.
	let { value = $bindable(), label, unit = '', mode = 'decimal', ...rest } = $props();
</script>

<span class="uf"><input inputmode={mode} aria-label={unit ? `${label} (${unit})` : label} style:padding-right={unit ? `calc(${unit.length}ch + 18px)` : undefined} {...rest} bind:value />{#if unit}<span aria-hidden="true">{unit}</span>{/if}</span>

<style>
	.uf { position: relative; display: block; min-width: 0; }
	input { width: 100%; min-width: 0; font-weight: 600; color: var(--foreground); }
	input::placeholder { font-weight: 400; }
	input[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	span > span { position: absolute; right: 10px; top: 50%; translate: 0 -50%; font-size: var(--fs-base); font-weight: 400; color: var(--muted-foreground); pointer-events: none; }
</style>
