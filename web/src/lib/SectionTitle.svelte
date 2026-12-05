<script>
	// Abschnittstitel (Titeltreppe Stufe 2, Verschlanken N4): echtes h2, immer mit Icon (aria-hidden, Größe und Farbe über Tokens,
	// Studio frei 20 px in --icon), optional Intro und Aktion rechts.
	let { icon: Icon, title, id = undefined, level = 2, intro = undefined, action = undefined, class: cls = '' } = $props();
</script>

<div class="tl-section-head {cls}" class:tl-section-head--action={!!action}>
	<svelte:element this={'h' + level} class="tl-section-title" {id}>
		<span class="tl-section-tile" aria-hidden="true"><Icon aria-hidden="true" /></span>
		<span>{title}</span>
	</svelte:element>
	{#if action}{@render action()}{/if}
	{#if intro}<p class="tl-section-intro">{intro}</p>{/if}
</div>
