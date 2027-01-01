<script>
	// Erklärung vor einem Systemdialog (Konzept studio-ios-p17.md, Entscheidung 20): erst sagt die App in einem Satz, wofür,
	// dann fragt iOS. „Später“ schließt, ohne dass iOS gefragt hat; eine abgelehnte Frage stellt iOS nie wieder.
	// `focus` false: Die Karte steht von selbst auf der Seite, kein Knopf hat sie geöffnet.
	let { icon: Icon, title, text, onproceed, onlater, focus = true } = $props();
	let card = $state();
	// Der auslösende Knopf weicht der Karte: Tastatur und Vorlesen gehen mit
	$effect(() => { if (focus) card?.focus(); });
</script>

<div class="explain" role="group" aria-label={title} tabindex="-1" bind:this={card}>
	<Icon aria-hidden="true" />
	<div class="body">
		<b>{title}</b>
		<p>{text}</p>
		<div class="acts">
			<button type="button" onclick={onproceed}>Weiter</button>
			<button type="button" class="tl-textbtn" onclick={onlater}>Später</button>
		</div>
	</div>
</div>

<style>
	.explain { display: flex; gap: 12px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); }
	.explain:focus:not(:focus-visible) { outline: none; }
	.explain > :global(svg) { width: 22px; height: 22px; flex: none; color: var(--icon, var(--muted-foreground)); margin-top: 2px; }
	.body { display: grid; gap: 6px; min-width: 0; }
	b { font-size: var(--fs-base); }
	p { margin: 0; font-size: var(--fs-md); }
	.acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
</style>
