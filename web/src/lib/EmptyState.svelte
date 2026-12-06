<!--
	Leerzustand (Redesign R7, Designkonzept 11.4; Einfach Regel 7): Icon im --muted-Kreis, Titel, ein Satz, eine Aktion
	(`children`) – nie Kacheln mit 0 oder „–“, keine Fehlerfarbe. `size` large (als Seite bzw. eigene Karte, `card`)
	oder small (in einer Karte bzw. Liste). `level` = Überschriftenebene des Titels (ohne Titel nur der Satz).
-->
<script>
	let { icon: Icon = null, title = '', text = '', size = 'large', card = false, level = 3, class: cls = '', children = undefined, ...rest } = $props();
</script>

<section class="tl-empty {size === "small" ? "tl-empty--sm" : ""} {card ? "card" : ""} {cls}" {...rest}>
	{#if Icon}<span class="tl-empty-icon" aria-hidden="true"><Icon /></span>{/if}
	{#if title}<svelte:element this={`h${level}`} class="tl-empty-title">{title}</svelte:element>{/if}
	{#if text}<p class="tl-empty-text">{text}</p>{/if}
	{#if children}<div class="tl-empty-acts">{@render children()}</div>{/if}
</section>
