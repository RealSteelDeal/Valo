<script>
	import { onMount } from 'svelte';
	import { shortcutUrl, syncHrImports, SHORTCUT_NAME } from './hrImport.js';
	import Download from '@lucide/svelte/icons/download';

	// Knopf „Puls aus Apple Health holen“: startet den Kurzbefehl mit dem Zeitraum der Einheit. Ob eine installierte
	// Web-App shortcuts:// öffnen darf, ist am Gerät noch nicht geprüft – deshalb steht der Rückweg immer dabei.
	// Beim Zurückkehren holt die Seite die Importe ab (onresult mit dem Ergebnis von syncHrImports).
	let { session, onresult = () => {} } = $props();
	let waiting = $state(false);
	let checking = $state(false);
	const href = $derived(shortcutUrl(session));

	onMount(() => {
		const back = async () => {
			if (document.visibilityState !== 'visible' || !waiting) return;
			waiting = false; // ein Abruf je Tipp, nicht bei jeder späteren Rückkehr
			checking = true;
			try { onresult(await syncHrImports()); } catch { onresult(null); }
			checking = false;
		};
		document.addEventListener('visibilitychange', back);
		return () => document.removeEventListener('visibilitychange', back);
	});
</script>

<div class="hhr">
	<a class="btn hhr-go" {href} onclick={() => (waiting = true)}><Download aria-hidden="true" />Puls aus Apple Health holen</a>
	<p class="mute hhr-note" aria-live="polite">{checking ? 'Wird abgeholt …' : 'Danach hierher zurückkehren.'} Klappt das nicht: Kurzbefehl „{SHORTCUT_NAME}“ in der Kurzbefehle-App starten.</p>
</div>

<style>
	.hhr { display: grid; gap: 6px; }
	.hhr-go { width: 100%; min-height: 48px; gap: 8px; text-decoration: none; }
	.hhr-go :global(svg) { width: 18px; height: 18px; color: var(--icon); }
	.hhr-note { margin: 0; font-size: var(--fs-sm); }
</style>
