<!--
	Satz über einer Aktion, die nur mit Netz geht (Muster M-06): „Löschen geht nur mit Netz.“ mit CloudOff, role=status.
	Steht nur ohne Netz (net.online), außer show ist gesetzt. verb = was nicht geht („Löschen“), plural für „gehen“.
-->
<script>
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import { net } from './net.svelte.js';
	import { netOnly } from './words.js';

	let { verb, plural = false, show = undefined, class: cls = '' } = $props();
	const visible = $derived(show ?? !net.online);
</script>

{#if visible}<p class="tl-netonly {cls}" role="status"><CloudOff aria-hidden="true" />{netOnly(verb, plural)}</p>{/if}

<style>
	.tl-netonly { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--muted-foreground); font-size: var(--fs-md); }
	.tl-netonly :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
