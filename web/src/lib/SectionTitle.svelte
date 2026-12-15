<script>
	// Abschnittstitel (Titeltreppe Stufe 2, Verschlanken N4): echtes h2, immer mit Icon (aria-hidden, Größe und Farbe über Tokens,
	// Studio frei 20 px in --icon), optional Intro und Aktion rechts. suffix: Zusatz zur Speicherart an der Überschrift
	// (L-Z02, z. B. „speichert sofort“), leiser als der Titel; steht neben dem Titel, nicht im h2 (Titel bleibt einzeilig).
	let { icon: Icon, title, suffix = undefined, id = undefined, level = 2, intro = undefined, action = undefined, class: cls = '' } = $props();
</script>

<div class="tl-section-head {cls}" class:tl-section-head--action={!!action}>
	<svelte:element this={'h' + level} class="tl-section-title" {id}>
		<span class="tl-section-tile" aria-hidden="true"><Icon aria-hidden="true" /></span>
		<span>{title}</span>
	</svelte:element>
	{#if suffix}<span class="tl-section-suffix" data-suffix>{suffix}</span>{/if}
	{#if action}{@render action()}{/if}
	{#if intro}<p class="tl-section-intro">{intro}</p>{/if}
</div>

<style>
	.tl-section-suffix { grid-column: 1 / -1; margin-top: -6px; font-family: var(--font-sans); font-size: var(--fs-sm); font-weight: 400; font-stretch: 100%; letter-spacing: 0; text-transform: none; color: var(--muted-foreground); }
</style>
