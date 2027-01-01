<!-- Balken vom Start zum Ziel (Kraftziel je Übung): Zahlen stehen daneben als Text, der Balken selbst ist Zierde. -->
<script>
	let { pct = 0, gold = false } = $props();
</script>

<span class="goalbar" class:gold aria-hidden="true"><i style:width="{pct * 100}%"></i></span>

<style>
	.goalbar { display: block; height: 10px; border-radius: 5px; overflow: hidden; background: var(--muted); box-shadow: inset 0 0 0 1px var(--border); }
	.goalbar i { display: block; height: 100%; border-radius: 5px; background: var(--primary); }
	.goalbar.gold i { background: var(--record); }
</style>
