<script>
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';

	// Seitenkopf (Konzept 7, Ebene 1): genau ein h1 je Seite. Unterseite mit Zurück-Knopf (`back` = Link oder Funktion)
	// und Unterzeile, Tab-Seite optional mit Aktion rechts, Startseite mit Überzeile (`eyebrow`).
	let { title, sub = undefined, eyebrow = undefined, back = undefined, backLabel = 'Zurück', long = false, action = undefined, extra = undefined, class: cls = '' } = $props();
</script>

<header class="tl-page-head {cls}" class:tl-page-head--sub={!!back} class:tl-page-head--action={!!action && !back}>
	{#if back}
		{#if typeof back === 'string'}
			<a class="back" href={back} aria-label={backLabel}><ChevronLeft /></a>
		{:else}
			<button type="button" class="back" aria-label={backLabel} onclick={back}><ChevronLeft /></button>
		{/if}
	{/if}
	{#if eyebrow}<p class="tl-eyebrow tl-page-eyebrow">{eyebrow}</p>{/if}
	<h1 class="tl-page-title" class:tl-page-title--long={long}>{title}</h1>
	{#if action && !back}{@render action()}{/if}
	{#if sub}<p class="tl-page-sub sub">{sub}</p>{/if}
	{#if extra}<div class="tl-page-extra">{@render extra()}</div>{/if}
</header>
