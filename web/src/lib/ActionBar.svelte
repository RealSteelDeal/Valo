<script>
	/**
	 * Leiste mit der Hauptaktion am unteren Rand (Prüfung Oberfläche 23. 12. 2026, U-028): ein Baustein für die
	 * Speicherleisten und die Füße der Schritt-Seiten, vorher zwölfmal einzeln gebaut. Fest am Fenster (Standard)
	 * oder klebend am Ende des Inhalts (`sticky`, wenn die Leiste zum Formular gehört). Innen so breit wie der
	 * Inhalt der Seite (`--page-max`, `--page-pad` aus app.css), am Desktop neben der Navigation. Die Hauptaktion
	 * folgt dem Token `--btn-font`; gesperrt ist sie überall grau gefüllt. `height` liefert die Höhe des Inhalts
	 * (für den Abstand des Rückgängig-Hinweises).
	 */
	let { sticky = false, class: cls = '', height = $bindable(0), children, ...rest } = $props();
</script>

<div class="tl-actionbar {cls}" class:tl-actionbar--sticky={sticky} {...rest}>
	<div class="tl-actionbar-in" bind:clientHeight={height}>{@render children()}</div>
</div>

<style>
	.tl-actionbar {
		position: fixed; inset: auto 0 0 var(--nav-w, 0px); z-index: 20;
		padding: 10px 0 calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in oklch, var(--background) 90%, transparent); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
		border-top: 1px solid var(--border);
	}
	.tl-actionbar--sticky { position: sticky; inset: auto auto 0 auto; z-index: 2; margin: 20px calc(-1 * var(--page-pad)) 0; }
	.tl-actionbar-in { box-sizing: border-box; max-width: var(--page-max); margin-inline: var(--page-inset, auto) auto; padding: 0 var(--page-pad); display: grid; gap: 8px; }
	.tl-actionbar-in :global(:is(button, a.btn).primary) { min-height: var(--btn-height); }
	.tl-actionbar-in :global(button.primary:disabled) { background: var(--muted); color: var(--muted-foreground); box-shadow: none; opacity: 1; }
</style>
