<!--
	Weg zum freiwilligen Pausengrund ohne Einwilligung in der Fassung a2 (22. 12. 2026): ein Satz und ein Textknopf zur
	Einwilligung, die danach zurück zum Plan führt.
-->
<script>
	let { ziel = '/plan' } = $props();
</script>

<p class="rway" data-testid="pause-reason-way">
	Einen Grund wie „krank“ kannst du angeben, wenn du der neuen Fassung der Einwilligung zustimmst.
	<a class="tl-textbtn" href="/einwilligung?erneut&ziel={encodeURIComponent(ziel)}">Einwilligung ansehen</a>
</p>

<style>
	.rway { margin: 0; display: grid; gap: 2px; justify-items: start; font-size: var(--fs-md); color: var(--muted-foreground); }
	.rway a { margin-left: -4px; min-height: 44px; display: inline-flex; align-items: center; }
</style>
