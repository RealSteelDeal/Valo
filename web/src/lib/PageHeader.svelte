<script>
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';

	// Seitenkopf (Konzept 7, Ebene 1): genau ein h1 je Seite. Unterseite mit Zurück-Knopf (`back` = Link oder Funktion)
	// und Unterzeile, Tab-Seite optional mit Aktion rechts, Startseite mit Überzeile (`eyebrow`).
	let { title, sub = undefined, eyebrow = undefined, back = undefined, backLabel = 'Zurück', long = false, action = undefined, extra = undefined, class: cls = '' } = $props();

	// F2 b: Auf Tab-Seiten blendet oben eine schmale Leiste mit dem Titel ein, sobald der große Titel weggescrollt ist
	// (nur Deckkraft, 200 ms; reduziert sofort). Reine Orientierung: aria-hidden, das h1 bleibt die Überschrift.
	let heading = $state();
	let scrolled = $state(false);
	$effect(() => {
		if (back || !heading || typeof IntersectionObserver !== 'function') return;
		const io = new IntersectionObserver(([e]) => { scrolled = !e.isIntersecting && e.boundingClientRect.top < 0; });
		io.observe(heading);
		return () => io.disconnect();
	});
</script>

{#if !back}<div class="tl-mini-bar" class:tl-mini-bar--show={scrolled} aria-hidden="true">{title}</div>{/if}

<header class="tl-page-head {cls}" class:tl-page-head--sub={!!back} class:tl-page-head--action={!!action && !back}>
	{#if back}
		{#if typeof back === 'string'}
			<a class="back" href={back} aria-label={backLabel}><ChevronLeft /></a>
		{:else}
			<button type="button" class="back" aria-label={backLabel} onclick={back}><ChevronLeft /></button>
		{/if}
	{/if}
	{#if eyebrow}<p class="tl-eyebrow tl-page-eyebrow">{eyebrow}</p>{/if}
	<h1 bind:this={heading} class="tl-page-title" class:tl-page-title--long={long}>{title}</h1>
	{#if action && !back}{@render action()}{/if}
	{#if sub}<p class="tl-page-sub sub">{sub}</p>{/if}
	{#if extra}<div class="tl-page-extra">{@render extra()}</div>{/if}
</header>
