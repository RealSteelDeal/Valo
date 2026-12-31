<!--
	Freiwilliger Grund einer Pause (Lukas 22. 12. 2026, Konzept docs/konzepte/wochenplan-pause.md 3.5): vier Chips,
	einer oder keiner, ein zweiter Tipp nimmt die Wahl zurück. Der Satz darunter sagt, wo der Grund liegt: verschlüsselt
	am Konto bzw., solange die Verschlüsselung nicht eingerichtet ist, nur auf diesem Gerät. Nur anzeigen, wenn
	`reasonAllowed()` gilt (Einwilligung a2, Feld nicht gesperrt).
-->
<script>
	import Chip from './Chip.svelte';
	import ReasonIcon from './ReasonIcon.svelte';
	import Lock from '@lucide/svelte/icons/lock';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import { REASONS } from './breakNotes.js';
	import { vaultState } from './userField.js';

	let { value = '', onchange, id = 'pause-reason' } = $props();
	const sealed = vaultState() === 'open';
</script>

<div class="reason" data-testid="pause-reason">
	<p class="tl-group-label rlabel" id={id}>Grund <span>(freiwillig)</span></p>
	<div class="rchips" role="group" aria-labelledby={id}>
		{#each REASONS as r (r.id)}
			<Chip pressed={value === r.id} onclick={() => onchange?.(value === r.id ? '' : r.id)} data-reason={r.id}><ReasonIcon id={r.id} />{r.label}</Chip>
		{/each}
	</div>
	<p class="rhint">
		{#if sealed}<Lock aria-hidden="true" />Verschlüsselt gespeichert, nur du kannst ihn lesen.{:else}<Smartphone aria-hidden="true" />Bleibt auf diesem Gerät, bis du die Verschlüsselung einrichtest.{/if}
	</p>
</div>

<style>
	.reason { display: grid; gap: 8px; }
	.rlabel { margin: 0; }
	.rlabel span { text-transform: none; letter-spacing: 0; font-weight: 400; }
	.rchips { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
	/* vier gleich breite Chips in einer Zeile, Symbol über dem Wort: bei 360 px bleibt der Grund über der Leiste (S-014) */
	.rchips :global(.tl-chip) { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-width: 0; min-height: 52px; padding: 6px 2px; }
	.rchips :global(.tl-chip svg) { width: 18px; height: 18px; }
	.rhint { margin: 0; display: flex; gap: 6px; align-items: flex-start; font-size: var(--fs-md); color: var(--muted-foreground); }
	.rhint :global(svg) { width: 16px; height: 16px; flex: none; margin-top: 2px; }
</style>
