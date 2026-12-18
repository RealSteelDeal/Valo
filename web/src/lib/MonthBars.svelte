<!--
	Kleine Monatsbalken (Statistik „Deine Zahlen“, 18. 12. 2026): bis zu sechs Monate als Säulen, nur Schmuck neben
	einer Zeile, die die Zahl nennt (aria-hidden). `cur` = Index des hervorgehobenen Monats (-1: keiner). `grow`: die
	Säulen wachsen einmal nacheinander (60 ms Versatz), reduziert stehen sie.
-->
<script>
	let { values = [], cur = -1, grow = false, class: cls = '' } = $props();
	const max = $derived(Math.max(1, ...values));
</script>

<span class="mbars {cls}" class:grow aria-hidden="true">
	{#each values as n, i (i)}
		<i class:on={i === cur} style:height="{Math.max(12, (n / max) * 100)}%" style:--i={i}></i>
	{/each}
</span>

<style>
	.mbars { display: inline-flex; align-items: flex-end; gap: 3px; height: 28px; flex: none; }
	.mbars i { display: block; width: 6px; border-radius: 2px; background: var(--muted-foreground); opacity: 0.45; transform-origin: bottom; }
	.mbars i.on { background: var(--primary); opacity: 1; }
	@media (prefers-reduced-motion: no-preference) {
		.grow i { animation: mgrow var(--dur-slow) var(--ease-out) backwards; animation-delay: calc(var(--i) * 60ms); }
	}
	@keyframes mgrow { from { transform: scaleY(0); } }
</style>
